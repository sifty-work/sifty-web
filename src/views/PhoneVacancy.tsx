import { type ReactNode, useEffect } from 'react'
import { createPortal } from 'react-dom'

const ARROW = { up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6' }

export function PhoneVacancy({ at, total, canNext, done, next, hint, onStep, onPosition }: {
  at: number
  total: number
  canNext: boolean
  done: boolean
  next: string | null
  hint?: ReactNode
  onStep: (dir: 1 | -1) => void
  onPosition?: (text: string | null) => void
}) {
  const text = at < 0 ? null : `${at + 1} of ${total}`

  useEffect(() => {
    onPosition?.(text)
    return () => onPosition?.(null)
  }, [text, onPosition])

  if (done) return <div className="empty"><h1>That’s all for now</h1>{next && <p>{next}</p>}</div>
  if (total === 0) return null
  const arrow = (dir: 1 | -1, label: string, enabled: boolean) => (
    <button type="button" aria-label={label} disabled={!enabled} onClick={() => onStep(dir)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={dir < 0 ? ARROW.up : ARROW.down} /></svg>
    </button>
  )
  return createPortal(
    <>
      {hint}
      <div className="phone-arrows">
        {arrow(-1, 'Previous', at > 0)}
        {arrow(1, 'Next', canNext)}
      </div>
    </>,
    document.querySelector('.sift-app') ?? document.body,
  )
}
