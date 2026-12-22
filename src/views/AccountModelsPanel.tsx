import { useEffect, useState, type FormEvent } from 'react'
import { AccountChoice, AccountChoicePatch } from '../api/client.ts'
import { useAccountModels } from '../state/accountModels.ts'
import { adoptThisSifty, keptKey, saveKey, useExtension, wakeExtension } from '../state/extension.ts'
import { OfflineNotice } from './OfflineNotice.tsx'
import { MenuButton } from './MenuButton.tsx'
import { Broken } from './Broken.tsx'
import { Band, Row, SettingsHead, Switch } from './SettingsBand.tsx'

type KeyLine =
  | { tone: 'plain' | 'ok'; text: string }
  | { tone: 'broken' | 'info'; lead: string; text: string }

const SENTENCES = {
  title: 'Your models',
  lead: 'Sifty uses your own OpenAI or Anthropic key for your vacancy checks and answer drafts.',
  notChosen: 'Not chosen',
  chooseFirst: 'Choose a provider first, then type its key here.',
  checking: 'Checking your key…',
  install: 'Install the Sifty extension in Chrome on this computer to type your key here.',
  elsewhere: 'The Sifty extension is set to another Sifty address.',
  paste: (provider: string) => `Paste your ${provider} key`,
  checkingVacancies: { name: 'Checking vacancies', about: 'Shortlist check, reading a document, topics of facts' },
  answers: { name: 'Answers', about: "Drafting, revising, finding a pasted form's questions" },
  recommended: ' (recommended)',
  paidBulk: {
    name: 'Allow paid bulk work',
    note: 'When this is on, the model reads each vacancy you shortlist in advance, to understand its requirements and score it better. When it is off, it reads a shortlisted vacancy only when you open it or press Retry. Each check is one call on your key.',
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
    'not-kept': (): KeyLine => ({
      tone: 'broken',
      lead: 'The Sifty extension did not keep the key.',
      text: 'Save the key again.',
    }),
    older: (): KeyLine => ({
      tone: 'broken',
      lead: 'The Sifty extension did not keep the key.',
      text: 'It is older than this Sifty: update it, then save the key again.',
    }),
  } as Record<string, (provider: string) => KeyLine>,
}

type Part = 'provider' | 'models' | 'limits'

function KeySentence({ line }: { line: KeyLine }) {
  if (!('lead' in line)) {
    return (
      <p className={`key-line ${line.tone}`}>
        {line.tone === 'ok' && <span className="key-yes" aria-hidden="true">✓</span>}
        {line.text}
      </p>
    )
  }
  return <Broken tone={line.tone} title={line.lead} rest={' ' + line.text} />
}

export function AccountModelsPanel({ below = false }: { below?: boolean }) {
  const { state, save, saveLimit } = useAccountModels()
  if (state.status === 'loading') return <p className="muted">Loading…</p>
  if (state.status === 'offline') return <OfflineNotice />
  return <Loaded choice={state.choice} below={below} save={save} saveLimit={saveLimit} />
}

interface LoadedProps {
  choice: AccountChoice
  below: boolean
  save: (patch: AccountChoicePatch) => Promise<string | null>
  saveLimit: (text: string) => Promise<string | null>
}

function Loaded({ choice, below, save, saveLimit }: LoadedProps) {
  const extension = useExtension()
  const [refusal, setRefusal] = useState<{ part: Part; text: string } | null>(null)
  const [limit, setLimit] = useState(String(choice.dailyLimit))
  const [typed, setTyped] = useState('')
  const [checking, setChecking] = useState(false)
  const [answer, setAnswer] = useState<string | null>(null)
  const [adoptReply, setAdoptReply] = useState<string | null>(null)

  useEffect(() => { setLimit(String(choice.dailyLimit)) }, [choice.dailyLimit])
  useEffect(() => { setAnswer(null) }, [choice.provider])

  const provider = choice.providers.find((p) => p.name === choice.provider)
  const label = provider?.label ?? ''
  const models = provider?.models ?? []
  const refused = (part: Part) => refusal?.part === part && <Broken above title={refusal.text} />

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
    setChecking(true)
    wakeExtension(extension.id)
    const reply = await saveKey(extension, choice.provider, key)
    if (keptKey(reply)) setTyped('')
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

      {refused('provider')}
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
              {extension?.elsewhere && (
                <>
                  <p className="key-install">{adoptReply ?? SENTENCES.elsewhere}</p>
                  <button type="button" onClick={() => void adoptThisSifty(extension).then(setAdoptReply)}>Use this Sifty</button>
                </>
              )}
              {field && (
                <form className="key-form" autoComplete="off" onSubmit={(e) => void submitKey(e)}>
                  <input
                    type="text"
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

      {refused('models')}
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

      {refused('limits')}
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
