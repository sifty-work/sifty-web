import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ORIGIN = 'http://sifty.test'
const DIST = fileURLToPath(new URL('../dist/', import.meta.url))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' }
const REQUIRED_LINE = '5+ years of Android development'
const NICE_LINE = 'Experience with AOSP, custom Android ROMs, rooted Android devices, or Android OS-level customization.'
const FIT = { brokenMust: false, bucket: 'Strong', dimmed: false, requirementsText: '', score: 80, text: '80' }
const COUNTS = { applied: 0, archive: 0, dismissed: 0, inbox: 1, newToday: 0, shortlist: 0 }
const PROFILE = { domain: {}, engagementType: {}, locations: {}, name: 'Main', workMode: {}, workingTime: {}, targetRoles: ['Engineer'] }
const OPTIONS = ['currencies', 'disability', 'domains', 'engagement', 'ethnicity', 'gender', 'languageLevels', 'noticeUnits', 'paymentMethods', 'periods', 'race', 'relocation', 'skillLevels', 'veteranStatus', 'workAuthorization', 'workModes', 'workingTime']

function vacancy() {
  const required = { chips: [{ name: 'Android', verdict: '?' }], demand: 'Expert', lines: [REQUIRED_LINE], niceToHave: [NICE_LINE], skills: [{ name: 'Android', have: 'Advanced' }], verdict: '?' }
  const nice = { chips: [{ name: 'Kotlin', verdict: '✓' }], demand: 'Any', lines: ['Kotlin is a plus'], niceToHave: [], skills: [{ name: 'Kotlin', have: 'Advanced' }], verdict: '✓' }
  return {
    actions: [{ key: 'dismiss', label: 'Dismiss' }, { key: 'select', label: 'Select' }], also_open: [],
    band: { brokenMust: false, bucket: 'Strong', groups: [{ label: 'Required', items: [], skills: [required] }, { label: 'Nice to have', items: [], skills: [nice] }], reasons: [], requirementsText: '', score: 80, scoredOf: 4, scoredOn: 4, text: '', tiles: [] },
    check: null, company: 'Example Ltd', fit: FIT, history: [], id: 101, listing: { html: '<p>Join Example Ltd.</p>', state: '' }, location: 'Remote',
    original: '', published: '2 days ago', sources: [], stage: 'inbox', title: 'Mobile Engineer', unread: false, warnings: [],
  }
}

function answers(method, path, params) {
  const route = `${method} ${path}`
  if (route === 'GET /api/session') return { login: 'tester', hasPassword: true, identities: [] }
  if (route === 'GET /api/flags') return { flags: {} }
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
    const rows = params.get('stage') === 'inbox' ? [{ company: 'Example Ltd', fit: FIT, id: 101, location: 'Remote', published: '2 days ago', stage: 'inbox', title: 'Mobile Engineer', unread: false }] : []
    return { counts: COUNTS, empty: 'No roles', matching: rows.length, profile: 1, rows, sourceCounts: [], total: rows.length }
  }
  if (route === 'GET /api/vacancies/101') return vacancy()
  if (route === 'POST /api/vacancies/101/seen') return 204
  return undefined
}

async function serve(route, unanswered) {
  const request = route.request()
  const url = new URL(request.url())
  if (url.pathname.startsWith('/api/')) {
    const reply = answers(request.method(), url.pathname, url.searchParams)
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

const column = (page, label) => page.locator('.ov-srow').filter({ has: page.locator('.ov-slab', { hasText: new RegExp(`^${label}$`) }) })

test('TestSkillPickerKeepsNiceToHaveLinesApart', async () => {
  const browser = await chromium.launch({ args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost'] })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const unanswered = []
  try {
    await context.route('**/*', (route) => serve(route, unanswered))
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    await page.goto(`${ORIGIN}/`)
    await page.locator('.job-row').filter({ hasText: 'Mobile Engineer' }).click()
    await page.getByRole('heading', { name: 'Mobile Engineer', level: 1 }).waitFor()

    const required = column(page, 'Required')
    const nice = column(page, 'Nice to have')
    await required.getByRole('button', { name: 'Android' }).waitFor()
    assert.equal(await required.getByRole('button', { name: 'Android' }).count(), 1)
    assert.equal(await nice.getByRole('button', { name: 'Android' }).count(), 0)
    assert.equal(await nice.getByRole('button', { name: 'Kotlin' }).count(), 1)

    await required.getByRole('button', { name: 'Android' }).click()
    const picker = required.locator('.skill-picker')
    await picker.waitFor()
    const parts = await picker.evaluate((element) => [...element.children].map((child) => ({ tag: child.tagName, text: child.textContent.trim() })))
    const at = (match) => parts.findIndex(match)
    const requiredAt = at((p) => p.tag === 'Q' && p.text === REQUIRED_LINE)
    const asksAt = at((p) => p.tag === 'SPAN' && p.text.includes('They ask: Expert'))
    const labelAt = at((p) => p.tag === 'SPAN' && p.text === 'Nice to have')
    const niceAt = at((p) => p.tag === 'Q' && p.text === NICE_LINE)
    assert.ok(requiredAt >= 0 && requiredAt < asksAt && asksAt < labelAt && labelAt < niceAt, JSON.stringify(parts))
    assert.equal(parts.slice(0, labelAt).filter((p) => p.text.includes('AOSP')).length, 0)

    const lines = await picker.locator('q').allInnerTexts()
    assert.deepEqual(lines, [REQUIRED_LINE, NICE_LINE])
    assert.equal(await picker.locator('q', { hasText: 'AOSP' }).count(), 1)
    assert.equal(await nice.locator('.skill-picker').count(), 0)
    assert.deepEqual(unanswered, [])
  } finally {
    await context.close()
    await browser.close()
  }
})
