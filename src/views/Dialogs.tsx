import { type ReactNode, useEffect, useRef } from 'react'
import type { Note } from '../state/messages.ts'
import { Refusal } from './Refusal.tsx'

interface DeleteConfirmDialogProps {
  title: string
  company: string
  saving: boolean
  message: Note | null
  onKeep: () => void
  onDelete: () => void
}

export function Modal({ title, locked, onClose, children }: { title: string; locked?: () => boolean; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    dialog.current?.showModal()
    return () => {
      if (previous?.isConnected) previous.focus()
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      className="delete-role"
      aria-labelledby="delete-role-title"
      onCancel={(e) => { if (locked?.()) e.preventDefault(); else onClose() }}
    >
      <h2 id="delete-role-title">{title}</h2>
      {children}
    </dialog>
  )
}

export function DeleteConfirmDialog({ title, company, saving, message, onKeep, onDelete }: DeleteConfirmDialogProps) {
  const pending = useRef(false)

  return (
    <Modal title={`Delete ${title}?`} locked={() => pending.current} onClose={onKeep}>
      <p>{company}</p>
      <p>This permanently deletes this role, its answers and application history. This cannot be undone. Automatic collection will not restore it.</p>
      <p className="muted">Remembered candidate facts and shared files remain available.</p>
      <Refusal note={message} />
      <div className="draft-actions">
        <button autoFocus disabled={saving} onClick={onKeep}>Keep role</button>
        <button className="no-button" disabled={saving} onClick={() => { if (pending.current) return; pending.current = true; onDelete() }}>
          {saving ? 'Deleting…' : 'Permanently delete'}
        </button>
      </div>
    </Modal>
  )
}
