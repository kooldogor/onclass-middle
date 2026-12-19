// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { answerHtml, htmlToText, sanitizeAnswerHtml } from '../src/lessons/richText.js'
import { isAnswered, summarize } from '../src/lesson/tasks.js'

describe('서술 입력 도구 (학생 답 꾸밈 글)', () => {
  it('굵게·목록만 남기고 속성·스크립트·그림은 지운다', () => {
    expect(sanitizeAnswerHtml('<b style="color:red">굵게</b><script>alert(1)</script><img src=x onerror=alert(1)><ul><li>하나</li></ul>')).toBe('<b>굵게</b><ul><li>하나</li></ul>')
    expect(sanitizeAnswerHtml('<a href="javascript:alert(1)">링크</a>')).toBe('링크')
  })

  it('예전 답(text만)은 줄바꿈을 살려 편집기에 연다', () => {
    expect(answerHtml({ text: '첫 줄\n<둘째>' })).toBe('첫 줄<br>&lt;둘째&gt;')
    expect(answerHtml({ text: 'x', html: '<i>새 글</i>' })).toBe('<i>새 글</i>')
    expect(answerHtml(undefined)).toBe('')
  })

  it('평문은 목록·줄바꿈을 줄로 바꾼다 (집계·누가기록용)', () => {
    expect(htmlToText('<div>관찰</div><ul><li>온도</li><li>습도</li></ul>')).toBe('관찰\n온도\n습도')
    expect(htmlToText('<b>첫째 관찰</b><div><ul><li><b>둘째</b></li></ul></div>')).toBe('첫째 관찰\n둘째')
    expect(htmlToText('한 줄<br>두 줄')).toBe('한 줄\n두 줄')
  })

  it('여러 칸·의견 보드도 사진·링크만으로 작성한 것으로 센다', () => {
    const photo = { photos: [{ src: 'x', path: 'p' }] }
    expect(isAnswered({ type: 'form', fields: [] }, photo)).toBe(true)
    expect(isAnswered({ type: 'board' }, { links: [{ url: 'https://a.com' }] })).toBe(true)
    expect(isAnswered({ type: 'board' }, { text: '' })).toBe(false)
    expect(summarize({ type: 'board' }, { text: '좋아요', ...photo })).toBe('좋아요 · 📷 사진 1')
    expect(summarize({ type: 'form', fields: [{ key: 'f1' }] }, { fields: { f1: '답' }, fieldsHtml: { f1: '<b>답</b>' } })).toBe('답')
  })
})
