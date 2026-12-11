import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ORIGIN = 'http://sifty.test'
const DIST = fileURLToPath(new URL('../dist/', import.meta.url))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' }
const FIT = { brokenMust: false, bucket: 'Strong', dimmed: false, requirementsText: '', score: 80, text: '80' }
const PROFILE = { domain: {}, engagementType: {}, locations: {}, name: 'Main', workMode: {}, workingTime: {}, targetRoles: ['Engineer'] }
const OPTIONS = ['currencies', 'disability', 'domains', 'engagement', 'ethnicity', 'gender', 'languageLevels', 'noticeUnits', 'paymentMethods', 'periods', 'race', 'relocation', 'skillLevels', 'veteranStatus', 'workAuthorization', 'workModes', 'workingTime']
const LISTING = 'https://jobs.example.test/listing/301'
const CANNOT_OPEN = 'Sifty cannot open this address.'
const NOT_THIS_JOB = 'This page is not the page of Platform Engineer at Example Ltd.'
const CHECKING = 'Checking the page…'
const ADD = "Add the employer's page"
const FIELD = "Address of the employer's page for this job"

const application = (addPage) => ({ action: 'Paste the form', addPage, email: '', fields: [], state: 'unsupported', system: 'page', text: 'Sifty cannot read this form.' })

function vacancy() {
  return {
    actions: [{ key: 'apply', label: 'Apply', url: LISTING }, { key: 'dismiss', label: 'Not for me' }], also_open: [],
    band: { brokenMust: false, bucket: 'Strong', groups: [], reasons: [], requirementsText: '', score: 80, scoredOf: 0, scoredOn: 0, text: '', tiles: [] },
    check: null, company: 'Example Ltd', fit: FIT, history: [], id: 301, listing: { html: '<p>Join Example Ltd.</p>', state: '' }, location: 'Remote',
    original: '', published: '2 days ago', sources: [], stage: 'shortlist', title: 'Platform Engineer', unread: false, warnings: [],
  }
}

function answers(state, method, path, params, body) {
  const route = `${method} ${path}`
  if (route === 'GET /api/session') return { login: 'tester', hasPassword: true, identities: [] }
  if (route === 'GET /api/flags') return { flags: {} }
  if (route === 'GET /api/version') return { api: '1', collecting: false, signIn: [], version: '0.0.0' }
  if (route === 'GET /api/status') return { attention: null, catalogue: 1, collecting: null, debug: false, extension_id: '', lastRun: null, models: null, nextRun: null, offline: false, recovered: [], version: '0.0.0' }
  if (route === 'GET /api/work') return { load: null, running: [], waiting: [], webSearch: '' }
  if (route === 'GET /api/sources') return { auto: false, interval: '', max_age_months: null, sources: [] }
  if (route === 'GET /api/proposals') return { proposals: [] }
  if (route === 'GET /api/reference') return { countries: [], regions: [], timeZoneBands: [], options: Object.fromEntries(OPTIONS.map((name) => [name, []])) }
  if (route === 'GET /api/profiles') return { profiles: [{ active: true, id: 1, name: 'Main' }] }
  if (route === 'GET /api/profiles/1') return { active: true, effective: PROFILE, headline: '', id: 1, name: 'Main', own: PROFILE }
  if (route === 'GET /api/profiles/1/reach') return { allOf: [], keywords: [], roles: [], total: 0, unseen: 0 }
  if (route === 'GET /api/exclusions') return { exclusions: [] }
  if (route === 'GET /api/me') return {}
  if (route === 'HEAD /api/me/photo') return 404
  if (route === 'GET /api/said') return { items: [] }
  if (route === 'GET /api/vacancies') {
    const rows = [{ company: 'Example Ltd', fit: FIT, id: 301, location: 'Remote', published: '2 days ago', stage: 'shortlist', title: 'Platform Engineer', unread: false }]
    const none = params.get('stage') !== 'shortlist'
    return { counts: { applied: 0, archive: 0, dismissed: 0, inbox: 0, newToday: 0, shortlist: 1 }, empty: 'No roles', matching: none ? 0 : 1, profile: 1, rows: none ? [] : rows, sourceCounts: [], total: none ? 0 : 1 }
  }
  if (route === 'GET /api/vacancies/301') return vacancy()
  if (route === 'POST /api/vacancies/301/seen') return 204
  if (route === 'GET /api/vacancies/301/application') return application(state.addPage)
  if (route === 'POST /api/vacancies/301/application/employer-page') {
    state.posted.push(body.address)
    return { refused: state.refusals[body.address] }
  }
  return undefined
}

async function serve(route, state) {
  const request = route.request()
  const url = new URL(request.url())
  if (url.pathname.startsWith('/api/')) {
    if (url.pathname.endsWith('/application/employer-page')) await state.gate
    const reply = answers(state, request.method(), url.pathname, url.searchParams, request.postDataJSON())
    if (reply === undefined) {
      state.unanswered.push(`${request.method()} ${url.pathname}`)
      return route.fulfill({ status: 404, json: { error: 'no fixture' } })
    }
    if (reply.refused) return route.fulfill({ status: 422, json: { error: reply.refused } })
    return typeof reply === 'number' ? route.fulfill({ status: reply }) : route.fulfill({ json: reply })
  }
  const file = join(DIST, url.pathname)
  const known = url.pathname !== '/' && existsSync(file)
  if (!known && extname(url.pathname)) return route.fulfill({ status: 404 })
  return route.fulfill({ body: readFileSync(known ? file : join(DIST, 'index.html')), contentType: TYPES[extname(file)] ?? 'text/html' })
}

async function visit(browser, addPage, run) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const state = {
    addPage, posted: [], unanswered: [], gate: Promise.resolve(),
    refusals: { 'http://127.0.0.1/': CANNOT_OPEN, 'https://example.test/': NOT_THIS_JOB },
  }
  try {
    await context.route('**/*', (route) => serve(route, state))
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    await page.goto(`${ORIGIN}/`)
    await page.locator('nav.stages button').filter({ hasText: 'Shortlist' }).click()
    await page.locator('.job-row').filter({ hasText: 'Platform Engineer' }).click()
    await page.getByRole('button', { name: 'Apply →' }).click()
    await page.getByRole('heading', { name: 'Application', level: 1 }).waitFor()
    await run(page, state)
    assert.deepEqual(state.unanswered, [])
  } finally {
    await context.close()
  }
}

const field = (page) => page.getByRole('textbox', { name: FIELD })
const addButton = (page) => page.getByRole('button', { name: ADD })

test('TestAddTheEmployerPage', async (t) => {
  const browser = await chromium.launch({ args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost'] })
  try {
    await t.test('the field is offered when the application view says the vacancy has no employer page', () => visit(browser, true, async (page) => {
      await field(page).waitFor()
      assert.equal(await addButton(page).count(), 1)
    }))

    await t.test('the field is not offered when the application view says the vacancy has an employer page', () => visit(browser, false, async (page) => {
      await page.getByRole('heading', { name: 'Paste the form', level: 2 }).waitFor()
      assert.equal(await field(page).count(), 0)
      assert.equal(await addButton(page).count(), 0)
    }))

    await t.test('an address sent shows Checking the page until the server answers, then its refusal under the field, and the field stays offered', () => visit(browser, true, async (page, state) => {
      for (const [address, refusal] of [['http://127.0.0.1/', CANNOT_OPEN], ['https://example.test/', NOT_THIS_JOB]]) {
        let release
        state.gate = new Promise((resolve) => { release = resolve })
        await field(page).fill(address)
        await addButton(page).click()
        await page.getByText(CHECKING).waitFor()
        assert.equal(await page.getByText(refusal).count(), 0)
        release()
        await page.getByText(refusal).waitFor()
        assert.equal(await page.getByText(CHECKING).count(), 0)
        assert.equal(await field(page).inputValue(), address)
        assert.equal(await addButton(page).isEnabled(), true)
      }
      assert.deepEqual(state.posted, ['http://127.0.0.1/', 'https://example.test/'])
    }))
  } finally {
    await browser.close()
  }
})
