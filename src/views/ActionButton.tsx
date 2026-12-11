import type { VacancyAction } from '../api/client.ts'

interface ActionStyle { lead?: string; code: string }

export const ACTIONS: Record<string, ActionStyle> = {
  dismiss: { code: 'KeyN' },
  select: { lead: '✓', code: 'KeyY' },
}

const NOT_STAGE_ACTIONS = ['block', 'delete', 'apply']

export function stageActionsOf(actions: VacancyAction[]): VacancyAction[] {
  return actions.filter((a) => !NOT_STAGE_ACTIONS.includes(a.key))
}

interface ActionButtonProps {
  action: VacancyAction
  first?: boolean
  label?: string
  keyless?: boolean
  onAction: (key: string) => void
}

export function ActionButton({ action, first = false, label, keyless = false, onAction }: ActionButtonProps) {
  const { lead, code } = ACTIONS[action.key] ?? {}
  return (
    <button className={first ? 'ov-btn primary' : 'ov-btn'} disabled={action.disabled} title={action.note} onClick={() => onAction(action.key)}>
      {lead ? `${lead} ` : ''}{label ?? action.label}{code && !keyless && <kbd className={first ? undefined : 'light'}>{code.replace('Key', '')}</kbd>}
    </button>
  )
}
