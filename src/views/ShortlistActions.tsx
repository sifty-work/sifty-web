import { useRef } from 'react'
import type { VacancyAction, VacancyView } from '../api/client.ts'
import { useDismiss } from '../dismiss.ts'
import { usePhone } from '../state/phone.ts'
import type { Move } from './ApplicationSteps.tsx'
import { ActionButton, stageActionsOf } from './ActionButton.tsx'
import { ReasonChecks } from './ReasonChecks.tsx'

type Reason = NonNullable<VacancyAction['reasons']>[number]

interface NotForMeProps {
  actions: VacancyAction[]
  reasonsOpen: boolean
  onReasonsOpen: (open: boolean) => void
  onDismiss: (reason?: string) => void
  onAction: (key: string) => void
  withoutMoves?: boolean
}

export function NotForMe({ actions, reasonsOpen, onReasonsOpen, onDismiss, onAction, withoutMoves }: NotForMeProps) {
  const reasonsBox = useRef<HTMLDivElement>(null)
  useDismiss(reasonsOpen, () => onReasonsOpen(false), reasonsBox)

  const dismiss = actions.find((a) => a.key === 'dismiss')
  if (!dismiss) return null
  const moveOf = (r: Reason) => (r.to ? actions.find((a) => a.key !== 'dismiss' && a.to === r.to) : undefined)
  const reasons = withoutMoves ? dismiss.reasons?.filter((r) => !moveOf(r)) : dismiss.reasons
  const withReasons = !!reasons?.length
  const choose = (r: Reason) => {
    const move = moveOf(r)
    if (move) onAction(move.key)
    else onDismiss(r.reason)
  }

  return (
    <div className="dh-menu-wrap" ref={reasonsBox}>
      <button
        className="ov-btn"
        aria-haspopup={withReasons ? 'menu' : undefined}
        aria-expanded={withReasons ? reasonsOpen : undefined}
        onClick={() => (withReasons ? onReasonsOpen(!reasonsOpen) : onDismiss())}
      >
        {dismiss.label}
      </button>
      {reasonsOpen && reasons && (
        <div className="dh-menu" role="menu">
          {reasons.map((r) => (
            <button key={r.label} role="menuitem" onClick={() => { onReasonsOpen(false); choose(r) }}>
              {r.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

interface Props {
  actions: VacancyAction[]
  onApply: () => void
  onAction: (key: string, reason?: string) => void
  reasonsOpen: boolean
  onReasonsOpen: (open: boolean) => void
}

export function ShortlistActions({ actions, onApply, onAction, reasonsOpen, onReasonsOpen }: Props) {
  return (
    <div className="ov-btns">
      <button className="ov-btn primary" onClick={onApply}>Apply →</button>
      <NotForMe
        actions={actions}
        reasonsOpen={reasonsOpen}
        onReasonsOpen={onReasonsOpen}
        onDismiss={(reason) => onAction('dismiss', reason)}
        onAction={onAction}
      />
    </div>
  )
}

interface StageActionsProps {
  view: VacancyView
  undoable: boolean
  ticked: readonly string[]
  onTick: (code: string) => void
  reasonsOpen: boolean
  onReasonsOpen: (open: boolean) => void
  onDismiss: (reason?: string, ticks?: readonly string[]) => void
  onUndoDismiss: () => void
  onAction: (key: string, reason?: string) => void
  onMove: (key: Move) => void
}

export function StageActions({ view, undoable, ticked, onTick, reasonsOpen, onReasonsOpen, onDismiss, onUndoDismiss, onAction, onMove }: StageActionsProps) {
  const phone = usePhone()
  const actions = view.actions ?? []
  const dismiss = actions.find((a) => a.key === 'dismiss')
  const applied = actions.find((a) => a.key === 'applied')

  if (view.stage === 'shortlist') {
    const appliedButton = applied && <ActionButton action={applied} keyless onAction={() => onMove('applied')} />
    if (dismiss?.marks && !phone) {
      return (
        <div className="app-stage">
          {appliedButton}
          <ReasonChecks marks={dismiss.marks} ticked={ticked} onTick={onTick} onSubmit={() => onDismiss(undefined, ticked)} />
        </div>
      )
    }
    return (
      <div className="app-stage">
        <div className="app-stage-pair">
          {appliedButton}
          {dismiss && (phone ? (
            <ActionButton action={dismiss} keyless onAction={() => onDismiss(dismiss.marks ? undefined : '')} />
          ) : (
            <NotForMe actions={actions} reasonsOpen={reasonsOpen} onReasonsOpen={onReasonsOpen} onDismiss={onDismiss} onAction={onAction} withoutMoves />
          ))}
        </div>
      </div>
    )
  }

  if (view.stage === 'applied') {
    const undo = actions.find((a) => a.key === 'undo')
    if (!undo) return null
    return (
      <div className="app-stage">
        <ActionButton action={undo} label="Not applied yet" keyless onAction={() => onMove('undo')} />
      </div>
    )
  }

  if (view.stage === 'dismissed') {
    if (undoable) {
      return <p className="app-stage-line">{view.status} · <button className="app-link" onClick={onUndoDismiss}>Undo</button></p>
    }
    const own = stageActionsOf(actions)
    if (own.length === 0) return null
    return (
      <div className="app-stage">
        {own.map((a) => <ActionButton key={a.key} action={a} keyless onAction={onAction} />)}
      </div>
    )
  }

  return null
}
