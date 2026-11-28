import { useEffect, useState } from 'react'
import { SkillAnswer, VacancyAction, VacancyView } from '../api/client.ts'
import { SessionDecision } from '../state/decisions.ts'
import { ApplicationSection } from './ApplicationSection.tsx'
import { ShortlistActions } from './ShortlistActions.tsx'
import { FitBand } from './FitBand.tsx'
import { CheckLine, OtherRequirements } from './Requirements.tsx'

interface ActionStyle { lead?: string; code?: string; cls?: string }

export const ACTIONS: Record<string, ActionStyle> = {
  block: {},
  dismiss: { lead: '✕', code: 'KeyN', cls: 'no-button' },
  select: { lead: '✓', code: 'KeyY', cls: 'primary' },
  inbox: {},
  undo: {},
  restore: {},
}

interface Props {
  view: VacancyView
  sessionDecision?: SessionDecision | null
  onAction: (key: string, reason?: string) => void
  employerOpened: boolean
  reasonsOpen: boolean
  onReasonsOpen: (open: boolean) => void
  onUndoDecision: () => void
  onSkillDecision: (answer: SkillAnswer) => Promise<void>
  onCheckRetry: () => Promise<void>
  onLocate: () => Promise<void>
}

export function VacancyPage({ view, sessionDecision, onAction, employerOpened, reasonsOpen, onReasonsOpen, onUndoDecision, onSkillDecision, onCheckRetry, onLocate }: Props) {
  const actions = view.actions ?? []
  const showTabs = view.stage === 'shortlist' || view.stage === 'applied'
  const [chosenTab, setActiveTab] = useState<'overview' | 'application'>('overview')
  const activeTab = showTabs ? chosenTab : 'overview'

  useEffect(() => { onReasonsOpen(false) }, [view.id, onReasonsOpen])

  return (
    <>
      <div className="detail-top">
        <div className="role-heading">
          <p className="company">
            {view.company}
          </p>
          <h1>{view.title}</h1>
          <div className="role-meta">
            {view.expired && <span className="state-expired">Listing expired</span>}
            <span>{view.published}</span>
            {view.sources.map((s) =>
              s.url ? (
                <a key={s.name} className="source-link" href={s.url} target="_blank" rel="noreferrer" title={`Found on ${s.name}`}>
                  {s.name}
                </a>
              ) : (
                <span key={s.name} className="source-link" title={`Found on ${s.name}`}>{s.name}</span>
              ),
            )}
            {view.original && (
              <a href={view.original} target="_blank" rel="noreferrer">
                Original listing ↗
              </a>
            )}
            {view.applied && <span>{view.applied}</span>}
          </div>
          {view.status && view.status !== view.applied && <p className="muted" style={{ fontSize: 13, marginTop: 6 }}>{view.status}</p>}
        </div>

        <div className="review-actions">
          {sessionDecision ? (
            <SessionDecisionActions
              decision={sessionDecision}
              onUndo={onUndoDecision}
            />
          ) : (
            showTabs ? (
              <ShortlistActions
                actions={actions}
                preparing={view.stage === 'shortlist' && activeTab === 'overview'}
                onPrepare={() => setActiveTab('application')}
                onAction={onAction}
                reasonsOpen={reasonsOpen}
                onReasonsOpen={onReasonsOpen}
              />
            ) : (
              actions.map((a) => <ActionButton key={a.key} action={a} onAction={onAction} />)
            )
          )}
        </div>
      </div>

      {showTabs && <div className="detail-tabs-row">
        <div className="detail-tabs" role="tablist">
          <button
            role="tab"
            className={activeTab === 'overview' ? 'active' : undefined}
            aria-selected={activeTab === 'overview'}
            onClick={() => setActiveTab('overview')}
          >
            Overview
          </button>
          <button
            role="tab"
            className={activeTab === 'application' ? 'active' : undefined}
            aria-selected={activeTab === 'application'}
            onClick={() => setActiveTab('application')}
          >
            Application
          </button>
        </div>
      </div>}

      {activeTab === 'application' && (
        <div className="overview-stack">
          <ApplicationSection key={view.id} vacancy={view} employerOpened={employerOpened} onAction={onAction} onLocate={onLocate} />
        </div>
      )}

      {activeTab === 'overview' && (
        <>
          <FitBand band={view.band} check={view.check} onDecision={onSkillDecision} />

          {view.check && <CheckLine check={view.check} onRetry={onCheckRetry} />}

          <OtherRequirements band={view.band} check={view.check} onDecision={onSkillDecision} />

          <div className="overview-stack">
            <section className="listing-panel">
              <header className="panel-head">
                <h2>Listing text</h2>
                {view.listing.state && <span className="panel-sub">{view.listing.state}</span>}
              </header>
              {view.listing.html ? (
                <div
                  className="listing-text"
                  dangerouslySetInnerHTML={{ __html: view.listing.html }}
                />
              ) : (
                <p className="listing-missing">{view.listing.empty}</p>
              )}
            </section>
          </div>
        </>
      )}
    </>
  )
}

interface ActionButtonProps {
  action: VacancyAction
  onAction: (key: string) => void
}

function ActionButton({ action, onAction }: ActionButtonProps) {
  const { lead, code, cls } = ACTIONS[action.key] ?? {}
  const text = `${lead ? `${lead} ` : ''}${action.label}`
  return (
    <button
      className={cls}
      onClick={() => onAction(action.key)}
    >
      {text}{code && <kbd>{code.replace('Key', '')}</kbd>}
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
    <>
      <span className={decision.to === 'dismissed' ? 'danger' : 'muted'}>{text}</span>
      <button onClick={onUndo}>Undo</button>
    </>
  )
}
