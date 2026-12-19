import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLesson } from '../../hooks/useLesson.js'
import { DEFAULT_LESSON_ID } from '../../lessons/builtin/index.js'
import { Button, Chip } from '../common/ui.jsx'
import LessonPicker, { lessonChoices } from './LessonPicker.jsx'

export const NEW_CLASS = '__new__'

// 새 수업 열기: 반 → 자료 → 모둠 수 → 시작 위치 (오른쪽 시트, 좁은 화면은 아래에서)
// onCreate({ classId, newClass, classLabel, lessonId, lessonTitle, groupCount, lessonIndex, start }) → Promise
export default function NewSessionSheet({ classes, lessons, sessions, startNewClass, onClose, onCreate }) {
  const [form, setForm] = useState(() => ({
    classId: startNewClass || !classes.length ? NEW_CLASS : classes[0].id,
    newClass: '',
    lessonId: DEFAULT_LESSON_ID,
    groupCount: 6,
    start: 0,
  }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { index: lessonIndex } = useLesson(form.lessonId)
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const lessonList = lessonChoices(lessons)
  const lesson = lessonList.find((l) => l.id === form.lessonId)
  const periods = Object.entries(lessonIndex?.periodStarts || {})
  const classLabel = form.classId === NEW_CLASS ? form.newClass.trim() : classes.find((c) => c.id === form.classId)?.label
  const openSame = form.classId !== NEW_CLASS && sessions.find((s) => s.active && s.classId === form.classId)
  const startLabel = periods.find(([, i]) => i === form.start)?.[0]
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  const submit = async () => {
    if (!classLabel || !lessonIndex) return
    setBusy(true)
    setError('')
    try {
      await onCreate({ ...form, classLabel, lessonTitle: lesson?.title || '', lessonIndex })
    } catch (e) {
      console.error(e)
      setError('수업을 열지 못했어요. 다시 시도해 주세요.')
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 !m-0 flex items-end justify-end bg-slate-900/40 sm:items-stretch" onClick={onClose}>
      <div className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-none sm:max-w-lg sm:rounded-none sm:rounded-l-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5">
          <div className="flex-1">
            <h2 className="text-xl font-extrabold text-slate-900">🚀 새 수업 열기</h2>
            <p className="text-sm text-slate-500">열면 바로 발표자 화면으로 이동해요</p>
          </div>
          <button type="button" className="h-11 w-11 rounded-full text-xl text-slate-400 hover:bg-slate-100" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6">
          <Step n={1} title="어느 학급(반·교과)인가요?">
            <div className="flex flex-wrap gap-2">
              {classes.map((c) => (
                <Chip key={c.id} active={form.classId === c.id} onClick={() => set({ classId: c.id })}>
                  {c.label}
                </Chip>
              ))}
              <Chip active={form.classId === NEW_CLASS} onClick={() => set({ classId: NEW_CLASS })}>
                ＋ 새 학급
              </Chip>
            </div>
            {form.classId === NEW_CLASS && (
              <input
                autoFocus
                className="mt-3 min-h-[52px] w-full rounded-xl border-2 border-slate-200 px-4 text-lg focus:border-brand focus:outline-none"
                placeholder="예) 2학년 3반 (과학)"
                value={form.newClass}
                onChange={(e) => set({ newClass: e.target.value })}
              />
            )}
            {openSame && (
              <div className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
                <b>{classLabel}</b>은 이미 열린 수업이 있어요. 같은 학급의 다음 차시는 기존 세션을 이어서 넘기면 이전 답이 그대로 이어집니다.
                <Link to={`/t/${openSame.id}/presenter`} className="mt-2 flex min-h-[44px] items-center font-bold text-amber-900 underline">
                  ▶ {openSame.lessonTitle || '열린 수업'} 이어서 하기
                </Link>
              </div>
            )}
          </Step>

          <Step n={2} title="어떤 수업 자료로 할까요?">
            <LessonPicker list={lessonList} value={form.lessonId} onChange={(id) => set({ lessonId: id, start: 0 })} />
          </Step>

          <Step n={3} title="모둠 활동이 있나요?">
            <div className="flex flex-wrap gap-2">
              <Chip active={form.groupCount === 0} onClick={() => set({ groupCount: 0 })}>
                모둠 없음
              </Chip>
              {[4, 5, 6, 7, 8].map((n) => (
                <Chip key={n} className="w-16" active={form.groupCount === n} onClick={() => set({ groupCount: n })}>
                  {n}
                </Chip>
              ))}
            </div>
            {form.groupCount === 0 && <p className="mt-2 text-sm text-slate-500">학생은 모둠을 고르지 않고 바로 참여해요. 모둠별 슬라이드는 모두 A안을 봐요.</p>}
          </Step>

          <Step n={4} title="어디서 시작할까요?">
            <div className="flex flex-wrap gap-2">
              {periods.length ? (
                periods.map(([p, i]) => (
                  <Chip key={p} active={form.start === i} onClick={() => set({ start: i })}>
                    {p}차시부터
                  </Chip>
                ))
              ) : (
                <Chip active>처음부터</Chip>
              )}
            </div>
          </Step>
        </div>

        <div className="border-t border-slate-100 bg-slate-50 px-6 py-4">
          <p className="mb-3 truncate text-sm text-slate-600">
            {classLabel || '학급을 정해 주세요'} · {lesson?.title} · {form.groupCount ? `${form.groupCount}모둠` : '모둠 없음'} · {startLabel ? `${startLabel}차시부터` : '처음부터'}
          </p>
          {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
          <Button size="lg" className="w-full" disabled={busy || !classLabel || !lessonIndex} onClick={submit}>
            {busy ? '여는 중…' : '수업 열기'}
          </Button>
        </div>
      </div>
    </div>
  )
}

function Step({ n, title, children }) {
  return (
    <section>
      <h3 className="mb-3 flex items-center gap-2 font-bold text-slate-800">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-soft text-sm font-black text-brand-dark">{n}</span>
        {title}
      </h3>
      {children}
    </section>
  )
}
