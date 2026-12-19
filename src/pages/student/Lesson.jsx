import { useEffect, useMemo, useRef, useState } from 'react'
import { serverTimestamp } from 'firebase/firestore'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.jsx'
import { useAutosave } from '../../hooks/useAutosave.js'
import { moveMember, saveAnswers, subscribeMember, subscribeMyResponse, subscribeSession } from '../../services/session.js'
import { deleteAnswerPhoto, uploadAnswerPhoto } from '../../services/storage.js'
import { putNoteItems, removeNoteItems, setNoteBg, subscribeMyNotes } from '../../services/notes.js'
import { AnswerMediaContext } from '../../components/tasks/AnswerMedia.jsx'
import { useSessionLesson } from '../../hooks/useSessionLesson.js'
import { currentIndexOf, groupLabel, memberGroup, partSession } from '../../lessons/lessonIndex.js'
import GroupPicker from '../../components/common/GroupPicker.jsx'
import StudentSlide from '../../components/slides/StudentSlide.jsx'
import SlideJump from '../../components/slides/SlideJump.jsx'
import { isAnswered } from '../../lesson/tasks.js'
import { Button, SaveBadge, Spinner } from '../../components/common/ui.jsx'

export default function Lesson() {
  const { sessionId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [rawSession, setSession] = useState(undefined)
  const [member, setMember] = useState(null)
  const [answers, setAnswers] = useState({})
  const [changingGroup, setChangingGroup] = useState(false)
  const [viewIndex, setViewIndex] = useState(null) // 혼자 넘겨 보는 장 (null = 선생님이 마지막으로 보여 준 장)
  const [myNotes, setMyNotes] = useState({}) // ✍️ 내 필기 { 장ID: 문서 }
  const [jumpOpen, setJumpOpen] = useState(false) // 📑 장 목록
  const [noteOpen, setNoteOpen] = useState(false) // 필기 화면 — 선생님이 장을 넘겨도 열린 채 새 장으로
  const loaded = useRef(false)
  const topRef = useRef(null)

  const { schedule, status } = useAutosave((batch) => saveAnswers(sessionId, user.uid, batch))
  const { index: lessonIndex, ink } = useSessionLesson(sessionId, rawSession)

  useEffect(() => subscribeSession(sessionId, setSession), [sessionId])
  useEffect(() => subscribeMember(sessionId, user.uid, (m) => (m ? setMember(m) : navigate(`/join`, { replace: true }))), [sessionId, user.uid])
  useEffect(
    () =>
      subscribeMyResponse(sessionId, user.uid, (res) => {
        // 처음 한 번만 서버 값으로 채우고, 이후엔 내가 쓰는 값을 우선한다
        if (!loaded.current && res) {
          loaded.current = true
          setAnswers(res.answers || {})
        }
      }),
    [sessionId, user.uid],
  )

  useEffect(() => subscribeMyNotes(sessionId, user.uid, setMyNotes), [sessionId, user.uid])

  // 교수님이 슬라이드를 넘기거나 '넘겨 보기'를 끄면 따라가기로 돌아간다
  const teacherIndex = rawSession && lessonIndex ? currentIndexOf(rawSession, lessonIndex) : 0
  const browseOn = Boolean(rawSession?.browse)
  useEffect(() => {
    setViewIndex(null)
    topRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [teacherIndex, browseOn])

  // 서술형 사진 첨부: 내 수업 폴더에 올리고, 뺀 사진은 지운다
  const media = useMemo(() => ({ upload: (file) => uploadAnswerPhoto(sessionId, user.uid, file), remove: deleteAnswerPhoto }), [sessionId, user.uid])
  const notes = useMemo(
    () => ({
      mine: myNotes,
      open: noteOpen,
      setOpen: setNoteOpen,
      api: (slideId) => ({
        put: (items) => putNoteItems(sessionId, user.uid, slideId, items),
        remove: (ids) => removeNoteItems(sessionId, user.uid, slideId, ids),
        setBg: (bg) => setNoteBg(sessionId, user.uid, slideId, bg),
        upload: (file) => uploadAnswerPhoto(sessionId, user.uid, file),
      }),
    }),
    [myNotes, noteOpen, sessionId, user.uid],
  )

  if (rawSession === undefined || !member || (rawSession && !lessonIndex)) return <Spinner />
  if (rawSession === null) return <p className="p-8 text-center">수업을 찾을 수 없어요.</p>

  // 선생님이 '참여 닫기'한 수업: 처음부터 끝까지 넘겨 보며 판서·자료·내 답과 메모를 보기만 한다 (규칙도 저장을 막는다)
  // 열린 수업은 선생님 화면만 따라간다 — 선생님이 '📖 넘겨 보기'(session.browse)를 켜면 지금까지 보여 준 장까지 혼자 넘겨 본다
  // (쉬는 시간·자습 때 앞 화면·판서를 다시 보기. 답과 메모는 그대로 쓸 수 있고, 아직 안 나간 장은 열리지 않는다)
  const closed = rawSession.active === false
  const SLIDES = lessonIndex.slides
  const free = closed || browseOn
  const lastIndex = closed ? SLIDES.length - 1 : Math.min(Math.max(rawSession.maxSlide ?? 0, teacherIndex), SLIDES.length - 1)
  const index = free ? Math.min(viewIndex ?? teacherIndex, lastIndex) : teacherIndex
  const away = !closed && browseOn && index !== teacherIndex
  // 보고 있는 장이 속한 자료(차시)의 모둠 편성 — 이어붙인 자료마다 모둠이 다를 수 있다
  const session = partSession(rawSession, lessonIndex.partOf(index))
  // 내 '지금 모둠' — 선생님이 수업 중 모둠을 끄거나 줄이면 0 (모둠을 다시 켜면 다시 고른다)
  const group = memberGroup(member, session)
  const needGroup = !closed && session.groupCount > 0 && !group
  const pickGroup = (g) => {
    setChangingGroup(false)
    return moveMember(sessionId, user.uid, g, session.groupPart || 0).catch((e) => console.error('모둠 저장 실패', e))
  }
  // 모둠 확정(잠금) 전에는 잘못 고른 모둠을 직접 바꿀 수 있다
  const locked = Boolean(session.groupLocked)
  // 모둠별 슬라이드는 내 모둠의 버전을 본다 (메모는 기본 장 기준)
  const baseSlide = SLIDES[index]
  const slide = lessonIndex.slideForGroup(baseSlide, group, session)

  const update = (id, value) => {
    if (closed) return
    setAnswers((a) => ({ ...a, [id]: value }))
    schedule(id, value)
  }
  // 퀴즈처럼 바로 저장해야 하는 답: 서버에는 서버 시각, 화면에는 이 기기 시각(점수 표시용)
  const saveNow = (id, value) => {
    if (closed) return
    setAnswers((a) => ({ ...a, [id]: { ...value, at: Date.now() } }))
    saveAnswers(sessionId, user.uid, { [id]: { ...value, at: serverTimestamp() } }).catch((e) => console.error('답 저장 실패', e))
  }

  return (
    <AnswerMediaContext.Provider value={closed ? null : media}>
      <div ref={topRef} className="min-h-full pb-24">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2">
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs text-slate-500">
                {[session.classLabel, groupLabel(group), member.name].filter(Boolean).join(' · ')}
              </div>
              <div className="truncate font-bold text-brand-dark">
                {slide.period ? `${slide.period}차시 · ` : ''}{slide.title}
              </div>
            </div>
            {!closed && session.groupCount > 0 && group > 0 && (
              <button
                type="button"
                disabled={locked}
                onClick={() => setChangingGroup(true)}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-violet-600 px-3 font-bold text-white disabled:bg-violet-100 disabled:text-violet-900"
                title={locked ? '교수님이 팀을 확정했어요' : '눌러서 팀 바꾸기'}
              >
                👥 {groupLabel(group)} <span className="text-xs font-medium opacity-80">{locked ? '🔒' : '바꾸기'}</span>
              </button>
            )}
            {!closed && <SaveBadge status={status} />}
            {free && (
              <Button variant="outline" size="sm" disabled={index === 0} onClick={() => setViewIndex(index - 1)} aria-label="이전 장">
                ◀
              </Button>
            )}
            {free ? (
              <button
                type="button"
                onClick={() => setJumpOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2 text-sm tabular-nums text-slate-700 ring-1 ring-slate-300 hover:bg-slate-100"
                title="장 목록 — 원하는 장으로 바로 가기"
              >
                📑 {index + 1}/{SLIDES.length}
              </button>
            ) : (
              <span className="w-14 text-center text-sm tabular-nums text-slate-600">
                {index + 1}/{SLIDES.length}
              </span>
            )}
            {free && (
              <Button variant="outline" size="sm" disabled={index >= lastIndex} onClick={() => setViewIndex(index + 1)} aria-label="다음 장">
                ▶
              </Button>
            )}
          </div>
          {!closed && browseOn && (
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-sky-50 px-3 py-2 text-center text-sm text-sky-900">
              <span>📖 넘겨 보기 시간이에요 · ◀ ▶나 📑 장 목록으로 지금까지 배운 장과 판서를 다시 볼 수 있어요</span>
              {away && (
                <button type="button" onClick={() => setViewIndex(null)} className="min-h-[40px] rounded-lg bg-sky-600 px-3 font-semibold text-white">
                  교수자 화면으로
                </button>
              )}
            </div>
          )}
          {closed && (
            <div className="flex flex-wrap items-center justify-center gap-x-3 bg-slate-100 py-2 text-center text-sm text-slate-700">
              <span>🗂 끝난 수업이에요 · 📑 장 목록이나 ◀ ▶로 처음부터 끝까지 복습할 수 있어요 (답과 메모는 보기만)</span>
              <Link to="/join" className="font-semibold text-brand underline">
                내 수업 목록
              </Link>
            </div>
          )}
        </header>

        {free && jumpOpen && (
          <SlideJump
            items={SLIDES.map((s, i) => {
              const shown = lessonIndex.slideForGroup(s, group, partSession(rawSession, lessonIndex.partOf(i)))
              const a = shown.activity
              const task = shown.groupBoard || a?.scope === 'group' ? 'group' : a?.id ? (isAnswered(a, answers[a.id]) ? 'done' : 'todo') : null
              return { index: i, title: shown.title, period: s.period, task, locked: i > lastIndex }
            })}
            current={index}
            onPick={(i) => {
              setJumpOpen(false)
              setViewIndex(i)
              topRef.current?.scrollIntoView()
            }}
            onClose={() => setJumpOpen(false)}
          />
        )}

        <main className="mx-auto max-w-6xl space-y-4 px-4 py-5">
          {changingGroup && !locked && !needGroup && (
            <div className="rounded-2xl bg-violet-50 p-4 ring-1 ring-violet-200">
              <div className="mb-3 flex items-center gap-2">
                <p className="flex-1 font-semibold text-violet-900">👥 지금 {groupLabel(group)}이에요 · 바꿀 팀을 눌러 주세요</p>
                <Button variant="ghost" size="sm" onClick={() => setChangingGroup(false)}>
                  그대로 두기
                </Button>
              </div>
              <GroupPicker count={session.groupCount} value={group} onChange={pickGroup} />
            </div>
          )}
          {needGroup && locked && (
            <div className="rounded-2xl bg-amber-50 p-4 text-amber-900 ring-1 ring-amber-200">
              🔒 교수님이 팀을 확정했는데 아직 내 팀이 없어요. 교수님께 팀 배정을 문의해 주세요.
            </div>
          )}
          {needGroup && !locked && (
            <div className="rounded-2xl bg-violet-50 p-4 ring-1 ring-violet-200">
              <p className="mb-3 font-semibold text-violet-900">{session.groupPart ? '👥 새 자료 · 팀을 새로 편성했어요 · 이번 팀을 골라 주세요' : '👥 팀 활동을 시작해요 · 내 팀을 골라 주세요'}</p>
              <GroupPicker count={session.groupCount} value={0} onChange={pickGroup} />
            </div>
          )}
          <StudentSlide key={slide.id} slide={slide} ctx={{ session, index: lessonIndex, slideIndex: index, total: SLIDES.length, members: [], responses: {}, ink, me: { uid: user.uid, name: member.name }, group, notes }} answers={answers} update={update} saveNow={saveNow} readOnly={closed} />
        </main>
      </div>
    </AnswerMediaContext.Provider>
  )
}
