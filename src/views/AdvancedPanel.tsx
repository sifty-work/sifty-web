import { useEffect, useState } from 'react'
import { getSettingsFile, putSettingsFile, SettingsFile } from '../api/client.ts'
import { announce, failure, type Note } from '../state/messages.ts'
import { Refusal } from './Refusal.tsx'
import { Band, SettingsHead } from './SettingsBand.tsx'

export function AdvancedPanel() {
  const [file, setFile] = useState<SettingsFile | null>(null)
  const [draft, setDraft] = useState('')
  const [note, setNote] = useState<Note | null>(null)
  const [saving, setSaving] = useState(false)
  const take = (got: SettingsFile) => { setFile(got); setDraft(got.text); setNote(null) }
  const read = () => getSettingsFile().then(take).catch((e: unknown) => announce(failure(e, 'Could not read the settings file'), 'settings-file'))
  const save = async () => {
    setSaving(true)
    try { take(await putSettingsFile(draft)); announce({ kind: 'report', text: 'Settings saved.' }, 'settings-file') }
    catch (e: unknown) { setNote(failure(e, 'Could not save the settings file')) }
    finally { setSaving(false) }
  }
  useEffect(() => { void read() }, [])

  if (!file) return <p className="muted">Loading…</p>
  return (
    <>
      <SettingsHead title="Settings file" lead="The settings file as it is on disk. A save is checked first; a text that is not valid is not written." />
      <Band title="File" note={`Each save keeps a copy in ${file.backups}; the last ten are kept.`}>
        <textarea className="settings-file" aria-label="Settings file" spellCheck={false} value={draft} onChange={(e) => setDraft(e.target.value)} />
        <div className="settings-file-actions">
          <button className="primary" disabled={draft === file.text || saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save'}</button>
          <button disabled={saving} onClick={() => void read()}>Revert</button>
        </div>
        <Refusal note={note} />
        {file.ignored && <p className="muted">{file.ignored}</p>}
      </Band>
    </>
  )
}
