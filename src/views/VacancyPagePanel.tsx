import { useEffect, useState } from 'react'
import { FactSetting, getVacancyPage, patchVacancyPage, VacancyPageResponse } from '../api/client.ts'
import { announce, failure } from '../state/messages.ts'
import { Band, Choice, Row, SettingsHead } from './SettingsBand.tsx'

export function VacancyPagePanel() {
  const [facts, setFacts] = useState<FactSetting[]>([])
  const run = (call: Promise<VacancyPageResponse>) => call.then((page) => setFacts(page.facts)).catch((e: unknown) => announce(failure(e, 'Could not use the vacancy page settings'), 'vacancy-page'))
  useEffect(() => { void run(getVacancyPage()) }, [])

  return (
    <>
      <SettingsHead title="Vacancy page" lead="Which facts the vacancy page shows." />
      <Band title="Facts" note="“Only when stated” hides a fact on vacancies that do not mention it, instead of showing “Not stated”.">
        {facts.map((fact) => (
          <Row key={fact.name} label={fact.name} setting>
            <Choice
              value={fact.onlyWhenStated ? 'stated' : 'always'}
              label={`${fact.name} on the vacancy page`}
              options={[{ value: 'always', label: 'Always' }, { value: 'stated', label: 'Only when stated' }]}
              onChange={(v) => void run(patchVacancyPage({ name: fact.name, onlyWhenStated: v === 'stated' }))}
            />
          </Row>
        ))}
      </Band>
    </>
  )
}
