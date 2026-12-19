// 로컬/체험 모드 학생용 실시간 수업 참여 화면 (/s/demo-mid01)
// Firestore에 세션이 없어도 학생이 MID01 코드로 들어와 슬라이드를 보고 활동에 직접 답할 수 있다.
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.jsx'
import { BUILTIN_LESSONS, DEFAULT_LESSON_ID } from '../../lessons/builtin/index.js'
import { buildIndex } from '../../lessons/lessonIndex.js'
import { LOCAL_DEMO_CODE, LOCAL_DEMO_SESSION_ID } from '../../services/localDemo.js'
import StudentSlide from '../../components/slides/StudentSlide.jsx'
import { Button } from '../../components/common/ui.jsx'

const STORAGE_KEY = 'onclass_middle_demo_student_answers_v1'

function loadAnswers() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

export default function DemoLesson() {
  const { user, userInfo } = useAuth()
  const lesson = BUILTIN_LESSONS[DEFAULT_LESSON_ID]
  const lessonIndex = useMemo(() => buildIndex(lesson), [lesson])
  const [slideIdx, setSlideIdx] = useState(0)
  const [answers, setAnswers] = useState(() => loadAnswers())

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(answers))
    } catch {
      // 무시
    }
  }, [answers])

  const slide = lessonIndex.slides[slideIdx] || lessonIndex.slides[0]
  const studentNo = userInfo?.studentNo || user?.studentNo || '20301'
  const studentName = userInfo?.name || user?.displayName || '학생'
  const studentGroup = userInfo?.group || user?.group || 1

  const session = {
    id: LOCAL_DEMO_SESSION_ID,
    code: LOCAL_DEMO_CODE,
    classLabel: '2학년 3반 (융합)',
    groupCount: 6,
    currentSlide: slideIdx,
    active: true,
    browse: true,
    reps: {},
    roleOverrides: {},
  }
  const members = [{ uid: user?.uid || 'local-student', name: studentName, studentNo, group: studentGroup }]
  const responses = { [members[0].uid]: { answers } }
  const ctx = { session, members, responses, index: lessonIndex, slideIndex: slideIdx, total: lessonIndex.slides.length }

  const update = (id, v) => setAnswers((prev) => ({ ...prev, [id]: v }))

  return (
    <div className="min-h-full bg-slate-50 pb-24">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3">
          <Link to="/join" className="text-sm font-semibold text-brand hover:underline">
            ← 수업 목록
          </Link>
          <div className="min-w-0 flex-1">
            <div className="truncate font-extrabold text-slate-900">{lesson.title}</div>
            <div className="truncate text-xs text-slate-500">
              {session.classLabel} · {studentName} ({studentNo}) · 코드 {LOCAL_DEMO_CODE}
            </div>
          </div>
          <Link
            to="/assignments"
            className="inline-flex min-h-[40px] items-center rounded-xl bg-violet-50 px-3 text-xs font-bold text-violet-800 ring-1 ring-violet-200 hover:bg-violet-100"
          >
            📝 과제·수행평가
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 px-4 py-5">
        <StudentSlide key={slide.id} slide={slide} ctx={ctx} answers={answers} update={update} />
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <Button
            variant="outline"
            disabled={slideIdx <= 0}
            onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
          >
            ◀ 이전 슬라이드
          </Button>
          <span className="text-sm font-bold text-slate-600 tabular-nums">
            {slideIdx + 1} / {lessonIndex.slides.length}
          </span>
          <Button
            disabled={slideIdx >= lessonIndex.slides.length - 1}
            onClick={() => setSlideIdx((i) => Math.min(lessonIndex.slides.length - 1, i + 1))}
          >
            다음 슬라이드 ▶
          </Button>
        </div>
      </footer>
    </div>
  )
}
