import { useEffect, useState } from 'react'
import { FactSetting, getVacancyPage, patchVacancyPage, VacancyPageResponse } from '../api/client.ts'
import { announce, failure } from '../state/messages.ts'

export function VacancyPagePanel() {
  const [facts, setFacts] = useState<FactSetting[]>([])
  const run = (call: Promise<VacancyPageResponse>) => call.then((page) => setFacts(page.facts)).catch((e: unknown) => announce(failure(e, 'Could not use the vacancy page settings'), 'vacancy-page'))
  useEffect(() => { void run(getVacancyPage()) }, [])

  return (
    <>
      <h1>Vacancy page</h1>
      <p className="lead">Facts set to Only when stated are hidden on a vacancy that does not state them.</p>
      <section className="s-card">
        <table className="sites-table">
          <tbody>
            {facts.map((fact) => (
              <tr key={fact.name}>
                <td>{fact.name}</td>
                <td>
                  <select value={fact.onlyWhenStated ? 'stated' : 'always'} aria-label={`${fact.name} on the vacancy page`} onChange={(e) => void run(patchVacancyPage({ name: fact.name, onlyWhenStated: e.target.value === 'stated' }))}>
                    <option value="always">Always</option>
                    <option value="stated">Only when stated</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  )
}
