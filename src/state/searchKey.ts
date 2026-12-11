import { useEffect, useState } from 'react'
import { getSearchKey, SearchKey, ServerError } from '../api/client.ts'
import { failure, type Note } from './messages.ts'

export type SearchKeyState =
  | { status: 'loading' }
  | { status: 'offline' }
  | { status: 'error'; note: Note }
  | { status: 'ok'; key: SearchKey }

const STATES: Record<string, string> = {
  none: 'No key',
  working: 'Working',
  refused: 'Refused',
  quota: 'Quota used up',
}

const PROVIDERS: Record<string, string> = {
  tavily: 'Tavily',
  firecrawl: 'Firecrawl',
}

export const searchKeyState = (key: SearchKey): string => STATES[key.state] ?? key.state

export const searchKeyProvider = (key: SearchKey): string => PROVIDERS[key.provider] ?? key.provider

export function useSearchKey(): SearchKeyState {
  const [state, setState] = useState<SearchKeyState>({ status: 'loading' })
  useEffect(() => {
    let live = true
    const load = () => {
      getSearchKey().then(
        (key) => { if (live) setState({ status: 'ok', key }) },
        (err: unknown) => { if (live) setState(err instanceof ServerError ? { status: 'error', note: failure(err, 'Could not read the search key') } : { status: 'offline' }) },
      )
    }
    load()
    window.addEventListener('focus', load)
    return () => {
      live = false
      window.removeEventListener('focus', load)
    }
  }, [])
  return state
}
