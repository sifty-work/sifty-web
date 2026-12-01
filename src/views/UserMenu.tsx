import { useRef, useState } from 'react'
import { disconnectIdentity, type Session } from '../api/client.ts'
import { useDismiss } from '../dismiss.ts'
import { announce, failure } from '../state/messages.ts'
import { PROVIDER_NAMES, useSignIn } from '../state/signin.ts'
import { Modal } from './Dialogs.tsx'
import { Icon } from './Icon.tsx'
import { PasswordForm } from './SignIn.tsx'

type Item = { label: string; run: () => void; title?: string; disabled?: boolean }

export function UserMenu({ session, onSession, pending, onAccounts, onSignOut }: { session: Session; onSession: () => void; pending: number; onAccounts?: () => void; onSignOut: () => void }) {
  const [open, setOpen] = useState(false)
  const [changing, setChanging] = useState(false)
  const [changed, setChanged] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const { login, hasPassword, identities } = session
  const { providers } = useSignIn()
  const items: Item[] = [
    ...(onAccounts ? [{ label: pending > 0 ? `Accounts · ${pending}` : 'Accounts', run: onAccounts }] : []),
    ...(hasPassword ? [{ label: 'Change password', run: () => { setChanged(false); setChanging(true) } }] : []),
    ...providers.map((p): Item => identities.includes(p)
      ? {
        label: `Disconnect ${PROVIDER_NAMES[p]}`,
        run: () => void disconnectIdentity(p).then(onSession, (e) => announce(failure(e), 'identity')),
        disabled: !hasPassword && identities.length < 2,
        title: !hasPassword && identities.length < 2 ? 'This is your only way to sign in.' : undefined,
      }
      : { label: `Connect ${PROVIDER_NAMES[p]}`, run: () => location.assign(`/api/oauth/${p}/start?link=1`) }),
    { label: 'Sign out', run: onSignOut },
  ]

  useDismiss(open, () => setOpen(false), box)

  return <div className="profile-switcher user-menu" ref={box}>
    <button type="button" className="settings-button profile-button"
      aria-haspopup="menu" aria-expanded={open} title="Account" onClick={() => setOpen(!open)}>
      <span className="profile-user-icon"><Icon name="user" size={16}/></span>
      <span className="profile-switcher-name">{login}</span>
      {onAccounts && pending > 0 ? <span className="filter-count" aria-label={`${pending} access requests`}>{pending}</span> : null}
      <span className="profile-switcher-caret" aria-hidden="true">▾</span>
    </button>
    {open ? <div className="profile-menu" role="menu" aria-label="Account">
      {items.map((item) => <button key={item.label} type="button" role="menuitem" className="profile-menu-item" disabled={item.disabled} title={item.title}
        onClick={() => { setOpen(false); item.run() }}>
        <span>{item.label}</span>
      </button>)}
    </div> : null}
    {changing && <Modal title="Change password" onClose={() => setChanging(false)}>
      {changed ? <>
        <p role="status">Password changed. Other sessions are signed out.</p>
        <div className="draft-actions"><button autoFocus onClick={() => setChanging(false)}>Close</button></div>
      </> : <PasswordForm onChanged={() => setChanged(true)}>
        <button type="button" onClick={() => setChanging(false)}>Cancel</button>
      </PasswordForm>}
    </Modal>}
  </div>
}
