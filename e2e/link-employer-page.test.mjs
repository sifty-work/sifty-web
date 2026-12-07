import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ORIGIN = 'http://sifty.test'
const DIST = fileURLToPath(new URL('../dist/', import.meta.url))
const SHOTS = process.env.SIFTY_SHOTS ?? join(tmpdir(), 'sifty-web-shots')
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' }
const FIT = { brokenMust: false, bucket: 'Strong', dimmed: false, requirementsText: '', score: 80, text: '80' }
const PROFILE = { domain: {}, engagementType: {}, locations: {}, name: 'Main', workMode: {}, workingTime: {}, targetRoles: ['Engineer'] }
const OPTIONS = ['currencies', 'disability', 'domains', 'engagement', 'ethnicity', 'gender', 'languageLevels', 'noticeUnits', 'paymentMethods', 'periods', 'race', 'relocation', 'skillLevels', 'veteranStatus', 'workAuthorization', 'workModes', 'workingTime']
const LISTING = 'https://jobs.example.test/listing/301'
const JOB_PAGE = 'https://invaraxis.example/careers/platform-engineer'
const HOME_PAGE = 'https://invaraxis.example/'
const LOCAL_PAGE = 'http://127.0.0.1/'
const CANNOT_OPEN = 'Sifty cannot open this address.'
const NOT_THIS_JOB = 'This page is not the page of Platform Engineer at Invaraxis.'
const CHECKING = 'Checking the page…'
const READING = 'Reading the application form…'
const ADD = 'Add the employer\'s page'
const FIELD = 'Address of the employer\'s page for this job'
const ROWS = [
  ['Invaraxis', 'Platform Engineer', 301, 'Berlin · Remote in Europe'],
  ['Larkfield Health', 'Platform Engineer', 302, 'Remote · Europe'],
  ['Orbitra', 'Go Developer', 303, 'Berlin · Hybrid'],
]

const unreadable = { action: 'Paste the form', email: '', fields: [], state: 'unsupported', system: 'page', text: 'Sifty cannot read this form.' }
const reading = { action: '', email: '', fields: [], state: 'reading', system: '', text: READING }

function vacancy(employer) {
  const apply = employer
    ? { key: 'apply', label: 'Open employer site', url: employer, via: 'via employer site', employer: true }
    : { key: 'apply', label: 'Open employer site', url: LISTING, via: 'search for employer site', search: true }
  return {
    actions: [apply, { key: 'dismiss', label: 'Not for me' }], also_open: [],
    band: { brokenMust: false, bucket: 'Strong', groups: [], reasons: [], requirementsText: '', score: 80, scoredOf: 0, scoredOn: 0, text: '', tiles: [] },
    check: null, company: 'Invaraxis', fit: FIT, history: [], id: 301, listing: { html: '<p>Join Invaraxis.</p>', state: '' }, location: 'Berlin',
    original: '', published: '2 days ago', sources: [], stage: 'shortlist', title: 'Platform Engineer', unread: false, warnings: [],
  }
}

function answers(state, method, path, params, body) {
  const route = `${method} ${path}`
  if (route === 'GET /api/session') return { login: 'tester', admin: false, hasPassword: true, identities: [] }
  if (route === 'GET /api/flags') return { flags: {} }
  if (route === 'GET /api/version') return { api: '1', collecting: false, signIn: [], version: '0.0.0' }
  if (route === 'GET /api/status' || route === 'POST /api/collection/start') return { attention: null, catalogue: 1, collecting: null, debug: false, extension_id: '', lastRun: null, models: null, nextRun: null, offline: false, recovered: [], version: '0.0.0' }
  if (route === 'GET /api/models') return { allowPaidBulk: false, dailyLimit: 0, paused: false, preciseReading: false, providers: [], todayCalls: 0, work: [] }
  if (route === 'GET /api/work') return { load: null, running: [], waiting: [], webSearch: '' }
  if (route === 'GET /api/sources') return { auto: false, interval: '', max_age_months: null, sources: [] }
  if (route === 'GET /api/proposals') return { proposals: [] }
  if (route === 'GET /api/reference') return { countries: [], regions: [], timeZoneBands: [], options: Object.fromEntries(OPTIONS.map((name) => [name, []])) }
  if (route === 'GET /api/profiles') return { profiles: [{ active: true, id: 1, name: 'Main' }] }
  if (route === 'PUT /api/active-profile') return { profiles: [{ active: true, id: 1, name: 'Main' }] }
  if (route === 'GET /api/profiles/1') return { active: true, effective: PROFILE, headline: '', id: 1, name: 'Main', own: PROFILE }
  if (route === 'GET /api/profiles/1/reach') return { allOf: [], keywords: [], roles: [], total: 0, unseen: 0 }
  if (route === 'GET /api/exclusions') return { exclusions: [] }
  if (route === 'GET /api/me') return {}
  if (route === 'HEAD /api/me/photo') return 404
  if (route === 'GET /api/said') return { items: [] }
  if (route === 'GET /api/vacancies') {
    const rows = ROWS.map(([company, title, id, location]) => ({ company, fit: FIT, id, location, published: '2 days ago', stage: 'shortlist', title, unread: false }))
    const none = params.get('stage') !== 'shortlist'
    return { counts: { applied: 0, archive: 0, dismissed: 0, inbox: 0, newToday: 0, shortlist: rows.length }, empty: 'No roles', matching: none ? 0 : rows.length, profile: 1, rows: none ? [] : rows, sourceCounts: [], total: none ? 0 : rows.length }
  }
  if (route === 'GET /api/vacancies/301') return vacancy(state.employer)
  if (route === 'POST /api/vacancies/301/seen') return 204
  if (route === 'GET /api/vacancies/301/application') return state.view
  if (route === 'PUT /api/vacancies/301/application/email') {
    state.mailed.push(body)
    state.view = { ...state.view, email: body.address }
    return state.view
  }
  if (route === 'POST /api/vacancies/301/application/employer-page') {
    state.posted.push(body)
    return state.gate.then(() => {
      if (state.refusal) return [422, { error: state.refusal }]
      state.employer = body.address
      state.view = reading
      return reading
    })
  }
  return undefined
}

async function serve(route, state) {
  const request = route.request()
  const url = new URL(request.url())
  if (url.pathname.startsWith('/api/')) {
    const reply = await answers(state, request.method(), url.pathname, url.searchParams, request.postDataJSON())
    if (reply === undefined) {
      state.unanswered.push(`${request.method()} ${url.pathname}`)
      return route.fulfill({ status: 404, json: { error: 'no fixture' } })
    }
    if (Array.isArray(reply)) return route.fulfill({ status: reply[0], json: reply[1] })
    return typeof reply === 'number' ? route.fulfill({ status: reply }) : route.fulfill({ json: reply })
  }
  const file = join(DIST, url.pathname)
  const known = url.pathname !== '/' && existsSync(file)
  if (!known && extname(url.pathname)) return route.fulfill({ status: 404 })
  return route.fulfill({ body: readFileSync(known ? file : join(DIST, 'index.html')), contentType: TYPES[extname(file)] ?? 'text/html' })
}

async function visit(browser, width, more, run, address = '') {
  const phone = width === 390
  const context = await browser.newContext(phone ? { viewport: { width, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width, height: 900 } })
  const state = { view: unreadable, employer: '', refusal: '', posted: [], mailed: [], gate: Promise.resolve(), unanswered: [], ...more }
  try {
    await context.addInitScript(() => {
      window.__opened = []
      window.open = (url) => { window.__opened.push(url); return {} }
    })
    await context.route('**/*', (route) => serve(route, state))
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    await page.goto(`${ORIGIN}/${address}`)
    await run(page, state, width)
    assert.deepEqual(state.unanswered, [])
  } finally {
    await context.close()
  }
}

async function openApplication(page, width) {
  await page.locator(width === 390 ? '.phone-tabs button' : 'nav.stages button').filter({ hasText: 'Shortlist' }).click()
  await page.locator('.job-row').filter({ hasText: 'Invaraxis' }).click()
  await page.getByRole('button', { name: 'Apply →' }).click()
  await page.getByRole('heading', { name: 'Application', level: 1 }).waitFor()
}

async function shot(page, state, width) {
  mkdirSync(SHOTS, { recursive: true })
  await page.evaluate(() => document.querySelectorAll('.detail').forEach((e) => { e.scrollTop = 0 }))
  await page.screenshot({ path: join(SHOTS, `application-employer-page-${state}-${width}.png`) })
}

const noSideScroll = (page) => page.evaluate(() => [document.documentElement, document.body, ...document.querySelectorAll('.detail')].every((e) => e.scrollWidth <= e.clientWidth))
const field = (page) => page.getByRole('textbox', { name: FIELD })
const addButton = (page) => page.getByRole('button', { name: ADD })
const opened = (page) => page.evaluate(() => window.__opened)

async function press(page, address) {
  await field(page).fill(address)
  await addButton(page).click()
}

test('TestTheApplicationPageTakesTheEmployerPageAddress', async (t) => {
  const browser = await chromium.launch({ args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost'] })
  try {
    for (const width of [1440, 390]) {
      await t.test(`a vacancy with no employer page offers the field ${width}`, () => visit(browser, width, {}, async (page, state) => {
        await openApplication(page, width)
        await field(page).waitFor()
        assert.equal(await field(page).getAttribute('type'), 'url')
        assert.equal(await field(page).inputValue(), '')
        assert.equal(await addButton(page).isEnabled(), true)
        const paste = page.getByRole('heading', { name: 'Paste the form', level: 2 })
        assert.equal(await paste.count(), 1)
        assert.ok((await field(page).boundingBox()).y < (await paste.boundingBox()).y)
        assert.equal(await noSideScroll(page), true)
        await shot(page, 'add', width)
        await field(page).fill(JOB_PAGE)
        assert.deepEqual(state.posted, [])
      }))

      await t.test(`the press sends the address, says Checking the page, then shows the kept page ${width}`, () => {
        let release
        const gate = new Promise((resolve) => { release = resolve })
        return visit(browser, width, { gate }, async (page, state) => {
          await openApplication(page, width)
          await press(page, JOB_PAGE)
          await page.getByText(CHECKING).waitFor()
          assert.deepEqual(state.posted, [{ address: JOB_PAGE }])
          assert.equal(await field(page).getAttribute('readonly'), '')
          assert.equal(await field(page).inputValue(), JOB_PAGE)
          assert.equal(await addButton(page).isDisabled(), true)
          assert.equal(await page.locator('section[aria-busy=true]').count(), 1)
          assert.equal(await noSideScroll(page), true)
          await shot(page, 'checking', width)

          release()
          await page.getByRole('button', { name: 'Open employer site ↗' }).waitFor()
          assert.equal(await field(page).count(), 0)
          assert.equal(await addButton(page).count(), 0)
          assert.equal(await page.getByText(CHECKING).count(), 0)
          assert.equal(await page.getByRole('heading', { name: 'Paste the form', level: 2 }).count(), 0)
          assert.equal(await page.getByText('via employer site').count(), 1)
          assert.equal(await page.locator('.app-steps li').first().innerText().then((text) => text.includes(READING)), true)
          assert.equal(await noSideScroll(page), true)
          await shot(page, 'added', width)

          await page.getByRole('button', { name: 'Open employer site ↗' }).click()
          assert.deepEqual(await opened(page), [JOB_PAGE])
          assert.equal(await page.locator('.toast-failure').count(), 0)
        })
      })

      for (const [name, address, text] of [['mismatch', HOME_PAGE, NOT_THIS_JOB], ['refused', LOCAL_PAGE, CANNOT_OPEN]]) {
        await t.test(`a ${name === 'refused' ? 'refused address' : 'page that is not this job\'s'} shows the server's words and keeps the address ${width}`, () => visit(browser, width, { refusal: text }, async (page, state) => {
          await openApplication(page, width)
          await press(page, address)
          const note = page.locator('.msg.broken').filter({ hasText: text })
          await note.waitFor()
          assert.deepEqual(state.posted, [{ address }])
          assert.equal(await page.getByText(CHECKING).count(), 0)
          assert.equal(await field(page).inputValue(), address)
          assert.equal(await field(page).getAttribute('readonly'), null)
          assert.equal(await field(page).getAttribute('aria-invalid'), 'true')
          assert.equal(await addButton(page).isDisabled(), false)
          assert.equal(await page.getByRole('button', { name: 'Open employer site ↗' }).count(), 0)
          assert.equal(await page.getByRole('heading', { name: 'Paste the form', level: 2 }).count(), 1)
          assert.equal(await noSideScroll(page), true)
          await shot(page, name, width)
        }))
      }
    }

    await t.test('a vacancy that has an employer page shows no field', () => visit(browser, 1440, { employer: JOB_PAGE }, async (page, state) => {
      await openApplication(page, 1440)
      await page.getByRole('heading', { name: 'Paste the form', level: 2 }).waitFor()
      assert.equal(await field(page).count(), 0)
      assert.equal(await addButton(page).count(), 0)
      assert.deepEqual(state.posted, [])
    }))

    await t.test('the e-mail field still saves the address through the same control', () => visit(browser, 1440, { view: { action: '', email: 'jobs@example.test', fields: [], state: 'unreadable', system: 'email', text: '' } }, async (page, state) => {
      await openApplication(page, 1440)
      const mail = page.getByLabel('Apply by e-mail')
      await mail.waitFor()
      assert.equal(await mail.getAttribute('type'), 'email')
      assert.equal(await mail.inputValue(), 'jobs@example.test')
      const save = page.getByRole('button', { name: 'Save', exact: true })
      assert.equal(await save.isDisabled(), true)
      await mail.fill('careers@example.test')
      await save.click()
      await page.waitForFunction(() => document.querySelector('#app-email-address')?.value === 'careers@example.test')
      assert.equal(await save.isDisabled(), true)
      assert.deepEqual(state.mailed, [{ address: 'careers@example.test' }])
      assert.equal(await mail.getAttribute('readonly'), null)
      assert.equal(await field(page).count(), 1)
      assert.deepEqual(state.posted, [])
    }))

    await t.test('Continue in Sifty opens the vacancy on its Application page and clears the link', async () => {
      for (const width of [1440, 390]) {
        await visit(browser, width, {}, async (page, state) => {
          await page.getByRole('heading', { name: 'Application', level: 1 }).waitFor()
          await field(page).waitFor()
          await page.waitForFunction(() => !/(vacancy|profile|apply)=/.test(location.search))
          assert.equal(new URL(page.url()).search, '')
          assert.equal(await page.getByRole('button', { name: 'Apply →' }).count(), 0)
          assert.deepEqual(state.posted, [])
        }, '?vacancy=301&profile=1&apply=1')
      }
    })

    await t.test('a link without apply opens the vacancy page, not its Application page', () => visit(browser, 1440, {}, async (page) => {
      await page.getByRole('heading', { name: 'Platform Engineer', level: 1 }).waitFor()
      await page.getByRole('button', { name: 'Apply →' }).waitFor()
      assert.equal(await page.getByRole('heading', { name: 'Application', level: 1 }).count(), 0)
      await page.waitForFunction(() => !/(vacancy|profile|apply)=/.test(location.search))
    }, '?vacancy=301&profile=1'))
  } finally {
    await browser.close()
  }
})
