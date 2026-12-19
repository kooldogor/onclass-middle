import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { InkStrokes, NoteBackground } from '../canvas/InkLayer.jsx'
import { noteItems, subscribeNote } from '../../services/notes.js'
import QRCode from 'qrcode'
import AnswerView from '../tasks/AnswerView.jsx'
import { STAGE_H, STAGE_W } from '../../lessons/model.js'
import { groupLabel, versionLabel } from '../../lessons/lessonIndex.js'
import { answerContrib, boardContrib, describeContrib, groupAnswerValue, groupDocId } from '../../lessons/groupWork.js'
import SlideCanvas, { BoardView } from '../canvas/SlideCanvas.jsx'
import { useFollowScroll } from '../../hooks/useSpotScroll.js'

export { STAGE_W, STAGE_H }

// 1600×900 무대를 상자 크기에 맞게 확대·축소한다 (칠판, 발표자 미리보기 공용)
export function ScaledStage({ children, className = '' }) {
  const ref = useRef(null)
  const [scale, setScale] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => setScale(Math.min(el.clientWidth / STAGE_W, el.clientHeight / STAGE_H))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`}>
      <div
        className="absolute left-1/2 top-1/2 origin-center"
        style={{ width: STAGE_W, height: STAGE_H, transform: `translate(-50%, -50%) scale(${scale || 0.0001})` }}
      >
        {children}
      </div>
    </div>
  )
}

export function joinUrl(code) {
  return `${window.location.origin}/join?code=${code}`
}

export function JoinQR({ code, size = 280 }) {
  return code ? <UrlQR url={joinUrl(code)} size={size} alt="수업 참여 QR 코드" /> : <div style={{ width: size, height: size }} />
}

export function UrlQR({ url, size = 280, alt = 'QR 코드' }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    if (url) QRCode.toDataURL(url, { width: size * 2, margin: 1 }).then(setSrc)
  }, [url, size])
  return src ? <img src={src} width={size} height={size} alt={alt} className="mx-auto rounded-xl bg-white" /> : <div className="mx-auto" style={{ width: size, height: size }} />
}

// 학생 응답 크게 띄우기
// spotlight: { uid, taskId } 학생 한 명 · { group, groupPart, taskId } 모둠 공동 답 · { group, groupPart, board: 장ID } 모둠 슬라이드
//            · { group, versionOf: 기본 장ID, ver } 모둠별 슬라이드에서 그 모둠이 받은 과제 장
//            · { uid, notes: 장ID } 학생 필기 (그 장 + 학생이 쓴 필기)
// ctx: 과제 장을 그릴 캔버스 맥락 (칠판·발표자 미리보기의 ctx)
export function SpotlightOverlay({ spotlight, members, responses, index, groupWork, ctx }) {
  if (spotlight.notes) return <NotesSpotlight spotlight={spotlight} members={members} index={index} ctx={ctx} />
  if (spotlight.versionOf) return <VersionSpotlight spotlight={spotlight} index={index} ctx={{ members, responses, groupWork, index, viewer: 'stage', ...ctx }} />
  if (spotlight.board) return <BoardSpotlight spotlight={spotlight} index={index} groupWork={groupWork} />
  if (spotlight.group != null && spotlight.taskId) return <GroupAnswerSpotlight spotlight={spotlight} index={index} groupWork={groupWork} />
  const m = members.find((x) => x.uid === spotlight.uid)
  const task = index.getActivity(spotlight.taskId)
  const value = responses[spotlight.uid]?.answers?.[spotlight.taskId]
  const view = responses[spotlight.uid]?.view
  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-white px-20 py-14 font-sans">
      <div className="mb-4 flex items-center gap-4">
        {m?.group > 0 && <span className="rounded-xl bg-brand px-4 py-2 text-3xl font-bold text-white">{groupLabel(m.group)}</span>}
        <span className="text-4xl font-bold text-slate-900">{m?.name || '학생'}</span>
        <span className="text-2xl text-slate-500">의 생각</span>
      </div>
      <p className="mb-6 text-2xl text-slate-500">{task?.prompt}</p>
      <ScrollBox y={view?.taskId === spotlight.taskId ? view.y : null}>{task && <AnswerView task={task} value={value} large />}</ScrollBox>
    </div>
  )
}

// 긴 답은 칠판에서 직접 스크롤(터치·휠)하고, 학생이 자기 태블릿에서 내린 만큼 따라간다
function ScrollBox({ y = null, children }) {
  const ref = useRef(null)
  useFollowScroll(ref, y)
  return (
    <div ref={ref} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-4" style={{ touchAction: 'pan-y' }}>
      {children}
    </div>
  )
}

// ✍️ 학생 필기: 그 장 위에 학생 필기를 겹쳐 칠판 전체에
function NotesSpotlight({ spotlight, members, index, ctx }) {
  const [note, setNote] = useState(null)
  const sid = ctx?.session?.id
  useEffect(() => (sid ? subscribeNote(sid, spotlight.uid, spotlight.notes, setNote) : undefined), [sid, spotlight.uid, spotlight.notes])
  const slide = index.slides.find((s) => s.id === spotlight.notes) || index.slides.flatMap((s) => index.versionsOf?.(s) || []).find((s) => s.id === spotlight.notes)
  const m = members.find((x) => x.uid === spotlight.uid)
  return (
    <div className="absolute inset-0 z-20 bg-white">
      {slide && <SlideCanvas slide={slide} ctx={{ ...ctx, single: true, viewer: 'stage' }} />}
      {note && <NoteBackground bg={note.bg} />}
      {note && <InkStrokes strokes={noteItems(note)} />}
      <div className="absolute left-6 top-6 flex items-center gap-3 rounded-2xl bg-slate-900/85 px-5 py-3 font-sans text-white shadow-xl">
        <span className="text-3xl">✍️</span>
        {m?.group > 0 && <span className="rounded-lg bg-brand px-3 py-1 text-2xl font-bold">{groupLabel(m.group)}</span>}
        <span className="text-3xl font-bold">{m?.name || '학생'}</span>
        <span className="text-2xl text-white/80">의 필기</span>
      </div>
    </div>
  )
}

// 모둠별 슬라이드: 그 모둠이 받은 버전 장을 칠판 전체에
function VersionSpotlight({ spotlight, index, ctx }) {
  const base = index.slides.find((s) => s.id === spotlight.versionOf)
  const slide = base && index.versionsOf(base)[spotlight.ver || 0]
  if (!slide) return null
  return (
    <div className="absolute inset-0 z-20 bg-white font-sans">
      <SlideCanvas slide={slide} ctx={ctx} />
      <div className="absolute left-6 top-6 z-10 flex items-center gap-3 rounded-2xl bg-violet-600/95 px-5 py-2 text-white shadow-lg">
        <span className="text-3xl font-black">👥 {groupLabel(spotlight.group) || '전체'} 과제</span>
        <span className="text-xl text-white/85">{versionLabel(spotlight.ver || 0)}</span>
      </div>
    </div>
  )
}

// 모둠 공동 답 크게 (작성 기록 함께)
function GroupAnswerSpotlight({ spotlight, index, groupWork }) {
  const task = index.getActivity(spotlight.taskId)
  const doc = groupWork?.answers?.[groupDocId(spotlight.taskId, spotlight.groupPart, spotlight.group)]
  const names = answerContrib(doc).map((c) => c.name)
  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-white px-20 py-14 font-sans">
      <div className="mb-4 flex items-center gap-4">
        <span className="rounded-xl bg-violet-600 px-4 py-2 text-3xl font-bold text-white">👥 {groupLabel(spotlight.group) || '전체'}</span>
        <span className="text-4xl font-bold text-slate-900">팀 공동 의견</span>
        {names.length > 0 && <span className="text-2xl text-slate-500">함께 쓴 사람: {names.join(', ')}</span>}
      </div>
      <p className="mb-6 text-2xl text-slate-500">{task?.prompt}</p>
      <ScrollBox>{task && <AnswerView task={task} value={groupAnswerValue(doc)} large />}</ScrollBox>
    </div>
  )
}

// 모둠 슬라이드 크게 (넣은 사람 이름표 + 모둠원별 기여)
function BoardSpotlight({ spotlight, index, groupWork }) {
  const slide = index.slides.find((s) => s.id === spotlight.board)
  const board = groupWork?.boards?.[groupDocId(spotlight.board, spotlight.groupPart, spotlight.group)]
  if (!slide) return null
  const contrib = boardContrib(board)
  return (
    <div className="absolute inset-0 z-20 bg-white font-sans">
      <BoardView slide={slide} board={board} ctx={{ viewer: 'stage', index }} />
      <div className="absolute left-6 top-6 flex items-center gap-3 rounded-2xl bg-violet-600/95 px-5 py-2 text-white shadow-lg">
        <span className="text-3xl font-black">👥 {groupLabel(spotlight.group) || '전체'} 발표</span>
        {contrib.length > 0 && <span className="text-xl text-white/85">{contrib.map((c) => `${c.name}(${describeContrib(c)})`).join(' · ')}</span>}
      </div>
    </div>
  )
}
