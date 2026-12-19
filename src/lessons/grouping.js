// 교사 자동 모둠 편성 (순수 함수) — 같은 반 이전 수업에서 응답·메모를 얼마나 썼는지로 성실도를 매기고,
// 성실한 학생부터 대충 참여하는 학생까지 모둠마다 고르게 섞이도록 뱀 순서(1→N, N→1 …)로 나눈다
import { buildRecords } from './records.js'

const keyOf = (m) => (m.studentNo ? `no:${m.studentNo}` : `uid:${m.uid}`)

// classData: loadClassData 결과 → { 학생 키: 응답 + 메모 수 } (이번 수업은 뺀다)
export function diligenceScores(classData, excludeSessionId) {
  const { students } = buildRecords((classData || []).filter((d) => d.session?.id !== excludeSessionId))
  return Object.fromEntries(students.map((s) => [s.key, s.answered + s.memos]))
}

// 이번 수업에서 지금까지 쓴 응답·메모 수 (이전 기록이 없는 학생의 동점 가르기용)
export function currentScores(members, responses) {
  return Object.fromEntries(members.map((m) => [keyOf(m), Object.keys(responses?.[m.uid]?.answers || {}).length]))
}

// members → [{ ...m, score, past }] 를 모둠 g(1~groupCount)에 배정: { [uid]: g }
// 정렬: 이전 점수 ↓ → 이번 수업 점수 ↓ → 학번 ↑ (늘 같은 결과)
export function snakeAssign(members, groupCount, past = {}, current = {}) {
  if (!groupCount) return {}
  const list = members
    .map((m) => ({ m, p: past[keyOf(m)] ?? -1, c: current[keyOf(m)] ?? 0 }))
    .sort((a, b) => b.p - a.p || b.c - a.c || String(a.m.studentNo || a.m.uid).localeCompare(String(b.m.studentNo || b.m.uid), 'ko', { numeric: true }))
  const out = {}
  list.forEach(({ m }, i) => {
    const round = Math.floor(i / groupCount)
    const pos = i % groupCount
    out[m.uid] = round % 2 === 0 ? pos + 1 : groupCount - pos
  })
  return out
}

export const scoreKey = keyOf
