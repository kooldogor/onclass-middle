// 카훗식 퀴즈 점수 — 정답이면 배점 × (1 − 0.5 × 걸린 시간/제한 시간)
// 시작 시각(session.quizRuns[활동ID].startedAt)과 답한 시각(answer.at)은 모두 서버 시각이라 기기 시계와 무관하다.

export const QUIZ_COLORS = [
  { bg: '#e21b3c', icon: '▲' },
  { bg: '#1368ce', icon: '◆' },
  { bg: '#d89e00', icon: '●' },
  { bg: '#26890c', icon: '■' },
]

export const toMs = (t) => (t?.toMillis ? t.toMillis() : typeof t === 'number' ? t : t?.seconds != null ? t.seconds * 1000 : null)

export function quizScore(activity, value, run) {
  if (!value?.choice || !run?.startedAt) return { correct: false, points: 0, elapsed: null }
  const correct = (activity.answer || []).includes(value.choice)
  const start = toMs(run.startedAt)
  const at = toMs(value.at)
  const limit = (activity.timeLimit || 20) * 1000
  if (start == null || at == null) return { correct, points: 0, elapsed: null }
  // 다시 시작하기 전에 낸 답은 이번 판의 답이 아니다
  if (at < start - 2000) return { correct: false, points: 0, elapsed: null, stale: true }
  const elapsed = Math.max(0, at - start)
  if (!correct || elapsed > limit + 1500) return { correct, points: 0, elapsed }
  const points = Math.round((activity.points || 1000) * (1 - 0.5 * Math.min(1, elapsed / limit)))
  return { correct, points, elapsed }
}

// 지금까지 진행한 퀴즈의 누적 점수 순위 (개인·모둠)
export function leaderboard(index, session, members, responses) {
  const runs = session?.quizRuns || {}
  const quizIds = index.activityIds.filter((id) => index.getActivity(id)?.type === 'quiz' && runs[id])
  const people = members.map((m) => {
    let total = 0
    let correct = 0
    for (const id of quizIds) {
      const r = quizScore(index.getActivity(id), responses[m.uid]?.answers?.[id], runs[id])
      total += r.points
      if (r.correct) correct++
    }
    return { uid: m.uid, name: m.name, group: m.group, total, correct }
  })
  people.sort((a, b) => b.total - a.total)
  const groups = {}
  for (const p of people) {
    if (!p.group) continue // 모둠 없음·아직 안 고른 학생은 모둠 평균에서 뺀다
    groups[p.group] ??={ group: p.group, sum: 0, n: 0 }
    groups[p.group].sum += p.total
    groups[p.group].n++
  }
  const groupRank = Object.values(groups)
    .map((g) => ({ ...g, avg: Math.round(g.sum / g.n) }))
    .sort((a, b) => b.avg - a.avg)
  return { people, groups: groupRank, quizCount: quizIds.length }
}
