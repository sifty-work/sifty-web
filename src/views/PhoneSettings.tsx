import { type ReactNode, useContext } from 'react'
import { AdminContext } from '../state/accounts.ts'

const ROWS = [
  { id: 'sources', label: 'Sources', admin: true },
  { id: 'exclusions', label: 'Exclusions', admin: false },
  { id: 'models', label: 'Models', admin: true },
  { id: 'vacancy-page', label: 'Vacancy page', admin: true },
]

export const phoneRows = (admin: boolean) => ROWS.filter((r) => admin || !r.admin)

export function PhoneSettings({ onSection, account }: { onSection: (id: string) => void; account: ReactNode }) {
  const admin = useContext(AdminContext)
  return (
    <div className="settings-page phone-settings">
      <h1>Settings</h1>
      {phoneRows(admin).map((r) => (
        <button key={r.id} type="button" className="phone-row" onClick={() => onSection(r.id)}>
          {r.label}
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 3l5 5-5 5" /></svg>
        </button>
      ))}
      <div className="phone-gap" />
      {account}
    </div>
  )
}
