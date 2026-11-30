import { type FormEvent, useRef, useState } from 'react'
import { signIn } from '../api/client.ts'
import { describe } from '../state/messages.ts'
import { Brand } from './Brand.tsx'

export function SignIn({ hint = '' }: { hint?: string }) {
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState(hint)
  const passwordRef = useRef<HTMLInputElement>(null)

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

  return (
    <main className="signin">
      <Brand busy={null} />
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
        {error && <p className="signin-error" role="alert">{error}</p>}
      </form>
    </main>
  )
}
