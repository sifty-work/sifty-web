import { useState } from 'react'
import { LogEntry } from '../api/client.ts'
import { useLogs } from '../state/work.ts'
import { Refusal } from './Refusal.tsx'
import { OfflineNotice } from './OfflineNotice.tsx'
import { Band, Row, SettingsHead } from './SettingsBand.tsx'
import { localTime } from './WorkTable.tsx'

function logLine(entry: LogEntry): string {
  return [localTime(entry.time), entry.level, entry.message, ...entry.attrs.map((a) => `${a.key}=${a.value}`)].join(' ')
}

export function LogsPanel() {
  const { state, note, reload } = useLogs()
  const [busy, setBusy] = useState(false)

  async function refresh() {
    setBusy(true)
    await reload()
    setBusy(false)
  }

  if (state.status === 'loading') return <p className="muted">Loading…</p>
  if (state.status === 'offline') return <OfflineNotice />

  return (
    <>
      <SettingsHead
        title="Logs"
        lead="What failed in the last 7 days, and the latest warnings and errors of the server log."
        action={<div className="settings-head-action"><button disabled={busy} onClick={() => void refresh()}>Refresh</button></div>}
      />
      <Refusal note={note} />
      {state.status === 'ok' && (
        <>
          <Band title="Failed" note="Jobs that failed in the last 7 days.">
            {state.data.failed.length === 0 && <p className="muted">Nothing failed.</p>}
            {state.data.failed.map((job) => (
              <Row key={job.id} wrap label={job.label} small={[job.subject, job.reason].filter(Boolean).join(' · ')} note={localTime(job.at)} />
            ))}
          </Band>
          <Band title="Warnings and errors" note="The latest from the server log, newest first.">
            {state.data.entries.length === 0 && <p className="muted">Nothing in the log.</p>}
            {state.data.entries.map((entry, i) => (
              <p key={i} className="log-line">{logLine(entry)}</p>
            ))}
          </Band>
        </>
      )}
    </>
  )
}
