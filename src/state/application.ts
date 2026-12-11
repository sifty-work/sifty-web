import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import {
  addEmployerPage, deleteSaid, findPastedQuestions, getApplication, getModels, getSaid, markApplicationReady, OfflineError, patchApplicationField, patchModels, patchSaid, pickApplicationVersion,
  putApplicationEmail, removeApplicationField, retryApplication, reviseApplicationField, ServerError, submitPastedQuestions, UNREACHABLE_TEXT,
  type ApplicationField, type ApplicationView, type ProviderView, type ReviseRequest, type ReviseResponse, type SaidItem, type SaidPatch,
} from '../api/client.ts'
import { AdminContext } from './accounts.ts'
import { ExtensionIdContext, wakeExtension } from './extension.ts'
import { announce, describe, failure, retract } from './messages.ts'

export type ApplicationState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ok'; view: ApplicationView }

const POLL_MS = 3000

export const DIRECT_ACTION = 'Apply directly'
export const PASTE_ACTION = 'Paste the form'
export const NO_QUESTIONS = 'Sifty found no questions in this text. Paste the form\'s questions with their labels.'

export function useApplication(id: number) {
  const [state, setState] = useState<ApplicationState>({ status: 'loading' })
  const latest = useRef(0)
  const loaded = useRef(false)
  const extensionId = useContext(ExtensionIdContext)

  const reload = useCallback(async () => {
    const mine = ++latest.current
    try {
      const view = await getApplication(id)
      if (mine !== latest.current) return
      loaded.current = true
      setState({ status: 'ok', view })
      retract('application')
    } catch (err) {
      if (mine !== latest.current) return
      const message = err instanceof OfflineError ? UNREACHABLE_TEXT : describe(err, 'Could not load the application')
      if (loaded.current) announce(failure(message), 'application')
      else setState({ status: 'error', message })
    }
  }, [id])

  useEffect(() => {
    loaded.current = false
    setState({ status: 'loading' })
    void reload()
    return () => { latest.current++; retract('application') }
  }, [reload])

  const busy = state.status === 'ok' && (state.view.state === 'reading' || state.view.state === 'checking' || state.view.state === 'answering')
  useEffect(() => {
    if (!busy) return
    const timer = setTimeout(() => { void reload() }, POLL_MS)
    return () => clearTimeout(timer)
  }, [busy, state, reload])

  const retry = useCallback(async () => {
    wakeExtension(extensionId)
    try {
      const view = await retryApplication(id)
      latest.current++
      setState({ status: 'ok', view })
    } catch (err) {
      announce(failure(err instanceof ServerError ? err : null, 'Could not retry the preparation'), 'application')
    }
  }, [id, extensionId])

  const commit = useCallback(async (call: () => Promise<ApplicationView>, fallback: string): Promise<string | null> => {
    try {
      const view = await call()
      latest.current++
      setState({ status: 'ok', view })
      return null
    } catch (err) {
      if (err instanceof ServerError) {
        void reload()
        return err.message
      }
      return errorText(err, fallback)
    }
  }, [reload])

  const save = useCallback((field: string, values: string[], revision: number) =>
    commit(() => patchApplicationField(id, field, values, revision), 'Could not save'), [id, commit])

  const pick = useCallback((field: string, version: number, revision: number) =>
    commit(() => pickApplicationVersion(id, field, version, revision), 'Could not switch the version'), [id, commit])

  const keepEmail = useCallback((address: string) =>
    commit(() => putApplicationEmail(id, address), 'Could not save the address'), [id, commit])

  const linkPage = useCallback((address: string) =>
    commit(() => addEmployerPage(id, address), 'Could not add the page'), [id, commit])

  const mark = useCallback((field: string, ready: boolean, revision: number) =>
    commit(() => markApplicationReady(id, field, ready, revision), 'Could not mark the answer'), [id, commit])

  const revise = useCallback(async (field: string, req: ReviseRequest): Promise<ReviseResponse | string> => {
    wakeExtension(extensionId)
    try {
      const reply = await reviseApplicationField(id, field, req)
      latest.current++
      setState((prev) => prev.status === 'ok' ? { status: 'ok', view: withField(prev.view, reply.field) } : prev)
      return reply
    } catch (err) {
      if (err instanceof ServerError) {
        void reload()
        return err.message
      }
      return errorText(err, 'The model could not answer')
    }
  }, [id, reload, extensionId])

  const paste = useCallback(async (text: string): Promise<string | null> => {
    let found
    wakeExtension(extensionId)
    try {
      found = await findPastedQuestions(id, text)
    } catch (err) {
      return err instanceof ServerError ? err.message : errorText(err, 'Could not read the form')
    }
    if (found.length === 0) return NO_QUESTIONS
    return commit(() => submitPastedQuestions(id, found), 'Could not use the questions')
  }, [id, commit, extensionId])

  const remove = useCallback((key: string) =>
    commit(() => removeApplicationField(id, key), 'Could not remove the question'), [id, commit])

  return { state, retry, save, pick, mark, revise, paste, remove, keepEmail, linkPage }
}

const errorText = (err: unknown, fallback: string) =>
  err instanceof OfflineError ? UNREACHABLE_TEXT : describe(err, fallback)

function withField(view: ApplicationView, field: ApplicationField): ApplicationView {
  return { ...view, fields: view.fields.map((f) => (f.key === field.key ? field : f)) }
}

export function useFacts(id: number) {
  const [items, setItems] = useState<SaidItem[]>([])
  const [loaded, setLoaded] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    setLoaded(false)
    getSaid('proposed,kept', id)
      .then((r) => { if (current) { setItems(r.items); setLoaded(true) } })
      .catch((err) => { if (current) { setRefusal(errorText(err, 'Could not load the facts')); setLoaded(true) } })
    return () => { current = false }
  }, [id])

  const add = useCallback((more: SaidItem[]) => {
    if (more.length === 0) return
    setItems((prev) => [...more, ...prev.filter((p) => !more.some((m) => m.id === p.id))])
  }, [])

  const remove = useCallback(async (said: number) => {
    try {
      await deleteSaid(said)
      setItems((prev) => prev.filter((p) => p.id !== said))
      setRefusal(null)
    } catch (err) {
      setRefusal(errorText(err, 'Could not delete'))
    }
  }, [])

  const change = useCallback(async (said: number, patch: SaidPatch) => {
    try {
      await patchSaid(said, patch)
      setItems((prev) => prev
        .filter((p) => p.id !== said || patch.state !== 'dismissed')
        .map((p) => (p.id === said ? { ...p, state: patch.state ?? p.state, text: patch.text ?? p.text } : p)))
      setRefusal(null)
      return true
    } catch (err) {
      setRefusal(errorText(err, 'Could not save'))
      return false
    }
  }, [])

  return { items, loaded, refusal, add, remove, change }
}

export interface Rewriting {
  provider: string
  choices: ProviderView[]
}

export function useRewriting() {
  const admin = useContext(AdminContext)
  const [rewriting, setRewriting] = useState<Rewriting | null>(null)

  const apply = useCallback((models: Awaited<ReturnType<typeof getModels>>) => {
    const work = models.work.find((w) => w.kind === 'rewriting')
    setRewriting(work ? {
      provider: work.provider,
      choices: work.choices.flatMap((name) => models.providers.filter((p) => p.name === name)),
    } : null)
  }, [])

  useEffect(() => {
    if (!admin) return
    let current = true
    getModels().then((models) => { if (current) apply(models) }, () => { if (current) setRewriting(null) })
    return () => { current = false }
  }, [apply, admin])

  const choose = useCallback(async (name: string): Promise<string | null> => {
    try {
      apply(await patchModels({ work: { rewriting: name } }))
      return null
    } catch (err) {
      return errorText(err, 'Could not change the model')
    }
  }, [apply])

  return { rewriting, choose }
}
