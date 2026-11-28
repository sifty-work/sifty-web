import { useState, type ReactNode } from 'react'
import type { VacancyAction } from '../api/client.ts'
import { fillForm, hostMatches, useExtension, filledUrls } from '../state/extension.ts'

export interface StepCounts {
  answers: number
  assumptions: number
}

export interface FormWords {
  text: string
  done: boolean
}

export type Jump = 'answers' | 'assumptions'

interface Props {
  counts: StepCounts | null
  words: FormWords | null
  system?: string
  apply?: VacancyAction
  applied?: VacancyAction
  movedText: string | null
  employerOpened: boolean
  onAction: (key: string) => void
  onLocate: () => Promise<void>
  onJump: (to: Jump) => void
}

type StepState = 'done' | 'current' | 'next'

const noun = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function Step({ n, state, title, children }: { n: number; state: StepState; title: string; children: ReactNode }) {
  return (
    <li className={`dh-step ${state}`} aria-current={state === 'current' ? 'step' : undefined}>
      <span className="dh-step-n" aria-hidden="true">{state === 'done' ? '✓' : n}</span>
      <div className="dh-step-body">
        <span className="dh-step-title">{title}</span>
        {children}
      </div>
    </li>
  )
}

function Via({ action, onLocate }: { action: VacancyAction; onLocate: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  async function locate() {
    if (busy) return
    setBusy(true)
    try { await onLocate() } finally { setBusy(false) }
  }
  return action.search ? (
    <button className="dh-link" onClick={() => void locate()}>{action.via}</button>
  ) : (
    <span className="dh-step-text">{action.via}</span>
  )
}

export function ApplicationSteps({ counts, words, system, apply, applied, movedText, employerOpened, onAction, onLocate, onJump }: Props) {
  const extension = useExtension()
  const url = apply?.url ?? ''
  const auto = extension && hostMatches(extension.hosts, url) ? extension : null
  const filled = filledUrls.has(url)
  const [filling, setFilling] = useState(false)
  const [fillError, setFillError] = useState<string | null>(null)
  const name = system || 'the form'
  async function fill() {
    if (!auto || filling) return
    setFilling(true)
    setFillError(null)
    const message = await fillForm(auto, url)
    setFillError(message)
    setFilling(false)
  }
  const sent = movedText !== null
  const confirmed = words ? words.done : counts !== null && counts.assumptions === 0
  const done = [confirmed, sent || employerOpened || filled, sent]
  const first = done.indexOf(false)
  const state = (i: number): StepState => (done[i] ? 'done' : i === first ? 'current' : 'next')

  return (
    <ol className="dh-steps" aria-label="Steps">
      <Step n={1} state={state(0)} title="Answers">
        {words ? (
          <p className="dh-step-text">{words.text}</p>
        ) : counts === null ? (
          <p className="dh-step-text">Loading…</p>
        ) : (
          <>
            {counts.answers > 0 && (
              <button className="dh-link" onClick={() => onJump('answers')}>{noun(counts.answers, 'answer', 'answers')}</button>
            )}
            {counts.assumptions > 0 ? (
              <button className="dh-link" onClick={() => onJump('assumptions')}>
                {noun(counts.assumptions, 'assumption', 'assumptions')} to check
              </button>
            ) : (
              <p className="dh-step-text">Assumptions confirmed</p>
            )}
          </>
        )}
      </Step>
      <Step n={2} state={state(1)} title="Fill the form">
        {auto && (
          <>
            {filled && <p className="dh-step-text">Filled on {name}. Check it there and submit.</p>}
            <div className="dh-step-buttons">
              <button className={filled ? undefined : 'primary'} onClick={() => void fill()} disabled={filling}>
                {filled ? 'Fill again' : `Auto-fill on ${name}`}
              </button>
            </div>
            {fillError && <p className="dh-step-text" role="alert">{fillError}</p>}
          </>
        )}
        {apply && (
          <div className="dh-step-buttons">
            <button
              className={auto || state(1) === 'done' ? 'dh-link' : state(1) === 'current' ? 'primary' : undefined}
              onClick={() => onAction('apply')}
            >
              {apply.label} ↗
            </button>
          </div>
        )}
        {apply?.via && <Via action={apply} onLocate={onLocate} />}
        {extension === null && <p className="dh-step-text">Install the Sifty extension to fill it for you.</p>}
        {extension && !auto && <p className="dh-step-text">Then press the Sifty extension's button on that page.</p>}
      </Step>
      <Step n={3} state={state(2)} title="Applied">
        {sent ? (
          <p className="dh-step-text">{movedText}</p>
        ) : (
          <>
            <p className="dh-step-text">Tell Sifty when you have sent it.</p>
            {applied && (
              <div className="dh-step-buttons">
                <button className={state(2) === 'current' ? 'primary' : undefined} onClick={() => onAction('applied')}>{applied.label}</button>
              </div>
            )}
          </>
        )}
      </Step>
    </ol>
  )
}
