import { useEffect, useState } from 'react'
import { getWebSearch, patchWebSearch, WebSearchResponse } from '../api/client.ts'
import { announce, failure } from '../state/messages.ts'
import { useSecrets } from '../state/secrets.ts'
import { KeyLine } from './ModelsPanel.tsx'

export function WebSearchPanel() {
  const [search, setSearch] = useState<WebSearchResponse | null>(null)
  const secrets = useSecrets()
  const run = (call: Promise<WebSearchResponse>) => call.then(setSearch).catch((e: unknown) => announce(failure(e, 'Could not use the web search settings'), 'web-search'))
  useEffect(() => { void run(getWebSearch()) }, [])

  if (!search) return <p className="muted">Loading…</p>
  return (
    <>
      <h1>Web search</h1>
      <p className="lead">The provider used to find employers' pages. With none, the employer search uses only the listing's link and the applicant tracking boards.</p>
      <section className="s-card">
        <table className="sites-table">
          <tbody>
            {search.providers.flatMap((p) => {
              const key = secrets.keys.find((k) => k.providers.includes(p.label))
              return [
                <tr key={p.name}>
                  <td>
                    <label>
                      <input type="radio" name="web-search" checked={search.provider === p.name} onChange={() => void run(patchWebSearch(p.name))} />
                      {' '}{p.label}{p.name === 'brave' && ' (recommended)'}
                    </label>
                  </td>
                  <td>{p.quotaLeft != null && `${p.quotaLeft} left`}</td>
                </tr>,
                key && (
                  <tr key={`${p.name}-key`}>
                    <td colSpan={2} className="key-cell">
                      <KeyLine view={key} provider={p.label} onSave={secrets.save} onRemove={secrets.remove} />
                    </td>
                  </tr>
                ),
              ]
            })}
          </tbody>
        </table>
      </section>
    </>
  )
}
