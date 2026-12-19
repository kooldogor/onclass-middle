import { useState } from 'react'
import TaskInput from './TaskInput.jsx'
import { ACTIVITY_LABEL } from '../../lessons/activityCatalog.js'
import { QUIZ_COLORS } from '../../lessons/quiz.js'
import { tallyActivity } from '../../lessons/tally.js'

// 발표자 화면: 학생 태블릿 슬라이드 아래에 나오는 활동을 그대로 보여 준다 (눌러 볼 수 있지만 저장 안 됨)
export function ActivityPreview({ activity }) {
  const [value, setValue] = useState(null)
  const [key, setKey] = useState(activity?.id)
  // 슬라이드가 바뀌면 미리보기 답을 비운다
  if (key !== activity?.id) {
    setKey(activity?.id)
    setValue(null)
  }
  if (!activity) return null

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-dark">{ACTIVITY_LABEL[activity.type] || activity.type}</span>
        <span className="text-xs text-slate-400">미리보기 · 저장 안 됨</span>
        <div className="flex-1" />
        {value && (
          <button type="button" className="text-xs text-slate-500 underline" onClick={() => setValue(null)}>
            ↺ 처음 상태로
          </button>
        )}
      </div>
      <p className="font-semibold leading-snug text-slate-900">✏️ {activity.prompt}</p>
      {activity.type === 'quiz' ? (
        <div className="grid grid-cols-2 gap-2">
          {activity.options.map((o, i) => (
            <div key={o.id} className="flex min-h-[56px] items-center gap-2 rounded-xl px-3 font-bold text-white" style={{ background: QUIZ_COLORS[i % 4].bg }}>
              <span>{QUIZ_COLORS[i % 4].icon}</span>
              <span className="flex-1">{o.label}</span>
              {activity.answer?.includes(o.id) && <span title="정답">✓</span>}
            </div>
          ))}
        </div>
      ) : (
        <TaskInput task={activity} value={value} onChange={setValue} />
      )}
      <AnswerKey activity={activity} />
    </div>
  )
}

// 교사만 보는 정답·참고
function AnswerKey({ activity: a }) {
  let body = null
  if (a.type === 'order') body = a.cards.map((c) => c.label).join(' → ')
  else if (a.type === 'choice' && a.answer?.length) body = a.options.filter((o) => a.answer.includes(o.id)).map((o) => `${o.id.toUpperCase()}. ${o.label}`).join(' / ')
  else if (a.type === 'quiz' && a.answer?.length) body = a.options.filter((o) => a.answer.includes(o.id)).map((o) => o.label).join(' / ')
  if (!body) return null
  return (
    <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900 ring-1 ring-emerald-200">
      <b>정답</b> {body}
    </div>
  )
}

function Bar({ label, n, total, correct }) {
  const pct = total ? Math.round((n / total) * 100) : 0
  return (
    <div className="text-sm">
      <div className="flex items-center gap-2">
        <span className={`min-w-0 flex-1 truncate ${correct ? 'font-semibold text-emerald-700' : 'text-slate-700'}`}>
          {correct && '✓ '}
          {label}
        </span>
        <span className="tabular-nums text-slate-500">{n}명</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${correct ? 'bg-emerald-500' : 'bg-brand'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

// 발표자 화면 오른쪽: 반 전체가 무엇을 골랐는지 (인원만)
export function ActivityTally({ task, values }) {
  const [open, setOpen] = useState(true)
  const t = tallyActivity(task, values)
  if (!t) return null
  return (
    <div className="border-b border-slate-200 bg-slate-50 px-3 py-2">
      <button type="button" className="flex w-full items-center gap-2 text-left text-sm font-semibold text-slate-700" onClick={() => setOpen((v) => !v)}>
        📊 전체 집계 <span className="font-normal text-slate-500">작성 {t.answered}명</span>
        {t.avg != null && <span className="font-normal text-slate-500">· {t.avgLabel ? `${t.avgLabel} ${t.avg}칸` : `평균 ${t.avg}점`}</span>}
        <div className="flex-1" />
        <span className="text-xs text-slate-400">{open ? '접기 ▲' : '펼치기 ▼'}</span>
      </button>
      {open && t.answered === 0 && <p className="py-1 text-sm text-slate-400">아직 작성한 학생이 없어요</p>}
      {open && t.answered > 0 && (
        <div className="mt-2 max-h-56 space-y-2 overflow-auto pr-1">
          {t.kind === 'options' && t.rows.map((r) => <Bar key={r.id} label={r.label} n={r.n} total={t.answered} correct={r.correct} />)}
          {t.kind === 'order' && (
            <>
              <Bar label="전체 순서 정답" n={t.correct} total={t.answered} correct />
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500">
                    <th className="font-medium">자리</th>
                    <th className="font-medium">정답</th>
                    <th className="font-medium">맞힌 인원</th>
                    <th className="font-medium">가장 많이 놓은 카드</th>
                  </tr>
                </thead>
                <tbody>
                  {t.positions.map((p) => (
                    <tr key={p.pos} className="border-t border-slate-200">
                      <td className="py-1 font-semibold">{p.pos}</td>
                      <td>{p.answer}</td>
                      <td className="tabular-nums">
                        {p.ok}/{t.answered}
                      </td>
                      <td className={p.top === p.answer ? 'text-slate-500' : 'font-semibold text-amber-700'}>
                        {p.top} ({p.n})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {t.kind === 'classify' &&
            t.pairs.map((p) => (
              <div key={p.id} className="space-y-1">
                <div className="text-xs font-semibold text-slate-600">{p.label}</div>
                {p.rows.map((r) => (
                  <Bar key={r.id} label={r.label} n={r.n} total={t.answered} />
                ))}
              </div>
            ))}
        </div>
      )}
    </div>
  )
}
