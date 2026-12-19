import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.jsx'
import {
  ASSIGNMENT_TYPES,
  getAchievementLevel,
  listAssignments,
  submitAssignment,
} from '../../services/assignments.js'
import { formatMiddleStudentNo } from '../../lib/studentNo.js'
import { Button, Card } from '../../components/common/ui.jsx'

const inputCls =
  'min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30'

function typeMeta(typeId) {
  return ASSIGNMENT_TYPES.find((t) => t.id === typeId) || ASSIGNMENT_TYPES[0]
}

export default function StudentAssignments() {
  const { user, userInfo } = useAuth()
  const studentNo = userInfo?.studentNo || user?.studentNo || '20301'
  const studentName = userInfo?.name || user?.displayName || '학생'
  const studentGroup = userInfo?.group || user?.group || 0

  const [items, setItems] = useState(() => listAssignments())
  const [selectedId, setSelectedId] = useState(() => listAssignments()[0]?.id || null)
  const [content, setContent] = useState(() => {
    const first = listAssignments()[0]
    return first?.submissions?.[studentNo]?.content || ''
  })
  const [link, setLink] = useState(() => {
    const first = listAssignments()[0]
    return first?.submissions?.[studentNo]?.link || ''
  })
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const active = items.find((a) => a.id === selectedId) || null
  const mySub = active?.submissions?.[studentNo] || null
  const graded = mySub && mySub.score !== null && mySub.score !== undefined

  const pick = (a) => {
    setSelectedId(a.id)
    setContent(a.submissions?.[studentNo]?.content || '')
    setLink(a.submissions?.[studentNo]?.link || '')
    setNotice('')
    setError('')
  }

  const onSubmit = (e) => {
    e.preventDefault()
    if (!active) return
    if (!content.trim() && !link.trim()) {
      setError('제출할 내용이나 링크를 입력해 주세요.')
      return
    }
    submitAssignment(active.id, {
      studentNo,
      name: studentName,
      group: studentGroup,
      content,
      link,
    })
    setItems(listAssignments())
    setError('')
    setNotice('과제를 제출했어요! 선생님이 확인한 뒤 피드백을 남겨 주실 거예요.')
  }

  return (
    <div className="mx-auto min-h-full max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <Link to="/join" className="text-sm font-semibold text-brand hover:underline">
            ← 수업 참여 화면으로
          </Link>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">📝 내 과제 · 수행평가</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {studentName} · {formatMiddleStudentNo(studentNo)}
          </p>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-[280px_1fr]">
        <div className="space-y-2.5">
          {items.map((a) => {
            const sub = a.submissions?.[studentNo]
            const isGraded = sub && sub.score !== null && sub.score !== undefined
            const tm = typeMeta(a.type)
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => pick(a)}
                className={`w-full rounded-2xl border-2 bg-white p-4 text-left transition ${
                  a.id === active?.id ? 'border-brand shadow-md' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${tm.badge}`}>{tm.label}</span>
                  <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-bold ${
                    isGraded ? 'bg-emerald-100 text-emerald-800' : sub ? 'bg-sky-100 text-sky-800' : 'bg-slate-100 text-slate-500'
                  }`}>
                    {isGraded ? `${sub.score}점` : sub ? '제출 완료' : '미제출'}
                  </span>
                </div>
                <div className="mt-2 font-bold text-slate-900">{a.title}</div>
                <div className="mt-1 text-xs text-slate-500">
                  {a.subject} · {a.dueDate ? `마감 ${a.dueDate}` : '상시'}
                </div>
              </button>
            )
          })}
        </div>

        {active && (
          <Card className="p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${typeMeta(active.type).badge}`}>
                {typeMeta(active.type).label}
              </span>
              <span className="text-sm text-slate-500">{active.classLabel} · 만점 {active.maxScore}점</span>
            </div>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900">{active.title}</h2>
            {active.description && <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{active.description}</p>}
            {active.rubric && (
              <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 ring-1 ring-slate-200">
                <b>평가 기준:</b> {active.rubric}
              </p>
            )}

            {graded && (
              <div className="mt-4 rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-emerald-900">🏆 선생님 채점 결과</span>
                  <span className="ml-auto rounded-lg bg-white px-3 py-1 text-base font-black text-brand-dark shadow-sm">
                    {mySub.score} / {active.maxScore}점 ({getAchievementLevel(mySub.score, active.maxScore)})
                  </span>
                </div>
                {mySub.feedback && (
                  <p className="mt-2 text-sm leading-relaxed text-emerald-950">“{mySub.feedback}”</p>
                )}
              </div>
            )}

            <form onSubmit={onSubmit} className="mt-5 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-sm font-bold text-slate-700">내 답안 · 실천 내용</span>
                <textarea
                  rows={5}
                  disabled={active.status === 'closed'}
                  className={`${inputCls} py-3 disabled:bg-slate-100`}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="과제 내용을 자유롭게 작성하세요."
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-bold text-slate-700">참고 자료 · 사진/문서 링크 (선택)</span>
                <input
                  type="url"
                  disabled={active.status === 'closed'}
                  className={inputCls}
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="https://..."
                />
              </label>
              {error && <p className="text-sm font-medium text-red-600">{error}</p>}
              {notice && <p className="text-sm font-semibold text-emerald-700">{notice}</p>}
              <div className="flex items-center gap-3">
                <Button type="submit" size="lg" disabled={active.status === 'closed'}>
                  {active.status === 'closed' ? '마감된 과제입니다' : mySub ? '수정하여 다시 제출' : '과제 제출하기'}
                </Button>
                {mySub?.submittedAt && (
                  <span className="text-xs text-slate-400">최근 제출: {mySub.submittedAt}</span>
                )}
              </div>
            </form>
          </Card>
        )}
      </div>
    </div>
  )
}
