import { type ReactNode, useContext, useState } from 'react'
import { type WorkResponse } from '../api/client.ts'
import { AdminContext } from '../state/accounts.ts'
import { useModels } from '../state/models.ts'
import { type StatusState } from '../state/status.ts'
import { type RemoteState } from '../state/work.ts'
import { number } from './format.ts'
import { Switch } from './SettingsBand.tsx'
import { Sheet } from './Sheet.tsx'
import { problemsOf } from './StatusBar.tsx'
import { collectedText, runningNote } from './WorkPanel.tsx'

type Tone = 'run' | 'still' | 'bad' | 'info'

export function PhoneStatus({ status, work, brand }: { status: StatusState; work: RemoteState<WorkResponse>; brand: ReactNode }) {
  const admin = useContext(AdminContext)
  const { state: models, save } = useModels(30000, admin)
  const [open, setOpen] = useState(false)
  const paused = models.status === 'ok' && models.models.paused
  const extra = status.status === 'ok' ? status.data : null
  const data = admin && work.status === 'ok' ? work.data : null
  const collecting = extra?.collecting ?? null
  const job = data?.running.slice().sort((a, b) => a.since.localeCompare(b.since))[0]
  const waiting = data?.waiting.filter((row) => row.count > 0) ?? []
  const problems = admin ? problemsOf(status, work, paused) : []
  const problem = problems.find((p) => p.tone !== 'info') ?? problems[0]

  let shown: [Tone, string, string] | null = null
  if (status.status === 'offline' || work.status === 'offline') shown = ['bad', 'Offline', 'Sifty is not reachable right now']
  else if (collecting) shown = ['run', 'Collecting…', collecting.total > 0 ? `${collecting.done} of ${collecting.total} sources` : '']
  else if (paused) shown = ['still', 'Paused', 'Collection and analysis wait until you turn Sifty on']
  else if (problem) shown = problem.tone === 'info' ? ['info', problem.text, ''] : ['bad', problem.text, 'Open Settings to fix']
  else if (job) {
    const left = waiting.find((row) => row.kind === job.kind)?.count
    shown = ['run', job.label, job.progress ? `${job.progress.done} of ${job.progress.total}` : left ? `${number(left)} waiting` : '']
  }

  return (
    <>
      {shown ? (
        <button type="button" className={`phone-status ${shown[0]}`} onClick={() => setOpen(admin)} aria-haspopup={admin ? 'dialog' : undefined}>
          <i aria-hidden="true" />
          <span>{shown[1]}{shown[2] && <small>{shown[2]}</small>}</span>
        </button>
      ) : (
        <button type="button" className="phone-brand" onClick={() => setOpen(admin)} aria-label="Sifty" aria-haspopup={admin ? 'dialog' : undefined}>{brand}</button>
      )}
      {open && (
        <Sheet label="Background work" onClose={() => setOpen(false)}>
          <div className="work-sheet">
            {data?.running.map((r) => <p key={r.id}>{r.label} · {runningNote(r)}</p>)}
            {waiting.map((row) => <p key={row.kind}>{row.label} · {number(row.count)} waiting</p>)}
            {data && data.running.length === 0 && waiting.length === 0 && <p className="muted">Nothing is running or waiting.</p>}
            {models.status === 'ok' && (
              <label className="work-pause">
                Pause all background work
                <Switch on={paused} label="Pause all background work" onChange={(on) => void save({ paused: on })} />
              </label>
            )}
            <p className="work-last">{collectedText(extra)}</p>
          </div>
        </Sheet>
      )}
    </>
  )
}
