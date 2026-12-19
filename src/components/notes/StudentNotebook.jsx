import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { ScaledStage } from '../slides/Stage.jsx'
import SlideCanvas from '../canvas/SlideCanvas.jsx'
import { InkStrokes, NOTE_BACKGROUNDS, NoteBackground } from '../canvas/InkLayer.jsx'
import DrawSurface from '../ink/DrawSurface.jsx'
import WidthSlider from '../ink/WidthSlider.jsx'
import { shortId } from '../../lessons/model.js'
import { INK_WIDTHS, MAX_INK_NUMBERS, NOTE_COLORS, hitItem, inkSize, isBox } from '../../lib/ink.js'
import { noteItems } from '../../services/notes.js'

// ✍️ 학생 필기 (전체 화면): 슬라이드 위에 펜으로 쓰기 · 도형 · 그래프 양식 · 그림 · 바탕(모눈·줄·점·빈 종이)
// note: 이 장의 내 필기 문서 · api: { put(items), remove(ids), setBg(bg), clear(), upload?(file) → { src, path, w, h } }
// readOnly: 끝난 수업 — 보기만
export default function StudentNotebook({ slide, ctx, note, api, readOnly = false, onClose }) {
  const [tool, setTool] = useState('pen')
  const [color, setColor] = useState(NOTE_COLORS[0])
  const [width, setWidth] = useState(INK_WIDTHS[1])
  const [fingerDraw, setFingerDraw] = useState(() => {
    try {
      return localStorage.getItem('cl-note-finger') !== '0'
    } catch {
      return true
    }
  })
  const [view, setView] = useState({ s: 1, x: 0, y: 0 })
  const [selectedId, setSelectedId] = useState(null)
  const [preview, setPreview] = useState(null) // 옮기는 중인 그림·그래프
  const [sheet, setSheet] = useState(null) // 'bg' | 'graph'
  const [armed, setArmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState('')
  const [, setHist] = useState(0)
  const undoStack = useRef([])
  const redoStack = useRef([])
  const erased = useRef([])
  const boxRef = useRef(null)
  const fileRef = useRef(null)

  const say = (t) => {
    setToast(t)
    setTimeout(() => setToast(''), 2600)
  }
  const keepFinger = (v) => {
    setFingerDraw(v)
    try {
      localStorage.setItem('cl-note-finger', v ? '1' : '0')
    } catch {}
  }

  // 장이 바뀌면 되돌리기 기록·선택은 새로
  useEffect(() => {
    undoStack.current = []
    redoStack.current = []
    setSelectedId(null)
    setView({ s: 1, x: 0, y: 0 })
  }, [slide.id])

  const saved = useMemo(() => noteItems(note), [note])
  const items = useMemo(() => (preview ? saved.map((it) => (it.id === preview.id ? preview : it)) : saved), [saved, preview])
  const selected = items.find((it) => it.id === selectedId) || null
  const full = inkSize(saved) > MAX_INK_NUMBERS
  const bg = note?.bg || {}

  const fail = (e) => {
    console.error('필기 저장 실패', e)
    say('필기를 저장하지 못했어요 · 인터넷 연결을 확인하세요')
  }
  // 기록에 남기는 바꾸기: { add: [항목], remove: [항목] }
  const apply = (op, record = true) => {
    // 같은 항목을 빼고 넣으면(옮기기) 넣기만 한다 — 덮어쓰기
    const readd = new Set((op.add || []).map((it) => it.id))
    const gone = (op.remove || []).filter((it) => !readd.has(it.id))
    if (gone.length) api.remove(gone.map((it) => it.id)).catch(fail)
    if (op.add?.length) api.put(op.add).catch(fail)
    if (record) {
      undoStack.current.push(op)
      if (undoStack.current.length > 100) undoStack.current.shift()
      redoStack.current = []
    }
    setHist((h) => h + 1)
  }
  const invert = (op) => ({ add: op.remove || [], remove: op.add || [] })
  const undo = () => {
    const op = undoStack.current.pop()
    if (!op) return say('되돌릴 필기가 없어요')
    redoStack.current.push(op)
    apply(invert(op), false)
  }
  const redo = () => {
    const op = redoStack.current.pop()
    if (!op) return
    undoStack.current.push(op)
    apply(op, false)
  }

  const add = (it) => {
    if (full) return say('이 장이 필기로 가득 찼어요 · 지우고 쓰거나 다른 장에 써 주세요')
    apply({ add: [{ ...it, t: Date.now() }] })
  }
  const onErase = (x, y) => {
    const gone = new Set(erased.current.map((it) => it.id))
    const hits = saved.filter((it) => !gone.has(it.id) && hitItem(it, x, y, Math.max(14, width * 1.5)))
    if (!hits.length) return
    erased.current.push(...hits)
    api.remove(hits.map((it) => it.id)).catch(fail)
  }
  const onEraseEnd = () => {
    if (erased.current.length) {
      undoStack.current.push({ remove: erased.current })
      redoStack.current = []
      setHist((h) => h + 1)
    }
    erased.current = []
  }

  const addBox = (it) => {
    const item = { ...it, id: shortId('k') }
    add(item)
    setTool('select')
    setSelectedId(item.id)
  }
  const addGraph = (quad) => {
    setSheet(null)
    addBox(quad === 4 ? { kind: 'graph', quad: 4, x: 500, y: 150, w: 600, h: 600, color } : { kind: 'graph', quad: 1, x: 520, y: 170, w: 640, h: 560, color })
  }
  const addImage = async (file) => {
    if (!file || !api.upload) return
    setBusy(true)
    try {
      const p = await api.upload(file)
      const k = Math.min(1, 640 / p.w, 600 / p.h)
      const w = Math.round(p.w * k), h = Math.round(p.h * k)
      addBox({ kind: 'image', src: p.src, path: p.path, x: Math.round(800 - w / 2), y: Math.round(450 - h / 2), w, h })
    } catch (e) {
      console.error(e)
      say(e?.message?.includes('사진') ? e.message : '그림을 올리지 못했어요')
    } finally {
      setBusy(false)
    }
  }
  const removeSelected = () => {
    if (!selected) return
    apply({ remove: [selected] })
    setSelectedId(null)
  }
  const clearAll = () => {
    if (!armed) {
      setArmed(true)
      setTimeout(() => setArmed(false), 3000)
      return
    }
    setArmed(false)
    if (saved.length) apply({ remove: saved })
  }
  const changeBg = (next) => api.setBg({ pattern: bg.pattern || '', cover: Boolean(bg.cover), ...next }).catch(fail)

  // 두 손가락 확대·이동 (1~5배)
  const onGesture = ({ k, prev, next }) => {
    const r = boxRef.current?.getBoundingClientRect()
    if (!r) return
    setView((v) => {
      const s = Math.min(5, Math.max(1, v.s * k))
      if (s === 1) return { s: 1, x: 0, y: 0 }
      const px = (prev[0] - r.left - v.x) / v.s, py = (prev[1] - r.top - v.y) / v.s
      return { s, x: next[0] - r.left - s * px, y: next[1] - r.top - s * py }
    })
  }

  // 필기할 때마다 슬라이드(그래프·결과 위젯)가 다시 그려지지 않게, 슬라이드에 쓰이는 값만 본다
  const canvasCtx = useMemo(() => ({ ...ctx, viewer: 'student' }), [ctx.session, ctx.index, ctx.ink, ctx.slideIndex, ctx.group]) // eslint-disable-line react-hooks/exhaustive-deps
  const tools = [
    ['pen', '✒️', '펜'],
    ['ballpen', '🖊️', '볼펜'],
    ['marker', '🖍️', '형광펜'],
    ['eraser', '🧽', '지우개'],
    ['select', '👆', '옮기기'],
    ['line', '／', '직선'],
    ['arrow', '↗', '화살표'],
    ['rect', '▭', '사각형'],
    ['ellipse', '◯', '원'],
  ]

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-800 text-white">
      {/* 위 막대 */}
      <div className="flex items-center gap-1 overflow-x-auto px-2 py-1.5">
        <button className={`${btn} bg-white/10 px-3`} onClick={onClose}>
          ✕ 닫기
        </button>
        <div className="min-w-0 flex-1 truncate px-2 font-semibold">✍️ {slide.title || '필기'}</div>
        {!readOnly && (
          <>
            <button className={`${btn} ${hover}`} onClick={undo} disabled={!undoStack.current.length} aria-label="되돌리기">
              ↶
            </button>
            <button className={`${btn} ${hover}`} onClick={redo} disabled={!redoStack.current.length} aria-label="다시 하기">
              ↷
            </button>
            <span className="mx-1 h-8 w-px shrink-0 bg-white/20" />
            {api.upload && (
              <button className={`${btn} ${hover}`} disabled={busy} onClick={() => fileRef.current?.click()}>
                {busy ? '올리는 중…' : '🖼 그림'}
              </button>
            )}
            <button className={`${btn} ${sheet === 'graph' ? 'bg-white/20' : hover}`} onClick={() => setSheet(sheet === 'graph' ? null : 'graph')}>
              📈 그래프
            </button>
            <button className={`${btn} ${sheet === 'bg' ? 'bg-white/20' : hover}`} onClick={() => setSheet(sheet === 'bg' ? null : 'bg')}>
              ▦ 바탕
            </button>
            <button className={`${btn} ${armed ? 'bg-red-600' : hover}`} onClick={clearAll}>
              {armed ? '한 번 더 누르면 지워요' : '🗑 모두 지우기'}
            </button>
          </>
        )}
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => addImage(e.target.files?.[0]).finally(() => (e.target.value = ''))} />
      </div>

      {/* 판 */}
      <div ref={boxRef} className="relative min-h-0 flex-1 overflow-hidden" style={{ containerType: 'size' }}>
        <div className="absolute inset-0 flex items-center justify-center p-2" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`, transformOrigin: '0 0' }}>
          <div className="relative overflow-hidden rounded-lg shadow-2xl" style={{ width: 'min(100cqw - 16px, calc((100cqh - 16px) * 16 / 9))', aspectRatio: '16 / 9' }}>
            <ScaledStage className="h-full w-full bg-white">
              <NotebookCanvas slide={slide} ctx={canvasCtx} />
              <NoteBackground bg={bg} />
              <InkStrokes strokes={items} />
              {!readOnly && (
                <DrawSurface
                  tool={tool}
                  color={color}
                  width={width}
                  fingerDraw={fingerDraw}
                  onStroke={add}
                  onErase={onErase}
                  onEraseEnd={onEraseEnd}
                  onGesture={onGesture}
                  onPenSeen={() => {
                    if (fingerDraw) {
                      keepFinger(false)
                      say('펜이 감지되어 손가락·손바닥은 필기하지 않아요 · 두 손가락으로 확대할 수 있어요')
                    }
                  }}
                  boxes={items.filter(isBox)}
                  selected={tool === 'select' ? selected : null}
                  onSelect={setSelectedId}
                  onBoxPreview={setPreview}
                  onBoxChange={(before, after) => apply({ remove: [before], add: [after] })}
                />
              )}
            </ScaledStage>
          </div>
        </div>
        {view.s > 1 && (
          <button className="absolute left-3 top-3 rounded-xl bg-slate-900/85 px-4 py-3 text-sm" onClick={() => setView({ s: 1, x: 0, y: 0 })}>
            ⤢ 원래 크기 ({view.s.toFixed(1)}배)
          </button>
        )}
        {tool === 'select' && selected && !readOnly && (
          <button className="absolute right-3 top-3 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold" onClick={removeSelected}>
            🗑 고른 {selected.kind === 'image' ? '그림' : '그래프'} 빼기
          </button>
        )}
        {toast && <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-xl bg-slate-900/90 px-4 py-2 text-center text-sm">{toast}</div>}
        {sheet === 'graph' && (
          <Sheet title="그래프 양식 넣기" onClose={() => setSheet(null)}>
            <button className={sheetBtn} onClick={() => addGraph(1)}>
              <span className="text-3xl">┗</span>원점이 왼쪽 아래
            </button>
            <button className={sheetBtn} onClick={() => addGraph(4)}>
              <span className="text-3xl">┼</span>원점이 가운데
            </button>
          </Sheet>
        )}
        {sheet === 'bg' && (
          <Sheet title="바탕" onClose={() => setSheet(null)}>
            {NOTE_BACKGROUNDS.map((b) => (
              <button key={b.id} className={`${sheetBtn} ${(bg.pattern || '') === b.id ? 'ring-2 ring-brand' : ''}`} onClick={() => changeBg({ pattern: b.id })}>
                {b.label}
              </button>
            ))}
            <label className="flex min-h-[48px] items-center gap-2 rounded-xl bg-slate-100 px-3 text-sm">
              <input type="checkbox" className="h-5 w-5" checked={Boolean(bg.cover)} onChange={(e) => changeBg({ cover: e.target.checked })} />
              슬라이드 가리고 빈 종이에 쓰기
            </label>
          </Sheet>
        )}
      </div>

      {/* 아래 도구 막대 */}
      {!readOnly && (
        <div className="flex items-center gap-1 overflow-x-auto bg-slate-900 px-2 py-2">
          {tools.map(([id, icon, label]) => (
            <button key={id} className={`${btn} shrink-0 flex-col !gap-0 !px-1.5 text-xs ${tool === id ? 'bg-white text-slate-900' : hover}`} onClick={() => setTool(id)} aria-label={label}>
              <span className="text-lg leading-none">{icon}</span>
              {label}
            </button>
          ))}
          <span className="mx-1 h-8 w-px shrink-0 bg-white/20" />
          {NOTE_COLORS.map((c) => (
            <button
              key={c}
              aria-label={`색 ${c}`}
              className={`h-12 w-11 shrink-0 rounded-xl ${color === c ? 'bg-white/25' : 'hover:bg-white/10'}`}
              onClick={() => {
                setColor(c)
                if (tool === 'eraser' || tool === 'select') setTool('pen')
              }}
            >
              <span className="mx-auto block h-7 w-7 rounded-full ring-2 ring-white/60" style={{ background: c }} />
            </button>
          ))}
          <label className="relative h-12 w-11 shrink-0 cursor-pointer rounded-xl hover:bg-white/10" title="다른 색">
            <span className="absolute inset-0 m-auto block h-7 w-7 rounded-full ring-2 ring-white/60" style={{ background: NOTE_COLORS.includes(color) ? 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' : color }} />
            <input type="color" className="absolute inset-0 opacity-0" value={color} onChange={(e) => setColor(e.target.value)} />
          </label>
          <span className="mx-1 h-8 w-px shrink-0 bg-white/20" />
          <WidthSlider value={width} onChange={setWidth} color={color} className="w-28" />
          <label className={`${btn} shrink-0 cursor-pointer text-xs text-slate-300 hover:bg-white/10`} title="펜이 없으면 손가락으로 써요. 펜을 쓰면 저절로 꺼져 손바닥 터치를 무시합니다">
            <input type="checkbox" className="h-5 w-5" checked={fingerDraw} onChange={(e) => keepFinger(e.target.checked)} />
            손가락 필기
          </label>
        </div>
      )}
    </div>
  )
}

const btn = 'flex h-12 min-w-[48px] items-center justify-center gap-1 rounded-xl px-2 text-sm font-medium transition disabled:opacity-40'
const hover = 'text-white hover:bg-white/10'
const sheetBtn = 'flex min-h-[64px] min-w-[96px] flex-col items-center justify-center gap-1 rounded-xl bg-slate-100 px-3 text-sm hover:bg-slate-200'

function Sheet({ title, onClose, children }) {
  return (
    <div className="absolute right-3 top-3 z-20 max-w-[90%] rounded-2xl bg-white p-3 text-slate-900 shadow-2xl">
      <div className="mb-2 flex items-center px-1">
        <span className="flex-1 text-sm font-semibold">{title}</span>
        <button className="h-9 w-9 rounded-lg hover:bg-slate-100" onClick={onClose}>
          ✕
        </button>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

const NotebookCanvas = memo(function NotebookCanvas({ slide, ctx }) {
  return <SlideCanvas slide={slide} ctx={ctx} />
})
