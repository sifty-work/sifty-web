import { useState } from 'react'
import type { SaidItem, SaidPatch } from '../api/client.ts'
import { failure } from '../state/messages.ts'
import { Refusal } from './Refusal.tsx'

interface Props {
  items: SaidItem[]
  refusal: string | null
  onDelete: (id: number) => void
  onChange: (id: number, patch: SaidPatch) => Promise<boolean>
}

function Fact({ item, onDelete, onChange }: { item: SaidItem } & Pick<Props, 'onDelete' | 'onChange'>) {
  const [draft, setDraft] = useState<string | null>(null)
  const proposed = item.state === 'proposed'

  async function save() {
    const text = (draft ?? '').trim()
    if (text && (text === item.text || (await onChange(item.id, { text })))) setDraft(null)
  }

  return (
    <li>
      <span>
        {draft === null ? (
          <b role="button" tabIndex={0} title="Click to edit" onClick={() => setDraft(item.text)} onKeyDown={(e) => { if (e.key === 'Enter') setDraft(item.text) }}>{item.text}</b>
        ) : (
          <div className="app-edit" onKeyDown={(e) => { if (e.key === 'Escape') setDraft(null) }}>
            <textarea value={draft} autoFocus rows={3} aria-label="Fact" onChange={(e) => setDraft(e.target.value)} />
            <div className="app-field-actions">
              <button className="app-small dark" disabled={!draft.trim()} onClick={() => void save()}>Save</button>
              <button className="app-small" onClick={() => setDraft(null)}>Cancel</button>
            </div>
          </div>
        )}
        {draft === null && item.question && <small>{item.question}</small>}
        {draft === null && proposed && (
          <div className="app-field-actions">
            <button className="app-small dark" onClick={() => void onChange(item.id, { state: 'kept' })}>Keep</button>
            <button className="app-small" onClick={() => void onChange(item.id, { state: 'dismissed' })}>Dismiss</button>
          </div>
        )}
      </span>
      {draft === null && !proposed && (
        <button className="app-trash" aria-label="Delete this fact" onClick={() => onDelete(item.id)}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}
    </li>
  )
}

export function FactsPanel({ items, refusal, onDelete, onChange }: Props) {
  if (items.length === 0) return refusal ? <Refusal note={failure(refusal)} /> : null

  return (
    <section className="app-facts" aria-label="New facts about you">
      <div className="app-facts-title">New facts about you</div>
      {refusal && <Refusal note={failure(refusal)} />}
      <ul>
        {items.map((item) => <Fact key={item.id} item={item} onDelete={onDelete} onChange={onChange} />)}
      </ul>
      <p className="app-facts-note">From your comments. Kept facts are saved to your profile and used in the next applications.</p>
    </section>
  )
}
