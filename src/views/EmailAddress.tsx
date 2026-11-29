import { useState } from 'react'
import { failure } from '../state/messages.ts'
import { Refusal } from './Refusal.tsx'

interface Props {
  address: string
  onSave: (address: string) => Promise<string | null>
}

export function EmailAddress({ address, onSave }: Props) {
  const [draft, setDraft] = useState(address)
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)

  async function save() {
    if (busy) return
    setBusy(true)
    setRefused(await onSave(draft.trim()))
    setBusy(false)
  }

  return (
    <section className="app-email">
      <label htmlFor="app-email-address">Apply by e-mail</label>
      <div className="app-field-actions">
        <input
          id="app-email-address"
          type="email"
          value={draft}
          placeholder="careers@example.com"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) void save() }}
        />
        <button className="app-small dark" disabled={busy || draft.trim() === address} onClick={() => void save()}>Save</button>
      </div>
      {refused && <Refusal note={failure(refused)} />}
    </section>
  )
}
