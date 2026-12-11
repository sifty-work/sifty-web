import { useState, type ClipboardEvent } from 'react'
import { NO_QUESTIONS } from '../state/application.ts'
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
    const result = await onPaste(pasted)
    setError(result)
    if (result === null) setText('')
    setBusy(false)
  }

  return (
    <section className="app-paste" id="app-paste">
      <h2>Paste the form</h2>
      <p className="muted">
        Paste the text of the form copied from the employer’s page. Sifty reads it as soon as you paste.
        {extension && ' With the extension, Fill with Sifty reads such a form directly on the open page.'}
        {employerUrl && (
          <> <a className="app-link" href={employerUrl} target="_blank" rel="noopener noreferrer">Open the employer’s page ↗</a></>
        )}
      </p>
      <textarea rows={5} value={text} readOnly={busy} aria-busy={busy} aria-label="Paste the form" placeholder="Paste the form’s questions here" onChange={(e) => setText(e.target.value)} onPaste={(e) => void paste(e)} />
      {busy && <p className="app-busy" role="status"><span className="app-dot" aria-hidden="true" />Finding questions…</p>}
      {error === NO_QUESTIONS && (
        <div className="msg broken" role="alert">
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.75 17.75 16.5H2.25z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><path d="M10 8v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /><circle cx="10" cy="14.2" r="1" fill="currentColor" /></svg>
          <p><span className="t">{NO_QUESTIONS.slice(0, NO_QUESTIONS.indexOf('.') + 1)}</span>{NO_QUESTIONS.slice(NO_QUESTIONS.indexOf('.') + 1)}</p>
        </div>
      )}
      {error && error !== NO_QUESTIONS && <Refusal note={failure(error)} />}
    </section>
  )
}
