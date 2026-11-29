import { useEffect, useRef, useState } from 'react'
import type { ApplicationField } from '../api/client.ts'
import { announce, failure } from '../state/messages.ts'
import { Refusal } from './Refusal.tsx'
import { Icon } from './Icon.tsx'

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
export const answerText = (f: ApplicationField) => f.values.join(', ')
export const isMulti = (f: ApplicationField) => /multi/i.test(f.kind)
const ESSAY_WORDS = 12
const wordCount = (values: string[]) => values.join(' ').split(/\s+/).filter(Boolean).length
export const isLong = (f: ApplicationField) =>
  f.kind === 'long_text' ||
  (f.kind === 'short_text' && [f.values, ...f.versions.map((v) => v.values)].some((v) => wordCount(v) > ESSAY_WORDS))
export const canEdit = (f: ApplicationField) => f.kind !== 'file' && f.note !== 'Your consent'

function draftOf(f: ApplicationField): string {
  return isMulti(f) ? f.values.join('\n') : f.values.join(', ')
}

function valuesOf(f: ApplicationField, draft: string): string[] {
  if (isMulti(f)) return draft.split('\n').map((v) => v.trim()).filter(Boolean)
  return draft.trim() ? [draft.trim()] : []
}

export async function copy(f: ApplicationField) {
  try {
    await navigator.clipboard.writeText(answerText(f))
    announce({ kind: 'report', text: 'Copied' }, 'application-copy')
  } catch (err) {
    announce(failure(err, 'Could not copy'), 'application-copy')
  }
}

export function FieldMarks({ field }: { field: ApplicationField }) {
  return <>{field.removed && <span className="app-mark">removed</span>}{field.changed && <span className="app-mark">Question requirements changed</span>}</>
}

export function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="app-edit-button" aria-label="Edit answer" onClick={onClick}><Icon name="pencil" size={14} /></button>
  )
}

export function useEditing(revision: number) {
  const [editing, setEditing] = useState(false)
  const [seen, setSeen] = useState(revision)
  if (seen !== revision) {
    setSeen(revision)
    setEditing(false)
  }
  return [editing, setEditing] as const
}

interface Props {
  field: ApplicationField
  onSave: (values: string[], revision: number) => Promise<string | null>
  onClose: () => void
}

export function FieldEditor({ field, onSave, onClose }: Props) {
  const [draft, setDraft] = useState(draftOf(field))
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)
  const multi = isMulti(field)
  const picks = valuesOf(field, draft)
  const toggle = (o: string) => setDraft((picks.includes(o) ? picks.filter((v) => v !== o) : [...picks, o]).join('\n'))

  const box = useRef<HTMLDivElement>(null)
  const next = valuesOf(field, draft)
  const unchanged = next.join('\n') === field.values.join('\n')

  async function save() {
    if (busy) return
    setBusy(true)
    const message = await onSave(next, field.revision)
    setBusy(false)
    setRefused(message)
    if (message === null) onClose()
  }

  useEffect(() => {
    const away = (e: MouseEvent) => {
      if (box.current?.contains(e.target as Node)) return
      if (unchanged) onClose()
      else void save()
    }
    document.addEventListener('mousedown', away)
    return () => document.removeEventListener('mousedown', away)
  })

  return (
    <div className="app-edit" ref={box} onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}>
      {field.options.length > 0 && !multi ? (
        <select value={draft} autoFocus onChange={(e) => setDraft(e.target.value)} aria-label={field.label}>
          <option value="" />
          {field.options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : field.options.length > 0 ? (
        <div className="app-checks" role="group" aria-label={field.label}>
          {field.options.map((o) => (
            <label key={o}><input type="checkbox" checked={picks.includes(o)} onChange={() => toggle(o)} />{o}</label>
          ))}
        </div>
      ) : isLong(field) || multi ? (
        <textarea
          value={draft}
          autoFocus
          rows={9}
          onChange={(e) => setDraft(e.target.value)}
          aria-label={field.label}
        />
      ) : (
        <input
          type="text"
          value={draft}
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) void save() }}
          aria-label={field.label}
        />
      )}
      <div className="app-field-actions">
        <button className="app-small dark" disabled={busy} onClick={() => void save()}>Save</button>
        <button className="app-small" disabled={busy} onClick={onClose}>Cancel</button>
      </div>
      {refused && <Refusal note={failure(refused)} />}
    </div>
  )
}
