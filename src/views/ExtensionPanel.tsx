import { useState } from 'react'
import { adoptThisSifty, useExtension, useExtensionNotice } from '../state/extension.ts'
import { Band, Row, SettingsHead } from './SettingsBand.tsx'

export function ExtensionPanel() {
  const extension = useExtension()
  const notice = useExtensionNotice(extension)
  const [adoptError, setAdoptError] = useState<string | null>(null)
  const state = extension === undefined ? 'Looking for it…' : extension === null ? 'Not installed' : notice ?? 'Working'
  return (
    <>
      <SettingsHead title="Browser extension" lead="The Sifty extension in this browser fills and submits application forms." />
      <Band title="This browser">
        <Row label="State" setting note={state} />
        {extension?.elsewhere && <Row label="Address" setting note={adoptError ?? undefined}><button type="button" onClick={() => void adoptThisSifty(extension).then(setAdoptError)}>Use this Sifty</button></Row>}
        {extension?.version && <Row label="Version" setting note={extension.version} />}
      </Band>
    </>
  )
}
