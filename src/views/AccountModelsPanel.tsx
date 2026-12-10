import { useEffect, useState, type FormEvent } from 'react'
import { AccountChoice, AccountChoicePatch } from '../api/client.ts'
import { useAccountModels } from '../state/accountModels.ts'
import { saveKey, useExtension } from '../state/extension.ts'
import { OfflineNotice } from './OfflineNotice.tsx'
import { MenuButton } from './MenuButton.tsx'
import { Refusal } from './Refusal.tsx'
import { Band, Row, SettingsHead, Switch } from './SettingsBand.tsx'

type Tone = 'plain' | 'ok' | 'broken' | 'info'

interface KeyLine {
  tone: Tone
  lead?: string
  text: string
}

const SENTENCES = {
  title: 'Your models',
  lead: 'Sifty uses your own OpenAI or Anthropic key for your vacancy checks and answer drafts.',
  notChosen: 'Not chosen',
  chooseFirst: 'Choose a provider first, then type its key here.',
  checking: 'Checking your key…',
  install: 'Install the Sifty extension in Chrome on this computer to type your key here.',
  elsewhere: (address: string) => `The Sifty extension is set to another Sifty address. Add ${address} in its options.`,
  paste: (provider: string) => `Paste your ${provider} key`,
  checkingVacancies: { name: 'Checking vacancies', about: 'Shortlist check, reading a document, topics of facts' },
  answers: { name: 'Answers', about: "Drafting, revising, finding a pasted form's questions" },
  recommended: ' (recommended)',
  paidBulk: {
    name: 'Allow paid bulk work',
    note: 'When this is on, the model reads each vacancy you shortlist to understand its requirements and score it better. Each check is one call on your key.',
  },
  dailyLimit: {
    name: 'Daily background call limit',
    today: (calls: number) => `${calls} background calls today`,
    note: '0 means no limit',
  },
  key: {
    none: (provider: string): KeyLine => ({
      tone: 'plain',
      text: `No key yet. Type your ${provider} key here. Sifty keeps it in the Sifty extension in this browser; it never reaches Sifty's server.`,
    }),
    'not-connected': (): KeyLine => ({
      tone: 'broken',
      lead: 'Your key is in the Sifty extension, but no Chrome with the extension has asked for work in the last minute.',
      text: 'Background work waits until Chrome is open on a computer.',
    }),
    working: (provider: string): KeyLine => ({ tone: 'ok', text: `Your ${provider} key works.` }),
    refused: (provider: string): KeyLine => ({
      tone: 'broken',
      lead: `${provider} refused your key.`,
      text: "Type a new key here; the Sifty extension's options show the provider's message.",
    }),
    waiting: (provider: string): KeyLine => ({
      tone: 'info',
      lead: `${provider} asked Sifty to slow down.`,
      text: 'Background work starts again within ten minutes; what you start yourself still runs.',
    }),
  } as Record<string, (provider: string) => KeyLine>,
}

type Part = 'provider' | 'models' | 'limits'

function Glyph({ tone }: { tone: Tone }) {
  return tone === 'broken' ? (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M10 3 2.5 16.5h15z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M10 8.5v3.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="10" cy="14.3" r=".95" fill="currentColor" />
    </svg>
  ) : (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10 9v5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="10" cy="6.4" r="1" fill="currentColor" />
    </svg>
  )
}

function KeySentence({ line }: { line: KeyLine }) {
  if (line.tone === 'plain' || line.tone === 'ok') {
    return (
      <p className={`key-line ${line.tone}`}>
        {line.tone === 'ok' && <span className="key-yes" aria-hidden="true">✓</span>}
        {line.text}
      </p>
    )
  }
  return (
    <div className={`key-msg ${line.tone}`} role="status">
      <Glyph tone={line.tone} />
      <p><span className="key-msg-title">{line.lead}</span> {line.text}</p>
    </div>
  )
}

export function AccountModelsPanel({ below = false }: { below?: boolean }) {
  const { state, load, save, saveLimit } = useAccountModels()
  if (state.status === 'loading') return <p className="muted">Loading…</p>
  if (state.status === 'offline') return <OfflineNotice />
  return <Loaded choice={state.choice} below={below} load={load} save={save} saveLimit={saveLimit} />
}

interface LoadedProps {
  choice: AccountChoice
  below: boolean
  load: () => Promise<void>
  save: (patch: AccountChoicePatch) => Promise<string | null>
  saveLimit: (text: string) => Promise<string | null>
}

function Loaded({ choice, below, load, save, saveLimit }: LoadedProps) {
  const extension = useExtension()
  const [refusal, setRefusal] = useState<{ part: Part; text: string } | null>(null)
  const [limit, setLimit] = useState(String(choice.dailyLimit))
  const [typed, setTyped] = useState('')
  const [checking, setChecking] = useState(false)
  const [answer, setAnswer] = useState<string | null>(null)

  useEffect(() => { setLimit(String(choice.dailyLimit)) }, [choice.dailyLimit])
  useEffect(() => { setAnswer(null) }, [choice.provider])

  const provider = choice.providers.find((p) => p.name === choice.provider)
  const label = provider?.label ?? ''
  const models = provider?.models ?? []
  const refusalFor = (part: Part) => (refusal?.part === part ? { kind: 'failure' as const, text: refusal.text } : null)

  async function change(part: Part, patch: AccountChoicePatch) {
    const text = await save(patch)
    setRefusal(text ? { part, text } : null)
  }

  async function commitLimit() {
    const text = await saveLimit(limit)
    setRefusal(text ? { part: 'limits', text } : null)
    setLimit(text ? String(choice.dailyLimit) : String(Number(limit.trim())))
  }

  async function submitKey(e: FormEvent) {
    e.preventDefault()
    const key = typed.trim()
    if (key === '' || !extension || extension.elsewhere || checking) return
    setTyped('')
    setChecking(true)
    const reply = await saveKey(extension, choice.provider, key)
    if (reply === null) await load()
    setAnswer(reply)
    setChecking(false)
  }

  const shown = answer ?? choice.keyState
  const sentence = SENTENCES.key[shown]
  const line = sentence ? sentence(label) : null
  const field = extension && !extension.elsewhere
  const cost = (name: string, pick: 'checkCost' | 'answersCost') => models.find((m) => m.name === name)?.[pick]
  const option = (recommend: boolean) => models.map((m) => ({
    value: m.name,
    label: recommend && m.recommended ? `${m.name}${SENTENCES.recommended}` : m.name,
  }))

  return (
    <div className="account-models">
      <SettingsHead title={SENTENCES.title} lead={SENTENCES.lead} below={below} />

      <Refusal note={refusalFor('provider')} />
      <Band title="Provider">
        <div className="band-row">
          <MenuButton
            label="Provider"
            value={choice.provider}
            options={choice.providers.map((p) => ({ value: p.name, label: p.label }))}
            placeholder={SENTENCES.notChosen}
            onChange={(name) => void change('provider', { provider: name })}
          />
        </div>
      </Band>

      <Band title="Your key">
        <div className="key-body">
          {provider === undefined ? (
            <p className="key-line">{SENTENCES.chooseFirst}</p>
          ) : (
            <>
              {checking ? (
                <p className="key-line" role="status"><span className="app-dot" aria-hidden="true" />{SENTENCES.checking}</p>
              ) : line && <KeySentence line={line} />}
              {extension === null && <p className="key-install">{SENTENCES.install}</p>}
              {extension?.elsewhere && <p className="key-install">{SENTENCES.elsewhere(window.location.origin)}</p>}
              {field && (
                <form className="key-form" autoComplete="off" onSubmit={(e) => void submitKey(e)}>
                  <input
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={SENTENCES.paste(label)}
                    aria-label={`Your ${label} key`}
                    value={typed}
                    disabled={checking}
                    onChange={(e) => setTyped(e.target.value)}
                  />
                  <button type="submit" className={shown === 'none' ? 'primary' : undefined} disabled={checking}>Save key</button>
                </form>
              )}
            </>
          )}
        </div>
      </Band>

      <Refusal note={refusalFor('models')} />
      <Band title="Models">
        <Row label={SENTENCES.checkingVacancies.name} small={SENTENCES.checkingVacancies.about} setting note={cost(choice.modelCheck, 'checkCost')}>
          <MenuButton
            mono
            label="Model for checking vacancies"
            value={choice.modelCheck}
            options={option(true)}
            placeholder={SENTENCES.notChosen}
            disabled={provider === undefined}
            onChange={(name) => void change('models', { modelCheck: name })}
          />
        </Row>
        <Row label={SENTENCES.answers.name} small={SENTENCES.answers.about} setting note={cost(choice.modelAnswers, 'answersCost')}>
          <MenuButton
            mono
            label="Model for answers"
            value={choice.modelAnswers}
            options={option(false)}
            placeholder={SENTENCES.notChosen}
            disabled={provider === undefined}
            onChange={(name) => void change('models', { modelAnswers: name })}
          />
        </Row>
      </Band>

      <Refusal note={refusalFor('limits')} />
      <Band title="Limits">
        <Row label={SENTENCES.paidBulk.name} setting note={SENTENCES.paidBulk.note}>
          <Switch on={choice.allowPaidBulk} label={SENTENCES.paidBulk.name} onChange={(on) => void change('limits', { allowPaidBulk: on })}>
            <span className="s-state">{choice.allowPaidBulk ? 'On' : 'Off'}</span>
          </Switch>
        </Row>
        <Row label={SENTENCES.dailyLimit.name} small={SENTENCES.dailyLimit.today(choice.todayCalls)} setting note={SENTENCES.dailyLimit.note}>
          <input
            type="text"
            inputMode="numeric"
            className="limit-input"
            aria-label={SENTENCES.dailyLimit.name}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            onBlur={() => void commitLimit()}
            onKeyDown={(e) => { if (e.key === 'Enter') void commitLimit() }}
          />
        </Row>
      </Band>
    </div>
  )
}
