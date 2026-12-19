// 수식 (essay-platform utils/mathExpression.js의 새 형식을 옮겨 옴)
//   저장: <span data-math="base64(LaTeX)" data-math-format="tex" data-math-mode="inline|block">LaTeX</span>
//   그리기: KaTeX — 칠판·학생 화면은 renderMathHtml(문자열), 편집 중인 글 상자는 renderMathInElement(DOM)
//   입력: components/math/MathComposerDialog.jsx (MathLive, 처음 누를 때만 불러옴)
import katex from 'katex'

export function encodeLatex(latex) {
  return btoa(unescape(encodeURIComponent(String(latex || ''))))
}

export function decodeLatex(encoded) {
  try {
    return decodeURIComponent(escape(atob(encoded || '')))
  } catch {
    return ''
  }
}

const escapeHtml = (t) => String(t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch])

// 수식 하나의 저장용 HTML (글자 내용 = LaTeX — 요약·검색용)
export function createMathHtml(latex, mode = 'inline') {
  const m = mode === 'block' ? 'block' : 'inline'
  return `<span class="cl-math cl-math--${m}" data-math-format="tex" data-math="${encodeLatex(latex)}" data-math-mode="${m}" contenteditable="false">${escapeHtml(latex)}</span>`
}

const latexOf = (node) => decodeLatex(node.getAttribute('data-math'))
const modeOf = (node) => (node.getAttribute('data-math-mode') === 'block' ? 'block' : 'inline')

// 편집 칸(DOM)에 그려 넣기 — 글자 내용이 KaTeX 마크업으로 바뀐다
export function renderMathInElement(root) {
  root?.querySelectorAll?.('[data-math]').forEach((node) => {
    const mode = modeOf(node)
    node.className = `cl-math cl-math--${mode}`
    node.setAttribute('contenteditable', 'false')
    node.innerHTML = katex.renderToString(latexOf(node), { throwOnError: false, displayMode: mode === 'block' })
  })
}

// 저장 전: KaTeX 마크업을 걷어 내고 LaTeX 글자만 남긴다
export function prepareMathForStorage(root) {
  root?.querySelectorAll?.('[data-math]').forEach((node) => {
    node.textContent = latexOf(node)
  })
}

// 보여 주기: 정화한 HTML 안의 수식 칸을 KaTeX HTML로 바꾼다 (정화 뒤에 하므로 KaTeX 마크업은 지워지지 않는다)
export function renderMathHtml(html) {
  if (!html || !html.includes('data-math')) return html
  if (typeof document === 'undefined') return html
  const div = document.createElement('div')
  div.innerHTML = html
  div.querySelectorAll('[data-math]').forEach((node) => {
    const mode = modeOf(node)
    node.className = `cl-math cl-math--${mode}`
    node.removeAttribute('contenteditable')
    node.innerHTML = katex.renderToString(latexOf(node), { throwOnError: false, displayMode: mode === 'block' })
  })
  return div.innerHTML
}
