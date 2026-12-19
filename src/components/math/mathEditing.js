// 편집 중인 글 상자(#rich-editing)에 수식 넣기·고치기 — essay-platform EssayEditor의 insertMath 흐름을 옮김
//   수식 창이 열려 있는 동안 글 상자의 blur(편집 끝내기)를 무시하도록 open 표시를 둔다
import { createMathHtml, decodeLatex, renderMathInElement } from '../../lib/math.js'

export const mathEditState = { open: false, range: null }
export const editingRoot = () => document.getElementById('rich-editing')

// 수식 창을 열기 전: 글 상자 안의 커서 위치를 기억
export function rememberCaret() {
  const el = editingRoot()
  const sel = window.getSelection()
  mathEditState.range = el && sel?.rangeCount && el.contains(sel.getRangeAt(0).startContainer) ? sel.getRangeAt(0).cloneRange() : null
  mathEditState.open = true
}

export const latexOfNode = (node) => decodeLatex(node.getAttribute('data-math'))
export const modeOfNode = (node) => (node.getAttribute('data-math-mode') === 'block' ? 'block' : 'inline')

function placeCaretAfter(node) {
  const sel = window.getSelection()
  const r = document.createRange()
  r.setStartAfter(node)
  r.collapse(true)
  sel.removeAllRanges()
  sel.addRange(r)
}

// 수식 넣기 (node가 있으면 그 수식을 바꾼다)
export function insertMath(latex, mode, node) {
  const el = editingRoot()
  mathEditState.open = false
  if (!el) return
  el.focus()
  if (!latex.trim()) {
    if (node?.isConnected) node.remove()
    return
  }
  const t = document.createElement('template')
  t.innerHTML = createMathHtml(latex, mode)
  const mathNode = t.content.firstChild
  if (node?.isConnected) node.replaceWith(mathNode)
  else {
    const r = mathEditState.range
    if (r && el.contains(r.startContainer)) {
      r.deleteContents()
      r.insertNode(mathNode)
    } else el.appendChild(mathNode)
  }
  // 수식 뒤에 글을 이어 쓸 수 있게 빈칸 하나
  if (!mathNode.nextSibling) mathNode.after(document.createTextNode(String.fromCharCode(160)))
  renderMathInElement(mathNode.parentNode)
  placeCaretAfter(mathNode)
}

export function cancelMath() {
  const el = editingRoot()
  mathEditState.open = false
  if (!el) return
  el.focus()
  const r = mathEditState.range
  if (r && el.contains(r.startContainer)) {
    const sel = window.getSelection()
    sel.removeAllRanges()
    sel.addRange(r)
  }
}
