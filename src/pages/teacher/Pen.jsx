import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useFullscreen, useIdleCursor } from '../../hooks/useFullscreen.js'
import { currentIndexOf, groupLabel, isCover, isVersion, memoId } from '../../lessons/lessonIndex.js'
import { BOARD_BACKGROUNDS, QUICK_TYPES, DEFAULT_PROMPT, liveBoardSlide, liveQuestionSlide, mergeLiveSlides } from '../../lessons/liveSlides.js'
import { INK_COLORS, INK_WIDTHS, MAX_INK_NUMBERS, hitStroke, inkSize, snapWidth } from '../../lib/ink.js'
import WidthSlider from '../../components/ink/WidthSlider.jsx'
import DrawSurface from '../../components/ink/DrawSurface.jsx'
import { LaserDot, LaserSurface } from '../../components/ink/LaserOverlay.jsx'
import { useSlideNotes } from '../../hooks/useSlideNotes.js'
import { isAnswered, summarize } from '../../lesson/tasks.js'
import { ScaledStage, SpotlightOverlay } from '../../components/slides/Stage.jsx'
import SlideCanvas from '../../components/canvas/SlideCanvas.jsx'
import { InkStrokes } from '../../components/canvas/InkLayer.jsx'
import { HIDEABLE_TYPES } from '../../components/canvas/liveResults.jsx'
import { ActivityTally } from '../../components/tasks/ActivityPreview.jsx'
import { Spinner } from '../../components/common/ui.jsx'

// 예전 판서 모드 주소(/t/:id/pen) → 칠판 창에 합쳤다. 펜을 든 채로 연다
export default function Pen() {
  const { sessionId } = useParams()
  return <Navigate to={`/t/${sessionId}/screen?pen=1`} replace />
}

// 버튼은 누르는 자리 48px를 지키되 배경 없이 큰 아이콘만 — 고른 도구만 둥근 흰 바탕 (글 이름은 title·aria-label)
const btn = 'flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-[26px] leading-none transition disabled:opacity-30'
const toolBtn = (on) => `${btn} ${on ? 'bg-white text-slate-900 shadow' : 'text-white hover:bg-white/10 active:bg-white/20'}`
const plainBtn = `${btn} text-white hover:bg-white/10 active:bg-white/20`
const wideArmed = 'flex h-12 shrink-0 items-center rounded-full bg-red-600 px-4 text-sm font-semibold text-white'
const Sep = () => <span className="mx-1 h-6 w-px shrink-0 bg-white/25" />
// 좁은 화면(태블릿 세로 등)에서도 버튼이 잘리지 않게 넘치면 다음 줄로
const rowCls = 'flex max-w-full flex-wrap items-center justify-center gap-0.5 rounded-[28px] bg-slate-900/55 px-1 py-0.5 shadow-lg backdrop-blur-sm'
const WIDTH_KEY = 'cl-ink-width'
const loadWidth = () => {
  try {
    return snapWidth(localStorage.getItem(WIDTH_KEY) ?? INK_WIDTHS[1])
  } catch {
    return INK_WIDTHS[1]
  }
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

// 도구 막대 자리·접힘은 기기마다 기억 { pos?: { h:'l'|'c'|'r', x, low, y }, mini? }
const BAR_KEY = 'cl-board-bar'
const loadBar = () => {
  try {
    return JSON.parse(localStorage.getItem(BAR_KEY)) || {}
  } catch {
    return {}
  }
}
// 무대 안 비율 좌표 → 막대 위치. 가로는 가까운 쪽 가장자리(왼·가운데·오른)에, 세로는 위·아래 가장자리에 붙여 두어
// 펜 줄이 생기거나 사라져도 막대가 화면 밖으로 밀리지 않게 한다
function barPlace(pos) {
  if (!pos) return { style: {}, cls: 'bottom-3 left-1/2 -translate-x-1/2 items-center', low: true, h: 'c' }
  const style = {}
  let cls = ''
  if (pos.h === 'l') (style.left = `${pos.x * 100}%`), (cls += ' items-start')
  else if (pos.h === 'r') (style.right = `${(1 - pos.x) * 100}%`), (cls += ' items-end')
  else (style.left = `${pos.x * 100}%`), (cls += ' -translate-x-1/2 items-center')
  if (pos.low) style.bottom = `${(1 - pos.y) * 100}%`
  else style.top = `${pos.y * 100}%`
  return { style, cls, low: pos.low, h: pos.h }
}

// 칠판 (전자칠판·교사 태블릿 공용): 슬라이드 + 판서 + 띄우기 + 새 판·즉석 질문·응답
//   👆 조작: 필기층을 걷어 시뮬레이션·영상·결과 위젯을 직접 만진다 / ✏️ 펜·🖍️ 형광펜·🧽 지우개: 슬라이드 위에 쓴다
//   도구 막대는 조작 중 잠시 손대지 않으면 숨고, 화면을 누르거나 마우스를 움직이면 다시 나온다
// store: { session, members, responses, groupWork, index(즉석 슬라이드까지 합친 색인), ink, live, baseSlides,
//          go, addStroke, removeStrokes, setInk, addLive, removeLive, spotlight, setHidden, post,
//          cur?(즉시 반영된 장 번호), spot?(즉시 반영된 띄우기), stageExtra?(videoCmd·simCmd·onSimState),
//          toggleBlackout?, startTool?, backHref?, saveAsLesson?, notes?(false면 학생 필기 안 읽음) }
export function PenBoard({ store }) {
  const { session, members, responses, groupWork, index, ink, live, baseSlides } = store
  const isProjector = store.mode === 'projector'
  const isTablet = store.mode === 'tablet'
  const { isFull, toggle: toggleFull, supported: canFull } = useFullscreen()
  const idle = useIdleCursor(isProjector ? 3000 : 6000)
  const cur = store.cur ?? currentIndexOf(session, index)
  const slide = index.slides[cur]
  const spot = store.spot !== undefined ? store.spot : session.spotlight
  const [tool, setTool] = useState(isProjector ? 'hand' : store.startTool || 'hand')
  const [color, setColor] = useState(INK_COLORS[0])
  const [width, setWidth] = useState(loadWidth) // 굵기는 기기마다 기억
  const [fingerDraw, setFingerDraw] = useState(true) // 펜을 처음 쓰면 꺼서 손바닥 터치를 무시
  const [pending, setPending] = useState({}) // 저장 중인 획 { id: { slideId, stroke, done } }
  const [hidden, setHiddenIds] = useState(() => new Set()) // 지웠지만 저장이 아직 따라오지 않은 획
  const [sheet, setSheet] = useState(null) // 'board' | 'question' | 'more'
  const [notesOpen, setNotesOpen] = useState(false) // 태블릿 전용 발표자 노트 (프로젝터에는 보이지 않음)
  const [drawer, setDrawer] = useState(false)
  const [armed, setArmed] = useState(null) // 두 번 눌러 확인 ('clear' | 'delete')
  const [toast, setToast] = useState('')
  const [saved, setSaved] = useState(null)
  const myStrokes = useRef({}) // 되돌리기용 { slideId: [획ID] }
  const drawing = !isProjector && !['hand', 'laser'].includes(tool)
  const lasering = !isProjector && tool === 'laser'
  const [bar, setBar] = useState(loadBar)
  const [dragging, setDragging] = useState(false)
  const [narrow, setNarrow] = useState(false) // 화면이 좁으면 버튼 글자를 빼고 아이콘만
  const boardRef = useRef(null)
  const barRef = useRef(null)
  const dragRef = useRef(null)
  useEffect(() => {
    const el = boardRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => setNarrow(e.contentRect.width < 1100))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(BAR_KEY, JSON.stringify(bar))
    } catch {}
  }, [bar])
  useEffect(() => {
    try {
      localStorage.setItem(WIDTH_KEY, String(width))
    } catch {}
  }, [width])

  // ⠿ 손잡이를 끌어 도구 막대를 옮긴다
  const gripDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {}
    const br = barRef.current.getBoundingClientRect()
    dragRef.current = { id: e.pointerId, dx: e.clientX - br.left, dy: e.clientY - br.top, w: br.width, h: br.height }
    setDragging(true)
  }
  const gripMove = (e) => {
    const d = dragRef.current
    if (!d || d.id !== e.pointerId) return
    const r = boardRef.current.getBoundingClientRect()
    const left = clamp(e.clientX - d.dx, r.left + 4, Math.max(r.left + 4, r.right - d.w - 4)) - r.left
    const top = clamp(e.clientY - d.dy, r.top + 4, Math.max(r.top + 4, r.bottom - d.h - 4)) - r.top
    const cx = left + d.w / 2
    const h = cx < r.width / 3 ? 'l' : cx > (r.width * 2) / 3 ? 'r' : 'c'
    const x = (h === 'l' ? left : h === 'r' ? left + d.w : cx) / r.width
    const low = top + d.h / 2 > r.height / 2
    const y = (low ? top + d.h : top) / r.height
    setBar((b) => ({ ...b, pos: { h, x, low, y } }))
  }
  const gripUp = (e) => {
    if (dragRef.current?.id !== e.pointerId) return
    dragRef.current = null
    setDragging(false)
  }

  const say = (t) => {
    setToast(t)
    setTimeout(() => setToast(''), 2600)
  }

  // 저장이 따라온 획은 대기 목록에서 뺀다
  useEffect(() => {
    setPending((p) => {
      const next = Object.fromEntries(Object.entries(p).filter(([id, v]) => !(ink[v.slideId] || []).some((s) => s.id === id)))
      return Object.keys(next).length === Object.keys(p).length ? p : next
    })
    setHiddenIds((h) => {
      if (!h.size) return h
      const alive = new Set(Object.values(ink).flat().map((s) => s.id))
      const next = new Set([...h].filter((id) => alive.has(id)))
      return next.size === h.size ? h : next
    })
  }, [ink])

  // 칠판색 판에서는 흰 분필, 밝은 판에서는 검은 펜이 기본
  const dark = slide?.board === 'chalk'
  useEffect(() => {
    if (dark && color === INK_COLORS[0]) setColor('#ffffff')
    if (!dark && color === '#ffffff') setColor(INK_COLORS[0])
  }, [slide?.id])

  const visible = useMemo(() => {
    const savedList = (ink[slide?.id] || []).filter((s) => !hidden.has(s.id))
    const extra = Object.values(pending)
      .filter((p) => p.slideId === slide?.id && !hidden.has(p.stroke.id) && !savedList.some((s) => s.id === p.stroke.id))
      .map((p) => p.stroke)
    return [...savedList, ...extra]
  }, [ink, pending, hidden, slide?.id])
  const full = inkSize(visible) > MAX_INK_NUMBERS

  // 칠판 무대는 필기와 따로 그려서, 쓰는 동안 결과 위젯이 다시 그려지지 않게 한다
  const stageExtra = store.stageExtra
  const canvasCtx = useMemo(
    () => ({ session, members, responses, index, slideIndex: cur, total: index.total, viewer: 'stage', ink: {}, groupWork, ...stageExtra }),
    [session, members, responses, index, cur, groupWork, stageExtra],
  )

  const go = (i, id) => {
    if (i < 0 || i >= index.total) return
    setArmed(null)
    store.go(i, id || index.slides[i].id)
  }

  // 키보드: ←/→ 넘기기 · B 검은 화면 · Esc 띄우기 해제 · F 전체화면 · P 펜 / H 조작
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) {
        e.preventDefault()
        go(cur + 1)
      } else if (['ArrowLeft', 'PageUp'].includes(e.key)) {
        e.preventDefault()
        go(cur - 1)
      } else if ((e.key === 'b' || e.key === 'B' || e.key === '.') && store.toggleBlackout) store.toggleBlackout()
      else if (e.key === 'Escape' && spot) store.spotlight(null)
      else if (e.key === 'f' || e.key === 'F') toggleFull()
      else if (!isProjector && (e.key === 'p' || e.key === 'P')) setTool('pen')
      else if (!isProjector && (e.key === 'l' || e.key === 'L')) setTool('laser')
      else if (!isProjector && (e.key === 'h' || e.key === 'H')) setTool('hand')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!slide) return <Spinner />

  const goToNew = (newSlide) => {
    const merged = mergeLiveSlides(baseSlides, [...live, newSlide]).filter((s) => !isVersion(s))
    go(merged.findIndex((s) => s.id === newSlide.id), newSlide.id)
  }

  const onStroke = (stroke) => {
    const slideId = slide.id
    if (full) return say('이 장이 필기로 가득 찼어요 · ＋ 새 판에 이어서 쓰세요')
    ;(myStrokes.current[slideId] ||= []).push(stroke.id)
    store.post({ type: 'ink', slideId, stroke })
    const promise = store.addStroke(slideId, stroke).catch((e) => {
      console.error('필기 저장 실패', e)
      say('필기를 저장하지 못했어요 · 인터넷 연결을 확인하세요')
      setPending((p) => {
        const { [stroke.id]: _, ...rest } = p
        return rest
      })
    })
    setPending((p) => ({ ...p, [stroke.id]: { slideId, stroke, promise } }))
  }
  const eraseList = (list) => {
    if (!list.length) return
    const slideId = slide.id
    setHiddenIds((h) => new Set([...h, ...list.map((s) => s.id)]))
    const savedIds = new Set((ink[slideId] || []).map((s) => s.id))
    const savedOnes = (ink[slideId] || []).filter((s) => list.some((x) => x.id === s.id))
    if (savedOnes.length) store.removeStrokes(slideId, savedOnes).catch((e) => console.error('지우기 실패', e))
    // 아직 저장 중인 획은 저장이 끝난 뒤 지운다
    for (const s of list) if (!savedIds.has(s.id) && pending[s.id]) pending[s.id].promise.then(() => store.removeStrokes(slideId, [s]))
  }
  const onErase = (x, y) => eraseList(visible.filter((s) => hitStroke(s, x, y, 18)))
  const undo = () => {
    const ids = myStrokes.current[slide.id] || []
    while (ids.length) {
      const id = ids.pop()
      const s = visible.find((v) => v.id === id)
      if (s) return eraseList([s])
    }
    say('되돌릴 필기가 없어요')
  }
  const clearSlide = () => {
    if (armed !== 'clear') return setArmed('clear')
    setArmed(null)
    setHiddenIds((h) => new Set([...h, ...visible.map((s) => s.id)]))
    myStrokes.current[slide.id] = []
    store.setInk(slide.id, []).catch((e) => console.error('지우기 실패', e))
  }
  const deleteLive = () => {
    if (armed !== 'delete') return setArmed('delete')
    setArmed(null)
    const id = slide.id
    go(Math.max(0, cur - 1))
    store.removeLive(id).catch((e) => console.error('판 삭제 실패', e))
  }

  const newBoard = (bgId) => {
    const s = liveBoardSlide(bgId, slide.id, live.filter((x) => !x.activity).length + 1)
    setSheet(null)
    store.addLive(s).catch((e) => {
      console.error(e)
      say('새 판을 만들지 못했어요')
    })
    goToNew(s)
    if (!drawing) setTool('pen') // 새 판은 쓰려고 여는 것
  }
  const sendQuestion = async (q) => {
    const s = liveQuestionSlide({ ...q, strokes: q.withInk ? visible : [], afterId: slide.id, dark })
    setSheet(null)
    try {
      await store.addLive(s)
      goToNew(s)
      setDrawer(true)
      say('학생 화면에 질문을 보냈어요')
    } catch (e) {
      console.error(e)
      say('질문을 보내지 못했어요 · 인터넷 연결을 확인하세요')
    }
  }
  const saveLesson = async () => {
    setSaved('busy')
    try {
      setSaved(await store.saveAsLesson())
    } catch (e) {
      console.error(e)
      setSaved(null)
      say('자료로 저장하지 못했어요')
    }
  }
  const pickTool = (t) => {
    setTool(t)
    setArmed(null)
  }

  // 조작 중 가만히 두면 막대를 숨긴다 (쓰는 중·창을 연 동안은 그대로)
  const barHidden = idle && !drawing && !lasering && !sheet && !drawer && !notesOpen && !armed && !dragging
  const place = barPlace(bar.pos)
  const mini = Boolean(bar.mini)
  // 창(새 판·더 보기)은 막대 바로 위(막대가 위쪽이면 아래)에, 막대와 같은 쪽으로 붙여 연다
  const popCls = `absolute z-50 ${place.low ? 'bottom-full mb-2' : 'top-full mt-2'} ${place.h === 'l' ? 'left-0' : place.h === 'r' ? 'right-0' : 'left-1/2 -translate-x-1/2'}`

  return (
    <div className={`relative flex h-screen w-full select-none overflow-hidden bg-black text-white ${barHidden ? 'cursor-none' : ''}`}>
      {/* 판 */}
      <div ref={boardRef} className="relative flex min-w-0 flex-1 items-center justify-center" style={{ containerType: 'size' }}>
        <div className="relative overflow-hidden" style={{ width: 'min(100cqw, calc(100cqh * 16 / 9))', aspectRatio: '16 / 9' }}>
          <ScaledStage className="h-full w-full bg-white">
            <StageCanvas slide={slide} ctx={canvasCtx} />
            <InkStrokes strokes={visible} />
            <LaserDot pointer={store.pointer} />
            {spot && <SpotlightOverlay spotlight={spot} members={members} responses={responses} index={index} groupWork={groupWork} ctx={canvasCtx} />}
            {!spot && drawing && (
              <DrawSurface
                tool={tool}
                color={color}
                width={width}
                fingerDraw={fingerDraw}
                onStroke={onStroke}
                onErase={onErase}
                onDraft={(stroke) => stroke && store.post({ type: 'ink', slideId: slide.id, stroke })}
                onPenSeen={() => {
                  setFingerDraw(false)
                  say('펜(Apple Pencil·S펜)이 감지되어 손바닥 터치를 무시해요 (☝️로 변경 가능)')
                }}
              />
            )}
            {lasering && store.setPointer && <LaserSurface onPoint={store.setPointer} />}
          </ScaledStage>
        </div>
        {session.blackout && <div className="absolute inset-0 z-30 bg-black" />}
        {spot && !barHidden && !isProjector && (
          <button className="absolute right-4 top-4 z-40 rounded-xl bg-slate-900/85 px-4 py-3 text-sm" onClick={() => store.spotlight(null)}>
            📺 띄운 답 내리기
          </button>
        )}
        {toast && <div className="pointer-events-none absolute left-1/2 top-6 z-40 -translate-x-1/2 rounded-xl bg-slate-900/90 px-4 py-2 text-sm">{toast}</div>}
        {isTablet && !barHidden && !notesOpen && (
          <div className="pointer-events-none absolute left-3 top-3 z-30 flex items-center gap-1.5 rounded-full bg-slate-900/65 px-3 py-1 text-xs font-medium text-emerald-300 backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            태블릿 연동 중 · 프로젝터 실시간 동기화
          </div>
        )}

        {/* 태블릿 전용 발표자 노트 (프로젝터 화면에는 표시되지 않음) */}
        {!isProjector && notesOpen && (
          <div className="absolute left-4 top-4 z-40 max-h-[42vh] w-[min(460px,calc(100%-32px))] overflow-y-auto rounded-2xl bg-amber-50/95 p-4 text-slate-900 shadow-2xl ring-1 ring-amber-200 backdrop-blur">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-amber-800">📝 발표자 노트 (이 기기에서만 보임)</span>
              <button type="button" className="h-8 w-8 rounded-full text-slate-500 hover:bg-amber-100" onClick={() => setNotesOpen(false)} aria-label="노트 닫기">
                ✕
              </button>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{slide.notes || '이 슬라이드에 작성된 발표자 노트가 없어요.'}</p>
          </div>
        )}

        {/* 프로젝터 전용 모드: 도구 막대 없이 최소 컨트롤만 (3초 후 자동 숨김) */}
        {isProjector ? (
          <div
            className={`absolute bottom-3 right-3 z-40 flex items-center gap-1.5 rounded-full bg-slate-900/75 px-3 py-1.5 text-xs text-white/90 shadow-lg backdrop-blur transition-opacity ${
              idle ? 'pointer-events-none opacity-0' : 'opacity-100'
            }`}
          >
            <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              프로젝터
            </span>
            <span className="text-white/40">·</span>
            <span className="tabular-nums">
              {cur + 1}/{index.total}
            </span>
            {canFull && (
              <button type="button" className="ml-1 rounded-full bg-white/15 px-2.5 py-1 font-medium hover:bg-white/25" onClick={toggleFull}>
                {isFull ? '전체화면 해제' : '⛶ 전체화면 (F)'}
              </button>
            )}
            <Link to={`/t/${session.id}/screen?pen=1&mode=tablet`} className="rounded-full bg-white/10 px-2.5 py-1 text-white/80 hover:bg-white/20">
              ✏️ 판서 전환
            </Link>
          </div>
        ) : (
        /* 도구 막대 — ⠿로 끌어 옮기고, ▾로 접는다 */
        <div
          ref={barRef}
          className={`absolute z-40 flex w-max max-w-[calc(100%-16px)] gap-1.5 transition-opacity ${place.low ? 'flex-col' : 'flex-col-reverse'} ${place.cls} ${
            barHidden ? 'pointer-events-none opacity-0' : drawing || lasering || sheet || dragging ? 'opacity-100' : 'opacity-85 hover:opacity-100'
          }`}
          style={place.style}
        >
          {drawing && (
            <div className={rowCls}>
              {tool !== 'eraser' && (
                <>
                  {INK_COLORS.map((c) => (
                    <button key={c} aria-label={`색 ${c}`} className="flex h-12 w-10 shrink-0 items-center justify-center rounded-full" onClick={() => setColor(c)}>
                      <span className={`block rounded-full transition-all ${color === c ? 'h-8 w-8 ring-[3px] ring-white' : 'h-6 w-6 ring-1 ring-white/50'}`} style={{ background: c }} />
                    </button>
                  ))}
                  <Sep />
                  {!mini && (
                    <>
                      <WidthSlider value={width} onChange={setWidth} color={color} className={narrow ? 'w-24' : 'w-36'} />
                      <Sep />
                    </>
                  )}
                </>
              )}
              <button className={plainBtn} onClick={undo} aria-label="되돌리기" title="되돌리기">
                ↶
              </button>
              {!mini && (
                <>
                  <button className={armed === 'clear' ? wideArmed : plainBtn} onClick={clearSlide} aria-label="이 장 지우기" title="이 장 판서 모두 지우기">
                    {armed === 'clear' ? '한 번 더 누르면 지워요' : '🗑'}
                  </button>
                  {slide.live && (
                    <button className={armed === 'delete' ? wideArmed : `${plainBtn} !text-sm`} onClick={deleteLive} aria-label="판 삭제" title="이 새 판 삭제">
                      {armed === 'delete' ? '한 번 더 누르면 판 삭제' : '판✕'}
                    </button>
                  )}
                  <button
                    className={toolBtn(fingerDraw)}
                    onClick={() => setFingerDraw((v) => !v)}
                    aria-pressed={fingerDraw}
                    aria-label="손가락 필기"
                    title={fingerDraw ? '손가락으로도 써요 (누르면 끔 — 펜만 쓰고 손바닥 터치 무시)' : '손가락 필기 꺼짐 (누르면 손가락으로도 써요)'}
                  >
                    ☝️
                  </button>
                </>
              )}
            </div>
          )}
          <div className={rowCls}>
            <button
              className={`${btn} !w-9 touch-none !text-xl text-slate-400 ${dragging ? 'cursor-grabbing bg-white/15' : 'cursor-grab hover:bg-white/10'}`}
              style={{ touchAction: 'none' }}
              onPointerDown={gripDown}
              onPointerMove={gripMove}
              onPointerUp={gripUp}
              onPointerCancel={gripUp}
              onDoubleClick={() => setBar((b) => ({ mini: b.mini }))}
              aria-label="도구 막대 옮기기"
              title="끌어서 옮겨요 · 두 번 누르면 원래 자리로"
            >
              ⠿
            </button>
            <button className={`${plainBtn} !text-xl`} disabled={cur === 0} onClick={() => go(cur - 1)} aria-label="이전 장" title="이전 장">
              ◀
            </button>
            <span className={`${mini ? 'w-11 text-xs' : 'w-14 text-sm'} shrink-0 text-center font-medium tabular-nums text-white/90`}>
              {cur + 1}/{index.total}
            </span>
            <button className={`${plainBtn} !text-xl`} disabled={cur >= index.total - 1} onClick={() => go(cur + 1)} aria-label="다음 장" title="다음 장">
              ▶
            </button>
            <Sep />
            <button className={toolBtn(tool === 'hand')} onClick={() => pickTool('hand')} title="조작 — 영상·결과를 직접 만져요 (H)" aria-label="조작">
              👆
            </button>
            {store.setPointer && (
              <button className={toolBtn(tool === 'laser')} onClick={() => pickTool('laser')} title="레이저 포인터 — 프로젝터에 실시간 표시 (L)" aria-label="레이저 포인터">
                🔴
              </button>
            )}
            <button className={toolBtn(tool === 'pen')} onClick={() => pickTool('pen')} title="펜 — Apple Pencil · S펜 지원 (P)" aria-label="펜">
              ✏️
            </button>
            <button className={toolBtn(tool === 'marker')} onClick={() => pickTool('marker')} title="형광펜" aria-label="형광펜">
              🖍️
            </button>
            <button className={toolBtn(tool === 'eraser')} onClick={() => pickTool('eraser')} title="지우개" aria-label="지우개">
              🧽
            </button>
            {!mini && (
              <>
                <Sep />
                <button className={toolBtn(notesOpen)} onClick={() => setNotesOpen((v) => !v)} aria-label="발표자 노트" title="발표자 노트 보기 (이 기기에서만 보임)">
                  📝
                </button>
                <button className={`${toolBtn(sheet === 'board')} !text-3xl`} onClick={() => setSheet(sheet === 'board' ? null : 'board')} aria-label="새 판" title="지금 장 뒤에 새 판">
                  ＋
                </button>
                <button className={`${btn} bg-amber-400 text-slate-900 hover:brightness-95`} onClick={() => setSheet('question')} aria-label="질문" title="즉석 질문">
                  ❓
                </button>
                <button className={toolBtn(drawer)} onClick={() => setDrawer((v) => !v)} aria-label="응답" title="학생 응답">
                  📊
                </button>
                <button className={`${toolBtn(sheet === 'more')} font-bold`} onClick={() => setSheet(sheet === 'more' ? null : 'more')} aria-label="더 보기" title="더 보기">
                  ⋯
                </button>
                {canFull && (
                  <button className={plainBtn} onClick={toggleFull} title={isFull ? '전체화면 끝내기 (F)' : '전체화면 (F)'} aria-label={isFull ? '전체화면 끝내기' : '전체화면'}>
                    {isFull ? '↙' : '⛶'}
                  </button>
                )}
              </>
            )}
            <button
              className={`${btn} !w-9 !text-xl text-slate-400 hover:bg-white/10`}
              onClick={() => {
                setSheet(null)
                setBar((b) => ({ ...b, mini: !b.mini }))
              }}
              aria-label={mini ? '도구 막대 펼치기' : '도구 막대 접기'}
              title={mini ? '펼치기' : '작게 접기'}
            >
              {mini ? '▸' : '◂'}
            </button>
          </div>

          {sheet === 'board' && (
            <div className={`${popCls} rounded-2xl bg-white p-3 text-slate-900 shadow-2xl`}>
              <div className="mb-2 px-1 text-sm font-semibold">지금 장 뒤에 새 판 넣기</div>
              <div className="flex gap-2">
                {BOARD_BACKGROUNDS.map((b) => (
                  <button key={b.id} className="flex flex-col items-center gap-1 rounded-xl p-2 hover:bg-slate-100" onClick={() => newBoard(b.id)}>
                    <span className="block h-16 w-28 rounded-lg ring-1 ring-slate-300" style={{ background: b.background }} />
                    <span className="text-sm">{b.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {sheet === 'more' && (
            <div className={`${popCls} flex w-64 flex-col gap-1 rounded-2xl bg-white p-2 text-slate-900 shadow-2xl`}>
              <div className="px-2 py-1 text-xs text-slate-500">
                {slide.title || '(제목 없음)'} · 코드 <b className="font-mono">{session.code}</b>
              </div>
              {store.toggleBlackout && (
                <button className="min-h-[48px] rounded-xl px-3 text-left hover:bg-slate-100" onClick={() => store.toggleBlackout()}>
                  {session.blackout ? '■ 검은 화면 해제' : '■ 검은 화면 (B)'}
                </button>
              )}
              {store.saveAsLesson && (
                <button className="min-h-[48px] rounded-xl px-3 text-left hover:bg-slate-100" disabled={saved === 'busy'} onClick={saveLesson} title="즉석 슬라이드와 필기를 담은 내 자료 복사본을 만들어요">
                  {saved === 'busy' ? '저장 중…' : '💾 판서를 내 자료로 저장'}
                </button>
              )}
              {saved && saved !== 'busy' && (
                <Link to={saved} target="_blank" className="min-h-[40px] px-3 py-2 text-sm text-brand underline">
                  저장한 자료 열기
                </Link>
              )}
              {bar.pos && (
                <button
                  className="min-h-[48px] rounded-xl px-3 text-left hover:bg-slate-100"
                  onClick={() => {
                    setSheet(null)
                    setBar((b) => ({ mini: b.mini }))
                  }}
                >
                  ↺ 도구 막대 원래 자리로
                </button>
              )}
              {store.backHref && (
                <Link to={store.backHref} className="flex min-h-[48px] items-center rounded-xl px-3 hover:bg-slate-100">
                  ← 발표자 화면
                </Link>
              )}
              {session?.id && (
                <Link to={`/t/${session.id}/screen?mode=projector`} className="flex min-h-[48px] items-center rounded-xl px-3 hover:bg-slate-100">
                  📽️ 프로젝터 전용 모드
                </Link>
              )}
            </div>
          )}
        </div>
        )}
      </div>
      {!isProjector && drawer && <ResponsesDrawer store={store} slide={slide} onClose={() => setDrawer(false)} />}
      {!isProjector && sheet === 'question' && <QuestionSheet hasInk={visible.length > 0} onClose={() => setSheet(null)} onSend={sendQuestion} />}
    </div>
  )
}

const StageCanvas = memo(function StageCanvas({ slide, ctx }) {
  return <SlideCanvas slide={slide} ctx={ctx} />
})

// ❓ 즉석 질문: 유형 → 질문(비우면 판서가 질문) → 보내면 지금 장 뒤에 질문 슬라이드가 생기고 학생 화면에 뜬다
function QuestionSheet({ hasInk, onClose, onSend }) {
  const [type, setType] = useState('short')
  const [prompt, setPrompt] = useState('')
  const [opts, setOpts] = useState('①\n②\n③\n④')
  const [answerIndex, setAnswerIndex] = useState(0)
  const [withInk, setWithInk] = useState(hasInk)
  const options = opts.split('\n').map((x) => x.trim()).filter(Boolean)
  const needsOptions = type === 'poll' || type === 'choice'
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div className="w-full max-w-2xl select-text rounded-t-2xl bg-white p-5 text-slate-900 shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center">
          <div className="flex-1 text-lg font-bold">❓ 학생에게 질문 보내기</div>
          <button className="h-11 w-11 rounded-lg hover:bg-slate-100" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {QUICK_TYPES.map((t) => (
            <button key={t.type} className={`flex min-h-[64px] flex-col items-center justify-center rounded-xl border-2 text-sm ${type === t.type ? 'border-brand bg-brand-soft font-semibold text-brand-dark' : 'border-slate-200 hover:border-slate-300'}`} onClick={() => setType(t.type)}>
              <span className="text-xl">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
        <input
          className="mb-3 min-h-[52px] w-full rounded-xl border border-slate-300 px-4 text-lg focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
          placeholder={`질문 (비워 두면 "${DEFAULT_PROMPT}")`}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        {needsOptions && (
          <div className="mb-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block font-semibold text-slate-700">보기 (한 줄에 하나)</span>
              <textarea className="min-h-[120px] w-full rounded-xl border border-slate-300 p-3 text-base" value={opts} onChange={(e) => setOpts(e.target.value)} />
            </label>
            {type === 'choice' && (
              <div className="text-sm">
                <span className="mb-1 block font-semibold text-slate-700">정답</span>
                <div className="flex flex-wrap gap-2">
                  {options.map((o, i) => (
                    <button key={i} className={`min-h-[48px] min-w-[48px] rounded-xl px-3 ${answerIndex === i ? 'bg-emerald-500 font-bold text-white' : 'bg-slate-100'}`} onClick={() => setAnswerIndex(i)}>
                      {answerIndex === i ? '✓ ' : ''}
                      {o}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {hasInk && (
          <label className="mb-3 flex min-h-[48px] items-center gap-3 rounded-xl bg-slate-50 px-3 text-sm">
            <input type="checkbox" className="h-5 w-5" checked={withInk} onChange={(e) => setWithInk(e.target.checked)} />
            지금 판서를 질문 슬라이드에 함께 옮기기
          </label>
        )}
        <button className="min-h-[56px] w-full rounded-xl bg-amber-400 text-lg font-bold text-slate-900 hover:brightness-95" onClick={() => onSend({ type, prompt, options, answerIndex, withInk })}>
          학생 화면에 보내기
        </button>
      </div>
    </div>
  )
}

// 📊 응답 칸: 작성 현황 · 집계 · 학생 답 📺 띄우기 · 결과 가리기
function ResponsesDrawer({ store, slide, onClose }) {
  const { session, members, responses, index } = store
  const slideNotes = useSlideNotes(store.notes === false ? null : session.id, index.versionsOf(slide).map((s) => s.id))
  const taskId = index.shownActivityId(slide) || (!isCover(slide) ? memoId(slide.id) : null)
  const task = taskId ? index.getActivity(taskId) : null
  const done = task ? members.filter((m) => isAnswered(task, responses[m.uid]?.answers?.[taskId])).length : 0
  const canHide = slide.activity && HIDEABLE_TYPES.includes(slide.activity.type)
  const hidden = canHide && Boolean(session.hiddenResults?.[slide.activity.id])
  return (
    <div className="flex w-[360px] shrink-0 select-text flex-col bg-white text-slate-900">
      <div className="flex items-center gap-2 border-b border-slate-200 p-3">
        <div className="flex-1">
          <div className="text-xs text-slate-500">{task?.memo ? '이 장의 메모' : '이 장의 질문'}</div>
          <div className="font-bold">{task ? `${done} / ${members.length}명 작성` : '이 장에는 질문이 없어요'}</div>
        </div>
        {canHide && (
          <button className="min-h-[40px] rounded-lg border border-slate-300 px-2 text-sm" onClick={() => store.setHidden(slide.activity.id, !hidden)}>
            {hidden ? '👀 결과 공개' : '🙈 결과 가리기'}
          </button>
        )}
        <button className="h-10 w-10 rounded-lg hover:bg-slate-100" onClick={onClose}>
          ✕
        </button>
      </div>
      {task && !task.memo && <ActivityTally task={task} values={members.map((m) => responses[m.uid]?.answers?.[taskId])} />}
      <div className="min-h-0 flex-1 overflow-auto">
        {members.length === 0 && <p className="p-4 text-sm text-slate-400">아직 참여한 학생이 없어요</p>}
        {task &&
          members.map((m) => {
            const value = responses[m.uid]?.answers?.[taskId]
            const ok = isAnswered(task, value)
            const isSpot = (store.spot !== undefined ? store.spot : session.spotlight)?.uid === m.uid
            return (
              <div key={m.uid} className={`flex items-start gap-2 border-b border-slate-100 px-3 py-2 ${isSpot ? 'bg-cyan-50' : ''}`}>
                <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${ok ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">
                    {m.name} <span className="text-xs font-normal text-slate-400">{groupLabel(m.group)}</span>
                  </div>
                  <div className="line-clamp-2 text-sm text-slate-600">{summarize(task, value) || <span className="text-slate-300">미작성</span>}</div>
                </div>
                {slideNotes[m.uid] && (
                  <button title="이 학생의 필기를 칠판에 띄우기" className="h-10 w-10 shrink-0 rounded-lg text-lg hover:bg-slate-100" onClick={() => store.spotlight(isSpot && (store.spot !== undefined ? store.spot : session.spotlight)?.notes ? null : { uid: m.uid, notes: slideNotes[m.uid].slideId })}>
                    ✍️
                  </button>
                )}
                {ok && (
                  <button title="칠판에 띄우기" className="h-10 w-10 shrink-0 rounded-lg text-lg hover:bg-slate-100" onClick={() => store.spotlight(isSpot ? null : { uid: m.uid, taskId })}>
                    📺
                  </button>
                )}
              </div>
            )
          })}
      </div>
    </div>
  )
}
