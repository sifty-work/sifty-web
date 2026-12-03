import { useEffect, useMemo, useState } from 'react'
import { getVersion, type VersionInfo } from '../api/client.ts'
import type { Note } from './messages.ts'

export const PROVIDER_NAMES: Record<string, string> = { google: 'Google', github: 'GitHub' }

const GENERIC = 'Something went wrong. Try again.'

const query = new URLSearchParams(location.search)
const [link, signin, confirm] = ['link', 'signin', 'confirm'].map((name) => query.get(name))
if (link !== null || signin !== null || confirm !== null) {
  for (const name of ['link', 'signin', 'confirm']) query.delete(name)
  const rest = query.toString()
  history.replaceState(null, '', location.pathname + (rest ? `?${rest}` : '') + location.hash)
}
const code = link ?? signin
const back = code === null ? null : { code, linked: link !== null && Object.hasOwn(PROVIDER_NAMES, link) }

export const confirmToken = confirm

export const serverVersion = getVersion().catch(() => null)

export function useSignIn(): { providers: string[]; note: Note | null } {
  const [seen, setSeen] = useState<VersionInfo | null>()
  useEffect(() => { void serverVersion.then(setSeen) }, [])
  return useMemo(() => ({ providers: seen?.signIn.filter((p) => Object.hasOwn(PROVIDER_NAMES, p)) ?? [], note: returnNote(seen) }), [seen])
}

function returnNote(info: VersionInfo | null | undefined): Note | null {
  if (back === null || info === undefined) return null
  if (back.linked) return { kind: 'report', text: `${PROVIDER_NAMES[back.code]} connected.` }
  const said = info?.signInMessages && Object.hasOwn(info.signInMessages, back.code) ? info.signInMessages[back.code] : undefined
  return { kind: back.code === 'waitlisted' ? 'report' : 'failure', text: typeof said === 'string' && said.trim() ? said : GENERIC }
}
