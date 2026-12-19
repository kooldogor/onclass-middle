// 슬라이드 한 장을 1600×900 무대에 그린다 (칠판·발표자·학생 태블릿·편집기 공용)
//
// ctx = { session, members, responses, index(수업 색인), slideIndex, total, viewer, ink?({슬라이드ID: 판서 획}) }
//   viewer: 'stage'(칠판·발표자) | 'student'(태블릿 — 다른 학생 답은 볼 수 없어 결과 위젯을 가린다) | 'editor'
//   single: true면 모둠별 슬라이드도 그 장 하나만 그린다 (칠판 격자 안쪽)
//   preview: 발표자 창 미리보기 — 유튜브는 재생하지 않고 썸네일 + onVideo(요소ID, 'play'|'pause')로 칠판 창을 조작
//   videoCmd: 칠판 창이 받은 발표자 명령 { id, cmd, n }
//   groupWork: { answers, boards } 팀 응답 (useSessionLive) — 팀 보드 슬라이드(slide.groupBoard)는 칠판에 팀별 격자로
import { useEffect, useRef, useState } from 'react'
import { DEFAULT_BG, STAGE_H, STAGE_W, fillTokens } from '../../lessons/model.js'
import { embedUrl, thumbOf, ytCommand } from '../../lib/youtube.js'
import { sanitizeHtml } from '../../lessons/richText.js'
import { renderMathHtml } from '../../lib/math.js'
import Blocks from '../slides/Blocks.jsx'
import { QrCard, ResultView } from './results.jsx'
import { InkStrokes } from './InkLayer.jsx'
import { groupLabel, groupsOf, versionLabel } from '../../lessons/lessonIndex.js'
import { boardElements, boardSlide, groupDocId } from '../../lessons/groupWork.js'

export default function SlideCanvas({ slide, ctx, hiddenIds }) {
  // 모둠별 슬라이드는 칠판에 모든 버전을 한눈에
  const versions = ctx.viewer === 'stage' && !ctx.single ? ctx.index?.versionsOf?.(slide) || [] : []
  if (versions.length > 1) return <GroupVersionsGrid slide={slide} versions={versions} ctx={ctx} />
  if (slide.groupBoard && ctx.viewer === 'stage' && !ctx.single) return <GroupBoardsGrid slide={slide} ctx={ctx} />
  const elements = [...(slide.elements || [])].sort((a, b) => (a.z ?? 0) - (b.z ?? 0))
  const editing = ctx.viewer === 'editor'
  return (
    <div className="relative overflow-hidden font-sans text-slate-900" style={{ width: STAGE_W, height: STAGE_H, background: slide.background || DEFAULT_BG }}>
      {slide.backgroundImage?.src && (
        <>
          <img src={slide.backgroundImage.src} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
          {slide.backgroundImage.dim > 0 && <div className="absolute inset-0" style={{ background: slide.background || '#000', opacity: slide.backgroundImage.dim }} />}
        </>
      )}
      {elements.map((e) => (
        <div
          key={e.id}
          data-element-id={e.id}
          className="absolute"
          style={{
            left: e.x,
            top: e.y,
            width: e.w,
            height: e.h,
            transform: e.rot ? `rotate(${e.rot}deg)` : undefined,
            opacity: e.style?.opacity ?? 1,
            visibility: hiddenIds?.includes(e.id) ? 'hidden' : undefined,
          }}
        >
          {/* 편집기에서는 요소 안쪽(그래프·입력칸)이 클릭을 가로채지 않게 한다 */}
          <div className="h-full w-full" style={editing ? { pointerEvents: 'none' } : undefined}>
            <ElementView element={e} slide={slide} ctx={ctx} />
          </div>
        </div>
      ))}
      {/* 수업 중 판서 (판서 모드에서 쓴 필기) */}
      <InkStrokes strokes={ctx.ink?.[slide.id]} />
      {slide.groupBoard && editing && (
        <div className="pointer-events-none absolute right-6 top-6 rounded-2xl bg-violet-600 px-5 py-2 text-2xl font-bold text-white shadow-lg">👥 팀 보드 · 수업 중 팀마다 이 장을 틀로 함께 작성해요</div>
      )}
    </div>
  )
}

// 모둠 슬라이드 한 모둠: 교사가 만든 장 + 모둠이 넣은 요소, 요소마다 넣은 사람 이름표
export function BoardView({ slide, board, ctx, showNames = true }) {
  return (
    <div className="relative" style={{ width: STAGE_W, height: STAGE_H }}>
      <SlideCanvas slide={boardSlide(slide, board)} ctx={{ ...ctx, single: true, ink: {} }} />
      {showNames &&
        boardElements(board).map((e) => (
          <span key={e.id} className="pointer-events-none absolute whitespace-nowrap rounded-full bg-slate-800/80 px-3 py-0.5 text-xl font-semibold text-white" style={{ left: e.x, top: Math.max(0, e.y - 36) }}>
            {e.by?.name}
          </span>
        ))}
    </div>
  )
}

// 칠판용 모둠 슬라이드: 모둠마다 꾸민 장을 격자로 (수업 자료 장과 구분되게 보라 테두리·'모둠 응답' 표시)
function GroupBoardsGrid({ slide, ctx }) {
  const gs = groupsOf(ctx.session)
  const groups = gs.length ? gs : [0]
  const boards = ctx.groupWork?.boards || {}
  const k = groups.length
  const cols = k <= 1 ? 1 : k <= 4 ? 2 : k <= 6 ? 3 : 4
  const rows = Math.ceil(k / cols)
  const pad = 24
  const gap = 20
  const head = 72
  const label = 40
  const cellW = (STAGE_W - pad * 2 - gap * (cols - 1)) / cols
  const cellH = (STAGE_H - head - pad - gap * (rows - 1)) / rows - label
  const scale = Math.min(cellW / STAGE_W, cellH / STAGE_H)
  return (
    <div className="relative overflow-hidden bg-violet-950 font-sans" style={{ width: STAGE_W, height: STAGE_H }}>
      <div className="flex items-center gap-4 px-8 text-white" style={{ height: head }}>
        <span className="rounded-xl bg-violet-500 px-4 py-1 text-2xl font-bold">👥 팀 응답</span>
        <span className="truncate text-3xl font-bold">{slide.title}</span>
      </div>
      <div className="grid justify-center" style={{ gridTemplateColumns: `repeat(${cols}, ${STAGE_W * scale}px)`, gap, padding: `0 ${pad}px` }}>
        {groups.map((g) => {
          const board = boards[groupDocId(slide.id, ctx.session?.groupPart, g)]
          return (
            <div key={g}>
              <div className="flex items-center gap-2 text-white" style={{ height: label }}>
                <span className="rounded-lg bg-white px-3 text-xl font-black text-violet-800">{groupLabel(g) || '전체'}</span>
                <span className="truncate text-xl text-white/70">{boardElements(board).length}개</span>
              </div>
              <div className="overflow-hidden rounded-xl ring-4 ring-violet-400" style={{ width: STAGE_W * scale, height: STAGE_H * scale }}>
                <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}>
                  <BoardView slide={slide} board={board} ctx={ctx} showNames={false} />
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// 칠판용 모둠별 슬라이드: 버전마다 축소해 격자로, 어느 모둠이 어느 버전인지 표시. 판서는 격자 위에 그대로
function GroupVersionsGrid({ slide, versions, ctx }) {
  const k = versions.length
  const cols = k <= 4 ? 2 : k <= 6 ? 3 : 4
  const rows = Math.ceil(k / cols)
  const pad = 24
  const gap = 20
  const head = 72
  const label = 40
  const cellW = (STAGE_W - pad * 2 - gap * (cols - 1)) / cols
  const cellH = (STAGE_H - head - pad - gap * (rows - 1)) / rows - label
  const scale = Math.min(cellW / STAGE_W, cellH / STAGE_H)
  const inner = { ...ctx, single: true, ink: {} }
  return (
    <div className="relative overflow-hidden bg-slate-800 font-sans" style={{ width: STAGE_W, height: STAGE_H }}>
      <div className="flex items-center gap-4 px-8 text-white" style={{ height: head }}>
        <span className="rounded-xl bg-violet-500 px-4 py-1 text-2xl font-bold">👥 팀별 활동</span>
        <span className="truncate text-3xl font-bold">{slide.title}</span>
      </div>
      <div className="grid justify-center" style={{ gridTemplateColumns: `repeat(${cols}, ${STAGE_W * scale}px)`, gap, padding: `0 ${pad}px` }}>
        {versions.map((v, i) => {
          const gs = ctx.index.groupsSeeing(slide, i, ctx.session)
          return (
            <div key={v.id}>
              <div className="flex items-center gap-2 text-white" style={{ height: label }}>
                <span className="rounded-lg bg-white px-3 text-xl font-black text-slate-800">{versionLabel(i)}</span>
                <span className="truncate text-xl text-white/80">{gs.length ? gs.map((g) => `${g}팀`).join(' · ') : '배정된 팀 없음'}</span>
              </div>
              <div className="overflow-hidden rounded-xl ring-2 ring-white/20" style={{ width: STAGE_W * scale, height: STAGE_H * scale }}>
                <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}>
                  <SlideCanvas slide={v} ctx={inner} />
                </div>
              </div>
            </div>
          )
        })}
      </div>
      <InkStrokes strokes={ctx.ink?.[slide.id]} />
    </div>
  )
}

export function ElementView({ element: e, slide, ctx }) {
  switch (e.type) {
    case 'text':
      return <TextView element={e} ctx={ctx} />
    case 'image':
      return e.content.src ? (
        e.content.gif && !editing(ctx) ? (
          <GifPause>
            <ImageView element={e} />
          </GifPause>
        ) : (
          <ImageView element={e} />
        )
      ) : (
        // 빈 그림 칸은 편집기에서만 보이는 자리표시자 (누르면 그림 고르기 — CanvasEditor)
        editing(ctx) && (
          <div className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-4 border-dashed border-slate-300 bg-white/40 text-slate-400">
            <span className="text-6xl">🖼️</span>
            <span className="text-2xl font-semibold">눌러서 그림 넣기</span>
            <span className="text-lg">파일을 끌어 놓아도 돼요</span>
          </div>
        )
      )
    case 'shape':
      return <ShapeView style={e.style} />
    case 'widget':
      return e.content.widget === 'blocks' ? <Blocks blocks={e.content.blocks || []} large /> : null
    case 'qr':
      return <QrCard ctx={ctx} />
    case 'ink':
      return <InkStrokes strokes={e.content.strokes} className="h-full w-full" />
    case 'video':
      return <VideoView element={e} ctx={ctx} />
    case 'result':
      if (ctx.viewer === 'student') return <StudentResultPlaceholder kind={e.content.kind} />
      return <ResultView kind={e.content.kind} element={e} slide={slide} ctx={ctx} />
    default:
      return null
  }
}

function TextView({ element: e, ctx }) {
  const s = e.style || {}
  return (
    <div
      className="flex h-full w-full whitespace-pre-wrap break-keep"
      style={{
        fontSize: s.fontSize || 32,
        fontFamily: s.fontFamily || undefined,
        fontWeight: s.fontWeight || 400,
        fontStyle: s.italic ? 'italic' : undefined,
        textDecoration: s.underline ? 'underline' : undefined,
        color: s.color || '#0f172a',
        background: s.bg || 'transparent',
        borderRadius: s.radius || 0,
        boxShadow: s.shadow ? '0 8px 18px rgba(15, 23, 42, 0.18)' : undefined,
        padding: s.bg ? s.padding ?? '0 16px' : s.padding ?? 0,
        lineHeight: s.lineHeight || 1.35,
        textAlign: s.align || 'left',
        justifyContent: s.align === 'center' ? 'center' : s.align === 'right' ? 'flex-end' : 'flex-start',
        alignItems: s.valign === 'middle' ? 'center' : s.valign === 'bottom' ? 'flex-end' : 'flex-start',
      }}
    >
      {e.content.html ? (
        <div className="rich w-full" style={{ textAlign: s.align || 'left' }} dangerouslySetInnerHTML={{ __html: renderMathHtml(sanitizeHtml(ctx.viewer === 'editor' ? e.content.html : fillTokens(e.content.html, ctx))) }} />
      ) : (
        <span className="w-full" style={{ textAlign: s.align || 'left' }}>
          {ctx.viewer === 'editor' ? e.content.text || '' : fillTokens(e.content.text || '', ctx)}
        </span>
      )}
    </div>
  )
}

// 그림: 자르기(crop: 원본에서 보일 부분의 비율 x·y·w·h), 테두리, 그림자
function ImageView({ element: e }) {
  const s = e.style || {}
  const c = e.content.crop
  const frame = {
    borderRadius: s.radius || 0,
    border: s.borderWidth ? `${s.borderWidth}px solid ${s.borderColor || '#ffffff'}` : undefined,
    boxShadow: s.shadow ? '0 12px 32px rgba(15, 23, 42, 0.28)' : undefined,
  }
  if (c) {
    return (
      <div className="relative h-full w-full overflow-hidden" style={frame}>
        <img
          src={e.content.src}
          alt={e.content.alt || ''}
          draggable={false}
          className="absolute max-w-none"
          style={{ width: `${100 / c.w}%`, height: `${100 / c.h}%`, left: `${(-c.x / c.w) * 100}%`, top: `${(-c.y / c.h) * 100}%` }}
        />
      </div>
    )
  }
  return <img src={e.content.src} alt={e.content.alt || ''} draggable={false} className="h-full w-full" style={{ objectFit: s.fit || 'contain', ...frame }} />
}

const editing = (ctx) => ctx.viewer === 'editor'

// 움직이는 GIF: 누르면 지금 프레임에서 멈추고(그 프레임을 캔버스에 덮음), 다시 누르면 계속 — 화면마다 따로
function GifPause({ children }) {
  const box = useRef(null)
  const canvas = useRef(null)
  const [paused, setPaused] = useState(false)
  const toggle = (ev) => {
    ev.stopPropagation()
    if (paused) return setPaused(false)
    const img = box.current?.querySelector('img')
    const c = canvas.current
    if (!img || !c) return
    // 그림이 보이는 자리·크기 그대로 (자르기·맞춤 포함) 지금 프레임을 그린다
    const b = box.current.getBoundingClientRect()
    const r = img.getBoundingClientRect()
    const k = box.current.offsetWidth / (b.width || 1) // 무대 축소 비율 되돌리기
    c.width = box.current.offsetWidth
    c.height = box.current.offsetHeight
    const ctx2d = c.getContext('2d')
    ctx2d.clearRect(0, 0, c.width, c.height)
    // object-fit: contain/cover 계산
    const fit = getComputedStyle(img).objectFit
    let [x, y, w, h] = [(r.left - b.left) * k, (r.top - b.top) * k, r.width * k, r.height * k]
    if (fit === 'contain' || fit === 'cover') {
      const s = (fit === 'contain' ? Math.min : Math.max)(w / img.naturalWidth, h / img.naturalHeight)
      const dw = img.naturalWidth * s
      const dh = img.naturalHeight * s
      x += (w - dw) / 2
      y += (h - dh) / 2
      w = dw
      h = dh
    }
    try {
      ctx2d.save()
      ctx2d.beginPath()
      ctx2d.rect(0, 0, c.width, c.height)
      ctx2d.clip()
      ctx2d.drawImage(img, x, y, w, h)
      ctx2d.restore()
    } catch {
      // 다른 주소의 그림이라 그릴 수 없으면 멈춤 대신 아무것도 안 함
      return
    }
    setPaused(true)
  }
  return (
    <div ref={box} className="relative h-full w-full cursor-pointer" onClick={toggle} title={paused ? '다시 움직이기' : '멈추기'}>
      {children}
      <canvas ref={canvas} className="pointer-events-none absolute inset-0 h-full w-full" style={{ visibility: paused ? 'visible' : 'hidden' }} />
      {paused && <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-slate-900/70 px-4 py-1 text-3xl text-white">⏸</span>}
    </div>
  )
}

// 유튜브: 칠판에서만 재생. 발표자 미리보기는 칠판 조작 버튼, 학생 태블릿은 안내만, 편집기는 썸네일
function VideoView({ element: e, ctx }) {
  const { youtubeId: id, start, end } = e.content
  const radius = e.style?.radius || 0
  const frame = useRef(null)
  const cmd = ctx.videoCmd
  useEffect(() => {
    if (cmd && cmd.id === e.id) ytCommand(frame.current, cmd.cmd === 'play' ? 'playVideo' : 'pauseVideo')
  }, [cmd?.n])
  if (!id) {
    return <div className="flex h-full w-full items-center justify-center rounded-2xl border-4 border-dashed border-slate-300 text-2xl text-slate-400">▶ 유튜브 주소를 넣어 주세요</div>
  }
  if (ctx.viewer === 'stage' && !ctx.preview) {
    return (
      <iframe
        ref={frame}
        title="유튜브 영상"
        src={embedUrl(id, { start, end })}
        className="h-full w-full bg-black"
        style={{ borderRadius: radius }}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
      />
    )
  }
  const student = ctx.viewer === 'student'
  return (
    <div className="relative h-full w-full overflow-hidden bg-black" style={{ borderRadius: radius }}>
      <img src={thumbOf(id)} alt="" draggable={false} className={`h-full w-full object-cover ${student ? 'opacity-40' : ''}`} />
      {student ? (
        <div className="absolute inset-0 flex items-center justify-center p-8 text-center text-4xl font-bold text-white">📺 영상은 칠판에서 함께 봐요</div>
      ) : ctx.preview && ctx.onVideo ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 bg-black/30">
          <div className="flex gap-6">
            <button type="button" className="rounded-3xl bg-red-600 px-12 py-6 text-6xl font-bold text-white shadow-lg" onClick={(ev) => { ev.stopPropagation(); ctx.onVideo(e.id, 'play') }}>
              ▶ 재생
            </button>
            <button type="button" className="rounded-3xl bg-white px-12 py-6 text-6xl font-bold text-slate-800 shadow-lg" onClick={(ev) => { ev.stopPropagation(); ctx.onVideo(e.id, 'pause') }}>
              ⏸ 정지
            </button>
          </div>
          <span className="rounded-xl bg-black/60 px-4 py-1 text-3xl text-white">칠판 창에서 재생돼요</span>
        </div>
      ) : (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-32 w-44 items-center justify-center rounded-3xl bg-red-600 text-6xl text-white shadow-lg">▶</span>
        </div>
      )}
    </div>
  )
}

const POLYGONS = {
  triangle: '50,2 98,98 2,98',
  star: '50,3 61,37 97,37 68,59 79,95 50,73 21,95 32,59 3,37 39,37',
  diamond: '50,2 98,50 50,98 2,50',
}

function ShapeView({ style: s }) {
  const stroke = s.stroke && s.stroke !== 'transparent' ? s.stroke : 'none'
  const sw = s.strokeWidth || 0
  if (POLYGONS[s.shape]) {
    return (
      <svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100" overflow="visible">
        <polygon points={POLYGONS[s.shape]} fill={s.fill || 'none'} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
    )
  }
  if (s.shape === 'bubble') {
    return (
      <svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100" overflow="visible">
        <path d="M8,2 H92 Q98,2 98,8 V68 Q98,74 92,74 H40 L22,96 L26,74 H8 Q2,74 2,68 V8 Q2,2 8,2 Z" fill={s.fill || '#ffffff'} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
    )
  }
  if (s.shape === 'ellipse') {
    return (
      <svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <ellipse cx="50" cy="50" rx={50 - sw / 4} ry={50 - sw / 4} fill={s.fill || 'none'} stroke={stroke} strokeWidth={sw / 2} vectorEffect="non-scaling-stroke" />
      </svg>
    )
  }
  if (s.shape === 'line' || s.shape === 'arrow') {
    return (
      <svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 10" overflow="visible">
        <defs>
          <marker id="arrowhead" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill={s.stroke || '#334155'} />
          </marker>
        </defs>
        <line x1="0" y1="5" x2="100" y2="5" stroke={s.stroke || '#334155'} strokeWidth={sw || 4} vectorEffect="non-scaling-stroke" markerEnd={s.shape === 'arrow' ? 'url(#arrowhead)' : undefined} />
      </svg>
    )
  }
  return <div className="h-full w-full" style={{ background: s.fill || 'transparent', border: sw ? `${sw}px solid ${stroke}` : undefined, borderRadius: s.radius || 0 }} />
}

function StudentResultPlaceholder({ kind }) {
  if (kind === 'progress' || kind === 'prompt') return null
  return <div className="flex h-full w-full items-center justify-center rounded-3xl border-4 border-dashed border-slate-300 bg-white/60 text-3xl text-slate-400">📺 전체 집계 결과는 스크린에서 함께 확인해요</div>
}
