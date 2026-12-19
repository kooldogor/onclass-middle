// 글상자 꾸밈 글(HTML) — 정화해서 저장·표시한다 (교사가 쓴 글이 학생 화면에 그대로 나가므로)
import DOMPurify from 'dompurify'

export const FONTS = [
  { value: '"Noto Sans KR", sans-serif', label: '본고딕 (기본)' },
  { value: '"Black Han Sans", sans-serif', label: '검은고딕 (제목)' },
  { value: '"Do Hyeon", sans-serif', label: '도현' },
  { value: '"Jua", sans-serif', label: '주아' },
  { value: '"Gowun Dodum", sans-serif', label: '고운돋움' },
  { value: '"Nanum Myeongjo", serif', label: '나눔명조' },
  { value: '"Nanum Pen Script", cursive', label: '나눔손글씨 펜' },
]

// 수식 칸(lib/math.js): <span data-math data-math-format data-math-mode class="cl-math…" contenteditable="false">
const MATH_ATTR = ['data-math', 'data-math-format', 'data-math-mode', 'class', 'contenteditable']
const ALLOWED = { ALLOWED_TAGS: ['b', 'strong', 'i', 'em', 'u', 's', 'span', 'br', 'div', 'p', 'ul', 'ol', 'li'], ALLOWED_ATTR: ['style', ...MATH_ATTR] }

let hooked = false
function ensureHook() {
  if (hooked) return
  hooked = true
  // style 안의 url(...)·expression 등은 지운다 (외부 주소 불러오기 방지)
  DOMPurify.addHook('uponSanitizeAttribute', (_node, data) => {
    if (data.attrName === 'style' && /url\(|expression|@import/i.test(data.attrValue)) data.keepAttr = false
    // 수식용 속성은 수식 칸(span[data-math])에만, class는 cl-math…만, data-math는 base64만
    if (MATH_ATTR.includes(data.attrName)) {
      const isMath = _node.nodeName === 'SPAN' && _node.hasAttribute('data-math')
      if (!isMath) data.keepAttr = false
      else if (data.attrName === 'class' && !/^cl-math( cl-math--(inline|block))?$/.test(data.attrValue)) data.keepAttr = false
      else if (data.attrName === 'data-math' && !/^[A-Za-z0-9+/=]*$/.test(data.attrValue)) data.keepAttr = false
      else if (data.attrName === 'contenteditable' && data.attrValue !== 'false') data.keepAttr = false
    }
  })
}

export function sanitizeHtml(html) {
  ensureHook()
  return DOMPurify.sanitize(html || '', ALLOWED)
}

const escapeHtml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// 일반 글 → 꾸밈 글 편집을 시작할 때의 HTML
export function textToHtml(text) {
  return escapeHtml(text || '').replace(/\n/g, '<br>')
}

// 꾸밈 글 → 일반 글 (목록·요약용)
export function htmlToText(html) {
  const div = document.createElement('div')
  div.innerHTML = sanitizeHtml(html)
  div.querySelectorAll('br').forEach((b) => b.replaceWith('\n'))
  // 블록 앞뒤로 줄을 나눈다 (앞 글 바로 뒤에 목록이 붙어도 한 줄로 합쳐지지 않게)
  div.querySelectorAll('div,p,li').forEach((b) => {
    b.before('\n')
    b.append('\n')
  })
  return div.textContent.replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\n{2,}/g, '\n').trim()
}

// 학생 답(서술 입력 도구) — 굵게·기울임·밑줄·목록만, 속성은 하나도 두지 않는다
// (학생 글이 교사·칠판 화면에 그대로 나가므로 저장할 때·보여 줄 때 둘 다 거친다)
const ANSWER_ALLOWED = { ALLOWED_TAGS: ['b', 'strong', 'i', 'em', 'u', 's', 'br', 'div', 'p', 'ul', 'ol', 'li'], ALLOWED_ATTR: [] }
export function sanitizeAnswerHtml(html) {
  return DOMPurify.sanitize(html || '', ANSWER_ALLOWED)
}

// 답 값 { text, html } → 편집기에 넣을 HTML (예전 답은 text만 있음)
export const answerHtml = (v) => (v?.html != null ? sanitizeAnswerHtml(v.html) : textToHtml(v?.text || ''))
