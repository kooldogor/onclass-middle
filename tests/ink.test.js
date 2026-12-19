import { describe, expect, it } from 'vitest'
import { finishPoints, hitStroke, inkSize, simplify, strokePath } from '../src/lib/ink.js'
import { bakeInk, liveBoardSlide, liveQuestionSlide, mergeLiveSlides } from '../src/lessons/liveSlides.js'
import { buildIndex } from '../src/lessons/lessonIndex.js'

describe('판서 획', () => {
  it('곧은 선의 중간 점은 솎고, 꺾인 점은 남긴다', () => {
    const line = [0, 0, 10, 0, 20, 0, 30, 0, 40, 0]
    expect(simplify(line)).toEqual([0, 0, 40, 0])
    const corner = [0, 0, 20, 0, 40, 0, 40, 20, 40, 40]
    expect(simplify(corner)).toEqual([0, 0, 40, 0, 40, 40])
    expect(finishPoints([1.234, 5.678])).toEqual([1.2, 5.7])
  })

  it('SVG path를 만들고 점 하나도 그린다', () => {
    expect(strokePath([10, 10])).toMatch(/^M10 10L/)
    expect(strokePath([0, 0, 10, 10, 20, 0])).toContain('Q')
    expect(strokePath([])).toBe('')
  })

  it('지우개는 획 근처만 맞힌다', () => {
    const s = { id: 'a', width: 4, pts: [0, 0, 100, 0] }
    expect(hitStroke(s, 50, 10, 16)).toBe(true)
    expect(hitStroke(s, 50, 60, 16)).toBe(false)
    expect(hitStroke({ id: 'b', width: 4, pts: [5, 5] }, 8, 8, 16)).toBe(true)
  })

  it('필기 양을 센다', () => {
    expect(inkSize([{ id: 'a', pts: [0, 0, 1, 1] }])).toBe(12)
    expect(inkSize(undefined)).toBe(0)
  })
})

describe('즉석 슬라이드', () => {
  const base = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

  it('afterId 바로 뒤에, 같은 장 뒤면 나중 것이 앞에 끼운다', () => {
    const live = [
      { id: 'L1', afterId: 'a', order: 1 },
      { id: 'L2', afterId: 'L1', order: 2 },
      { id: 'L3', afterId: 'a', order: 3 },
      { id: 'L4', afterId: 'gone', order: 4 },
    ]
    expect(mergeLiveSlides(base, live).map((s) => s.id)).toEqual(['a', 'L3', 'L1', 'L2', 'b', 'c', 'L4'])
    expect(mergeLiveSlides(base, []).map((s) => s.id)).toEqual(['a', 'b', 'c'])
  })

  it('즉석 질문이 색인에 활동으로 들어간다', () => {
    const board = liveBoardSlide('grid', 'b')
    const q = liveQuestionSlide({ type: 'choice', prompt: '', options: ['가', '나'], answerIndex: 1, strokes: [{ id: 'k', width: 8, pts: [0, 0, 100, 100] }], afterId: board.id })
    expect(q.live).toBe(true)
    expect(q.activity.id).toBe(q.id)
    expect(q.activity.prompt).toBeTruthy()
    expect(q.activity.answer).toEqual([q.activity.options[1].id])
    // 옮긴 판서는 슬라이드 요소로 굳어서, 그 장의 필기 층을 지워도 남는다
    const inkEl = q.elements.find((e) => e.type === 'ink')
    expect(inkEl.content.strokes).toHaveLength(1)
    expect(inkEl.w / inkEl.h).toBeCloseTo(16 / 9)
    const index = buildIndex({ slides: mergeLiveSlides(base, [board, q]) })
    expect(index.slides.map((s) => s.id)).toEqual(['a', 'b', board.id, q.id, 'c'])
    expect(index.activityIds).toContain(q.id)
  })

  it('판서 없는 질문은 보통 활동 레이아웃, 보기가 모자라면 ①~④', () => {
    const slide = liveQuestionSlide({ type: 'poll', prompt: '어때요?', options: [] })
    expect(slide.elements.some((e) => e.type === 'ink')).toBe(false)
    expect(slide.activity.options).toHaveLength(4)
    expect(slide.elements.some((e) => e.content?.kind === 'auto')).toBe(true)
  })

  it('자료로 저장하면 필기가 ink 요소로 굳고 즉석 표시는 빠진다', () => {
    const board = liveBoardSlide('white', 'a')
    const out = bakeInk([{ id: 'a', elements: [] }, board], { [board.id]: [{ id: 'k', pts: [1, 2] }] })
    expect(out[0].elements).toEqual([])
    expect(out[1].live).toBeUndefined()
    expect(out[1].afterId).toBeUndefined()
    expect(out[1].elements.at(-1)).toMatchObject({ type: 'ink', content: { strokes: [{ id: 'k' }] } })
  })
})

describe('굵기 슬라이더 자석', async () => {
  const { snapWidth, INK_WIDTHS, WIDTH_MIN, WIDTH_MAX } = await import('../src/lib/ink.js')
  it('가는·보통·굵은 자리 가까이는 그 값에 붙는다', () => {
    expect(snapWidth(5.5)).toBe(4)
    expect(snapWidth(7)).toBe(8)
    expect(snapWidth(9.5)).toBe(8)
    expect(snapWidth(14.5)).toBe(16)
    for (const w of INK_WIDTHS) expect(snapWidth(w)).toBe(w)
  })
  it('그 사이는 연속으로, 범위 밖은 끝으로', () => {
    expect(snapWidth(12)).toBe(12)
    expect(snapWidth(20.3)).toBe(20.5)
    expect(snapWidth(0)).toBe(WIDTH_MIN)
    expect(snapWidth(99)).toBe(WIDTH_MAX)
  })
})
