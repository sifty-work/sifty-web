import type { ReactNode } from 'react'
import type { Note } from '../state/messages.ts'

export function Refusal({ note }: { note: Note | null | undefined }) {
  if (!note) return null
  return <p className="refusal" role="alert">{note.text}</p>
}

export function Broken({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <div className="msg broken" id={id} role="alert">
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.75 17.75 16.5H2.25z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><path d="M10 8v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /><circle cx="10" cy="14.2" r="1" fill="currentColor" /></svg>
      <p>{children}</p>
    </div>
  )
}
