import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ORIGIN = 'http://sifty.test'
const DIST = fileURLToPath(new URL('../dist/', import.meta.url))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' }
const PROFILE = { domain: {}, engagementType: {}, locations: {}, name: 'Main', workMode: {}, workingTime: {}, targetRoles: ['Engineer'] }
const OPTIONS = ['currencies', 'disability', 'domains', 'engagement', 'ethnicity', 'gender', 'languageLevels', 'noticeUnits', 'paymentMethods', 'periods', 'race', 'relocation', 'skillLevels', 'veteranStatus', 'workAuthorization', 'workModes', 'workingTime']
const HELD_SENTENCE = 'The provider did not answer. Check it in Settings. Trying again at 14:05, 9 Dec.'
const UPSTREAM_TEXT = 'upstream-secret-detail status 500'

const WORK = {
  load: null,
  running: [],
  waiting: [{
    kind: 'read_model',
    label: 'Reading vacancies',
    count: 2,
    eta: null,
    reason: { code: 'held', text: HELD_SENTENCE, provider: 'local', until: '2026-12-09T13:05:00Z', error: UPSTREAM_TEXT },
    error: UPSTREAM_TEXT,
  }],
  webSearch: '',
}

function answers(method, path) {
  const route = `${method} ${path}`
  if (route === 'GET /api/session') return { login: 'tester', admin: true, hasPassword: true, identities: [] }
  if (route === 'GET /api/flags') return { flags: {} }
  if (route === 'GET /api/version') return { api: '1', collecting: false, signIn: [], version: '0.0.0' }
  if (route === 'GET /api/status' || route === 'POST /api/collection/start') return { attention: null, catalogue: 1, collecting: null, debug: false, extension_id: '', lastRun: null, models: null, nextRun: null, offline: false, recovered: [], version: '0.0.0' }
  if (route === 'GET /api/models') return { allowPaidBulk: false, dailyLimit: 0, paused: false, preciseReading: false, providers: [], todayCalls: 0, work: [] }
  if (route === 'GET /api/work') return WORK
  if (route === 'GET /api/sources') return { auto: false, interval: '', max_age_months: null, sources: [] }
  if (route === 'GET /api/proposals') return { proposals: [] }
  if (route === 'GET /api/reference') return { countries: [], regions: [], timeZoneBands: [], options: Object.fromEntries(OPTIONS.map((name) => [name, []])) }
  if (route === 'GET /api/profiles') return { profiles: [{ active: true, id: 1, name: 'Main' }] }
  if (route === 'GET /api/profiles/1') return { active: true, effective: PROFILE, headline: '', id: 1, name: 'Main', own: PROFILE }
  if (route === 'GET /api/profiles/1/reach') return { allOf: [], keywords: [], roles: [], total: 0, unseen: 0 }
  if (route === 'GET /api/exclusions') return { exclusions: [] }
  if (route === 'GET /api/me') return {}
  if (route === 'HEAD /api/me/photo') return 404
  if (route === 'GET /api/vacancies') return { counts: { applied: 0, archive: 0, dismissed: 0, inbox: 0, newToday: 0, shortlist: 0 }, empty: 'No roles', matching: 0, profile: 1, rows: [], sourceCounts: [], total: 0 }
  return undefined
}

async function serve(route, unanswered) {
  const request = route.request()
  const url = new URL(request.url())
  if (url.pathname.startsWith('/api/')) {
    const reply = answers(request.method(), url.pathname)
    if (reply === undefined) {
      unanswered.push(`${request.method()} ${url.pathname}`)
      return route.fulfill({ status: 404, json: { error: 'no fixture' } })
    }
    return typeof reply === 'number' ? route.fulfill({ status: reply }) : route.fulfill({ json: reply })
  }
  const file = join(DIST, url.pathname)
  const known = url.pathname !== '/' && existsSync(file)
  if (!known && extname(url.pathname)) return route.fulfill({ status: 404 })
  return route.fulfill({ body: readFileSync(known ? file : join(DIST, 'index.html')), contentType: TYPES[extname(file)] ?? 'text/html' })
}

test("the Work page explains a held provider with the server's sentence and no error text", async () => {
  const browser = await chromium.launch({ args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost'] })
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const unanswered = []
    await context.route('**/*', (route) => serve(route, unanswered))
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    await page.goto(`${ORIGIN}/`)
    await page.locator('.settings-button:not(.profile-button)').click()
    await page.locator('.settings-nav').getByRole('button', { name: 'Background work' }).click()
    await page.getByRole('heading', { name: 'Background work', level: 1 }).waitFor()
    const row = page.locator('.band-row').filter({ hasText: 'Reading vacancies' })
    await row.waitFor()
    assert.equal(await row.locator('.band-label small').innerText(), HELD_SENTENCE)
    const text = await page.evaluate(() => document.body.innerText)
    assert.ok(!text.includes('upstream-secret-detail'), 'the page shows the upstream error detail')
    assert.ok(!text.includes('status 500'), 'the page shows the upstream status text')
    assert.deepEqual(unanswered, [])
    await context.close()
  } finally {
    await browser.close()
  }
})
