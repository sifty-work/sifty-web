import { type PointerEvent, useEffect, useRef, useState } from 'react'

export interface SwipeSide {
  label: string
  tone: 'no' | 'yes'
  go: () => void
}

type Phase = 'rest' | 'drag' | 'out' | 'back'

export function useSwipe(page: number | null, left?: SwipeSide, right?: SwipeSide) {
  const [dx, setDx] = useState(0)
  const [phase, setPhase] = useState<Phase>('rest')
  const g = useRef<{ x: number; y: number; lx: number; ly: number; lt: number; v: number; side: boolean; scroll: boolean } | null>(null)

  useEffect(() => {
    setDx(0)
    setPhase('rest')
  }, [page])

  useEffect(() => {
    if (phase !== 'out') return
    const timer = window.setTimeout(() => { setDx(0); setPhase('rest') }, 1500)
    return () => window.clearTimeout(timer)
  }, [phase])

  function down(e: PointerEvent) {
    if (e.pointerType === 'mouse' || e.clientX < 20 || e.clientX > innerWidth - 20) return
    if ((e.target as Element).closest('input, textarea, select, [contenteditable], .app-page')) return
    g.current = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, lt: e.timeStamp, v: 0, side: false, scroll: false }
  }

  function move(e: PointerEvent) {
    const s = g.current
    if (!s) return
    const mx = e.clientX - s.x, my = e.clientY - s.y
    if (s.scroll) {
      e.currentTarget.scrollTop -= e.clientY - s.ly
      s.ly = e.clientY
      return
    }
    if (!s.side) {
      if (Math.hypot(mx, my) < 10) return
      if (Math.abs(my) > Math.abs(mx)) { g.current = null; return }
      if (Math.abs(my) > Math.abs(mx) * 0.58) { s.scroll = true; s.ly = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); return }
      s.side = true
      e.currentTarget.setPointerCapture(e.pointerId)
      setPhase('drag')
    }
    s.v = (e.clientX - s.lx) / Math.max(1, e.timeStamp - s.lt)
    s.lx = e.clientX
    s.lt = e.timeStamp
    setDx((mx < 0 ? left : right) ? mx : mx / 5)
  }

  function up(e: PointerEvent) {
    const s = g.current
    g.current = null
    if (!s?.side) return
    const target = dx < 0 ? left : right
    if (target && e.type !== 'pointercancel' && (Math.abs(dx) > innerWidth / 3 || (Math.abs(s.v) >= 0.5 && Math.sign(s.v) === Math.sign(dx)))) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setDx(0); setPhase('rest'); target.go(); return }
      setPhase('out')
      setDx(Math.sign(dx) * innerWidth)
      window.setTimeout(target.go, 180)
    } else if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDx(0)
      setPhase('rest')
    } else {
      setPhase('back')
      setDx(0)
      window.setTimeout(() => setPhase('rest'), 200)
    }
  }

  const side = dx < 0 ? left : dx > 0 ? right : undefined
  return {
    bind: left || right ? { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up } : {},
    swiping: phase !== 'rest',
    style: phase === 'rest' ? undefined : { transform: `translateX(${dx}px)`, transition: phase === 'out' ? 'transform .18s ease-in' : phase === 'back' ? 'transform .2s ease-out' : 'none' },
    under: side && (
      <div className={`swipe-under ${dx < 0 ? 'to-left' : 'to-right'} ${side.tone}`} aria-hidden="true">
        <span style={{ opacity: Math.min(1, Math.abs(dx) / (innerWidth / 3)) }}><span className="swipe-mark">{side.tone === 'no' ? '✕' : '✓'}</span> {side.label}</span>
      </div>
    ),
  }
}
