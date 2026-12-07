import { useEffect, useRef, useState } from 'react'
import type { VacancyAction } from '../api/client.ts'
import { plural } from './ApplicationEdit.tsx'
import { copyLetter, mailtoUrl, tooLongForMail, type Letter } from '../state/mail.ts'
import { adoptThisSifty, fillForm, hostMatches, submitForm, submitStatus, useExtension, useExtensionNotice, filledUrls, type SubmitStatus } from '../state/extension.ts'

export interface StepCounts {
  answers: number
  assumptions: number
}

export type Move = 'applied' | 'undo' | 'confirm'

interface Props {
  counts: StepCounts | null
  words: string | null
  system?: string
  letter: Letter | null
  apply?: VacancyAction
  applied?: VacancyAction
  sent: boolean
  problem: { text: string; action: string } | null
  preparing: string | null
  retrying: boolean
  onRetry: () => void
  held: boolean
  undo: boolean
  employerOpened: boolean
  closed: boolean
  dismiss: boolean
  onAction: (key: string, reason?: string) => void
  onMove: (key: Move) => void
  onLocate: () => Promise<void>
}

type Step = 1 | 2 | 3

const STATUS_POLL_MS = 2000

const SHARED_SEARCH_NOTES = [
  'Web search: the shared search quota is used up for today',
  'Today\'s 10 shared web searches are used. Add your own search key in the Sifty extension to search more.',
]

function answersLine(counts: StepCounts | null, words: string | null): string {
  if (words) return words
  if (counts === null) return 'Loading…'
  const checks = counts.assumptions > 0 ? `${plural(counts.assumptions, 'assumption', 'assumptions')} to check` : 'Assumptions confirmed'
  return [plural(counts.answers, 'answer', 'answers'), checks].join(' · ')
}

function Problem({ problem, onRetry }: { problem: { text: string; action: string }; onRetry: () => void }) {
  const colon = problem.text.indexOf(': ')
  const title = colon < 0 ? problem.text : problem.text.slice(0, colon + 1)
  const reason = colon < 0 ? '' : problem.text.slice(colon + 1)
  return (
    <>
      <div className="app-msg" role="alert"><p><span className="app-msg-t">{title}</span>{reason}</p></div>
      <button className="app-small app-again" onClick={onRetry}>{problem.action}</button>
    </>
  )
}

export function ApplicationSteps({ counts, words, system, letter, apply, applied, sent, problem, preparing, retrying, onRetry, held, undo, employerOpened, closed, dismiss, onAction, onMove, onLocate }: Props) {
  const extension = useExtension()
  const url = apply?.url ?? ''
  const shut = closed && !sent
  const listed = !letter && !shut && extension && hostMatches(extension.hosts, url) ? extension : null
  const auto = listed?.broken ? null : listed
  const notice = useExtensionNotice(extension)
  const filled = filledUrls.has(url)
  const [chosen, setChosen] = useState<Step>(employerOpened || filled ? 3 : 1)
  const [filling, setFilling] = useState(false)
  const [fillError, setFillError] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  const [outcome, setOutcome] = useState<SubmitStatus | null>(null)
  const [running, setRunning] = useState(false)
  const [again, setAgain] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [adoptError, setAdoptError] = useState<string | null>(null)
  const started = useRef<string | null>(null)
  const step: Step = sent ? 3 : chosen
  const name = system || 'the form'

  async function fill() {
    if (!auto || filling) return
    setFilling(true)
    setFillError(null)
    setChosen(3)
    setFillError(await fillForm(auto, url))
    setFilling(false)
  }

  function unmark() {
    setChosen(fillError ? 2 : filled ? 3 : 1)
    onMove('undo')
  }

  useEffect(() => {
    if (started.current !== url) started.current = null
  }, [url])

  function take(status: SubmitStatus | null, watched?: string) {
    if (!status) return
    setRunning(status.running === true)
    if (status.pressed === undefined) return
    setOutcome(status)
    setAgain(false)
    if (status.pressed) setChosen(3)
    if (watched === undefined || started.current !== watched) return
    started.current = null
    if (status.pressed && applied) onMove('applied')
    else if (status.pressed && held) onMove('confirm')
  }

  useEffect(() => {
    if (!auto) return
    let live = true
    void submitStatus(auto, url).then((status) => {
      if (live) take(status)
    })
    return () => {
      live = false
    }
  }, [auto, url, sent, held])

  useEffect(() => {
    if (!running || !auto) return
    const timer = setInterval(() => void submitStatus(auto, url).then((status) => take(status, url)), STATUS_POLL_MS)
    return () => clearInterval(timer)
  }, [running, auto, url])

  async function submit() {
    if (!auto || running) return
    if (outcome?.pressed && !again) {
      setAgain(true)
      return
    }
    setSubmitError(null)
    setRunning(true)
    started.current = url
    const error = await submitForm(auto, url, outcome?.pressed === true)
    if (error === null) return
    started.current = null
    setRunning(false)
    if (error === 'pressed') take(await submitStatus(auto, url))
    else setSubmitError(error)
  }

  function openSite() {
    onAction('apply')
    setChosen(3)
  }

  async function locate() {
    if (locating) return
    setLocating(true)
    try { await onLocate() } finally { setLocating(false) }
  }

  const long = letter !== null && tooLongForMail(letter)

  function openMail() {
    if (!letter) return
    window.location.href = mailtoUrl(letter)
    setChosen(3)
  }

  async function copyMail() {
    if (letter && await copyLetter(letter)) setChosen(3)
  }

  const fillLine = letter ? letter.address : filled ? `Filled on ${name}. Check it there and submit.` : [system, auto ? 'auto-fill' : null].filter(Boolean).join(', ')
  const live = !sent && !shut
  const going = live || held
  const outcomeLine = outcome === null ? null : outcome.pressed ? `Submit pressed on ${name}${outcome.at ? ` at ${new Date(outcome.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}. Check the employer's page for the confirmation.` : `Not submitted: ${outcome.reason}`
  const lines = [answersLine(counts, words), fillLine, sent ? (outcome?.pressed ? (system ? `Submitted on ${system}` : 'Submitted') : 'Applied') : outcomeLine]
  const done = (i: number) => (sent || i + 1 < step) && (i > 0 || (counts !== null && counts.assumptions === 0))
  const titles = ['Answers', letter ? 'E-mail' : 'Form', 'Submission']

  let next: { label: string; run: () => void; busy?: boolean; off?: boolean } | null = null
  if (shut) next = null
  else if (step === 1) {
    const off = extension === undefined && !letter
    if (auto) next = { label: 'Continue & fill form', run: () => void fill(), busy: filling }
    else if (letter) next = long ? { label: 'Continue & copy e-mail', run: () => void copyMail() } : { label: 'Continue & open in mail', run: openMail }
    else if (apply) next = { label: 'Continue & open form', run: openSite, off }
    else next = { label: 'Continue', run: () => setChosen(3), off }
  } else if (step === 2 && auto) next = { label: 'Fill the form', run: () => void fill(), busy: filling }
  else if (step === 3 && auto && going) next = { label: running ? 'Submitting…' : outcome?.pressed ? 'Submit again' : 'Submit application', run: () => void submit(), busy: running, off: counts === null || counts.assumptions > 0 }

  const showMail = step === 3 && letter !== null && live
  const showOpen = apply && going && (step === 3 || (step === 2 && auto))
  const showFillAgain = step === 3 && auto && going
  const showMove = live && applied && outcome?.pressed === true
  const showSearch = step >= 2 && live && apply?.search
  const note = step >= 2 && live && !letter ? apply?.note : undefined
  const shared = note !== undefined && SHARED_SEARCH_NOTES.includes(note)

  return (
    <>
      <ol className="app-steps" aria-label="Steps">
        {titles.map((title, i) => (
          <li key={title} className={done(i) ? 'done' : !sent && step === i + 1 ? 'now' : 'wait'} aria-current={!sent && step === i + 1 ? 'step' : undefined}>
            <span className="app-step-n" aria-hidden="true">{done(i) ? '✓' : i + 1}</span>
            <div>
              <b>{title}</b>
              {lines[i] && <small role={i === 2 && going && outcome?.pressed === false ? 'alert' : undefined}>{lines[i]}{i === 2 && sent && undo && <> · <button className="app-link app-undo" onClick={unmark}>Not yet?</button></>}</small>}
              {i === 0 && retrying && <small role="status">Preparing…</small>}
              {i === 0 && !retrying && preparing && <small className="app-prep" role="status"><span className="app-dot" aria-hidden="true" />{preparing}</small>}
              {i === 0 && !retrying && problem && <Problem problem={problem} onRetry={onRetry} />}
              {i === 1 && fillError && <small role="alert">{fillError}</small>}
              {i === 2 && submitError && <small role="alert">{submitError}</small>}
            </div>
          </li>
        ))}
      </ol>
      {next && <button className="app-next" disabled={next.busy || next.off} onClick={next.run}>{next.label}</button>}
      {extension?.elsewhere && going && apply && !letter && (
        <p className="app-next-hint warn" role="status">
          {adoptError ?? notice} {!adoptError && <button className="app-link" onClick={() => void adoptThisSifty(extension).then(setAdoptError)}>Use this Sifty</button>}
        </p>
      )}
      {shut && <p className="app-next-hint" role="status">The employer closed this posting, so it can't be applied to.</p>}
      {shut && dismiss && <button className="app-next" onClick={() => onAction('dismiss', 'closed')}>Remove from Shortlist</button>}
      {step === 3 && auto && going && counts !== null && counts.assumptions > 0 && <p className="app-next-hint">Confirm the {plural(counts.assumptions, 'assumption', 'assumptions')} first.</p>}
      {step === 3 && auto && going && again && !running && <p className="app-next-hint">Press again to send a second application</p>}
      {notice && going && !extension?.elsewhere && listed && <p className="app-next-hint warn" role="status">{notice}</p>}
      {step === 1 && long && <p className="app-next-hint">Too long for a mail link.</p>}
      {step !== 2 && live && counts !== null && extension === null && apply && !letter && <p className="app-next-hint">Install the Sifty extension to fill it for you.</p>}
      {note && !shared && <p className="app-next-hint" role="status">{note}</p>}
      {(showMove || showOpen || showFillAgain || showSearch || showMail || (shut && apply)) && (
        <div className="app-step-links">
          {showMail && !long && <button className="app-link" onClick={openMail}>Open in mail</button>}
          {showMail && <button className="app-link" onClick={() => void copyMail()}>Copy</button>}
          {showMove && <button className="app-link" onClick={() => onMove('applied')}>Move to Applied</button>}
          {showFillAgain && <button className="app-link" disabled={filling} onClick={() => void fill()}>Fill the form again</button>}
          {showOpen && <button className="app-link" onClick={openSite}>{apply.label} ↗</button>}
          {shut && apply && <button className="app-link" onClick={() => onAction('apply')}>{apply.label} ↗</button>}
          {showSearch && !shared && <button className="app-link" disabled={locating} onClick={() => void locate()}>{apply.via}</button>}
        </div>
      )}
      {shared && <SharedSearch text={note} busy={locating} onSearch={() => void locate()} />}
    </>
  )
}

function SharedSearch({ text, busy, onSearch }: { text: string; busy: boolean; onSearch: () => void }) {
  const dot = text.indexOf('. ')
  return (
    <>
      <div className="app-msg info" role="status"><p><span className="app-msg-t">{dot < 0 ? text : text.slice(0, dot + 1)}</span>{dot < 0 ? '' : text.slice(dot + 1)}</p></div>
      <div className="app-offer">
        <button className="app-small" disabled={busy} onClick={onSearch}>Search again</button>
        <button className="app-link" onClick={() => document.getElementById('app-paste')?.scrollIntoView()}>Paste the form</button>
      </div>
    </>
  )
}
