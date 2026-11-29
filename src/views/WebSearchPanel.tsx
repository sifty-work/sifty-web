import { useEffect, useState } from 'react'
import { getWebSearch, patchWebSearch, WebSearchResponse } from '../api/client.ts'
import { announce, failure } from '../state/messages.ts'
import { useSecrets } from '../state/secrets.ts'
import { KeyLine } from './ModelsPanel.tsx'
import { Band, Row, SettingsHead } from './SettingsBand.tsx'

export function WebSearchPanel() {
  const [search, setSearch] = useState<WebSearchResponse | null>(null)
  const secrets = useSecrets()
  const run = (call: Promise<WebSearchResponse>) => call.then(setSearch).catch((e: unknown) => announce(failure(e, 'Could not use the web search settings'), 'web-search'))
  useEffect(() => { void run(getWebSearch()) }, [])

  if (!search) return <p className="muted">Loading…</p>
  return (
    <>
      <SettingsHead title="Web search" lead="The provider used to find employers' pages. With none, the employer search uses only the listing's link and the applicant tracking boards." />
      <Band title="Provider" note="Sifty uses one at a time.">
        {search.providers.map((p) => {
          const key = secrets.keys.find((k) => k.providers.includes(p.label))
          return (
            <div key={p.name} className="band-provider">
              <Row
                label={p.label}
                small={p.name === 'brave' ? 'recommended' : undefined}
                note={p.quotaLeft != null && `${p.quotaLeft} left`}
              >
                <input
                  type="radio"
                  name="web-search"
                  aria-label={`Use ${p.label}`}
                  checked={search.provider === p.name}
                  onChange={() => void run(patchWebSearch(p.name))}
                />
              </Row>
              {key && (
                <div className="band-key">
                  <KeyLine view={key} provider={p.label} onSave={secrets.save} onRemove={secrets.remove} />
                </div>
              )}
            </div>
          )
        })}
      </Band>
    </>
  )
}
