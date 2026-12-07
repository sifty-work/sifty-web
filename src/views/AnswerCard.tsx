import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { ApplicationField, ReviseRequest, ReviseResponse, SaidItem } from '../api/client.ts'
import type { Rewriting } from '../state/application.ts'
import { answerText, canEdit, copy, EditButton, FieldEditor, FieldMarks, plural, RemoveButton, useEditing } from './ApplicationEdit.tsx'
import { ModelPicker } from './ModelPicker.tsx'
import { Refusal } from './Refusal.tsx'
import { failure } from '../state/messages.ts'

const CHIPS = ['Less generic', 'Shorter', 'More concrete', 'Sound more like me']
const PLACEHOLDER = 'What is wrong, or a fact about you Sifty should know…'

const words = (text: string) => text.split(/\s+/).filter(Boolean).length

function marked(text: string, generic: string[]): ReactNode[] {
  if (generic.length === 0) return [text]
  const phrase = (g: string) => g.split(/[\s-]+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s-]+')
  const pattern = generic.map(phrase).filter(Boolean).join('|')
  if (!pattern) return [text]
  return text.split(new RegExp(`(?<![\\p{L}\\p{N}])(${pattern})(?![\\p{L}\\p{N}])`, 'giu')).map((part, i) =>
    i % 2 ? <mark key={i} className="app-slop" title="Generic phrase. Say what you actually did.">{part}</mark> : part)
}

function changed(from: string, to: string): ReactNode[] {
  const a = from.split(/\s+/)
  const parts = to.split(/(\s+)/)
  const b = parts.filter((_, i) => i % 2 === 0)
  const best = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      best[i][j] = a[i] === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1])
    }
  }
  const added: boolean[] = []
  for (let i = 0, j = 0; j < b.length;) {
    if (i < a.length && a[i] === b[j]) { added.push(false); i++; j++ }
    else if (i < a.length && best[i + 1][j] >= best[i][j + 1]) i++
    else { added.push(true); j++ }
  }
  const out: ReactNode[] = []
  let run = ''
  const flush = (key: number) => {
    if (run) out.push(<ins key={key} className="app-ins">{run}</ins>)
    run = ''
  }
  b.forEach((word, k) => {
    const gap = parts[2 * k + 1] ?? ''
    if (!added[k]) out.push(word + gap)
    else if (added[k + 1]) run += word + gap
    else { run += word; flush(k); out.push(gap) }
  })
  return out
}

interface Props {
  field: ApplicationField
  onSave: (values: string[], revision: number) => Promise<string | null>
  onPick: (version: number, revision: number) => Promise<string | null>
  onRevise: (req: ReviseRequest) => Promise<ReviseResponse | string>
  onFacts: (items: SaidItem[]) => void
  rewriting: Rewriting | null
  drafting: boolean
  onChoose: (name: string) => Promise<string | null>
  onRemove?: () => Promise<string | null>
}

export function AnswerCard({ field, onSave, onPick, onRevise, onFacts, rewriting, drafting, onChoose, onRemove }: Props) {
  const [editing, setEditing] = useEditing(field.revision)
  const [basis, setBasis] = useState(false)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState('')
  const thinking = sending !== ''
  const [last, setLast] = useState<{ reply: ReviseResponse; said: string; fresh: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [previous, setPrevious] = useState<{ revision: number; text: string } | null>(null)
  const [refused, setRefused] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const text = answerText(field)
  const count = field.versions.length
  const at = field.version < 0 ? count : field.version
  const reply = last && last.reply.field.revision === field.revision ? last.reply : null
  const asked = reply?.question ?? ''
  const askedAbout = asked && last ? last.said : ''
  const facts = field.sources.length
  const showChanges = previous !== null && previous.revision === field.revision
  const body = useMemo(
    () => !text ? null : previous && showChanges ? changed(previous.text, text) : marked(text, field.generic),
    [text, previous, showChanges, field.generic],
  )
  const tray = !editing

  async function act(call: Promise<string | null>) {
    setBusy(true)
    setRefused(await call)
    setBusy(false)
  }

  async function send(request: string, fromBox: boolean) {
    const body = request.trim()
    if (!body || thinking) return
    setSending(body)
    setError(null)
    const result = await onRevise({ message: body, asked, askedAbout, values: field.values, revision: field.revision })
    setSending('')
    if (typeof result === 'string') {
      setError(result)
      return
    }
    if (fromBox) setMessage('')
    setLast({ reply: result, said: body, fresh: result.field.revision !== field.revision })
    onFacts(result.facts)
    if (answerText(result.field) !== text) setPrevious({ revision: result.field.revision, text })
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
    e.preventDefault()
    void send(message, true)
  }

  function startEditing() {
    if (!canEdit(field) || window.getSelection()?.toString()) return
    setRefused(null)
    setEditing(true)
  }

  const asking = asked !== '' && !thinking
  const saved = reply && !asked ? reply.facts.length : 0
  let line: ReactNode = facts > 0 ? `Drafted from ${plural(facts, 'fact', 'facts')} about you and what the vacancy asks. Tell me what is off, or add something about you.` : 'Tell me what is off, or add something about you.'
  if (thinking) line = 'Thinking…'
  else if (asked) line = asked
  else if (error) line = error
  else if (reply) line = reply.note || (last?.fresh ? 'Rewrote the answer.' : '')
  const shownSaid = thinking ? sending : error ? '' : reply ? last?.said : ''

  return (
    <li className={thinking ? 'app-card thinking' : 'app-card'}>
      <div className="app-q-head">
        <h3 className="app-q-label">{field.label}<FieldMarks field={field} /></h3>
        {canEdit(field) && !editing && (
          <EditButton onClick={() => { setRefused(null); setEditing(true) }} />
        )}
        {onRemove && <RemoveButton onClick={() => void act(onRemove())} />}
      </div>
      {editing ? (
        <FieldEditor field={field} onSave={onSave} onClose={() => setEditing(false)} />
      ) : (
        <>
          <p
            className={text ? 'app-q-text' : 'app-q-text empty'}
            role={canEdit(field) ? 'button' : undefined}
            tabIndex={canEdit(field) ? 0 : undefined}
            title={canEdit(field) ? 'Click to edit' : undefined}
            onClick={startEditing}
            onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) startEditing() }}
          >
            {body ?? (drafting ? 'Drafting…' : field.note || 'No answer yet')}
          </p>
          {field.note && text && <p className="app-note">{field.note}</p>}
        </>
      )}
      <div className="app-q-meta">
        {count > 1 && (
          <span className="app-versions">
            <button aria-label="Previous version" disabled={busy || at <= 0} onClick={() => void act(onPick(at - 1, field.revision))}>‹</button>
            Version {field.version < 0 ? '–' : at + 1} of {count}
            <button aria-label="Next version" disabled={busy || field.version < 0 || at >= count - 1} onClick={() => void act(onPick(at + 1, field.revision))}>›</button>
          </span>
        )}
        {(facts > 0 || field.asks.length > 0) && (
          <button className="app-why" aria-expanded={basis} onClick={() => setBasis(!basis)}>Based on {plural(facts, 'fact', 'facts')}</button>
        )}
        {text && !field.options.length && (
          <span className={field.limit && words(text) > field.limit ? 'app-limit over' : undefined}>
            {field.limit ? `${words(text)} / ${field.limit} words` : plural(text.length, 'character', 'characters')}
          </span>
        )}
        {text && <button className="app-small app-copy" onClick={() => void copy(field)}>Copy</button>}
      </div>
      {refused && <Refusal note={failure(refused)} />}
      {basis && (
        <div className="app-context">
          {field.asks.length > 0 && (
            <div>
              <span className="app-ctx-title">What they care about</span>
              <ul className="app-ctx-asks">{field.asks.map((a) => <li key={a}>{a}</li>)}</ul>
            </div>
          )}
          {facts > 0 && (
            <div>
              <span className="app-ctx-title">What Sifty used about you</span>
              <ul className="app-ctx-facts">{field.sources.map((s) => <li key={s}>{s}</li>)}</ul>
            </div>
          )}
        </div>
      )}
      {tray && (
        <div className="app-tray">
          <div className="app-dialog">
            {shownSaid && <p className="app-said">{shownSaid}</p>}
            <div className="app-say" aria-live="polite">
              <i aria-hidden="true">✦ AI</i>
              <Fade id={`${asking}|${error ? 'failed' : ''}|${line}|${saved}`}>
                <div className={asking ? 'app-ask' : undefined}>
                  {asking && <span className="app-kicker">Sifty asks</span>}
                  <span className={error && !asking ? 'app-say-text failed' : 'app-say-text'}>{line}</span>
                  {error && asking && <small className="failed">{error}</small>}
                  {saved > 0 && !thinking && !error && <small>{plural(saved, 'new fact', 'new facts')} to review under New facts about you</small>}
                </div>
              </Fade>
            </div>
          </div>
          <div className="app-chips">
            {CHIPS.map((c) => <button key={c} className="app-small" disabled={thinking} onClick={() => void send(c, false)}>{c}</button>)}
          </div>
          <textarea
            className="app-input"
            value={message}
            rows={2}
            disabled={thinking}
            placeholder={asked ? 'Answer Sifty…' : PLACEHOLDER}
            aria-label={`Comment on the answer to: ${field.label}`}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={onKeyDown}
          />
          <div className="app-tray-actions">
            <button className="app-small" disabled={thinking || !message.trim()} onClick={() => void send(message, true)}>
              {thinking ? 'Working…' : asked ? 'Reply' : 'Rewrite'}
            </button>
            <span className="app-hint">Enter to send</span>
            {rewriting && rewriting.choices.length > 0 && (
              <ModelPicker rewriting={rewriting} onChoose={async (name) => setError(await onChoose(name))} />
            )}
          </div>
        </div>
      )}
    </li>
  )
}

function Fade({ id, children }: { id: string; children: ReactNode }) {
  const [gone, setGone] = useState<{ id: string; node: ReactNode } | null>(null)
  const was = useRef({ id, node: children })
  useLayoutEffect(() => {
    const before = was.current
    if (before.id === id) return
    setGone(before)
    const t = setTimeout(() => setGone(null), 900)
    return () => clearTimeout(t)
  }, [id])
  useEffect(() => { was.current = { id, node: children } })
  return (
    <div className="app-fade">
      {gone && <div key={`out ${gone.id}`} className="app-fade-out" aria-hidden="true">{gone.node}</div>}
      <div key={`in ${id}`} className={gone ? 'app-fade-in' : undefined}>{children}</div>
    </div>
  )
}
