import { useRef, useState } from 'react'
import { useDismiss } from '../dismiss.ts'
import { Modal } from './Dialogs.tsx'
import { Icon } from './Icon.tsx'
import { PasswordForm } from './SignIn.tsx'

export function UserMenu({ login, pending, onAccounts, onSignOut }: { login: string; pending: number; onAccounts?: () => void; onSignOut: () => void }) {
  const [open, setOpen] = useState(false)
  const [changing, setChanging] = useState(false)
  const [changed, setChanged] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const items = [
    ...(onAccounts ? [{ label: pending > 0 ? `Accounts · ${pending}` : 'Accounts', run: onAccounts }] : []),
    { label: 'Change password', run: () => { setChanged(false); setChanging(true) } },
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
      {items.map((item) => <button key={item.label} type="button" role="menuitem" className="profile-menu-item"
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
