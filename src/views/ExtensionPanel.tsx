import { useExtension, useExtensionNotice } from '../state/extension.ts'
import { Band, Row, SettingsHead } from './SettingsBand.tsx'

export function ExtensionPanel() {
  const extension = useExtension()
  const notice = useExtensionNotice(extension)
  const state = extension === undefined ? 'Looking for it…' : extension === null ? 'Not installed' : notice ?? 'Working'
  return (
    <>
      <SettingsHead title="Browser extension" lead="The Sifty extension in this browser fills and submits application forms." />
      <Band title="This browser">
        <Row label="State" setting note={state} />
        {extension?.version && <Row label="Version" setting note={extension.version} />}
      </Band>
    </>
  )
}
