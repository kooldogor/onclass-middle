import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Moveable from 'react-moveable'
import SlideCanvas from '../../../components/canvas/SlideCanvas.jsx'
import { STAGE_H, STAGE_W } from '../../../lessons/model.js'
import { htmlToText, sanitizeHtml, textToHtml } from '../../../lessons/richText.js'
import { prepareMathForStorage, renderMathInElement } from '../../../lib/math.js'
import { mathEditState } from '../../../components/math/mathEditing.js'

const ZOOMS = [0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2]

// 캔버스 편집 영역: 클릭·드래그 선택(Shift로 추가), 묶음 선택, 끌기·크기·회전(react-moveable), 정렬선 스냅,
// 더블클릭 글 편집, 확대·축소(Ctrl+휠), 오른쪽 클릭 메뉴
export default function CanvasEditor({ slide, ctx, selected, setSelected, onChange, editingId, setEditingId, menu, onDropFiles, onFillImage }) {
  const boxRef = useRef(null)
  const stageRef = useRef(null)
  const moveableRef = useRef(null)
  const [fitScale, setFitScale] = useState(0.5)
  const [zoom, setZoom] = useState('fit')
  const scale = zoom === 'fit' ? fitScale : zoom
  const [targets, setTargets] = useState([])
  const [marquee, setMarquee] = useState(null) // { x0, y0, x1, y1 } (무대 좌표)
  const [ctxMenu, setCtxMenu] = useState(null) // { x, y } (화면 좌표)
  const [dropping, setDropping] = useState(false)

  useLayoutEffect(() => {
    const el = boxRef.current
    const fit = () => setFitScale(Math.min((el.clientWidth - 48) / STAGE_W, (el.clientHeight - 48) / STAGE_H))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Ctrl+휠 확대·축소
  useEffect(() => {
    const el = boxRef.current
    const onWheel = (e) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const cur = zoom === 'fit' ? fitScale : zoom
      const next = e.deltaY < 0 ? ZOOMS.find((z) => z > cur + 0.001) : [...ZOOMS].reverse().find((z) => z < cur - 0.001)
      if (next) setZoom(next)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoom, fitScale])

  const toStage = (ev) => {
    const r = stageRef.current.getBoundingClientRect()
    return { x: (ev.clientX - r.left) / scale, y: (ev.clientY - r.top) / scale }
  }

  const elementNode = (id) => stageRef.current?.querySelector(`[data-element-id="${id}"]`)
  const byId = Object.fromEntries((slide.elements || []).map((e) => [e.id, e]))
  const movable = selected.filter((id) => byId[id] && !byId[id].locked && id !== editingId)

  useEffect(() => {
    setTargets(movable.map(elementNode).filter(Boolean))
  }, [selected.join(','), slide, editingId])
  useEffect(() => {
    moveableRef.current?.updateRect()
  }, [slide, scale, targets])

  // 묶음(groupId)에 속한 요소를 누르면 묶음 전체를 고른다 (Alt를 누르면 하나만)
  const withGroup = (id, alt) => {
    const g = byId[id]?.groupId
    return g && !alt ? (slide.elements || []).filter((e) => e.groupId === g).map((e) => e.id) : [id]
  }

  // 빈 그림 칸(자리표시자): 끌지 않고 누르면 바로 그림 고르기
  const downAt = useRef(null)
  const emptyImageAt = (target) => {
    const id = target?.closest?.('[data-element-id]')?.getAttribute('data-element-id')
    const e = id && byId[id]
    return e && e.type === 'image' && !e.content?.src && !e.locked ? id : null
  }
  const onClick = (ev) => {
    const d = downAt.current
    downAt.current = null
    if (!d || Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 4 || ev.shiftKey || ev.detail > 1) return
    const id = emptyImageAt(ev.target)
    if (id) onFillImage?.(id)
  }

  const onPointerDown = (ev) => {
    if (ev.button === 2) return
    downAt.current = { x: ev.clientX, y: ev.clientY }
    setCtxMenu(null)
    // 글 편집 중이면 먼저 편집 칸의 blur로 내용을 반영하고 끝낸다
    if (editingId) {
      document.activeElement?.blur?.()
      return
    }
    const node = ev.target.closest('[data-element-id]')
    if (ev.target.closest('.moveable-control-box')) return
    if (!node) {
      // 빈 곳에서 끌면 사각형 안의 요소를 고른다
      const start = toStage(ev)
      const additive = ev.shiftKey
      const base = additive ? selected : []
      setMarquee({ x0: start.x, y0: start.y, x1: start.x, y1: start.y })
      const move = (e) => {
        const p = toStage(e)
        setMarquee({ x0: start.x, y0: start.y, x1: p.x, y1: p.y })
      }
      const up = (e) => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        const p = toStage(e)
        const [l, r] = [Math.min(start.x, p.x), Math.max(start.x, p.x)]
        const [t, b] = [Math.min(start.y, p.y), Math.max(start.y, p.y)]
        setMarquee(null)
        if (r - l < 4 && b - t < 4) {
          if (!additive) setSelected([])
          return
        }
        const hit = (slide.elements || []).filter((x) => !x.locked && x.x < r && x.x + x.w > l && x.y < b && x.y + x.h > t)
        const ids = new Set(base)
        hit.forEach((x) => withGroup(x.id).forEach((id) => ids.add(id)))
        setSelected([...ids])
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      return
    }
    const id = node.getAttribute('data-element-id')
    const ids = withGroup(id, ev.altKey)
    if (ev.shiftKey) setSelected(selected.includes(id) ? selected.filter((x) => !ids.includes(x)) : [...new Set([...selected, ...ids])])
    else if (!selected.includes(id)) setSelected(ids)
  }

  const onContextMenu = (ev) => {
    ev.preventDefault()
    const id = ev.target.closest('[data-element-id]')?.getAttribute('data-element-id')
    if (id && !selected.includes(id)) setSelected(withGroup(id))
    if (!id && !ev.target.closest('.moveable-control-box')) setSelected([])
    const box = boxRef.current.getBoundingClientRect()
    setCtxMenu({ x: ev.clientX - box.left, y: ev.clientY - box.top, onElement: Boolean(id) || ev.target.closest('.moveable-control-box') })
  }
  const onDoubleClick = (ev) => {
    const id = ev.target.closest('[data-element-id]')?.getAttribute('data-element-id')
    if (id && byId[id]?.type === 'text' && !byId[id].locked) {
      setSelected([id])
      setEditingId(id)
    }
  }

  // 끌기·크기·회전 중에는 DOM만 움직이고, 끝날 때 한 번 상태에 반영한다 (실행 취소 단위 = 한 번의 조작)
  const live = useRef({})
  const put = (id, patch) => (live.current[id] = { ...(live.current[id] || {}), ...patch })
  const finish = () => {
    if (Object.keys(live.current).length) onChange(live.current)
    live.current = {}
  }
  const guides = (slide.elements || []).filter((e) => !selected.includes(e.id)).map((e) => elementNode(e.id)).filter(Boolean)
  const editingEl = editingId ? byId[editingId] : null

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-slate-200 ${dropping ? 'ring-4 ring-inset ring-cyan-400' : ''}`}
      onDragOver={(e) => {
        if ([...e.dataTransfer.types].includes('Files')) {
          e.preventDefault()
          setDropping(true)
        }
      }}
      onDragLeave={() => setDropping(false)}
      onDrop={(e) => {
        const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))
        setDropping(false)
        if (!files.length) return
        e.preventDefault()
        // 빈 그림 칸 위에 놓으면 그 칸을 채운다
        onDropFiles?.(files, toStage(e), emptyImageAt(e.target))
      }}
    >
    <div ref={boxRef} className={`flex h-full w-full ${zoom === 'fit' ? 'items-center justify-center overflow-hidden' : 'overflow-auto p-6'}`}>
      <div style={{ width: STAGE_W * scale, height: STAGE_H * scale }} className="relative m-auto shrink-0 shadow-xl">
        <div ref={stageRef} className="absolute left-0 top-0 origin-top-left select-none" style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})` }} onPointerDown={onPointerDown} onClick={onClick} onDoubleClick={onDoubleClick} onContextMenu={onContextMenu}>
          <SlideCanvas slide={slide} ctx={ctx} hiddenIds={editingId ? [editingId] : undefined} />
          {editingEl && <TextEditing element={editingEl} onDone={(c) => { onChange({ [editingEl.id]: { content: { ...editingEl.content, ...c } } }); setEditingId(null) }} />}
          {targets.length > 0 && (
            <Moveable
              ref={moveableRef}
              target={targets.length === 1 ? targets[0] : targets}
              zoom={1 / scale}
              origin={false}
              draggable
              resizable
              rotatable={targets.length === 1}
              keepRatio={targets.length === 1 && ['image', 'video'].includes(byId[movable[0]]?.type)}
              throttleDrag={1}
              throttleResize={1}
              throttleRotate={5}
              snappable
              snapThreshold={6}
              isDisplaySnapDigit
              snapDirections={{ top: true, left: true, bottom: true, right: true, center: true, middle: true }}
              elementSnapDirections={{ top: true, left: true, bottom: true, right: true, center: true, middle: true }}
              verticalGuidelines={[0, 80, STAGE_W / 2, STAGE_W - 80, STAGE_W]}
              horizontalGuidelines={[0, 60, STAGE_H / 2, STAGE_H - 60, STAGE_H]}
              elementGuidelines={guides}
              onDrag={({ target, left, top }) => {
                target.style.left = `${left}px`
                target.style.top = `${top}px`
                put(target.dataset.elementId, { x: Math.round(left), y: Math.round(top) })
              }}
              onDragEnd={finish}
              onClick={({ isDouble, target }) => {
                // 선택된 요소는 Moveable이 마우스 이벤트를 받으므로 더블클릭도 여기서 처리한다
                const id = target?.dataset?.elementId
                if (isDouble && id && byId[id]?.type === 'text') setEditingId(id)
              }}
              onDragGroup={({ events }) =>
                events.forEach(({ target, left, top }) => {
                  target.style.left = `${left}px`
                  target.style.top = `${top}px`
                  put(target.dataset.elementId, { x: Math.round(left), y: Math.round(top) })
                })
              }
              onDragGroupEnd={finish}
              onResize={({ target, width, height, drag }) => {
                target.style.width = `${width}px`
                target.style.height = `${height}px`
                target.style.left = `${drag.left}px`
                target.style.top = `${drag.top}px`
                put(target.dataset.elementId, { w: Math.round(width), h: Math.round(height), x: Math.round(drag.left), y: Math.round(drag.top) })
              }}
              onResizeEnd={finish}
              onResizeGroup={({ events }) =>
                events.forEach(({ target, width, height, drag }) => {
                  target.style.width = `${width}px`
                  target.style.height = `${height}px`
                  target.style.left = `${drag.left}px`
                  target.style.top = `${drag.top}px`
                  put(target.dataset.elementId, { w: Math.round(width), h: Math.round(height), x: Math.round(drag.left), y: Math.round(drag.top) })
                })
              }
              onResizeGroupEnd={finish}
              onRotate={({ target, rotation }) => {
                target.style.transform = `rotate(${rotation}deg)`
                put(target.dataset.elementId, { rot: Math.round(rotation) % 360 })
              }}
              onRotateEnd={finish}
            />
          )}
          {marquee && (
            <div
              className="pointer-events-none absolute border-2 border-cyan-500 bg-cyan-400/10"
              style={{ left: Math.min(marquee.x0, marquee.x1), top: Math.min(marquee.y0, marquee.y1), width: Math.abs(marquee.x1 - marquee.x0), height: Math.abs(marquee.y1 - marquee.y0) }}
            />
          )}
        </div>
      </div>
    </div>
      <div className="pointer-events-none absolute bottom-2 left-3 right-52 truncate text-xs text-slate-500">빈 곳을 끌어 여러 개 선택 · Shift+클릭 추가 · 더블클릭 글 고치기 · 오른쪽 클릭 메뉴 · Ctrl+휠 확대</div>
      <div className="absolute bottom-2 right-3 flex items-center gap-1 rounded-lg bg-white/95 px-1 py-0.5 text-sm shadow ring-1 ring-slate-200">
        <button className="h-7 w-7 rounded hover:bg-slate-100" onClick={() => setZoom([...ZOOMS].reverse().find((z) => z < scale - 0.001) || ZOOMS[0])}>
          −
        </button>
        <span className="w-12 text-center tabular-nums">{Math.round(scale * 100)}%</span>
        <button className="h-7 w-7 rounded hover:bg-slate-100" onClick={() => setZoom(ZOOMS.find((z) => z > scale + 0.001) || ZOOMS[ZOOMS.length - 1])}>
          +
        </button>
        <button className={`h-7 rounded px-2 ${zoom === 'fit' ? 'bg-brand-soft text-brand-dark' : 'hover:bg-slate-100'}`} onClick={() => setZoom('fit')}>
          맞춤
        </button>
      </div>
      {ctxMenu && menu && <ContextMenu at={ctxMenu} items={menu(ctxMenu.onElement)} close={() => setCtxMenu(null)} />}
    </div>
  )
}

function ContextMenu({ at, items, close }) {
  useEffect(() => {
    const off = () => close()
    window.addEventListener('pointerdown', off)
    window.addEventListener('keydown', off)
    return () => {
      window.removeEventListener('pointerdown', off)
      window.removeEventListener('keydown', off)
    }
  }, [])
  return (
    <div className="absolute z-50 w-52 rounded-xl bg-white p-1 text-sm shadow-xl ring-1 ring-slate-200" style={{ left: at.x, top: at.y }} onPointerDown={(e) => e.stopPropagation()}>
      {items.map((it, i) =>
        it === '-' ? (
          <div key={i} className="my-1 h-px bg-slate-100" />
        ) : (
          <button
            key={it.label}
            disabled={it.disabled}
            className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left hover:bg-slate-100 disabled:text-slate-300 disabled:hover:bg-transparent"
            onClick={() => {
              it.run()
              close()
            }}
          >
            {it.label}
            {it.key && <span className="text-xs text-slate-400">{it.key}</span>}
          </button>
        ),
      )}
    </div>
  )
}

// 글상자 제자리 편집 — 보이는 모양 그대로 꾸밈 글 편집 칸을 겹친다 (글자 꾸미기는 위 도구 막대)
function TextEditing({ element: e, onDone }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    el.innerHTML = sanitizeHtml(e.content.html || textToHtml(e.content.text || ''))
    renderMathInElement(el)
    el.focus()
    const range = document.createRange()
    range.selectNodeContents(el)
    const sel = window.getSelection()
    sel.removeAllRanges()
    sel.addRange(range)
  }, [])
  const s = e.style || {}
  const finish = () => {
    // 수식 창이 열리며 생긴 blur는 편집 끝내기가 아니다
    if (mathEditState.open) return
    const clone = ref.current.cloneNode(true)
    prepareMathForStorage(clone)
    const html = sanitizeHtml(clone.innerHTML)
    onDone({ html, text: htmlToText(html) })
  }
  return (
    <div
      ref={ref}
      id="rich-editing"
      contentEditable
      suppressContentEditableWarning
      onBlur={finish}
      onClick={(ev) => {
        // 넣은 수식을 누르면 수식 창에서 고치기 (RichToolbar가 받음)
        const math = ev.target.closest?.('[data-math]')
        if (math) window.dispatchEvent(new CustomEvent('cl-math-edit', { detail: math }))
      }}
      onKeyDown={(ev) => {
        if (ev.key === 'Escape') ref.current.blur()
        ev.stopPropagation()
      }}
      onPointerDown={(ev) => ev.stopPropagation()}
      className="rich absolute z-50 overflow-visible whitespace-pre-wrap break-keep rounded outline outline-2 outline-cyan-500"
      style={{
        left: e.x,
        top: e.y,
        width: e.w,
        minHeight: Math.max(e.h, 60),
        transform: e.rot ? `rotate(${e.rot}deg)` : undefined,
        fontSize: s.fontSize || 32,
        fontFamily: s.fontFamily || 'inherit',
        fontWeight: s.fontWeight || 400,
        color: s.color || '#0f172a',
        background: s.bg && s.bg !== 'transparent' ? s.bg : 'rgba(255,255,255,0.92)',
        lineHeight: s.lineHeight || 1.35,
        textAlign: s.align || 'left',
        padding: s.bg && s.bg !== 'transparent' ? '0 16px' : 0,
      }}
    />
  )
}
