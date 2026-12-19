// 슬라이드 만들기 도우미 (순수 함수) — 생성 스크립트(scripts/lessons/*.mjs)와 AI 개요 변환(outline.js)이 같이 쓴다
// 좌표는 1600×900 무대 기준
import { newElement, newSlide } from './model.js'

export const NAVY = '#065f46'
export const INK = '#1e293b'
export const MUTED = '#64748b'
export const HOT = '#ea580c'
export const COLD = '#0284c7'
export const ACCENT = '#059669'
export const BG = '#f6f9f8'

// 상자에 글이 들어가도록 글자 크기를 줄인다 (한글 한 글자 ≈ 글자 크기 폭으로 어림)
export function fitSize(t, w, h, base, { min = 18, lineHeight = 1.45 } = {}) {
  const paras = String(t || '').split('\n')
  for (let size = base; size > min; size -= 2) {
    const perLine = Math.max(1, Math.floor(w / (size * 0.92)))
    const lines = paras.reduce((n, p) => n + Math.max(1, Math.ceil([...p].length / perLine)), 0)
    if (lines * size * lineHeight <= h) return size
  }
  return min
}

export const text = (x, y, w, h, t, style = {}) => newElement('text', { x, y, w, h, style: { fontSize: 32, color: INK, lineHeight: 1.45, ...style }, content: { text: t } })
// 글 상자: 넘치지 않게 크기 자동 (base가 최대)
export const fitText = (x, y, w, h, t, style = {}) => text(x, y, w, h, t, { ...style, fontSize: fitSize(t, w, h, style.fontSize || 32, { lineHeight: style.lineHeight || 1.45 }) })
export const title = (t) => fitText(80, 64, 1440, 90, t, { fontSize: 54, fontWeight: 800, color: NAVY, lineHeight: 1.2 })
export const kicker = (t) => text(80, 30, 1440, 36, t, { fontSize: 22, fontWeight: 700, color: ACCENT })
export const footer = () => text(920, 846, 600, 32, '{slideNo} / {total}', { fontSize: 20, color: '#94a3b8', align: 'right' })
export const box = (x, y, w, h, fill = '#ffffff', stroke = 'transparent') => newElement('shape', { x, y, w, h, style: { shape: 'rect', fill, stroke, strokeWidth: stroke === 'transparent' ? 0 : 3, radius: 24 } })

// 카드: 바탕 + 머리말 + 본문
export const card = (x, y, w, h, head, body, { fill = '#ffffff', color = NAVY, size = 28 } = {}) => [
  box(x, y, w, h, fill),
  fitText(x + 28, y + 22, w - 56, 50, head, { fontSize: 32, fontWeight: 800, color, lineHeight: 1.2 }),
  fitText(x + 28, y + 82, w - 56, h - 100, body, { fontSize: size, color: INK, lineHeight: 1.45 }),
]

// 수식 상자 (가운데 정렬, 큰 글씨)
export const formula = (x, y, w, h, t, { size = 56, fill = '#ecfeff', color = NAVY } = {}) => [
  box(x, y, w, h, fill),
  fitText(x + 20, y, w - 40, h, t, { fontSize: size, fontWeight: 800, color, align: 'center', valign: 'middle', lineHeight: 1.25 }),
]

// 표: rows[0]이 머리줄. widths 합 = 전체 폭
export const table = (x, y, widths, rowH, rows, { size = 26, headFill = NAVY } = {}) => {
  const out = []
  rows.forEach((row, r) => {
    let cx = x
    row.forEach((cell, c) => {
      const w = widths[c]
      out.push(newElement('shape', { x: cx, y: y + r * rowH, w: w - 4, h: rowH - 4, style: { shape: 'rect', fill: r === 0 ? headFill : r % 2 ? '#ffffff' : '#f1f5f9', radius: 10 } }))
      out.push(fitText(cx + 14, y + r * rowH, w - 32, rowH - 4, String(cell ?? ''), { fontSize: size, fontWeight: r === 0 ? 700 : 500, color: r === 0 ? '#ffffff' : INK, valign: 'middle', lineHeight: 1.25 }))
      cx += w
    })
  })
  return out
}

// 활동 장: 작성 현황 + 질문 + 실시간 결과 (퀴즈 결과 위젯은 문제를 함께 보여 주므로 질문 칸을 따로 두지 않는다)
export const result = (kind, x, y, w, h) => newElement('result', { x, y, w, h, content: { kind } })
export const activityBlock = (topY = 196, { quiz = false } = {}) =>
  quiz
    ? [result('progress', 1330, 62, 190, 110), result('auto', 80, topY, 1440, 820 - topY)]
    : [result('progress', 1330, 62, 190, 110), result('prompt', 80, topY, 1440, 116), result('auto', 80, topY + 136, 1440, 820 - topY - 136)]

export const slide = (partial) => newSlide({ background: BG, ...partial })
export const quiz = (id, prompt, options, answer, timeLimit = 30) => ({ id, type: 'quiz', prompt, options: options.map((label, i) => ({ id: `q${i + 1}`, label })), answer: [`q${answer}`], timeLimit, points: 1000 })
export const poll = (id, prompt, options, multiple = false) => ({ id, type: 'poll', prompt, multiple, options: options.map((label, i) => ({ id: `p${i + 1}`, label })) })
