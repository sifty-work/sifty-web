import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { type AccessChallenge, changePassword, getAccessChallenge, requestAccess, signIn } from '../api/client.ts'
import { describe } from '../state/messages.ts'
import { PROVIDER_NAMES, useSignIn } from '../state/signin.ts'
import { Brand } from './Brand.tsx'

const BATCH = 512
const MIN_WAIT_MS = 3000

function zeroBits(sum: Uint8Array): number {
  let n = 0
  for (const b of sum) {
    if (b !== 0) return n + Math.clz32(b) - 24
    n += 8
  }
  return n
}

async function prove({ challenge, bits }: AccessChallenge, live: () => boolean): Promise<string | null> {
  const encoder = new TextEncoder()
  for (let start = 0; live(); start += BATCH) {
    const sums = await Promise.all(Array.from({ length: BATCH }, (_, i) => crypto.subtle.digest('SHA-256', encoder.encode(`${challenge}:${start + i}`))))
    const at = sums.findIndex((s) => zeroBits(new Uint8Array(s)) >= bits)
    if (at >= 0) return String(start + at)
  }
  return null
}

export function PasswordForm({ onChanged, children }: { onChanged: () => void; children?: ReactNode }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setWaiting(true)
    setError('')
    try {
      await changePassword(current, next)
      onChanged()
    } catch (err) {
      setError(describe(err))
      setWaiting(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)}>
      <label>
        Current password
        <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" autoFocus />
      </label>
      <label>
        New password
        <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" placeholder="At least 12 characters" />
      </label>
      <button className="primary" type="submit" disabled={waiting}>{waiting ? 'Saving…' : 'Set new password'}</button>
      {error && <p className="signin-error" role="alert">{error}</p>}
      {children}
    </form>
  )
}

type Mode = 'in' | 'ask' | 'asked' | 'change'

export function SignIn({ hint = '', change, onChanged, onSignOut }: { hint?: string; change?: boolean; onChanged?: () => void; onSignOut?: () => void }) {
  const [mode, setMode] = useState<Mode>(change ? 'change' : 'in')
  const [email, setEmail] = useState('')
  const [trap, setTrap] = useState('')
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState(hint)
  const [round, setRound] = useState(0)
  const [proof, setProof] = useState<{ challenge: string; nonce: string; at: number } | null>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const { providers, note } = useSignIn()
  const via = providers.map((p) => <a key={p} className="provider" href={`/api/oauth/${p}/start`}>Continue with {PROVIDER_NAMES[p]}</a>)

  useEffect(() => { if (note) setError(note.text) }, [note])

  useEffect(() => {
    if (mode !== 'ask') return
    let live = true
    setProof(null)
    getAccessChallenge().then(async (c) => {
      const at = Date.now()
      const nonce = await prove(c, () => live)
      if (live && nonce !== null) setProof({ challenge: c.challenge, nonce, at })
    }, (err) => { if (live) setError(describe(err)) })
    return () => { live = false }
  }, [mode, round])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setWaiting(true)
    setError('')
    try {
      await signIn(login, password)
      location.reload()
    } catch (err) {
      setError(describe(err))
      setPassword('')
      setWaiting(false)
      passwordRef.current?.focus()
    }
  }

  async function ask(e: FormEvent) {
    e.preventDefault()
    if (!proof) return
    setWaiting(true)
    setError('')
    await new Promise((resolve) => setTimeout(resolve, proof.at + MIN_WAIT_MS - Date.now()))
    try {
      await requestAccess({ login, password, email, website: trap, challenge: proof.challenge, nonce: proof.nonce })
      setPassword('')
      setMode('asked')
    } catch (err) {
      setError(describe(err))
      setRound((n) => n + 1)
    }
    setWaiting(false)
  }

  function switchTo(next: Mode) {
    setError('')
    setPassword('')
    setMode(next)
  }

  return (
    <main className="signin">
      <Brand busy={null} />
      {mode === 'in' ? <>
        <form onSubmit={(e) => void submit(e)}>
          <label>
            Login
            <input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoFocus />
          </label>
          <label>
            Password
            <input ref={passwordRef} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </label>
          <button className="primary" type="submit" disabled={waiting}>{waiting ? 'Signing in…' : 'Sign in'}</button>
          {via}
          {error && <p className="signin-error" role="alert">{error}</p>}
        </form>
        <button type="button" className="settings-button" onClick={() => switchTo('ask')}>Request access</button>
      </> : mode === 'ask' ? <>
        <form onSubmit={(e) => void ask(e)}>
          <label>
            Login
            <input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoFocus />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </label>
          <label>
            E-mail
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </label>
          <button className="primary" type="submit" disabled={!proof || waiting}>{!proof || waiting ? 'Checking…' : 'Request access'}</button>
          {via}
          {error && <p className="signin-error" role="alert">{error}</p>}
        </form>
        <div className="trap" aria-hidden="true">
          <input name="zx9" value={trap} onChange={(e) => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" />
        </div>
        <button type="button" className="settings-button" onClick={() => switchTo('in')}>Back to sign in</button>
      </> : mode === 'asked' ? <>
        <form onSubmit={(e) => { e.preventDefault(); switchTo('in') }}>
          <p className="muted" role="status">Request sent. You can sign in once the administrator approves it.</p>
          <button className="primary" type="submit">Back to sign in</button>
        </form>
      </> : <>
        <PasswordForm onChanged={() => onChanged?.()} />
        <button type="button" className="settings-button" onClick={onSignOut}>Sign out</button>
      </>}
    </main>
  )
}
