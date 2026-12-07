import { useState, type ClipboardEvent } from 'react'
import { useExtension } from '../state/extension.ts'
import { failure } from '../state/messages.ts'
import { Refusal } from './Refusal.tsx'

interface Props {
  employerUrl?: string
  onPaste: (text: string) => Promise<string | null>
}

export function PasteForm({ employerUrl, onPaste }: Props) {
  const extension = useExtension()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function paste(e: ClipboardEvent<HTMLTextAreaElement>) {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text')
    if (busy || !pasted.trim()) return
    setText(pasted)
    setBusy(true)
    setError(null)
    setError(await onPaste(pasted))
    setBusy(false)
  }

  return (
    <section className="app-edit">
      <h2>Paste the form</h2>
      <p className="muted">
        Paste the text of the form copied from the employer’s page. Sifty reads it as soon as you paste.
        {extension && ' With the extension, Fill with Sifty reads such a form directly on the open page.'}
        {employerUrl && (
          <a className="app-small" href={employerUrl} target="_blank" rel="noopener noreferrer">Open the employer’s page ↗</a>
        )}
      </p>
      <textarea rows={5} value={text} readOnly={busy} aria-busy={busy} aria-label="Paste the form" placeholder="Why do you want to join? *" onChange={(e) => setText(e.target.value)} onPaste={(e) => void paste(e)} />
      {busy && <p className="app-busy" role="status"><span className="app-dot" aria-hidden="true" />Finding questions…</p>}
      {error && <Refusal note={failure(error)} />}
    </section>
  )
}
