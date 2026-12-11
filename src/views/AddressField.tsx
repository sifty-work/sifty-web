import { useState } from 'react'
import { failure } from '../state/messages.ts'
import { Refusal } from './Refusal.tsx'

interface Props {
  address: string
  onSave: (address: string) => Promise<string | null>
  id: string
  type: 'email' | 'url'
  placeholder: string
  button: string
  label: string
  hideLabel?: boolean
  busyText?: string
}

export function AddressField({ address, onSave, id, type, placeholder, button, label, hideLabel, busyText }: Props) {
  const [draft, setDraft] = useState(address)
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)

  async function save() {
    if (busy) return
    setBusy(true)
    setRefused(null)
    setRefused(await onSave(draft.trim()))
    setBusy(false)
  }

  return (
    <section className="app-email" aria-busy={busy}>
      {!hideLabel && <label htmlFor={id}>{label}</label>}
      <div className="app-field-actions">
        <input
          id={id}
          type={type}
          value={draft}
          placeholder={placeholder}
          aria-label={hideLabel ? label : undefined}
          readOnly={busy}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) void save() }}
        />
        <button className="app-small dark" disabled={busy || draft.trim() === address} onClick={() => void save()}>{button}</button>
      </div>
      {busy && busyText && <p className="app-busy" role="status"><span className="app-dot" aria-hidden="true" />{busyText}</p>}
      {refused && <Refusal note={failure(refused)} />}
    </section>
  )
}
