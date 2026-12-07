import { after } from 'node:test'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { launchArgs, newContext, screenshotOptions } from './view.mjs'

const env = (name) => {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

export const base = env('SIFTY_BASE')
const cookie = () => ({ name: 'sifty_session', value: env('SIFTY_SESSION'), url: base })
let browser
const running = []

after(async () => {
  for (const r of running) {
    await r.context.close().catch(() => {})
    rmSync(r.dir, { recursive: true, force: true })
  }
  await browser?.close()
})

export async function open(width) {
  if (![1440, 390].includes(width)) throw new Error(`open(width): the width is 1440 or 390, not ${width}`)
  browser ??= await chromium.launch({ args: launchArgs })
  const context = await newContext(browser, width)
  await context.addCookies([cookie()])
  return context.newPage()
}

export async function shot(page, name) {
  const dir = env('SIFTY_SHOTS')
  mkdirSync(dir, { recursive: true })
  const width = page.viewportSize().width
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  await page.screenshot({ path: `${dir}/${name}-${width}.png`, ...screenshotOptions(width, height) })
}

export async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { Origin: base, Cookie: `sifty_session=${env('SIFTY_SESSION')}`, ...(body !== undefined && { 'Content-Type': 'application/json' }) },
  })
  const text = await res.text()
  let json
  try { json = JSON.parse(text) } catch { json = text }
  return { status: res.status, body: json, text }
}

export async function launchExtension(width, address = base) {
  const extension = env('SIFTY_EXTENSION')
  const phone = width < 600
  const dir = mkdtempSync(join(tmpdir(), 'sifty-ext-'))
  const context = await chromium.launchPersistentContext(dir, {
    channel: 'chromium',
    headless: true,
    args: [...launchArgs, `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    viewport: { width, height: phone ? 844 : 900 },
    deviceScaleFactor: phone ? 2 : 1,
    isMobile: phone,
    hasTouch: phone,
  })
  running.push({ context, dir })
  let [sw] = context.serviceWorkers()
  sw ??= await context.waitForEvent('serviceworker', { timeout: 30000 })
  await sw.evaluate((a) => chrome.storage.local.set({ addresses: [a] }), address)
  await context.addCookies([cookie()])
  return { context, sw }
}
