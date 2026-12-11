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
const CHOICE = 'Are you open to relocating to Porto?'
const FORM_TEXT = ['City', 'Phone', `${QUESTIONS[0]} *`, CHOICE, 'Yes', 'No'].join('\n')
const PARAGRAPH = 'Example Ltd runs settlement services for small merchants across Europe. You will own the payout pipeline.'
const NO_QUESTIONS = "Sifty found no questions in this text. Paste the form's questions with their labels."
const REFUSED = 'This form was read from Greenhouse; Paste is only for a form that could not be read.'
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
const choice = (more) => field('relocate', CHOICE, { kind: 'choice', options: ['Yes', 'No'], ...more })
const found = () => [{ label: 'City', required: false, options: [] }, { label: 'Phone', required: false, options: [] }, { label: QUESTIONS[0], required: true, options: [] }, { label: CHOICE, required: false, options: ['Yes', 'No'] }]
const card = (i, more) => field(`q${i}`, QUESTIONS[i], { kind: 'long_text', long: true, ...more })
const empty = (note) => QUESTIONS.map((_, i) => card(i, { note }))
const drafted = () => QUESTIONS.map((_, i) => card(i, { source: 'drafted', values: [DRAFTS[i]] }))
const view = (state, text, action, fields) => ({ action, email: '', fields, state, system: 'page', text })

function vacancy() {
  const skills = [{ chips: [{ name: 'TypeScript', verdict: '✓' }], demand: 'Any', lines: ['Strong TypeScript'], skills: [{ name: 'TypeScript', have: 'Advanced' }], verdict: '✓' }]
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
    return state.refuse ? { refused: state.refuse } : state.found
  }
  if (route === 'POST /api/vacancies/201/application/questions') {
    state.calls.push(route)
    state.used.push(body.map((q) => q.label))
    state.view = state.next
    return state.view
  }
  const removed = /^DELETE \/api\/vacancies\/201\/application\/fields\/([^/]+)$/.exec(route)
  if (removed) {
    state.calls.push(route)
    const left = state.view.fields.filter((f) => f.key !== removed[1])
    state.view = left.length ? { ...state.view, fields: left } : PASTE
    return state.view
  }
  if (route === 'POST /api/vacancies/201/application/retry') {
    state.retried += 1
    state.view = view('answering', PREPARING, '', [...empty(''), city(), phone()])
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
    if (request.method() === 'POST' && url.pathname.endsWith('/application/paste')) {
      state.calls.push(`POST ${url.pathname}`)
      await state.gate
    }
    const reply = answers(state, request.method(), url.pathname, url.searchParams, request.postDataJSON())
    if (reply === undefined) {
      state.unanswered.push(`${request.method()} ${url.pathname}`)
      return route.fulfill({ status: 404, json: { error: 'no fixture' } })
    }
    if (reply.refused) return route.fulfill({ status: 409, json: { error: reply.refused } })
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
  const state = { view: first, next, used: [], retried: 0, marked: [], unanswered: [], calls: [], pasted: [], found: found(), refuse: '', gate: Promise.resolve() }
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
const noSideScroll = (page) => page.evaluate(() => [document.documentElement, document.body, ...document.querySelectorAll('.detail')].every((e) => e.scrollWidth <= e.clientWidth))
const texts = (locator) => locator.evaluateAll((els) => els.map((e) => e.textContent))

const assertStepLine = (page, line) => page.waitForFunction((text) => document.querySelector('.app-steps li')?.textContent.includes(text), line)

const field_ = (page) => page.getByRole('textbox', { name: 'Paste the form' })
const removes = (page) => page.getByRole('button', { name: 'Remove', exact: true })
const PASTE_CALL = 'POST /api/vacancies/201/application/paste'
const STORE_CALL = 'POST /api/vacancies/201/application/questions'

function paste(page, text) {
  return field_(page).evaluate((el, pasted) => {
    const data = new DataTransfer()
    data.setData('text', pasted)
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }, text)
}

function hold(state) {
  let release
  state.gate = new Promise((resolve) => { release = resolve })
  return release
}

const noOldControls = async (page) => {
  for (const name of ['Find questions', 'Use these questions', 'Add a question']) assert.equal(await page.getByRole('button', { name }).count(), 0)
  assert.equal(await page.getByRole('checkbox', { name: /Required/ }).count(), 0)
  assert.equal(await page.locator('.app-main input[type=text]').count(), 0)
  assert.equal(await page.evaluate(() => /\bRemove\b/.test(document.body.innerText)), false)
}

async function pasteAndStore(page, state) {
  const release = hold(state)
  await paste(page, FORM_TEXT)
  await page.getByText('Finding questions…').waitFor()
  return release
}

const PASTE = view('unsupported', 'Sifty cannot read this form.', 'Paste the form', [])
const DRAFTING = view('answering', PREPARING, '', [...empty(''), city(), phone()])
const NOT_ANSWERED = [...empty('Sifty has no answer for this yet'), city(), phone()]

const STORED = view('answering', PREPARING, '', [card(0), city(), phone(), choice()])
const DRAFTED = view('ready', '', '', [card(0, { source: 'drafted', values: [DRAFTS[0]] }), city(), phone(), choice({ source: 'drafted', values: ['Yes'] })])

test('TestPastedAnswersAreVisibleWhilePrepared', async (t) => {
  const browser = await chromium.launch({ args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost'] })
  try {
    await t.test('a pasted form is read and stored with no press', () => visit(browser, 1440, PASTE, async (page, state) => {
      const release = await pasteAndStore(page, state)
      assert.equal(await field_(page).isEditable(), false)
      assert.equal(await field_(page).inputValue(), FORM_TEXT)
      assert.deepEqual(state.calls, [PASTE_CALL])
      await shot(page, 'application-paste-finding', 1440)

      release()
      await page.locator('.app-prep').waitFor()
      assert.deepEqual(state.calls, [PASTE_CALL, STORE_CALL])
      assert.deepEqual(state.pasted, [FORM_TEXT])
      assert.deepEqual(state.used, [found().map((q) => q.label)])
      assert.equal(await field_(page).count(), 0)
      assert.deepEqual(await stepParts(page), ['1 answer · Assumptions confirmed', PREPARING])
      assert.equal(await row(page, 'City').locator('.app-row-value').innerText(), 'Lisbon, Portugal')
      assert.equal(await row(page, 'Phone').locator('.app-row-value').innerText(), '—')
      assert.equal(await row(page, 'Phone').locator('small').innerText(), 'Not in My data')
      assert.equal(await row(page, CHOICE).locator('.app-row-value').innerText(), 'Drafting…')
      assert.equal(await row(page, CHOICE).locator('small').innerText(), 'Yes · No')
      assert.deepEqual(await texts(cards(page).locator('.app-q-text')), ['Drafting…'])
      await shot(page, 'application-paste-applied', 1440)
    }, STORED))

    await t.test('no confirmation appears and Remove is only the trash-bin of each question', () => visit(browser, 1440, PASTE, async (page, state) => {
      const release = await pasteAndStore(page, state)
      await noOldControls(page)
      assert.equal(await removes(page).count(), 0)
      release()
      await page.locator('.app-prep').waitFor()
      await noOldControls(page)
      assert.equal(await removes(page).count(), 4)
      assert.equal(await cards(page).getByRole('button', { name: 'Remove', exact: true }).count(), 1)
      for (const label of ['City', 'Phone', CHOICE]) assert.equal(await row(page, label).getByRole('button', { name: 'Remove', exact: true }).count(), 1)

      state.view = DRAFTED
      await assertStepLine(page, '3 answers · Assumptions confirmed')
      await noOldControls(page)
      assert.equal(await removes(page).count(), 4)
    }, STORED))

    await t.test('a text with no question keeps the text and stores nothing', () => visit(browser, 1440, PASTE, async (page, state) => {
      state.found = []
      await paste(page, PARAGRAPH)
      await page.locator('.msg.broken').waitFor()
      assert.equal(await page.locator('.msg.broken').innerText(), NO_QUESTIONS)
      assert.equal(await page.locator('.refusal').count(), 0)
      assert.equal(await field_(page).inputValue(), PARAGRAPH)
      assert.equal(await field_(page).isEditable(), true)
      assert.equal(await page.getByText('Finding questions…').count(), 0)
      assert.deepEqual(state.calls, [PASTE_CALL])
      await shot(page, 'application-paste-none', 1440)
    }))

    await t.test('a refusal of the paste shows in the field', () => visit(browser, 1440, PASTE, async (page, state) => {
      state.refuse = REFUSED
      await paste(page, FORM_TEXT)
      await page.locator('.refusal').waitFor()
      assert.equal(await page.locator('.refusal').innerText(), REFUSED)
      assert.equal(await field_(page).inputValue(), FORM_TEXT)
      assert.equal(await field_(page).isEditable(), true)
      assert.deepEqual(state.calls, [PASTE_CALL])
    }))

    await t.test('typing without pasting starts nothing', () => visit(browser, 1440, PASTE, async (page, state) => {
      await field_(page).pressSequentially('City')
      await page.waitForTimeout(400)
      assert.equal(await field_(page).inputValue(), 'City')
      assert.equal(await page.getByText('Finding questions…').count(), 0)
      assert.deepEqual(state.calls, [])
    }))

    await t.test('the phone pastes the same way', async () => {
      await visit(browser, 390, PASTE, async (page, state) => {
        const release = await pasteAndStore(page, state)
        await shot(page, 'application-paste-finding', 390)
        release()
        await page.locator('.app-prep').waitFor()
        assert.equal(await row(page, CHOICE).locator('.app-row-value').innerText(), 'Drafting…')
        assert.deepEqual(await texts(cards(page).locator('.app-q-text')), ['Drafting…'])
        assert.equal(await removes(page).count(), 4)
        assert.deepEqual(state.used, [found().map((q) => q.label)])
        await shot(page, 'application-paste-applied', 390)
        assert.equal(await noSideScroll(page), true)
      }, STORED)
      await visit(browser, 390, view('unchecked', FAILED, RETRY, NOT_ANSWERED), async (page) => {
        await page.locator('.app-msg').waitFor()
        await shot(page, 'application-paste-failed', 390)
        assert.equal(await noSideScroll(page), true)
      })
    })

    await t.test('Remove takes a question off at once with nothing to confirm', () => visit(browser, 1440, DRAFTED, async (page, state) => {
      const asked = []
      page.on('dialog', (dialog) => { asked.push(dialog.message()); void dialog.dismiss() })
      await assertStepLine(page, '3 answers · Assumptions confirmed')
      await shot(page, 'application-paste-remove', 1440)
      await row(page, CHOICE).getByRole('button', { name: 'Remove', exact: true }).click()
      await row(page, CHOICE).waitFor({ state: 'detached' })
      await assertStepLine(page, '2 answers · Assumptions confirmed')
      assert.deepEqual(state.calls, ['DELETE /api/vacancies/201/application/fields/relocate'])
      assert.equal(await row(page, 'City').locator('.app-row-value').innerText(), 'Lisbon, Portugal')
      assert.deepEqual(await texts(cards(page).locator('.app-q-text')), [DRAFTS[0]])

      await cards(page).getByRole('button', { name: 'Remove', exact: true }).click()
      await cards(page).waitFor({ state: 'detached' })
      assert.deepEqual(state.calls.slice(1), ['DELETE /api/vacancies/201/application/fields/q0'])
      assert.deepEqual(asked, [])
    }))

    await t.test('removing the last question shows the empty Paste field again', () => visit(browser, 1440, PASTE, async (page, state) => {
      await paste(page, FORM_TEXT)
      await page.locator('.app-prep').waitFor()
      for (let left = 3; left >= 0; left--) {
        await removes(page).first().click()
        await page.waitForFunction((n) => document.querySelectorAll('button[aria-label=Remove]').length === n, left)
      }
      await field_(page).waitFor()
      assert.equal(await field_(page).inputValue(), '')
      assert.equal(await field_(page).isEditable(), true)
      assert.equal(await page.getByText('Finding questions…').count(), 0)
      assert.equal(await page.getByRole('button').filter({ hasText: /Find questions|Use these questions/ }).count(), 0)
      assert.equal(state.calls.filter((c) => c.startsWith('DELETE')).length, 4)
      await shot(page, 'application-paste-empty', 1440)
    }, STORED))

    await t.test('a form read from an applicant tracking system or sent by e-mail has no Remove', async () => {
      await visit(browser, 1440, { ...DRAFTED, system: 'Greenhouse' }, async (page) => {
        await assertStepLine(page, '3 answers')
        assert.equal(await row(page, 'City').count(), 1)
        assert.equal(await row(page, CHOICE).locator('small').count(), 0)
        assert.equal(await removes(page).count(), 0)
      })
      const mail = [field('email_subject', 'E-mail subject', { source: 'drafted', values: ['Platform Engineer'] }), field('email_letter', 'E-mail cover letter', { kind: 'long_text', long: true, source: 'drafted', values: [DRAFTS[0]] })]
      await visit(browser, 1440, { ...view('ready', '', '', mail), system: 'email', email: 'jobs@example.test' }, async (page) => {
        await cards(page).first().waitFor()
        assert.equal(await cards(page).count(), 2)
        assert.equal(await removes(page).count(), 0)
      })
    })

    await t.test('rows left to the user and assumptions are counted from what the page shows', () => visit(browser, 1440,
      view('answering', PREPARING, '', [card(0), phone()]),
      async (page, state) => {
        await page.locator('.app-prep').waitFor()
        assert.deepEqual(await stepParts(page), ['0 answers · Assumptions confirmed', PREPARING])

        state.view = view('ready', '', '', [card(0, { source: 'drafted', values: ['Five years of Go'], confirm: true }), city(), phone()])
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

    for (const [text, title] of [[FAILED, 'Could not prepare answers:'], [NO_REASON, NO_REASON], [INTERRUPTED, INTERRUPTED]]) {
      await t.test(`preparation says ${text}`, () => visit(browser, 1440, view('unchecked', text, RETRY, NOT_ANSWERED), async (page, state) => {
        await page.locator('.app-msg').waitFor()
        assert.deepEqual(await stepParts(page), ['1 answer · Assumptions confirmed', text, RETRY])
        assert.equal(await page.locator('.app-msg .app-msg-t').innerText(), title)
        assert.deepEqual(await texts(cards(page).locator('.app-q-text')), Array(3).fill('Sifty has no answer for this yet'))
        assert.equal(await page.getByText('No answer yet').count(), 0)
        assert.equal(await page.getByText('Drafting…').count(), 0)
        if (text === FAILED) await shot(page, 'application-paste-failed', 1440)

        await stepOne(page).getByRole('button', { name: RETRY }).click()
        await page.locator('.app-prep').waitFor()
        assert.deepEqual(await stepParts(page), ['1 answer · Assumptions confirmed', PREPARING])
        assert.equal(state.retried, 1)
        assert.deepEqual(await texts(cards(page).locator('.app-q-text')), ['Drafting…', 'Drafting…', 'Drafting…'])
      }))
    }
  } finally {
    await browser.close()
  }
})
