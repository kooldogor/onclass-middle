import { useEffect, useRef, useState } from 'react'
import { shortId } from '../../lessons/model.js'
import { STAGE_H, STAGE_W } from '../../lessons/model.js'
import { finishStroke, inBox, isBox, normBox, snapShape } from '../../lib/ink.js'
import { InkItem } from '../canvas/InkLayer.jsx'

export const SHAPE_TOOLS = ['line', 'arrow', 'rect', 'ellipse']
const PALM = 45 * 45 // 이보다 넓은 접촉(CSS px²)은 손바닥으로 본다
const AFTER_PEN_MS = 400 // 펜을 뗀 직후 잠깐은 손 터치를 무시 (손목이 늦게 떨어지는 경우)
const HANDLE = 40

// 필기 입력층 (교사 판서·학생 필기 공용). 무대(1600×900) 위에 겹쳐 놓는다
//   tool: pen(필압 손글씨) | ballpen(고른 굵기) | marker | eraser | line | arrow | rect | ellipse | select
//   손바닥 무시: 펜(pointerType 'pen')을 한 번 쓰면 손가락은 필기하지 않고(fingerDraw를 끄라고 onPenSeen),
//     펜이 닿아 있는 동안·막 뗀 뒤의 터치, 넓은 접촉은 버리고, 손가락으로 쓰던 획은 펜이 닿으면 취소한다
//   두 손가락: onGesture가 있으면 확대·이동 ({ k, prev:[x,y], next:[x,y] } 화면 좌표)
//   펜 버튼 지우개: 지우개 끝·옆 버튼을 누른 채 쓰면 그동안만 지운다 (애플펜슬 두 번 탭은 웹에 신호가 오지 않아 불가)
//   select: boxes(그림·그래프) 중 눌린 것을 옮기거나 오른쪽 아래 모서리로 크기 조절 → onBoxPreview / onBoxChange
export default function DrawSurface({
  tool,
  color,
  width,
  fingerDraw = true,
  onStroke,
  onErase,
  onEraseEnd,
  onDraft,
  onPenSeen,
  onGesture,
  boxes = [],
  selected = null,
  onSelect,
  onBoxPreview,
  onBoxChange,
}) {
  const ref = useRef(null)
  const draft = useRef(null)
  const penSeen = useRef(false)
  const activePen = useRef(null)
  const penUpAt = useRef(0)
  const touches = useRef(new Map()) // 확대·이동에 쓰는 손가락
  const lastPost = useRef(0)
  const [, setTick] = useState(0)
  const raf = useRef(0)

  // iPad Safari: 길게 누를 때 돋보기·글자 선택·확대가 끼어들지 않게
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

  const point = (e) => {
    const r = ref.current.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * STAGE_W, ((e.clientY - r.top) / r.height) * STAGE_H]
  }
  const redraw = () => {
    if (raf.current) return
    raf.current = requestAnimationFrame(() => {
      raf.current = 0
      setTick((t) => t + 1)
    })
  }
  const cancelDraft = () => {
    if (draft.current?.box) onBoxPreview?.(null)
    draft.current = null
    onDraft?.(null)
    redraw()
  }
  const capture = (e) => {
    try {
      ref.current.setPointerCapture(e.pointerId)
    } catch {} // 이미 떨어진 포인터 등
  }
  const isPalm = (e) => e.pointerType === 'touch' && e.width * e.height > PALM

  // 손가락 두 개 → 확대·이동
  const gestureMove = (e) => {
    const t = touches.current
    if (!t.has(e.pointerId)) return false
    const before = [...t.values()]
    t.set(e.pointerId, [e.clientX, e.clientY])
    const after = [...t.values()]
    if (after.length === 2 && onGesture) {
      const mid = (p) => [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2]
      const dist = (p) => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1
      onGesture({ k: dist(after) / dist(before), prev: mid(before), next: mid(after) })
    }
    return true
  }

  const down = (e) => {
    const pen = e.pointerType === 'pen'
    if (pen) {
      if (!penSeen.current) {
        penSeen.current = true
        onPenSeen?.()
      }
      activePen.current = e.pointerId
      touches.current.clear()
      if (draft.current?.touch) cancelDraft()
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (e.pointerType === 'touch') {
      if (activePen.current != null || Date.now() - penUpAt.current < AFTER_PEN_MS || isPalm(e)) return
      // 손가락 필기를 끈 상태 · 또는 두 번째 손가락: 확대·이동으로
      if (!fingerDraw || (draft.current?.touch && onGesture)) {
        if (draft.current?.touch) {
          touches.current.set(draft.current.pointerId, draft.current.at)
          cancelDraft()
        }
        touches.current.set(e.pointerId, [e.clientX, e.clientY])
        capture(e)
        return
      }
      if (draft.current) return
    }
    if (draft.current && !pen) return
    e.preventDefault()
    capture(e)
    const [x, y] = point(e)
    const base = { pointerId: e.pointerId, touch: e.pointerType === 'touch', at: [e.clientX, e.clientY] }
    // 펜의 지우개 끝(buttons 32 / button 5)이나 옆 버튼(S펜 등, buttons 2)을 누른 채 쓰면 그 획만 지우개로
    const penErase = pen && onErase && ((e.buttons & 32) || e.button === 5 || (e.buttons & 2))
    if (tool === 'eraser' || penErase) {
      draft.current = { ...base, erasing: true, last: [x, y] }
      onErase?.(x, y)
      return
    }
    if (tool === 'select') {
      const hit = [...boxes].reverse().find((b) => inBox(b, x, y, 8))
      onSelect?.(hit?.id || null)
      if (hit) {
        const resize = x > hit.x + hit.w - HANDLE && y > hit.y + hit.h - HANDLE
        draft.current = { ...base, box: hit, from: [x, y], resize, now: hit }
      }
      return
    }
    if (SHAPE_TOOLS.includes(tool)) {
      draft.current = { ...base, stroke: { id: shortId('k'), kind: 'shape', shape: tool, x1: x, y1: y, x2: x, y2: y, color, width } }
    } else {
      const stroke = { id: shortId('k'), tool, color, width, pts: [x, y] }
      if (pen && tool === 'pen') stroke.pr = [Math.max(0.05, e.pressure || 0.5)]
      draft.current = { ...base, stroke }
    }
    redraw()
  }

  const move = (e) => {
    if (gestureMove(e)) return
    const d = draft.current
    if (!d || d.pointerId !== e.pointerId) return
    d.at = [e.clientX, e.clientY]
    const events = e.nativeEvent.getCoalescedEvents?.() || []
    const list = events.length ? events : [e.nativeEvent]
    if (d.box) {
      const [x, y] = point(list[list.length - 1])
      const dx = x - d.from[0], dy = y - d.from[1]
      const b = d.box
      let next
      if (d.resize) {
        const w = Math.max(60, b.w + dx)
        const h = b.kind === 'image' ? (w * b.h) / b.w : Math.max(60, b.h + dy)
        next = { ...b, w, h }
      } else next = { ...b, x: b.x + dx, y: b.y + dy }
      d.now = next
      onBoxPreview?.(next)
      return
    }
    for (const ev of list) {
      const [x, y] = point(ev)
      if (d.erasing) {
        // 빠르게 문질러도 사이에 있는 획을 놓치지 않게 10 간격으로 채운다
        const [lx, ly] = d.last
        const n = Math.max(1, Math.ceil(Math.hypot(x - lx, y - ly) / 10))
        for (let k = 1; k <= n; k++) onErase?.(lx + ((x - lx) * k) / n, ly + ((y - ly) * k) / n)
        d.last = [x, y]
        continue
      }
      const s = d.stroke
      if (s.kind === 'shape') {
        s.x2 = x
        s.y2 = y
        continue
      }
      const p = s.pts
      if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) >= 1.2) {
        p.push(x, y)
        if (s.pr) s.pr.push(Math.max(0.05, ev.pressure || s.pr[s.pr.length - 1] || 0.5))
      }
    }
    if (!d.erasing) {
      redraw()
      // 같은 기기의 칠판 창에는 쓰는 중에도 보이게
      if (onDraft && !d.stroke.kind && Date.now() - lastPost.current > 80) {
        lastPost.current = Date.now()
        onDraft({ ...d.stroke, pts: d.stroke.pts.map((v) => Math.round(v)) })
      }
    }
  }

  const up = (e) => {
    touches.current.delete(e.pointerId)
    if (e.pointerId === activePen.current) {
      activePen.current = null
      penUpAt.current = Date.now()
    }
    const d = draft.current
    if (!d || d.pointerId !== e.pointerId) return
    draft.current = null
    if (e.type === 'pointercancel' && !d.erasing && !d.box) return cancelDraft()
    if (d.erasing) onEraseEnd?.()
    else if (d.box) {
      onBoxPreview?.(null)
      if (d.now !== d.box) onBoxChange?.(d.box, normBox(d.now))
    } else if (d.stroke.kind === 'shape') {
      const s = snapShape(d.stroke)
      if (Math.hypot(s.x2 - s.x1, s.y2 - s.y1) >= 6) onStroke(roundShape(s))
    } else onStroke(finishStroke(d.stroke))
    redraw()
  }

  const s = draft.current?.stroke
  const sel = selected && isBox(selected) ? selected : null
  return (
    <div
      ref={ref}
      className="absolute inset-0 z-10 select-none"
      style={{ touchAction: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', cursor: tool === 'eraser' ? 'cell' : tool === 'select' ? 'default' : 'crosshair' }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
    >
      {(s || sel) && (
        <svg className="pointer-events-none absolute inset-0" width="100%" height="100%" viewBox={`0 0 ${STAGE_W} ${STAGE_H}`} preserveAspectRatio="none">
          {/* 쓰는 중인 획은 점을 제자리에 덧붙이므로 매번 새 객체로 넘겨야 memo된 InkItem이 다시 그린다 */}
          {s && <InkItem item={s.kind ? snapShape(s) : { ...s, n: s.pts.length }} live />}
          {sel && (
            <g>
              <rect x={sel.x - 4} y={sel.y - 4} width={sel.w + 8} height={sel.h + 8} fill="none" stroke="#0ea5e9" strokeWidth="3" strokeDasharray="10 6" />
              <rect x={sel.x + sel.w - HANDLE / 2} y={sel.y + sel.h - HANDLE / 2} width={HANDLE} height={HANDLE} rx="8" fill="#0ea5e9" />
            </g>
          )}
        </svg>
      )}
    </div>
  )
}

const roundShape = (s) => ({ ...s, x1: Math.round(s.x1), y1: Math.round(s.y1), x2: Math.round(s.x2), y2: Math.round(s.y2) })
