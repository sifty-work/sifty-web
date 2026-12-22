import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  countActiveFilters,
  addExclusion,
  deleteVacancy,
  FitMark,
  getProfile,
  getVacancy,
  listSources,
  markSeen,
  postDecision,
  postLocate,
  postShortlistCheckRetry,
  postSkillsDecision,
  ServerError,
  SkillAnswer,
  VacancyCounts,
  type DecisionRequest,
  type DismissReason,
  type ProfileDetailResp,
  VacancyRow as VacancyRowData,
  VacancyView,
} from '../api/client.ts'
import { installActionShortcuts, installNavShortcuts } from '../keyboard.ts'
import { showApplying } from '../state/arrival.ts'
import { ExtensionIdContext, wakeExtension } from '../state/extension.ts'
import { ReturnedRow, SessionDecision } from '../state/decisions.ts'
import { announce, failure, retract, type Note, silent } from '../state/messages.ts'
import { rememberSwipe, swipedBefore, useViewRefresh, useVacancies } from '../state/vacancies.ts'
import { DeleteConfirmDialog } from './Dialogs.tsx'
import { FilterPanel } from './FilterPanel.tsx'
import { Icon } from './Icon.tsx'
import { ListResizer, useListWidth } from './ListResizer.tsx'
import { Refusal } from './Refusal.tsx'
import { SearchField } from './SearchField.tsx'
import { PhoneVacancy } from './PhoneVacancy.tsx'
import { Sheet } from './Sheet.tsx'
import { type SwipeSide, useSwipe } from './Swipe.tsx'
import { decisionOf, type MarkedDecision, predicted } from './ReasonChecks.tsx'
import { ACTIONS } from './ActionButton.tsx'
import { VacancyPage } from './VacancyPage.tsx'
import type { Move } from './ApplicationSteps.tsx'
import { VacancyRow } from './VacancyRow.tsx'

const SERVER_DOWN = 'Sifty server is not responding. Retrying…'
const SERVER_DOWN_NOTE: Note = { kind: 'failure', text: SERVER_DOWN }
const NOT_FOR_ME = 'Not for me'

type ActiveDialog =
  | { kind: 'none' }
  | { kind: 'delete'; title: string; company: string }

function findNextUndecided(
  currentId: number,
  list: VacancyRowData[],
  decisions: Map<number, SessionDecision>,
): number | null {
  if (list.length === 0) return null
  const idx = list.findIndex((r) => r.id === currentId)
  if (idx === -1) return null
  for (let i = idx + 1; i < list.length; i++) {
    if (!decisions.has(list[i].id)) return list[i].id
  }
  for (let i = 0; i < idx; i++) {
    if (!decisions.has(list[i].id)) return list[i].id
  }
  return null
}

interface Props {
  stage: string
  reloadTrigger?: number
  onCounts?: (counts: VacancyCounts) => void
  mainTab?: string
  archiveTab?: string
  onArchiveTab?: (tab: string) => void
  profile?: number | null
  switchedFrom?: (profile: number) => boolean
  wantedId?: number | null
  applyId?: number | null
  onApplyHandled?: () => void
  onOpenRole?: (id: number, stage: string) => void
  onWantedHandled?: () => void
  view?: 'list' | 'vacancy' | 'hidden'
  onOpened?: () => void
  nextCollection?: string | null
  onPosition?: (text: string | null) => void
  onEditProfile?: () => void
}

export function InboxList({
  stage,
  reloadTrigger,
  onCounts,
  mainTab,
  archiveTab,
  onArchiveTab,
  profile: profileProp,
  switchedFrom,
  wantedId,
  applyId,
  onApplyHandled,
  onOpenRole,
  onWantedHandled,
  view,
  onOpened,
  nextCollection = null,
  onPosition,
  onEditProfile,
}: Props) {
  const extensionId = useContext(ExtensionIdContext)
  const [blockCount, setBlockCount] = useState(0)
  const {
    state, query, setQuery, filters, setFilters, unread, setUnread, sort, setSort, resetAll, loadMore, loadingMore,
  } = useVacancies(
    stage,
    (reloadTrigger ?? 0) + blockCount,
    profileProp ?? null,
  )

  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [seenInSession, setSeenInSession] = useState<ReadonlySet<number>>(new Set())
  const [panelOpen, setPanelOpen] = useState(false)
  const [allSources, setAllSources] = useState<{ key: string; name: string }[]>([])

  const heldRowDataRef = useRef<VacancyRowData | null>(null)
  const [heldRowId, setHeldRowId] = useState<number | null>(null)
  const [pageView, setPageView] = useState<VacancyView | null>(null)
  const lastViewRef = useRef<VacancyView | null>(null)
  if (pageView) lastViewRef.current = pageView
  const shownView = pageView ?? (selectedId !== null ? lastViewRef.current : null)
  const detailRef = useRef<HTMLElement>(null)
  useLayoutEffect(() => { if (pageView) detailRef.current?.scrollTo(0, 0) }, [pageView?.id])
  const [pageError, setPageError] = useState<Note | null>(null)
  const [listWidth, setListWidth] = useListWidth()
  const [sessionDecisions, setSessionDecisions] = useState<Map<number, SessionDecision>>(new Map())
  const [returnedRows, setReturnedRows] = useState<Map<number, ReturnedRow>>(new Map())
  const [rowFitUpdates, setRowFitUpdates] = useState<Map<number, FitMark>>(new Map())
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>({ kind: 'none' })
  const [reasonsOpen, setReasonsOpen] = useState(false)
  const [tickState, setTickState] = useState<{ id: number; codes: string[] } | null>(null)
  const [openedIds, setOpenedIds] = useState<Set<number>>(new Set())
  const [applyingId, setApplyingId] = useState<number | null>(null)
  const [pageDismiss, setPageDismiss] = useState<{ profile: number; row: VacancyRowData; from: DecisionRequest['from']; to: DecisionRequest['to'] } | null>(null)
  const [deleteDialogSaving, setDeleteDialogSaving] = useState(false)
  const [deleteDialogNote, setDeleteDialogNote] = useState<Note | null>(null)
  const [profileDetail, setProfileDetail] = useState<ProfileDetailResp | null>(null)

  const dialogOpen = activeDialog.kind !== 'none'
  const profile = state.status === 'ok' ? state.profile : null
  const mountedRef = useRef(true)
  const notForMeShownRef = useRef(false)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (notForMeShownRef.current) retract('swipe')
    }
  }, [])
  const rows = useMemo(() => (state.status === 'ok' ? state.rows : []), [state])
  const counts = state.status === 'ok' ? state.counts : null
  const empty = state.status === 'ok' ? state.empty : ''
  const total = state.status === 'ok' ? state.total : 0
  const matching = state.status === 'ok' ? state.matching : 0
  const hasMore = rows.length < matching
  const more = Math.max(0, matching - rows.length)
  const sourceCounts = state.status === 'ok' ? state.sourceCounts : []
  const loading = state.status === 'loading'
  const listNote = useMemo<Note | null>(
    () => (state.status === 'offline' ? SERVER_DOWN_NOTE : state.status === 'error' ? failure(state.message) : null),
    [state],
  )

  const activeFilterCount = countActiveFilters(mainTab === 'archive' ? { ...filters, includeUnlisted: false } : filters)

  useEffect(() => {
    void listSources().then((resp) => {
      setAllSources(resp.sources.map((s) => ({ key: s.key, name: s.name })))
    }).catch(silent('the source filter list is optional: the filter stays empty'))
  }, [])

  useEffect(() => {
    if (profileProp == null) { setProfileDetail(null); return }
    void getProfile(profileProp).then(setProfileDetail).catch(silent('profile detail is optional for the empty state'))
  }, [profileProp])

  useEffect(() => {
    setReturnedRows(new Map())
  }, [stage, query, filters, unread, sort, profileProp, reloadTrigger, blockCount])

  useEffect(() => {
    if (!unread) {
      heldRowDataRef.current = null
      setHeldRowId(null)
    }
  }, [unread])

  const displayRows = useMemo<VacancyRowData[]>(() => {
    const serverIds = new Set(rows.map((r) => r.id))
    const result: VacancyRowData[] = [...rows]
    if (stage === 'inbox') {
      const placed = new Map<number, ReturnedRow>(returnedRows)
      for (const [id, dec] of sessionDecisions) placed.set(id, dec)
      const ordered = Array.from(placed.values()).sort((a, b) => a.idx - b.idx)
      for (const item of ordered) {
        if (!serverIds.has(item.row.id)) {
          const pos = Math.min(item.idx, result.length)
          result.splice(pos, 0, item.row)
        }
      }
    }

    if (unread && heldRowId !== null && heldRowDataRef.current !== null && !serverIds.has(heldRowId)) {
      result.push(heldRowDataRef.current)
    }
    return result
  }, [rows, sessionDecisions, returnedRows, stage, unread, heldRowId])

  const gone = useMemo<ReadonlySet<number>>(() => {
    const ids = new Set<number>()
    if (stage === 'inbox') for (const id of sessionDecisions.keys()) ids.add(id)
    if (unread) for (const id of seenInSession) ids.add(id)
    return ids
  }, [sessionDecisions, seenInSession, stage, unread])

  const dismissedThisSession = useMemo(
    () => Array.from(sessionDecisions.values()).filter((d) => d.to === 'dismissed').length,
    [sessionDecisions],
  )

  useEffect(() => {
    if (counts !== null) onCounts?.(counts)
  }, [counts, onCounts])

  const selectedIdRef = useRef<number | null>(null)
  selectedIdRef.current = selectedId

  const openRow = useCallback(
    (id: number) => {
      if (selectedIdRef.current !== id) setApplyingId(null)
      selectedIdRef.current = id
      setSelectedId(id)
      setPageView(null)
      setPageError(null)
      retract('vacancy-action')
      void getVacancy(id, profile)
        .then((v) => {
          if (selectedIdRef.current === id) setPageView(v)
        })
        .catch((err: unknown) => {
          if (selectedIdRef.current !== id) return
          setPageError(failure(err, 'Could not load vacancy'))
        })
    },
    [profile],
  )

  const keepIfOpen = (v: VacancyView) => setPageView((cur) => (cur?.id === v.id ? v : cur))
  const reloadOpen = useCallback(
    async (id: number) => {
      try {
        const v = await getVacancy(id, profile)
        keepIfOpen(v)
      } catch {
        silent('the refresh retries on the next visit: the open page keeps what it shows')()
      }
    },
    [profile],
  )
  useViewRefresh(pageView, reloadOpen)

  const awaitedCheckId = pageView?.check?.active ? pageView.id : null
  useEffect(() => {
    if (awaitedCheckId !== null) wakeExtension(extensionId)
  }, [awaitedCheckId, extensionId])

  const openedByIdRef = useRef<number | null>(null)
  const movingRef = useRef(false)

  const selectRow = useCallback(
    (id: number) => {
      openedByIdRef.current = null
      const row = rows.find((r) => r.id === id)
      const isUnread = row ? row.unread && !seenInSession.has(id) : false
      if (isUnread) {
        setSeenInSession((prev) => new Set([...prev, id]))
        void markSeen(id).catch(silent('the read mark is bookkeeping: the role stays unread until the next visit'))
      }

      if (unread) {
        const rowData = row ?? (heldRowDataRef.current?.id === id ? heldRowDataRef.current : null)
        heldRowDataRef.current = rowData
        setHeldRowId(id)
      }
      openRow(id)
    },
    [rows, seenInSession, unread, openRow],
  )

  function holdUnread(row: VacancyRowData) {
    if (!unread) return
    heldRowDataRef.current = row
    setHeldRowId(row.id)
  }

  function releaseHeld(id: number) {
    if (heldRowDataRef.current?.id !== id) return
    heldRowDataRef.current = null
    setHeldRowId(null)
  }

  const goneRef = useRef<ReadonlySet<number>>(new Set())
  const onwardRef = useRef<{ before: ReadonlySet<number>; started: boolean } | null>(null)
  const goneLatest = useRef(gone)
  const undoRef = useRef<(of: number, id: number, from: DecisionRequest['from'], to: DecisionRequest['to'], row?: VacancyRowData) => Promise<void>>(async () => undefined)
  const [hint, setHint] = useState(() => ({ left: !swipedBefore('left'), right: !swipedBefore('right') }))
  goneLatest.current = gone

  useEffect(() => {
    goneRef.current = new Set()
  }, [rows])

  useEffect(() => {
    if (loading || listNote || (view && (view !== 'vacancy' || selectedId === null))) return
    if (selectedId !== null && (displayRows.some((r) => r.id === selectedId) || selectedId === openedByIdRef.current)) return
    const first = displayRows.find((r) => !goneRef.current.has(r.id))
    if (first) {
      openRow(first.id)
    } else if (selectedId !== null && displayRows.length === 0) {
      setSelectedId(null)
      setPageView(null)
    }
  }, [loading, listNote, selectedId, displayRows, openRow, view])

  useEffect(() => {
    if (wantedId == null || loading || listNote) return
    if (displayRows.some((r) => r.id === wantedId)) {
      selectRow(wantedId)
    } else {
      openRow(wantedId)
      openedByIdRef.current = wantedId
    }
    onWantedHandled?.()
  }, [wantedId, loading, listNote, displayRows, selectRow, openRow, onWantedHandled])

  useEffect(() => {
    showApplying(applyingId)
  }, [applyingId])

  const selectAfterRemoval = useCallback(
    (gone: (row: VacancyRowData) => boolean) => {
      const idx = displayRows.findIndex(gone)
      goneRef.current = new Set([...goneRef.current, ...displayRows.filter(gone).map((r) => r.id)])
      const stays = (r: VacancyRowData) => !gone(r) && !goneRef.current.has(r.id)
      const next =
        displayRows.slice(idx + 1).find(stays) ??
        displayRows.slice(0, Math.max(idx, 0)).reverse().find(stays) ??
        null
      if (next) {
        selectRow(next.id)
      } else {
        setSelectedId(null)
        setPageView(null)
      }
    },
    [displayRows, selectRow],
  )

  const handleActionRef = useRef<(key: string, how?: { marked?: MarkedDecision }) => void>(() => {})

  async function handleUndoDecision(undoId = pageView?.id) {
    if (undoId === undefined || profile === null) return
    const decision = sessionDecisions.get(undoId)
    if (!decision) return
    const id = decision.row.id
    const back = pageView?.id === id ? pageView.actions?.find((a) => a.key === 'inbox' || a.key === 'restore') : undefined
    retract('vacancy-action')
    try {
      const { counts: newCounts } = await postDecision(id, {
        profile,
        from: decision.to,
        to: back?.to ?? decision.from,
        includeUnlisted: filters.includeUnlisted,
      })
      if (switchedFrom?.(profile)) return
      onCounts?.(newCounts)
      if (!rows.some((r) => r.id === id)) {
        setReturnedRows((prev) => new Map(prev).set(id, { row: decision.row, idx: decision.idx }))
      }
      setSessionDecisions((prev) => {
        const next = new Map(prev)
        next.delete(id)
        return next
      })
      if (selectedIdRef.current === id) openRow(id)
    } catch (err) {
      announce(failure(err instanceof ServerError ? err : null, 'Could not undo decision'), 'vacancy-action')
    }
  }

  async function move(key: Move | 'dismiss', reason?: string, ticks?: readonly string[]) {
    if (movingRef.current || !pageView || profile === null) return
    movingRef.current = true
    const { id, stage: from } = pageView
    const action = pageView.actions?.find((a) => a.key === key)
    const marked = ticks && action?.marks ? decisionOf(action.marks, ticks) : undefined
    try {
      let row: VacancyRowData | undefined
      if (key === 'confirm') await postDecision(id, { profile, from: 'applied', to: 'applied', includeUnlisted: filters.includeUnlisted })
      else row = await handleAction(key, reason, undefined, { stay: true, marked })
      const fresh = await getVacancy(id, profile)
      keepIfOpen(fresh)
      if (key === 'dismiss' && row && action?.to && fresh.stage === action.to) setPageDismiss({ profile, row, from, to: action.to })
    } catch (err) {
      announce(failure(err instanceof ServerError ? err : null, 'Could not update the vacancy'), 'vacancy-action')
    } finally {
      movingRef.current = false
    }
  }

  async function reverse(of: number, id: number, from: DecisionRequest['from'], to: DecisionRequest['to'], then: () => void | Promise<void>) {
    try {
      const { counts: newCounts } = await postDecision(id, { profile: of, from: to, to: from, includeUnlisted: filters.includeUnlisted })
      setBlockCount((n) => n + 1)
      if (switchedFrom?.(of)) return
      onCounts?.(newCounts)
      openedByIdRef.current = id
      await then()
    } catch (err) {
      announce(failure(err instanceof ServerError ? err : null, 'Could not undo decision'), 'vacancy-action')
    }
  }

  async function undoPageDismiss() {
    if (movingRef.current || !pageView || pageDismiss?.row.id !== pageView.id || pageDismiss.profile !== profile) return
    movingRef.current = true
    const { row, from, to } = pageDismiss
    const id = row.id
    retract('vacancy-action')
    try {
      await reverse(profile, id, from, to, async () => {
        setPageDismiss(null)
        if (selectedIdRef.current === id) holdUnread(row)
        keepIfOpen(await getVacancy(id, profile))
      })
    } finally {
      movingRef.current = false
    }
  }

  async function handleAction(key: string, reason?: string, said?: string, how: { stay?: boolean; marked?: MarkedDecision } = {}): Promise<VacancyRowData | undefined> {
    if (!pageView || profile === null) return
    const company = pageView.company
    retract('vacancy-action')

    if (key === 'block') {
      try {
        await addExclusion('company', pageView.company)
        setBlockCount((n) => n + 1)
        selectAfterRemoval((r) => r.company === pageView.company)
      } catch (err) {
        announce(failure(err instanceof ServerError ? err : null, 'Could not block company'), 'vacancy-action')
      }
      return
    }

    const action = pageView.actions?.find((a) => a.key === key)
    if (!action) return

    if (key === 'apply') {
      if (!action.url) {
        announce(failure(action.message ?? 'No valid employer or original listing URL is available.'), 'vacancy-action')
      } else {
        const opened = window.open(action.url, '_blank')
        if (opened) {
          opened.opener = null
          setOpenedIds((prev) => new Set(prev).add(pageView.id))
        } else {
          announce(failure('The application page was blocked. Allow popups and try again.'), 'vacancy-action')
        }
      }
      return
    }

    if (action.reasons?.length && !action.marks && reason === undefined) {
      setReasonsOpen(true)
      return
    }

    if (action.confirm === 'delete') {
      setDeleteDialogSaving(false)
      setDeleteDialogNote(null)
      setActiveDialog({ kind: 'delete', title: pageView.title, company: pageView.company })
      return
    }

    const to = action.to
    if (!to) return
    const { id, stage: from } = pageView
    const stays = from === 'inbox' && (to === 'shortlist' || to === 'dismissed')
    const notForMeMove = from === 'shortlist' && to === 'dismissed'
    const report = said ?? (notForMeMove && !how.stay ? NOT_FOR_ME : undefined)
    const held = heldRowDataRef.current?.id === id ? heldRowDataRef.current : null
    const listed = displayRows.some((r) => r.id === id)
    const openedBefore = openedByIdRef.current
    const forget = () => setSessionDecisions((prev) => new Map([...prev].filter(([k]) => k !== id)))
    const originalRow = rows.find((r) => r.id === id) ?? {
      id,
      company: pageView.company,
      title: pageView.title,
      location: pageView.location,
      locationFull: pageView.locationFull,
      published: pageView.published,
      unread: pageView.unread,
      stage: from,
      fit: pageView.fit,
    }
    if (stays) {
      const idx = displayRows.findIndex((r) => r.id === id)
      const nextDecisions = new Map(sessionDecisions)
      nextDecisions.set(id, { row: originalRow, from, to, idx: idx >= 0 ? idx : displayRows.length })
      setSessionDecisions(nextDecisions)
      const below = idx >= 0 ? displayRows.slice(idx + 1).find((r) => !nextDecisions.has(r.id)) : undefined
      const nextId = below?.id ?? (view && more > 0 ? null : findNextUndecided(id, displayRows, nextDecisions))
      if (nextId !== null) {
        selectRow(nextId)
      } else {
        setSelectedId(null)
        setPageView(null)
      }
    } else if (how.stay) {
      openedByIdRef.current = id
    } else {
      selectAfterRemoval((r) => r.id === id)
    }

    if (to === 'shortlist') wakeExtension(extensionId)
    try {
      const saved = await postDecision(id, { profile, from, to, reason: reason as DismissReason | undefined, includeUnlisted: filters.includeUnlisted, ...how.marked })
      if (switchedFrom?.(profile)) return originalRow
      onCounts?.(saved.counts)
      if (notForMeMove) releaseHeld(id)
      if (report && (mountedRef.current || !notForMeMove)) {
        notForMeShownRef.current = notForMeMove
        const undo = { label: 'Undo', onClick: () => void undoRef.current(profile, id, from, to, notForMeMove ? originalRow : undefined) }
        announce({ kind: 'report', text: `${report} · ${company}` }, 'swipe', undo, notForMeMove && !view ? 'bottom-center' : undefined)
      }
      if (stays && view && more > 0 && !displayRows.slice(displayRows.findIndex((r) => r.id === id) + 1).some((r) => r.id !== id && !sessionDecisions.has(r.id))) loadOnward()
      if (!stays) {
        forget()
        setBlockCount((n) => n + 1)
      }
      return originalRow
    } catch (err) {
      if (how.stay) {
        openedByIdRef.current = openedBefore
        announce(failure(err instanceof ServerError ? err : null, 'Could not save decision'), 'vacancy-action')
        return
      }
      if (stays) forget()
      else goneRef.current = new Set([...goneRef.current].filter((g) => g !== id))
      setActiveDialog({ kind: 'none' })
      setReasonsOpen(false)
      if (notForMeMove && held) heldRowDataRef.current = held
      selectRow(id)
      if (!listed) openedByIdRef.current = id
      announce(failure(err instanceof ServerError ? err : null, 'Could not save decision'), 'vacancy-action')
    }
  }

  async function undoSwipe(of: number, id: number, from: DecisionRequest['from'], to: DecisionRequest['to'], row?: VacancyRowData) {
    retract('swipe')
    if (sessionDecisions.has(id)) {
      await handleUndoDecision(id)
      selectRow(id)
      return
    }
    await reverse(of, id, from, to, () => {
      if (row) holdUnread(row)
      openRow(id)
    })
  }
  undoRef.current = undoSwipe

  async function handleDeleteConfirm() {
    if (!pageView || profile === null) return
    setDeleteDialogSaving(true)
    setDeleteDialogNote(null)
    try {
      await deleteVacancy(pageView.id, profile)
      setActiveDialog({ kind: 'none' })
      setBlockCount((n) => n + 1)
      selectAfterRemoval((r) => r.id === pageView.id)
    } catch (err) {
      setDeleteDialogSaving(false)
      setDeleteDialogNote(failure(err instanceof ServerError ? err : null, 'Could not delete role'))
    }
  }

  handleActionRef.current = (key, how) => void handleAction(key, undefined, undefined, how)

  const shownMarks = shownView?.actions?.find((a) => a.key === 'dismiss')?.marks
  const ticked = shownView && tickState?.id === shownView.id ? tickState.codes : shownMarks ? predicted(shownMarks) : []
  useEffect(() => { setTickState(null) }, [shownView?.id])
  const tick = (codes: string[]) => { if (shownView) setTickState({ id: shownView.id, codes }) }
  const toggleTick = (code: string) => tick(ticked.includes(code) ? ticked.filter((c) => c !== code) : [...ticked, code])
  const notForMe = () => { if (shownMarks) handleActionRef.current('dismiss', { marked: decisionOf(shownMarks, ticked) }) }

  async function handleSkillDecision(answer: SkillAnswer): Promise<void> {
    if (!pageView) return
    retract('vacancy-action')
    try {
      const { vacancyView } = await postSkillsDecision({
        ...answer,
        vacancyId: pageView.id,
      })
      keepIfOpen(vacancyView)
      setRowFitUpdates((prev) => {
        const next = new Map(prev)
        next.set(vacancyView.id, vacancyView.fit)
        return next
      })
    } catch (err) {
      announce(failure(err instanceof ServerError ? err : null, 'Could not save your skill'), 'vacancy-action')
    }
  }

  async function handleLocate(): Promise<void> {
    if (!pageView || profile === null) return
    retract('vacancy-action')
    try {
      keepIfOpen(await postLocate(pageView.id, profile))
    } catch (err) {
      announce(failure(err instanceof ServerError ? err : null, 'Could not start the search'), 'vacancy-action')
    }
  }

  async function handleCheckRetry(): Promise<void> {
    if (!pageView || profile === null) return
    retract('vacancy-action')
    try {
      keepIfOpen(await postShortlistCheckRetry(pageView.id, profile))
    } catch (err) {
      announce(failure(err instanceof ServerError ? err : null, 'Could not retry the check'), 'vacancy-action')
    }
  }

  useEffect(() => {
    const selectNext = () => {
      if (dialogOpen || view === 'hidden' || displayRows.length === 0) return
      const idx = displayRows.findIndex((r) => r.id === selectedId)
      const next = idx === -1 ? 0 : (idx + 1) % displayRows.length
      selectRow(displayRows[next].id)
    }
    const selectPrev = () => {
      if (dialogOpen || view === 'hidden' || displayRows.length === 0) return
      const idx = displayRows.findIndex((r) => r.id === selectedId)
      const prev = idx <= 0 ? displayRows.length - 1 : idx - 1
      selectRow(displayRows[prev].id)
    }
    return installNavShortcuts(selectPrev, selectNext)
  }, [displayRows, selectedId, selectRow, dialogOpen, view])

  useEffect(() => {
    return installActionShortcuts((code, e) => {
      if (dialogOpen || (view && view !== 'vacancy') || !pageView) return false
      if (applyingId === pageView.id) return false
      if (sessionDecisions.get(pageView.id) != null) return false
      if (!view && shownMarks && pageView.actions?.some((a) => a.key === 'dismiss' && !a.disabled)) {
        const digit = /^Digit([1-9])$/.exec(code)
        const pick = digit ? shownMarks[Number(digit[1]) - 1] : undefined
        if (pick) { toggleTick(pick.code); return true }
        if ((code === 'KeyN' && pageView.stage === 'shortlist') || (code === 'Enter' && !(e.target as Element).closest('button:not(.job-row[aria-pressed="true"]), a'))) { notForMe(); return true }
        if (code === 'Escape' && ticked.length > 0) { tick([]); return true }
      }
      const key = Object.keys(ACTIONS).find((k) => ACTIONS[k].code === code)
      if (!key || !pageView.actions?.some((a) => a.key === key && !a.disabled)) return false
      handleActionRef.current(key)
      return true
    })
  }, [pageView, sessionDecisions, dialogOpen, view, shownMarks, ticked, applyingId])

  useEffect(() => {
    if (applyId == null || pageView?.id !== applyId) return
    setApplyingId(applyId)
    onApplyHandled?.()
  }, [applyId, pageView?.id, onApplyHandled])

  const phoneOpen = displayRows.filter((r) => !sessionDecisions.has(r.id))
  const phoneAt = phoneOpen.findIndex((r) => r.id === selectedId)

  function loadOnward() {
    onwardRef.current = { before: new Set(rows.map((r) => r.id)), started: false }
    loadMore(goneLatest.current)
  }

  function stepPhone(dir: 1 | -1) {
    const target = phoneAt >= 0 ? phoneOpen[phoneAt + dir] : undefined
    if (target) selectRow(target.id)
    else if (dir === 1 && more > 0) loadOnward()
  }

  useEffect(() => {
    const onward = onwardRef.current
    if (!onward) return
    if (loadingMore) { onward.started = true; return }
    if (!onward.started) return
    onwardRef.current = null
    const next = rows.find((r) => !onward.before.has(r.id) && !sessionDecisions.has(r.id))
    if (next) selectRow(next.id)
  }, [loadingMore, rows, sessionDecisions, selectRow])

  const swipeOn = view === 'vacancy' && pageView !== null && !sessionDecisions.has(pageView.id) && applyingId !== pageView.id
  const side = (key: string, label: string, said: string, tone: 'no' | 'yes', hand?: 'left' | 'right'): SwipeSide | undefined =>
    swipeOn && pageView?.actions?.some((a) => a.key === key && !a.disabled)
      ? { label, tone, go: () => { if (hand) { rememberSwipe(hand); setHint((h) => ({ ...h, [hand]: false })) } void handleAction(key, '', said) } }
      : undefined
  const stageNow = pageView?.stage
  const swipe = useSwipe(pageView?.id ?? null,
    stageNow === 'inbox' ? side('dismiss', 'Dismiss', 'Dismissed', 'no', 'left') : stageNow === 'shortlist' ? side('dismiss', NOT_FOR_ME, NOT_FOR_ME, 'no') : undefined,
    stageNow === 'inbox' ? side('select', 'Select', 'Selected', 'yes', 'right') : stageNow === 'dismissed' ? side('restore', 'Restore', 'Restored', 'yes') : undefined)
  const isArchive = mainTab === 'archive'
  const archiveSwitch = (look: string) => (
    <div className={look} role="group" aria-label="Archive">
      <button aria-pressed={archiveTab === 'applied'} onClick={() => onArchiveTab?.('applied')}>Applied</button>
      <button aria-pressed={archiveTab === 'dismissed'} onClick={() => onArchiveTab?.('dismissed')}>Dismissed</button>
    </div>
  )
  const filterPanel = (close: () => void) => (
    <FilterPanel
      filters={filters}
      allSources={allSources}
      sourceCounts={sourceCounts}
      rowCount={matching}
      total={total}
      onChange={setFilters}
      onReset={() => { resetAll(); close() }}
      onClose={close}
      listing={!isArchive}
    />
  )

  return (
    <div className={view ? `workspace phone-${view}` : 'workspace'} style={{ '--list-w': `${listWidth}px` } as React.CSSProperties}>
      <aside className="catalogue" aria-label="Vacancies">
        <ListResizer width={listWidth} onChange={setListWidth} />
        {view ? (
          <>
            <div className="phone-tools">
              <SearchField value={query} onChange={setQuery} />
              <button onClick={() => setPanelOpen(true)}>Filters{activeFilterCount > 0 && <span className="filter-count">{activeFilterCount}</span>}</button>
            </div>
            {isArchive ? archiveSwitch('phone-chips') : (
              <div className="phone-chips">
                <button aria-pressed={unread} onClick={() => setUnread(!unread)}>Unread</button>
                <button aria-pressed={sort === 'fit'} onClick={() => setSort(sort === 'fit' ? 'newest' : 'fit')}>Best fit</button>
                <button aria-pressed={filters.remote} onClick={() => setFilters({ ...filters, remote: !filters.remote })}>Remote</button>
              </div>
            )}
            {panelOpen && <Sheet label="Filters" done onClose={() => setPanelOpen(false)}>{filterPanel(() => undefined)}</Sheet>}
          </>
        ) : <SearchField value={query} onChange={setQuery} />}
        {!view && <div className="list-toolbar">
          {!isArchive && (
            <button aria-pressed={unread} onClick={() => setUnread(!unread)}>
              Unread
            </button>
          )}
          <div className="filter-box">
            <button
              aria-expanded={panelOpen}
              onClick={() => setPanelOpen((p) => !p)}
            >
              <Icon name="filters" size={14} />
              Filters
              {activeFilterCount > 0 && (
                <span className="filter-count">{activeFilterCount}</span>
              )}
            </button>
            {panelOpen && filterPanel(() => setPanelOpen(false))}
          </div>
          {isArchive ? archiveSwitch('sort-toggle') : (
            <div className="sort-toggle" role="group" aria-label="Sort roles">
              <button aria-pressed={sort === 'fit'} onClick={() => setSort('fit')}>Best fit</button>
              <button aria-pressed={sort === 'newest'} onClick={() => setSort('newest')}>Newest</button>
            </div>
          )}
        </div>}
        {unread && !isArchive && (
          <p className="unread-note">Opening marks a role read. It stays here until you choose another role.</p>
        )}

        <div className="job-list">
          {loading ? null : displayRows.length === 0 ? (
            <div className="empty">
              {!listNote && !query.trim() && activeFilterCount === 0 && !unread && profileDetail && !profileDetail.effective.targetRoles?.length && !profileDetail.effective.keywords?.length ? (
                <>
                  <p>Add target roles or keywords to this profile to see matching roles.</p>
                  {onEditProfile && <button onClick={onEditProfile}>Edit profile</button>}
                </>
              ) : (
                <>
                  <p>{listNote ? listNote.text : empty}</p>
                  {!listNote && (query.trim() !== '' || activeFilterCount > 0 || unread) && (
                    <button onClick={resetAll}>Reset filters</button>
                  )}
                </>
              )}
            </div>
          ) : (
            displayRows.map((row) => {
              const fitOverride = rowFitUpdates.get(row.id)
              const displayRow = fitOverride ? { ...row, fit: fitOverride } : row
              return (
                <VacancyRow
                  key={row.id}
                  row={{ ...displayRow, unread: row.unread && !seenInSession.has(row.id) }}
                  selected={row.id === selectedId}
                  onSelect={() => { selectRow(row.id); onOpened?.() }}
                  decidedTo={sessionDecisions.get(row.id)?.to ?? null}
                />
              )
            })
          )}
          {!loading && !listNote && hasMore && (
            <div className="list-more">
              <button type="button" disabled={loadingMore} onClick={() => loadMore(gone)}>
                Show more roles
              </button>
            </div>
          )}
        </div>

        {!loading && dismissedThisSession > 0 && (
          <p className="session-note">
            {dismissedThisSession} dismissed this session — they disappear next time.
          </p>
        )}
      </aside>

      {swipe.under}
      <main className="detail" aria-label="Selected vacancy" ref={detailRef} style={swipe.style} data-swiping={swipe.swiping || undefined} {...swipe.bind}>
        <div className="detail-inner">
          {view === 'vacancy' && <PhoneVacancy at={phoneAt} total={phoneOpen.length + more} canNext={phoneAt >= 0 && (phoneAt < phoneOpen.length - 1 || more > 0)} done={stage === 'inbox' && phoneOpen.length === 0 && more === 0} next={nextCollection} hint={swipeOn && stageNow === 'inbox' && (hint.left || hint.right) && <div className="swipe-hint" aria-hidden="true"><span>{hint.left && '‹ Dismiss'}</span><span>{hint.right && 'Select ›'}</span></div>} onStep={stepPhone} onPosition={onPosition} />}
          <Refusal note={listNote} />

          {pageError ? (
            <Refusal note={pageError} />
          ) : shownView ? (
            <div className={pageView ? undefined : 'detail-held'} inert={!pageView}><VacancyPage
              key={shownView.id}
              view={shownView}
              sessionDecision={sessionDecisions.get(shownView.id) ?? null}
              onAction={(key, reason) => void handleAction(key, reason)}
              onMove={(key) => void move(key)}
              employerOpened={openedIds.has(shownView.id)}
              reasonsOpen={reasonsOpen}
              onReasonsOpen={setReasonsOpen}
              ticked={ticked}
              onTick={toggleTick}
              onNotForMe={notForMe}
              onUndoDecision={() => void handleUndoDecision()}
              onSkillDecision={handleSkillDecision}
              onCheckRetry={handleCheckRetry}
              onLocate={handleLocate}
              onRefresh={() => reloadOpen(shownView.id)}
              onOpenRole={(id, roleStage) => onOpenRole?.(id, roleStage)}
              applying={applyingId === shownView.id}
              onApply={() => setApplyingId(shownView.id)}
              onBack={() => setApplyingId(null)}
              onDismiss={(reason, ticks) => void move('dismiss', reason, ticks)}
              onUndoDismiss={() => void undoPageDismiss()}
              undoable={pageDismiss?.row.id === shownView.id && pageDismiss.profile === profile && shownView.stage === 'dismissed'}
            /></div>
          ) : loading || listNote || displayRows.length > 0 ? null : (
            <div className="empty">
              <h1>No roles</h1>
              <p>This stage has no visible roles. Change stage or filters, or collect jobs in Sources.</p>
            </div>
          )}
        </div>
      </main>

      {activeDialog.kind === 'delete' && (
        <DeleteConfirmDialog
          title={activeDialog.title}
          company={activeDialog.company}
          saving={deleteDialogSaving}
          message={deleteDialogNote}
          onKeep={() => setActiveDialog({ kind: 'none' })}
          onDelete={() => void handleDeleteConfirm()}
        />
      )}
    </div>
  )
}
