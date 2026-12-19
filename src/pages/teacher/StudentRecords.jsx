import { useMemo, useState } from 'react'
import { listAssignments } from '../../services/assignments.js'
import {
  ATTITUDE_CRITERIA,
  DRAFT_STYLES,
  LEVEL_BADGE,
  buildStudentPortfolios,
  calcNeisBytes,
  checkRecordCautions,
  evaluateAttitude,
  exportAttitudeRecordsCsv,
  generateSeteukDraft,
  getAttitudeGrade,
} from '../../lib/attitudeAndRecord.js'
import { Button, Card, Chip, PageHeader } from '../../components/common/ui.jsx'

const STORAGE_KEY = 'onclass_middle_attitude_records_v1'
const MAX_NEIS_BYTES = 1500

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function saveAll(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // 저장 공간 제한 시 무시
  }
}

export default function StudentRecords() {
  const portfolios = useMemo(() => buildStudentPortfolios(listAssignments()), [])
  const [saved, setSaved] = useState(() => {
    const prev = loadSaved()
    const init = { ...prev }
    for (const p of portfolios) {
      if (!init[p.studentNo]) {
        const attitude = evaluateAttitude(p)
        init[p.studentNo] = {
          attitude,
          style: 'balanced',
          draft: generateSeteukDraft(p, attitude, 'balanced', p.subject),
          updatedAt: '',
        }
      }
    }
    return init
  })
  const [selectedNo, setSelectedNo] = useState(portfolios[0]?.studentNo || '')
  const [toast, setToast] = useState('')

  const notify = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(''), 2200)
  }

  const updateStudent = (studentNo, patch) => {
    setSaved((prev) => {
      const cur = prev[studentNo] || {}
      const next = { ...prev, [studentNo]: { ...cur, ...patch, updatedAt: new Date().toLocaleDateString('ko-KR') } }
      saveAll(next)
      return next
    })
  }

  const current = portfolios.find((p) => p.studentNo === selectedNo) || portfolios[0]
  const curEntry = saved[current?.studentNo] || { attitude: evaluateAttitude(current), style: 'balanced', draft: '' }
  const curGrade = getAttitudeGrade(curEntry.attitude)
  const curBytes = calcNeisBytes(curEntry.draft || '')
  const curChars = (curEntry.draft || '').length
  const bytePct = Math.min(100, Math.round((curBytes / MAX_NEIS_BYTES) * 100))
  const cautions = checkRecordCautions(curEntry.draft || '')

  const regenerateOne = (styleId = curEntry.style || 'balanced') => {
    const draft = generateSeteukDraft(current, curEntry.attitude, styleId, current.subject)
    updateStudent(current.studentNo, { style: styleId, draft })
    notify('활동 근거를 바탕으로 세특 초안을 새로 만들었어요!')
  }

  const regenerateAll = () => {
    const next = { ...saved }
    for (const p of portfolios) {
      const att = next[p.studentNo]?.attitude || evaluateAttitude(p)
      const st = next[p.studentNo]?.style || 'balanced'
      next[p.studentNo] = {
        attitude: att,
        style: st,
        draft: generateSeteukDraft(p, att, st, p.subject),
        updatedAt: new Date().toLocaleDateString('ko-KR'),
      }
    }
    setSaved(next)
    saveAll(next)
    notify(`전체 ${portfolios.length}명의 태도 평가 기반 초안을 일괄 생성했어요!`)
  }

  const copyDraft = () => {
    navigator.clipboard?.writeText(curEntry.draft || '').then(() => notify('세특 초안을 클립보드에 복사했어요!'))
  }

  const exportRows = portfolios.map((p) => ({
    ...p,
    attitude: saved[p.studentNo]?.attitude || evaluateAttitude(p),
    draft: saved[p.studentNo]?.draft || '',
  }))

  return (
    <div className="space-y-6">
      <PageHeader
        title="📋 태도 평가 · 생기부(세특) 작성 자료"
        desc="수업 중 활동·발표·퀴즈·과제 기록을 모아 태도를 평가하고 나이스(NEIS) 세특 초안을 작성해요"
      >
        <Button variant="outline" onClick={() => window.print()}>
          🖨 인쇄
        </Button>
        <Button variant="soft" onClick={regenerateAll}>
          ✨ 전체 초안 일괄 생성
        </Button>
        <Button onClick={() => exportAttitudeRecordsCsv(exportRows)}>
          ⬇ CSV 내려받기
        </Button>
      </PageHeader>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}

      <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
        💡 초안은 학생의 <b>수업 참여율·발표·퀴즈·과제 제출 내용</b>을 근거로 자동 작성됩니다. 최종 학교생활기록부 입력 전 선생님이 사실관계와 금지 표현을 꼭 확인해 다듬어 주세요. (작업 내용은 이 브라우저에 자동 저장됩니다.)
      </div>

      {/* 요약 지표 */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="대상 학생" value={`${portfolios.length}명`} />
        <StatCard
          label="평균 활동 참여율"
          value={`${Math.round(portfolios.reduce((s, p) => s + p.participationRate, 0) / Math.max(1, portfolios.length))}%`}
        />
        <StatCard
          label="매우 우수 · 우수"
          value={`${exportRows.filter((r) => ['매우 우수', '우수'].includes(getAttitudeGrade(r.attitude).label)).length}명`}
        />
        <StatCard
          label="세특 초안 완료"
          value={`${exportRows.filter((r) => (r.draft || '').trim().length > 20).length} / ${portfolios.length}명`}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        {/* 왼쪽: 학생 목록 */}
        <div className="space-y-2.5">
          {portfolios.map((p) => {
            const ent = saved[p.studentNo] || { attitude: evaluateAttitude(p), draft: '' }
            const g = getAttitudeGrade(ent.attitude)
            const bytes = calcNeisBytes(ent.draft || '')
            const on = p.studentNo === current?.studentNo
            return (
              <button
                key={p.studentNo}
                type="button"
                onClick={() => setSelectedNo(p.studentNo)}
                className={`w-full rounded-2xl border-2 bg-white p-4 text-left transition ${
                  on ? 'border-brand shadow-md ring-2 ring-brand/15' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{p.name}</span>
                  <span className="text-xs tabular-nums text-slate-400">{p.studentNo}</span>
                  <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-bold ring-1 ${g.color}`}>
                    {g.label}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span>참여 {p.participationRate}%</span>
                  <span>발표 {p.spotlights}회</span>
                  <span>과제 {p.assignmentsSubmitted}/{p.assignmentsTotal}</span>
                </div>
                <div className="mt-2 text-[11px] text-slate-400">
                  초안 {bytes}B / {MAX_NEIS_BYTES}B
                </div>
              </button>
            )
          })}
        </div>

        {/* 오른쪽: 선택 학생 상세 평가 & 세특 초안 편집 */}
        {current && (
          <div className="space-y-4">
            {/* 활동 근거 요약 */}
            <Card className="p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-extrabold text-slate-900">{current.name}</h2>
                <span className="text-sm text-slate-500">
                  {current.displayNo} · {current.group}모둠 · {current.classLabel}
                </span>
                <span className={`ml-auto rounded-full px-3 py-1 text-sm font-extrabold ring-1 ${curGrade.color}`}>
                  태도 {curGrade.label} ({curGrade.total}/12점)
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                <Metric label="참여율" value={`${current.participationRate}%`} />
                <Metric label="발표" value={`${current.spotlights}회`} />
                <Metric label="메모" value={`${current.memos}건`} />
                <Metric label="퀴즈" value={`${current.quizCorrect}/${current.quizCount}`} />
                <Metric label="과제·성취도" value={`${current.assignmentsSubmitted}/${current.assignmentsTotal}${current.bestLevel ? ` (${current.bestLevel})` : ''}`} />
              </div>

              {(current.highlight || current.latestSubmissionText) && (
                <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700 ring-1 ring-slate-200">
                  <div className="mb-1 text-xs font-bold text-slate-500">수업 활동 · 과제 주요 내용 (초안 근거)</div>
                  <p className="leading-relaxed">{current.highlight || current.latestSubmissionText}</p>
                </div>
              )}
            </Card>

            {/* 4영역 태도 평가 루브릭 */}
            <Card className="p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h3 className="flex-1 text-lg font-extrabold text-slate-900">1. 수업 태도 평가 (상 · 중 · 하)</h3>
                <button
                  type="button"
                  className="text-xs font-semibold text-brand hover:underline"
                  onClick={() => {
                    const auto = evaluateAttitude(current)
                    updateStudent(current.studentNo, { attitude: auto })
                    notify('활동 지표 기준으로 태도 평가를 다시 산출했어요.')
                  }}
                >
                  ↻ 활동 지표로 자동 재산출
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {ATTITUDE_CRITERIA.map((c) => {
                  const val = curEntry.attitude?.[c.key] || '중'
                  return (
                    <div key={c.key} className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900">{c.label}</div>
                          <div className="text-xs text-slate-500">{c.desc}</div>
                        </div>
                        <div className="flex gap-1">
                          {['상', '중', '하'].map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() =>
                                updateStudent(current.studentNo, {
                                  attitude: { ...curEntry.attitude, [c.key]: lvl },
                                })
                              }
                              className={`h-9 w-9 rounded-lg border text-sm font-extrabold transition ${
                                val === lvl
                                  ? LEVEL_BADGE[lvl]
                                  : 'border-slate-200 bg-white text-slate-400 hover:text-slate-700'
                              }`}
                            >
                              {lvl}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>

            {/* 생기부(교과 세특) 초안 편집기 */}
            <Card className="p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h3 className="flex-1 text-lg font-extrabold text-slate-900">2. 학교생활기록부(교과 세특) 초안</h3>
                <Button size="sm" variant="soft" onClick={() => regenerateOne(curEntry.style)}>
                  ✨ 활동 근거로 초안 생성
                </Button>
                <Button size="sm" onClick={copyDraft}>
                  📋 복사하기
                </Button>
              </div>

              <div className="mb-3 flex flex-wrap gap-1.5">
                {DRAFT_STYLES.map((st) => (
                  <Chip
                    key={st.id}
                    active={(curEntry.style || 'balanced') === st.id}
                    onClick={() => regenerateOne(st.id)}
                    className="!min-h-[36px] !px-3 text-xs"
                  >
                    {st.label}
                  </Chip>
                ))}
              </div>

              <textarea
                rows={7}
                className="w-full rounded-2xl border border-slate-300 bg-white p-4 text-[15px] leading-relaxed text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
                value={curEntry.draft || ''}
                onChange={(e) => updateStudent(current.studentNo, { draft: e.target.value })}
                placeholder="학생의 활동 근거로 세특 초안을 생성하거나 직접 작성하세요."
              />

              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                <span className="font-semibold text-slate-600 tabular-nums">
                  글자 수 {curChars}자 · NEIS <b className={curBytes > MAX_NEIS_BYTES ? 'text-red-600' : 'text-brand-dark'}>{curBytes}</b> / {MAX_NEIS_BYTES}바이트
                </span>
                <div className="h-2 min-w-[120px] flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all ${curBytes > MAX_NEIS_BYTES ? 'bg-red-500' : 'bg-brand'}`}
                    style={{ width: `${bytePct}%` }}
                  />
                </div>
                {curEntry.updatedAt && <span className="text-slate-400">저장됨 ({curEntry.updatedAt})</span>}
              </div>

              {cautions.length > 0 && (
                <div className="mt-3 space-y-1 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 ring-1 ring-amber-200">
                  {cautions.map((w) => (
                    <div key={w}>⚠️ {w}</div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div className="text-xs font-semibold text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{value}</div>
    </div>
  )
}

function Metric({ label, value }) {
  return (
    <div className="rounded-xl bg-emerald-50/70 px-3 py-2 text-center ring-1 ring-emerald-100">
      <div className="text-[11px] font-semibold text-emerald-700">{label}</div>
      <div className="mt-0.5 text-base font-black text-slate-900 tabular-nums">{value}</div>
    </div>
  )
}
