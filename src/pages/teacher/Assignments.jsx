import { useMemo, useState } from 'react'
import {
  ASSIGNMENT_TYPES,
  QUICK_FEEDBACK,
  createAssignment,
  deleteAssignment,
  exportAssignmentCsv,
  getAchievementLevel,
  getRosterWithSubmissions,
  gradeSubmission,
  listAssignments,
  updateAssignmentStatus,
} from '../../services/assignments.js'
import { DEMO_CLASSES } from '../../services/localDemo.js'
import { formatMiddleStudentNo } from '../../lib/studentNo.js'
import { Button, Card, Chip, EmptyState, PageHeader } from '../../components/common/ui.jsx'

const inputCls =
  'min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30'

function typeMeta(typeId) {
  return ASSIGNMENT_TYPES.find((t) => t.id === typeId) || ASSIGNMENT_TYPES[0]
}

export default function TeacherAssignments() {
  const [items, setItems] = useState(() => listAssignments())
  const [filter, setFilter] = useState('all') // all | open | closed
  const [selectedId, setSelectedId] = useState(() => listAssignments()[0]?.id || null)
  const [creating, setCreating] = useState(false)
  const [pickedStudentNo, setPickedStudentNo] = useState(null)
  const [gradeForm, setGradeForm] = useState({ score: '', feedback: '' })
  const [savedNotice, setSavedNotice] = useState('')

  const refresh = (nextId = selectedId) => {
    const next = listAssignments()
    setItems(next)
    if (nextId && next.some((a) => a.id === nextId)) setSelectedId(nextId)
    else setSelectedId(next[0]?.id || null)
  }

  const filtered = useMemo(
    () => items.filter((a) => filter === 'all' || a.status === filter),
    [items, filter],
  )
  const active = items.find((a) => a.id === selectedId) || null
  const roster = useMemo(() => (active ? getRosterWithSubmissions(active) : []), [active])
  const pickedRow = roster.find((r) => r.studentNo === pickedStudentNo) || null

  const openStudent = (row) => {
    setPickedStudentNo(row.studentNo)
    setGradeForm({
      score: row.submission?.score ?? '',
      feedback: row.submission?.feedback ?? '',
    })
    setSavedNotice('')
  }

  const saveGrade = () => {
    if (!active || !pickedRow) return
    gradeSubmission(active.id, pickedRow.studentNo, gradeForm)
    refresh(active.id)
    setSavedNotice('채점과 피드백을 저장했어요!')
    setTimeout(() => setSavedNotice(''), 2000)
  }

  const onCreate = (payload) => {
    const created = createAssignment(payload)
    setCreating(false)
    setPickedStudentNo(null)
    refresh(created.id)
  }

  const onToggleStatus = (a) => {
    updateAssignmentStatus(a.id, a.status === 'open' ? 'closed' : 'open')
    refresh(a.id)
  }

  const onDelete = (a) => {
    if (!window.confirm(`「${a.title}」 과제를 삭제할까요? 제출 기록도 함께 사라져요.`)) return
    deleteAssignment(a.id)
    setPickedStudentNo(null)
    refresh(null)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="📝 과제 · 수행평가 관리"
        desc="학급별 과제와 수행평가 제출 현황을 확인하고 점수와 피드백을 남겨요"
      >
        <Button onClick={() => setCreating(true)}>＋ 새 과제·수행평가</Button>
      </PageHeader>

      <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
        💾 현재 <b>로컬 체험 모드</b>로 동작합니다. 작성한 과제와 채점·피드백은 이 브라우저에 자동 저장되며, 추후 새 Firebase 프로젝트를 연결하면 학급 전체와 실시간 연동됩니다.
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          ['all', `전체 (${items.length})`],
          ['open', `진행 중 (${items.filter((a) => a.status === 'open').length})`],
          ['closed', `마감 (${items.filter((a) => a.status === 'closed').length})`],
        ].map(([v, label]) => (
          <Chip key={v} active={filter === v} onClick={() => setFilter(v)} className="!min-h-[40px] !px-4 text-sm">
            {label}
          </Chip>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon="📝" title="등록된 과제·수행평가가 없어요" desc="새 과제·수행평가를 만들어 학생 제출과 채점을 시작해 보세요.">
          <Button onClick={() => setCreating(true)}>＋ 새 과제·수행평가 만들기</Button>
        </EmptyState>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
          {/* 왼쪽: 과제 목록 */}
          <div className="space-y-3">
            {filtered.map((a) => {
              const rows = getRosterWithSubmissions(a)
              const submitted = rows.filter((r) => r.submission).length
              const pendingGrade = rows.filter((r) => r.submission && (r.submission.score === null || r.submission.score === undefined)).length
              const pct = rows.length ? Math.round((submitted / rows.length) * 100) : 0
              const tm = typeMeta(a.type)
              const isSelected = a.id === active?.id
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(a.id)
                    setPickedStudentNo(null)
                    setSavedNotice('')
                  }}
                  className={`w-full rounded-2xl border-2 bg-white p-4 text-left transition ${
                    isSelected ? 'border-brand shadow-md ring-2 ring-brand/15' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tm.badge}`}>{tm.label}</span>
                    {a.status === 'closed' && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-600">마감</span>}
                    {pendingGrade > 0 && (
                      <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                        채점 대기 {pendingGrade}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 font-bold text-slate-900">{a.title}</div>
                  <div className="mt-1 text-xs text-slate-500">
                    {a.classLabel} · {a.subject} · 만점 {a.maxScore}점
                  </div>
                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-xs text-slate-500">
                      <span>제출률 {submitted}/{rows.length}명 ({pct}%)</span>
                      <span>{a.dueDate ? `마감 ${a.dueDate}` : '상시'}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </button>
              )
            })}
          </div>

          {/* 오른쪽: 선택된 과제 상세 + 제출 현황 + 채점 패널 */}
          {active && (
            <div className="space-y-4">
              <Card className="p-5">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${typeMeta(active.type).badge}`}>
                        {typeMeta(active.type).label}
                      </span>
                      <span className="text-sm font-semibold text-slate-500">{active.classLabel} · {active.subject}</span>
                    </div>
                    <h2 className="mt-1.5 text-2xl font-extrabold text-slate-900">{active.title}</h2>
                    {active.description && <p className="mt-2 text-sm leading-relaxed text-slate-600">{active.description}</p>}
                    {active.rubric && (
                      <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-200">
                        <b>평가 기준:</b> {active.rubric}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => exportAssignmentCsv(active)}>
                      ⬇ CSV 받기
                    </Button>
                    <Button size="sm" variant="soft" onClick={() => onToggleStatus(active)}>
                      {active.status === 'open' ? '🔒 마감하기' : '🔓 다시 열기'}
                    </Button>
                    <Button size="sm" variant="outline" className="text-red-600 hover:bg-red-50" onClick={() => onDelete(active)}>
                      삭제
                    </Button>
                  </div>
                </div>
              </Card>

              <Card className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-slate-600">
                    <tr>
                      {['학년·반·번호', '이름', '모둠', '제출 상태', '점수', '성취도'].map((h) => (
                        <th key={h} className="whitespace-nowrap px-4 py-3 font-semibold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {roster.map((row) => {
                      const sub = row.submission
                      const graded = sub && sub.score !== null && sub.score !== undefined
                      const level = graded ? getAchievementLevel(sub.score, active.maxScore) : '-'
                      const isPicked = pickedStudentNo === row.studentNo
                      return (
                        <tr
                          key={row.studentNo}
                          onClick={() => openStudent(row)}
                          className={`cursor-pointer border-t border-slate-100 transition hover:bg-emerald-50/70 ${isPicked ? 'bg-emerald-50' : ''}`}
                        >
                          <td className="px-4 py-3 tabular-nums text-slate-700">{row.studentNo}</td>
                          <td className="px-4 py-3 font-semibold text-slate-900">{row.name}</td>
                          <td className="px-4 py-3 text-slate-500">{row.group ? `${row.group}모둠` : '-'}</td>
                          <td className="px-4 py-3">
                            {!sub ? (
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-500">미제출</span>
                            ) : graded ? (
                              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">채점 완료</span>
                            ) : (
                              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">제출됨 (대기)</span>
                            )}
                          </td>
                          <td className="px-4 py-3 tabular-nums font-semibold">
                            {graded ? `${sub.score} / ${active.maxScore}` : '-'}
                          </td>
                          <td className="px-4 py-3 font-bold text-brand-dark">{level}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </Card>

              {pickedRow && (
                <Card className="p-5 ring-2 ring-brand/20">
                  <div className="mb-3 flex flex-wrap items-baseline gap-2">
                    <h3 className="text-lg font-extrabold text-slate-900">
                      {pickedRow.name} <span className="text-sm font-normal text-slate-500">({formatMiddleStudentNo(pickedRow.studentNo)})</span>
                    </h3>
                    {pickedRow.submission?.submittedAt && (
                      <span className="text-xs text-slate-400">제출: {pickedRow.submission.submittedAt}</span>
                    )}
                  </div>

                  <div className="mb-4 rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-800 ring-1 ring-slate-200">
                    {pickedRow.submission?.content ? (
                      <>
                        <div className="whitespace-pre-wrap">{pickedRow.submission.content}</div>
                        {pickedRow.submission.link && (
                          <a
                            href={pickedRow.submission.link}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-2 inline-block text-brand underline"
                          >
                            🔗 첨부 링크 열기: {pickedRow.submission.link}
                          </a>
                        )}
                      </>
                    ) : (
                      <span className="text-slate-400">아직 제출한 내용이 없어요.</span>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
                    <label className="block">
                      <span className="mb-1 block text-xs font-bold text-slate-600">점수 (만점 {active.maxScore}점)</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={active.maxScore}
                          className={inputCls}
                          value={gradeForm.score}
                          onChange={(e) => setGradeForm((f) => ({ ...f, score: e.target.value }))}
                          placeholder="0"
                        />
                        {gradeForm.score !== '' && (
                          <span className="shrink-0 rounded-lg bg-brand-soft px-2.5 py-1.5 text-sm font-black text-brand-dark">
                            {getAchievementLevel(gradeForm.score, active.maxScore)}
                          </span>
                        )}
                      </div>
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-xs font-bold text-slate-600">선생님 피드백</span>
                      <textarea
                        rows={3}
                        className={`${inputCls} py-2.5`}
                        value={gradeForm.feedback}
                        onChange={(e) => setGradeForm((f) => ({ ...f, feedback: e.target.value }))}
                        placeholder="칭찬이나 보완할 점을 따뜻하게 남겨 주세요."
                      />
                    </label>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {QUICK_FEEDBACK.map((msg) => (
                      <button
                        key={msg}
                        type="button"
                        onClick={() => setGradeForm((f) => ({ ...f, feedback: f.feedback ? `${f.feedback} ${msg}` : msg }))}
                        className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-emerald-100 hover:text-emerald-900"
                      >
                        + {msg}
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 flex items-center gap-3">
                    <Button onClick={saveGrade}>💾 점수 · 피드백 저장</Button>
                    {savedNotice && <span className="text-sm font-semibold text-emerald-700">{savedNotice}</span>}
                  </div>
                </Card>
              )}
            </div>
          )}
        </div>
      )}

      {creating && <CreateAssignmentModal onClose={() => setCreating(false)} onCreate={onCreate} />}
    </div>
  )
}

function CreateAssignmentModal({ onClose, onCreate }) {
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  const [form, setForm] = useState({
    title: '',
    subject: '과학 · 사회 융합',
    classId: DEMO_CLASSES[2].id,
    type: 'performance',
    dueDate: nextWeek,
    maxScore: 20,
    description: '',
    rubric: '',
  })
  const [error, setError] = useState('')

  const submit = (e) => {
    e.preventDefault()
    if (!form.title.trim()) return setError('과제·수행평가 제목을 입력해 주세요.')
    const klass = DEMO_CLASSES.find((c) => c.id === form.classId) || DEMO_CLASSES[0]
    onCreate({ ...form, classLabel: klass.label })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end bg-slate-900/40 sm:items-stretch" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-none sm:max-w-lg sm:rounded-none sm:rounded-l-3xl"
      >
        <div className="flex items-center border-b border-slate-100 px-6 py-4">
          <h2 className="flex-1 text-xl font-extrabold text-slate-900">📝 새 과제 · 수행평가</h2>
          <button type="button" onClick={onClose} className="h-10 w-10 rounded-full text-slate-400 hover:bg-slate-100">✕</button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-slate-600">제목</span>
            <input className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="예) 일주일 에너지 절약 실천 보고서" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-600">유형</span>
              <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {ASSIGNMENT_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-600">교과</span>
              <input className={inputCls} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-slate-600">대상 학급</span>
            <select className={inputCls} value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
              {DEMO_CLASSES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-600">마감일</span>
              <input type="date" className={inputCls} value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-600">만점</span>
              <input type="number" min={1} max={100} className={inputCls} value={form.maxScore} onChange={(e) => setForm({ ...form, maxScore: e.target.value })} />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-slate-600">과제 안내</span>
            <textarea rows={3} className={`${inputCls} py-2.5`} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="학생들에게 안내할 내용을 적으세요." />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-slate-600">채점 기준 · 루브릭 (선택)</span>
            <input className={inputCls} value={form.rubric} onChange={(e) => setForm({ ...form, rubric: e.target.value })} placeholder="예) 내용 정확성(10) · 창의성(5) · 성찰(5)" />
          </label>
          {error && <p className="text-sm font-medium text-red-600">{error}</p>}
        </div>
        <div className="border-t border-slate-100 bg-slate-50 px-6 py-4">
          <Button type="submit" size="lg" className="w-full">과제 등록하기</Button>
        </div>
      </form>
    </div>
  )
}
