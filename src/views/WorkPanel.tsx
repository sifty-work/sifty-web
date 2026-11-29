import { StatusExtra, WorkResponse, WorkRunning } from '../api/client.ts'
import { useModels } from '../state/models.ts'
import { type UseRemoteResult } from '../state/work.ts'
import { Refusal } from './Refusal.tsx'
import { OfflineNotice } from './OfflineNotice.tsx'
import { Band, Row, SettingsHead, Switch } from './SettingsBand.tsx'
import { duration, localTime } from './WorkTable.tsx'

function runningNote(job: WorkRunning): string {
  return [
    job.progress ? `${job.progress.done} of ${job.progress.total}` : '',
    job.model ? `${job.model.provider} · ${job.model.model}` : '',
    `since ${localTime(job.since)}`,
  ].filter(Boolean).join(' · ')
}

function collectedText(status: StatusExtra | null): string {
  const last = status?.lastRun
  if (!last) return 'No collection yet'
  return last.state === 'failed' ? `${localTime(last.finished)} · Failed — ${last.message}` : localTime(last.finished)
}

export function WorkPanel({ work: { state, note }, status }: { work: UseRemoteResult<WorkResponse>; status: StatusExtra | null }) {
  const models = useModels(5000)

  if (state.status === 'loading') return <p className="muted">Loading…</p>
  if (state.status === 'offline') return <OfflineNotice />

  const paused = models.state.status === 'ok' ? models.state.models.paused : null

  return (
    <>
      <SettingsHead title="Background work" lead="What Sifty is doing now and what waits." />
      <Refusal note={note} />
      <Band title="Now" note="Pause stops collection, analysis and model calls.">
        {paused !== null && (
          <Row
            label="Sifty"
            setting
            note={paused ? 'Paused — collection and analysis wait until you turn Sifty on' : 'Running'}
          >
            <Switch on={!paused} label="Sifty" onChange={(on) => void models.save({ paused: !on })} />
          </Row>
        )}
        <Row label="Last collection" setting note={collectedText(status)} />
      </Band>
      {state.status === 'ok' && (
        <>
          <Band title="Running" note="What runs now.">
            {state.data.running.length === 0 && <p className="muted">Nothing is running.</p>}
            {state.data.running.map((job) => (
              <Row key={job.id} label={job.label} small={job.subject} note={runningNote(job)} />
            ))}
          </Band>
          <Band title="Waiting" note="What waits, and why.">
            {state.data.waiting.length === 0 && <p className="muted">Nothing is waiting.</p>}
            {state.data.waiting.map((row) => (
              <Row
                key={row.kind}
                label={row.label}
                small={row.reason?.text}
                note={row.eta ? `${row.count} · ${duration(row.eta)}` : String(row.count)}
              />
            ))}
            {state.data.load !== null && <Row label="CPU load" note={`${state.data.load}%`} />}
          </Band>
        </>
      )}
    </>
  )
}
