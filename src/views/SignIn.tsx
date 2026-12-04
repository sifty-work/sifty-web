import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { type AccessChallenge, changePassword, confirmSignUp, getAccessChallenge, GoneError, joinWaitlist, signIn, signUp } from '../api/client.ts'
import { useFlag } from '../state/flags.ts'
import { describe } from '../state/messages.ts'
import { confirmToken, PROVIDER_NAMES, useSignIn } from '../state/signin.ts'
import { Brand } from './Brand.tsx'
import { SignInBackdrop } from './SignInBackdrop.tsx'

const BATCH = 512
const MIN_WAIT_MS = 3000

const MARKS: Record<string, ReactNode> = {
  google: <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" /><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" /></svg>,
  github: <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.49c-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.5 7.5 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0z" /></svg>,
}

const TICK = <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" /></svg>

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

type Solved = { challenge: string; nonce: string; at: number } | { error: string } | null

function useProof(setError: (text: string) => void) {
  const [trap, setTrap] = useState('')
  const solved = useRef<Promise<Solved> | null>(null)
  const live = useRef(true)

  useEffect(() => {
    live.current = true
    return () => { live.current = false }
  }, [])

  function start() {
    solved.current ??= getAccessChallenge().then(async (c) => {
      const at = Date.now()
      const nonce = await prove(c, () => live.current)
      return nonce === null ? null : { challenge: c.challenge, nonce, at }
    }, (err) => ({ error: describe(err) }))
  }

  async function send(run: (p: Proof) => Promise<void>): Promise<boolean> {
    start()
    const proof = await solved.current
    solved.current = null
    if (!proof) return false
    if ('error' in proof) {
      setError(proof.error)
      return false
    }
    await new Promise((resolve) => setTimeout(resolve, proof.at + MIN_WAIT_MS - Date.now()))
    try {
      await run({ website: trap, challenge: proof.challenge, nonce: proof.nonce })
      return true
    } catch (err) {
      setError(describe(err))
      return false
    }
  }

  const field = (
    <div className="trap" aria-hidden="true">
      <input name="zx9" value={trap} onChange={(e) => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" />
    </div>
  )
  return { start, send, field }
}

function Waitlist() {
  const [email, setEmail] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [joined, setJoined] = useState(false)
  const [error, setError] = useState('')
  const proof = useProof(setError)

  async function join(e: FormEvent) {
    e.preventDefault()
    if (waiting) return
    setWaiting(true)
    setError('')
    if (await proof.send((p) => joinWaitlist({ email, ...p }))) setJoined(true)
    setWaiting(false)
  }

  return (
    <>
      {joined ? <p className="signin-joined" role="status">✓ You are on the list</p> : (
        <form className="signin-wait" onSubmit={(e) => void join(e)}>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} onFocus={proof.start} placeholder="Your e‑mail" aria-label="E-mail" autoComplete="email" required />
          <button type="submit" aria-busy={waiting}>{waiting ? 'Joining…' : 'Join the waitlist'}</button>
        </form>
      )}
      <p className="signin-fine">We keep your e-mail to tell you when this plan opens, and delete it after 12 months. <a href="/privacy.html" target="_blank" rel="noopener noreferrer">Privacy notice</a>.</p>
      {error && <p className="signin-error" role="alert">{error}</p>}
      {proof.field}
    </>
  )
}

function SignUpForm({ onSent }: { onSent: (email: string) => void }) {
  const [email, setEmail] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState('')
  const proof = useProof(setError)

  async function send(e: FormEvent) {
    e.preventDefault()
    if (waiting) return
    setWaiting(true)
    setError('')
    if (await proof.send((p) => signUp({ email, ...p }))) onSent(email)
    else setWaiting(false)
  }

  return (
    <form key="up" onSubmit={(e) => void send(e)}>
      <label>
        E-mail
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} onFocus={proof.start} autoComplete="email" autoFocus required />
      </label>
      <button className="primary" type="submit" aria-busy={waiting}>{waiting ? 'Sending…' : 'Create account'}</button>
      <p className="signin-fine">By creating an account you confirm that you have read the <a href="/privacy.html" target="_blank" rel="noopener noreferrer">Privacy notice</a>.</p>
      {error && <p className="signin-error" role="alert">{error}</p>}
      {proof.field}
    </form>
  )
}

function ConfirmForm({ token, onAgain }: { token: string; onAgain: () => void }) {
  const [password, setPassword] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState('')
  const [gone, setGone] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setWaiting(true)
    setError('')
    try {
      await confirmSignUp(token, password)
      location.reload()
    } catch (err) {
      setError(describe(err))
      setGone(err instanceof GoneError)
      setWaiting(false)
    }
  }

  if (gone) return (
    <div className="signin-done">
      <p className="signin-error" role="alert">{error}</p>
      <button className="primary" type="button" onClick={onAgain}>Sign up again</button>
    </div>
  )
  return (
    <form key="confirm" onSubmit={(e) => void submit(e)}>
      <p className="signin-lead">Set a password to finish creating your account.</p>
      <label>
        Password
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="At least 12 characters" autoFocus />
      </label>
      <button className="primary" type="submit" disabled={waiting}>{waiting ? 'Creating…' : 'Create account'}</button>
      <p className="signin-fine">By creating an account you confirm that you have read the <a href="/privacy.html" target="_blank" rel="noopener noreferrer">Privacy notice</a>.</p>
      {error && <p className="signin-error" role="alert">{error}</p>}
    </form>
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

type Mode = 'in' | 'plans' | 'up' | 'sent' | 'confirm' | 'change'

export function SignIn({ hint = '', change, onChanged, onSignOut }: { hint?: string; change?: boolean; onChanged?: () => void; onSignOut?: () => void }) {
  const [mode, setMode] = useState<Mode>(change ? 'change' : confirmToken !== null ? 'confirm' : 'in')
  const [sent, setSent] = useState('')
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState(hint)
  const [notice, setNotice] = useState('')
  const passwordRef = useRef<HTMLInputElement>(null)
  const { providers, note } = useSignIn()
  const open = useFlag('signup')
  const via = (or: string) => providers.length > 0 && (
    <div className="signin-providers">
      {providers.map((p) => <a key={p} className="provider" href={`/api/oauth/${p}/start`}>{MARKS[p]}Continue with {PROVIDER_NAMES[p]}</a>)}
      <p className="signin-or">{or}</p>
    </div>
  )

  useEffect(() => {
    if (!note) return
    if (note.kind === 'report') setNotice(note.text)
    else setError(note.text)
    setMode((m) => m === 'change' ? m : 'in')
  }, [note])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setWaiting(true)
    setError('')
    setNotice('')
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

  function switchTo(next: Mode) {
    setError('')
    setPassword('')
    setMode(next)
  }

  return (
    <main className="signin">
      <SignInBackdrop />
      <div className={mode === 'plans' ? 'signin-panel signin-wide' : 'signin-panel'}>
        <Brand busy={null} />
        <h1 className="signin-tag">Job search with AI‑drafted applications.</h1>
        {mode === 'plans' ? <>
          <div className="signin-plans">
            <section className="signin-plan">
              <h2>Your own AI key</h2>
              <p className="signin-price"><s><b>€4.99</b><span>/ month</span></s><em>Free until 31 December 2026</em></p>
              <ul>
                <li>{TICK}<span>Your key stays in the Sifty extension in your browser, never on our server.</span></li>
                <li>{TICK}<span>Collects, scores and drafts answers with your own model.</span></li>
                <li className="signin-req"><span className="signin-dot" /><span>Needs Chrome on a computer.</span></li>
              </ul>
              {open && <button className="primary" type="button" onClick={() => switchTo('up')}>Create account</button>}
            </section>
            <div className="signin-rule" />
            <section className="signin-plan signin-soon">
              <h2>All inclusive <em>Coming soon</em></h2>
              <p className="signin-price"><b>€10</b><span>/ week</span></p>
              <p className="signin-sub">No API keys needed.</p>
              <ul>
                <li>{TICK}<span>Everything in the first plan.</span></li>
                <li>{TICK}<span>Models run on our side. Works on any device.</span></li>
              </ul>
              <Waitlist />
            </section>
          </div>
          <p className="signin-foot">Have an account? <button type="button" onClick={() => switchTo('in')}>Sign in</button></p>
        </> : mode === 'up' && open ? <>
          {via('or with your e-mail')}
          <p className="signin-fine">By creating an account you confirm that you have read the <a href="/privacy.html" target="_blank" rel="noopener noreferrer">Privacy notice</a>.</p>
          <SignUpForm onSent={(email) => { setSent(email); setMode('sent') }} />
          <p className="signin-foot"><button type="button" onClick={() => switchTo('plans')}>Back</button></p>
        </> : mode === 'sent' ? <>
          <div className="signin-done" role="status">
            <h2>Check your mail</h2>
            <p>We sent a link to <b>{sent}</b>. Open it within 24 hours to set your password.</p>
          </div>
          <p className="signin-foot"><button type="button" onClick={() => switchTo('in')}>Back to sign in</button></p>
        </> : mode === 'confirm' && confirmToken !== null ? <>
          {open ? <ConfirmForm token={confirmToken} onAgain={() => switchTo('up')} /> : open === false && <p className="signin-error" role="alert">Sign-up is closed</p>}
          <p className="signin-foot">Have an account? <button type="button" onClick={() => switchTo('in')}>Sign in</button></p>
        </> : mode === 'in' ? <>
          {notice && <p className="signin-joined" role="status">{notice}</p>}
          {via('or with your login')}
          <form key="in" onSubmit={(e) => void submit(e)}>
            <label>
              Login or e-mail
              <input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoFocus />
            </label>
            <label>
              Password
              <input ref={passwordRef} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </label>
            <button className="primary" type="submit" disabled={waiting}>{waiting ? 'Signing in…' : 'Sign in'}</button>
            {error && <p className="signin-error" role="alert">{error}</p>}
          </form>
          <p className="signin-foot">Don't have an account? <button type="button" onClick={() => switchTo('plans')}>Sign up</button></p>
        </> : <>
          <PasswordForm onChanged={() => onChanged?.()} />
          <p className="signin-foot"><button type="button" onClick={onSignOut}>Sign out</button></p>
        </>}
        {(mode === 'in' || mode === 'plans') && <footer className="signin-site"><a href="https://github.com/sifty-work" target="_blank" rel="noopener noreferrer">GitHub</a><a href="/privacy.html" target="_blank" rel="noopener noreferrer">Privacy</a></footer>}
      </div>
    </main>
  )
}
