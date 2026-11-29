import { useState } from 'react'
import { trouble } from '../state/documents.ts'
import { announce, retract } from '../state/messages.ts'
import type { ProposalRow, UseProposalsResult } from '../state/proposals.ts'
import { Refusal } from './Refusal.tsx'

const LEAD = 'What Sifty found in your files. Nothing changes until you accept it.'
const LEAD_REVIEW = 'Accepting adds the fact to your profile, with its source.'

function fieldLabel(field: string): string {
  const words = (part: string) => part.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ').toLowerCase()
  const text = field.split('.').map(words).join(' · ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function SuggestionCard({ row, onAccept, onReject }: {
  row: ProposalRow
  onAccept: (id: number) => Promise<void>
  onReject: (id: number) => Promise<void>
}) {
  const { item, leaving } = row
  const [busy, setBusy] = useState(false)

  async function run(call: (id: number) => Promise<void>) {
    setBusy(true); retract(`suggestion-${item.id}`)
    try { await call(item.id) }
    catch (e) { announce(trouble(e, 'Could not save'), `suggestion-${item.id}`) }
    finally { setBusy(false) }
  }

  const act = (label: string, call: (id: number) => Promise<void>, soft: boolean) =>
    <button type="button" className={soft ? 'flat-btn is-soft' : 'flat-btn'} disabled={busy} onClick={() => void run(call)}>{label}</button>
  const differs = !!item.current

  return <li className={leaving ? 'files-sug leaving' : 'files-sug'} aria-hidden={leaving || undefined}>
    <small className="files-sug-kind">{fieldLabel(item.field)}{differs ? <> · <span className="files-sug-differs">differs from your profile</span></> : null}</small>
    {differs ? <dl className="files-sug-compare">
      <dt>Current</dt><dd>{item.current}</dd>
      <dt>Proposed</dt><dd><b>{item.value}</b></dd>
    </dl> : <b className="files-sug-value">{item.value}</b>}
    <div className="files-sug-actions">
      {differs ? <>{act('Keep current', onReject, true)}{act('Use proposed', onAccept, true)}</> : <>{act('Accept', onAccept, true)}{act('Reject', onReject, false)}</>}
    </div>
    {item.quote ? <q>{item.quote}</q> : null}
    <small className="files-sug-source">{item.documentName}</small>
  </li>
}

export function SuggestionsPanel({ proposals }: { proposals: UseProposalsResult }) {
  const { status, note, rows, count } = proposals
  const refresh = (className: string) => <button type="button" className={className} disabled={status === 'loading'} onClick={() => void proposals.reload()}>Refresh</button>
  return <aside className="files-aside" aria-label="Suggestions">
    <p className="files-aside-title">Suggestions</p>
    <p className="files-aside-lead">{LEAD}</p>
    <Refusal note={note}/>
    {status === 'loading' ? <p className="profile-hint">Loading…</p> : null}
    {count ? <>
      <div className="files-sug-head">
        <p><span className="files-spark">✦</span><b>{count} to review</b></p>
        {refresh('flat-btn')}
      </div>
      <p className="files-sug-note">{LEAD_REVIEW}</p>
    </> : status !== 'loading' ? <div className="files-sug-none">
      {status === 'ok' ? <p><span className="files-spark">✦</span>Nothing to review. Analyze a file to get new suggestions.</p> : null}
      {refresh('flat-btn')}
    </div> : null}
    {rows.length ? <ul className="files-sug-list">
      {rows.map((row) => <SuggestionCard key={row.item.id} row={row} onAccept={proposals.accept} onReject={proposals.reject}/>)}
    </ul> : null}
  </aside>
}
