import { type FormEvent, type ReactNode, useEffect, useState } from 'react'
import { ModelsPatch, ModelsResponse, ProviderView, SecretView, WorkView } from '../api/client.ts'
import { type Note } from '../state/messages.ts'
import { useModels } from '../state/models.ts'
import { useSecrets } from '../state/secrets.ts'
import { Refusal } from './Refusal.tsx'
import { Band, Row, SettingsHead, Switch } from './SettingsBand.tsx'

const WORK_NAMES: Record<string, string> = {
  reading: 'Reading',
  shortlist_check: 'Shortlist check',
  preparation: 'Preparation',
}

const WORK_NOTES: Record<string, string> = {
  reading: 'facts of your documents and company domains',
  shortlist_check: 'checks requirements against your profile',
  preparation: 'drafts your answers',
  rewriting: 'rewrites after your comments',
  facts: 'sorts your facts and saved answers',
}

export function workName(kind: string): string {
  return WORK_NAMES[kind] ?? kind.charAt(0).toUpperCase() + kind.slice(1)
}

export function options(work: WorkView): string[] {
  return work.provider && !work.choices.includes(work.provider)
    ? [work.provider, ...work.choices]
    : work.choices
}

export function ModelsPanel() {
  const { state, save, check } = useModels()
  const secrets = useSecrets()
  const [checking, setChecking] = useState<string | null>(null)

  if (state.status === 'loading') return <p className="muted">Loading…</p>
  if (state.status === 'offline') {
    return <p className="muted">Sifty is not running. Start it and refresh the page.</p>
  }

  const models = state.models
  const names = models.providers.map((p) => p.name)
  const keyOf = (provider: string) => secrets.keys.find(
    (k) => names.find((n) => k.providers.includes(n)) === provider,
  )

  async function runCheck(name: string) {
    setChecking(name)
    await check(name)
    setChecking(null)
  }

  return (
    <>
      <SettingsHead title="Models" lead="Each kind of work uses the provider you choose. Nothing paid is used in bulk unless you allow it." />

      <Band title="Work" note="Which provider does what.">
        {models.work.map((w) => (
          <Row key={w.kind} label={workName(w.kind)} small={WORK_NOTES[w.kind]} setting>
            <select
              value={w.provider}
              aria-label={`${workName(w.kind)} provider`}
              onChange={(e) => void save({ work: { [w.kind]: e.target.value } })}
            >
              <option value="">Not chosen</option>
              {options(w).map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </Row>
        ))}
      </Band>

      <Band title="Providers" note="The models Sifty can call, each marked local, free or paid.">
        {models.providers.length === 0 && <p className="muted">No providers configured yet.</p>}
        {models.providers.map((p: ProviderView) => (
          <div key={p.name} className="band-provider">
            <Row
              label={p.name}
              small={[p.kind, p.model || 'no model', p.cost].join(' · ')}
              note={
                checking === p.name
                  ? 'Checking…'
                  : p.state === 'ok'
                    ? <span className="ok">Works</span>
                    : p.state || 'Not checked'
              }
            >
              <button type="button" className="link-button" disabled={checking === p.name} onClick={() => void runCheck(p.name)}>
                Check
              </button>
            </Row>
            {keyOf(p.name) && (
              <div className="band-key">
                <KeyLine
                  view={keyOf(p.name)!}
                  provider={p.name}
                  onSave={secrets.save}
                  onRemove={secrets.remove}
                />
              </div>
            )}
          </div>
        ))}
      </Band>

      <Limits models={models} onSave={save} />
    </>
  )
}

interface KeyLineProps {
  view: SecretView
  provider: string
  onSave: (name: string, value: string) => Promise<Note | null>
  onRemove: (name: string) => Promise<Note | null>
}

export function KeyLine({ view, provider, onSave, onRemove }: KeyLineProps) {
  const [mode, setMode] = useState<'shown' | 'replace' | 'remove'>('shown')
  const [value, setValue] = useState('')
  const [note, setNote] = useState<Note | null>(null)
  const [busy, setBusy] = useState(false)

  const others = view.providers.filter((n) => n !== provider)
  const typing = view.source !== 'environment' && (!view.set || mode === 'replace')

  async function run(call: () => Promise<Note | null>) {
    setBusy(true)
    setNote(null)
    setValue('')
    const answer = await call()
    setBusy(false)
    setNote(answer)
    if (answer === null) setMode('shown')
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const typed = value
    if (typed.trim() === '') return
    void run(() => onSave(view.name, typed))
  }

  let line: ReactNode
  if (view.source === 'environment') {
    line = <span>From the environment</span>
  } else if (typing) {
    line = (
      <form className="key-line" onSubmit={submit}>
        <input
          type="password"
          autoComplete="off"
          value={value}
          placeholder={view.name}
          aria-label={`API key for ${provider}`}
          disabled={busy}
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="submit" disabled={busy || value.trim() === ''}>Save</button>
        {view.set && (
          <button
            type="button"
            disabled={busy}
            onClick={() => { setValue(''); setNote(null); setMode('shown') }}
          >
            Cancel
          </button>
        )}
      </form>
    )
  } else if (mode === 'remove') {
    line = (
      <span className="key-line">
        <span>Remove this key?</span>
        <button disabled={busy} onClick={() => void run(() => onRemove(view.name))}>Remove</button>
        <button disabled={busy} onClick={() => setMode('shown')}>Cancel</button>
      </span>
    )
  } else {
    line = (
      <span className="key-line">
        <span>Key set{view.last4 && <> ••••{view.last4}</>}</span>
        <button onClick={() => { setNote(null); setMode('replace') }}>Replace</button>
        <button onClick={() => { setNote(null); setMode('remove') }}>Remove</button>
      </span>
    )
  }

  return (
    <>
      {line}
      {others.length > 0 && <p className="muted key-also">Also used by {others.join(', ')}</p>}
      <Refusal note={note} />
    </>
  )
}

interface LimitsProps {
  models: ModelsResponse
  onSave: (patch: ModelsPatch) => Promise<void>
}

function Limits({ models, onSave }: LimitsProps) {
  const [limit, setLimit] = useState(String(models.dailyLimit))

  useEffect(() => { setLimit(String(models.dailyLimit)) }, [models.dailyLimit])

  const readingName = models.work.find((w) => w.kind === 'reading')?.provider ?? ''
  const readingPaid = models.providers.some((p) => p.name === readingName && p.cost === 'paid')

  function commitLimit() {
    const text = limit.trim()
    const value = Number(text)
    if (text === '' || !Number.isInteger(value) || value < 0) {
      setLimit(String(models.dailyLimit))
      return
    }
    if (value !== models.dailyLimit) void onSave({ dailyLimit: value })
  }

  let reading = models.preciseReading
    ? "On · reads every new vacancy's company with the Reading model"
    : "Off · only vacancies you open are read"
  if (readingName === '') reading = 'Choose a Reading model first'
  else if (readingPaid && !models.allowPaidBulk) reading += ' · Needs Allow paid bulk work to read in the background.'

  return (
    <Band title="Limits" note="Background work runs without you: collection, analysis, reading.">
      <Row
        label="Paid bulk work"
        setting
        note={models.allowPaidBulk ? 'On · paid providers also work in the background' : 'Off · paid providers only work on what you open'}
      >
        <Switch on={models.allowPaidBulk} label="Paid bulk work" onChange={(on) => void onSave({ allowPaidBulk: on })} />
      </Row>
      <Row label="Precise reading" setting note={reading}>
        <Switch on={models.preciseReading} label="Precise reading" disabled={readingName === ''} onChange={(on) => void onSave({ preciseReading: on })} />
      </Row>
      <Row
        label="Daily limit"
        small={`${models.todayCalls} calls today`}
        setting
        note="background calls, models and web searches · 0 means no limit"
      >
        <input
          type="number"
          min={0}
          aria-label="Daily limit of background calls"
          style={{ width: 90 }}
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
          onBlur={commitLimit}
          onKeyDown={(e) => { if (e.key === 'Enter') commitLimit() }}
        />
      </Row>
    </Band>
  )
}
