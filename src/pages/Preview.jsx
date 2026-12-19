import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLesson } from '../hooks/useLesson.js'
import StudentSlide from '../components/slides/StudentSlide.jsx'
import SlideCanvas from '../components/canvas/SlideCanvas.jsx'
import { ScaledStage, SpotlightOverlay } from '../components/slides/Stage.jsx'
import { Spinner } from '../components/common/ui.jsx'

// 로그인 없이 화면을 확인하는 미리보기 (저장하지 않음). ?lesson=<수업 ID>로 다른 수업 자료도 볼 수 있다.
export default function Preview() {
  const [params, setParams] = useSearchParams()
  const mode = params.get('mode') || 'student'
  const lessonId = params.get('lesson') || undefined
  const index = Number(params.get('i') || 0)
  const [answers, setAnswers] = useState({})
  const [spot, setSpot] = useState(false)
  const { index: lessonIndex } = useLesson(lessonId)
  const set = (patch) => setParams({ mode, i: String(index), ...(lessonId ? { lesson: lessonId } : {}), ...patch })

  if (!lessonIndex) return <Spinner />
  const SLIDES = lessonIndex.slides
  const slide = SLIDES[Math.min(index, SLIDES.length - 1)]
  if (!slide) return <p className="p-8">슬라이드가 없어요.</p>

  // 집계 화면 확인용 가상 학생들 (의사결정 과제에 미리 답해 둠)
  const SAMPLE = ['schema', 'schema', 'bibframe', 'dc', 'schema', 'owl', 'bibframe', 'dc']
  const members = [
    { uid: 'me', name: '미리보기 학생', studentNo: '2026310001', group: 1 },
    ...SAMPLE.map((_, i) => ({ uid: `s${i}`, name: `학생${i + 2}`, studentNo: String(2026310002 + i), group: (i % 4) + 1 })),
  ]
  const responses = { me: { answers } }
  SAMPLE.forEach((choice, i) => {
    responses[`s${i}`] = {
      answers: {
        sw_decide: {
          choice,
          reason: i === 0 ? 'JSON-LD로 웹 검색엔진과 외부 학술 데이터를 바로 연계할 수 있습니다.' : i === 1 ? '서지 계층 관계를 정밀하게 표현하려면 BIBFRAME이 적합합니다.' : '',
        },
      },
    }
  })
  const session = { code: 'MID01', classLabel: '2학년 3반 (과학·사회 융합)', groupCount: 4, reps: { 1: 'me', 2: 's0' }, roleOverrides: {} }
  const canvasCtx = { session, members, responses, index: lessonIndex, slideIndex: index, total: SLIDES.length }
  const shownId = lessonIndex.shownActivityId(slide)

  return (
    <>
      <div className="sticky top-0 z-50 flex flex-wrap items-center gap-2 bg-brand-dark px-3 py-2 text-sm text-white">
        <b>미리보기</b>
        {['student', 'stage'].map((m) => (
          <button key={m} className={`rounded px-3 py-1 ${mode === m ? 'bg-white text-brand-dark font-semibold' : 'bg-white/15'}`} onClick={() => set({ mode: m })}>
            {m === 'student' ? '학생 화면' : '스크린 화면'}
          </button>
        ))}
        <select className="rounded bg-white px-2 py-1 text-slate-900" value={index} onChange={(e) => set({ i: e.target.value })}>
          {SLIDES.map((s, i) => (
            <option key={s.id} value={i}>
              {i + 1}. {s.title}
            </option>
          ))}
        </select>
        <button className="rounded bg-white/15 px-3 py-1" onClick={() => set({ i: String(Math.max(0, index - 1)) })}>
          ◀
        </button>
        <button className="rounded bg-white/15 px-3 py-1" onClick={() => set({ i: String(Math.min(SLIDES.length - 1, index + 1)) })}>
          ▶
        </button>
        {mode === 'stage' && shownId && (
          <button className="rounded bg-white/15 px-3 py-1" onClick={() => setSpot((v) => !v)}>
            띄우기 {spot ? '끄기' : '켜기'}
          </button>
        )}
        <Link to={`/board?i=${index}${lessonId ? `&lesson=${lessonId}` : ''}`} className="ml-auto rounded bg-emerald-400 px-3 py-1 font-bold text-slate-900 hover:bg-emerald-300">
          🖊️ 전자칠판 필기 열기
        </Link>
      </div>
      {mode === 'student' ? (
        <main className="mx-auto max-w-6xl space-y-4 px-4 py-5">
          <StudentSlide key={slide.id} slide={slide} ctx={canvasCtx} answers={answers} update={(id, v) => setAnswers((a) => ({ ...a, [id]: v }))} />
        </main>
      ) : (
        <ScaledStage className="h-[calc(100vh-44px)] w-full bg-black">
          <SlideCanvas slide={slide} ctx={{ ...canvasCtx, viewer: 'stage' }} />
          {spot && shownId && <SpotlightOverlay spotlight={{ uid: 'me', taskId: shownId }} members={members} responses={responses} index={lessonIndex} />}
        </ScaledStage>
      )}
    </>
  )
}
