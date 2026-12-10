import type { ReactNode } from 'react'

export function SettingsHead({ title, lead, action, below }: { title: string; lead: string; action?: ReactNode; below?: boolean }) {
  const Title = below ? 'h2' : 'h1'
  return (
    <header className={below ? 'settings-head below' : 'settings-head'}>
      <div>
        <Title>{title}</Title>
        <p className="lead">{lead}</p>
      </div>
      {action}
    </header>
  )
}

export function Band({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="band">
      <div className="band-about">
        <h2>{title}</h2>
        {note && <p>{note}</p>}
      </div>
      <div className="band-rows">{children}</div>
    </section>
  )
}

export function Row({ label, small, note, setting, wrap, children }: { label: ReactNode; small?: ReactNode; note?: ReactNode; setting?: boolean; wrap?: boolean; children?: ReactNode }) {
  return (
    <div className={['band-row', setting && 'setting', wrap && 'wrap'].filter(Boolean).join(' ')}>
      <div className="band-label">
        <strong>{label}</strong>
        {small && <small>{small}</small>}
      </div>
      {!setting && note && <span className="band-note">{note}</span>}
      {children}
      {setting && note && <span className="band-note">{note}</span>}
    </div>
  )
}

export function Choice<T extends string>({ value, options, label, onChange }: {
  value: T
  options: { value: T; label: string }[]
  label: string
  onChange: (v: T) => void
}) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Switch({ on, label, disabled, onChange, children }: { on: boolean; label: string; disabled?: boolean; onChange: (on: boolean) => void; children?: ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      className="s-switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
    >
      <span className="s-track" aria-hidden="true"><span /></span>
      {children}
    </button>
  )
}
