// 수업 자료 모델 — 슬라이드 = 캔버스 요소(보여 주기) + 활동 0~1개(학생 입력)
//
// Lesson   { id, title, subject, grade, unit, ownerUid, shared, slides: [Slide] }
// Slide    { id, title, period?, background, elements: [Element], activity: Activity|null,
//            showActivityId?, tools?, useRoles?, notes, groupOf? }
//   groupOf: 모둠별 슬라이드의 버전 장 — 기본 장 ID. slideOrder에서 기본 장 바로 뒤에 두고, 진행 순서에는 들어가지 않는다
//            (모둠 g는 [기본, ...버전][(g-1) % 버전 수]를 본다 — lessonIndex.slideForGroup)
// Element  { id, type, x, y, w, h, rot, z, locked, style, content }  (좌표는 1600×900 무대 기준)
//   type: text | image | shape | widget | result | qr | ink(판서: content.strokes, 1600×900 기준 좌표)
//         | video(유튜브: content.youtubeId·start·end — 칠판에서만 재생, 학생 화면은 썸네일 안내)
//   image content.gif: 움직이는 GIF(원본 그대로 저장) — 화면을 누르면 일시정지
// Activity { id, type, prompt, ...유형별 설정 }  (type은 src/lessons/activityTypes.js 참고)

export const STAGE_W = 1600
export const STAGE_H = 900
export const DEFAULT_BG = '#f6f9f8'

export function shortId(prefix = '') {
  const s = Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4)
  return prefix ? `${prefix}_${s}` : s
}

export function newSlide(partial = {}) {
  return {
    id: shortId('s'),
    title: '',
    background: DEFAULT_BG,
    elements: [],
    activity: null,
    notes: '',
    ...partial,
  }
}

const ELEMENT_DEFAULTS = {
  text: { w: 800, h: 100, style: { fontSize: 40, fontWeight: 600, color: '#0f172a', align: 'left' }, content: { text: '텍스트를 입력하세요' } },
  image: { w: 640, h: 360, style: { fit: 'contain', radius: 16 }, content: { src: '' } },
  shape: { w: 400, h: 240, style: { shape: 'rect', fill: '#ecfdf5', stroke: 'transparent', strokeWidth: 0, radius: 24 }, content: {} },
  widget: { w: 1440, h: 560, style: {}, content: { widget: 'blocks', blocks: [] } },
  result: { w: 1440, h: 480, style: {}, content: { kind: 'auto' } },
  qr: { w: 460, h: 600, style: {}, content: {} },
  ink: { w: 1600, h: 900, style: {}, content: { strokes: [] } },
  video: { w: 1280, h: 720, style: { radius: 16 }, content: { youtubeId: '', start: 0, end: 0 } },
}

export function newElement(type, partial = {}) {
  const d = ELEMENT_DEFAULTS[type]
  return {
    id: shortId('e'),
    type,
    x: Math.round((STAGE_W - (partial.w ?? d.w)) / 2),
    y: Math.round((STAGE_H - (partial.h ?? d.h)) / 2),
    w: d.w,
    h: d.h,
    rot: 0,
    z: 1,
    locked: false,
    ...partial,
    style: { ...d.style, ...(partial.style || {}) },
    content: { ...d.content, ...(partial.content || {}) },
  }
}

// 글 요소 안의 {token}을 수업 상황 값으로 바꾼다
export function fillTokens(text, ctx) {
  if (!text || !text.includes('{')) return text
  return text.replace(/\{(classLabel|code|slideNo|total|joined)\}/g, (_, k) => {
    if (k === 'classLabel') return ctx.session?.classLabel ?? ''
    if (k === 'code') return ctx.session?.code ?? ''
    if (k === 'slideNo') return String((ctx.slideIndex ?? 0) + 1)
    if (k === 'total') return String(ctx.total ?? '')
    if (k === 'joined') return String(ctx.members?.length ?? 0)
    return ''
  })
}
