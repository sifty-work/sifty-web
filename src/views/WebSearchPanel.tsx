import { useContext, useEffect, useState } from 'react'
import { getWebSearch, patchWebSearch, WebSearchResponse } from '../api/client.ts'
import { AdminContext } from '../state/accounts.ts'
import { adoptThisSifty, openExtensionOptions, useExtension, useExtensionNotice } from '../state/extension.ts'
import { announce, failure } from '../state/messages.ts'
import { searchKeyProvider, searchKeyState, useSearchKey } from '../state/searchKey.ts'
import { OfflineNotice } from './OfflineNotice.tsx'
import { Refusal } from './Refusal.tsx'
import { Band, Row, SettingsHead, Switch } from './SettingsBand.tsx'

type Provider = WebSearchResponse['providers'][number]

const SHARED_LEAD = 'Sifty’s shared search keys find employers’ pages for accounts without their own search key. Keys are never shown.'
const OWN_LEAD = 'Your own search key finds employers’ pages from your own browser. It stays in the Sifty extension; Sifty sees only its state.'

function note({ keySet, refusal }: Provider): string {
  if (!keySet) return 'Put its key in the server’s credential store to switch it on.'
  if (!refusal) return 'No refusals'
  const at = new Date(refusal.at)
  const date = `${at.getDate()} ${at.toLocaleString('en-US', { month: 'short' })} ${at.getFullYear()}`
  return `Last refusal ${date}: ${refusal.kind === 'key' ? 'key refused' : 'quota used up'}`
}

function OwnKey() {
  const key = useSearchKey()
  const extension = useExtension()
  const notice = useExtensionNotice(extension)
  const [problem, setProblem] = useState<string | null>(null)
  const [adoptError, setAdoptError] = useState<string | null>(null)

  if (key.status === 'loading') return <p className="muted">Loading…</p>
  if (key.status === 'offline') return <OfflineNotice />
  if (key.status === 'error') return <Refusal note={key.note} />

  const saved = key.key.state !== 'none'
  const tone = key.key.state === 'working' ? 'ok' : key.key.state === 'refused' || key.key.state === 'quota' ? 'attention' : undefined
  const ready = extension ? !extension.elsewhere : false
  return (
    <Band title="Your search key" note="Typed in the Sifty extension’s options and kept there.">
      <Row
        label="Key"
        small={saved ? searchKeyProvider(key.key) : undefined}
        note={<span className={tone}>{searchKeyState(key.key)}</span>}
      >
        <button
          type="button"
          disabled={!ready}
          onClick={() => { if (extension) void openExtensionOptions(extension).then(setProblem) }}
        >
          {saved ? 'Change your search key' : 'Add your search key'}
        </button>
      </Row>
      {extension === null && <p className="muted">Install the Sifty extension to add your search key.</p>}
      {extension?.elsewhere && (
        <Row label="Address" setting note={adoptError ?? notice ?? undefined}>
          <button type="button" onClick={() => void adoptThisSifty(extension).then(setAdoptError)}>Use this Sifty</button>
        </Row>
      )}
      <Refusal note={problem ? failure(problem) : null} />
    </Band>
  )
}

function SharedKeys() {
  const [search, setSearch] = useState<WebSearchResponse | null>(null)
  const run = (call: Promise<WebSearchResponse>) => call.then(setSearch).catch((e: unknown) => announce(failure(e, 'Could not use the web search settings'), 'web-search'))
  useEffect(() => { void run(getWebSearch()) }, [])

  if (!search) return <p className="muted">Loading…</p>
  return (
    <Band title="Use for shared search" note="Tried from the top. A provider is used only when its key is set and it is on.">
      {search.providers.map((p) => (
        <Row
          key={p.name}
          label={p.label}
          small={<span className={p.keySet ? 'key-set' : undefined}>{p.keySet ? 'Key set' : 'No key'}</span>}
          note={note(p)}
          setting
        >
          <Switch on={p.on} label={`Use ${p.label} for shared search`} disabled={!p.keySet} onChange={(on) => void run(patchWebSearch(p.name, on))}>
            <span className="s-state">{p.on ? 'On' : 'Off'}</span>
          </Switch>
        </Row>
      ))}
    </Band>
  )
}

export function WebSearchPanel() {
  const admin = useContext(AdminContext)
  return (
    <div className="web-search">
      <SettingsHead title="Web search" lead={admin ? SHARED_LEAD : OWN_LEAD} />
      <OwnKey />
      {admin && <SharedKeys />}
    </div>
  )
}
