import { useEffect, useRef, useState } from 'react'
import { STAGE_H, STAGE_W } from '../../lessons/model.js'

const STALE_MS = 6000

// 스크린·프로젝터·발표자 미리보기 위에 그리는 실시간 레이저 포인터 (1600×900 무대 좌표 기준)
export function LaserDot({ pointer }) {
  const [fresh, setFresh] = useState(false)

  useEffect(() => {
    if (!pointer?.on || pointer.x == null || pointer.y == null) {
      setFresh(false)
      return
    }
    const age = pointer.at ? Date.now() - pointer.at : 0
    if (age > STALE_MS) {
      setFresh(false)
      return
    }
    setFresh(true)
    const timer = setTimeout(() => setFresh(false), Math.max(200, STALE_MS - age))
    return () => clearTimeout(timer)
  }, [pointer?.on, pointer?.x, pointer?.y, pointer?.at])

  if (!fresh || !pointer?.on) return null
  return (
    <div
      className="pointer-events-none absolute left-0 top-0 z-30"
      style={{
        transform: `translate3d(${pointer.x}px, ${pointer.y}px, 0)`,
        transition: 'transform 85ms linear',
      }}
    >
      <span className="absolute -left-7 -top-7 h-14 w-14 animate-ping rounded-full bg-red-500/35" />
      <span className="absolute -left-4 -top-4 h-8 w-8 rounded-full bg-red-500/40 blur-[2px]" />
      <span className="absolute -left-2 -top-2 h-4 w-4 rounded-full bg-red-500 shadow-[0_0_16px_6px_rgba(239,68,68,0.85)] ring-2 ring-white" />
    </div>
  )
}

// 아이패드(Apple Pencil) · 갤럭시 탭(S펜) · 터치 · 마우스용 레이저 포인터 입력층
export function LaserSurface({ onPoint }) {
  const ref = useRef(null)
  const active = useRef(null)

  useEffect(() => {
    const el = ref.current
    const stop = (e) => e.cancelable && e.preventDefault()
    el.addEventListener('touchstart', stop, { passive: false })
    el.addEventListener('touchmove', stop, { passive: false })
    return () => {
      el.removeEventListener('touchstart', stop)
      el.removeEventListener('touchmove', stop)
    }
  }, [])

  const coords = (e) => {
    const r = ref.current.getBoundingClientRect()
    return {
      x: Math.round(Math.max(0, Math.min(STAGE_W, ((e.clientX - r.left) / r.width) * STAGE_W))),
      y: Math.round(Math.max(0, Math.min(STAGE_H, ((e.clientY - r.top) / r.height) * STAGE_H))),
    }
  }

  const down = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    try {
      ref.current.setPointerCapture(e.pointerId)
    } catch {}
    active.current = e.pointerId
    onPoint({ ...coords(e), on: true })
  }

  const move = (e) => {
    if (active.current !== e.pointerId) return
    onPoint({ ...coords(e), on: true })
  }

  const up = (e) => {
    if (active.current !== e.pointerId) return
    active.current = null
    onPoint({ on: false })
  }

  return (
    <div
      ref={ref}
      className="absolute inset-0 z-20 cursor-crosshair select-none"
      style={{ touchAction: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
    />
  )
}
