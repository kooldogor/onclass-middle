import { describe, expect, it } from 'vitest'
import { RECIPES, defaultValues } from '../src/lessons/recipes.js'
import { buildIndex } from '../src/lessons/lessonIndex.js'
import { ACTIVITY_TYPES } from '../src/lessons/activityCatalog.js'

const TYPES = ACTIVITY_TYPES.map((t) => t.type)

function check(slides) {
  expect(slides.length).toBeGreaterThan(0)
  const ids = slides.map((s) => s.id)
  expect(new Set(ids).size).toBe(ids.length)
  const index = buildIndex({ slides })
  for (const s of slides) {
    expect(s.notes).toBeTruthy()
    if (s.activity) {
      expect(TYPES).toContain(s.activity.type)
      expect(s.activity.id).toBe(s.id)
      expect(s.activity.prompt).toBeTruthy()
    }
    if (s.activity?.type === 'quiz') {
      expect(s.activity.answer).toHaveLength(1)
      expect(s.activity.options.map((o) => o.id)).toContain(s.activity.answer[0])
    }
    if (s.activity?.type === 'order') expect(s.activity.shuffled.join()).not.toBe(s.activity.cards.map((c) => c.id).join())
    if (s.showActivityId) expect(index.getActivity(s.showActivityId)).toBeTruthy()
  }
}

describe('활동 레시피', () => {
  for (const r of RECIPES) {
    it(`${r.label}: 기본값으로 만든 슬라이드가 올바름`, () => check(r.build(defaultValues(r))))
    it(`${r.label}: 빈칸을 모두 비워도 깨지지 않음`, () => check(r.build(Object.fromEntries(r.fields.map((f) => [f.key, f.type === 'quizzes' ? [] : ''])))))
  }

  it('퀴즈 정답 번호는 빈 보기를 빼도 원래 칸을 가리킴', () => {
    const r = RECIPES.find((x) => x.id === 'open-explain-check')
    const slides = r.build({ ...defaultValues(r), quizzes: [{ q: '문제', options: ['', '가', '나'], answer: 2 }] })
    const quiz = slides.find((s) => s.activity?.type === 'quiz').activity
    expect(quiz.options.find((o) => o.id === quiz.answer[0]).label).toBe('나')
  })
})
