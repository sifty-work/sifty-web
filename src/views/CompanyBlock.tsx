import type { CompanyDecision, CompanyRole, VacancyAction } from '../api/client.ts'
import { Mark } from './BandTiles.tsx'

const STAGE_NAMES: Record<CompanyRole['stage'], string> = {
  inbox: 'Inbox',
  shortlist: 'Shortlist',
  applied: 'Applied',
  dismissed: 'Dismissed',
}

const MONTH_NAME = new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' })

interface Props {
  company: string
  block?: VacancyAction
  alsoOpen: CompanyRole[]
  history: CompanyDecision[]
  onBlock: () => void
  onOpenRole: (id: number, stage: CompanyRole['stage']) => void
}

export function CompanyBlock({ company, block, alsoOpen, history, onBlock, onOpenRole }: Props) {
  if (!company && !block) return null

  return (
    <div className="ov-co">
      {company && <b className="ov-co-name">{company}</b>}
      {alsoOpen.length > 0 && (
        <>
          <div className="ov-cap">Also open here</div>
          {alsoOpen.map((role) => (
            <button key={role.id} className="ov-role" onClick={() => onOpenRole(role.id, role.stage)}>
              <i>{role.fit ?? '–'}</i>
              <span>
                <b>{role.title}</b>
                <small>{[STAGE_NAMES[role.stage], role.location].filter(Boolean).join(' · ')}</small>
              </span>
            </button>
          ))}
        </>
      )}
      {block && <button className="ov-block" onClick={onBlock}>{block.label}</button>}
      {history.length > 0 && (
        <>
          <div className="ov-cap ov-cap-gap">Your history</div>
          {history.map((item) => {
            const month = MONTH_NAME.format(new Date(item.date))
            return (
              <div key={item.id} className="ov-hist">
                <Mark kind={item.decision === 'applied' ? 'ok' : 'no'} />
                <span><b>{item.title}</b> {item.status ? `${item.status} · ${month}` : `${item.decision} in ${month}`}</span>
              </div>
            )
          })}
        </>
      )}
    </div>
  )
}
