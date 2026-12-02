import { type ReactNode, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useDismiss } from '../dismiss.ts'

export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const [drag, setDrag] = useState(0)
  const start = useRef<number | null>(null)
  useDismiss(true, onClose, '.sheet, .sheet-scrim')

  function release() {
    if (start.current !== null && drag > 80) onClose()
    start.current = null
    setDrag(0)
  }

  return createPortal(
    <>
      <div className="sheet-scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} style={drag ? { transform: `translateY(${drag}px)` } : undefined}>
        <div
          className="sheet-grab"
          onPointerDown={(e) => { start.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId) }}
          onPointerMove={(e) => { if (start.current !== null) setDrag(Math.max(0, e.clientY - start.current)) }}
          onPointerUp={release}
          onPointerCancel={release}
        />
        {children}
      </div>
    </>,
    document.querySelector('.sift-app') ?? document.body,
  )
}
