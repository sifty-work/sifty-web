import { useId } from 'react'
import type { DismissCode, DismissOutcome, VacancyMark } from '../api/client.ts'

export interface MarkedDecision {
  reasons: DismissCode[]
  outcome: DismissOutcome
}

export function predicted(marks: readonly VacancyMark[]): string[] {
  return marks.filter((m) => m.marked).map((m) => m.code)
}

export function decisionOf(marks: readonly VacancyMark[], ticked: readonly string[]): MarkedDecision {
  const guess = predicted(marks)
  const same = guess.length === ticked.length && guess.every((code) => ticked.includes(code))
  return {
    reasons: marks.filter((m) => ticked.includes(m.code)).map((m) => m.code as DismissCode),
    outcome: guess.length === 0 ? 'own' : same ? 'accepted' : 'adjusted',
  }
}

interface Props {
  marks: VacancyMark[]
  ticked: readonly string[]
  hint?: string
  onTick: (code: string) => void
  onSubmit: () => void
}

export function ReasonChecks({ marks, ticked, hint, onTick, onSubmit }: Props) {
  const id = useId()
  return (
    <div className="rc-panel">
      <fieldset className="rc-group" aria-labelledby={`${id}-ask`} aria-describedby={`${id}-help`}>
        <p className="rc-ask">
          <b id={`${id}-ask`}>What didn't fit?</b> <span id={`${id}-help`}>It helps Sifty tune recommendations for this profile.</span>
        </p>
        <ul className="rc-list">
          {marks.map((mark, i) => {
            const on = ticked.includes(mark.code)
            return (
              <li key={mark.code}>
                <label className={on ? 'rc-row on' : 'rc-row'}>
                  <input type="checkbox" checked={on} onChange={() => onTick(mark.code)} />
                  <span className="rc-box" aria-hidden="true">
                    <svg viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                  </span>
                  <span className="rc-text">
                    <span className="rc-label" title={mark.tip}>{mark.label}</span>
                    {mark.count && <> <span className="rc-count"><span aria-hidden="true">(</span>{mark.count}<span aria-hidden="true">)</span></span></>}
                    {mark.why && <>{' '}{mark.marked && <><span className="rc-sr">Sifty suggests:</span>{' '}</>}<span className="rc-why">{mark.why}</span></>}
                  </span>
                  {hint !== undefined && <kbd aria-hidden="true">{i + 1}</kbd>}
                </label>
              </li>
            )
          })}
        </ul>
      </fieldset>
      <button type="button" className="ov-btn rc-submit" onClick={onSubmit}>Not for me{hint !== undefined && <kbd className="light">{hint}</kbd>}</button>
    </div>
  )
}
