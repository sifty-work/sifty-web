import { useState } from 'react'
import { failure } from '../state/messages.ts'
import { Broken, Refusal } from './Refusal.tsx'

interface Props {
  address: string
  onSave: (address: string) => Promise<string | null>
  id: string
  type: 'email' | 'url'
  placeholder: string
  button: string
  label?: string
  name?: string
  busyText?: string
}

export function AddressField({ address, onSave, id, type, placeholder, button, label, name, busyText }: Props) {
  const [draft, setDraft] = useState(address)
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)
  const plain = busyText !== undefined

  async function save() {
    if (busy) return
    setBusy(true)
    setRefused(await onSave(draft.trim()))
    setBusy(false)
  }

  return (
    <section className={plain ? 'app-email app-plain' : 'app-email'} aria-busy={plain ? busy : undefined}>
      {label && <label htmlFor={id}>{label}</label>}
      <div className="app-field-actions">
        <input
          id={id}
          type={type}
          value={draft}
          placeholder={placeholder}
          aria-label={label ? undefined : name}
          aria-describedby={plain && (busy || refused) ? `${id}-note` : undefined}
          aria-invalid={plain && refused ? true : undefined}
          readOnly={plain && busy}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) void save() }}
        />
        <button className={plain ? 'app-small' : 'app-small dark'} disabled={busy || (!plain && draft.trim() === address)} onClick={() => void save()}>{button}</button>
      </div>
      {busy && busyText && <p className="app-busy" id={`${id}-note`} role="status"><span className="app-dot" aria-hidden="true" />{busyText}</p>}
      {refused && !(plain && busy) && (plain ? <Broken id={`${id}-note`}><span className="t">{failure(refused).text}</span></Broken> : <Refusal note={failure(refused)} />)}
    </section>
  )
}
