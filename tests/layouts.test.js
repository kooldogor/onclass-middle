import { describe, expect, it } from 'vitest'
import { LAYOUTS, changeLayout } from '../src/lessons/layouts.js'
import { newElement } from '../src/lessons/model.js'

const layout = (id) => LAYOUTS.find((l) => l.id === id)

describe('changeLayout 형식 바꾸기', () => {
  const base = () => {
    const s = layout('title-body').make()
    s.elements[0].content.text = '광합성'
    s.elements[1].content = { text: '빛 에너지', html: '<b>빛</b> 에너지' }
    s.notes = '노트'
    s.period = 2
    s.background = '#123456'
    return s
  }

  it('id·노트·차시·배경은 그대로, 글은 위에서부터 새 틀에 옮겨 담는다', () => {
    const s = base()
    const n = changeLayout(s, layout('two-col'))
    expect(n.id).toBe(s.id)
    expect(n.notes).toBe('노트')
    expect(n.period).toBe(2)
    expect(n.background).toBe('#123456')
    const texts = n.elements.filter((e) => e.type === 'text').sort((a, b) => a.y - b.y || a.x - b.x)
    expect(texts[0].content.text).toBe('광합성')
    expect(texts[1].content.html).toBe('<b>빛</b> 에너지')
    // 꼬리말은 하나만, 옛 틀 도형은 없어지고 새 틀 도형 2개
    expect(n.elements.filter((e) => /\{slideNo\}/.test(e.content.text || '')).length).toBe(1)
    expect(n.elements.filter((e) => e.type === 'shape').length).toBe(2)
  })

  it('자리가 모자라면 남은 글·그림을 버리지 않는다', () => {
    const s = base()
    s.elements.push(newElement('text', { y: 800, content: { text: '덧붙인 글' } }), newElement('image', { content: { src: 'a.webp' } }), newElement('image', { content: { src: 'b.webp' } }))
    const n = changeLayout(s, layout('big-image'))
    const srcs = n.elements.filter((e) => e.type === 'image').map((e) => e.content.src)
    expect(srcs).toEqual(expect.arrayContaining(['a.webp', 'b.webp']))
    expect(n.elements.filter((e) => e.type === 'image').length).toBe(2)
    const all = n.elements.map((e) => e.content.text).join('|')
    expect(all).toContain('빛 에너지')
    expect(all).toContain('덧붙인 글')
  })

  it('활동은 그대로, 없으면 새 틀의 활동을 슬라이드 id로 받는다', () => {
    const s = base()
    const q = changeLayout(s, layout('quiz'))
    expect(q.activity.type).toBe('quiz')
    expect(q.activity.id).toBe(s.id)
    expect(q.kind).toBe('activity')
    const back = changeLayout(q, layout('title-body'))
    expect(back.activity).toBe(q.activity)
  })

  it('표지로 바꾸면 kind=cover, 다시 바꾸면 빠진다', () => {
    const c = changeLayout(base(), layout('cover'))
    expect(c.kind).toBe('cover')
    expect('kind' in changeLayout(c, layout('title-body'))).toBe(false)
  })
})
