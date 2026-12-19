import { describe, expect, it } from 'vitest'
import { leaderboard, quizScore } from '../src/lessons/quiz.js'
import { buildIndex } from '../src/lessons/lessonIndex.js'
import { isAnswered, summarize } from '../src/lesson/tasks.js'

const q = { id: 'q', type: 'quiz', prompt: '1+1?', options: [{ id: 'a', label: '2' }, { id: 'b', label: '3' }], answer: ['a'], timeLimit: 20, points: 1000 }
const run = { startedAt: 100000 }

describe('카훗 퀴즈 점수', () => {
  it('빨리 맞힐수록 점수가 높고, 틀리거나 시간이 지나면 0점', () => {
    expect(quizScore(q, { choice: 'a', at: 100000 }, run).points).toBe(1000)
    expect(quizScore(q, { choice: 'a', at: 110000 }, run).points).toBe(750)
    expect(quizScore(q, { choice: 'a', at: 120000 }, run).points).toBe(500)
    expect(quizScore(q, { choice: 'b', at: 101000 }, run).points).toBe(0)
    expect(quizScore(q, { choice: 'a', at: 130000 }, run).points).toBe(0)
  })
  it('다시 시작하기 전의 답은 무효', () => {
    expect(quizScore(q, { choice: 'a', at: 50000 }, run).stale).toBe(true)
  })
  it('누적 순위와 모둠 평균', () => {
    const q2 = { ...q, id: 'q2' }
    const index = buildIndex({ slides: [{ id: 'q', activity: q, elements: [] }, { id: 'q2', activity: q2, elements: [] }] })
    const session = { quizRuns: { q: run, q2: run } }
    const members = [
      { uid: 'u1', name: '가', group: 1 },
      { uid: 'u2', name: '나', group: 1 },
      { uid: 'u3', name: '다', group: 2 },
    ]
    const responses = {
      u1: { answers: { q: { choice: 'a', at: 100000 }, q2: { choice: 'a', at: 120000 } } },
      u2: { answers: { q: { choice: 'b', at: 100000 } } },
      u3: { answers: { q: { choice: 'a', at: 110000 }, q2: { choice: 'a', at: 110000 } } },
    }
    const lb = leaderboard(index, session, members, responses)
    expect(lb.people.map((p) => [p.name, p.total])).toEqual([['가', 1500], ['다', 1500], ['나', 0]])
    expect(lb.groups[0]).toMatchObject({ group: 2, avg: 1500 })
    expect(lb.groups[1]).toMatchObject({ group: 1, avg: 750 })
  })
  it('새 활동 유형의 작성 판정·요약', () => {
    expect(isAnswered({ type: 'wordcloud' }, { words: ['', ' '] })).toBe(false)
    expect(summarize({ type: 'wordcloud' }, { words: ['황사', '', '마스크'] })).toBe('황사, 마스크')
    expect(summarize({ type: 'scale' }, { value: 4 })).toBe('4점')
    expect(summarize(q, { choice: 'a' })).toBe('2 ⭕')
  })
})
