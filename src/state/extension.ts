import { createContext, useContext, useEffect, useState } from 'react'

export interface Extension {
  id: string
  hosts: string[]
  elsewhere?: boolean
}

interface Runtime {
  sendMessage?: (id: string, message: unknown, done: (reply: unknown) => void) => void
  lastError?: { message?: string }
}

const PING_TIMEOUT_MS = 1000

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
    const reply = (await send(id, { kind: 'ping' }, PING_TIMEOUT_MS)) as { hosts?: string[]; error?: string } | undefined
    if (reply?.error === 'address') return { id, hosts: [], elsewhere: true }
    return reply?.hosts ? { id, hosts: reply.hosts } : null
  } catch {
    return null
  }
}

export function hostMatches(hosts: string[], url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url)
    return protocol === 'https:' && hosts.includes(hostname)
  } catch {
    return false
  }
}

export function useExtension(): Extension | null | undefined {
  const id = useContext(ExtensionIdContext)
  const [extension, setExtension] = useState<Extension | null | undefined>(undefined)
  useEffect(() => {
    if (id === undefined) return
    let live = true
    void ping(id).then((found) => {
      if (live) setExtension(found)
    })
    return () => {
      live = false
    }
  }, [id])
  return extension
}

export async function fillForm(extension: Extension, url: string): Promise<string | null> {
  try {
    const reply = (await send(extension.id, { kind: 'fill', url })) as { opened?: boolean; error?: string } | undefined
    if (reply?.opened === true) {
      filledUrls.add(url)
      return null
    }
    return FILL_ERRORS[reply?.error ?? ''] ?? 'Auto-fill failed.'
  } catch (e) {
    return e instanceof Error ? e.message : 'The extension did not answer'
  }
}

export async function submitForm(extension: Extension, url: string, repeat: boolean): Promise<string | null> {
  try {
    const reply = (await send(extension.id, { kind: 'submit', url, repeat })) as { started?: boolean; error?: string } | undefined
    if (reply?.started === true) return null
    if (reply?.error === 'pressed') return 'pressed'
    return SUBMIT_ERRORS[reply?.error ?? ''] ?? 'Auto-fill failed.'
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
