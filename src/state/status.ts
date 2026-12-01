import { useCallback, useEffect, useRef, useState } from 'react'
import { getStatus, RecoveredFile, StatusExtra } from '../api/client.ts'
import { usePoll } from './poll.ts'

export type StatusState =
  | { status: 'unknown' }
  | { status: 'ok'; data: StatusExtra }
  | { status: 'offline' }

export interface UseStatusResult {
  state: StatusState
  recovered: RecoveredFile[]
  extensionId: string | undefined
  pendingRequests: number
  refresh: () => Promise<void>
  applyStatus: (data: StatusExtra) => void
}

export function useStatus(onCatalogueChange: () => void): UseStatusResult {
  const [state, setState] = useState<StatusState>({ status: 'unknown' })
  const [recovered, setRecovered] = useState<RecoveredFile[]>([])
  const [extensionId, setExtensionId] = useState<string>()
  const [pendingRequests, setPendingRequests] = useState(0)
  const callbackRef = useRef(onCatalogueChange)
  const prevCatalogueRef = useRef<number | null>(null)

  useEffect(() => {
    callbackRef.current = onCatalogueChange
  })

  const applyStatus = useCallback((data: StatusExtra) => {
    if (prevCatalogueRef.current !== null && prevCatalogueRef.current !== data.catalogue) {
      callbackRef.current()
    }
    prevCatalogueRef.current = data.catalogue
    setState({ status: 'ok', data })
  }, [])

  const refresh = useCallback(async () => {
    try {
      const data = await getStatus()
      setRecovered(data.recovered)
      setExtensionId(data.extension_id)
      setPendingRequests(data.pendingRequests)
      applyStatus(data)
    } catch {
      setState({ status: 'offline' })
    }
  }, [applyStatus])

  usePoll(refresh, 5000)

  return { state, recovered, extensionId, pendingRequests, refresh, applyStatus }
}
