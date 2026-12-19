import { describe, expect, it } from 'vitest'
import { tallyActivity, isOrderCorrect } from '../src/lessons/tally.js'
import { summarize } from '../src/lesson/tasks.js'

const choiceTask = {
  type: 'choice',
  multiple: true,
  options: [
    { id: 'a', label: 'RDF' },
    { id: 'b', label: 'JPEG' },
    { id: 'c', label: 'OWL' },
  ],
  answer: ['a', 'c'],
}

const orderTask = {
  type: 'order',
  cards: [
    { id: 'uri', label: 'URI 식별' },
    { id: 'rdf', label: 'RDF 기술' },
    { id: 'owl', label: 'OWL 온톨로지' },
    { id: 'sparql', label: 'SPARQL 질의' },
  ],
  shuffled: ['sparql', 'rdf', 'uri', 'owl'],
}

describe('전체 집계', () => {
  it('선택형: 선택지별 인원과 정답 표시, 미작성 제외', () => {
    const t = tallyActivity(choiceTask, [{ selected: ['a', 'b'] }, { selected: ['a'] }, null, { selected: [] }])
    expect(t.answered).toBe(2)
    const a = t.rows.find((r) => r.id === 'a')
    const b = t.rows.find((r) => r.id === 'b')
    expect(a).toMatchObject({ n: 2, correct: true })
    expect(b).toMatchObject({ n: 1, correct: false })
  })

  it('순서 맞추기: 정답 인원과 자리별 최다 카드', () => {
    const right = orderTask.cards.map((c) => c.id)
    const wrong = [right[1], right[0], ...right.slice(2)]
    const t = tallyActivity(orderTask, [
      { order: right, touched: true },
      { order: wrong, touched: true },
      { order: wrong, touched: true },
      { order: orderTask.shuffled }, // 건드리지 않음 → 미작성
    ])
    expect(t.answered).toBe(3)
    expect(t.correct).toBe(1)
    expect(t.positions[0]).toMatchObject({ pos: 1, answer: 'URI 식별', top: 'RDF 기술', n: 2, ok: 1 })
    expect(t.positions[2].ok).toBe(3)
    expect(isOrderCorrect(orderTask, right)).toBe(true)
    expect(summarize(orderTask, { order: right, touched: true })).toMatch(/⭕$/)
    expect(summarize(orderTask, { order: wrong, touched: true })).toMatch(/❌$/)
  })

  it('척도: 평균과 분포, 서술형은 집계 없음', () => {
    const t = tallyActivity({ type: 'scale', min: 1, max: 5 }, [{ value: 4 }, { value: 5 }, { value: 4 }])
    expect(t.avg).toBe(4.3)
    expect(t.rows.find((r) => r.id === '4').n).toBe(2)
    expect(tallyActivity({ type: 'short', prompt: '?' }, [{ text: '가' }])).toBeNull()
  })
})
