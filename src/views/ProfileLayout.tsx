import type { KeyboardEvent, ReactNode } from 'react'
import { Icon } from './Icon.tsx'
import type { useSectionEditor } from './ProfilePage.tsx'

type OptionItem = { value: string; label: string }

export const None = ({ text = 'None' }: { text?: string }) => <span className="pf-none">{text}</span>

const onEnter = (act: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter' && e.target === e.currentTarget) act() }

export function Part({ id, title, text, children }: { id?: string; title: string; text: string; children: ReactNode }) {
  return <section className="pf-part" id={id} aria-label={title}>
    <div className="pf-title"><h2>{title}</h2><p>{text}</p></div>
    <div className="pf-main">{children}</div>
  </section>
}

export function Row({ label, hint, tone, onOpen, children }: {
  label: ReactNode; hint?: string; tone?: 'strong' | 'dim'; onOpen?: () => void; children: ReactNode
}) {
  const open = onOpen ? { role: 'button', tabIndex: 0, onClick: onOpen, onKeyDown: onEnter(onOpen) } : {}
  return <div className={`pf-row${tone ? ` ${tone}` : ''}`} {...open}>
    <div className="pf-rl">{label}{hint ? <small>{hint}</small> : null}</div>
    <div className="pf-rv">{children}</div>
    <span className="pf-ed" aria-hidden="true"><Icon name="pencil" size={16}/></span>
  </div>
}

export function Band({ busy, onSave, onCancel, extra, children }: {
  busy: boolean; onSave: () => void; onCancel: () => void; extra?: ReactNode; children: ReactNode
}) {
  return <div className="pf-band">
    {children}
    <div className="pf-actions">
      <button type="button" className="pf-save" disabled={busy} onClick={onSave}>{busy ? 'Saving…' : 'Save'}</button>
      <button type="button" disabled={busy} onClick={onCancel}>Cancel</button>
      {extra}
    </div>
  </div>
}

export function Editable({ title, text, editor, rows, form, after }: {
  title: string; text: string; editor: ReturnType<typeof useSectionEditor>; rows: ReactNode; form: ReactNode; after?: ReactNode
}) {
  return <Part title={title} text={text}>
    {editor.editing
      ? <Band busy={editor.saving} onSave={editor.onSave} onCancel={editor.onCancel}>{form}</Band>
      : <>
        <div className="pf-rows" role="button" tabIndex={0} aria-label={`Edit ${title}`} onClick={editor.onEdit} onKeyDown={onEnter(editor.onEdit)}>{rows}</div>
        {after}
      </>}
  </Part>
}

export function Frow({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <div className="pf-frow">
    <span>{label}</span>
    <div className="pf-fl">{children}{hint ? <small className="pf-hint">{hint}</small> : null}</div>
  </div>
}

export function Seg({ label, value, options, onChange }: {
  label: string; value: string; options: [string, string][]; onChange: (v: string) => void
}) {
  return <span className="pf-seg" role="group" aria-label={label}>
    {options.map(([v, text]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>)}
  </span>
}

export function Pick({ label, value, options, blank, onChange }: {
  label: string; value: string; options: OptionItem[]; blank?: string; onChange: (v: string) => void
}) {
  return <select className="pf-pick" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
    {blank === undefined ? null : <option value="">{blank}</option>}
    {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
  </select>
}

export function Chip({ label, onRemove, children }: { label: string; onRemove: () => void; children: ReactNode }) {
  return <span className="pf-chip">{children}
    <button type="button" className="pf-x" aria-label={`Remove ${label}`} onClick={onRemove}>×</button>
  </span>
}

export const orNull = <T,>(v: T[]) => (v.length ? v : null)
