import { useEffect, useState } from 'react'
import type { DismissReasonView, DismissOutcome } from '../api/client.ts'
import { shouldIgnore } from '../keyboard.ts'

interface Props {
  stage: 'inbox' | 'shortlist'
  reasons: DismissReasonView[]
  onDismiss: (reasons: string[], outcome: DismissOutcome) => void
  onPlainDismiss: () => void
}

function stripTitleWhy(why: string): string {
  const m = why.match(/^"[^"]*"\s+is\s+(.+)$/i)
  if (!m) return why
  const rest = m[1]
  return rest.charAt(0).toUpperCase() + rest.slice(1)
}

export function ReasonChecks({ stage, reasons, onDismiss, onPlainDismiss }: Props) {
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set())
  const [siftyApplied, setSiftyApplied] = useState(false)
  const [siftySet, setSiftySet] = useState<ReadonlySet<string>>(new Set())

  const visibleReasons = stage === 'inbox' ? reasons.filter((r) => r.code !== 'closed') : reasons
  const markedCodes = visibleReasons.filter((r) => r.marked).map((r) => r.code)
  const hasMarks = markedCodes.length > 0

  function toggle(code: string) {
    setTicked((prev) => {
      const next = new Set(prev)
      if (next.has(code)) next.delete(code)
      else next.add(code)
      return next
    })
  }

  function tickSifty() {
    const marks = new Set(markedCodes)
    setTicked(marks)
    setSiftyApplied(true)
    setSiftySet(marks)
  }

  function computeOutcome(): DismissOutcome {
    if (!siftyApplied) return 'own'
    if (ticked.size === siftySet.size && [...ticked].every((c) => siftySet.has(c))) return 'accepted'
    return 'adjusted'
  }

  function dismiss() {
    if (ticked.size === 0) {
      onPlainDismiss()
    } else {
      onDismiss(Array.from(ticked), computeOutcome())
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null
      if (shouldIgnore(e)) return
      if (target && (target.tagName === 'BUTTON' || target.tagName === 'A')) return
      if (document.querySelector('dialog[open], [role="dialog"]')) return
      const idx = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7'].indexOf(e.code)
      if (idx >= 0 && idx < visibleReasons.length) {
        e.preventDefault()
        toggle(visibleReasons[idx].code)
        return
      }
      if (e.code === 'KeyA') {
        if (hasMarks) { e.preventDefault(); tickSifty() }
        return
      }
      if (e.code === 'KeyN') {
        e.preventDefault()
        dismiss()
        return
      }
      if (e.code === 'Escape') {
        if (ticked.size > 0) e.preventDefault()
        setTicked(new Set())
        setSiftyApplied(false)
        setSiftySet(new Set())
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  return (
    <div className="reason-checks">
      <div className="ov-btns">
        <button className="ov-btn outline" onClick={dismiss}>
          Not for me<kbd>N</kbd>
        </button>
      </div>
      <p className="reason-checks-hint">What didn't fit? It helps Sifty tune recommendations for this profile.</p>
      <div role="group" aria-label="What didn't fit?">
        {visibleReasons.map((r, i) => (
          <label key={r.code} className="reason-row" title={r.tip}>
            <input
              type="checkbox"
              checked={ticked.has(r.code)}
              onChange={() => toggle(r.code)}
            />
            <span className="reason-text">
              <span className="reason-label">{r.label}</span>
              {r.marked && r.why && <span className="reason-why">{stripTitleWhy(r.why)}</span>}
            </span>
            <kbd className="light">{i + 1}</kbd>
          </label>
        ))}
      </div>
      {hasMarks && (
        <button className="reason-adjust ov-link" onClick={tickSifty}>
          Tick Sifty's reasons<kbd className="light">A</kbd>
        </button>
      )}
    </div>
  )
}
