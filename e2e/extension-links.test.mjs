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
const COUNTS = { applied: 0, archive: 0, dismissed: 0, inbox: 2, newToday: 0, shortlist: 1 }
const PROFILE = { domain: {}, engagementType: {}, locations: {}, name: 'Main', workMode: {}, workingTime: {}, targetRoles: ['Engineer'] }
const OPTIONS = ['currencies', 'disability', 'domains', 'engagement', 'ethnicity', 'gender', 'languageLevels', 'noticeUnits', 'paymentMethods', 'periods', 'race', 'relocation', 'skillLevels', 'veteranStatus', 'workAuthorization', 'workModes', 'workingTime']
const NAMES = { 1: 'Main', 2: 'Side' }
const ROLES = {
  101: { title: 'Backend Engineer', company: 'Northwind Games', stages: { 1: 'inbox', 2: 'inbox' } },
  102: { title: 'Support Engineer', company: 'Fernhill Labs', stages: { 1: 'inbox', 2: 'inbox' } },
  201: { title: 'Platform Engineer', company: 'Northwind Games', stages: { 1: 'shortlist', 2: 'inbox' } },
  401: { title: 'Data Engineer', company: 'Fernhill Labs', stages: { 1: 'inbox', 2: 'shortlist' } },
}

function vacancy(id, profile) {
  const role = ROLES[id]
  const stage = role.stages[profile]
  const actions = stage === 'inbox' ? [{ key: 'dismiss', label: 'Dismiss' }, { key: 'select', label: 'Select' }] : [{ key: 'apply', label: 'Apply' }, { key: 'dismiss', label: 'Not for me' }]
  return {
    actions, also_open: [], band: { brokenMust: false, bucket: 'Strong', groups: [], reasons: [], requirementsText: '', score: 80, scoredOf: 0, scoredOn: 0, text: '', tiles: [] },
    check: null, company: role.company, fit: FIT, history: [], id, listing: { html: '<p>Join us.</p>', state: '' }, location: 'Remote',
    original: '', published: '2 days ago', sources: [], stage, title: role.title, unread: false, warnings: [],
  }
}

function profiles(state) {
  return { profiles: [1, 2].map((id) => ({ active: id === state.active, id, name: NAMES[id] })) }
}

function answers(state, method, path, params, body) {
  const route = `${method} ${path}`
  const number = Number(path.split('/')[3])
  const profile = Number(params.get('profile') ?? state.active)
  if (route === 'GET /api/session') return { login: 'tester', hasPassword: true, identities: [] }
  if (route === 'GET /api/flags') return { flags: {} }
  if (route === 'GET /api/version') return { api: '1', collecting: false, signIn: [], version: '0.0.0' }
  if (route === 'GET /api/status') return { attention: null, catalogue: 1, collecting: null, debug: false, extension_id: '', lastRun: null, models: null, nextRun: null, offline: false, recovered: [], version: '0.0.0' }
  if (route === 'GET /api/work') return { load: null, running: [], waiting: [], webSearch: '' }
  if (route === 'GET /api/sources') return { auto: false, interval: '', max_age_months: null, sources: [] }
  if (route === 'GET /api/proposals') return { proposals: [] }
  if (route === 'GET /api/reference') return { countries: [], regions: [], timeZoneBands: [], options: Object.fromEntries(OPTIONS.map((name) => [name, []])) }
  if (route === 'GET /api/profiles') return profiles(state)
  if (route === 'PUT /api/active-profile') {
    state.switched.push(body.id)
    state.active = body.id
    return profiles(state)
  }
  if (/^GET \/api\/profiles\/[12]$/.test(route)) return { active: number === state.active, effective: PROFILE, headline: '', id: number, name: NAMES[number], own: PROFILE }
  if (/^GET \/api\/profiles\/[12]\/reach$/.test(route)) return { allOf: [], keywords: [], roles: [], total: 0, unseen: 0 }
  if (route === 'GET /api/exclusions') return { exclusions: [] }
  if (route === 'GET /api/me') return {}
  if (route === 'HEAD /api/me/photo') return 404
  if (route === 'GET /api/vacancies') {
    const stage = params.get('stage')
    state.lists.push({ profile, stage })
    const ids = Object.keys(ROLES).map(Number).filter((id) => ROLES[id].stages[profile] === stage)
    const rows = ids.map((id) => ({ company: ROLES[id].company, fit: FIT, id, location: 'Remote', published: '2 days ago', stage, title: ROLES[id].title, unread: false }))
    return { counts: COUNTS, empty: 'No roles', matching: rows.length, profile, rows, sourceCounts: [], total: rows.length }
  }
  if (path.startsWith('/api/vacancies/') && method === 'GET') {
    return ROLES[number] ? vacancy(number, profile) : [404, { error: 'Vacancy not found' }]
  }
  if (route === `POST /api/vacancies/${number}/seen`) return 204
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
    if (Array.isArray(reply)) return route.fulfill({ status: reply[0], json: reply[1] })
    return typeof reply === 'number' ? route.fulfill({ status: reply }) : route.fulfill({ json: reply })
  }
  const file = join(DIST, url.pathname)
  const known = url.pathname !== '/' && existsSync(file)
  if (!known && extname(url.pathname)) return route.fulfill({ status: 404 })
  return route.fulfill({ body: readFileSync(known ? file : join(DIST, 'index.html')), contentType: TYPES[extname(file)] ?? 'text/html' })
}

async function visit(browser, width, address, run) {
  const phone = width === 390
  const context = await browser.newContext(phone ? { viewport: { width, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width, height: 900 } })
  const state = { active: 1, switched: [], lists: [], unanswered: [] }
  try {
    await context.route('**/*', (route) => serve(route, state))
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    await page.goto(`${ORIGIN}/${address}`)
    await run(page, state, phone)
    assert.deepEqual(state.unanswered, [])
  } finally {
    await context.close()
  }
}

async function assertOpened(page, phone, id, profile, stage) {
  await page.getByRole('heading', { name: ROLES[id].title, level: 1 }).waitFor()
  const tab = page.locator(phone ? '.phone-tabs button.on' : 'nav.stages button.active')
  assert.match(await tab.innerText(), new RegExp(`^${stage}`))
  if (!phone) assert.equal(await page.getByTitle('Profiles').locator('.profile-switcher-name').innerText(), NAMES[profile])
}

async function assertAddress(page, rest) {
  await page.waitForFunction(() => !/(vacancy|profile|search)=/.test(location.search))
  assert.equal(new URL(page.url()).search, rest)
}

const CASES = [
  ['vacancy in another profile', '?vacancy=401&profile=2', (page, state, phone) => assertOpened(page, phone, 401, 2, 'Shortlist'), (state) => {
    assert.deepEqual(state.switched, [2])
    assert.ok(state.lists.some((l) => l.profile === 2 && l.stage === 'shortlist'), JSON.stringify(state.lists))
  }],
]

test('TestExtensionLinks', async (t) => {
  const browser = await chromium.launch({ args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost'] })
  try {
    for (const width of [1440]) {
      for (const [name, address, opens, checks] of CASES) {
        await t.test(`${name} ${width}`, () => visit(browser, width, address, async (page, state, phone) => {
          await opens(page, state, phone)
          await assertAddress(page, '')
          checks(state)
          assert.equal(await page.locator('.toast-failure').count(), 0)
        }))
      }
    }
  } finally {
    await browser.close()
  }
})
