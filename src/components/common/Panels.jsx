import { useCallback, useRef, useState } from 'react'

// 칸 배치(순서·너비·접힘 등)를 교사 브라우저에 기억한다. 저장이 막힌 환경이면 기본값으로 동작
export function usePanelLayout(storageKey, defaults) {
  const [layout, setRaw] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null')
      // 칸 목록이 바뀐 옛 저장값은 버린다
      if (saved && [...saved.order].sort().join() === [...defaults.order].sort().join()) return { ...defaults, ...saved }
    } catch {
      /* 저장소를 못 쓰면 기본 배치 */
    }
    return defaults
  })
  const setLayout = useCallback(
    (fn) =>
      setRaw((prev) => {
        const next = typeof fn === 'function' ? fn(prev) : fn
        try {
          localStorage.setItem(storageKey, JSON.stringify(next))
        } catch {
          /* 저장 실패는 무시 */
        }
        return next
      }),
    [storageKey],
  )
  const reset = useCallback(() => setLayout(defaults), [setLayout, defaults])
  return [layout, setLayout, reset]
}

const MIN_SHARE = 0.15 // 한 칸 최소 너비 (전체의 15%)

// 가로로 나란한 칸들: 사이 막대를 끌어 너비 조절, ⠿를 다른 칸 머리줄로 끌거나 ◀▶로 자리 바꾸기, 접기
// panels: { [id]: { title, tools?, body } }
export function PanelRow({ layout, setLayout, panels, className = '' }) {
  const rowRef = useRef(null)
  const refs = useRef({})
  const [drag, setDrag] = useState(null) // { id, over }
  const { order, widths, collapsed = {} } = layout

  const move = (id, d) =>
    setLayout((l) => {
      const o = [...l.order]
      const i = o.indexOf(id)
      const j = i + d
      if (j < 0 || j >= o.length) return l
      ;[o[i], o[j]] = [o[j], o[i]]
      return { ...l, order: o }
    })
  const swap = (a, b) =>
    setLayout((l) => {
      const o = [...l.order]
      const i = o.indexOf(a)
      const j = o.indexOf(b)
      ;[o[i], o[j]] = [o[j], o[i]]
      return { ...l, order: o }
    })
  const setCollapsed = (id, v) => setLayout((l) => ({ ...l, collapsed: { ...l.collapsed, [id]: v } }))

  // 사이 막대 끌기: 양옆 두 칸의 너비 합은 그대로 두고 나눠 가진다
  const startResize = (left, right) => (ev) => {
    ev.preventDefault()
    const total = rowRef.current.clientWidth
    const pl = refs.current[left].getBoundingClientRect().width
    const pr = refs.current[right].getBoundingClientRect().width
    const fl = widths[left]
    const fr = widths[right]
    const sx = ev.clientX
    const min = total * MIN_SHARE
    const onMove = (e) => {
      const nl = Math.min(Math.max(min, pl + e.clientX - sx), pl + pr - min)
      const k = (fl + fr) / (pl + pr)
      setLayout((l) => ({ ...l, widths: { ...l.widths, [left]: nl * k, [right]: (pl + pr - nl) * k } }))
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  // ⠿ 끌어서 다른 칸에 놓으면 자리 바꾸기
  const startDrag = (id) => (ev) => {
    ev.preventDefault()
    const target = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-panel]')?.dataset.panel
    setDrag({ id, over: null })
    const onMove = (e) => setDrag({ id, over: target(e) })
    const onUp = (e) => {
      const t = target(e)
      if (t && t !== id) swap(id, t)
      setDrag(null)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const iconBtn = 'flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200 disabled:opacity-30'

  return (
    <div ref={rowRef} className={`flex min-h-0 ${drag ? 'cursor-grabbing select-none' : ''} ${className}`}>
      {order.map((id, i) => {
        const p = panels[id]
        const prev = order[i - 1]
        const gutter = i > 0 && !collapsed[id] && !collapsed[prev]
        const over = drag && drag.over === id && drag.id !== id
        return (
          <div key={id} className="contents">
            {gutter ? (
              <div onPointerDown={startResize(prev, id)} className="group flex w-3 shrink-0 cursor-col-resize touch-none items-center justify-center" title="끌어서 너비 조절">
                <div className="h-12 w-1 rounded-full bg-slate-300 group-hover:bg-brand" />
              </div>
            ) : (
              i > 0 && <div className="w-3 shrink-0" />
            )}
            {collapsed[id] ? (
              <button data-panel={id} className={`flex w-10 shrink-0 flex-col items-center gap-2 rounded-xl bg-white py-3 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 ${over ? 'ring-2 ring-brand' : ''}`} onClick={() => setCollapsed(id, false)} title="펼치기">
                <span>▸</span>
                <span style={{ writingMode: 'vertical-rl' }}>{p.title}</span>
              </button>
            ) : (
              <section
                data-panel={id}
                ref={(el) => (refs.current[id] = el)}
                className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl bg-white ring-1 ${over ? 'ring-2 ring-brand' : 'ring-slate-200'} ${drag?.id === id ? 'opacity-60' : ''}`}
                style={{ flex: `${widths[id]} 1 0` }}
              >
                <header className="flex shrink-0 items-center gap-1 border-b border-slate-100 bg-slate-50 px-2 py-1">
                  <button onPointerDown={startDrag(id)} className={`${iconBtn} cursor-grab touch-none`} title="끌어서 다른 칸과 자리 바꾸기">
                    ⠿
                  </button>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-700">{p.title}</span>
                  {p.tools}
                  <button className={iconBtn} disabled={i === 0} onClick={() => move(id, -1)} title="왼쪽으로">
                    ◀
                  </button>
                  <button className={iconBtn} disabled={i === order.length - 1} onClick={() => move(id, 1)} title="오른쪽으로">
                    ▶
                  </button>
                  <button className={iconBtn} onClick={() => setCollapsed(id, true)} title="접기">
                    —
                  </button>
                </header>
                <div className="flex min-h-0 flex-1 flex-col">{p.body}</div>
              </section>
            )}
          </div>
        )
      })}
    </div>
  )
}

// 위아래로 나뉜 칸: 가운데 막대를 끌어 위쪽 높이 비율(split, 0.25~0.85)을 바꾼다
export function VSplit({ split, onChange, top, bottom }) {
  const ref = useRef(null)
  const start = (ev) => {
    ev.preventDefault()
    const box = ref.current.getBoundingClientRect()
    const onMove = (e) => onChange(Math.min(0.85, Math.max(0.25, (e.clientY - box.top) / box.height)))
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }
  return (
    <div ref={ref} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0" style={{ height: `${split * 100}%` }}>
        {top}
      </div>
      <div onPointerDown={start} className="group flex h-3 shrink-0 cursor-row-resize touch-none items-center justify-center" title="끌어서 높이 조절">
        <div className="h-1 w-12 rounded-full bg-slate-300 group-hover:bg-brand" />
      </div>
      <div className="flex min-h-0 flex-1">{bottom}</div>
    </div>
  )
}
