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
const APPLY_URL = 'https://jobs.example.test/apply/201'
const QUESTIONS = ['Why do you want to work on payment infrastructure here?', 'Describe an outage you led the response to.', 'What would you like to learn in your first six months?']
const DRAFTS = ['Four years on settlement services taught me that a late batch means a late payment.', 'A schema migration locked a busy table and I moved writes to a queue.', 'How card network files are reconciled against the ledger.']
const PREPARING = 'Preparing answers…'
const FAILED = 'Could not prepare answers: no model provider is set up.'
const NO_REASON = 'Failed; the log has the details under job #7'
const INTERRUPTED = 'Preparing answers was interrupted.'
const RETRY = 'Retry preparation'

function field(key, label, more) {
  return {
    asks: [], changed: false, confirm: false, generic: [], key, kind: 'text', label, long: false, note: '', options: [], ready: false, removed: false,
    required: false, revision: 1, source: '', sources: [], values: [], version: -1, versions: [], ...more,
  }
}

const city = () => field('city', 'City', { source: 'my_data', values: ['Lisbon, Portugal'] })
const phone = () => field('phone', 'Phone', { note: 'Not in My data' })
const card = (i, more) => field(`q${i}`, QUESTIONS[i], { kind: 'long_text', long: true, ...more })
const empty = (note) => QUESTIONS.map((_, i) => card(i, { note }))
const drafted = () => QUESTIONS.map((_, i) => card(i, { source: 'drafted', values: [DRAFTS[i]] }))
const view = (state, text, action, fields) => ({ action, email: '', fields, state, system: 'page', text })

function vacancy() {
  const skills = [{ demand: 'Any', lines: ['Strong TypeScript'], skills: [{ name: 'TypeScript', have: 'Advanced' }], verdict: '✓' }]
  return {
    actions: [{ key: 'apply', label: 'Apply', url: APPLY_URL }, { key: 'dismiss', label: 'Not for me' }], also_open: [],
    band: { brokenMust: false, bucket: 'Strong', groups: [{ label: 'Required', items: [], skills }], reasons: [], requirementsText: '', score: 80, scoredOf: 4, scoredOn: 4, text: '', tiles: [] },
    check: null, company: 'Example Ltd', fit: FIT, history: [], id: 201, listing: { html: '<p>Join Example Ltd.</p>', state: '' }, location: 'Remote',
    original: '', published: '2 days ago', sources: [], stage: 'shortlist', title: 'Platform Engineer', unread: false, warnings: [],
  }
}

function answers(state, method, path, params, body) {
  const route = `${method} ${path}`
  if (route === 'GET /api/session') return { login: 'tester', hasPassword: true, identities: [] }
  if (route === 'GET /api/flags') return { flags: {} }
  if (route === 'GET /api/version') return { api: '1', collecting: false, signIn: [], version: '0.0.0' }
  if (route === 'GET /api/status') return { attention: null, catalogue: 1, collecting: null, debug: false, extension_id: 'ext-1', lastRun: null, models: null, nextRun: null, offline: false, recovered: [], version: '0.0.0' }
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
    const rows = [{ company: 'Example Ltd', fit: FIT, id: 201, location: 'Remote', published: '2 days ago', stage: 'shortlist', title: 'Platform Engineer', unread: false }]
    const none = params.get('stage') !== 'shortlist'
    return { counts: { applied: 0, archive: 0, dismissed: 0, inbox: 0, newToday: 0, shortlist: 1 }, empty: 'No roles', matching: none ? 0 : 1, profile: 1, rows: none ? [] : rows, sourceCounts: [], total: none ? 0 : 1 }
  }
  if (route === 'GET /api/vacancies/201') return vacancy()
  if (route === 'POST /api/vacancies/201/seen') return 204
  if (route === 'GET /api/vacancies/201/application') return state.view
  if (route === 'POST /api/vacancies/201/application/paste') {
    state.pasted.push(body.text)
    return QUESTIONS.map((label) => ({ label, required: false, options: [] }))
  }
  if (route === 'POST /api/vacancies/201/application/questions') {
    state.used.push(body.map((q) => q.label))
    state.view = state.next
    return state.view
  }
  if (route === 'POST /api/vacancies/201/application/retry') {
    state.retried += 1
    state.view = view('answering', PREPARING, '', [...empty('Sifty has no answer for this yet'), city(), phone()])
    return state.view
  }
  const ready = /^POST \/api\/vacancies\/201\/application\/fields\/([^/]+)\/ready$/.exec(route)
  if (ready) {
    state.marked.push({ key: ready[1], ...body })
    state.view = { ...state.view, fields: state.view.fields.map((f) => (f.key === ready[1] ? { ...f, confirm: !body.ready, ready: body.ready, revision: f.revision + 1 } : f)) }
    return state.view
  }
  return undefined
}

async function serve(route, state) {
  const request = route.request()
  const url = new URL(request.url())
  if (url.pathname.startsWith('/api/')) {
    const reply = answers(state, request.method(), url.pathname, url.searchParams, request.postDataJSON())
    if (reply === undefined) {
      state.unanswered.push(`${request.method()} ${url.pathname}`)
      return route.fulfill({ status: 404, json: { error: 'no fixture' } })
    }
    return typeof reply === 'number' ? route.fulfill({ status: reply }) : route.fulfill({ json: reply })
  }
  const file = join(DIST, url.pathname)
  const known = url.pathname !== '/' && existsSync(file)
  if (!known && extname(url.pathname)) return route.fulfill({ status: 404 })
  return route.fulfill({ body: readFileSync(known ? file : join(DIST, 'index.html')), contentType: TYPES[extname(file)] ?? 'text/html' })
}

function extension() {
  window.chrome = {
    runtime: {
      sendMessage(_id, message, done) {
        const replies = { ping: { hosts: ['jobs.example.test'], version: '0.0.0' }, fill: { opened: true } }
        setTimeout(() => done(replies[message.kind] ?? {}), 0)
      },
    },
  }
}

async function visit(browser, width, first, run, next) {
  const phone = width === 390
  const context = await browser.newContext(phone ? { viewport: { width, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width, height: 900 } })
  const state = { view: first, next, pasted: [], used: [], retried: 0, marked: [], unanswered: [] }
  try {
    await context.addInitScript(extension)
    await context.route('**/*', (route) => serve(route, state))
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    await page.goto(`${ORIGIN}/`)
    await page.locator(phone ? '.phone-tabs button' : 'nav.stages button').filter({ hasText: 'Shortlist' }).click()
    await page.locator('.job-row').filter({ hasText: 'Platform Engineer' }).click()
    await page.getByRole('button', { name: 'Apply →' }).click()
    await page.getByRole('heading', { name: 'Application', level: 1 }).waitFor()
    await run(page, state, width)
    assert.deepEqual(state.unanswered, [])
  } finally {
    await context.close()
  }
}

async function shot(page, name, width) {
  mkdirSync(SHOTS, { recursive: true })
  await page.evaluate(() => document.querySelectorAll('.detail').forEach((e) => { e.scrollTop = 0 }))
  await page.screenshot({ path: join(SHOTS, `${name}-${width}.png`) })
}

const stepOne = (page) => page.locator('.app-steps li').first()
const stepParts = (page) => stepOne(page).locator('div').first().evaluate((el) => [...el.children].slice(1).map((c) => c.textContent.replace(/\s+/g, ' ').trim()))
const cards = (page) => page.locator('.app-card')
const row = (page, label) => page.locator('.app-asm-table tr').filter({ hasText: label })
const texts = (locator) => locator.evaluateAll((els) => els.map((e) => e.textContent))

async function assertStepLine(page, line) {
  await page.waitForFunction((text) => document.querySelector('.app-steps li')?.textContent.includes(text), line)
}

test('TestPastedAnswersAreVisibleWhilePrepared', async (t) => {
  const browser = await chromium.launch({ args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost'] })
  try {
    for (const width of [1440, 390]) {
      await t.test(`pasted questions are drafted ${width}`, () => visit(browser, width,
        view('unsupported', 'Sifty cannot read this form.', 'Paste the form', []),
        async (page, state) => {
          await page.getByPlaceholder('Why do you want to join? *').fill(QUESTIONS.join('\n'))
          await page.getByRole('button', { name: 'Find questions' }).click()
          await page.getByRole('button', { name: 'Use these questions' }).click()

          await page.locator('.app-prep').waitFor()
          assert.equal(await page.locator('.app-prep').innerText(), PREPARING)
          await assertStepLine(page, '1 answer · Assumptions confirmed')
          assert.deepEqual(await stepParts(page), ['1 answer · Assumptions confirmed', PREPARING])
          assert.equal(await cards(page).count(), 3)
          assert.deepEqual(await texts(cards(page).locator('.app-q-text')), ['Drafting…', 'Drafting…', 'Drafting…'])
          assert.equal(await page.getByText('Sifty has no answer for this yet').count(), 0)
          assert.deepEqual(state.used, [QUESTIONS])
          await shot(page, 'application-paste-preparing', width)

          state.view = view('ready', '', '', [...drafted(), city(), phone()])
          await assertStepLine(page, '4 answers · Assumptions confirmed')
          assert.deepEqual(await stepParts(page), ['4 answers · Assumptions confirmed'])
          assert.deepEqual(await texts(cards(page).locator('.app-q-text')), DRAFTS)
          assert.equal(await page.getByText('Drafting…').count(), 0)
          assert.equal(await page.locator('.app-prep').count(), 0)
          await shot(page, 'application-paste-drafted', width)
        },
        view('answering', PREPARING, '', [...empty('Sifty has no answer for this yet'), city(), phone()])))

      await t.test(`rows left to the user and assumptions are counted from what the page shows ${width}`, () => visit(browser, width,
        view('answering', PREPARING, '', [card(0, { note: 'Sifty has no answer for this yet' }), city(), phone()]),
        async (page, state) => {
          await page.locator('.app-prep').waitFor()
          await assertStepLine(page, '1 answer · Assumptions confirmed')
          assert.deepEqual(await stepParts(page), ['1 answer · Assumptions confirmed', PREPARING])
          assert.equal(await page.getByRole('button', { name: 'Continue & fill form' }).isDisabled(), false)
          assert.deepEqual(await texts(cards(page).locator('.app-q-text')), ['Drafting…'])

          const short = card(0, { source: 'drafted', values: ['Five years of Go'], confirm: true })
          state.view = view('ready', '', '', [short, city(), phone()])
          await assertStepLine(page, '2 answers · 1 assumption to check')
          assert.match(await page.locator('.app-asm-head').innerText(), /Answered from your data · 1 to confirm/)
          const left = row(page, 'Phone')
          assert.equal(await left.locator('.app-row-value').innerText(), '—')
          assert.equal(await left.locator('small').innerText(), 'Not in My data')
          assert.equal(await left.locator('.app-asm-s').innerText(), '')
          assert.equal(await left.getByRole('button', { name: 'Edit answer' }).count(), 1)
          assert.equal(await row(page, 'City').locator('.app-asm-s').innerText(), 'Your data')

          await page.getByRole('button', { name: 'Continue & fill form' }).click()
          const submit = page.getByRole('button', { name: 'Submit application' })
          await submit.waitFor()
          assert.equal(await submit.isDisabled(), true)
          await page.getByText('Confirm the 1 assumption first.').waitFor()

          await page.getByRole('button', { name: 'Confirm all' }).click()
          await assertStepLine(page, '2 answers · Assumptions confirmed')
          assert.deepEqual(state.marked, [{ key: 'q0', ready: true, revision: 1 }])
          assert.equal(await page.getByText('Confirm the 1 assumption first.').count(), 0)
          assert.equal(await submit.isDisabled(), false)
          assert.match(await page.locator('.app-asm-head').innerText(), /Answered from your data · 0 to confirm/)
          assert.equal(await page.getByRole('button', { name: 'Confirm all' }).isDisabled(), true)
        }))

      const failures = [
        ['failed with a reason', FAILED, 'Could not prepare answers:'],
        ['failed without a reason', NO_REASON, NO_REASON],
        ['interrupted', INTERRUPTED, INTERRUPTED],
      ]
      for (const [name, text, title] of failures) {
        await t.test(`preparation ${name} offers a retry ${width}`, () => visit(browser, width,
          view('failed', text, RETRY, [...empty('Sifty has no answer for this yet'), city(), phone()]),
          async (page, state) => {
            const message = page.locator('.app-msg')
            await message.waitFor()
            assert.deepEqual(await stepParts(page), ['1 answer · Assumptions confirmed', text, RETRY])
            assert.equal((await message.innerText()).replace(/\s+/g, ' ').trim(), text)
            assert.equal(await message.locator('.app-msg-t').innerText(), title)
            assert.equal(await page.locator('.app-prep').count(), 0)
            assert.equal(await cards(page).count(), 3)
            assert.deepEqual(await texts(cards(page).locator('.app-note')), Array(3).fill('Sifty has no answer for this yet'))
            assert.equal(await page.getByText('Drafting…').count(), 0)
            if (name === 'failed with a reason') await shot(page, 'application-paste-failed', width)

            await stepOne(page).getByRole('button', { name: RETRY }).click()
            await page.locator('.app-prep').waitFor()
            assert.deepEqual(await stepParts(page), ['1 answer · Assumptions confirmed', PREPARING])
            assert.equal(state.retried, 1)
            assert.equal(await page.locator('.app-msg').count(), 0)
            assert.deepEqual(await texts(cards(page).locator('.app-q-text')), ['Drafting…', 'Drafting…', 'Drafting…'])
          }))
      }
    }
  } finally {
    await browser.close()
  }
})
