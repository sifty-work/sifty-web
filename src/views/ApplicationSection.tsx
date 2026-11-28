import { useRef, useState } from 'react'
import type { ApplicationField, VacancyView } from '../api/client.ts'
import { DIRECT_ACTION, RETRY_ACTION, useApplication, useFacts, useRewriting } from '../state/application.ts'
import { failure } from '../state/messages.ts'
import { ApplicationSteps, type Jump } from './ApplicationSteps.tsx'
import { AnswerCard } from './AnswerCard.tsx'
import { answerText, canEdit, EditButton, FieldEditor, isLong, useEditing } from './ApplicationEdit.tsx'
import { FactsPanel } from './FactsPanel.tsx'
import { Refusal } from './Refusal.tsx'

const SOURCES: Record<string, string> = { my_data: 'Your data', qa: 'Q&A', drafted: 'Drafted', user: 'Yours' }

const movedText = (applied?: string) => {
  const date = applied?.match(/Applied\s+(.+?)(?:\s+from\b.*)?$/)?.[1]
  return date ? `Moved to Applied on ${date}.` : 'Moved to Applied.'
}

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
  vacancy: VacancyView
  employerOpened: boolean
  onAction: (key: string) => void
  onLocate: () => Promise<void>
}

export function ApplicationSection({ vacancy, employerOpened, onAction, onLocate }: Props) {
  const id = vacancy.id
  const { state, retry, save, pick, mark, revise } = useApplication(id)
  const facts = useFacts(id)
  const { rewriting, choose } = useRewriting()
  const view = state.status === 'ok' ? state.view : null
  const action = view?.action ?? ''
  const open = view?.fields.filter(isCard) ?? []
  const filled = view?.fields.filter((f) => !isCard(f)) ?? []
  const pending = filled.filter(isPending)
  const cards = useRef<HTMLDivElement>(null)
  const assumptions = useRef<HTMLElement>(null)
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
  const actions = vacancy.actions ?? []
  const ready = view?.state === 'ready'
  const hasApply = actions.some((a) => a.key === 'apply')
  const direct = action === DIRECT_ACTION && !hasApply
  const controls = action === RETRY_ACTION || direct || (action !== '' && action !== DIRECT_ACTION)
  const jump = (to: Jump) => (to === 'answers' ? cards : assumptions).current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const steps = (
    <ApplicationSteps
      counts={ready ? { answers: open.length, assumptions: pending.length } : null}
      words={view && !ready ? { text: view.text || 'No questions to answer', done: view.state === 'empty' } : null}
      system={view?.system}
      apply={actions.find((a) => a.key === 'apply')}
      applied={actions.find((a) => a.key === 'applied')}
      movedText={vacancy.stage === 'applied' ? movedText(vacancy.applied) : null}
      employerOpened={employerOpened}
      onAction={onAction}
      onLocate={onLocate}
      onJump={jump}
    />
  )

  return (
    <section className="application-panel">
      <header className="panel-head">
        <h2>Application</h2>
        {view?.system && <span className="panel-sub">{view.system}</span>}
      </header>
      {steps}
      {state.status === 'loading' && <p className="muted">Loading…</p>}
      {state.status === 'error' && <Refusal note={failure(state.message)} />}
      {view && controls && (
        <p className="check-line">
          {action === RETRY_ACTION && <button onClick={() => void retry()}>{action}</button>}
          {direct && <button onClick={() => onAction('apply')}>{action}</button>}
          {action !== RETRY_ACTION && action !== DIRECT_ACTION && <span>{action} (coming)</span>}
        </p>
      )}
      {view && view.fields.length > 0 ? (
        <div className="app-split">
          {open.length > 0 && <h3 className="app-group">Questions that need you</h3>}
          <div className="app-main">
            {open.length > 0 && (
              <div ref={cards} className="app-main">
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
              </div>
            )}
            {filled.length > 0 && (
              <section className="app-rows-card" ref={assumptions}>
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
          </div>
          <FactsPanel items={facts.items} refusal={facts.refusal} onDelete={(said) => void facts.remove(said)} />
        </div>
      ) : null}
    </section>
  )
}
