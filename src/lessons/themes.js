// 디자인 테마 — 수업 자료 전체의 색·글꼴을 한 번에 바꾼다
// 요소의 역할을 크기·종류로 추정해 바꾼다: 큰 글(48px 이상) = 제목, 작은 글(22px 이하) = 보조, 나머지 = 본문
export const THEMES = [
  { id: 'basic', label: '기본 (에메랄드)', bg: '#f4f8f6', surface: '#ffffff', title: '#065f46', text: '#1e293b', muted: '#64748b', accent: '#059669', titleFont: '"Noto Sans KR", sans-serif', bodyFont: '"Noto Sans KR", sans-serif' },
  { id: 'sky', label: '스카이 (블루)', bg: '#f0f9ff', surface: '#ffffff', title: '#0369a1', text: '#1e293b', muted: '#64748b', accent: '#0ea5e9', titleFont: '"Noto Sans KR", sans-serif', bodyFont: '"Noto Sans KR", sans-serif' },
  { id: 'board', label: '칠판', bg: '#1f3a2e', surface: '#2b4a3c', title: '#fef9c3', text: '#ecfdf5', muted: '#a7c4b5', accent: '#fde047', titleFont: '"Do Hyeon", sans-serif', bodyFont: '"Gowun Dodum", sans-serif' },
  { id: 'pastel', label: '파스텔', bg: '#fdf6ec', surface: '#ffffff', title: '#7c3aed', text: '#4b5563', muted: '#a8a29e', accent: '#f472b6', titleFont: '"Jua", sans-serif', bodyFont: '"Gowun Dodum", sans-serif' },
  { id: 'forest', label: '숲', bg: '#ecfdf5', surface: '#ffffff', title: '#065f46', text: '#1f2937', muted: '#6b7280', accent: '#10b981', titleFont: '"Noto Sans KR", sans-serif', bodyFont: '"Noto Sans KR", sans-serif' },
  { id: 'sunset', label: '노을', bg: '#fff7ed', surface: '#ffffff', title: '#9a3412', text: '#431407', muted: '#a8a29e', accent: '#f97316', titleFont: '"Black Han Sans", sans-serif', bodyFont: '"Noto Sans KR", sans-serif' },
  { id: 'night', label: '밤하늘', bg: '#0f172a', surface: '#1e293b', title: '#f8fafc', text: '#cbd5e1', muted: '#64748b', accent: '#38bdf8', titleFont: '"Noto Sans KR", sans-serif', bodyFont: '"Noto Sans KR", sans-serif' },
  { id: 'paper', label: '종이 (명조)', bg: '#fafaf9', surface: '#ffffff', title: '#1c1917', text: '#44403c', muted: '#a8a29e', accent: '#b45309', titleFont: '"Nanum Myeongjo", serif', bodyFont: '"Nanum Myeongjo", serif' },
]

export const themeById = (id) => THEMES.find((t) => t.id === id) || THEMES[0]

function themeElement(e, t) {
  if (e.type === 'text') {
    const size = e.style.fontSize || 32
    const role = size >= 48 ? 'title' : size <= 22 ? 'muted' : 'text'
    const style = { ...e.style, color: t[role], fontFamily: role === 'title' ? t.titleFont : t.bodyFont }
    // 배경이 있는 글(배지·이름표)은 강조색 배경 + 바탕색 글자
    if (e.style.bg && e.style.bg !== 'transparent') Object.assign(style, { bg: t.accent, color: t.surface })
    return { ...e, style }
  }
  if (e.type === 'shape') {
    const line = ['line', 'arrow'].includes(e.style.shape)
    if (line) return { ...e, style: { ...e.style, stroke: t.text } }
    const style = { ...e.style }
    if (style.fill && style.fill !== 'transparent') style.fill = t.surface
    if (style.stroke && style.stroke !== 'transparent') style.stroke = t.accent
    return { ...e, style }
  }
  return e
}

export function applyTheme(slides, theme) {
  return slides.map((s) => ({ ...s, background: theme.bg, elements: s.elements.map((e) => themeElement(e, theme)) }))
}
