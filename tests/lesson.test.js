import { describe, expect, it } from 'vitest'
import { SEMANTIC_WEB_LESSON } from '../src/lessons/builtin/semanticWeb.js'
import { buildIndex, currentIndexOf, isMemoId, memoId } from '../src/lessons/lessonIndex.js'
import { THEMES, applyTheme } from '../src/lessons/themes.js'
import { LAYOUTS } from '../src/lessons/layouts.js'

describe('기본 수업(문헌정보학 · 메타데이터와 시맨틱 웹 개론)', () => {
  const idx = buildIndex(SEMANTIC_WEB_LESSON)

  it('모든 슬라이드에 요소가 있고, 표지에는 QR이 있다', () => {
    expect(idx.total).toBeGreaterThanOrEqual(5)
    for (const s of idx.slides) expect(s.elements.length).toBeGreaterThan(1)
    expect(idx.slides[0].elements.some((e) => e.type === 'qr')).toBe(true)
  })

  it('메모·활동 색인이 정상 생성된다', () => {
    expect(idx.activityIds).toContain('sw_open')
    expect(idx.activityIds).toContain('sw_quiz')
    expect(idx.activityIds).toContain('sw_decide')
    expect(idx.memoIds).toContain(memoId('sw_types'))
    expect(idx.memoIds).not.toContain(memoId('sw_cover'))
    expect(isMemoId(idx.memoIds[0])).toBe(true)
    expect(idx.getActivity(memoId('sw_types')).memo).toBe(true)
  })

  it('세션의 현재 슬라이드는 슬라이드 ID를 우선한다', () => {
    expect(currentIndexOf({ currentSlide: 0, currentSlideId: 'sw_rdf' }, idx)).toBe(idx.slideIndexOf('sw_rdf'))
    expect(currentIndexOf({ currentSlide: 3 }, idx)).toBe(3)
    expect(currentIndexOf({ currentSlide: 999 }, idx)).toBe(idx.total - 1)
  })
})

describe('테마·레이아웃', () => {
  it('테마는 제목·본문·배지·도형 색을 역할에 맞게 바꾼다', () => {
    const board = THEMES.find((t) => t.id === 'board')
    const [s] = applyTheme([LAYOUTS.find((l) => l.id === 'three-cards').make()], board)
    expect(s.background).toBe(board.bg)
    const title = s.elements.find((e) => e.type === 'text' && e.style.fontSize >= 48 && e.content.text === '제목을 입력하세요')
    expect(title.style).toMatchObject({ color: board.title, fontFamily: board.titleFont })
    const card = s.elements.find((e) => e.type === 'shape')
    expect(card.style.fill).toBe(board.surface)
  })
  it('모든 레이아웃이 만들어지고 요소 ID가 겹치지 않는다', () => {
    for (const l of LAYOUTS) {
      const s = l.make()
      const ids = s.elements.map((e) => e.id)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })
})
