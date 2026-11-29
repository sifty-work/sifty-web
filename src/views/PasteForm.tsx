import { useState } from 'react'
import type { PastedQuestion } from '../api/client.ts'
import { useExtension } from '../state/extension.ts'
import { failure } from '../state/messages.ts'
import { Refusal } from './Refusal.tsx'

interface Props {
  employerUrl?: string
  onFind: (text: string) => Promise<PastedQuestion[] | string>
  onUse: (questions: PastedQuestion[]) => Promise<string | null>
}

export function PasteForm({ employerUrl, onFind, onUse }: Props) {
  const extension = useExtension()
  const [text, setText] = useState('')
  const [questions, setQuestions] = useState<PastedQuestion[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(call: () => Promise<string | null>) {
    setBusy(true)
    setError(await call())
    setBusy(false)
  }
  const find = () => run(async () => {
    const found = await onFind(text)
    if (typeof found === 'string') return found
    setQuestions(found)
    return null
  })
  const change = (i: number, patch: Partial<PastedQuestion>) =>
    setQuestions((prev) => prev && prev.map((q, j) => (j === i ? { ...q, ...patch } : q)))
  const usable = questions?.filter((q) => q.label.trim()) ?? []

  return (
    <section className="app-edit">
      <h2>Paste the form</h2>
      <p className="muted">
        Paste the text of the form copied from the employer’s page.
        {extension && ' With the extension, Fill with Sifty reads such a form directly on the open page.'}
        {employerUrl && (
          <a className="app-small" href={employerUrl} target="_blank" rel="noopener noreferrer">Open the employer’s page ↗</a>
        )}
      </p>
      <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="Why do you want to join? *" />
      <div className="app-field-actions">
        <button className="app-small" disabled={busy || !text.trim()} onClick={() => void find()}>Find questions</button>
      </div>
      {error && <Refusal note={failure(error)} />}
      {questions && (
        <>
          {questions.length === 0 && <p className="muted">No questions found. Add one below.</p>}
          {questions.map((q, i) => (
            <div key={i} className="app-checks">
              <input type="text" value={q.label} onChange={(e) => change(i, { label: e.target.value })} />
              <label>
                <input type="checkbox" checked={q.required} onChange={(e) => change(i, { required: e.target.checked })} /> Required
                {q.options.length > 0 && <small>{q.options.join(' · ')}</small>}
                <button className="app-small" onClick={() => setQuestions(questions.filter((_, j) => j !== i))}>Remove</button>
              </label>
            </div>
          ))}
          <div className="app-field-actions">
            <button className="app-small" onClick={() => setQuestions([...questions, { label: '', required: false, options: [] }])}>Add a question</button>
            <button className="app-small dark" disabled={busy || usable.length === 0} onClick={() => void run(() => onUse(usable))}>Use these questions</button>
          </div>
        </>
      )}
    </section>
  )
}
