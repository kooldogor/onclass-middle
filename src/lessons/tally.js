// 발표자 화면 '전체 집계' — 작성한 학생들의 답을 선택지별 인원으로 모은다 (이름은 넣지 않음)
import { isAnswered } from '../lesson/tasks.js'

// order: 편집기·기본 수업 모두 cards에 적힌 순서가 정답
export const correctOrder = (task) => task.cards.map((c) => c.id)
export const isOrderCorrect = (task, order) => Array.isArray(order) && order.join('|') === correctOrder(task).join('|')

const countBy = (options, picks, answer) =>
  options.map((o) => ({ id: o.id, label: o.label, n: picks.filter((p) => p.includes(o.id)).length, correct: answer ? answer.includes(o.id) : undefined }))

// values: 학생별 답 배열. 집계할 수 없는 유형(서술형 등)은 null
export function tallyActivity(task, values) {
  if (!task) return null
  const done = values.filter((v) => isAnswered(task, v))
  const base = { answered: done.length }
  switch (task.type) {
    case 'choice':
    case 'poll':
      return { ...base, kind: 'options', rows: countBy(task.options, done.map((v) => v.selected), task.answer) }
    case 'quiz':
      return { ...base, kind: 'options', rows: countBy(task.options, done.map((v) => [v.choice]), task.answer) }
    case 'decision':
      return { ...base, kind: 'options', rows: countBy(task.options, done.map((v) => [v.choice])) }
    case 'order': {
      const right = correctOrder(task)
      const positions = right.map((id, i) => {
        const counts = {}
        for (const v of done) counts[v.order[i]] = (counts[v.order[i]] || 0) + 1
        const [top, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || [null, 0]
        const label = (cid) => task.cards.find((c) => c.id === cid)?.label
        return { pos: i + 1, answer: label(id), top: label(top), n, ok: done.filter((v) => v.order[i] === id).length }
      })
      return { ...base, kind: 'order', correct: done.filter((v) => isOrderCorrect(task, v.order)).length, positions }
    }
    case 'scale': {
      const min = task.min ?? 1
      const max = task.max ?? 5
      const nums = done.map((v) => v.value)
      const rows = Array.from({ length: max - min + 1 }, (_, i) => ({ id: String(min + i), label: `${min + i}점`, n: nums.filter((x) => x === min + i).length }))
      const avg = nums.length ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10 : null
      return { ...base, kind: 'options', rows, avg }
    }
    default:
      return null
  }
}
