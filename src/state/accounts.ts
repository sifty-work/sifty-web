import { createContext, useCallback, useEffect, useState } from 'react'
import { type Account } from '../api/client.ts'
import { failure, type Note } from './messages.ts'

export const AdminContext = createContext(false)

export function useAccountList(read: () => Promise<Account[]>, onChanged: () => void) {
  const [rows, setRows] = useState<Account[] | null>(null)
  const [notes, setNotes] = useState<Record<number, Note>>({})
  const [loadNote, setLoadNote] = useState<Note | null>(null)

  const load = useCallback(async () => {
    try {
      setRows(await read())
      setLoadNote(null)
    } catch (err) {
      setLoadNote(failure(err))
    }
  }, [read])

  useEffect(() => { void load() }, [load])

  const act = useCallback(async (id: number, run: () => Promise<unknown>) => {
    setNotes({})
    try {
      await run()
    } catch (err) {
      setNotes({ [id]: failure(err) })
      return
    }
    await load()
    onChanged()
  }, [load, onChanged])

  return { rows, notes, loadNote, act }
}
