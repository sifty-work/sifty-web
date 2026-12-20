import { createContext, useContext, useEffect, useState } from 'react'
import { serverVersion } from './signin.ts'

export interface Extension {
  id: string
  hosts: string[]
  sites?: string[]
  version?: string
  broken?: boolean
  elsewhere?: boolean
}

interface Runtime {
  sendMessage?: (id: string, message: unknown, done: (reply: unknown) => void) => void
  lastError?: { message?: string }
}

const PING_TIMEOUT_MS = 1000
const SAVE_KEY_TIMEOUT_MS = 30000

const FILL_ERRORS: Record<string, string> = {
  inject: "Sifty could not fill this page. Open it and use the extension's button.",
  timeout: 'The page took too long to load.',
  open: 'The tab could not be opened.',
  host: "Sifty can't fill forms on this site.",
  refused: "The extension did not accept the request. Check its address in the extension's options.",
  moved: "The page moved to another site; open it and use the extension's button.",
}

const SUBMIT_ERRORS: Record<string, string> = {
  ...FILL_ERRORS,
  busy: 'Another application is being submitted.',
}

export interface SubmitStatus {
  running?: boolean
  pressed?: boolean
  at?: string
  reason?: string
}

export const ExtensionIdContext = createContext<string | undefined>(undefined)

export const filledUrls = new Set<string>()

function send(id: string, message: unknown, timeoutMs?: number): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const runtime = (window as { chrome?: { runtime?: Runtime } }).chrome?.runtime
    if (!runtime?.sendMessage) {
      reject(new Error('The Sifty extension is not installed'))
      return
    }
    if (timeoutMs) setTimeout(() => reject(new Error('The Sifty extension did not answer')), timeoutMs)
    runtime.sendMessage(id, message, (reply) => {
      if (runtime.lastError) {
        reject(new Error(runtime.lastError.message))
      } else {
        resolve(reply)
      }
    })
  })
}

async function ping(id: string): Promise<Extension | null> {
  if (!id) return null
  try {
    const reply = (await send(id, { kind: 'ping' }, PING_TIMEOUT_MS)) as { hosts?: string[]; sites?: string[]; version?: string; broken?: boolean; error?: string } | undefined
    if (reply?.error === 'address') return { id, hosts: [], elsewhere: true }
    return reply?.hosts ? { id, hosts: reply.hosts, sites: reply.sites, version: reply.version, broken: reply.broken === true } : null
  } catch {
    return null
  }
}

const release = serverVersion.then((info) => (info && /^v(\d+\.\d+\.\d+)$/.exec(info.version)?.[1]) ?? null)

const older = (a: string, b: string) => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number))
  const i = x.findIndex((n, k) => n !== y[k])
  return i >= 0 && x[i] < y[i]
}

export function useExtensionNotice(extension: Extension | null | undefined): string | null {
  const [sifty, setSifty] = useState<string | null>(null)
  useEffect(() => { void release.then(setSifty) }, [])
  if (extension?.elsewhere) return 'The extension uses another Sifty.'
  if (extension?.broken) return 'The Sifty extension needs a reload: press the reload arrow on its card in chrome://extensions, then reload this page.'
  if (extension?.version && sifty && /^\d+\.\d+\.\d+$/.test(extension.version) && older(extension.version, sifty)) return `The Sifty extension is ${extension.version}, Sifty is ${sifty}. Press the reload arrow on its card in chrome://extensions.`
  return null
}

function failed(table: Record<string, string>, reply: { error?: string; message?: string } | undefined): string {
  if (reply?.error === 'inject' && reply.message) return `Sifty could not fill this page: ${reply.message}`
  return table[reply?.error ?? ''] ?? 'Auto-fill failed.'
}

export function hostMatches(hosts: string[], url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url)
    return protocol === 'https:' && hosts.includes(hostname)
  } catch {
    return false
  }
}

const CHANGED = 'sifty-extension-changed'

export async function adoptThisSifty(extension: Extension): Promise<string | null> {
  const reply = (await send(extension.id, { kind: 'use-address' }).catch(() => null)) as { ok?: boolean; error?: string } | null
  if (reply?.error === 'confirm') return "Click Save in the extension's settings that just opened."
  if (reply?.ok !== true) return `Update the extension, or add ${window.location.origin} in its options.`
  window.dispatchEvent(new Event(CHANGED))
  return null
}

export async function openExtensionOptions(extension: Extension): Promise<string | null> {
  const reply = (await send(extension.id, { kind: 'open-options' }).catch(() => null)) as { error?: string } | null
  if (reply === null || typeof reply !== 'object' || reply.error) return `Update the extension, or add ${window.location.origin} in its options.`
  return null
}

export async function allowSite(extension: Extension, url: string): Promise<string | null> {
  const reply = (await send(extension.id, { kind: 'allow-site', url }).catch(() => null)) as { error?: string } | null
  if (reply === null || typeof reply !== 'object' || reply.error) return 'Update the Sifty extension to allow a site in Chrome.'
  return null
}

export function useExtension(): Extension | null | undefined {
  const id = useContext(ExtensionIdContext)
  const [extension, setExtension] = useState<Extension | null | undefined>(undefined)
  useEffect(() => {
    if (id === undefined) return
    let live = true
    const check = () => void ping(id).then((found) => {
      if (live) setExtension(found)
    })
    check()
    window.addEventListener(CHANGED, check)
    window.addEventListener('focus', check)
    return () => {
      live = false
      window.removeEventListener(CHANGED, check)
      window.removeEventListener('focus', check)
    }
  }, [id])
  return extension
}

export async function fillForm(extension: Extension, url: string): Promise<string | null> {
  try {
    const reply = (await send(extension.id, { kind: 'fill', url })) as { opened?: boolean; error?: string; message?: string } | undefined
    if (reply?.opened === true) {
      filledUrls.add(url)
      return null
    }
    return failed(FILL_ERRORS, reply)
  } catch (e) {
    return e instanceof Error ? e.message : 'The extension did not answer'
  }
}

export async function submitForm(extension: Extension, url: string, repeat: boolean): Promise<string | null> {
  try {
    const reply = (await send(extension.id, { kind: 'submit', url, repeat })) as { started?: boolean; error?: string; message?: string } | undefined
    if (reply?.started === true) return null
    if (reply?.error === 'pressed') return 'pressed'
    return failed(SUBMIT_ERRORS, reply)
  } catch (e) {
    return e instanceof Error ? e.message : 'The extension did not answer'
  }
}

export async function submitStatus(extension: Extension, url: string): Promise<SubmitStatus | null> {
  try {
    return ((await send(extension.id, { kind: 'status', url })) as SubmitStatus | undefined) ?? null
  } catch {
    return null
  }
}

export type KeyState = 'working' | 'refused' | 'waiting'
export type KeySave = KeyState | 'not-kept' | 'older'

export const keptKey = (outcome: KeySave): outcome is KeyState => outcome !== 'not-kept' && outcome !== 'older'

export async function saveKey(extension: Extension, provider: string, key: string): Promise<KeySave> {
  try {
    const reply = (await send(extension.id, { kind: 'save-key', provider, key }, SAVE_KEY_TIMEOUT_MS)) as { state?: unknown; error?: unknown } | undefined
    const state = reply?.state
    if (state === 'working' || state === 'refused' || state === 'waiting') return state
    return reply?.error === 'refused' ? 'older' : 'not-kept'
  } catch {
    return 'not-kept'
  }
}

export function wakeExtension(id: string | undefined): void {
  if (!id) return
  void send(id, { kind: 'wake' }).catch(() => undefined)
}

export type FormAnswers = {
  gender?: { codes: string[]; self?: string }
  race?: { codes: string[]; self?: string }
  ethnicity?: { codes: string[]; self?: string }
  disability?: { codes: string[]; self?: string }
  veteran?: { codes: string[]; self?: string }
}

export async function getFormAnswers(extension: Extension): Promise<FormAnswers> {
  const reply = (await send(extension.id, { kind: 'answers' })) as { answers?: FormAnswers; error?: string } | undefined
  if (reply?.error) throw new Error(reply.error)
  return reply?.answers ?? {}
}

export async function setFormAnswers(extension: Extension, answers: FormAnswers): Promise<void> {
  const reply = (await send(extension.id, { kind: 'answers', set: answers })) as { error?: string } | undefined
  if (reply?.error) throw new Error(reply.error)
}
