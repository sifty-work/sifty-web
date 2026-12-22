import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ORIGIN = 'http://sifty.test'
const DIST = fileURLToPath(new URL('../dist/', import.meta.url))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' }
const COUNTS = { applied: 0, archive: 0, dismissed: 0, inbox: 6, newToday: 0, shortlist: 2 }
const PROFILE = { domain: {}, engagementType: {}, locations: {}, name: 'Main', workMode: {}, workingTime: {}, targetRoles: ['Engineer'] }
const OPTIONS = ['currencies', 'disability', 'domains', 'engagement', 'ethnicity', 'gender', 'languageLevels', 'noticeUnits', 'paymentMethods', 'periods', 'race', 'relocation', 'skillLevels', 'veteranStatus', 'workAuthorization', 'workModes', 'workingTime']
const LAYOUT = { Digit1: '&', Digit2: 'é', Digit3: '"', Digit4: "'", Digit5: '(', Digit6: '-', Digit7: 'è', Digit8: '_' }
const INBOX_LABELS = ['Title', 'Seniority', 'Skills', 'Other details', 'Terms', 'Company', "Can't find the listing"]

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'))
const TITLE_TERMS = fixture('inbox-title-terms')
const NO_PREDICTION = fixture('inbox-no-prediction')
const SENIORITY = fixture('inbox-seniority')
const SHORTLIST = fixture('shortlist-title-terms')

const role = (base, id, title) => ({ ...structuredClone(base), id, title })
const marksOf = (view) => view.actions.find((a) => a.key === 'dismiss').marks
const codeOf = (view, label) => marksOf(view).find((m) => m.label === label).code
const withoutMarks = (view) => {
  const copy = structuredClone(view)
  for (const action of copy.actions) delete action.marks
  return copy
}
const APPLICATION = { action: '', email: '', fields: [], state: 'ready', system: 'page', text: '' }
const sent = (from, to, extra = {}) => ({ profile: 1, from, to, includeUnlisted: false, ...extra })

function answers(state, method, path, params, body) {
  const route = `${method} ${path}`
  const number = Number(path.split('/')[3])
  if (route === 'GET /api/session') return { login: 'tester', hasPassword: true, identities: [] }
  if (route === 'GET /api/flags') return { flags: state.flags }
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
  if (route === 'GET /api/vacancies') {
    const rows = [...state.views.values()].filter((v) => v.stage === params.get('stage')).map(rowOf)
    return { counts: COUNTS, empty: 'No roles', matching: rows.length, profile: 1, rows, sourceCounts: [], total: rows.length }
  }
  if (route === `GET /api/vacancies/${number}`) return state.views.get(number)
  if (route === `GET /api/vacancies/${number}/application`) return state.views.has(number) ? APPLICATION : 404
  if (route === 'GET /api/said') return { items: [] }
  if (route === `POST /api/vacancies/${number}/decision`) {
    state.posted.push(body)
    if (state.refuse) return [422, { error: 'The server refused this decision.' }]
    state.views.get(number).stage = body.to
    return { counts: COUNTS, row: rowOf(state.views.get(number)) }
  }
  return undefined
}

function rowOf(view) {
  return { company: view.company, fit: view.fit, id: view.id, location: view.location, published: view.published, stage: view.stage, title: view.title, unread: false }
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
    if (Array.isArray(reply)) return route.fulfill({ status: reply[0], json: reply[1] })
    return typeof reply === 'number' ? route.fulfill({ status: reply }) : route.fulfill({ json: reply })
  }
  const file = join(DIST, url.pathname)
  const known = url.pathname !== '/' && existsSync(file)
  if (!known && extname(url.pathname)) return route.fulfill({ status: 404 })
  return route.fulfill({ body: readFileSync(known ? file : join(DIST, 'index.html')), contentType: TYPES[extname(file)] ?? 'text/html' })
}

async function visit(views, run, { width = 1440, flagged = true } = {}) {
  const browser = await chromium.launch({ args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost'] })
  const phone = width === 390
  try {
    const context = await browser.newContext(phone ? { viewport: { width, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width, height: 900 } })
    const state = { views: new Map(views.map((v) => [v.id, v])), flags: flagged ? { dismiss_reasons_v1: true } : {}, posted: [], refuse: false, unanswered: [] }
    await context.route('**/*', (route) => serve(route, state))
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    await page.goto(`${ORIGIN}/`)
    await run(page, state, phone)
    assert.deepEqual(state.unanswered, [])
    await context.close()
  } finally {
    await browser.close()
  }
}

async function open(page, title, stage = 'Inbox', phone = false) {
  if (stage !== 'Inbox') await page.locator(phone ? '.phone-tabs button' : 'nav.stages button').filter({ hasText: stage }).click()
  await page.locator('.job-row').filter({ hasText: title }).click()
  await page.getByRole('heading', { name: title, level: 1 }).waitFor()
  await page.locator('.detail-held').waitFor({ state: 'detached' })
}

const panel = (page) => page.getByRole('group', { name: "What didn't fit?", exact: true })
const notForMe = (page) => page.getByRole('button', { name: /^Not for me/ })
const dismiss = (page) => page.getByRole('button', { name: /^Dismiss/ })
const ticks = (page) => panel(page).locator('.rc-row').evaluateAll((rows) => rows.map((row) => [row.querySelector('.rc-label').textContent, row.querySelector('input').checked]))
const ticked = async (page) => (await ticks(page)).filter(([, on]) => on).map(([label]) => label)
const toggle = (page, label) => panel(page).locator('.rc-row').filter({ hasText: label }).locator('.rc-box').click()
const layoutKey = (page, code) => page.evaluate(([c, key]) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code: c, key, bubbles: true, cancelable: true })), [code, LAYOUT[code]])
const settle = (page) => page.waitForTimeout(200)

async function posted(state, count) {
  const deadline = Date.now() + 5000
  while (state.posted.length < count && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 25))
  return state.posted
}

async function assertRows(page, labels, ticksNow) {
  assert.deepEqual((await ticks(page)).map(([label]) => label), labels)
  assert.deepEqual(await ticked(page), ticksNow)
}

test('TestDismissReasonsPanel outcome table', () => {
  const guessed = [1, 2, 3, 4].map((id) => role(TITLE_TERMS, id, `Analyst ${id}`))
  const plain = [role(NO_PREDICTION, 5, 'Analyst 5')]
  return visit([...guessed, ...plain], async (page, state) => {
    await open(page, 'Analyst 1')
    const dismissed = async (count, reasons, outcome) => {
      await notForMe(page).click()
      assert.deepEqual((await posted(state, count)).at(-1), sent('inbox', 'dismissed', { reasons, outcome }))
      assert.equal(state.posted.length, count)
    }

    await assertRows(page, INBOX_LABELS, ['Title', 'Terms'])
    await dismissed(1, ['title', 'terms'], 'accepted')

    await page.getByRole('heading', { name: 'Analyst 2', level: 1 }).waitFor()
    await assertRows(page, INBOX_LABELS, ['Title', 'Terms'])
    await toggle(page, 'Terms')
    await toggle(page, 'Terms')
    await dismissed(2, ['title', 'terms'], 'accepted')

    await page.getByRole('heading', { name: 'Analyst 3', level: 1 }).waitFor()
    await assertRows(page, INBOX_LABELS, ['Title', 'Terms'])
    await toggle(page, 'Terms')
    await toggle(page, 'Company')
    await assertRows(page, INBOX_LABELS, ['Title', 'Company'])
    await dismissed(3, ['title', 'company'], 'adjusted')

    await page.getByRole('heading', { name: 'Analyst 4', level: 1 }).waitFor()
    await assertRows(page, INBOX_LABELS, ['Title', 'Terms'])
    await toggle(page, 'Title')
    await toggle(page, 'Terms')
    await assertRows(page, INBOX_LABELS, [])
    await dismissed(4, [], 'adjusted')

    await page.getByRole('heading', { name: 'Analyst 5', level: 1 }).waitFor()
    await assertRows(page, INBOX_LABELS, [])
    assert.equal(await panel(page).locator('.rc-sr').count(), 0)
    assert.equal(await panel(page).locator('.rc-why').count(), 0)
    assert.equal(await page.locator('.rc-panel button').count(), 1)
    await dismissed(5, [], 'own')
  })
})

test('TestDismissReasonsPanel Dismiss and N in Inbox send no reasons', () => visit([role(TITLE_TERMS, 1, 'Staff Engineer'), role(TITLE_TERMS, 2, 'Data Engineer')], async (page, state) => {
  await open(page, 'Staff Engineer')
  await toggle(page, 'Company')
  await dismiss(page).click()
  assert.deepEqual(await posted(state, 1), [sent('inbox', 'dismissed')])
  await open(page, 'Data Engineer')
  await toggle(page, 'Company')
  await page.keyboard.press('KeyN')
  assert.deepEqual(await posted(state, 2), [sent('inbox', 'dismissed'), sent('inbox', 'dismissed')])
  await settle(page)
  assert.equal(state.posted.length, 2)
}))

test('TestDismissReasonsPanel Shortlist N sends Not for me', () => visit([role(SHORTLIST, 1, 'Staff Engineer'), role(SHORTLIST, 2, 'Data Engineer')], async (page, state) => {
  await open(page, 'Staff Engineer', 'Shortlist')
  await toggle(page, 'Closed or outdated')
  await page.keyboard.press('KeyN')
  const codes = ['title', 'terms', codeOf(SHORTLIST, 'Closed or outdated')]
  assert.deepEqual(await posted(state, 1), [sent('shortlist', 'dismissed', { reasons: codes, outcome: 'adjusted' })])
  await settle(page)
  assert.equal(state.posted.length, 1)
  assert.equal(await page.getByRole('menu').count(), 0)
}))

test('TestDismissReasonsPanel keys Escape', () => visit([role(TITLE_TERMS, 1, 'Staff Engineer'), role(TITLE_TERMS, 2, 'Data Engineer')], async (page, state) => {
  await open(page, 'Staff Engineer')
  await page.evaluate(() => document.activeElement.blur())
  state.refuse = true
  await page.keyboard.press('Enter')
  await posted(state, 1)
  const message = page.locator('[data-sonner-toast]').filter({ hasText: 'The server refused this decision.' })
  await message.waitFor()
  await page.getByRole('heading', { name: 'Staff Engineer', level: 1 }).waitFor()
  await assertRows(page, INBOX_LABELS, ['Title', 'Terms'])

  state.refuse = false
  await layoutKey(page, 'Digit6')
  await assertRows(page, INBOX_LABELS, ['Title', 'Terms', 'Company'])
  await page.keyboard.press('Escape')
  await assertRows(page, INBOX_LABELS, [])
  await settle(page)
  assert.equal(await message.count(), 1, 'the first Escape only clears the ticks')
  await page.keyboard.press('Escape')
  await message.waitFor({ state: 'detached' })
  assert.equal(state.posted.length, 1, 'Escape sends nothing')
}))

test('TestDismissReasonsPanel keys other vacancy', () => visit([role(TITLE_TERMS, 1, 'Staff Engineer'), role(SENIORITY, 2, 'Data Engineer')], async (page, state) => {
  await open(page, 'Staff Engineer')
  await layoutKey(page, 'Digit2')
  await assertRows(page, INBOX_LABELS, ['Title', 'Seniority', 'Terms'])
  await open(page, 'Data Engineer')
  await assertRows(page, INBOX_LABELS, ['Seniority'])
  await open(page, 'Staff Engineer')
  await assertRows(page, INBOX_LABELS, ['Title', 'Terms'])
  assert.equal(state.posted.length, 0)
}))

test('TestDismissReasonsPanel keys on a button', () => visit([role(TITLE_TERMS, 1, 'Staff Engineer'), role(TITLE_TERMS, 2, 'Data Engineer')], async (page, state) => {
  await open(page, 'Staff Engineer')
  await page.locator('.job-row', { hasText: 'Data Engineer' }).focus()
  await page.keyboard.press('Enter')
  await settle(page)
  assert.equal(state.posted.length, 0)
  await open(page, 'Staff Engineer')
  await dismiss(page).focus()
  await page.keyboard.press('Enter')
  assert.deepEqual(await posted(state, 1), [sent('inbox', 'dismissed')])
  await settle(page)
  assert.equal(state.posted.length, 1)
}))

test('TestDismissReasonsPanel flag off Shortlist', () => visit([role(withoutMarks(SHORTLIST), 1, 'Staff Engineer')], async (page, state) => {
  await open(page, 'Staff Engineer', 'Shortlist')
  await page.getByRole('button', { name: 'Apply →' }).waitFor()
  assert.equal(await page.locator('.rc-panel').count(), 0)
  await notForMe(page).click()
  const items = page.getByRole('menu').getByRole('menuitem')
  assert.deepEqual(await items.allInnerTexts(), ['Not interested', "I don't qualify", 'Closed or outdated', 'Already applied'])
  await items.filter({ hasText: "I don't qualify" }).click()
  assert.deepEqual(await posted(state, 1), [sent('shortlist', 'dismissed', { reason: 'not_qualified' })])
}, { flagged: false }))

const applicationPage = (page) => page.getByRole('heading', { name: 'Application', level: 1, exact: true })
const applicationReasons = (page) => page.locator('.app-page .overview-side .rc-panel')

test('TestDismissReasonsPanel Application page sends one decision', async () => {
  await visit([role(SHORTLIST, 1, 'Staff Engineer')], async (page, state) => {
    await open(page, 'Staff Engineer', 'Shortlist')
    await page.getByRole('button', { name: 'Apply →' }).click()
    await applicationPage(page).waitFor()
    await applicationReasons(page).waitFor()
    assert.equal(await page.locator('.rc-panel').count(), 1)
    assert.equal(await applicationReasons(page).locator('kbd').count(), 0)
    assert.deepEqual(await ticked(page), ['Title', 'Terms'])
    assert.equal(state.posted.length, 0)

    await toggle(page, 'Terms')
    await toggle(page, 'Closed or outdated')
    assert.deepEqual(await ticked(page), ['Title', 'Closed or outdated'])
    await settle(page)
    assert.equal(state.posted.length, 0)

    await notForMe(page).click()
    assert.deepEqual(await posted(state, 1), [sent('shortlist', 'dismissed', { reasons: ['title', codeOf(SHORTLIST, 'Closed or outdated')], outcome: 'adjusted' })])
    await settle(page)
    assert.equal(state.posted.length, 1)
    await applicationPage(page).waitFor()
  })

  await visit([role(SHORTLIST, 1, 'Staff Engineer')], async (page, state) => {
    await open(page, 'Staff Engineer', 'Shortlist', true)
    await page.getByRole('button', { name: 'Apply →' }).click()
    await applicationPage(page).waitFor()
    await notForMe(page).waitFor()
    assert.equal(await page.getByRole('checkbox').count(), 0)
    assert.equal(state.posted.length, 0)

    await notForMe(page).click()
    assert.deepEqual(await posted(state, 1), [sent('shortlist', 'dismissed')])
    await settle(page)
    assert.equal(state.posted.length, 1)
  }, { width: 390 })
})
