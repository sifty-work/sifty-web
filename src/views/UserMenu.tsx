import { useRef, useState } from 'react'
import { useDismiss } from '../dismiss.ts'
import { Icon } from './Icon.tsx'

export function UserMenu({ login, onSignOut }: { login: string; onSignOut: () => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const items = [{ label: 'Sign out', run: onSignOut }]

  useDismiss(open, () => setOpen(false), box)

  return <div className="profile-switcher user-menu" ref={box}>
    <button type="button" className="settings-button profile-button"
      aria-haspopup="menu" aria-expanded={open} title="Account" onClick={() => setOpen(!open)}>
      <span className="profile-user-icon"><Icon name="user" size={16}/></span>
      <span className="profile-switcher-name">{login}</span>
      <span className="profile-switcher-caret" aria-hidden="true">▾</span>
    </button>
    {open ? <div className="profile-menu" role="menu" aria-label="Account">
      {items.map((item) => <button key={item.label} type="button" role="menuitem" className="profile-menu-item"
        onClick={() => { setOpen(false); item.run() }}>
        <span>{item.label}</span>
      </button>)}
    </div> : null}
  </div>
}
