// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { createMathHtml, decodeLatex, encodeLatex, prepareMathForStorage, renderMathHtml, renderMathInElement } from '../src/lib/math.js'
import { htmlToText, sanitizeHtml } from '../src/lessons/richText.js'

describe('수업 자료 글 상자 수식', () => {
  const latex = String.raw`T=2\pi\sqrt{\frac{m}{k}}`

  it('LaTeX ↔ base64 (한글 포함)', () => {
    expect(decodeLatex(encodeLatex(latex))).toBe(latex)
    expect(decodeLatex(encodeLatex(String.raw`\text{주기}`))).toBe(String.raw`\text{주기}`)
    expect(decodeLatex('!!잘못된 값')).toBe('')
  })

  it('정화해도 수식 칸은 남고, 글자 내용은 LaTeX (요약에 보임)', () => {
    const html = `주기 ${createMathHtml(latex)} 이다`
    const clean = sanitizeHtml(html)
    expect(clean).toContain('data-math="')
    expect(clean).toContain('data-math-mode="inline"')
    expect(htmlToText(clean)).toContain(String.raw`T=2\pi`)
  })

  it('수식 속성은 수식 칸에만, 이상한 값은 지운다', () => {
    expect(sanitizeHtml('<b class="x" data-math="QQ==">굵게</b>')).toBe('<b>굵게</b>')
    expect(sanitizeHtml('<span class="evil" data-math="QQ==">a</span>')).not.toContain('evil')
    expect(sanitizeHtml('<span data-math="<script>" contenteditable="true">a</span>')).not.toMatch(/script|contenteditable="true"/)
  })

  it('보여 줄 때 KaTeX로 그리고, 편집 뒤 저장할 때는 LaTeX만 남긴다', () => {
    const shown = renderMathHtml(sanitizeHtml(createMathHtml(latex, 'block')))
    expect(shown).toContain('katex')
    expect(shown).toContain('cl-math--block')
    const div = document.createElement('div')
    div.innerHTML = sanitizeHtml(createMathHtml(latex))
    renderMathInElement(div)
    expect(div.querySelector('.katex')).toBeTruthy()
    prepareMathForStorage(div)
    expect(div.querySelector('.katex')).toBeNull()
    expect(div.textContent).toBe(latex)
  })

  it('수식이 없는 글은 그대로', () => {
    expect(renderMathHtml('<b>그냥</b>')).toBe('<b>그냥</b>')
  })
})
