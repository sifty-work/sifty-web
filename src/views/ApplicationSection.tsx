import { useState } from 'react'
import type { ApplicationField, VacancyView } from '../api/client.ts'
import { DIRECT_ACTION, PASTE_ACTION, useApplication, useFacts, useRewriting } from '../state/application.ts'
import { failure } from '../state/messages.ts'
import { ApplicationSteps, type Move } from './ApplicationSteps.tsx'
import { AnswerCard } from './AnswerCard.tsx'
import { answerText, canEdit, EditButton, FieldEditor, FieldMarks, plural, RemoveButton, useEditing } from './ApplicationEdit.tsx'
import { AddressField } from './AddressField.tsx'
import { FactsPanel } from './FactsPanel.tsx'
import { PasteForm } from './PasteForm.tsx'
import { Refusal } from './Refusal.tsx'
import { StageActions } from './ShortlistActions.tsx'

const SOURCES: Record<string, string> = { my_data: 'Your data', qa: 'Q&A', drafted: 'Drafted', user: 'Yours' }

const NOT_IN_DATA = 'Not in My data'
const LEFT_PREFIXES = ['Left to you: ', 'Does not apply: ']

const isLeft = (f: ApplicationField) => !answerText(f) && !f.source && !f.confirm && (f.note === NOT_IN_DATA || LEFT_PREFIXES.some((p) => f.note.startsWith(p)))

const isCard = (f: ApplicationField) => f.long && canEdit(f) && !isLeft(f)

interface RowProps {
  field: ApplicationField
  onSave: (values: string[], revision: number) => Promise<string | null>
  drafting: boolean
  page: boolean
  onRemove: () => void
}

function sourceLabel(field: ApplicationField): string {
  if (field.source === 'drafted' && field.ready) return 'Confirmed'
  return field.source ? SOURCES[field.source] ?? field.source : ''
}

function FilledRow({ field, onSave, drafting, page, onRemove }: RowProps) {
  const [editing, setEditing] = useEditing(field.revision)
  const text = answerText(field)
  const editable = canEdit(field)
  const label = (
    <td className="app-asm-q">{field.label}<FieldMarks field={field} /></td>
  )

  if (editing) {
    return (
      <tr>
        {label}
        <td colSpan={3}>
          <FieldEditor field={field} onSave={onSave} onClose={() => setEditing(false)} />
        </td>
      </tr>
    )
  }

  return (
    <tr>
      {label}
      <td className="app-asm-a">
        <span
          className={text ? 'app-row-value' : 'app-row-value empty'}
          role={editable ? 'button' : undefined}
          tabIndex={editable ? 0 : undefined}
          onClick={() => { if (editable) setEditing(true) }}
          onKeyDown={(e) => { if (e.key === 'Enter' && editable) setEditing(true) }}
        >
          {text || (drafting && !isLeft(field) ? 'Drafting…' : '—')}
        </span>
        {page && field.options.length > 0 && <small className="opts">{field.options.join(' · ')}</small>}
        {field.note && <small className={isLeft(field) ? 'decide' : undefined}>{field.note}</small>}
      </td>
      <td className={field.source === 'drafted' && field.ready ? 'app-asm-s ok' : 'app-asm-s'}>{sourceLabel(field)}</td>
      <td className="app-asm-e">{editable && <EditButton onClick={() => setEditing(true)} />}{page && <RemoveButton onClick={onRemove} />}</td>
    </tr>
  )
}

interface Props {
  vacancy: VacancyView
  employerOpened: boolean
  onAction: (key: string, reason?: string) => void
  onMove: (key: Move) => void
  onLocate: () => Promise<void>
  onRefresh: () => Promise<void>
  onBack: () => void
  undoable: boolean
  ticked: readonly string[]
  onTick: (code: string) => void
  reasonsOpen: boolean
  onReasonsOpen: (open: boolean) => void
  onDismiss: (reason?: string, ticks?: readonly string[]) => void
  onUndoDismiss: () => void
}

export function ApplicationSection({ vacancy, employerOpened, onAction, onMove, onLocate, onRefresh, onBack, undoable, ticked, onTick, reasonsOpen, onReasonsOpen, onDismiss, onUndoDismiss }: Props) {
  const id = vacancy.id
  const { state, retry, save, pick, mark, revise, paste, remove, keepEmail, linkPage } = useApplication(id)
  const facts = useFacts(id)
  const { rewriting, choose } = useRewriting()
  const view = state.status === 'ok' ? state.view : null
  const action = view?.action ?? ''
  const email = view?.system === 'email'
  const page = view?.system === 'page'
  const open = (email ? view?.fields : view?.fields.filter(isCard)) ?? []
  const filled = (email ? [] : view?.fields.filter((f) => !isCard(f))) ?? []
  const shown = [...open, ...filled]
  const pending = shown.filter((f) => f.confirm)
  const answers = shown.filter((f) => answerText(f)).length
  const [confirming, setConfirming] = useState(false)
  const [tableError, setTableError] = useState<string | null>(null)

  async function confirmAll() {
    setConfirming(true)
    setTableError(null)
    for (const f of pending) {
      const message = await mark(f.key, true, f.revision)
      if (message) {
        setTableError(message)
        break
      }
    }
    setConfirming(false)
  }
  const actions = vacancy.actions ?? []

  async function addPage(address: string) {
    const refusal = await linkPage(address)
    if (refusal === null) await onRefresh()
    return refusal
  }
  const ready = view?.state === 'ready' || view?.state === 'checking' || view?.state === 'unchecked'
  const answering = view?.state === 'answering'
  const problem = view && action === 'Retry preparation' && !answering && (!ready || view.state === 'unchecked') ? { text: view.text, action } : null
  const [retrying, setRetrying] = useState(false)
  const hasApply = actions.some((a) => a.key === 'apply')
  const closed = view?.state === 'closed'
  const direct = action === DIRECT_ACTION && !hasApply && !closed
  const summary = email ? '' : [
    plural(open.length, 'question', 'questions'),
    `${plural(filled.filter((f) => f.source === 'my_data').length, 'answer', 'answers')} filled from your data`,
    view?.system ? `${view.system} form` : null,
  ].filter(Boolean).join(' · ')
  const typing = email || view?.state === 'unsupported' || view?.state === 'unreadable'
  const letter = email && view ? {
    address: view.email,
    subject: view.fields.find((f) => f.key === 'email_subject')?.values.join(' ') ?? '',
    letter: view.fields.find((f) => f.key === 'email_letter')?.values.join('\n') ?? '',
  } : null

  return (
    <div className="overview-grid app-page">
      <div className="app-main">
        <button className="ov-crumb" onClick={onBack}>← {vacancy.title} · {vacancy.company}</button>
        <header className="ov-head">
          <h1>Application</h1>
          {view && view.fields.length > 0 && summary && <div className="ov-meta">{summary}</div>}
          {ready && view.text && !problem && <p className="muted">{view.text}</p>}
        </header>
        {state.status === 'loading' && <p className="muted">Loading…</p>}
        {state.status === 'error' && <Refusal note={failure(state.message)} />}
        {view && direct && <p className="check-line"><button onClick={() => onAction('apply')}>{action}</button></p>}
        {view?.addPage && (
          <AddressField id="app-employer-page" type="url" placeholder="https://" button="Add the employer's page" label="Address of the employer's page for this job" hideLabel busyText="Checking the page…" address="" onSave={addPage} />
        )}
        {view && action === PASTE_ACTION && <PasteForm employerUrl={actions.find((a) => a.key === 'apply')?.url} onPaste={paste} />}
        {view && typing && <AddressField key={view.email} id="app-email-address" type="email" placeholder="careers@example.com" button="Save" label="Apply by e-mail" address={view.email} onSave={keepEmail} />}
        {open.length > 0 && (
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
                drafting={answering}
                onChoose={choose}
                onRemove={page ? () => remove(f.key) : undefined}
              />
            ))}
          </ul>
        )}
        {(filled.length > 0 || pending.length > 0) && (
          <section className="app-asm">
            <div className="app-asm-head">
              <h2>Sifty’s assumptions</h2>
              <span>Answered from your data · {pending.length} to confirm</span>
              <button className="app-small" disabled={confirming || pending.length === 0} onClick={() => void confirmAll()}>Confirm all</button>
            </div>
            {tableError && <Refusal note={failure(tableError)} />}
            {filled.length > 0 && (
              <table className="app-asm-table">
                <tbody>
                  {filled.map((f) => (
                    <FilledRow key={f.key} field={f} drafting={answering} page={page} onSave={(values, revision) => save(f.key, values, revision)} onRemove={() => void remove(f.key).then(setTableError)} />
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}
      </div>
      <aside className="overview-side">
        <ApplicationSteps
          counts={ready || answering || problem ? { answers, assumptions: pending.length } : null}
          problem={problem}
          preparing={answering ? view.text : null}
          retrying={retrying}
          onRetry={() => { setRetrying(true); void Promise.all([retry(), new Promise((r) => setTimeout(r, 700))]).then(() => setRetrying(false)) }}
          words={view && !ready && !answering && !problem ? (email ? 'Subject and letter' : typing ? 'No questions yet. Paste the form from the employer\'s page.' : view.text || 'No questions to answer') : null}
          letter={letter}
          system={view?.system}
          apply={actions.find((a) => a.key === 'apply')}
          applied={actions.find((a) => a.key === 'applied')}
          sent={vacancy.stage === 'applied'}
          held={vacancy.stage === 'applied' && actions.some((a) => a.key === 'apply')}
          dismissed={vacancy.stage === 'dismissed'}
          employerOpened={employerOpened}
          closed={closed}
          dismiss={actions.some((a) => a.key === 'dismiss')}
          onAction={onAction}
          onDismiss={onDismiss}
          onMove={onMove}
          onLocate={onLocate}
        />
        {!(closed && vacancy.stage !== 'applied') && (
          <StageActions
            view={vacancy}
            undoable={undoable}
            ticked={ticked}
            onTick={onTick}
            reasonsOpen={reasonsOpen}
            onReasonsOpen={onReasonsOpen}
            onDismiss={onDismiss}
            onUndoDismiss={onUndoDismiss}
            onAction={onAction}
            onMove={onMove}
          />
        )}
        <FactsPanel items={facts.items} refusal={facts.refusal} onDelete={(said) => void facts.remove(said)} onChange={facts.change} />
      </aside>
    </div>
  )
}
