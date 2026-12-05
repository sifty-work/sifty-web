import { useEffect, useState } from 'react'
import type { DismissReasonView, DismissOutcome } from '../api/client.ts'
import { shouldIgnore } from '../keyboard.ts'

interface Props {
  stage: 'inbox' | 'shortlist'
  reasons: DismissReasonView[]
  onDismiss: (reasons: string[], outcome: DismissOutcome) => void
}

export function ReasonChecks({ stage, reasons, onDismiss }: Props) {
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set())
  const [adjusted, setAdjusted] = useState(false)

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

  function adjust() {
    setTicked(new Set(markedCodes))
    setAdjusted(true)
  }

  function dismissOwn() {
    onDismiss(Array.from(ticked), adjusted ? 'adjusted' : 'own')
  }

  function dismissAccepted() {
    onDismiss(markedCodes, 'accepted')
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
        if (hasMarks) { e.preventDefault(); adjust() }
        return
      }
      if (e.code === 'Enter' || (stage === 'shortlist' && e.code === 'KeyN')) {
        e.preventDefault()
        dismissOwn()
        return
      }
      if (e.code === 'Escape') {
        if (ticked.size > 0) e.preventDefault()
        setTicked(new Set())
        setAdjusted(false)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  return (
    <div className="reason-checks">
      <p className="reason-checks-hint">What didn't fit? It helps Sifty tune recommendations for this profile.</p>
      <div role="group" aria-label="What didn't fit?">
        {visibleReasons.map((r, i) => (
          <label key={r.code} className="reason-row" title={r.tip}>
            <input
              type="checkbox"
              checked={ticked.has(r.code)}
              onChange={() => toggle(r.code)}
            />
            {r.marked && <span className="reason-arrow" aria-label="Sifty suggests:">→</span>}
            <span className="reason-label">{r.label}</span>
            {r.marked && r.why && <span className="reason-why">{r.why}</span>}
            <kbd className="light">{i + 1}</kbd>
          </label>
        ))}
      </div>
      {hasMarks && (
        <button className="reason-adjust ov-link" onClick={adjust}>Adjust<kbd className="light">A</kbd></button>
      )}
      <div className="ov-btns">
        <button className="ov-btn primary" onClick={dismissOwn}>
          Not for me{stage === 'shortlist' && <kbd className="light">N</kbd>}
        </button>
        {hasMarks && (
          <button className="ov-btn" onClick={dismissAccepted}>
            Not for me — Sifty's view
          </button>
        )}
      </div>
    </div>
  )
}
