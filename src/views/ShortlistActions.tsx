import { useRef, useState } from 'react'
import type { VacancyAction } from '../api/client.ts'
import { useDismiss } from '../dismiss.ts'

export const STEP_KEYS = ['apply', 'applied']
const MENU_KEYS = ['dismiss', 'block', 'delete']

interface Props {
  actions: VacancyAction[]
  preparing: boolean
  onPrepare: () => void
  onAction: (key: string, reason?: string) => void
  reasonsOpen: boolean
  onReasonsOpen: (open: boolean) => void
}

export function ShortlistActions({ actions, preparing, onPrepare, onAction, reasonsOpen, onReasonsOpen }: Props) {
  const [moreOpen, setMoreOpen] = useState(false)
  const reasonsBox = useRef<HTMLDivElement>(null)
  const moreBox = useRef<HTMLDivElement>(null)
  useDismiss(reasonsOpen, () => onReasonsOpen(false), reasonsBox)
  useDismiss(moreOpen, () => setMoreOpen(false), moreBox)

  const find = (key: string) => actions.find((a) => a.key === key)
  const dismiss = find('dismiss')
  const more = ['block', 'delete'].flatMap((key) => find(key) ?? [])
  const others = actions.filter((a) => !STEP_KEYS.includes(a.key) && !MENU_KEYS.includes(a.key))

  return (
    <div className="dh-actions">
      {others.map((a) => <button key={a.key} onClick={() => onAction(a.key)}>{a.label}</button>)}
      {dismiss && (
        <div className="dh-menu-wrap" ref={reasonsBox}>
          <button
            className="no-button"
            aria-haspopup={dismiss.reasons?.length ? 'menu' : undefined}
            aria-expanded={dismiss.reasons?.length ? reasonsOpen : undefined}
            onClick={() => (dismiss.reasons?.length ? onReasonsOpen(!reasonsOpen) : onAction('dismiss'))}
          >
            {dismiss.label}<kbd>N</kbd>
          </button>
          {reasonsOpen && dismiss.reasons && (
            <div className="dh-menu" role="menu">
              {dismiss.reasons.map((r) => (
                <button key={r.reason} role="menuitem" onClick={() => { onReasonsOpen(false); onAction('dismiss', r.reason) }}>
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {preparing && <button className="primary" onClick={onPrepare}>Prepare application →</button>}
      {more.length > 0 && (
        <div className="dh-menu-wrap" ref={moreBox}>
          <button className="dh-more-button" aria-label="More actions" aria-haspopup="menu" aria-expanded={moreOpen} onClick={() => setMoreOpen(!moreOpen)}>⋯</button>
          {moreOpen && (
            <div className="dh-menu" role="menu">
              {more.map((a) => (
                <button key={a.key} role="menuitem" className={a.key === 'delete' ? 'danger' : undefined} onClick={() => { setMoreOpen(false); onAction(a.key) }}>
                  {a.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
