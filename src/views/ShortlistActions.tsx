import { useRef } from 'react'
import type { VacancyAction } from '../api/client.ts'
import { useDismiss } from '../dismiss.ts'

interface Props {
  actions: VacancyAction[]
  onApply: () => void
  onAction: (key: string, reason?: string) => void
  reasonsOpen: boolean
  onReasonsOpen: (open: boolean) => void
}

export function ShortlistActions({ actions, onApply, onAction, reasonsOpen, onReasonsOpen }: Props) {
  const reasonsBox = useRef<HTMLDivElement>(null)
  useDismiss(reasonsOpen, () => onReasonsOpen(false), reasonsBox)

  const dismiss = actions.find((a) => a.key === 'dismiss')
  const withReasons = !!dismiss?.reasons?.length
  const choose = (r: NonNullable<VacancyAction['reasons']>[number]) => {
    const move = r.to && actions.find((a) => a.key !== 'dismiss' && a.to === r.to)
    if (move) onAction(move.key)
    else onAction('dismiss', r.reason)
  }

  return (
    <div className="ov-btns">
      <button className="ov-btn primary" onClick={onApply}>Apply →</button>
      {dismiss && (
        <div className="dh-menu-wrap" ref={reasonsBox}>
          <button
            className="ov-btn"
            aria-haspopup={withReasons ? 'menu' : undefined}
            aria-expanded={withReasons ? reasonsOpen : undefined}
            onClick={() => (withReasons ? onReasonsOpen(!reasonsOpen) : onAction('dismiss'))}
          >
            {dismiss.label}
          </button>
          {reasonsOpen && dismiss.reasons && (
            <div className="dh-menu" role="menu">
              {dismiss.reasons.map((r) => (
                <button key={r.label} role="menuitem" onClick={() => { onReasonsOpen(false); choose(r) }}>
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
