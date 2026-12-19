import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.jsx'
import { useSessionLive } from '../../hooks/useSessionLive.js'
import { usePresenterChannel } from '../../hooks/usePresenterChannel.js'
import { setCurrentSlide, setHidden, setPointer, setSpotlight, updateSession } from '../../services/session.js'
import { addLiveSlide, addStroke, removeLiveSlide, removeStrokes, setInk } from '../../services/live.js'
import { createLesson } from '../../services/lessons.js'
import { useSessionLesson } from '../../hooks/useSessionLesson.js'
import { bakeInk, mergeLiveSlides } from '../../lessons/liveSlides.js'
import { Spinner } from '../../components/common/ui.jsx'
import { PenBoard } from './Pen.jsx'

// 스크린 창 (프로젝터 · 아이패드/갤럭시 탭 · 전자칠판 공용)
//   ?mode=projector : 프로젝터 전용 (도구 막대·편집 UI 없이 순수 발표 화면 + 실시간 판서·레이저 포인터·결과만)
//   ?mode=tablet    : 아이패드(Apple Pencil)·갤럭시 탭(S펜) 연동 모드 (펜 기본 선택 + 발표자 노트 + 레이저 포인터)
//   기본(/screen)   : 통합 스크린·판서 화면
export default function Screen() {
  const { sessionId } = useParams()
  const [params] = useSearchParams()
  const { user } = useAuth()
  const mode = params.get('mode') === 'projector' ? 'projector' : params.get('mode') === 'tablet' ? 'tablet' : 'board'
  const { session, members, responses, groupWork } = useSessionLive(sessionId)
  const [local, setLocal] = useState({}) // 발표자 창에서 온 즉시 반영 값 (Firestore가 따라오면 지움)
  const [drafts, setDrafts] = useState({}) // 같은 기기의 다른 창에서 쓰는 중인 획 { 획ID: { slideId, stroke } }
  const [videoCmd, setVideoCmd] = useState(null) // 유튜브 ▶/⏸ { id, cmd, n }
  const [localPointer, setLocalPointer] = useState(null) // 즉시 반영 레이저 포인터
  const lastRemoteVideo = useRef(null)
  const pointerThrottle = useRef({ last: 0, timer: null, pending: null })

  const post = usePresenterChannel(sessionId, (msg) => {
    if (msg.type === 'slide') setLocal((l) => ({ ...l, index: msg.index, spotlight: null }))
    if (msg.type === 'spotlight') setLocal((l) => ({ ...l, spotlight: msg.spotlight }))
    if (msg.type === 'video') setVideoCmd((v) => ({ id: msg.id, cmd: msg.cmd, n: (v?.n || 0) + 1 }))
    if (msg.type === 'pointer') setLocalPointer(msg.pointer)
    if (msg.type === 'ink' && msg.stroke) setDrafts((d) => ({ ...d, [msg.stroke.id]: { slideId: msg.slideId, stroke: msg.stroke } }))
  })
  const postRef = useRef(post)
  postRef.current = post

  useEffect(() => setLocal({}), [session?.currentSlide, session?.currentSlideId, session?.spotlight?.uid, session?.spotlight?.taskId, session?.spotlight?.versionOf, session?.spotlight?.ver, session?.spotlight?.group, session?.spotlight?.board, session?.spotlight?.notes])

  // 다른 기기(노트북 ↔ 프로젝터 PC)에서 보낸 유튜브 재생 명령 수신
  useEffect(() => {
    const vc = session?.videoCmd
    if (!vc?.k) return
    if (lastRemoteVideo.current === null) {
      lastRemoteVideo.current = vc.k
      return
    }
    if (vc.k !== lastRemoteVideo.current) {
      lastRemoteVideo.current = vc.k
      setVideoCmd((v) => ({ id: vc.id, cmd: vc.cmd, n: (v?.n || 0) + 1 }))
    }
  }, [session?.videoCmd?.k])

  // Firestore에서 새 레이저 포인터가 도착하면 로컬 임시 상태 정리
  useEffect(() => {
    if (session?.pointer?.at) setLocalPointer(null)
  }, [session?.pointer?.at])

  // 레이저 포인터 전송: 같은 기기는 즉시(BroadcastChannel), 다른 기기(태블릿 → 프로젝터)는 85ms 간격으로 Firestore 동기화
  const emitPointer = useCallback(
    (p) => {
      const payload = p?.on ? { x: p.x, y: p.y, on: true, at: Date.now() } : { on: false, at: Date.now() }
      setLocalPointer(payload)
      postRef.current({ type: 'pointer', pointer: payload })
      const st = pointerThrottle.current
      if (!payload.on) {
        clearTimeout(st.timer)
        st.timer = null
        st.pending = null
        st.last = Date.now()
        setPointer(sessionId, payload).catch(() => {})
        return
      }
      const now = Date.now()
      if (now - st.last >= 85) {
        st.last = now
        setPointer(sessionId, payload).catch(() => {})
      } else {
        st.pending = payload
        if (!st.timer) {
          st.timer = setTimeout(() => {
            st.timer = null
            if (st.pending) {
              st.last = Date.now()
              const next = st.pending
              st.pending = null
              setPointer(sessionId, next).catch(() => {})
            }
          }, 85 - (now - st.last))
        }
      }
    },
    [sessionId],
  )
  useEffect(() => () => clearTimeout(pointerThrottle.current.timer), [])

  const { lesson, live, index: lessonIndex, ink: savedInk } = useSessionLesson(sessionId, session)
  // 저장된 판서 + 아직 저장이 따라오지 않은 다른 창의 획
  const ink = useMemo(() => {
    const out = { ...savedInk }
    for (const { slideId, stroke } of Object.values(drafts)) {
      if (!(out[slideId] || []).some((s) => s.id === stroke.id)) out[slideId] = [...(out[slideId] || []), stroke]
    }
    return out
  }, [savedInk, drafts])
  useEffect(() => setDrafts({}), [savedInk])

  const stageExtra = useMemo(() => ({ videoCmd }), [videoCmd])
  const activePointer = localPointer ?? session?.pointer ?? null

  useEffect(() => {
    document.title = mode === 'projector' ? '프로젝터 · OnClass' : mode === 'tablet' ? '태블릿 판서 · OnClass' : '스크린 · OnClass'
  }, [mode])

  if (session === undefined || (session && !lessonIndex)) return <Spinner />
  if (!session) return <p className="p-8">수업을 찾을 수 없어요.</p>

  const store = {
    mode,
    session,
    members,
    responses,
    groupWork,
    index: lessonIndex,
    ink,
    live,
    baseSlides: lesson.slides || [],
    cur: local.index,
    spot: 'spotlight' in local ? local.spotlight : undefined,
    pointer: activePointer,
    setPointer: emitPointer,
    stageExtra,
    startTool: mode === 'projector' ? 'hand' : params.get('pen') || mode === 'tablet' ? 'pen' : 'hand',
    go: (i, id) => {
      setLocal({ index: i, spotlight: null })
      post({ type: 'slide', index: i })
      // 새로 만든 즉석 슬라이드는 아직 색인에 없을 수 있음 → 바로 앞 장의 자료(차시)
      const at = lessonIndex.slideIndexOf(id)
      return setCurrentSlide(session, i, id, lessonIndex.partOf(at >= 0 ? at : i - 1))
    },
    addStroke: (slideId, s) => addStroke(sessionId, slideId, s),
    removeStrokes: (slideId, list) => removeStrokes(sessionId, slideId, list),
    setInk: (slideId, list) => setInk(sessionId, slideId, list),
    addLive: (slide) => addLiveSlide(sessionId, slide),
    removeLive: (id) => removeLiveSlide(sessionId, id),
    spotlight: (sp) => {
      setLocal((l) => ({ ...l, spotlight: sp }))
      post({ type: 'spotlight', spotlight: sp })
      return setSpotlight(sessionId, sp)
    },
    setHidden: (aid, h) => setHidden(sessionId, aid, h),
    toggleBlackout: () => updateSession(sessionId, { blackout: !session.blackout }),
    post,
    backHref: `/t/${sessionId}/presenter`,
    // 판서와 즉석 슬라이드를 굳혀 내 자료 복사본으로
    saveAsLesson: async () => {
      const id = await createLesson(
        user,
        { title: `${session.lessonTitle || lesson.title || '강의'} · ${session.classLabel || ''} 판서`, subject: lesson.subject, grade: lesson.grade, unit: lesson.unit, sourceLessonId: lesson.id },
        bakeInk(mergeLiveSlides(lesson.slides, live), savedInk),
      )
      return `/t/lessons/${id}/edit`
    },
  }
  return <PenBoard store={store} />
}
