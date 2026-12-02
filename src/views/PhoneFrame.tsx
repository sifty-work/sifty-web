import type { ReactNode } from 'react'

export type PhoneTab = 'inbox' | 'shortlist' | 'archive' | 'profile'

const TABS: { id: PhoneTab; label: string; icon: ReactNode }[] = [
  { id: 'inbox', label: 'Inbox', icon: <><path d="M3 13l3-8h12l3 8v6H3z" /><path d="M3 13h5l1 2h6l1-2h5" /></> },
  { id: 'shortlist', label: 'Shortlist', icon: <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z" /> },
  { id: 'archive', label: 'Archive', icon: <><rect x="3" y="4" width="18" height="5" rx="1" /><path d="M5 9v10h14V9M10 13h4" /></> },
  { id: 'profile', label: 'Profile', icon: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1-4 4-5.5 7-5.5s6 1.5 7 5.5" strokeLinecap="round" /></> },
]

export function PhoneTop({ brand, position, actions, settingsOpen, onSettings }: { brand: ReactNode; position: string | null; actions: ReactNode; settingsOpen: boolean; onSettings: () => void }) {
  return (
    <header className="phone-top">
      {brand}
      <div className="phone-actions">
        {position && <span className="phone-pos">{position}</span>}
        {actions}
        <button type="button" className={settingsOpen ? 'phone-gear on' : 'phone-gear'} aria-label="Settings" aria-pressed={settingsOpen} onClick={onSettings}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path strokeLinejoin="round" d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" /></svg>
        </button>
      </div>
    </header>
  )
}

export function PhoneTabs({ active, counts, onTab }: { active: PhoneTab | null; counts: Partial<Record<PhoneTab, number>>; onTab: (tab: PhoneTab) => void }) {
  return (
    <nav className="phone-tabs">
      {TABS.map((t) => (
        <button key={t.id} type="button" className={active === t.id ? 'on' : undefined} aria-current={active === t.id ? 'page' : undefined} onClick={() => onTab(t.id)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">{t.icon}</svg>
          {t.label}
          {counts[t.id] !== undefined && <span className="phone-count">{counts[t.id]}</span>}
        </button>
      ))}
    </nav>
  )
}
