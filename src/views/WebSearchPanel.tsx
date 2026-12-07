import { useEffect, useState } from 'react'
import { getWebSearch, patchWebSearch, WebSearchResponse } from '../api/client.ts'
import { announce, failure } from '../state/messages.ts'
import { Band, Row, SettingsHead, Switch } from './SettingsBand.tsx'

type Provider = WebSearchResponse['providers'][number]

function note({ keySet, refusal }: Provider): string {
  if (!keySet) return 'Put its key in the server’s credential store to switch it on.'
  if (!refusal) return 'No refusals'
  const at = new Date(refusal.at)
  const date = `${at.getDate()} ${at.toLocaleString('en-US', { month: 'short' })} ${at.getFullYear()}`
  return `Last refusal ${date}: ${refusal.kind === 'key' ? 'key refused' : 'quota used up'}`
}

export function WebSearchPanel() {
  const [search, setSearch] = useState<WebSearchResponse | null>(null)
  const run = (call: Promise<WebSearchResponse>) => call.then(setSearch).catch((e: unknown) => announce(failure(e, 'Could not use the web search settings'), 'web-search'))
  useEffect(() => { void run(getWebSearch()) }, [])

  if (!search) return <p className="muted">Loading…</p>
  return (
    <div className="web-search">
      <SettingsHead title="Web search" lead="Sifty’s shared search keys find employers’ pages for accounts without their own search key. Keys are never shown." />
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
    </div>
  )
}
