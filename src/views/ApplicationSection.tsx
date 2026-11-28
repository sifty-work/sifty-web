import { useState } from 'react'
import type { ApplicationField } from '../api/client.ts'
import { DIRECT_ACTION, RETRY_ACTION, useApplication, useFacts, useRewriting } from '../state/application.ts'
import { failure } from '../state/messages.ts'
import { AnswerCard } from './AnswerCard.tsx'
import { answerText, canEdit, EditButton, FieldEditor, isLong, useEditing } from './ApplicationEdit.tsx'
import { FactsPanel } from './FactsPanel.tsx'
import { Refusal } from './Refusal.tsx'

const SOURCES: Record<string, string> = { my_data: 'Your data', qa: 'Q&A', drafted: 'Drafted', user: 'Yours' }

const isCard = (f: ApplicationField) => isLong(f) && canEdit(f)
const isPending = (f: ApplicationField) => f.source === 'drafted' && !isLong(f) && !f.ready

interface RowProps {
  field: ApplicationField
  onSave: (values: string[], revision: number) => Promise<string | null>
}

function FilledRow({ field, onSave }: RowProps) {
  const [editing, setEditing] = useEditing(field.revision)
  const text = answerText(field)
  const editable = canEdit(field)

  return (
    <li className="app-row">
      <span className="app-row-label">{field.label}{field.required && <span className="app-req" title="Required"> *</span>}</span>
      {!editing && (
        <div className="app-row-main">
          <span
            className={text ? 'app-row-value' : 'app-row-value empty'}
            role={editable ? 'button' : undefined}
            tabIndex={editable ? 0 : undefined}
            onClick={() => { if (editable) setEditing(true) }}
            onKeyDown={(e) => { if (e.key === 'Enter' && editable) setEditing(true) }}
          >
            {text || '—'}
          </span>
          {field.note && <p className="app-row-note"><b>?</b> {field.note}</p>}
        </div>
      )}
      <span className="app-row-source">{field.source ? SOURCES[field.source] ?? field.source : ''}</span>
      {editable && !editing && <EditButton onClick={() => setEditing(true)} />}
      {editing && (
        <div className="app-row-wide">
          <FieldEditor field={field} onSave={onSave} onClose={() => setEditing(false)} />
        </div>
      )}
    </li>
  )
}

interface Props {
  id: number
  onApplyDirectly: () => void
}

export function ApplicationSection({ id, onApplyDirectly }: Props) {
  const { state, retry, save, pick, mark, revise } = useApplication(id)
  const facts = useFacts(id)
  const { rewriting, choose } = useRewriting()
  const view = state.status === 'ok' ? state.view : null
  const action = view?.action ?? ''
  const open = view?.fields.filter(isCard) ?? []
  const filled = view?.fields.filter((f) => !isCard(f)) ?? []
  const pending = filled.filter(isPending)
  const [confirming, setConfirming] = useState(false)
  const [confirmError, setConfirmError] = useState<string | null>(null)

  async function confirmAll() {
    setConfirming(true)
    setConfirmError(null)
    for (const f of pending) {
      const message = await mark(f.key, true, f.revision)
      if (message) {
        setConfirmError(message)
        break
      }
    }
    setConfirming(false)
  }
  const extension = <p className="muted app-extension">Fill the form on the employer's page with the Sifty extension.</p>

  return (
    <section className="application-panel">
      <header className="panel-head">
        <h2>Application</h2>
        {view?.system && <span className="panel-sub">{view.system}</span>}
      </header>
      {state.status === 'loading' && <p className="muted">Loading…</p>}
      {state.status === 'error' && <Refusal note={failure(state.message)} />}
      {view && (view.text || action) && (
        <p className="check-line">
          {view.text && <span>{view.text}</span>}
          {action === RETRY_ACTION && <button onClick={() => void retry()}>{action}</button>}
          {action === DIRECT_ACTION && <button onClick={onApplyDirectly}>{action}</button>}
          {action !== '' && action !== RETRY_ACTION && action !== DIRECT_ACTION && <span>{action} (coming)</span>}
        </p>
      )}
      {view && view.fields.length > 0 ? (
        <div className="app-split">
          <div className="app-main">
            {open.length > 0 && (
              <>
                <h3 className="app-group">Questions that need you</h3>
                <ul className="app-cards">
                  {open.map((f) => (
                    <AnswerCard
                      key={f.key}
                      field={f}
                      onSave={(values, revision) => save(f.key, values, revision)}
                      onPick={(version, revision) => pick(f.key, version, revision)}
                      onRevise={(req) => revise(f.key, req)}
                      onFacts={facts.add}
                      rewriting={rewriting}
                      onChoose={choose}
                    />
                  ))}
                </ul>
              </>
            )}
            {filled.length > 0 && (
              <section className="app-rows-card">
                <header className="app-rows-head">
                  <div>
                    <h3>Sifty's assumptions</h3>
                    <p>Answered from your data. Check them.</p>
                  </div>
                  {pending.length > 0 && <button disabled={confirming} onClick={() => void confirmAll()}>Confirm all</button>}
                </header>
                {confirmError && <Refusal note={failure(confirmError)} />}
                <ul className="app-rows">
                  {filled.map((f) => (
                    <FilledRow key={f.key} field={f} onSave={(values, revision) => save(f.key, values, revision)} />
                  ))}
                </ul>
              </section>
            )}
            {extension}
          </div>
          <FactsPanel items={facts.items} refusal={facts.refusal} onDelete={(said) => void facts.remove(said)} />
        </div>
      ) : extension}
    </section>
  )
}
