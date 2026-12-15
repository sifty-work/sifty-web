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
const QUOTA_USED = 'Web search: the shared search quota is used up for today'
const CAP_REACHED = "Today's 10 shared web searches are used. Add your own search key in the Sifty extension to search more."
const PASTE = { action: 'Paste the form', email: '', fields: [], state: 'unsupported', system: 'page', text: 'Sifty cannot read this form.' }

const provider = (name, label, more) => ({ name, label, on: false, keySet: false, ...more })
const providers = () => [
  provider('tavily', 'Tavily'),
  provider('firecrawl', 'Firecrawl', { on: true, keySet: true }),
  provider('langsearch', 'LangSearch'),
]

function vacancy(note, shared) {
  const apply = { key: 'apply', label: 'Open employer site', url: APPLY_URL, via: 'search for employer site', search: true, ...(note ? { note } : {}), ...(shared ? { sharedSearch: true } : {}) }
  const skills = [{ chips: [{ name: 'TypeScript', verdict: '✓' }], demand: 'Any', lines: ['Strong TypeScript'], skills: [{ name: 'TypeScript', have: 'Advanced' }], verdict: '✓' }]
  return {
    actions: [apply, { key: 'dismiss', label: 'Not for me' }], also_open: [],
    band: { brokenMust: false, bucket: 'Strong', groups: [{ label: 'Required', items: [], skills }], reasons: [], requirementsText: '', score: 80, scoredOf: 4, scoredOn: 4, text: '', tiles: [] },
    check: null, company: 'Example Ltd', fit: FIT, history: [], id: 201, listing: { html: '<p>Join Example Ltd.</p>', state: '' }, location: 'Remote',
    original: '', published: '2 days ago', sources: [], stage: 'shortlist', title: 'Platform Engineer', unread: false, warnings: [],
  }
}

function answers(state, method, path, params, body) {
  const route = `${method} ${path}`
  if (route === 'GET /api/session') return { login: 'tester', admin: state.admin, hasPassword: true, identities: [] }
  if (route === 'GET /api/flags') return { flags: {} }
  if (route === 'GET /api/version') return { api: '1', collecting: false, signIn: [], version: '0.0.0' }
  if (route === 'GET /api/status' || route === 'POST /api/collection/start') return { attention: null, catalogue: 1, collecting: null, debug: false, extension_id: 'ext-1', lastRun: null, models: null, nextRun: null, offline: false, recovered: [], version: '0.0.0' }
  if (route === 'GET /api/models') return { allowPaidBulk: false, dailyLimit: 0, paused: false, preciseReading: false, providers: [], todayCalls: 0, work: [] }
  if (route === 'GET /api/work') return { load: null, running: [], waiting: [], webSearch: state.status }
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
  if (route === 'GET /api/vacancies') {
    const rows = [{ company: 'Example Ltd', fit: FIT, id: 201, location: 'Remote', published: '2 days ago', stage: 'shortlist', title: 'Platform Engineer', unread: false }]
    const none = params.get('stage') !== 'shortlist'
    return { counts: { applied: 0, archive: 0, dismissed: 0, inbox: 0, newToday: 0, shortlist: 1 }, empty: 'No roles', matching: none ? 0 : 1, profile: 1, rows: none ? [] : rows, sourceCounts: [], total: none ? 0 : 1 }
  }
  if (route === 'GET /api/vacancies/201') return vacancy(state.note, state.shared)
  if (route === 'POST /api/vacancies/201/seen') return 204
  if (route === 'GET /api/vacancies/201/application') return PASTE
  if (route === 'POST /api/vacancies/201/locate') {
    state.located += 1
    state.note = state.after
    return vacancy(state.note, state.shared)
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

async function visit(browser, width, more, run) {
  const phone = width === 390
  const context = await browser.newContext(phone ? { viewport: { width, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width, height: 900 } })
  const state = { admin: false, providers: providers(), patched: [], note: '', shared: false, after: '', status: '', located: 0, unanswered: [], ...more }
  try {
    await context.addInitScript(() => { window.open = () => ({}) })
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
const noSideScroll = (page) => page.evaluate(() => [document.documentElement, document.body, ...document.querySelectorAll('.detail')].every((e) => e.scrollWidth <= e.clientWidth))

const sharedBand = (page) => page.locator('.web-search .band').filter({ has: page.getByRole('heading', { name: 'Use for shared search', level: 2 }) })

async function openSettings(page) {
  await page.locator('.settings-button:not(.profile-button)').click()
  await page.locator('.settings-nav').getByRole('button', { name: 'Web search' }).click()
  await page.getByRole('heading', { name: 'Web search', level: 1 }).waitFor()
  await sharedBand(page).locator('.band-row').first().waitFor()
}

async function openApplication(page, width) {
  const phone = width === 390
  await page.locator(phone ? '.phone-tabs button' : 'nav.stages button').filter({ hasText: 'Shortlist' }).click()
  await page.locator('.job-row').filter({ hasText: 'Platform Engineer' }).click()
  await page.getByRole('button', { name: 'Apply →' }).click()
  await page.getByRole('heading', { name: 'Application', level: 1 }).waitFor()
  await page.getByRole('button', { name: 'Continue & open form' }).click()
}

const infoLine = (page) => page.locator('.app-msg.info')
const offer = (page) => page.locator('.app-offer')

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

    await t.test('a row with a key says its last refusal with the date', () => visit(browser, 1440, {
      admin: true,
      providers: [
        provider('tavily', 'Tavily', { keySet: true, refusal: { at: '2026-12-04T12:00:00Z', kind: 'quota' } }),
        provider('firecrawl', 'Firecrawl', { keySet: true, refusal: { at: '2026-12-05T12:00:00Z', kind: 'key' } }),
        provider('langsearch', 'LangSearch', { keySet: true }),
      ],
    }, async (page) => {
      await openSettings(page)
      assert.deepEqual(await texts(sharedBand(page).locator('.band-note')), ['Last refusal 4 Dec 2026: quota used up', 'Last refusal 5 Dec 2026: key refused', 'No refusals'])
    }))

    await t.test('every shared provider skipped is said under Open employer site and in the status bar', async () => {
      for (const width of [1440, 390]) {
        await visit(browser, width, { admin: true, note: QUOTA_USED, shared: true, status: QUOTA_USED }, async (page) => {
          await openApplication(page, width)
          await infoLine(page).waitFor()
          assert.deepEqual(await texts(infoLine(page)), [QUOTA_USED])
          assert.deepEqual(await texts(offer(page).locator('button')), ['Search again', 'Paste the form'])
          assert.equal(await page.getByRole('button', { name: 'search for employer site' }).count(), 0)
          assert.equal(await page.getByRole('button', { name: 'Open employer site ↗' }).count(), 1)
          if (width === 1440) {
            await page.locator('.status-problem').waitFor()
            assert.deepEqual(await texts(page.locator('.status-problem')), [QUOTA_USED])
          }
          if (width === 390) {
            const bar = page.locator('.phone-status')
            await bar.waitFor()
            assert.equal(await bar.getAttribute('class'), 'phone-status info')
            assert.equal(await bar.innerText(), QUOTA_USED)
            assert.equal(await page.getByText('Open Settings to fix').count(), 0)
          }
          await shot(page, 'application-shared-quota-used', width)
          assert.equal(await noSideScroll(page), true)
        })
      }
    })

    await t.test('a note without the shared search flag shows as before', () => visit(browser, 1440, { note: QUOTA_USED }, async (page) => {
      await openApplication(page, 1440)
      await page.getByText(QUOTA_USED).waitFor()
      assert.equal(await infoLine(page).count(), 0)
      assert.equal(await offer(page).count(), 0)
      assert.equal(await page.getByRole('button', { name: 'search for employer site' }).count(), 1)
    }))

    await t.test('the phone has no Web search row, so Settings shows its list', () => visit(browser, 390, { admin: true }, async (page) => {
      await page.getByRole('button', { name: 'Settings' }).click()
      await page.getByRole('heading', { name: 'Settings', level: 1 }).waitFor()
      assert.deepEqual((await texts(page.locator('.phone-row'))).slice(0, 4), ['Sources', 'Blacklist', 'Models', 'Vacancy page'])
      assert.equal(await page.getByText('Web search').count(), 0)
      await shot(page, 'settings-web-search-shared', 390)
      assert.equal(await noSideScroll(page), true)
    }))

    await t.test('Search again at the cap says the day is used and offers Paste', async () => {
      for (const width of [1440, 390]) {
        await visit(browser, width, { admin: true, note: QUOTA_USED, shared: true, after: CAP_REACHED }, async (page, state) => {
          await openApplication(page, width)
          await infoLine(page).waitFor()
          await offer(page).getByRole('button', { name: 'Search again' }).click()
          await infoLine(page).filter({ hasText: "Today's" }).waitFor()
          assert.equal(state.located, 1)
          assert.deepEqual(await texts(infoLine(page)), [CAP_REACHED])
          assert.equal(await infoLine(page).locator('.app-msg-t').innerText(), "Today's 10 shared web searches are used.")
          assert.deepEqual(await texts(offer(page).locator('button')), ['Search again', 'Paste the form'])
          assert.equal(await page.getByText(QUOTA_USED).count(), 0)
          await offer(page).getByRole('button', { name: 'Paste the form' }).click()
          await page.getByRole('heading', { name: 'Paste the form', level: 2 }).waitFor()
          await shot(page, 'application-shared-search-cap', width)
          assert.equal(await noSideScroll(page), true)
        })
      }
    })
  } finally {
    await browser.close()
  }
})
