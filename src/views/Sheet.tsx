import { type ReactNode, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { PhoneBack } from '../state/phone.ts'

let open = 0
const watchers = new Set<() => void>()
const tell = () => watchers.forEach((w) => w())

export function useSheetOpen(): boolean {
  return useSyncExternalStore((w) => { watchers.add(w); return () => { watchers.delete(w) } }, () => open > 0)
}

export function Sheet({ label, onClose, done, children }: { label: string; onClose: () => void; done?: boolean; children: ReactNode }) {
  const [drag, setDrag] = useState(0)
  const start = useRef<number | null>(null)
  const enter = useContext(PhoneBack)
  const pushed = useRef(false)
  const leave = () => (pushed.current ? history.back() : onClose())
  const latest = useRef({ onClose, leave })
  latest.current = { onClose, leave }
  useEffect(() => {
    if (!enter || pushed.current) return
    pushed.current = true
    enter(() => latest.current.onClose())
  }, [enter])
  useEffect(() => {
    open++
    tell()
    return () => { open--; tell() }
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') latest.current.leave() }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])

  function release() {
    if (start.current !== null && drag > 80) leave()
    start.current = null
    setDrag(0)
  }

  return createPortal(
    <>
      <div className="sheet-scrim" onClick={leave} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} style={drag ? { transform: `translateY(${drag}px)` } : undefined}>
        <div
          className="sheet-grab"
          onPointerDown={(e) => { start.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId) }}
          onPointerMove={(e) => { if (start.current !== null) setDrag(Math.max(0, e.clientY - start.current)) }}
          onPointerUp={release}
          onPointerCancel={release}
        />
        {children}
        {done && <button className="phone-done" onClick={leave}>Done</button>}
      </div>
    </>,
    document.querySelector('.sift-app') ?? document.body,
  )
}
