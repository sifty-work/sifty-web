import { useContext, useEffect, useState } from 'react'
import { getAccountModels, patchAccountModels, type AccountChoiceResp, type AccountChoicePatch } from '../api/client.ts'
import { ExtensionIdContext, sendToExtension } from '../state/extension.ts'
import { Band, Row, SettingsHead } from './SettingsBand.tsx'

const OPENAI_CHECK_NOTE =
  'About $0.0001 per check (gpt-4o-mini) · About $0.004 (gpt-4o)'
const OPENAI_ANSWERS_NOTE =
  'About $0.0004 per draft, $0.00035 per revision (gpt-4o-mini) · About $0.014 / $0.013 (gpt-4o)'

const ANTHROPIC_CHECK_NOTE =
  'About $0.001 per check (claude-haiku-5-5) · About $0.015 (claude-sonnet-5-5)'
const ANTHROPIC_ANSWERS_NOTE =
  'About $0.0009 per draft, $0.0008 per revision (claude-haiku-5-5) · About $0.013 / $0.012 (claude-sonnet-5-5)'

const KEY_STATE_LABELS: Record<string, string> = {
  Working: 'Working',
  Waiting: 'Waiting (the provider asked Sifty to slow down; calls resume in a few minutes)',
  Refused: 'Refused',
  'Not connected': 'Not connected',
  'No key': 'No key',
}


function checkNote(provider: string): string {
  const p = provider.toLowerCase()
  if (p === 'anthropic') return ANTHROPIC_CHECK_NOTE
  if (p === 'openai') return OPENAI_CHECK_NOTE
  return ''
}

function answersNote(provider: string): string {
  const p = provider.toLowerCase()
  if (p === 'anthropic') return ANTHROPIC_ANSWERS_NOTE
  if (p === 'openai') return OPENAI_ANSWERS_NOTE
  return ''
}

export function MemberModelsPanel() {
  const extensionId = useContext(ExtensionIdContext)
  const [data, setData] = useState<AccountChoiceResp | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [limitDraft, setLimitDraft] = useState('')

  useEffect(() => {
    let live = true
    getAccountModels()
      .then((resp) => {
        if (!live) return
        setData(resp)
        setLimitDraft(String(resp.dailyLimit))
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (!live) return
        setError(err instanceof Error ? err.message : 'Could not load model settings')
        setLoading(false)
      })
    return () => { live = false }
  }, [])

  useEffect(() => {
    if (data) setLimitDraft(String(data.dailyLimit))
  }, [data?.dailyLimit])

  async function patch(p: AccountChoicePatch) {
    setError(null)
    try {
      const resp = await patchAccountModels(p)
      setData((prev) => prev ? { ...prev, ...resp } : resp)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    }
  }

  function commitLimit() {
    const text = limitDraft.trim()
    const value = Number(text)
    if (text === '' || !Number.isInteger(value) || value < 0) {
      setLimitDraft(String(data?.dailyLimit ?? 0))
      return
    }
    if (data && value !== data.dailyLimit) void patch({ dailyLimit: value })
  }

  if (loading) return <p className="muted">Loading…</p>
  if (!data) return <p className="muted">{error ?? 'Could not load model settings'}</p>

  const keyState = data.keyState ?? 'No key'
  const keyLabel = KEY_STATE_LABELS[keyState] ?? keyState
  const extensionPresent = extensionId !== null
  const provider = data.provider
  const providerEntry = data.providers.find((p) => p.name === provider)
  const models = providerEntry?.models ?? []

  return (
    <>
      {error && <p className="muted" role="alert">{error}</p>}

      <SettingsHead title="Models" lead="Your API key powers vacancy checks and answer drafts." />

      <Band title="Connection">
        <Row label="Key state" setting note={keyLabel}>
          {extensionPresent && (
            <button
              type="button"
              className="link-button"
              onClick={() => sendToExtension(extensionId, { kind: 'open-options' })}
            >
              Open extension settings
            </button>
          )}
          {extensionPresent && keyState === 'Not connected' && (
            <span className="band-note">Open Chrome with the Sifty extension; it checks for work every 30 seconds.</span>
          )}
          {!extensionPresent && (
            <span className="band-note">Install the Sifty extension to add your key.</span>
          )}
        </Row>
      </Band>

      <Band title="Provider">
        <Row label="Provider" setting>
          <select
            value={provider}
            aria-label="Provider"
            onChange={(e) => void patch({ provider: e.target.value })}
          >
            <option value="">Not chosen</option>
            {data.providers.map((p) => (
              <option key={p.name} value={p.name}>
                {{ anthropic: 'Anthropic', openai: 'OpenAI' }[p.name] ?? p.name}
              </option>
            ))}
          </select>
        </Row>
      </Band>

      <Band title="Models" note="Which model Sifty uses for each task.">
        <Row
          label="Checking vacancies"
          setting
          note={checkNote(provider)}
        >
          <select
            value={data.modelCheck}
            aria-label="Model for checking vacancies"
            disabled={!provider}
            onChange={(e) => void patch({ modelCheck: e.target.value })}
          >
            <option value="">Not chosen</option>
            {models.map((m) => (
              <option key={m} value={m}>
                {m}{m === 'claude-haiku-5-5' ? ' (recommended)' : ''}
              </option>
            ))}
          </select>
        </Row>
        <Row
          label="Answers"
          setting
          note={answersNote(provider)}
        >
          <select
            value={data.modelAnswers}
            aria-label="Model for drafting answers"
            disabled={!provider}
            onChange={(e) => void patch({ modelAnswers: e.target.value })}
          >
            <option value="">Not chosen</option>
            {models.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </Row>
      </Band>

      <Band title="Limits" note="Background work runs without you.">
        <Row
          label="Allow paid bulk work"
          setting
          note="When this is on, the model reads each vacancy you shortlist to understand its requirements and score it better. Each check is one call on your key."
        >
          <input
            type="checkbox"
            aria-label="Allow paid bulk work"
            checked={data.allowPaidBulk}
            onChange={(e) => void patch({ allowPaidBulk: e.target.checked })}
          />
        </Row>
        <Row
          label="Daily background call limit"
          small={`${data.todayCalls} background calls today`}
          setting
          note="0 means no limit"
        >
          <input
            type="number"
            min={0}
            aria-label="Daily background call limit"
            style={{ width: 90 }}
            value={limitDraft}
            onChange={(e) => setLimitDraft(e.target.value)}
            onBlur={commitLimit}
            onKeyDown={(e) => { if (e.key === 'Enter') commitLimit() }}
          />
        </Row>
      </Band>
    </>
  )
}
