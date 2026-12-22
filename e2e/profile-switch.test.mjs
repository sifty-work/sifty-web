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
const NAMES = { 1: 'First', 2: 'Second' }
const ROLES = { 1: { id: 201, title: 'Platform Engineer' }, 2: { id: 301, title: 'Data Engineer' } }
const APPLICATION = { action: '', email: '', fields: [], state: 'ready', system: 'page', text: '' }

const profiles = (active) => ({ profiles: [1, 2].map((id) => ({ active: id === active, id, name: NAMES[id] })) })

function vacancy({ id, title }) {
  return {
    actions: [{ key: 'apply', label: 'Apply', url: `https://jobs.example.test/apply/${id}` }, { key: 'dismiss', label: 'Not for me' }], also_open: [],
    band: { brokenMust: false, bucket: 'Strong', groups: [], reasons: [], requirementsText: '', score: 80, scoredOf: 4, scoredOn: 4, text: '', tiles: [] },
    check: null, company: 'Example Ltd', fit: FIT, history: [], id, listing: { html: '<p>Join Example Ltd.</p>', state: '' }, location: 'Remote',
    original: '', published: '2 days ago', sources: [], stage: 'shortlist', title, unread: true, warnings: [],
  }
}

function answers(state, method, path, params, body) {
  const route = `${method} ${path}`
  const number = Number(path.split('/')[3])
  const role = Object.values(ROLES).find((r) => r.id === number)
  if (route === 'GET /api/session') return { login: 'tester', hasPassword: true, identities: [] }
  if (route === 'GET /api/flags') return { flags: {} }
  if (route === 'GET /api/version') return { api: '1', collecting: false, signIn: [], version: '0.0.0' }
  if (route === 'GET /api/status') return { attention: null, catalogue: 1, collecting: null, debug: false, extension_id: '', lastRun: null, models: null, nextRun: null, offline: false, recovered: [], version: '0.0.0' }
  if (route === 'GET /api/work') return { load: null, running: [], waiting: [], webSearch: '' }
  if (route === 'GET /api/sources') return { auto: false, interval: '', max_age_months: null, sources: [] }
  if (route === 'GET /api/proposals') return { proposals: [] }
  if (route === 'GET /api/reference') return { countries: [], regions: [], timeZoneBands: [], options: Object.fromEntries(OPTIONS.map((name) => [name, []])) }
  if (route === 'GET /api/profiles') return profiles(state.active)
  if (route === 'PUT /api/active-profile') {
    state.active = body.id
    return profiles(state.active)
  }
  if (NAMES[number] && route === `GET /api/profiles/${number}`) return { active: number === state.active, effective: PROFILE, headline: '', id: number, name: NAMES[number], own: PROFILE }
  if (route === 'GET /api/exclusions') return { exclusions: [] }
  if (route === 'GET /api/said') return { items: [] }
  if (route === 'GET /api/vacancies') {
    const owner = Number(params.get('profile') ?? state.active)
    const { id, title } = ROLES[owner]
    const rows = params.get('stage') === 'shortlist' ? [{ company: 'Example Ltd', fit: FIT, id, location: 'Remote', published: '2 days ago', stage: 'shortlist', title, unread: true }] : []
    return { counts: { applied: 0, archive: 0, dismissed: 0, inbox: 0, newToday: 0, shortlist: 1 }, empty: 'No roles', matching: rows.length, profile: owner, rows, sourceCounts: [], total: rows.length }
  }
  if (role && route === `GET /api/vacancies/${number}`) return vacancy(role)
  if (role && route === `POST /api/vacancies/${number}/seen`) return 204
  if (role && route === `GET /api/vacancies/${number}/application`) return APPLICATION
  return undefined
}

async function serve(route, state) {
  const request = route.request()
  const url = new URL(request.url())
  if (url.pathname.startsWith('/api/')) {
    const reply = answers(state, request.method(), url.pathname, url.searchParams, request.postDataJSON())
    if (reply === undefined) return route.fulfill({ status: 404, json: { error: 'no fixture' } })
    return typeof reply === 'number' ? route.fulfill({ status: reply }) : route.fulfill({ json: reply })
  }
  const file = join(DIST, url.pathname)
  const known = url.pathname !== '/' && existsSync(file)
  if (!known && extname(url.pathname)) return route.fulfill({ status: 404 })
  return route.fulfill({ body: readFileSync(known ? file : join(DIST, 'index.html')), contentType: TYPES[extname(file)] ?? 'text/html' })
}

test('TestProfileSwitchLeavesNothingOfThePreviousProfile', async () => {
  const browser = await chromium.launch({ args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost'] })
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const state = { active: 1 }
    await context.addInitScript(() => localStorage.setItem('sifty.inbox.unread', 'true'))
    await context.route('**/*', (route) => serve(route, state))
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    await page.goto(`${ORIGIN}/`)
    await page.locator('nav.stages button').filter({ hasText: 'Shortlist' }).click()
    await page.locator('.job-row').filter({ hasText: 'Platform Engineer' }).click()
    await page.getByRole('button', { name: 'Apply →' }).click()
    await page.getByRole('heading', { name: 'Application', level: 1 }).waitFor()

    await page.getByTitle('Profiles').click()
    await page.getByRole('menuitemradio', { name: 'Second' }).click()
    await page.locator('.job-row').filter({ hasText: 'Data Engineer' }).waitFor()
    await page.waitForTimeout(500)

    const shown = {
      list: await page.locator('.job-row').allInnerTexts().then((rows) => rows.map((text) => Object.values(ROLES).map((r) => r.title).find((title) => text.includes(title)))),
      headings: await page.locator('main.detail h1').allInnerTexts(),
    }
    assert.deepEqual(shown, { list: ['Data Engineer'], headings: ['Data Engineer'] })
  } finally {
    await browser.close()
  }
})
