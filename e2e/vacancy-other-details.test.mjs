import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ORIGIN = 'http://sifty.test'
const DIST = fileURLToPath(new URL('../dist/', import.meta.url))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' }
const LINES = ['Experience with message queues', 'Comfortable with on-call duty', 'Has led a small team']
const LISTING = '<p>Join Example Ltd.</p><h3>OTHER REQUIREMENTS</h3><p>Willing to travel twice a year.</p>'
const FIT = { brokenMust: false, bucket: 'Strong', dimmed: false, requirementsText: '', score: 80, text: '80' }
const TITLES = { 101: 'Backend Engineer', 102: 'Support Engineer', 201: 'Platform Engineer', 301: 'Data Engineer' }
const STAGES = { 101: 'inbox', 102: 'inbox', 201: 'shortlist', 301: 'applied' }
const LISTS = { inbox: [101, 102], shortlist: [201], applied: [301], dismissed: [] }
const COUNTS = { applied: 1, archive: 1, dismissed: 0, inbox: 2, newToday: 0, shortlist: 1 }
const PROFILE = { domain: {}, engagementType: {}, locations: {}, name: 'Main', workMode: {}, workingTime: {}, targetRoles: ['Engineer'] }
const OPTIONS = ['currencies', 'disability', 'domains', 'engagement', 'ethnicity', 'gender', 'languageLevels', 'noticeUnits', 'paymentMethods', 'periods', 'race', 'relocation', 'skillLevels', 'veteranStatus', 'workAuthorization', 'workModes', 'workingTime']
const OTHER_DESCRIPTION = 'Plain text with Markdown. Used by the Shortlist check and preparation; Fit does not interpret it.'

function vacancy(id, answered) {
  const items = id === 102 ? [] : LINES.map((text, index) => ({
    index, level: 'must', text,
    verdict: answered && index === 0 ? '✓' : '?',
    ...(answered && index === 0 ? { evidence: 'Confirmed by you' } : {}),
  }))
  const skills = [{ chips: [{ name: 'TypeScript', verdict: '✓' }], demand: 'Any', lines: ['Strong TypeScript'], skills: [{ name: 'TypeScript', have: 'Advanced' }], verdict: '✓' }]
  const stage = STAGES[id]
  const actions = stage === 'inbox' ? [{ key: 'dismiss', label: 'Dismiss' }, { key: 'select', label: 'Select' }]
    : stage === 'shortlist' ? [{ key: 'apply', label: 'Apply' }, { key: 'dismiss', label: 'Not for me' }] : []
  return {
    actions, also_open: [], band: { brokenMust: false, bucket: 'Strong', groups: [{ label: 'Required', items, skills }], reasons: [], requirementsText: '', score: 80, scoredOf: 4, scoredOn: 4, text: '', tiles: [] },
    check: null, company: 'Example Ltd', fit: FIT, history: [], id, listing: { html: LISTING, state: '' }, location: 'Remote',
    original: '', published: '2 days ago', sources: [], stage, title: TITLES[id], unread: false, warnings: [],
  }
}

function answers(state, method, path, params, body) {
  const route = `${method} ${path}`
  const number = Number(path.split('/')[3])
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
    const rows = LISTS[params.get('stage')].map((id) => ({ company: 'Example Ltd', fit: FIT, id, location: 'Remote', published: '2 days ago', stage: STAGES[id], title: TITLES[id], unread: false }))
    return { counts: COUNTS, empty: 'No roles', matching: rows.length, profile: 1, rows, sourceCounts: [], total: rows.length }
  }
  if (route === `GET /api/vacancies/${number}`) return vacancy(number, state.answered)
  if (route === `POST /api/vacancies/${number}/seen`) return 204
  if (route === 'POST /api/me/skills') {
    state.posted.push(body)
    state.answered = true
    return { vacancyView: vacancy(body.vacancyId, true) }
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

async function visit(browser, width, run) {
  const phone = width === 390
  const context = await browser.newContext(phone ? { viewport: { width, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width, height: 900 } })
  const state = { answered: false, posted: [], unanswered: [] }
  try {
    await context.route('**/*', (route) => serve(route, state))
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    await page.goto(`${ORIGIN}/`)
    await run(page, state, phone)
    assert.deepEqual(state.unanswered, [])
  } finally {
    await context.close()
  }
}

async function open(page, phone, stage, id) {
  if (stage !== 'Inbox') await page.locator(phone ? '.phone-tabs button' : 'nav.stages button').filter({ hasText: stage }).click()
  await page.locator('.job-row').filter({ hasText: TITLES[id] }).click()
  await page.getByRole('heading', { name: TITLES[id], level: 1 }).waitFor()
}

const otherSection = (page) => page.locator('section.ov-section').filter({ has: page.getByRole('heading', { name: 'Other details', exact: true }) })

async function assertSection(page, count, phone, ordered) {
  const section = otherSection(page)
  await section.waitFor()
  assert.equal(await section.locator('.ov-h-row h2').innerText(), 'Other details')
  assert.equal(await section.locator('.ov-h-row span').innerText(), count)
  const unanswered = count.startsWith('0')
  const rows = section.locator('.ask-row')
  assert.equal(await rows.count(), 3)
  for (let i = unanswered ? 0 : 1; i < 3; i++) {
    await rows.nth(i).getByRole('button', { name: /^✓ I have it$/ }).waitFor()
    await rows.nth(i).getByRole('button', { name: /^✕ I don.t$/ }).waitFor()
  }
  if (ordered) {
    const places = await page.evaluate(() => {
      const at = (selector) => document.querySelector(selector)
      const heading = [...document.querySelectorAll('h2')]
      const [skills, other, listing] = ['Skills', 'Other details', 'Listing text'].map((t) => heading.find((h) => h.textContent === t))
      const company = at('.ov-co')
      const follows = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
      return { document: [follows(skills, other), follows(other, listing), follows(other, company)], tops: [skills, other, listing, company].map((e) => e.getBoundingClientRect().top) }
    })
    assert.deepEqual(places.document, [true, true, true])
    assert.ok(places.tops[0] < places.tops[1] && places.tops[1] < places.tops[2] && places.tops[1] < places.tops[3], `section order by position: ${places.tops}`)
  }
}

async function assertNoOwnOtherRequirements(page) {
  const own = await page.evaluate(() => {
    const copy = document.body.cloneNode(true)
    copy.querySelectorAll('.listing-text').forEach((e) => e.remove())
    const labels = [...copy.querySelectorAll('[aria-label],[title]')].map((e) => `${e.getAttribute('aria-label')} ${e.getAttribute('title')}`)
    return `${copy.textContent} ${labels.join(' ')}`
  })
  assert.doesNotMatch(own, /other requirements/i)
  assert.match(await page.locator('.ov-listing').innerText(), /OTHER REQUIREMENTS/)
}

test('TestVacancyOtherDetails', async (t) => {
  const browser = await chromium.launch({ args: ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost'] })
  try {
    const stages = [['Inbox', 101], ['Shortlist', 201], ['Archive', 301]]
    for (const [stage, id] of stages) {
      for (const width of [1440, 390]) {
        const inbox = stage === 'Inbox'
        const states = inbox ? ['unanswered', 'answered'] : ['']
        for (const kind of states) {
          await t.test(`${stage} ${width} ${kind}`.trim(), () => visit(browser, width, async (page, state, phone) => {
            await open(page, phone, stage, id)
            await assertSection(page, '0 of 3 answered', phone, inbox && phone)
            if (kind === 'answered') {
              const first = otherSection(page).locator('.ask-row').first()
              await first.getByRole('button', { name: /^✓ I have it$/ }).click()
              await page.waitForFunction(() => document.body.textContent.includes('1 of 3 answered'))
              assert.deepEqual(state.posted, [{ requirementIndex: 0, have: true, vacancyId: id }])
              await assertSection(page, '1 of 3 answered', phone, inbox && phone)
              assert.equal(await first.locator('.ov-mark.ok').count(), 1)
              assert.match(await first.innerText(), /Confirmed by you/)
              assert.equal(await first.getByRole('button').count(), 0)
            } else {
              assert.equal(await otherSection(page).locator('.ov-mark.ok').count(), 0)
            }
            await assertNoOwnOtherRequirements(page)
          }))
        }
      }
    }

    await t.test('no such rows', () => visit(browser, 1440, async (page) => {
      await open(page, false, 'Inbox', 102)
      await page.getByRole('heading', { name: 'Listing text' }).waitFor()
      assert.equal(await otherSection(page).count(), 0)
      assert.doesNotMatch(await page.locator('body').innerText(), /of \d+ answered/)
    }))

    await t.test('Profile tab', () => visit(browser, 1440, async (page) => {
      await page.getByTitle('Profiles').click()
      await page.getByRole('menuitemradio', { name: /Main/ }).click()
      const section = page.getByRole('region', { name: 'Other requirements', exact: true })
      await section.getByRole('heading', { name: 'Other requirements', exact: true }).waitFor()
      assert.equal(await section.locator('.pf-title p').innerText(), OTHER_DESCRIPTION)
    }))
  } finally {
    await browser.close()
  }
})
