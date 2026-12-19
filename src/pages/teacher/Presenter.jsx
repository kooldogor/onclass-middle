import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSessionLive } from '../../hooks/useSessionLive.js'
import { usePresenterChannel } from '../../hooks/usePresenterChannel.js'
import { useFullscreen } from '../../hooks/useFullscreen.js'
import { appendLesson, moveMember, resetQuiz, sendVideoCmd, setCurrentSlide, setHidden, setHiddenWord, setQuizPhase, setRep, setGroupLock, setRoleOverride, setSpotlight, setVersionOverride, startQuiz, updateSession } from '../../services/session.js'
import { LaserDot } from '../../components/ink/LaserOverlay.jsx'
import { HIDEABLE_TYPES, LIVE_LABELS, wordFrequency } from '../../components/canvas/liveResults.jsx'
import { isAnswered, summarize } from '../../lesson/tasks.js'
import { useSessionLesson } from '../../hooks/useSessionLesson.js'
import { currentIndexOf, groupLabel, groupsOf, isCover, isMemoId, memoId, roleForGroup, versionFor, versionLabel } from '../../lessons/lessonIndex.js'
import AppendLessonSheet from '../../components/teacher/AppendLessonSheet.jsx'
import SessionSettingsSheet from '../../components/teacher/SessionSettingsSheet.jsx'
import AutoGroupSheet from '../../components/teacher/AutoGroupSheet.jsx'
import { answerContrib, boardElements, groupAnswerValue, groupDocId, isGroupScope } from '../../lessons/groupWork.js'
import { ScaledStage, SpotlightOverlay, JoinQR, UrlQR, joinUrl } from '../../components/slides/Stage.jsx'
import SlideCanvas from '../../components/canvas/SlideCanvas.jsx'
import { useSlideNotes } from '../../hooks/useSlideNotes.js'
import AnswerView from '../../components/tasks/AnswerView.jsx'
import { ActivityTally } from '../../components/tasks/ActivityPreview.jsx'
import TabletView, { DeviceButtons } from '../../components/slides/TabletView.jsx'
import { Button, Spinner } from '../../components/common/ui.jsx'
import { PanelRow, VSplit, usePanelLayout } from '../../components/common/Panels.jsx'

// 발표자 화면 기본 배치 (교사가 바꾼 배치는 브라우저에 기억)
const DEFAULT_LAYOUT = { order: ['stage', 'activity', 'responses'], widths: { stage: 1.2, activity: 0.9, responses: 1 }, collapsed: {}, stageSplit: 0.62, studentDevice: 'landscape' }

export default function Presenter() {
  const { sessionId } = useParams()
  const { session, members, responses, groupWork } = useSessionLive(sessionId)
  const [localPointer, setLocalPointer] = useState(null)
  const [copiedUrl, setCopiedUrl] = useState('')
  const post = usePresenterChannel(sessionId, (msg) => {
    if (msg.type === 'pointer') setLocalPointer(msg.pointer)
  })
  useEffect(() => {
    if (session?.pointer?.at) setLocalPointer(null)
  }, [session?.pointer?.at])
  const { isFull, toggle: toggleFull } = useFullscreen()
  const [taskView, setTaskView] = useState(null)
  const [detail, setDetail] = useState(null)
  const [showQR, setShowQR] = useState(false)
  const [showPenQR, setShowPenQR] = useState(false)
  const [layout, setLayout, resetLayout] = usePanelLayout('classroom-live:presenterLayout', DEFAULT_LAYOUT)
  const { index: lessonIndex, ink } = useSessionLesson(sessionId, session)
  const SLIDES = lessonIndex?.slides || []

  const index = session && lessonIndex ? currentIndexOf(session, lessonIndex) : 0
  // 학생 화면 칸에서 눌러 본 답 (저장 안 함) — 장이 바뀌면 비운다
  const [tryAnswers, setTryAnswers] = useState({})
  const [previewVer, setPreviewVer] = useState(0) // 학생 화면 칸에서 보는 모둠별 버전
  const [showAppend, setShowAppend] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showAutoGroup, setShowAutoGroup] = useState(false)
  const [pendingJump, setPendingJump] = useState(null) // 이어붙인 자료 첫 장 위치 — 색인에 생기면 이동
  useEffect(() => {
    if (pendingJump != null && SLIDES.length > pendingJump) {
      go(pendingJump)
      setPendingJump(null)
    }
  }, [pendingJump, SLIDES.length])
  useEffect(() => {
    setTryAnswers({})
    setPreviewVer(0)
  }, [index])

  const go = (i) => {
    if (!session || i < 0 || i >= SLIDES.length) return
    post({ type: 'slide', index: i })
    setCurrentSlide(session, i, SLIDES[i].id, lessonIndex.partOf(i))
    setTaskView(null)
  }
  const spotlight = (sp) => {
    post({ type: 'spotlight', spotlight: sp })
    setSpotlight(sessionId, sp)
  }

  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) {
        e.preventDefault()
        go(index + 1)
      } else if (['ArrowLeft', 'PageUp'].includes(e.key)) {
        e.preventDefault()
        go(index - 1)
      } else if (e.key === 'b' || e.key === 'B' || e.key === '.') {
        updateSession(sessionId, { blackout: !session?.blackout })
      } else if (e.key === 'Escape') {
        if (detail) setDetail(null)
        else if (session?.spotlight) spotlight(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // ✍️ 지금 장의 학생 필기 (모둠별 버전 장까지)
  const slideNotes = useSlideNotes(session?.id, SLIDES?.[index] && lessonIndex ? lessonIndex.versionsOf(SLIDES[index]).map((s) => s.id) : [])

  if (session === undefined || (session && !lessonIndex)) return <Spinner />
  if (!session) return <p className="p-8">수업을 찾을 수 없어요.</p>

  const slide = SLIDES[index]
  const next = SLIDES[index + 1]
  // 장 선택용: 이어붙인 자료별 묶음 (즉석 슬라이드는 앞 장의 자료에 붙는다)
  const lessonTitles = session.lessonTitles?.length ? session.lessonTitles : [session.lessonTitle || lessonIndex.lesson?.title || '수업 자료']
  const lessonParts = []
  SLIDES.forEach((s, i) => {
    const no = s.fromLessonNo ?? lessonParts.at(-1)?.no ?? 0
    if (lessonParts.at(-1)?.no !== no) lessonParts.push({ no, title: lessonTitles[no] || `자료 ${no + 1}`, slides: [] })
    lessonParts.at(-1).slides.push({ s, i })
  })
  // 과제가 없는 슬라이드는 그 장의 학생 메모를 보여 준다
  const viewTaskId = taskView || lessonIndex.shownActivityId(slide) || (!isCover(slide) ? memoId(slide.id) : null)
  const task = viewTaskId ? lessonIndex.getActivity(viewTaskId) : null
  // 모둠별 슬라이드: 과제를 따로 고르지 않았으면 학생마다 자기 모둠 버전의 활동을 본다
  const versions = lessonIndex.versionsOf(slide)
  const perGroup = !taskView && versions.length > 1
  const taskIdFor = (m) => (perGroup && lessonIndex.shownActivityId(lessonIndex.slideForGroup(slide, m.group, session))) || viewTaskId
  const taskFor = (m) => (perGroup ? lessonIndex.getActivity(taskIdFor(m)) : task)
  const hasGroups = session.groupCount > 0
  // 모둠 없는 수업은 한 덩어리(0). 모둠 수업에서 아직 모둠이 없는 학생(줄이거나 다시 켠 뒤)은 맨 끝 '모둠 미정'
  const groups = hasGroups ? [...groupsOf(session), ...(members.some((m) => !m.group) ? [0] : [])] : [0]
  // 모둠별 슬라이드에서 같은 버전을 보는 모둠들 (버전이 모둠보다 적거나 교사가 같게 바꾼 경우) — 안내용
  const versionGroups = versions.length > 1 ? versions.map((_, i) => lessonIndex.groupsSeeing(slide, i, session)) : []
  const shared = versionGroups.map((gs, i) => ({ i, gs })).filter((x) => x.gs.length > 1)
  // 모둠 공동 답은 그 모둠 답에 한 번이라도 쓴 학생을 '작성'으로 센다
  // (모둠별 슬라이드면 그 학생 모둠 버전의 활동 기준)
  const wroteGroup = (m) => Boolean(groupWork.answers[groupDocId(taskIdFor(m), session.groupPart, m.group)]?.contrib?.[m.uid])
  const answeredCount = members.filter((m) => {
    const t = taskFor(m)
    return t && (isGroupScope(t) ? wroteGroup(m) : isAnswered(t, responses[m.uid]?.answers?.[taskIdFor(m)]))
  }).length
  const groupDocOf = (g) => groupWork.answers[groupDocId(taskIdFor({ group: g }), session.groupPart, g)]
  const roleSlide = lessonIndex.roles.length > 0 && lessonIndex.usesRoles(slide)
  // 미리보기에서는 유튜브를 재생하지 않고, 지금 장의 ▶/⏸ 버튼으로 프로젝터·스크린 창의 영상을 조작한다 (같은 기기 즉시 + 다른 기기 Firestore 동기화)
  const canvasCtx = (i) => ({
    session, members, responses, index: lessonIndex, slideIndex: i, total: SLIDES.length, viewer: 'stage', ink, preview: true, groupWork,
    onVideo: i === index ? (id, cmd) => {
      post({ type: 'video', id, cmd })
      sendVideoCmd(sessionId, id, cmd).catch(() => {})
    } : null,
  })
  const projectorUrl = `${window.location.origin}/t/${sessionId}/screen?mode=projector`
  const tabletUrl = `${window.location.origin}/t/${sessionId}/screen?pen=1&mode=tablet`
  const activePointer = localPointer ?? session.pointer ?? null
  const copyUrl = (url, key) => {
    navigator.clipboard?.writeText(url).then(() => {
      setCopiedUrl(key)
      setTimeout(() => setCopiedUrl((cur) => (cur === key ? '' : cur)), 2000)
    }).catch(() => {})
  }

  const openScreen = () => window.open(`/t/${sessionId}/screen?mode=projector`, `onclass-screen-${sessionId}`, 'popup,width=1280,height=720')

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-100">
      {/* 상단 바 */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-2 [&>*]:shrink-0 [&>*]:whitespace-nowrap">
        <Link to="/t" className="text-sm text-slate-500 hover:text-slate-800">
          ← 목록
        </Link>
        <div className="font-bold text-brand-dark">{session.classLabel}</div>
        <button className="rounded bg-slate-100 px-2 py-1 font-mono text-sm font-semibold" onClick={() => setShowQR(true)} title="참여 QR 보기">
          코드 {session.code}
        </button>
        <select className="min-h-[40px] max-w-[320px] rounded-lg border border-slate-300 px-2 text-sm" value={index} onChange={(e) => go(Number(e.target.value))}>
          {/* 이어붙인 자료가 있으면 자료별로 나눠 보여 준다 */}
          {lessonParts.map((part) => {
            const options = part.slides.map(({ s, i }) => (
              <option key={s.id} value={i}>
                {i + 1}. {s.period ? `[${s.period}차시] ` : ''}{s.title}
              </option>
            ))
            return lessonParts.length > 1 ? (
              <optgroup key={part.no} label={`📚 ${part.title}`}>
                {options}
              </optgroup>
            ) : (
              options
            )
          })}
        </select>
        <Button variant="ghost" size="sm" onClick={() => setShowSettings(true)} title="강좌명·팀 수 바꾸기 · 자료 이어붙이기">
          🛠 수업 설정
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setShowAutoGroup(true)} title="이전 수업 참여도로 팀을 고르게 섞어 배정">
          🎲 팀 편성
        </Button>
        <div className="flex-1 !shrink" />
        <Button variant="accent" size="sm" onClick={openScreen} title="도구 막대 없이 깔끔한 프로젝터 전용 창을 새 창으로 열기">
          📽️ 프로젝터 열기
        </Button>
        <Button variant={session.blackout ? 'danger' : 'outline'} size="sm" onClick={() => updateSession(sessionId, { blackout: !session.blackout })}>
          {session.blackout ? '■ 검은 화면 해제' : '■ 검은 화면 (B)'}
        </Button>
        <Button
          variant={session.browse ? 'primary' : 'outline'}
          size="sm"
          onClick={() => updateSession(sessionId, { browse: !session.browse })}
          title="수업 외 시간에 학생이 지금까지 보여 준 장·판서를 혼자 넘겨 보게 하기 (끄면 다시 교수자 화면을 따라감)"
        >
          {session.browse ? '📖 넘겨 보기 켜짐' : '📖 학생 넘겨 보기'}
        </Button>
        <Button variant="soft" size="sm" onClick={() => setShowPenQR(true)} title="프로젝터 · 아이패드 · 갤럭시 탭을 실시간으로 연동 (QR / 링크)">
          📡 기기 연동
        </Button>
        <Link to={`/t/${sessionId}/board`} target="_blank" className="inline-flex min-h-[40px] items-center rounded-lg px-3 text-sm font-medium text-brand hover:bg-slate-100">
          📋 모아보기
        </Link>
        <Button variant="ghost" size="sm" onClick={resetLayout} title="칸 크기·순서를 처음대로">
          ⚙ 배치 초기화
        </Button>
        <Button variant="ghost" size="sm" onClick={toggleFull} title={isFull ? '전체화면 끝' : '전체화면'} aria-label={isFull ? '전체화면 끝' : '전체화면'}>
          {isFull ? '⛶ 끝' : '⛶'}
        </Button>
      </div>

      <PanelRow
        className="flex-1 p-3"
        layout={layout}
        setLayout={setLayout}
        panels={{
          stage: {
            title: '🖥️ 슬라이드 · 노트',
            body: (
              <VSplit
                split={layout.stageSplit}
                onChange={(v) => setLayout((l) => ({ ...l, stageSplit: v }))}
                top={
                  // 칸 크기에 맞춰 16:9를 유지하며 가장 크게
                  <div className="flex h-full items-center justify-center p-2" style={{ containerType: 'size' }}>
                    <div className="relative overflow-hidden rounded-xl shadow ring-1 ring-slate-300" style={{ width: 'min(100cqw, calc(100cqh * 16 / 9))', aspectRatio: '16 / 9' }}>
                      <ScaledStage className="h-full w-full">
                        <SlideCanvas slide={slide} ctx={canvasCtx(index)} />
                        {session.spotlight && <SpotlightOverlay spotlight={session.spotlight} members={members} responses={responses} index={lessonIndex} groupWork={groupWork} ctx={canvasCtx(index)} />}
                        <LaserDot pointer={activePointer} />
                      </ScaledStage>
                      {session.blackout && <div className="absolute inset-0 flex items-center justify-center bg-black/80 text-lg text-white">칠판: 검은 화면</div>}
                      {session.spotlight && (
                        <button className="absolute right-3 top-3 rounded-lg bg-slate-900/80 px-3 py-2 text-sm text-white" onClick={() => spotlight(null)}>
                          ✕ 띄우기 해제 (Esc)
                        </button>
                      )}
                    </div>
                  </div>
                }
                bottom={
                  <div className="flex min-h-0 flex-1 gap-3 p-2 pt-0">
                    {/* 다음·이전은 칸 높이를 반씩 나눈다 (높이가 바뀌어도 같은 크기) */}
                    <div className="grid w-[130px] shrink-0 grid-rows-2 gap-2">
                      <Button size="lg" className="!min-h-0 h-full whitespace-nowrap !px-2" disabled={index >= SLIDES.length - 1} onClick={() => go(index + 1)}>
                        다음 ▶
                      </Button>
                      <Button size="lg" variant="outline" className="!min-h-0 h-full whitespace-nowrap !px-2" disabled={index === 0} onClick={() => go(index - 1)}>
                        ◀ 이전
                      </Button>
                    </div>
                    <div className="min-h-0 flex-1 overflow-auto rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200">
                      <div className="mb-1 text-xs font-semibold text-amber-700">발표자 노트</div>
                      <p className="whitespace-pre-wrap leading-relaxed text-slate-800">{slide.notes}</p>
                    </div>
                    {next && (
                      <button className="w-56 shrink-0 text-left" onClick={() => go(index + 1)}>
                        <div className="mb-1 text-xs text-slate-500">다음 슬라이드</div>
                        <ScaledStage className="aspect-video w-full overflow-hidden rounded-lg ring-1 ring-slate-300">
                          <SlideCanvas slide={next} ctx={canvasCtx(index + 1)} />
                        </ScaledStage>
                        <div className="mt-1 line-clamp-2 text-xs text-slate-600">{next.title}</div>
                      </button>
                    )}
                  </div>
                }
              />
            ),
          },
          activity: {
            title: '🧑‍🎓 학생 화면',
            tools: <DeviceButtons device={layout.studentDevice || 'landscape'} setDevice={(d) => setLayout((l) => ({ ...l, studentDevice: d }))} onReset={() => setTryAnswers({})} />,
            body: (
              <>
                <p className="px-3 pt-2 text-xs text-slate-500">학생 태블릿에 보이는 화면이에요 · 눌러 볼 수 있지만 저장되지 않아요</p>
                {versions.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1 px-3 pt-2">
                    <span className="text-xs font-semibold text-violet-800">👥 팀별</span>
                    {versions.map((_, i) => {
                      const gs = versionGroups[i] || []
                      return (
                        <button key={i} type="button" onClick={() => setPreviewVer(i)} className={`min-h-[32px] rounded-lg px-2 text-xs font-semibold ${previewVer === i ? 'bg-violet-700 text-white' : 'bg-violet-50 text-violet-800 hover:bg-violet-100'}`}>
                          {versionLabel(i)}
                          {gs.length > 0 && <span className="font-normal opacity-80"> · {gs.join('·')}팀</span>}
                        </button>
                      )
                    })}
                  </div>
                )}
                <TabletView
                  slide={versions[previewVer] || slide}
                  group={versions.length > 1 && hasGroups ? versionGroups[previewVer]?.[0] || previewVer + 1 : 1}
                  lessonIndex={lessonIndex}
                  slideIndex={index}
                  device={layout.studentDevice || 'landscape'}
                  session={session}
                  ink={ink}
                  answers={tryAnswers}
                  setAnswers={setTryAnswers}
                />
              </>
            ),
          },
          responses: {
            title: '👥 참여 학생',
            body: (
              <>
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
                  <div className="flex-1">
                    <div className="text-sm text-slate-500">참여 {members.length}명</div>
                    <div className="font-bold">{task ? `${isMemoId(viewTaskId) ? '메모' : '작성'} ${answeredCount} / ${members.length}` : '이 장에는 과제가 없어요'}</div>
                  </div>
                  <select className="min-h-[40px] max-w-[220px] rounded-lg border border-slate-300 px-2 text-sm" value={viewTaskId || ''} onChange={(e) => setTaskView(e.target.value || null)}>
                    <option value="">과제 선택…</option>
                    {!isCover(slide) && <option value={memoId(slide.id)}>📝 이 장의 메모</option>}
                    {lessonIndex.activityIds.map((id) => (
                      <option key={id} value={id}>
                        {lessonIndex.titleOf(id)}
                      </option>
                    ))}
                  </select>
                </div>
                <LiveControls slide={slide} session={session} sessionId={sessionId} canvasCtx={canvasCtx(index)} />
                {task && !perGroup && !isMemoId(viewTaskId) && <ActivityTally task={task} values={members.map((m) => responses[m.uid]?.answers?.[viewTaskId])} />}
                {perGroup && <p className="border-b border-slate-200 bg-violet-50 px-3 py-2 text-xs text-violet-900">👥 팀별 슬라이드 · 학생마다 자기 팀 버전({versions.map((_, i) => versionLabel(i)).join('·')})의 답을 보여 줘요</p>}
                {hasGroups && shared.length > 0 && (
                  <div className="border-b border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    ⚠️ {shared.map(({ i, gs }) => `${gs.join('·')}팀이 ${versionLabel(i)}`).join(', ')}으로 같은 화면이에요
                    {versions.length < session.groupCount && ` (버전 ${versions.length}개 · 팀 ${session.groupCount}개)`} · 아래 팀 칸에서 버전을 바꿀 수 있어요
                  </div>
                )}
                {hasGroups && (
                  <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2 text-xs">
                    <span className={session.groupLocked ? 'font-semibold text-slate-800' : 'text-slate-500'}>
                      {session.groupLocked ? '🔒 팀 확정 — 학생은 팀을 바꿀 수 없어요' : '🔓 학생이 직접 팀을 고르고 바꿀 수 있어요'}
                      {members.some((m) => !m.group) && <b className="ml-1 text-amber-700">· 팀 미정 {members.filter((m) => !m.group).length}명</b>}
                    </span>
                    <div className="flex-1" />
                    <Button size="sm" variant={session.groupLocked ? 'outline' : 'soft'} onClick={() => setGroupLock(session, !session.groupLocked)}>
                      {session.groupLocked ? '확정 풀기' : '🔒 팀 확정'}
                    </Button>
                  </div>
                )}
                {slide.groupBoard && (
                  // 팀 보드 발표: 팀을 눌러 스크린에 크게, '전체'로 격자
                  <div className="flex flex-wrap items-center gap-1.5 border-b border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-900">
                    <span className="font-semibold">👥 팀 보드 발표</span>
                    <Button size="sm" variant={session.spotlight?.board ? 'outline' : 'soft'} className="!min-h-[32px]" onClick={() => spotlight(null)}>
                      전체 격자
                    </Button>
                    {(hasGroups ? groupsOf(session) : [0]).map((g) => {
                      const on = session.spotlight?.board === slide.id && session.spotlight?.group === g
                      const n = boardElements(groupWork.boards[groupDocId(slide.id, session.groupPart, g)]).length
                      return (
                        <Button key={g} size="sm" variant={on ? 'primary' : 'outline'} className="!min-h-[32px]" onClick={() => spotlight(on ? null : { board: slide.id, group: g, groupPart: session.groupPart || 0 })}>
                          {groupLabel(g) || '전체'} <span className="opacity-70">{n}</span>
                        </Button>
                      )
                    })}
                  </div>
                )}
                {perGroup && hasGroups && (
                  // 팀별 슬라이드 발표: 팀마다 받은 과제 장, 팀 공동 답을 스크린에 크게
                  <div className="flex flex-wrap items-center gap-1.5 border-b border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-900">
                    <span className="font-semibold">👥 팀별 과제 발표</span>
                    <Button size="sm" variant={session.spotlight ? 'outline' : 'soft'} className="!min-h-[32px]" onClick={() => spotlight(null)}>
                      기본 화면
                    </Button>
                    {groupsOf(session).map((g) => {
                      const ver = versionFor(slide.id, versions.length, g, session)
                      const gTaskId = taskIdFor({ group: g })
                      const gTask = lessonIndex.getActivity(gTaskId)
                      const gdoc = groupDocOf(g)
                      const sp = session.spotlight
                      const onTask = sp?.versionOf === slide.id && sp?.group === g
                      const onAnswer = sp?.taskId === gTaskId && sp?.group === g && !sp?.uid
                      return (
                        <span key={g} className="inline-flex items-center gap-0.5 rounded-lg bg-white/70 p-0.5 ring-1 ring-violet-200">
                          <Button size="sm" variant={onTask ? 'primary' : 'outline'} className="!min-h-[32px]" title="이 팀이 받은 과제 장을 스크린에" onClick={() => spotlight(onTask ? null : { versionOf: slide.id, ver, group: g })}>
                            {groupLabel(g)} <span className="opacity-70">{versionLabel(ver)}</span>
                          </Button>
                          {gTask && isGroupScope(gTask) && (
                            <Button size="sm" variant={onAnswer ? 'primary' : 'ghost'} className="!min-h-[32px]" disabled={!groupAnswerValue(gdoc)} title="팀 공동 답을 스크린에" onClick={() => spotlight(onAnswer ? null : { group: g, groupPart: session.groupPart || 0, taskId: gTaskId })}>
                              📺 답
                            </Button>
                          )}
                        </span>
                      )
                    })}
                  </div>
                )}
                <div className="min-h-0 flex-1 space-y-3 overflow-auto p-3">
                  {groups.map((g) => {
                    const list = members.filter((m) => m.group === g)
                    const repUid = g ? session.reps?.[g] : null
                    const role = g ? roleForGroup(lessonIndex.roles, g, session.roleOverrides) : null
                    return (
                      <div key={g} className="rounded-xl border border-slate-200">
                        <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2">
                          <span className="font-bold text-brand-dark">{groupLabel(g) || (hasGroups ? '팀 미정' : '참여 학생')}</span>
                          <span className="text-xs text-slate-500">{list.length}명</span>
                          {versions.length > 1 && g > 0 && (
                            <select
                              title="이 팀이 볼 버전"
                              className="min-h-[32px] rounded border border-violet-300 bg-violet-50 px-1 text-xs font-semibold text-violet-800"
                              value={versionFor(slide.id, versions.length, g, session)}
                              onChange={(e) => {
                                const v = Number(e.target.value)
                                // 기본 배정과 같으면 바꾼 기록을 지운다
                                setVersionOverride(session, slide.id, g, v === (g - 1) % versions.length ? null : v)
                              }}
                            >
                              {versions.map((_, i) => (
                                <option key={i} value={i}>
                                  👥 {versionLabel(i)}
                                </option>
                              ))}
                            </select>
                          )}
                          {roleSlide && role && (
                            <select className="ml-1 min-h-[32px] rounded border border-slate-300 px-1 text-xs" value={role.id} onChange={(e) => setRoleOverride(session, g, e.target.value)}>
                              {lessonIndex.roles.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.icon} {r.label}
                                </option>
                              ))}
                            </select>
                          )}
                          <div className="flex-1" />
                          {repUid && task && (
                            <Button variant="soft" size="sm" className="!min-h-[32px]" onClick={() => spotlight({ uid: repUid, taskId: taskIdFor({ group: g }) })}>
                              📺 대표 띄우기
                            </Button>
                          )}
                        </div>
                        {(() => {
                          // 모둠 공동 답: 모둠 칸 맨 위에 한 개, 함께 쓴 사람과 칠판 띄우기 (모둠별 슬라이드면 그 모둠 버전의 과제)
                          const gTaskId = taskIdFor({ group: g })
                          const gTask = lessonIndex.getActivity(gTaskId)
                          if (!gTask || !isGroupScope(gTask) || !(g > 0 || !hasGroups)) return null
                          const gdoc = groupDocOf(g)
                          const spot = { group: g, groupPart: session.groupPart || 0, taskId: gTaskId }
                          const on = session.spotlight?.taskId === gTaskId && session.spotlight?.group === g && !session.spotlight?.uid
                          return (
                            <div className={`flex items-start gap-2 border-b border-violet-100 px-3 py-2 ${on ? 'bg-cyan-50' : 'bg-violet-50/60'}`}>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-violet-800">
                                  👥 팀 공동 답
                                </div>
                                <div className="line-clamp-3 text-sm text-slate-700">{(groupAnswerValue(gdoc) && summarize(gTask, groupAnswerValue(gdoc))) || <span className="text-slate-300">아직 없음</span>}</div>
                                {answerContrib(gdoc).length > 0 && <div className="text-xs text-slate-400">함께 쓴 사람: {answerContrib(gdoc).map((c) => `${c.name}(${c.saves})`).join(', ')}</div>}
                              </div>
                              {groupAnswerValue(gdoc) && (
                                <button title="칠판에 띄우기" className="h-9 w-9 shrink-0 rounded-lg text-lg hover:bg-slate-100" onClick={() => spotlight(on ? null : spot)}>
                                  📺
                                </button>
                              )}
                            </div>
                          )
                        })()}
                        {list.length === 0 && <div className="px-3 py-2 text-sm text-slate-400">아직 참여한 학생이 없어요</div>}
                        {list.map((m) => {
                          const mTaskId = taskIdFor(m)
                          const mTask = taskFor(m)
                          const value = responses[m.uid]?.answers?.[mTaskId]
                          const done = mTask && (isGroupScope(mTask) ? wroteGroup(m) : isAnswered(mTask, value))
                          const isRep = repUid === m.uid
                          const isSpot = session.spotlight?.uid === m.uid
                          return (
                            <div key={m.uid} className={`flex items-start gap-2 border-b border-slate-50 px-3 py-2 last:border-0 ${isSpot ? 'bg-cyan-50' : ''}`}>
                              <button className="min-w-0 flex-1 text-left" onClick={() => setDetail(m.uid)}>
                                <div className="flex items-center gap-1.5">
                                  <span className={`h-2.5 w-2.5 rounded-full ${done ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                                  <span className="font-semibold text-slate-900">{m.name}</span>
                                  <span className="text-xs text-slate-400">{m.studentNo}</span>
                                  {isRep && <span className="rounded bg-amber-100 px-1.5 text-xs font-semibold text-amber-800">대표</span>}
                                  {responses[m.uid]?.prefs?.cleaned && <span className="text-xs text-emerald-600" title="오류값 제외를 켠 학생">🧹</span>}
                                </div>
                                {mTask && <div className="line-clamp-2 pl-4 text-sm text-slate-600">{summarize(mTask, value) || <span className="text-slate-300">미작성</span>}</div>}
                              </button>
                              {g > 0 && (
                                <button title="팀 대표로 지정" className={`h-9 w-9 shrink-0 rounded-lg text-lg ${isRep ? 'bg-amber-100' : 'hover:bg-slate-100'}`} onClick={() => setRep(session, g, isRep ? null : m.uid)}>
                                  {isRep ? '⭐' : '☆'}
                                </button>
                              )}
                              {slideNotes[m.uid] && (
                                <button title="이 학생의 필기를 칠판에 띄우기" className={`h-9 w-9 shrink-0 rounded-lg text-lg ${session.spotlight?.notes && isSpot ? 'bg-cyan-100' : 'hover:bg-slate-100'}`} onClick={() => spotlight(isSpot && session.spotlight?.notes ? null : { uid: m.uid, notes: slideNotes[m.uid].slideId })}>
                                  ✍️
                                </button>
                              )}
                              {mTask && (
                                <button title="칠판에 띄우기" className="h-9 w-9 shrink-0 rounded-lg text-lg hover:bg-slate-100" onClick={() => spotlight(isSpot && !session.spotlight?.notes ? null : { uid: m.uid, taskId: mTaskId })}>
                                  📺
                                </button>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )
                  })}
                </div>
              </>
            ),
          },
        }}
      />

      {detail && (
        <DetailModal
          member={members.find((m) => m.uid === detail)}
          responses={responses}
          taskId={taskIdFor(members.find((m) => m.uid === detail) || {})}
          lessonIndex={lessonIndex}
          groupCount={session.groupCount}
          onClose={() => setDetail(null)}
          onSpotlight={(taskId) => {
            spotlight({ uid: detail, taskId })
            setDetail(null)
          }}
          onMove={(g) => moveMember(sessionId, detail, g, session.groupPart || 0)}
        />
      )}

      {showAppend && (
        <AppendLessonSheet
          session={session}
          onClose={() => setShowAppend(false)}
          onAppend={async (l, jump, groupCount) => {
            const before = SLIDES.length
            await appendLesson(session, l.id, l.title, groupCount)
            setShowAppend(false)
            // 붙인 자료의 첫 장 = 지금까지의 마지막 장 다음 (색인이 갱신된 뒤 이동)
            if (jump) setPendingJump(before)
          }}
        />
      )}

      {showAutoGroup && <AutoGroupSheet session={session} members={members} responses={responses} onClose={() => setShowAutoGroup(false)} />}
      {showSettings && (
        <SessionSettingsSheet
          session={session}
          members={members}
          onClose={() => setShowSettings(false)}
          onAppend={() => {
            setShowSettings(false)
            setShowAppend(true)
          }}
        />
      )}

      {showPenQR && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowPenQR(false)}>
          <div className="max-h-[90vh] w-full max-w-3xl overflow-auto rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-1 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-brand-dark">📡 3화면 실시간 연동</h2>
                <p className="text-sm text-slate-600">교수자 화면 · 강의실 프로젝터 · 아이패드/갤럭시 탭이 슬라이드·판서·레이저 포인터·학생 응답을 실시간으로 함께 동기화해요.</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setShowPenQR(false)}>
                ✕ 닫기
              </Button>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {/* 1. 프로젝터 전용 화면 */}
              <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
                <span className="rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent-dark">강의실 빔프로젝터 · 별도 PC</span>
                <h3 className="mt-2 text-lg font-bold text-slate-900">📽️ 프로젝터 전용 화면</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  도구 막대·발표자 노트 없이 <b>순수 슬라이드 + 태블릿 판서 + 레이저 포인터 + 학생 응답</b>만 깔끔하게 송출해요.
                </p>
                <div className="my-4 rounded-xl bg-white p-2 shadow-sm ring-1 ring-slate-200">
                  <UrlQR url={projectorUrl} size={170} />
                </div>
                <div className="mb-3 w-full truncate rounded-lg bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-500 ring-1 ring-slate-200">{projectorUrl}</div>
                <div className="mt-auto flex w-full flex-wrap justify-center gap-2">
                  <Button variant="accent" size="sm" onClick={openScreen}>
                    새 창으로 열기
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => copyUrl(projectorUrl, 'projector')}>
                    {copiedUrl === 'projector' ? '✓ 복사됨' : '링크 복사'}
                  </Button>
                </div>
              </div>

              {/* 2. 아이패드 · 갤럭시 탭 연동 */}
              <div className="flex flex-col items-center rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 text-center">
                <span className="rounded-full bg-brand/15 px-3 py-1 text-xs font-semibold text-brand-dark">iPad (Apple Pencil) · Galaxy Tab (S펜)</span>
                <h3 className="mt-2 text-lg font-bold text-slate-900">📱 태블릿 판서 · 리모컨</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  같은 교수자 Google 계정으로 열면 <b>펜 판서·🔴 레이저 포인터·📝 나만의 발표자 노트·슬라이드 넘기기</b>가 프로젝터에 즉시 반영돼요.
                </p>
                <div className="my-4 rounded-xl bg-white p-2 shadow-sm ring-1 ring-emerald-200">
                  <UrlQR url={tabletUrl} size={170} />
                </div>
                <div className="mb-3 w-full truncate rounded-lg bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-500 ring-1 ring-emerald-200">{tabletUrl}</div>
                <div className="mt-auto flex w-full flex-wrap justify-center gap-2">
                  <a href={`/t/${sessionId}/screen?pen=1&mode=tablet`} target="_blank" rel="noreferrer" className="inline-flex min-h-[38px] items-center rounded-lg bg-brand px-3.5 text-sm font-semibold text-white hover:bg-brand-dark">
                    이 기기에서 열기
                  </a>
                  <Button variant="outline" size="sm" onClick={() => copyUrl(tabletUrl, 'tablet')}>
                    {copiedUrl === 'tablet' ? '✓ 복사됨' : '링크 복사'}
                  </Button>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600 ring-1 ring-slate-200">
              <b>💡 강의실 연결 팁:</b> ① 강의실 PC(또는 듀얼 모니터의 프로젝터 창)에 <b>📽️ 프로젝터 전용 화면</b>을 전체화면(<code>⛶</code>)으로 띄우세요.
              ② 내 노트북에서는 지금 보고 있는 <b>교수자 화면</b>으로 학생 응답·팀 활동을 관리하세요.
              ③ 손에 든 <b>아이패드(Safari + Apple Pencil)</b> 또는 <b>갤럭시 탭(Chrome + S펜)</b>으로 QR을 스캔해 돌아다니며 판서·레이저 포인터·슬라이드 넘기기를 조작할 수 있어요.
            </div>
          </div>
        </div>
      )}

      {showQR && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowQR(false)}>
          <div className="rounded-2xl bg-white p-8 text-center" onClick={(e) => e.stopPropagation()}>
            <JoinQR code={session.code} size={260} />
            <div className="mt-3 font-mono text-4xl font-black tracking-widest">{session.code}</div>
            <div className="mt-1 text-sm text-slate-500">{joinUrl(session.code)}</div>
            <Button className="mt-4" variant="soft" onClick={() => updateSession(sessionId, { active: !session.active })}>
              {session.active ? '참여 받는 중 · 닫기' : '참여 닫힘 · 다시 열기'}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function DetailModal({ member, responses, taskId, lessonIndex, groupCount, onClose, onSpotlight, onMove }) {
  const [tid, setTid] = useState(taskId)
  if (!member) return null
  const getTask = lessonIndex.getActivity
  const answers = responses[member.uid]?.answers || {}
  const answeredIds = lessonIndex.allIds.filter((id) => isAnswered(getTask(id), answers[id]))
  const current = tid || answeredIds[0]
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b p-4">
          <div className="flex-1">
            <div className="text-xl font-bold">{member.name}</div>
            <div className="text-sm text-slate-500">
              {member.studentNo} · {member.email}
            </div>
          </div>
          {groupCount > 0 && (
            <select className="min-h-[40px] rounded-lg border border-slate-300 px-2 text-sm" value={member.group} onChange={(e) => onMove(Number(e.target.value))}>
              {!member.group && (
                <option value={0} disabled>
                  팀 미정
                </option>
              )}
              {Array.from({ length: groupCount }, (_, i) => i + 1).map((g) => (
                <option key={g} value={g}>
                  {g}팀
                </option>
              ))}
            </select>
          )}
          <Button variant="ghost" onClick={onClose}>
            ✕
          </Button>
        </div>
        <div className="flex flex-wrap gap-1 border-b p-3">
          {lessonIndex.allIds.filter((id) => !isMemoId(id) || answeredIds.includes(id)).map((id) => (
            <button key={id} onClick={() => setTid(id)} className={`rounded-full px-3 py-1 text-xs ${current === id ? 'bg-brand text-white' : answeredIds.includes(id) ? 'bg-brand-soft text-brand-dark' : 'bg-slate-100 text-slate-400'}`}>
              {lessonIndex.titleOf(id)}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-5">
          {current && getTask(current) && (
            <>
              <p className="mb-3 text-sm text-slate-500">{getTask(current).prompt}</p>
              <AnswerView task={getTask(current)} value={answers[current]} />
            </>
          )}
        </div>
        <div className="border-t p-4">
          <Button size="lg" variant="accent" className="w-full" disabled={!current} onClick={() => onSpotlight(current)}>
            📺 이 답을 칠판에 띄우기
          </Button>
        </div>
      </div>
    </div>
  )
}

// 퀴즈 진행·결과 공개 같은 실시간 활동 조작
function LiveControls({ slide, session, sessionId, canvasCtx }) {
  const a = slide.activity
  if (!a || !(a.type === 'quiz' || HIDEABLE_TYPES.includes(a.type))) return null
  const hidden = Boolean(session.hiddenResults?.[a.id])
  const box = 'flex flex-wrap items-center gap-2 border-b border-slate-200 bg-violet-50 p-3'

  if (a.type === 'quiz') {
    const run = session.quizRuns?.[a.id]
    const phase = session.quiz?.activityId === a.id ? session.quiz.phase : null
    return (
      <div className={box}>
        <span className="font-semibold text-violet-900">⚡ 퀴즈</span>
        <div className="flex-1" />
        {!phase && (
          <Button size="sm" onClick={() => (run ? window.confirm('이 문제를 처음부터 다시 할까요? 이번 문제의 점수가 새로 계산됩니다.') && startQuiz(sessionId, a.id) : startQuiz(sessionId, a.id))}>
            {run ? '↺ 다시 하기' : '▶ 문제 시작'}
          </Button>
        )}
        {phase === 'question' && (
          <Button size="sm" variant="accent" onClick={() => setQuizPhase(sessionId, a.id, 'reveal')}>
            정답 공개
          </Button>
        )}
        {phase === 'reveal' && (
          <Button size="sm" variant="accent" onClick={() => setQuizPhase(sessionId, a.id, 'leaderboard')}>
            🏆 순위 보기
          </Button>
        )}
        {phase && (
          <Button size="sm" variant="outline" onClick={() => setQuizPhase(sessionId, a.id, null)}>
            퀴즈 닫기
          </Button>
        )}
        {run && !phase && (
          <Button size="sm" variant="ghost" onClick={() => window.confirm('이 문제 기록을 지울까요?') && resetQuiz(sessionId, a.id)}>
            기록 지우기
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className={box}>
      <span className="font-semibold text-violet-900">{LIVE_LABELS[a.type]}</span>
      <div className="flex-1" />
      <Button size="sm" variant={hidden ? 'accent' : 'outline'} onClick={() => setHidden(sessionId, a.id, !hidden)}>
        {hidden ? '👀 결과 공개' : '🙈 결과 가리기'}
      </Button>
      {a.type === 'wordcloud' && (
        <div className="flex w-full flex-wrap gap-1">
          {wordFrequency(a, canvasCtx).slice(0, 30).map((w) => {
            const off = session.hiddenWords?.[a.id]?.includes(w.word)
            return (
              <button key={w.word} title={off ? '다시 보이기' : '칠판에서 숨기기'} onClick={() => setHiddenWord(sessionId, a.id, w.word, !off)} className={`rounded-full px-2 py-0.5 text-xs ${off ? 'bg-slate-200 text-slate-400 line-through' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}>
                {w.word} {w.n}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
