import { type ReactNode, useContext, useEffect, useState } from 'react'
import { previewExclusion, Source, StatusExtra, triggerCollect, WorkResponse } from '../api/client.ts'
import { AdminContext } from '../state/accounts.ts'
import { useExclusions } from '../state/exclusions.ts'
import { useSources } from '../state/sources.ts'
import { type UseRemoteResult } from '../state/work.ts'
import { announce, failure, retract, type Note } from '../state/messages.ts'
import { Icon } from './Icon.tsx'
import { Refusal } from './Refusal.tsx'
import { AccountsPanel, RequestsPanel, WaitlistPanel } from './AccountsPanel.tsx'
import { AdvancedPanel } from './AdvancedPanel.tsx'
import { LogsPanel } from './LogsPanel.tsx'
import { ModelsPanel } from './ModelsPanel.tsx'
import { OfflineNotice } from './OfflineNotice.tsx'
import { Band, Choice, Row, SettingsHead, Switch } from './SettingsBand.tsx'
import { VacancyPagePanel } from './VacancyPagePanel.tsx'
import { WebSearchPanel } from './WebSearchPanel.tsx'
import { WorkPanel } from './WorkPanel.tsx'
import { ExtensionPanel } from './ExtensionPanel.tsx'
import { shortAddress } from './format.ts'

interface Props {
  startPanel?: string
  opened: number
  section?: string | null
  onSection?: (id: string) => void
  account?: ReactNode
  status: StatusExtra | null
  applyStatus: (data: StatusExtra) => void
  statusText: string | null
  work: UseRemoteResult<WorkResponse>
  pendingRequests: number
  onAccountsChanged: () => void
}

const INTERVAL_OPTIONS = [
  { label: '15 minutes', value: '15m' },
  { label: '30 minutes', value: '30m' },
  { label: '1 hour', value: '1h' },
  { label: '3 hours', value: '3h' },
  { label: '6 hours', value: '6h' },
  { label: '12 hours', value: '12h' },
  { label: '1 day', value: '24h' },
  { label: '7 days', value: '168h' },
]

const PHONE_PANELS = ['sources', 'exclusions', 'models', 'vacancy-page']

export function SourcesPage({ startPanel, opened, section, onSection, account, status, applyStatus, statusText, work, pendingRequests, onAccountsChanged }: Props) {
  const admin = useContext(AdminContext)
  const { state, add, toggle, remove, updateSchedule, setAgeLimit, addNote } = useSources()
  const [nameVal, setNameVal] = useState('')
  const [urlVal, setUrlVal] = useState('')
  const [busy, setBusy] = useState(false)
  const [nav, setNav] = useState(startPanel ?? 'sources')
  const [ageDraft, setAgeDraft] = useState<string | null>(null)
  const [ageNote, setAgeNote] = useState<Note | null>(null)

  const isCollecting = status?.collecting != null

  useEffect(() => {
    if (startPanel) setNav(startPanel)
  }, [startPanel, opened])

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const ok = await add(nameVal.trim(), urlVal.trim())
    setBusy(false)
    if (ok) {
      setNameVal('')
      setUrlVal('')
    }
  }

  async function saveAge(e: React.FormEvent) {
    e.preventDefault()
    setAgeNote(null)
    const text = (ageDraft ?? '').trim()
    const note = await setAgeLimit(text === '' ? null : Number(text))
    setAgeNote(note)
    if (!note) setAgeDraft(null)
  }

  function collect() {
    retract('collect')
    triggerCollect(true).then(applyStatus).catch((e: unknown) => announce(failure(e, 'Could not start collection'), 'collect'))
  }

  const sources = state.status === 'ok' ? state.sources : []
  const auto = state.status === 'ok' ? state.auto : false
  const interval = state.status === 'ok' ? state.interval : '3h'
  const storedAge = state.status === 'ok' && state.maxAgeMonths !== null ? String(state.maxAgeMonths) : ''

  const intervalOpts = INTERVAL_OPTIONS.some((o) => o.value === interval)
    ? INTERVAL_OPTIONS
    : [...INTERVAL_OPTIONS, { label: interval, value: interval }]

  const exclusions = { id: 'exclusions', label: 'Exclusions', body: <ExclusionsPanel /> }
  const browser = { id: 'extension', label: 'Browser extension', body: <ExtensionPanel /> }
  const everything = [
    {
      title: 'Collection',
      panels: [
        {
          id: 'sources',
          label: 'Sources',
          body:
            state.status === 'error' ? (
              <p className="muted">{state.message}</p>
            ) : (
              <SourcesPanel
                sources={sources}
                auto={auto}
                interval={interval}
                intervalOpts={intervalOpts}
                busy={busy}
                isCollecting={isCollecting}
                statusText={statusText}
                nameVal={nameVal}
                urlVal={urlVal}
                addNote={addNote}
                ageVal={ageDraft ?? storedAge}
                ageSaved={ageDraft === null || ageDraft.trim() === storedAge}
                ageNote={ageNote}
                onAgeChange={setAgeDraft}
                onAgeSave={(e) => void saveAge(e)}
                onToggle={(key, enabled) => void toggle(key, enabled)}
                onRemove={(key) => void remove(key)}
                onAdd={(e) => void handleAdd(e)}
                onNameChange={setNameVal}
                onUrlChange={setUrlVal}
                onUpdateSchedule={(a, i) => void updateSchedule(a, i)}
                onCollect={collect}
              />
            ),
        },
        exclusions,
        { id: 'web-search', label: 'Web search', body: <WebSearchPanel /> },
      ],
    },
    {
      title: 'Sifty',
      panels: [
        { id: 'models', label: 'Models', body: <ModelsPanel /> },
        { id: 'vacancy-page', label: 'Vacancy page', body: <VacancyPagePanel /> },
        browser,
      ],
    },
    {
      title: 'Monitor',
      panels: [
        { id: 'monitor', label: 'Background work', body: <WorkPanel work={work} status={status} /> },
        { id: 'logs', label: 'Logs', body: <LogsPanel /> },
      ],
    },
    {
      title: 'Advanced',
      panels: [
        { id: 'advanced', label: 'Settings file', body: <AdvancedPanel /> },
      ],
    },
    {
      title: 'Administration',
      panels: [
        { id: 'requests', label: pendingRequests > 0 ? `Requests · ${pendingRequests}` : 'Requests', body: <RequestsPanel onChanged={onAccountsChanged} /> },
        { id: 'accounts', label: 'Accounts', body: <AccountsPanel onChanged={onAccountsChanged} /> },
        { id: 'waitlist', label: 'Waitlist', body: <WaitlistPanel /> },
      ],
    },
  ]
  const groups = admin ? everything : [{ title: 'Collection', panels: [exclusions] }, { title: 'Sifty', panels: [browser] }]
  const panels = groups.flatMap((g) => g.panels)
  const active = panels.find((p) => p.id === nav) ?? panels[0]

  if (section !== undefined) {
    const shown = panels.find((p) => p.id === section)
    if (shown) return <div className="settings-page"><div className="settings-main"><div className="settings-content">{state.status === 'offline' ? <OfflineNotice /> : shown.body}</div></div></div>
    return (
      <div className="settings-page phone-settings">
        <h1>Settings</h1>
        {panels.filter((p) => PHONE_PANELS.includes(p.id)).map((p) => (
          <button key={p.id} type="button" className="phone-row" onClick={() => onSection?.(p.id)}>
            {p.label}
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 3l5 5-5 5" /></svg>
          </button>
        ))}
        <div className="phone-gap" />
        {account}
      </div>
    )
  }

  return (
    <div className="settings-page">
      <nav className="settings-nav" aria-label="Settings sections">
        {groups.map((g) => (
          <div className="settings-group" key={g.title}>
            <h2>{g.title}</h2>
            <div className="settings-group-items">
              {g.panels.map((p) => (
                <button
                  key={p.id}
                  className={active.id === p.id ? 'active' : undefined}
                  aria-current={active.id === p.id ? 'page' : undefined}
                  onClick={() => setNav(p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="settings-main">
        <div className="settings-content">
          {state.status === 'offline' ? <OfflineNotice /> : active.body}
        </div>
      </div>
    </div>
  )
}

interface SourcesPanelProps {
  sources: Source[]
  auto: boolean
  interval: string
  intervalOpts: { label: string; value: string }[]
  busy: boolean
  isCollecting: boolean
  statusText: string | null
  nameVal: string
  urlVal: string
  addNote: Note | null
  ageVal: string
  ageSaved: boolean
  ageNote: Note | null
  onAgeChange: (v: string) => void
  onAgeSave: (e: React.FormEvent) => void
  onToggle: (key: string, enabled: boolean) => void
  onRemove: (key: string) => void
  onAdd: (e: React.FormEvent) => void
  onNameChange: (v: string) => void
  onUrlChange: (v: string) => void
  onUpdateSchedule: (auto: boolean, interval: string) => void
  onCollect: () => void
}

function SourcesPanel({
  sources, auto, interval, intervalOpts, busy, isCollecting, statusText,
  nameVal, urlVal, addNote, ageVal, ageSaved, ageNote, onAgeChange, onAgeSave,
  onToggle, onRemove, onAdd, onNameChange, onUrlChange, onUpdateSchedule, onCollect,
}: SourcesPanelProps) {
  return (
    <>
      <SettingsHead
        title="Sources"
        lead="Sites Sifty searches when it collects vacancies."
        action={
          <div className="settings-head-action">
            {statusText && <span className="muted">{statusText}</span>}
            <button className="primary" disabled={isCollecting} onClick={onCollect}>
              Collect jobs
            </button>
          </div>
        }
      />

      <Band title="Sites" note="Switch a site off to pause it without removing it.">
        {sources.length === 0 && <p className="muted">No sites configured yet.</p>}
        {sources.map((s) => {
          const address = s.url ? shortAddress(s.url) : '—'
          const name = s.name || address
          return (
            <Row
              key={s.key}
              label={name}
              small={address}
              note={
                !s.enabled
                  ? 'Paused'
                  : s.status && (
                      <span className={s.status.attention ? 'attention' : undefined}>
                        {s.status.attention && '⚠ '}{s.status.text}
                      </span>
                    )
              }
            >
              <Switch on={s.enabled} label={`${name} enabled`} disabled={busy} onChange={(on) => onToggle(s.key, on)} />
              <button type="button" className="row-remove" title="Remove" aria-label={`Remove ${name}`} disabled={busy} onClick={() => onRemove(s.key)}>
                <Icon name="trash" size={16} />
              </button>
            </Row>
          )
        })}
        <form className="sites-add-form" onSubmit={onAdd}>
          <input
            id="site-name"
            aria-label="Site name"
            value={nameVal}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="Site name, e.g. LinkedIn"
          />
          <input
            id="site-url"
            aria-label="Site address"
            value={urlVal}
            onChange={(e) => onUrlChange(e.target.value)}
            placeholder="https://… (optional)"
          />
          <button type="submit" disabled={busy || (!nameVal.trim() && !urlVal.trim())}>
            Add site
          </button>
          <Refusal note={addNote} />
        </form>
      </Band>

      <Band title="Collection" note="When Sifty collects and what it skips.">
        <Row
          label="Collect automatically"
          setting
          note={
            auto ? (
              <>
                On · every{' '}
                <select
                  value={interval}
                  aria-label="Collection interval"
                  disabled={busy}
                  onChange={(e) => onUpdateSchedule(auto, e.target.value)}
                >
                  {intervalOpts.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </>
            ) : 'Off · you start collection with Collect jobs'
          }
        >
          <Switch on={auto} label="Collect automatically" disabled={busy} onChange={(on) => onUpdateSchedule(on, interval)} />
        </Row>
        <Row label="Skip older roles" setting>
          <form className="age-form" onSubmit={onAgeSave}>
            <label htmlFor="max-age-months">Published more than</label>
            <input
              id="max-age-months"
              type="number"
              value={ageVal}
              placeholder="no limit"
              onChange={(e) => onAgeChange(e.target.value)}
            />
            <span>months ago</span>
            {!ageSaved && <button type="submit" disabled={busy}>Save</button>}
          </form>
        </Row>
        <Refusal note={ageNote} />
      </Band>
    </>
  )
}

function ExclusionsPanel() {
  const { state, add, remove, note } = useExclusions()
  const [kind, setKind] = useState<'word' | 'company'>('word')
  const [value, setValue] = useState('')
  const [preview, setPreview] = useState('')

  useEffect(() => {
    const trimmed = value.trim()
    if (!trimmed) { setPreview(''); return }
    let cancelled = false
    previewExclusion(kind, trimmed)
      .then((d) => { if (!cancelled) setPreview(d.text) })
      .catch(() => { if (!cancelled) setPreview('') })
    return () => { cancelled = true }
  }, [kind, value])

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    const ok = await add(kind, value.trim())
    if (ok) { setValue(''); setPreview('') }
  }

  const exclusions = state.status === 'ok' ? state.exclusions : []

  return (
    <>
      <SettingsHead title="Exclusions" lead="Companies and words that hide a vacancy." />
      <Band title="Exclusions" note="Hidden in every list; for all profiles or for one.">
        {exclusions.length === 0 && <p className="muted">No exclusions yet.</p>}
        {exclusions.map((ex) => (
          <Row key={ex.id} label={ex.value} small={`${ex.kind} · ${ex.scope}`}>
            <button type="button" className="row-remove" title="Remove" aria-label={`Remove ${ex.value}`} onClick={() => void remove(ex.id)}>
              <Icon name="trash" size={16} />
            </button>
          </Row>
        ))}
        <form className="sites-add-form add-exclusion" onSubmit={(e) => void handleAdd(e)}>
          <Choice
            value={kind}
            label="Kind"
            options={[{ value: 'word', label: 'Word' }, { value: 'company', label: 'Company' }]}
            onChange={setKind}
          />
          <input
            type="text"
            placeholder={kind === 'word' ? 'Word or phrase in title or company' : 'Company name'}
            aria-label="Exclusion value"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            required
          />
          <button type="submit">Add</button>
          {preview && <p className="muted">{preview}</p>}
          <Refusal note={note} />
        </form>
      </Band>
    </>
  )
}
