import { createContext, createElement, type ReactNode, useCallback, useContext, useMemo, useState } from 'react'
import { getFlags } from '../api/client.ts'

type Flags = { flags: Record<string, boolean> | null; refresh: () => void }

export const FlagsContext = createContext<Flags>({ flags: null, refresh: () => {} })

export function FlagsProvider({ children }: { children: ReactNode }) {
  const [flags, setFlags] = useState<Record<string, boolean> | null>(null)
  const refresh = useCallback(() => { getFlags().then(setFlags, () => setFlags({})) }, [])
  const value = useMemo(() => ({ flags, refresh }), [flags, refresh])
  return createElement(FlagsContext.Provider, { value }, children)
}

export function useFlag(name: string): boolean | undefined {
  const { flags } = useContext(FlagsContext)
  return flags === null ? undefined : Object.hasOwn(flags, name) && flags[name] === true
}
