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
const PROFILE = { domain: {}, engagementType: {}, locations: {}, name: 'Main', workMode: {}, workingTime: {}, targetRoles: ['Engineer'] }
const OPTIONS = ['currencies', 'disability', 'domains', 'engagement', 'ethnicity', 'gender', 'languageLevels', 'noticeUnits', 'paymentMethods', 'periods', 'race', 'relocation', 'skillLevels', 'veteranStatus', 'workAuthorization', 'workModes', 'workingTime']

const provider = (name, label, more) => ({ name, label, on: false, keySet: false, ...more })
const providers = () => [
  provider('tavily', 'Tavily'),
  provider('firecrawl', 'Firecrawl', { on: true, keySet: true }),
  provider('langsearch', 'LangSearch'),
]

function answers(state, method, path, params, body) {
  const route = `${method} ${path}`
  if (route === 'GET /api/session') return { login: 'tester', admin: state.admin, hasPassword: true, identities: [] }
  if (route === 'GET /api/flags') return { flags: {} }
  if (route === 'GET /api/version') return { api: '1', collecting: false, signIn: [], version: '0.0.0' }
  if (route === 'GET /api/status' || route === 'POST /api/collection/start') return { attention: null, catalogue: 1, collecting: null, debug: false, extension_id: 'ext-1', lastRun: null, models: null, nextRun: null, offline: false, recovered: [], version: '0.0.0' }
  if (route === 'GET /api/models') return { allowPaidBulk: false, dailyLimit: 0, paused: false, preciseReading: false, providers: [], todayCalls: 0, work: [] }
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
  if (route === 'GET /api/account/search-key') return { provider: '', state: 'none' }
  if (route === 'GET /api/web-search') return { providers: state.providers }
  if (route === 'PATCH /api/web-search') {
    state.patched.push(body)
    state.providers = state.providers.map((p) => (p.name === body.name ? { ...p, on: body.on } : p))
    return { providers: state.providers }
  }
  if (route === 'GET /api/vacancies') return { counts: { applied: 0, archive: 0, dismissed: 0, inbox: 0, newToday: 0, shortlist: 0 }, empty: 'No roles', matching: 0, profile: 1, rows: [], sourceCounts: [], total: 0 }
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

async function visit(browser, width, more, run) {
  const phone = width === 390
  const context = await browser.newContext(phone ? { viewport: { width, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width, height: 900 } })
  const state = { admin: false, providers: providers(), patched: [], unanswered: [], ...more }
  try {
    await context.route('**/*', (route) => serve(route, state))
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    await page.goto(`${ORIGIN}/`)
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

const texts = (locator) => locator.evaluateAll((els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()))

const sharedBand = (page) => page.locator('.web-search .band').filter({ has: page.getByRole('heading', { name: 'Use for shared search', level: 2 }) })

async function openSettings(page) {
  await page.locator('.settings-button:not(.profile-button)').click()
  await page.locator('.settings-nav').getByRole('button', { name: 'Web search' }).click()
  await page.getByRole('heading', { name: 'Web search', level: 1 }).waitFor()
  await sharedBand(page).locator('.band-row').first().waitFor()
}

test('TestSharedSearchKeysAreShownAndSwitched', async (t) => {
  const browser = await chromium.launch({ args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost'] })
  try {
    await t.test('Settings shows the three providers in order with their key state and no Brave', () => visit(browser, 1440, { admin: true }, async (page, state) => {
      await openSettings(page)
      const rows = sharedBand(page).locator('.band-row')
      assert.deepEqual(await texts(rows.locator('.band-label strong')), ['Tavily', 'Firecrawl', 'LangSearch'])
      assert.deepEqual(await texts(rows.locator('.band-label small')), ['No key', 'Key set', 'No key'])
      assert.deepEqual(await texts(rows.locator('.band-note')), [
        'Put its key in the server’s credential store to switch it on.', 'No refusals', 'Put its key in the server’s credential store to switch it on.',
      ])
      assert.deepEqual(await texts(rows.locator('.s-state')), ['Off', 'On', 'Off'])
      const switches = rows.getByRole('switch')
      assert.deepEqual(await switches.evaluateAll((els) => els.map((e) => e.disabled)), [true, false, true])
      assert.equal(await page.getByRole('switch', { name: 'Use Firecrawl for shared search' }).getAttribute('aria-checked'), 'true')
      assert.equal(await page.getByText('Brave').count(), 0)
      assert.equal(await page.getByText('left', { exact: false }).count(), 0)
      await shot(page, 'settings-web-search-shared', 1440)

      await page.getByRole('switch', { name: 'Use Firecrawl for shared search' }).click()
      await page.getByRole('switch', { name: 'Use Firecrawl for shared search' }).and(page.locator('[aria-checked=false]')).waitFor()
      assert.deepEqual(state.patched, [{ name: 'firecrawl', on: false }])
      assert.deepEqual(await texts(rows.locator('.s-state')), ['Off', 'Off', 'Off'])
    }))
  } finally {
    await browser.close()
  }
})
