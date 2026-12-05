import { useEffect, useMemo, useState } from 'react'
import { useFlag } from '../state/flags.ts'
import { CompanyRole, DismissOutcome, SkillAnswer, VacancyAction, VacancyView } from '../api/client.ts'
import { SessionDecision } from '../state/decisions.ts'
import { ApplicationSection } from './ApplicationSection.tsx'
import type { Move } from './ApplicationSteps.tsx'
import { CompanyBlock } from './CompanyBlock.tsx'
import { ReasonChecks } from './ReasonChecks.tsx'
import { ShortlistActions } from './ShortlistActions.tsx'
import { FitBand } from './FitBand.tsx'
import { KeyFacts } from './BandTiles.tsx'
import { CheckLine, OtherRequirements, Skills } from './Requirements.tsx'

interface ActionStyle { lead?: string; code: string }

export const ACTIONS: Record<string, ActionStyle> = {
  dismiss: { code: 'KeyN' },
  select: { lead: '✓', code: 'KeyY' },
}

const FIRST_SLOT = 'select'
const COMPANY_BLOCK_ACTIONS = ['block', 'delete']
const PREVIEW_CHARS = 400

function shortPublished(text: string): string {
  const year = String(new Date().getFullYear())
  return text.replace(` ${year}`, '').replace(/(\d+ (?:day|week|month|year)s?)$/, '$1 ago')
}

function previewOf(html: string): string | null {
  const blocks = Array.from(new DOMParser().parseFromString(html, 'text/html').body.children)
  let length = 0
  let shown = 0
  while (shown < blocks.length && length < PREVIEW_CHARS) {
    length += blocks[shown].textContent?.length ?? 0
    shown++
  }
  if (shown >= blocks.length) return null
  return blocks.slice(0, shown).map((block) => block.outerHTML).join('')
}

interface Props {
  view: VacancyView
  sessionDecision?: SessionDecision | null
  onAction: (key: string, reason?: string) => void
  onDismissWithReasons?: (reasons: string[], outcome: DismissOutcome) => void
  onMove: (key: Move) => void
  employerOpened: boolean
  reasonsOpen: boolean
  onReasonsOpen: (open: boolean) => void
  onUndoDecision: () => void
  onSkillDecision: (answer: SkillAnswer) => Promise<void>
  onCheckRetry: () => Promise<void>
  onLocate: () => Promise<void>
  onOpenRole: (id: number, stage: CompanyRole['stage']) => void
}

export function VacancyPage({ view, sessionDecision, onAction, onDismissWithReasons, onMove, employerOpened, reasonsOpen, onReasonsOpen, onUndoDecision, onSkillDecision, onCheckRetry, onLocate, onOpenRole }: Props) {
  const [applyingId, setApplyingId] = useState<number | null>(null)
  const canApply = view.stage === 'shortlist' || view.stage === 'applied'
  const dismissReasonsOn = useFlag('dismiss_reasons_v1')

  useEffect(() => { onReasonsOpen(false) }, [view.id, onReasonsOpen])

  if (canApply && applyingId === view.id) {
    return (
      <ApplicationSection
        key={view.id}
        vacancy={view}
        employerOpened={employerOpened}
        onAction={onAction}
        onMove={onMove}
        onLocate={onLocate}
        onBack={() => setApplyingId(null)}
      />
    )
  }

  const actions = view.actions ?? []
  const dismissMarks = actions.find((a) => a.key === 'dismiss')?.marks
  const dismissReasons = actions.find((a) => a.key === 'dismiss')?.reasons
  const alreadyApplied = dismissReasons?.find((r) => r.to === 'applied')
  const applyMoveKey = alreadyApplied ? actions.find((a) => a.key !== 'dismiss' && a.to === 'applied')?.key : undefined

  return (
    <div className={`overview-grid stage-${view.stage}${view.unlisted ? ' unlisted' : ''}`}>
      <div>
        <div className="ov-head">
          <div className="ov-eyebrow">{view.company}</div>
          <h1>{view.title}</h1>
          <div className="ov-meta">
            {view.expired && <span className="state-expired">Listing expired</span>}
            {view.unlisted && <span className="unlisted-note">No longer on the site</span>}
            {view.original && (
              <a href={view.original} target="_blank" rel="noreferrer">
                Original listing ↗
              </a>
            )}
            {view.applied && <span className="ov-applied">{view.applied}</span>}
          </div>
          {view.status && view.status !== view.applied && <p className="muted ov-status">{view.status}</p>}
        </div>

        <KeyFacts tiles={view.band.tiles} />
        <Skills band={view.band} check={view.check} onDecision={onSkillDecision} />
        {view.check && <CheckLine check={view.check} onRetry={onCheckRetry} />}
        <OtherRequirements band={view.band} check={view.check} onDecision={onSkillDecision} />
        <Warnings warnings={view.warnings} />
        <ListingText key={view.id} listing={view.listing} />
        {view.original && <a className="ov-original" href={view.original} target="_blank" rel="noreferrer">Original listing ↗</a>}
      </div>

      <aside className="overview-side">
        <FitBand band={view.band} published={shortPublished(view.published)} publishedAt={view.publishedAt} />
        {sessionDecision ? (
          <SessionDecisionActions decision={sessionDecision} onUndo={onUndoDecision} />
        ) : dismissReasonsOn && onDismissWithReasons && view.stage === 'shortlist' ? (
          <>
            <div className="ov-btns">
              <button className="ov-btn primary" onClick={() => setApplyingId(view.id)}>Apply →</button>
              {applyMoveKey && (
                <button className="ov-btn" onClick={() => onAction(applyMoveKey)}>Already applied</button>
              )}
            </div>
            <ReasonChecks
              key={view.id}
              stage="shortlist"
              reasons={dismissMarks ?? []}
              onDismiss={onDismissWithReasons}
              onPlainDismiss={() => onAction('dismiss')}
            />
          </>
        ) : view.stage === 'shortlist' ? (
          <ShortlistActions
            actions={actions}
            onApply={() => setApplyingId(view.id)}
            onAction={onAction}
            reasonsOpen={reasonsOpen}
            onReasonsOpen={onReasonsOpen}
          />
        ) : dismissReasonsOn && onDismissWithReasons && dismissMarks ? (
          <>
            <StageButtons actions={actions.filter((a) => a.key !== 'dismiss')} onAction={onAction} onApply={actions.some((a) => a.key === 'apply') ? () => setApplyingId(view.id) : undefined} />
            <ReasonChecks
              key={view.id}
              stage="inbox"
              reasons={dismissMarks}
              onDismiss={onDismissWithReasons}
              onPlainDismiss={() => onAction('dismiss')}
            />
          </>
        ) : (
          <StageButtons actions={actions} onAction={onAction} onApply={actions.some((a) => a.key === 'apply') ? () => setApplyingId(view.id) : undefined} />
        )}
        <CompanyBlock
          company={view.company}
          block={actions.find((a) => a.key === 'block')}
          alsoOpen={view.also_open}
          history={view.history}
          onBlock={() => onAction('block')}
          onOpenRole={onOpenRole}
        />
      </aside>
    </div>
  )
}

const WARNING: Record<VacancyView['warnings'][number]['kind'], string> = { scam: 'Possible scam', fee: 'Asks for a fee', complaint: 'Complaints mentioned' }

function Warnings({ warnings }: { warnings: VacancyView['warnings'] }) {
  const on = useFlag('vacancy_warnings')
  const shown = !on ? [] : warnings.filter((w) => Object.hasOwn(WARNING, w.kind))
  if (shown.length === 0) return null
  return (
    <section className="ov-section ov-warnings" aria-label="Warnings">
      {shown.map((w) => (
        <div key={w.kind + w.quote} className="ov-warning">
          <b>{WARNING[w.kind]}</b>
          <q>{w.quote}</q>
        </div>
      ))}
    </section>
  )
}

interface ListingTextProps {
  listing: VacancyView['listing']
}

function ListingText({ listing }: ListingTextProps) {
  const [full, setFull] = useState(false)
  const preview = useMemo(() => (listing.html ? previewOf(listing.html) : null), [listing.html])

  return (
    <section className="ov-section ov-listing">
      <div className="ov-h-row">
        <h2>Listing text</h2>
        {listing.state && <span>{listing.state}</span>}
      </div>
      {listing.html ? (
        <>
          <div
            className="listing-text"
            dangerouslySetInnerHTML={{ __html: full || preview === null ? listing.html : preview }}
          />
          {preview !== null && !full && <button className="ov-link" onClick={() => setFull(true)}>Show full text ↓</button>}
        </>
      ) : (
        <p className="listing-missing">{listing.empty}</p>
      )}
    </section>
  )
}

interface StageButtonsProps {
  actions: VacancyAction[]
  onAction: (key: string) => void
  onApply?: () => void
}

function StageButtons({ actions, onAction, onApply }: StageButtonsProps) {
  const shown = actions
    .filter((a) => !COMPANY_BLOCK_ACTIONS.includes(a.key) && a.key !== 'apply')
    .sort((a, b) => Number(b.key === FIRST_SLOT) - Number(a.key === FIRST_SLOT))
    .slice(0, 2)

  return (
    <div className="ov-btns ov-stage">
      {onApply && <button className="ov-btn primary" onClick={onApply}>Apply →</button>}
      {shown.map((a, i) => <ActionButton key={a.key} action={a} first={i === 0 && !onApply} onAction={onAction} />)}
    </div>
  )
}

interface ActionButtonProps {
  action: VacancyAction
  first: boolean
  onAction: (key: string) => void
}

function ActionButton({ action, first, onAction }: ActionButtonProps) {
  const { lead, code } = ACTIONS[action.key] ?? {}
  return (
    <button className={first ? 'ov-btn primary' : 'ov-btn'} disabled={action.disabled} title={action.note} onClick={() => onAction(action.key)}>
      {lead ? `${lead} ` : ''}{action.label}{code && <kbd className={first ? undefined : 'light'}>{code.replace('Key', '')}</kbd>}
    </button>
  )
}

interface SessionDecisionActionsProps {
  decision: SessionDecision
  onUndo: () => void
}

function SessionDecisionActions({ decision, onUndo }: SessionDecisionActionsProps) {
  const text =
    decision.to === 'shortlist'
      ? 'Moved to Shortlist'
      : decision.to === 'applied'
        ? 'Confirmed application'
        : 'Dismissed — hidden after this session'

  return (
    <div className="ov-btns">
      <span className={decision.to === 'dismissed' ? 'danger' : 'muted'}>{text}</span>
      <button className="ov-btn" onClick={onUndo}>Undo</button>
    </div>
  )
}
