import { useRef, useState } from 'react'
import { disconnectIdentity, type Session } from '../api/client.ts'
import { useDismiss } from '../dismiss.ts'
import { announce, failure } from '../state/messages.ts'
import { PROVIDER_NAMES, useSignIn } from '../state/signin.ts'
import { Modal } from './Dialogs.tsx'
import { Icon } from './Icon.tsx'
import { PasswordForm } from './SignIn.tsx'

type Item = { label: string; run: () => void; title?: string; disabled?: boolean }

interface Props { session: Session; onSession: () => void; onSignOut: () => void }

function useAccount({ session, onSession }: Props) {
  const [changing, setChanging] = useState(false)
  const [changed, setChanged] = useState(false)
  const { hasPassword, identities } = session
  const { providers } = useSignIn()
  const items: Item[] = [
    ...(hasPassword ? [{ label: 'Change password', run: () => { setChanged(false); setChanging(true) } }] : []),
    ...providers.map((p): Item => identities.includes(p)
      ? {
        label: `Disconnect ${PROVIDER_NAMES[p]}`,
        run: () => void disconnectIdentity(p).then(onSession, (e) => announce(failure(e), 'identity')),
        disabled: !hasPassword && identities.length < 2,
        title: !hasPassword && identities.length < 2 ? 'This is your only way to sign in.' : undefined,
      }
      : { label: `Connect ${PROVIDER_NAMES[p]}`, run: () => location.assign(`/api/oauth/${p}/start?link=1`) }),
  ]
  const dialog = changing && <Modal title="Change password" onClose={() => setChanging(false)}>
    {changed ? <>
      <p role="status">Password changed. Other sessions are signed out.</p>
      <div className="draft-actions"><button autoFocus onClick={() => setChanging(false)}>Close</button></div>
    </> : <PasswordForm onChanged={() => setChanged(true)}>
      <button type="button" onClick={() => setChanging(false)}>Cancel</button>
    </PasswordForm>}
  </Modal>
  return { items, dialog }
}

export function UserMenu(props: Props) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const { items, dialog } = useAccount(props)
  const all = [...items, { label: 'Sign out', run: props.onSignOut }]

  useDismiss(open, () => setOpen(false), box)

  return <div className="profile-switcher user-menu" ref={box}>
    <button type="button" className="settings-button profile-button"
      aria-haspopup="menu" aria-expanded={open} title="Account" onClick={() => setOpen(!open)}>
      <span className="profile-user-icon"><Icon name="user" size={16}/></span>
      <span className="profile-switcher-name">{props.session.login}</span>
      <span className="profile-switcher-caret" aria-hidden="true">▾</span>
    </button>
    {open ? <div className="profile-menu" role="menu" aria-label="Account">
      {all.map((item) => <button key={item.label} type="button" role="menuitem" className="profile-menu-item" disabled={item.disabled} title={item.title}
        onClick={() => { setOpen(false); item.run() }}>
        <span>{item.label}</span>
      </button>)}
      <a href="/privacy.html" target="_blank" rel="noopener noreferrer" className="profile-menu-item" role="menuitem">Privacy notice</a>
    </div> : null}
    {dialog}
  </div>
}

export function AccountRows(props: Props) {
  const { items, dialog } = useAccount(props)
  const [leaving, setLeaving] = useState(false)
  return <>
    {items.map((item) => <button key={item.label} type="button" className="phone-row" disabled={item.disabled} onClick={item.run}>{item.label}{item.disabled && item.title && <small>{item.title}</small>}</button>)}
    <a href="/privacy.html" target="_blank" rel="noopener noreferrer" className="phone-row">Privacy notice</a>
    <div className="phone-row phone-login">{props.session.login}</div>
    <button type="button" className="phone-row phone-signout" onClick={() => setLeaving(true)}>Sign out</button>
    {dialog}
    {leaving && <Modal title="Sign out of Sifty?" onClose={() => setLeaving(false)}>
      <div className="draft-actions">
        <button autoFocus onClick={() => setLeaving(false)}>Cancel</button>
        <button className="no-button" onClick={props.onSignOut}>Sign out</button>
      </div>
    </Modal>}
  </>
}
