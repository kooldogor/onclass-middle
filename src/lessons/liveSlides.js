// 수업 중 판서 모드에서 만드는 즉석 슬라이드 — 수업 자료(lessons/)가 아니라 세션(sessions/{id}/live)에 저장한다
// live slide = 보통 슬라이드 + { live: true, afterId(이 장 뒤에 끼움), order(만든 시각) }
import { newElement, newSlide, shortId } from './model.js'
import { newActivity } from './activityCatalog.js'
import { activitySlide } from './recipes.js'

const GRID = '#dbe3ec'
export const BOARD_BACKGROUNDS = [
  { id: 'white', label: '흰 판', background: '#ffffff', dark: false },
  { id: 'grid', label: '모눈', background: `linear-gradient(${GRID} 1px, transparent 1px) 0 0 / 50px 50px, linear-gradient(90deg, ${GRID} 1px, transparent 1px) 0 0 / 50px 50px, #ffffff`, dark: false },
  { id: 'lined', label: '줄 공책', background: `linear-gradient(transparent 69px, ${GRID} 69px, ${GRID} 70px) 0 30px / 100% 70px, #ffffff`, dark: false },
  { id: 'chalk', label: '칠판', background: '#1f3a33', dark: true },
]
export const boardBg = (id) => BOARD_BACKGROUNDS.find((b) => b.id === id) || BOARD_BACKGROUNDS[0]

// 판서 모드에서 보낼 수 있는 질문 유형
export const QUICK_TYPES = [
  { type: 'short', icon: '✍️', label: '짧은 답' },
  { type: 'poll', icon: '📊', label: '투표' },
  { type: 'choice', icon: '☑️', label: '선택 (정답)' },
  { type: 'scale', icon: '📏', label: '척도' },
  { type: 'wordcloud', icon: '☁️', label: '단어 구름' },
  { type: 'board', icon: '🗒️', label: '의견 보드' },
]
export const DEFAULT_PROMPT = '칠판의 판서를 보고 답하세요'

const live = (s, afterId) => ({ ...s, live: true, afterId: afterId || null, order: Date.now() })

// 빈 판
export function liveBoardSlide(bgId, afterId, n = 1) {
  const bg = boardBg(bgId)
  return live(newSlide({ title: `✍️ 판서 ${n}`, background: bg.background, board: bg.id, notes: '' }), afterId)
}

// 즉석 질문 슬라이드. strokes(지금 판서)가 있으면 왼쪽에 줄여 넣고 오른쪽에 질문·실시간 결과, 없으면 보통 '활동' 레이아웃
// 옮긴 판서는 슬라이드의 ink 요소로 굳힌다 — 그 장에서 새로 쓴 필기(ink 층)를 지워도 질문은 남게
export function liveQuestionSlide({ type, prompt, options = [], answerIndex = 0, strokes = [], afterId, dark = false }) {
  const config = { prompt: String(prompt || '').trim() || DEFAULT_PROMPT }
  const labels = options.map((o) => String(o).trim()).filter(Boolean)
  if (type === 'poll' || type === 'choice') {
    const opts = (labels.length >= 2 ? labels : ['①', '②', '③', '④']).map((label) => ({ id: shortId('o'), label }))
    config.options = opts
    if (type === 'choice') config.answer = [opts[Math.min(Math.max(answerIndex, 0), opts.length - 1)].id]
  }
  const title = `❓ ${config.prompt.slice(0, 30)}`
  const withInk = strokes.length > 0
  if (!withInk) return live(activitySlide(type, config, title), afterId)

  const box = { x: 40, y: 110, w: 880, h: 495 }
  const s = newSlide({ kind: 'activity', title, background: '#f1f3f6' })
  s.activity = { ...newActivity(type, s.id), ...config }
  s.elements = [
    newElement('text', { x: 40, y: 28, w: 1200, h: 64, style: { fontSize: 40, fontWeight: 800, color: '#2a3f53' }, content: { text: '❓ 질문' } }),
    newElement('shape', { x: box.x, y: box.y, w: box.w, h: box.h, style: { shape: 'rect', fill: dark ? '#1f3a33' : '#ffffff', stroke: '#cbd5e1', strokeWidth: 2, radius: 16 } }),
    // 상자가 16:9라 1600×900 좌표 그대로 비율이 맞는다
    newElement('ink', { x: box.x, y: box.y, w: box.w, h: box.h, z: 2, content: { strokes: strokes.map((st) => ({ ...st, id: `${st.id}_q` })) } }),
    newElement('result', { x: 1370, y: 24, w: 190, h: 76, content: { kind: 'progress' } }),
    newElement('result', { x: 960, y: 110, w: 600, h: 170, content: { kind: 'prompt' } }),
    newElement('result', { x: 960, y: 300, w: 600, h: 560, content: { kind: 'auto' } }),
  ]
  return live(s, afterId)
}

// 수업 자료 슬라이드에 즉석 슬라이드를 끼운다: 만든 순서대로, 각자 afterId 바로 뒤에
// (같은 장 뒤에 여러 번 만들면 나중 것이 바로 뒤 — '지금 장 뒤에 넣기'와 같다)
export function mergeLiveSlides(base, liveSlides) {
  const out = [...(base || [])]
  const sorted = [...(liveSlides || [])].sort((a, b) => (a.order || 0) - (b.order || 0))
  for (const s of sorted) {
    const i = s.afterId ? out.findIndex((x) => x.id === s.afterId) : -1
    if (i >= 0) out.splice(i + 1, 0, s)
    else out.push(s)
  }
  return out
}

// 수업이 끝난 뒤 '판서를 자료로 저장': 장마다 필기를 ink 요소로 굳힌다
export function bakeInk(slides, ink) {
  return slides.map((s) => {
    const strokes = ink?.[s.id] || []
    const { afterId, order, live: _live, fromLesson, fromLessonNo, ...base } = s
    if (!strokes.length) return base
    return { ...base, elements: [...(s.elements || []), newElement('ink', { x: 0, y: 0, w: 1600, h: 900, z: 999, content: { strokes } })] }
  })
}
