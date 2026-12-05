import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import ts from 'typescript'

const ORIGIN = 'http://sifty.test'
const DIST = fileURLToPath(new URL('../dist/', import.meta.url))
const SRC = fileURLToPath(new URL('../src/', import.meta.url))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' }
const FIT = { brokenMust: false, bucket: 'Strong', dimmed: false, requirementsText: '', score: 80, text: '80' }
const STATUS = { attention: null, catalogue: 1, collecting: null, debug: false, extension_id: '', lastRun: null, models: null, nextRun: null, offline: false, recovered: [], version: '0.0.0' }
const PROFILE = { domain: {}, engagementType: {}, locations: {}, name: 'Main', workMode: {}, workingTime: {}, targetRoles: ['Engineer'] }
const OPTIONS = ['currencies', 'disability', 'domains', 'engagement', 'ethnicity', 'gender', 'languageLevels', 'noticeUnits', 'paymentMethods', 'periods', 'race', 'relocation', 'skillLevels', 'veteranStatus', 'workAuthorization', 'workModes', 'workingTime']
const ALL = 'All profiles'
const VACANCIES = [
  { id: 101, title: 'Backend Engineer', company: 'Example Ltd' },
  { id: 102, title: 'Sales Engineer', company: 'Example Ltd' },
  { id: 103, title: 'Sales Analyst', company: 'Orchard Works Ltd' },
  { id: 104, title: 'Data Engineer', company: 'Orchard Works Ltd' },
]
const ADMIN_ROWS = [['Quillmark Ltd', 'company · All profiles'], ['unpaid', 'word · All profiles'], ['internship', 'word · All profiles']]
const MEMBER_ROWS = [['Brightfield Co', 'company · All profiles'], ['volunteer', 'word · All profiles']]
const ENTRIES = [
  ['tester', 'company', 'Quillmark Ltd'], ['tester', 'word', 'unpaid'], ['tester', 'word', 'internship'],
  ['guest', 'company', 'Brightfield Co'], ['guest', 'word', 'volunteer'],
  ['other', 'company', 'Somebody Else Ltd'], ['other', 'word', 'secret'],
]

function fresh(login, admin, entries = ENTRIES) {
  return {
    login, admin, fail: {}, failed: [], unanswered: [], next: 1,
    entries: entries.map(([owner, kind, value], id) => ({ id: id + 1, owner, kind, value, scope: ALL })),
  }
}

function hidden(state, vacancy, entry) {
  const mine = entry ? [entry] : state.entries.filter((e) => e.owner === state.login)
  return mine.some((e) => e.kind === 'company'
    ? e.value.toLowerCase() === vacancy.company.toLowerCase()
    : `${vacancy.title} ${vacancy.company}`.toLowerCase().includes(e.value.toLowerCase()))
}

function listing(state) {
  return { exclusions: state.entries.filter((e) => e.owner === state.login).map(({ id, kind, value, scope }) => ({ id, kind, value, scope })) }
}

function vacancy(row) {
  const actions = [{ key: 'dismiss', label: 'Dismiss' }, { key: 'select', label: 'Select' }, { key: 'block', label: 'Block company' }]
  return {
    actions, also_open: [], band: { brokenMust: false, bucket: 'Strong', groups: [], reasons: [], requirementsText: '', score: 80, scoredOf: 0, scoredOn: 0, text: '', tiles: [] },
    check: null, company: row.company, fit: FIT, history: [], id: row.id, listing: { html: '<p>Join us.</p>', state: '' }, location: 'Remote',
    original: '', published: '2 days ago', sources: [], stage: 'inbox', title: row.title, unread: false, warnings: [],
  }
}

function answers(state, method, path, params, body) {
  const route = `${method} ${path}`
  const id = Number(path.split('/')[3])
  const mode = state.fail[route]
  if (mode) {
    state.failed.push(`${route} ${mode}`)
    return mode === 'abort' ? 'abort' : { status: 400, json: { error: '' } }
  }
  if (route === 'GET /api/session') return { login: state.login, admin: state.admin, hasPassword: true, identities: [] }
  if (route === 'GET /api/flags') return { flags: {} }
  if (route === 'GET /api/version') return { api: '1', collecting: false, signIn: [], version: '0.0.0' }
  if (route === 'GET /api/status' || route === 'POST /api/collection/start') return STATUS
  if (route === 'GET /api/models') return { allowPaidBulk: false, dailyLimit: 0, paused: false, preciseReading: false, providers: [], todayCalls: 0, work: [] }
  if (route === 'GET /api/work') return { load: null, running: [], waiting: [], webSearch: '' }
  if (route === 'GET /api/sources') return { auto: false, interval: '', max_age_months: null, sources: [] }
  if (route === 'GET /api/proposals') return { proposals: [] }
  if (route === 'GET /api/reference') return { countries: [], regions: [], timeZoneBands: [], options: Object.fromEntries(OPTIONS.map((name) => [name, []])) }
  if (route === 'GET /api/profiles') return { profiles: [{ active: true, id: 1, name: 'Main' }] }
  if (route === 'GET /api/profiles/1') return { active: true, effective: PROFILE, headline: '', id: 1, name: 'Main', own: PROFILE }
  if (route === 'GET /api/profiles/1/reach') return { allOf: [], keywords: [], roles: [], total: 0, unseen: 0 }
  if (route === 'GET /api/me') return {}
  if (route === 'HEAD /api/me/photo') return 404
  if (route === 'GET /api/exclusions') return listing(state)
  if (route === 'GET /api/exclusions/preview') {
    const entry = { kind: params.get('kind'), value: params.get('value') }
    return { text: `Would hide ${VACANCIES.filter((v) => hidden(state, v, entry)).length} roles` }
  }
  if (route === 'POST /api/exclusions') {
    state.entries.push({ id: 100 + state.next++, owner: state.login, kind: body.kind, value: body.value, scope: body.profile ? 'Main' : ALL })
    return listing(state)
  }
  if (route === 'DELETE /api/exclusions') {
    state.entries = state.entries.filter((e) => e.id !== body.id)
    return listing(state)
  }
  if (route === 'GET /api/vacancies') {
    const rows = params.get('stage') === 'inbox' ? VACANCIES.filter((v) => !hidden(state, v)) : []
    const list = rows.map((v) => ({ company: v.company, fit: FIT, id: v.id, location: 'Remote', published: '2 days ago', stage: 'inbox', title: v.title, unread: false }))
    return { counts: { applied: 0, archive: 0, dismissed: 0, inbox: list.length, newToday: 0, shortlist: 0 }, empty: 'No roles', matching: list.length, profile: 1, rows: list, sourceCounts: [], total: list.length }
  }
  if (route === `GET /api/vacancies/${id}`) return vacancy(VACANCIES.find((v) => v.id === id))
  if (route === `POST /api/vacancies/${id}/seen`) return 204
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
    if (reply === 'abort') return route.abort('failed')
    if (typeof reply === 'number') return route.fulfill({ status: reply })
    return reply.status ? route.fulfill(reply) : route.fulfill({ json: reply })
  }
  const file = join(DIST, url.pathname)
  const known = url.pathname !== '/' && existsSync(file)
  if (!known && extname(url.pathname)) return route.fulfill({ status: 404 })
  return route.fulfill({ body: readFileSync(known ? file : join(DIST, 'index.html')), contentType: TYPES[extname(file)] ?? 'text/html' })
}

async function until(read, expected) {
  let seen
  for (let i = 0; i < 50; i++) {
    seen = await read()
    if (JSON.stringify(seen) === JSON.stringify(expected)) return
    await new Promise((done) => setTimeout(done, 100))
  }
  assert.deepEqual(seen, expected)
}

async function assertNoOldName(page) {
  const found = await page.evaluate(() => {
    const labels = [...document.querySelectorAll('[aria-label],[title],[placeholder],[alt]')]
      .flatMap((e) => ['aria-label', 'title', 'placeholder', 'alt'].map((name) => e.getAttribute(name)))
    return [document.body.innerText, ...labels].filter((text) => /exclu/i.test(text ?? ''))
  })
  assert.deepEqual(found, [])
}

async function visit(browser, width, who, run) {
  const phone = width === 390
  const context = await browser.newContext(phone ? { viewport: { width, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width, height: 900 } })
  const state = typeof who === 'string' ? fresh(who, who === 'tester') : who
  try {
    await context.route('**/*', (route) => serve(route, state))
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    await page.goto(`${ORIGIN}/`)
    await run(page, state)
    await assertNoOldName(page)
    assert.deepEqual(state.unanswered, [])
  } finally {
    await context.close()
  }
}

const inbox = async (page) => {
  const text = (await page.locator('.job-row').allInnerTexts()).join('\n')
  return VACANCIES.filter((v) => text.includes(v.title)).map((v) => v.title)
}
const titles = (...ids) => ids.map((id) => VACANCIES.find((v) => v.id === id).title)
const rows = (page) => page.evaluate(() => [...document.querySelectorAll('.band-row .band-label')].map((l) => [l.querySelector('strong').textContent, l.querySelector('small').textContent]))
const toggleSettings = (page) => page.getByRole('button', { name: 'Settings', exact: true }).click()
const menu = (page) => page.locator('nav.settings-nav button').allInnerTexts()
const field = (page) => page.getByRole('textbox', { name: 'Value to blacklist', exact: true })

async function openBlacklist(page) {
  await toggleSettings(page)
  await page.locator('nav.settings-nav button').filter({ hasText: /^Blacklist$/ }).click()
  await page.getByRole('heading', { name: 'Blacklist', level: 1 }).waitFor()
  await assertNoOldName(page)
}

const phoneList = (page) => page.locator('.phone-row').allInnerTexts()

async function add(page, word, kind = 'Word') {
  await page.locator('.choice button').filter({ hasText: kind }).click()
  await field(page).fill(word)
}

const click = (page, name) => page.getByRole('button', { name, exact: true }).click()

async function notice(page, text) {
  await page.getByText(text).first().waitFor()
}

async function profileSearch(page) {
  await page.getByTitle('Profiles').click()
  await page.getByRole('menuitemradio', { name: /Main/ }).click()
  await page.getByRole('heading', { name: 'Search', exact: true }).waitFor()
}

function sourceStrings() {
  const found = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) { if (path !== join(SRC, 'api')) walk(path) }
      else if (/\.tsx?$/.test(entry.name)) {
        const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
        const visit = (node) => {
          if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return
          if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) {
            found.push({ file: path.slice(SRC.length), text: node.text })
          }
          ts.forEachChild(node, visit)
        }
        visit(file)
      }
    }
  }
  walk(SRC)
  return found
}

const INTERNAL = new Set(['exclusions', 'excluded-words', 'sites-add-form add-exclusion'])

test('TestSettingsBlacklist', async (t) => {
  const browser = await chromium.launch({ args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost'] })
  try {
    await t.test('administrator 1440 sees the renamed section and its entries', () => visit(browser, 1440, 'tester', async (page) => {
      await toggleSettings(page)
      await page.locator('nav.settings-nav button').first().waitFor()
      const names = await menu(page)
      assert.ok(names.includes('Blacklist'), names.join())
      assert.ok(!names.some((n) => /exclusions/i.test(n)), names.join())
      await page.locator('nav.settings-nav button').filter({ hasText: /^Blacklist$/ }).click()
      assert.equal(await page.locator('.settings-head h1').innerText(), 'Blacklist')
      assert.equal(await page.locator('section.band .band-about h2').innerText(), 'Blacklist')
      assert.equal(await page.locator('.settings-head .lead').innerText(), 'Companies and words that hide a vacancy.')
      await until(() => rows(page), ADMIN_ROWS)
    }))

    await t.test('member 1440 sees Blacklist, Browser extension and only the account rows', () => visit(browser, 1440, 'guest', async (page) => {
      await toggleSettings(page)
      await until(() => menu(page), ['Blacklist', 'Browser extension'])
      await page.locator('nav.settings-nav button').filter({ hasText: /^Blacklist$/ }).click()
      await until(() => rows(page), MEMBER_ROWS)
    }))

    await t.test('no entries says the blacklist is empty', () => visit(browser, 1440, fresh('tester', true, []), async (page) => {
      await openBlacklist(page)
      await page.getByText('The blacklist is empty.', { exact: true }).waitFor()
      assert.deepEqual(await rows(page), [])
    }))

    await t.test('a word is previewed, added, hides vacancies and is removed', () => visit(browser, 1440, 'tester', async (page) => {
      await until(() => inbox(page), titles(101, 102, 103, 104))
      await openBlacklist(page)
      await add(page, 'sales')
      await page.getByText('Would hide 2 roles', { exact: true }).waitFor()
      await click(page, 'Add')
      await until(() => rows(page), [...ADMIN_ROWS, ['sales', 'word · All profiles']])
      await toggleSettings(page)
      await until(() => inbox(page), titles(101, 104))
      await openBlacklist(page)
      await click(page, 'Remove sales')
      await until(() => rows(page), ADMIN_ROWS)
      await toggleSettings(page)
      await until(() => inbox(page), titles(101, 102, 103, 104))
    }))

    await t.test('failed add shows the renamed message', () => visit(browser, 1440, 'tester', async (page, state) => {
      await openBlacklist(page)
      await add(page, 'sales')
      for (const [mode, count] of [['refuse', 1], ['abort', 2]]) {
        state.fail['POST /api/exclusions'] = mode
        await click(page, 'Add')
        await until(async () => state.failed.length, count)
        await page.getByRole('alert').filter({ hasText: 'Could not add to the blacklist.' }).waitFor()
      }
      assert.deepEqual(state.failed, ['POST /api/exclusions refuse', 'POST /api/exclusions abort'])
      assert.equal(state.entries.length, ENTRIES.length)
    }))

    await t.test('failed remove shows the renamed message', () => visit(browser, 1440, 'tester', async (page, state) => {
      await openBlacklist(page)
      for (const [mode, count] of [['refuse', 1], ['abort', 2]]) {
        state.fail['DELETE /api/exclusions'] = mode
        await click(page, 'Remove unpaid')
        await until(async () => state.failed.length, count)
        await notice(page, 'Could not remove from the blacklist.')
      }
      assert.deepEqual(state.failed, ['DELETE /api/exclusions refuse', 'DELETE /api/exclusions abort'])
      assert.equal(state.entries.length, ENTRIES.length)
    }))

    await t.test('Block company adds an all-profiles row and hides its vacancies', () => visit(browser, 1440, 'tester', async (page) => {
      await page.locator('.job-row').filter({ hasText: 'Backend Engineer' }).click()
      await page.getByRole('heading', { name: 'Backend Engineer', level: 1 }).waitFor()
      await click(page, 'Block company')
      await until(() => inbox(page), titles(103, 104))
      await openBlacklist(page)
      await until(() => rows(page), [...ADMIN_ROWS, ['Example Ltd', 'company · All profiles']])
    }))

    await t.test('Profile Search names the blacklisted words in its failures', () => visit(browser, 1440, 'tester', async (page, state) => {
      state.fail['GET /api/exclusions'] = 'refuse'
      await profileSearch(page)
      await notice(page, 'The blacklisted words could not be loaded.')
      delete state.fail['GET /api/exclusions']
      state.fail['POST /api/exclusions'] = 'refuse'
      await page.reload()
      await profileSearch(page)
      await page.getByRole('button', { name: 'Edit Search' }).click()
      await page.getByRole('textbox', { name: 'Except', exact: true }).fill('spam')
      await page.keyboard.press('Enter')
      await notice(page, 'Could not change the blacklisted words')
      assert.deepEqual(state.failed, ['GET /api/exclusions refuse', 'POST /api/exclusions refuse'])
    }))

    await t.test('phone 390 administrator lists Settings rows and opens Blacklist', () => visit(browser, 390, 'tester', async (page) => {
        await page.locator('.phone-gear').click()
        await until(() => phoneList(page).then((l) => l.slice(0, 4)), ['Sources', 'Blacklist', 'Models', 'Vacancy page'])
        await page.locator('.phone-row').filter({ hasText: /^Blacklist$/ }).click()
        await page.getByRole('heading', { name: 'Blacklist', level: 1, exact: true }).waitFor()
        await until(() => rows(page), ADMIN_ROWS)
    }))

    await t.test('phone 390 member lists Blacklist and the account rows and opens Blacklist', () => visit(browser, 390, 'guest', async (page) => {
        await page.locator('.phone-gear').click()
        await until(() => phoneList(page).then((l) => l.slice(0, 1)), ['Blacklist'])
        assert.ok((await phoneList(page)).includes('Sign out'))
        await page.locator('.phone-row').filter({ hasText: /^Blacklist$/ }).click()
        await page.getByRole('heading', { name: 'Blacklist', level: 1, exact: true }).waitFor()
        await until(() => rows(page), MEMBER_ROWS)
    }))

    await t.test('the value field is named Value to blacklist', () => visit(browser, 1440, 'tester', async (page) => {
      await openBlacklist(page)
      await field(page).waitFor()
      assert.equal(await page.locator('input[aria-label="Value to blacklist"]').count(), 1)
    }))

    await t.test('no string literal or JSX text in src names an exclusion', () => {
      const old = sourceStrings().filter(({ text }) => /exclu/i.test(text) && !INTERNAL.has(text))
      assert.deepEqual(old, [])
    })
  } finally {
    await browser.close()
  }
})
