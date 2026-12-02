import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { type AccessChallenge, changePassword, getAccessChallenge, joinWaitlist, requestAccess, signIn } from '../api/client.ts'
import { describe } from '../state/messages.ts'
import { PROVIDER_NAMES, useSignIn } from '../state/signin.ts'
import { Brand } from './Brand.tsx'
import { SignInBackdrop } from './SignInBackdrop.tsx'

const BATCH = 512
const MIN_WAIT_MS = 3000

const MARKS: Record<string, ReactNode> = {
  google: <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" /><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" /></svg>,
  github: <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.49c-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.5 7.5 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0z" /></svg>,
}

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

type Proof = { website: string; challenge: string; nonce: string }

function useProof(active: boolean, setError: (text: string) => void) {
  const [round, setRound] = useState(0)
  const [trap, setTrap] = useState('')
  const [proof, setProof] = useState<{ challenge: string; nonce: string; at: number } | null>(null)

  useEffect(() => {
    if (!active) return
    let live = true
    setProof(null)
    getAccessChallenge().then(async (c) => {
      const at = Date.now()
      const nonce = await prove(c, () => live)
      if (live && nonce !== null) setProof({ challenge: c.challenge, nonce, at })
    }, (err) => { if (live) setError(describe(err)) })
    return () => { live = false }
  }, [active, round, setError])

  async function send(run: (p: Proof) => Promise<void>): Promise<boolean> {
    if (!proof) return false
    await new Promise((resolve) => setTimeout(resolve, proof.at + MIN_WAIT_MS - Date.now()))
    try {
      await run({ website: trap, challenge: proof.challenge, nonce: proof.nonce })
      return true
    } catch (err) {
      setError(describe(err))
      setRound((n) => n + 1)
      return false
    }
  }

  const field = (
    <div className="trap" aria-hidden="true">
      <input name="zx9" value={trap} onChange={(e) => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" />
    </div>
  )
  return { ready: proof !== null, send, field }
}

function Waitlist() {
  const [email, setEmail] = useState('')
  const [asked, setAsked] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [joined, setJoined] = useState(false)
  const [error, setError] = useState('')
  const proof = useProof(asked, setError)

  async function join(e: FormEvent) {
    e.preventDefault()
    setWaiting(true)
    setError('')
    if (await proof.send((p) => joinWaitlist({ email, ...p }))) setJoined(true)
    setWaiting(false)
  }

  return (
    <>
      {joined ? <p className="signin-joined" role="status">You're on the list. We'll write once when it opens.</p> : <>
        <form onSubmit={(e) => void join(e)}>
          <label>
            E-mail
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} onFocus={() => setAsked(true)} autoComplete="email" />
          </label>
          <p className="signin-note">Only to tell you when it opens. Delete on request.</p>
          <button className="primary" type="submit" disabled={!proof.ready || waiting}>{waiting || (asked && !proof.ready) ? 'Checking…' : 'Join the waitlist'}</button>
          {error && <p className="signin-error" role="alert">{error}</p>}
        </form>
        {proof.field}
      </>}
      <p className="signin-price">€10 a week. No API keys needed.</p>
    </>
  )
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

type Mode = 'wait' | 'in' | 'ask' | 'asked' | 'change'

export function SignIn({ hint = '', change, onChanged, onSignOut }: { hint?: string; change?: boolean; onChanged?: () => void; onSignOut?: () => void }) {
  const [mode, setMode] = useState<Mode>(change ? 'change' : hint ? 'in' : 'wait')
  const [email, setEmail] = useState('')
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState(hint)
  const access = useProof(mode === 'ask', setError)
  const passwordRef = useRef<HTMLInputElement>(null)
  const { providers, note } = useSignIn()
  const via = providers.length > 0 && (
    <div className="signin-providers">
      {providers.map((p) => <a key={p} className="provider" href={`/api/oauth/${p}/start`}>{MARKS[p]}Continue with {PROVIDER_NAMES[p]}</a>)}
      <p className="signin-or">or with your login</p>
    </div>
  )

  useEffect(() => {
    if (!note) return
    setError(note.text)
    setMode((m) => m === 'wait' ? 'in' : m)
  }, [note])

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
    if (!access.ready) return
    setWaiting(true)
    setError('')
    if (await access.send((p) => requestAccess({ login, password, email, ...p }))) {
      setPassword('')
      setMode('asked')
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
      <SignInBackdrop />
      <div className="signin-panel">
        <Brand busy={null} />
        <h1 className="signin-tag">Job search with AI-drafted applications.</h1>
        {mode === 'wait' ? <>
          <Waitlist />
          <p className="signin-foot">Have an invitation? <button type="button" onClick={() => switchTo('in')}>Sign in</button></p>
        </> : mode === 'in' ? <>
          {via}
          <form key="in" onSubmit={(e) => void submit(e)}>
            <label>
              Login
              <input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoFocus />
            </label>
            <label>
              Password
              <input ref={passwordRef} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </label>
            <button className="primary" type="submit" disabled={waiting}>{waiting ? 'Signing in…' : 'Sign in'}</button>
            {error && <p className="signin-error" role="alert">{error}</p>}
          </form>
          <p className="signin-foot">No account yet? <button type="button" onClick={() => switchTo('ask')}>Request access</button> or <button type="button" onClick={() => switchTo('wait')}>join the waitlist</button></p>
        </> : mode === 'ask' ? <>
          {via}
          <form key="ask" onSubmit={(e) => void ask(e)}>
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
            <button className="primary" type="submit" disabled={!access.ready || waiting}>{!access.ready || waiting ? 'Checking…' : 'Request access'}</button>
            {error && <p className="signin-error" role="alert">{error}</p>}
          </form>
          {access.field}
          <p className="signin-foot"><button type="button" onClick={() => switchTo('in')}>Back to sign in</button></p>
        </> : mode === 'asked' ? <>
          <form onSubmit={(e) => { e.preventDefault(); switchTo('in') }}>
            <p className="muted" role="status">Request sent. You can sign in once the administrator approves it.</p>
            <button className="primary" type="submit">Back to sign in</button>
          </form>
        </> : <>
          <PasswordForm onChanged={() => onChanged?.()} />
          <p className="signin-foot"><button type="button" onClick={onSignOut}>Sign out</button></p>
        </>}
      </div>
    </main>
  )
}
