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
const KEY = 'sk-test-invented-0000-1111-2222'
const ABORT = Symbol('abort')

const PROVIDERS = [
  {
    name: 'anthropic',
    label: 'Anthropic',
    models: [
      { name: 'claude-haiku-5-5', checkCost: 'About $0.001 per check', answersCost: 'About $0.0009 per draft, $0.0008 per revision', recommended: true },
      { name: 'claude-sonnet-5-5', checkCost: 'About $0.015 per check', answersCost: 'About $0.013 per draft, $0.012 per revision', recommended: false },
    ],
  },
  {
    name: 'openai',
    label: 'OpenAI',
    models: [
      { name: 'gpt-4o-mini', checkCost: 'About $0.0001 per check', answersCost: 'About $0.0004 per draft, $0.00035 per revision', recommended: false },
      { name: 'gpt-4o', checkCost: 'About $0.004 per check', answersCost: 'About $0.014 per draft, $0.013 per revision', recommended: false },
    ],
  },
]

function freshChoice() {
  return {
    allowPaidBulk: false,
    dailyLimit: 15,
    keyState: 'none',
    modelAnswers: 'claude-sonnet-5-5',
    modelCheck: 'claude-haiku-5-5',
    provider: 'anthropic',
    providers: PROVIDERS,
    todayCalls: 3,
  }
}

function answers(state, method, path, body) {
  const route = `${method} ${path}`
  if (route === 'GET /api/session') return { login: 'sam-rivera', admin: false, hasPassword: true, identities: [] }
  if (route === 'GET /api/flags') return { flags: {} }
  if (route === 'GET /api/version') return { api: '1', collecting: false, signIn: [], version: '0.0.0' }
  if (route === 'GET /api/status') return { attention: null, catalogue: 1, collecting: null, debug: false, extension_id: 'fake-extension', lastRun: null, models: null, nextRun: null, offline: false, recovered: [], version: '0.0.0' }
  if (route === 'GET /api/account/models') return state.choice
  if (route === 'PATCH /api/account/models') {
    state.patches.push(body)
    if (state.refuse) return ABORT
    Object.assign(state.choice, body)
    return state.choice
  }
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
  if (route === 'GET /api/vacancies') return { counts: { applied: 0, archive: 0, dismissed: 0, inbox: 0, newToday: 0, shortlist: 0 }, empty: 'No roles', matching: 0, profile: 1, rows: [], sourceCounts: [], total: 0 }
  return undefined
}

async function serve(route, state) {
  const request = route.request()
  const url = new URL(request.url())
  state.seen.push(JSON.stringify({ url: request.url(), headers: request.headers(), body: request.postData() }))
  if (url.pathname.startsWith('/api/')) {
    const reply = answers(state, request.method(), url.pathname, request.postData() ? request.postDataJSON() : undefined)
    if (reply === undefined) {
      state.unanswered.push(`${request.method()} ${url.pathname}`)
      return route.fulfill({ status: 404, json: { error: 'no fixture' } })
    }
    if (reply === ABORT) return route.abort()
    return typeof reply === 'number' ? route.fulfill({ status: reply }) : route.fulfill({ json: reply })
  }
  const file = join(DIST, url.pathname)
  const known = url.pathname !== '/' && existsSync(file)
  if (!known && extname(url.pathname)) return route.fulfill({ status: 404 })
  return route.fulfill({ body: readFileSync(known ? file : join(DIST, 'index.html')), contentType: TYPES[extname(file)] ?? 'text/html' })
}

function extension({ elsewhere = false } = {}) {
  window.__sent = []
  window.__uses = []
  window.__taken = false
  window.chrome = {
    runtime: {
      sendMessage(_id, message, done) {
        if (message.kind === 'save-key') {
          window.__sent.push(message)
          window.__answer = (reply) => done(reply)
          return
        }
        if (elsewhere && message.kind === 'use-address') {
          window.__uses.push(message)
          setTimeout(() => done({ error: 'confirm' }), 0)
          return
        }
        const ping = elsewhere && !window.__taken ? { error: 'address' } : { hosts: ['sifty.test'], version: '0.2.0' }
        const replies = { ping }
        setTimeout(() => done(replies[message.kind] ?? {}), 0)
      },
    },
  }
}

async function visit(run, options) {
  const browser = await chromium.launch({ args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost'] })
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const state = { choice: freshChoice(), patches: [], refuse: false, seen: [], unanswered: [] }
    await context.addInitScript(extension, options)
    await context.route('**/*', (route) => serve(route, state))
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    await page.goto(`${ORIGIN}/`)
    await openModels(page)
    await run(page, state, context)
    assert.deepEqual(state.unanswered, [])
    await context.close()
  } finally {
    await browser.close()
  }
}

async function until(check) {
  for (let waited = 0; waited < 10000; waited += 50) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  assert.fail('the condition never held')
}

async function openModels(page) {
  await page.locator('.settings-button:not(.profile-button)').click()
  await page.locator('.settings-nav').getByRole('button', { name: 'Models' }).click()
  await page.getByRole('heading', { name: 'Your models', level: 1 }).waitFor()
}

test('TestSaveKeyReachesOnlyTheExtension', async () => {
  await visit(async (page, state, context) => {
    const field = page.getByLabel('Your Anthropic key')
    await field.waitFor()
    assert.equal(await field.getAttribute('placeholder'), 'Paste your Anthropic key')
    await field.fill(KEY)
    await page.getByRole('button', { name: 'Save key' }).click()

    await page.getByText('Checking your key…').waitFor()
    assert.equal(await field.inputValue(), KEY)
    assert.equal(await field.isDisabled(), true)
    assert.equal(await page.getByRole('button', { name: 'Save key' }).isDisabled(), true)
    assert.deepEqual(await page.evaluate(() => window.__sent), [{ kind: 'save-key', provider: 'anthropic', key: KEY }])

    await page.evaluate(() => window.__answer({ state: 'working' }))
    await page.getByText('Your Anthropic key works.').waitFor()
    assert.equal(await field.inputValue(), '')

    assert.ok(!state.seen.some((request) => request.includes(KEY)), 'the key reached a request to Sifty')
    const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]))
    assert.ok(!stored.includes(KEY), 'the key reached the page storage')
    assert.ok(!JSON.stringify(await context.cookies()).includes(KEY), 'the key reached a cookie')

    await page.reload()
    await openModels(page)
    await page.getByLabel('Your Anthropic key').waitFor()
    assert.equal(await page.getByLabel('Your Anthropic key').inputValue(), '')
    assert.ok(!state.seen.some((request) => request.includes(KEY)), 'the key reached a request to Sifty after the reload')
  })
})

test('TestSaveKeyTheExtensionDidNotKeep', async () => {
  await visit(async (page, state) => {
    const field = page.getByLabel('Your Anthropic key')
    const save = page.getByRole('button', { name: 'Save key' })
    const lead = page.getByText('The Sifty extension did not keep the key.', { exact: true })
    const again = page.getByText(/Save the key again\./)
    const older = page.getByText(/It is older than this Sifty: update it, then save the key again\./)
    await field.waitFor()
    await field.fill(KEY)

    await save.click()
    await page.getByText('Checking your key…').waitFor()
    await page.evaluate(() => window.__answer({ error: 'failed' }))
    await lead.waitFor()
    await again.waitFor()
    assert.equal(await field.inputValue(), KEY)
    assert.equal(await field.isEnabled(), true)
    assert.equal(await page.getByText(/No key yet/).count(), 0)

    await save.click()
    await page.getByText('Checking your key…').waitFor()
    await page.evaluate(() => window.__answer({ error: 'refused' }))
    await older.waitFor()
    await lead.waitFor()
    assert.equal(await again.count(), 0)
    assert.equal(await field.inputValue(), KEY)

    await save.click()
    await page.getByText('Checking your key…').waitFor()
    await page.evaluate(() => window.__answer({ state: 'working' }))
    await page.getByText('Your Anthropic key works.').waitFor()
    assert.equal(await field.inputValue(), '')
    assert.equal(await lead.count(), 0)

    const message = { kind: 'save-key', provider: 'anthropic', key: KEY }
    assert.deepEqual(await page.evaluate(() => window.__sent), [message, message, message])
    assert.ok(!state.seen.some((request) => request.includes(KEY)), 'the key reached a request to Sifty')
  })
})

test('TestYourModelsLimitsShowTheSavedValue', async () => {
  await visit(async (page, state) => {
    const paid = page.getByRole('switch', { name: 'Allow paid bulk work' })
    const limit = page.getByLabel('Daily background call limit')
    const refusal = page.locator('.msg.broken')
    const aboveLimits = page.locator('.msg.broken + section.band').filter({ hasText: 'Limits' })
    await paid.waitFor()

    await paid.click()
    await page.waitForFunction(() => document.querySelector('[role=switch][aria-label="Allow paid bulk work"]')?.getAttribute('aria-checked') === 'true')
    assert.deepEqual(state.patches, [{ allowPaidBulk: true }])

    await limit.fill('20')
    await limit.press('Enter')
    await until(() => state.patches.length === 2)
    assert.deepEqual(state.patches, [{ allowPaidBulk: true }, { dailyLimit: 20 }])
    assert.equal(await limit.inputValue(), '20')

    state.refuse = true
    await paid.click()
    await refusal.getByText('Not saved. Try again.').waitFor()
    assert.equal(await aboveLimits.count(), 1)
    assert.equal(await paid.getAttribute('aria-checked'), 'true')
    await limit.fill('30')
    await limit.press('Enter')
    await page.waitForFunction(() => document.querySelector('[aria-label="Daily background call limit"]')?.value === '20')
    assert.equal(await refusal.innerText(), 'Not saved. Try again.')
    assert.equal(await limit.inputValue(), '20')
    assert.deepEqual(state.patches.slice(2), [{ allowPaidBulk: false }, { dailyLimit: 30 }])
    state.refuse = false

    for (const typed of ['-1', '2.5']) {
      await limit.fill(typed)
      await limit.press('Enter')
      await page.waitForFunction(() => document.querySelector('[aria-label="Daily background call limit"]')?.value === '20')
      assert.equal(await refusal.innerText(), 'The daily limit is a whole number, 0 or more.')
      assert.equal(await limit.inputValue(), '20')
    }
    assert.equal(state.patches.length, 4, 'a limit that is not a whole number reached Sifty')
    assert.equal(await page.locator('[data-sonner-toast]').count(), 0)
  })
})

test('TestUseThisSiftyFromYourKey', async () => {
  await visit(async (page) => {
    const key = page.locator('section.band').filter({ hasText: 'Your key' })
    const field = page.getByLabel('Your Anthropic key')
    const button = page.getByRole('button', { name: 'Use this Sifty' })
    await key.getByText('The Sifty extension is set to another Sifty address.').waitFor()
    assert.equal(await key.getByText('in its options').count(), 0)
    assert.equal(await field.count(), 0)

    await button.click()
    await page.getByText("Click Save in the extension's settings that just opened.").waitFor()
    assert.deepEqual(await page.evaluate(() => window.__uses), [{ kind: 'use-address' }])

    await page.evaluate(() => {
      window.__taken = true
      window.dispatchEvent(new Event('focus'))
    })
    await field.waitFor()
    assert.equal(await button.count(), 0)
    assert.equal(await page.evaluate(() => window.__uses.length), 1)
  }, { elsewhere: true })
})
