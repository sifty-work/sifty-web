import { useState } from 'react'
import { Band, CheckAnswer, CheckView, RequirementLine, SkillAnswer, SkillEntry } from '../api/client.ts'
import { useDismiss } from '../dismiss.ts'
import { useReference } from '../state/profile.ts'
import { Mark, MarkKind } from './BandTiles.tsx'

const VERDICT_RANK: Record<string, number> = { '✕': 0, '?': 1, '≈': 2, '✓': 3 }
const VERDICT_CLASS: Record<string, string> = { '✕': 'no', '≈': 'near', '?': 'unknown', '✓': 'ok' }
const CHIP_MARKS: Record<string, MarkKind> = { ok: 'ok', near: 'low', no: 'no' }

function demanded(entry: SkillEntry): string {
  return entry.demand === 'Any' ? '' : entry.demand
}

function coveredBy(entry: SkillEntry, name: string): string {
  const other = entry.skills.find((s) => s.name !== name && s.have && s.have !== 'No')
  return entry.skills.find((s) => s.name === name)?.have || !other ? '' : `Covered by ${other.name} in your profile`
}

function skillClass(entry: SkillEntry, have?: string): string {
  if (have === 'No') return 'no'
  if (!have) return entry.verdict === '?' ? 'unknown' : 'covered'
  return VERDICT_CLASS[entry.verdict] ?? 'unknown'
}

function sortedByVerdict(skills: SkillEntry[]): SkillEntry[] {
  return [...skills].sort((a, b) => (VERDICT_RANK[a.verdict] ?? 1) - (VERDICT_RANK[b.verdict] ?? 1))
}

function joinNames(names: string[]): string {
  if (names.length < 2) return names.join('')
  return `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`
}

function entryKey(entry: SkillEntry): string {
  return entry.lines[0] + '|' + entry.skills.map((s) => s.name).join()
}

interface SkillsProps {
  band: Band
  check?: CheckView | null
  onDecision: (answer: SkillAnswer) => Promise<void>
}

function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function shownOnce(entries: SkillEntry[], seen: Set<string>): { entry: SkillEntry; skills: SkillEntry['skills'] }[] {
  return sortedByVerdict(entries)
    .map((entry) => ({ entry, skills: entry.skills.filter((s) => !seen.has(s.name) && !!seen.add(s.name)) }))
    .filter((row) => row.skills.length > 0)
}

export function Skills({ band, check, onDecision }: SkillsProps) {
  const seen = new Set<string>()
  const columns = band.groups.map((g) => ({ label: g.label, skills: g.skills, rows: shownOnce(g.skills, seen) })).filter((g) => g.rows.length > 0)
  const [open, setOpen] = useState<{ label: string; key: string } | null>(null)
  const close = () => setOpen(null)
  useDismiss(open !== null, close, '.skill-picker, .skill-chip')
  if (columns.length === 0) return null

  return (
    <section className="ov-section">
      <h2>Skills</h2>
      {columns.map((group) => (
        <SkillColumn
          key={group.label}
          label={group.label}
          skills={group.skills}
          rows={group.rows}
          check={check}
          open={open?.label === group.label ? open.key : null}
          onOpen={(key) => setOpen(key === null ? null : { label: group.label, key })}
          onPick={async (skill, level) => {
            close()
            await onDecision({ skill, level })
          }}
        />
      ))}
    </section>
  )
}

interface SkillColumnProps {
  label: string
  skills: SkillEntry[]
  rows: { entry: SkillEntry; skills: SkillEntry['skills'] }[]
  check?: CheckView | null
  open: string | null
  onOpen: (key: string | null) => void
  onPick: (skill: string, level: string) => Promise<void>
}

function SkillColumn({ label, skills, rows, check, open, onOpen, onPick }: SkillColumnProps) {
  const current = skills.find((e) => open?.startsWith(entryKey(e) + '#'))
  const currentName = current && open ? open.slice(entryKey(current).length + 1) : ''
  return (
    <div className="ov-srow">
      <span className="ov-slab">{capitalised(label)}</span>
      <ul className="skill-list">
        {rows.map(({ entry, skills: shown }) => (
          <li key={entryKey(entry)} className="skill-group">
            {shown.map((skill) => {
              const key = entryKey(entry) + '#' + skill.name
              const kind = CHIP_MARKS[skillClass(entry, skill.have)]
              return (
                <span key={skill.name} className={`skill${open === key ? ' open' : ''}`}>
                  <button type="button" className="skill-chip" aria-expanded={open === key} title={skill.assumed ? `Assumed from ${skill.from}` : coveredBy(entry, skill.name) || entry.lines[0]} onClick={() => onOpen(open === key ? null : key)}>
                    {kind && <Mark kind={kind} />}
                    {skill.name}
                  </button>
                </span>
              )
            })}
          </li>
        ))}
      </ul>
      {current && (
        <LevelPicker
          key={open}
          entry={current}
          name={currentName}
          checked={check?.answers.find((a) => a.requirement === current.lines[0] && (a.skills?.length ?? 0) > 0)}
          onPick={onPick}
        />
      )}
    </div>
  )
}

interface LevelPickerProps {
  entry: SkillEntry
  name: string
  checked?: CheckAnswer
  onPick: (skill: string, level: string) => Promise<void>
}

function LevelPicker({ entry, name, checked, onPick }: LevelPickerProps) {
  const skill = entry.skills.find((s) => s.name === name)
  const have = skill?.have ?? ''
  const levels = [...(useReference()?.options.skillLevels ?? []), { value: 'No', label: 'No' }]

  return (
    <div className="skill-picker">
      <strong>{name}</strong>
      {entry.lines.map((line) => <q key={line}>{line}</q>)}
      <span className="skill-picker-facts">
        {demanded(entry) && <span>They ask: {demanded(entry)}</span>}
        <span>You: {skill?.assumed ? `${have}, assumed from ${skill.from}` : have || 'not set'}</span>
        {entry.skills.length > 1 && <span>Any one of {joinNames(entry.skills.map((s) => s.name))} is enough</span>}
        {coveredBy(entry, name) && <span>{coveredBy(entry, name)}</span>}
      </span>
      {entry.niceToHave.length > 0 && <span className="skill-picker-facts">Nice to have</span>}
      {entry.niceToHave.map((line) => <q key={line}>{line}</q>)}
      {checked?.excerpt && <q className="skill-picker-check">{checked.excerpt}</q>}
      <span className="skill-picker-levels" role="radiogroup" aria-label={`Your level in ${name}`}>
        {levels.map(({ value, label }) => (
          <button key={value} type="button" role="radio" aria-checked={have === value} autoFocus={have === value} className={have === value ? 'on' : ''} onClick={() => void onPick(name, value)}>
            {label}
          </button>
        ))}
      </span>
    </div>
  )
}

export function CheckLine({ check, onRetry }: { check: CheckView; onRetry: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  if (!check.state && !check.note && !check.retry) return null

  async function retry() {
    setBusy(true)
    try { await onRetry() }
    finally { setBusy(false) }
  }

  return (
    <p className="check-line">
      {check.state && <span>{check.state}</span>}
      {check.note && <span>{check.note}</span>}
      {check.retry && <button disabled={busy} onClick={() => void retry()}>Retry</button>}
    </p>
  )
}

interface OtherProps {
  band: Band
  check?: CheckView | null
  onDecision: (answer: SkillAnswer) => Promise<void>
}

export function OtherRequirements({ band, check, onDecision }: OtherProps) {
  const rows = band.groups.flatMap((g) => g.items)
  if (rows.length === 0) return null
  const answers = new Map((check?.answers ?? []).map((a) => [a.index, a]))
  const answered = rows.filter((item) => item.verdict !== '?').length

  return (
    <section className="ov-section">
      <div className="ov-h-row">
        <h2>Other details</h2>
        <span>{answered} of {rows.length} answered</span>
      </div>
      <ul className="ask-list">
        {rows.map((item) => (
          <AskRow key={item.index} item={item} checked={answers.get(item.index)} onDecision={onDecision} />
        ))}
      </ul>
    </section>
  )
}

interface AskRowProps {
  item: RequirementLine
  checked?: CheckAnswer
  onDecision: (answer: SkillAnswer) => Promise<void>
}

type Answer = 'have' | 'not'

const ANSWERS: Record<Answer, [string, string]> = { have: ['✓', 'I have it'], not: ['✕', 'I don’t'] }

function AskRow({ item, checked, onDecision }: AskRowProps) {
  const [busy, setBusy] = useState<Answer | null>(null)

  const isUnknown = item.verdict === '?'

  async function answer(kind: Answer) {
    if (busy) return
    setBusy(kind)
    try { await onDecision({ requirementIndex: item.index, have: kind === 'have' }) }
    finally { setBusy(null) }
  }

  const shown = isUnknown ? checked : undefined
  const verdict = shown ? shown.verdict : item.verdict
  const mark: MarkKind | undefined = verdict === '✓' ? 'ok' : verdict === '✕' ? 'no' : undefined
  const chosen: Answer | null = verdict === '✓' ? 'have' : verdict === '✕' ? 'not' : null

  return (
    <li className={`ask-row${busy ? ' pending' : ''}`}>
      <Mark kind={mark} />
      <span className="ask-text">
        {item.text}
        {item.alts && item.alts.length > 0 && (
          <span style={{ color: 'var(--ink-3)', fontWeight: 400 }}>
            {' /' + item.alts.map((a) => ` ${a}`).join(' /')}
          </span>
        )}
      </span>
      {shown?.excerpt && (
        <div className="ask-check">
          <q className="check-excerpt">{shown.excerpt}</q>
        </div>
      )}
      <div className="ask-side">
        {item.evidence && <span className="ask-evidence">{item.evidence}</span>}
        {isUnknown && (
          <div className="ask-actions">
            {(['have', 'not'] as const).map((kind) => (
              <button key={kind} className={chosen && chosen !== kind ? `${kind} dim` : kind} disabled={!!busy} onClick={() => void answer(kind)}>
                {busy === kind ? '…' : <><span className="ask-mark">{ANSWERS[kind][0]}</span> {ANSWERS[kind][1]}</>}
              </button>
            ))}
          </div>
        )}
      </div>
    </li>
  )
}
