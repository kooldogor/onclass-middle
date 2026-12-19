import { useEffect, useMemo, useState } from 'react'
import { loadClassData } from '../../services/records.js'
import { applyGroupAssignment, setGroupCount } from '../../services/session.js'
import { currentScores, diligenceScores, scoreKey, snakeAssign } from '../../lessons/grouping.js'
import { groupLabel } from '../../lessons/lessonIndex.js'
import { Button, Chip } from '../common/ui.jsx'

// 🎲 모둠 자동 편성 (발표자 화면): 같은 반 이전 수업의 응답·메모 수로 성실도를 매겨 모둠마다 고르게 섞는다.
// 배정하면 모둠을 확정(잠금)해서 학생이 바꾸지 못하게 한다 — 교사는 학생 이름을 눌러 계속 옮길 수 있다
export default function AutoGroupSheet({ session, members, responses, onClose }) {
  const [count, setCount] = useState(session.groupCount || 6)
  const [past, setPast] = useState(null) // { 학생 키: 점수 } — 불러오는 중이면 null
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!session.classId) return setPast({})
    loadClassData(session.teacherUid, session.classId)
      .then((data) => setPast(diligenceScores(data, session.id)))
      .catch((e) => {
        console.error(e)
        setPast({})
      })
  }, [session.id, session.classId, session.teacherUid])

  const current = useMemo(() => currentScores(members, responses), [members, responses])
  const assignment = useMemo(() => (past ? snakeAssign(members, count, past, current) : {}), [past, members, count, current])
  const groups = Array.from({ length: count }, (_, i) => i + 1).map((g) => {
    const list = members.filter((m) => assignment[m.uid] === g)
    const scores = list.map((m) => past?.[scoreKey(m)] ?? 0)
    return { g, list, avg: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0 }
  })
  const hasHistory = past && Object.keys(past).length > 0

  const apply = async () => {
    setBusy(true)
    setError('')
    try {
      if (count !== (session.groupCount || 0)) await setGroupCount(session, count)
      await applyGroupAssignment(session, assignment)
      onClose()
    } catch (e) {
      console.error(e)
      setError('배정하지 못했어요. 다시 시도해 주세요.')
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end bg-slate-900/40 sm:items-stretch" onClick={busy ? undefined : onClose}>
      <div className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-none sm:max-w-2xl sm:rounded-none sm:rounded-l-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5">
          <div className="flex-1">
            <h2 className="text-xl font-extrabold text-slate-900">🎲 팀 자동 편성</h2>
            <p className="text-sm text-slate-500">같은 강좌 이전 수업의 응답·메모 수로 참여도가 고르게 섞이도록 배정해요 · 참여 학생 {members.length}명</p>
          </div>
          <button type="button" className="h-11 w-11 rounded-full text-xl text-slate-400 hover:bg-slate-100" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
          <section>
            <h3 className="mb-2 font-bold text-slate-800">팀 수</h3>
            <div className="flex flex-wrap gap-2">
              {[3, 4, 5, 6, 7, 8].map((n) => (
                <Chip key={n} className="w-16" active={count === n} onClick={() => setCount(n)}>
                  {n}
                </Chip>
              ))}
            </div>
          </section>

          {past === null ? (
            <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />
          ) : (
            <>
              <p className={`rounded-xl px-3 py-2 text-sm ${hasHistory ? 'bg-slate-50 text-slate-600' : 'bg-amber-50 text-amber-900 ring-1 ring-amber-200'}`}>
                {hasHistory
                  ? '숫자 = 이전 수업에서 쓴 응답+메모 수. 높은 학생부터 1→' + count + '팀, 다시 ' + count + '→1팀 순서로 나눠요.'
                  : '이 강좌의 이전 수업 기록이 없어서, 이번 수업에서 쓴 답 수와 학번 순으로 고르게 나눠요.'}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {groups.map(({ g, list, avg }) => (
                  <div key={g} className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="rounded-lg bg-brand px-2 py-0.5 text-sm font-bold text-white">{groupLabel(g)}</span>
                      <span className="text-sm text-slate-500">{list.length}명{hasHistory ? ` · 평균 ${avg.toFixed(1)}` : ''}</span>
                    </div>
                    <ul className="space-y-0.5 text-sm">
                      {list.map((m) => (
                        <li key={m.uid} className="flex justify-between">
                          <span className="text-slate-800">{m.name}</span>
                          <span className="tabular-nums text-slate-400">{hasHistory ? past[scoreKey(m)] ?? '새' : current[scoreKey(m)] ?? 0}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="border-t border-slate-100 bg-slate-50 px-6 py-4">
          <p className="mb-2 text-xs text-slate-500">배정하면 팀이 확정(🔒)돼 학생은 바꿀 수 없어요. 학생 이름을 눌러 직접 옮기거나, 확정을 풀 수 있어요.</p>
          {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
          <Button size="lg" className="w-full" disabled={busy || past === null || !members.length} onClick={apply}>
            {busy ? '배정하는 중…' : `이대로 ${count}팀 배정하기`}
          </Button>
        </div>
      </div>
    </div>
  )
}
