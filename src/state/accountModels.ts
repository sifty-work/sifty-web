import { useCallback, useEffect, useRef, useState } from 'react'
import { AccountChoice, AccountChoicePatch, getAccountModels, patchAccountModels } from '../api/client.ts'

export const LIMIT_REFUSED = 'The daily limit is a whole number, 0 or more.'
export const NOT_SAVED = 'Not saved. Try again.'

export type AccountModelsState =
  | { status: 'loading' }
  | { status: 'offline' }
  | { status: 'ok'; choice: AccountChoice }

export function limitRefusal(text: string): string | null {
  return /^\d+$/.test(text.trim()) && Number.isSafeInteger(Number(text)) ? null : LIMIT_REFUSED
}

export function useAccountModels() {
  const [state, setState] = useState<AccountModelsState>({ status: 'loading' })
  const saved = useRef<AccountChoice | null>(null)
  const chain = useRef<Promise<unknown>>(Promise.resolve())

  const show = useCallback((choice: AccountChoice) => {
    saved.current = choice
    setState({ status: 'ok', choice })
  }, [])

  const load = useCallback(async () => {
    try {
      show(await getAccountModels())
    } catch {
      setState((prev) => (prev.status === 'ok' ? prev : { status: 'offline' }))
    }
  }, [show])

  useEffect(() => { void load() }, [load])

  const save = useCallback((patch: AccountChoicePatch): Promise<string | null> => {
    const run = chain.current.then(async () => {
      try {
        show(await patchAccountModels(patch))
        return null
      } catch {
        return NOT_SAVED
      }
    })
    chain.current = run
    return run
  }, [show])

  const saveLimit = useCallback((text: string): Promise<string | null> => {
    const refusal = limitRefusal(text)
    if (refusal) return Promise.resolve(refusal)
    const value = Number(text.trim())
    if (value === saved.current?.dailyLimit) return Promise.resolve(null)
    return save({ dailyLimit: value })
  }, [save])

  return { state, load, save, saveLimit }
}
