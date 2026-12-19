// AI용 개요 형식(classroom-live-outline) → 슬라이드 (순수 함수)
// AI는 내용만 쓰고(레이아웃 이름 + 글), 배치는 이 파일의 틀이 1600×900 무대에 그린다 — 좌표를 AI에게 맡기면 글 넘침·겹침이 잦다.
// 형식 설명과 예시는 aiGuide.js(선생님이 AI에게 건네는 안내서)에 있고, 둘은 테스트로 함께 검증한다.
import { newElement } from './model.js'
import { newActivity } from './activityCatalog.js'
import { parseLessonFile, LESSON_FILE_FORMAT } from './lessonFile.js'
import { parseYoutube } from '../lib/youtube.js'
import { cleanSvg, svgToSrc } from '../lib/svg.js'
import { createMathHtml } from '../lib/math.js'
import { ACCENT, INK, MUTED, NAVY, activityBlock, box, card, fitText, footer, formula, kicker, slide, table, text, title } from './slideKit.js'

export const OUTLINE_FORMAT = 'classroom-live-outline'
export const LAYOUTS = ['cover', 'bullets', 'cards', 'formula', 'table', 'figure', 'statement', 'image', 'video', 'activity', 'groupBoard']
export const ACTIVITY_TYPES = ['poll', 'quiz', 'short', 'form', 'board', 'wordcloud', 'scale', 'choice', 'order', 'decision']

// 글 속 $…$ → 수식(KaTeX). JSON에서 역슬래시를 한 번만 쓰면 \f·\t·\n·\b·\r이 제어 문자로 바뀌므로 되살린다 (\frac·\theta·\nu …)
const CTRL = { '\f': 'f', '\t': 't', '\n': 'n', '\b': 'b', '\r': 'r' }
export const repairLatex = (t) => String(t).replace(/[\f\t\n\b\r](?=[a-zA-Z])/g, (c) => '\\' + CTRL[c])
const escapeHtml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')
export function mathText(t) {
  const s = String(t || '')
  let html = ''
  let plain = ''
  let last = 0
  for (const m of s.matchAll(/\$([^$]+?)\$/g)) {
    const latex = repairLatex(m[1]).trim()
    if (!latex) continue
    html += escapeHtml(s.slice(last, m.index)) + createMathHtml(latex)
    plain += s.slice(last, m.index) + latex
    last = m.index + m[0].length
  }
  return last ? { text: plain + s.slice(last), html: html + escapeHtml(s.slice(last)) } : null
}
const withMath = (e) => {
  if (e?.type !== 'text') return e
  const m = mathText(e.content?.text)
  return m ? { ...e, content: { ...e.content, ...m } } : e
}

const str = (v) => (v == null ? '' : String(v)).trim()
const list = (v) => (Array.isArray(v) ? v.map(str).filter(Boolean) : [])
const CARD_COLORS = ['#ffffff', '#fff7ed', '#eff6ff', '#f0fdf4', '#fdf4ff', '#fefce8']

// 활동 개요 → 앱의 활동 (편집기 기본값 위에 덮어 빠진 설정이 없게). 문제가 있으면 throw
function toActivity(a, id, warn = () => {}) {
  const type = str(a?.type)
  if (!ACTIVITY_TYPES.includes(type)) throw new Error(`활동 종류 '${type || '(없음)'}'를 알 수 없어요 (${ACTIVITY_TYPES.join(', ')} 중 하나)`)
  const prompt = str(a.prompt)
  if (!prompt) throw new Error('활동에 prompt(학생에게 보일 질문)가 없어요')
  const base = { ...newActivity(type, id), prompt }
  const opts = (prefix, labels) => labels.map((label, i) => ({ id: `${prefix}${i + 1}`, label }))
  switch (type) {
    case 'poll': {
      const o = list(a.options)
      if (o.length < 2) throw new Error('투표(poll)는 options가 2개 이상 필요해요')
      return { ...base, options: opts('p', o.slice(0, 8)), multiple: Boolean(a.multiple) }
    }
    case 'quiz': {
      const o = list(a.options)
      if (o.length < 2 || o.length > 4) throw new Error('퀴즈(quiz)는 options가 2~4개여야 해요')
      const n = Number(a.answer)
      if (!Number.isInteger(n) || n < 1 || n > o.length) throw new Error(`퀴즈 answer는 정답 보기 번호(1~${o.length})예요`)
      return { ...base, options: opts('q', o), answer: [`q${n}`], timeLimit: Math.min(120, Math.max(10, Number(a.timeLimit) || 30)) }
    }
    case 'choice': {
      const o = list(a.options)
      if (o.length < 2) throw new Error('선택형(choice)은 options가 2개 이상 필요해요')
      const ans = (Array.isArray(a.answer) ? a.answer : [a.answer]).map(Number).filter((n) => n >= 1 && n <= o.length)
      if (!ans.length) throw new Error('선택형 answer는 정답 보기 번호 목록이에요 (예: [2])')
      return { ...base, options: opts('c', o), answer: ans.map((n) => `c${n}`), multiple: ans.length > 1 }
    }
    case 'order': {
      const c = list(a.cards)
      if (c.length < 3) throw new Error('순서 맞추기(order)는 cards가 3개 이상 필요해요 (정답 순서대로)')
      const cards = c.map((label, i) => ({ id: `o${i + 1}`, label, desc: '' }))
      return { ...base, cards, shuffled: [...cards.map((x) => x.id)].reverse() }
    }
    case 'short':
      return { ...base, placeholder: str(a.placeholder), allowMedia: true, ...(a.group ? { scope: 'group' } : {}) }
    case 'form': {
      const f = list(a.fields)
      if (!f.length) throw new Error('여러 칸(form)은 fields(칸 이름 목록)가 필요해요')
      return { ...base, fields: f.slice(0, 6).map((label, i) => ({ key: `f${i + 1}`, label, placeholder: '' })), allowMedia: true, ...(a.group ? { scope: 'group' } : {}) }
    }
    case 'scale':
      return { ...base, minLabel: str(a.minLabel) || base.minLabel, maxLabel: str(a.maxLabel) || base.maxLabel }
    case 'decision': {
      const o = (Array.isArray(a.options) ? a.options : [])
        .map((x) => (typeof x === 'string' ? { label: str(x), desc: '' } : { label: str(x?.label), desc: str(x?.desc) }))
        .filter((x) => x.label)
      if (o.length < 2) throw new Error('의사결정(decision)은 options가 2개 이상 필요해요')
      return {
        ...base,
        question: str(a.question) || base.question,
        options: o.slice(0, 8).map((x, i) => ({ id: `o${i + 1}`, ...x })),
        reasonLabel: str(a.reasonLabel) || base.reasonLabel,
        reasonPlaceholder: str(a.reasonPlaceholder),
        counterLabel: str(a.counterLabel) || base.counterLabel,
        counterPlaceholder: str(a.counterPlaceholder),
      }
    }
    default:
      return base // board, wordcloud
  }
}

// AI가 그린 그림(SVG) → 그림 요소. 코드에 문제가 있으면 빈 그림 칸 + 경고
function figureElement(code, box, warn) {
  const { svg, error } = cleanSvg(code)
  if (error) {
    warn(`${error} — 빈 그림 칸으로 넣었어요`)
    return newElement('image', box)
  }
  return newElement('image', { ...box, style: { fit: 'contain', radius: 0 }, content: { src: svgToSrc(svg), svg: true } })
}

// 레이아웃별 틀 — 요소 목록과 경고
function build(s, warn) {
  const layout = s.layout
  const head = [s.kicker ? kicker(str(s.kicker)) : null, title(str(s.title))].filter(Boolean)
  switch (layout) {
    case 'cover':
      return [
        fitText(96, 200, 880, 260, str(s.title), { fontSize: 68, fontWeight: 900, color: NAVY, lineHeight: 1.2 }),
        fitText(96, 480, 880, 60, str(s.subtitle), { fontSize: 32, color: ACCENT, fontWeight: 700 }),
        text(96, 560, 880, 44, '{classLabel}', { fontSize: 30, fontWeight: 600, color: INK }),
        newElement('qr', { x: 1040, y: 140, w: 460, h: 620 }),
      ]
    case 'bullets': {
      let b = list(s.bullets)
      if (b.length > 6) warn('글머리표는 6개까지만 넣었어요'), (b = b.slice(0, 6))
      const h = Math.min(130, Math.floor(620 / Math.max(1, b.length)))
      return [...head, ...b.flatMap((t, i) => [box(80, 180 + i * h, 1440, h - 14, '#ffffff'), fitText(120, 180 + i * h, 1360, h - 14, `• ${t}`, { fontSize: 34, fontWeight: 600, valign: 'middle', lineHeight: 1.3 })]), footer()]
    }
    case 'cards': {
      let c = (Array.isArray(s.cards) ? s.cards : []).map((x) => ({ head: str(x?.head), body: str(x?.body) })).filter((x) => x.head || x.body)
      if (c.length > 6) warn('카드는 6개까지만 넣었어요'), (c = c.slice(0, 6))
      if (!c.length) warn('cards가 비어 있어요')
      const cols = c.length <= 3 ? c.length || 1 : c.length === 4 ? 2 : 3
      const rows = Math.ceil(c.length / cols) || 1
      const gap = 30
      const w = (1440 - gap * (cols - 1)) / cols
      const h = (640 - gap * (rows - 1)) / rows
      return [...head, ...c.flatMap((x, i) => card(80 + (i % cols) * (w + gap), 170 + Math.floor(i / cols) * (h + gap), w, h, x.head, x.body, { fill: CARD_COLORS[i % CARD_COLORS.length], size: rows > 1 ? 26 : 30 })), footer()]
    }
    case 'formula': {
      const b = list(s.bullets).slice(0, 4)
      return [
        ...head,
        ...formula(80, 180, 1440, 170, str(s.formula) || '(수식)'),
        fitText(80, 370, 1440, 90, str(s.caption), { fontSize: 30, color: MUTED }),
        ...b.flatMap((t, i) => [box(80, 480 + i * 92, 1440, 80, '#ffffff'), fitText(120, 480 + i * 92, 1360, 80, `• ${t}`, { fontSize: 30, valign: 'middle', lineHeight: 1.25 })]),
        footer(),
      ]
    }
    case 'table': {
      const header = list(s.header).slice(0, 5)
      let rows = (Array.isArray(s.rows) ? s.rows : []).filter(Array.isArray).map((r) => header.map((_, c) => str(r[c])))
      if (!header.length) return warn('table에 header가 없어 글머리표로 바꿨어요'), build({ ...s, layout: 'bullets', bullets: (s.rows || []).map((r) => (Array.isArray(r) ? r.join(' · ') : r)) }, warn)
      if (rows.length > 6) warn('표는 6줄까지만 넣었어요'), (rows = rows.slice(0, 6))
      const rowH = Math.min(110, Math.floor(560 / (rows.length + 1)))
      const widths = header.map(() => 1440 / header.length)
      const capY = 180 + rowH * (rows.length + 1) + 20
      return [...head, ...table(80, 180, widths, rowH, [header, ...rows], { size: header.length > 3 ? 24 : 28 }), s.caption ? fitText(80, capY, 1440, Math.max(40, 830 - capY), str(s.caption), { fontSize: 28, fontWeight: 700, color: NAVY }) : null, footer()].filter(Boolean)
    }
    case 'statement':
      return [
        fitText(120, 140, 1360, 520, str(s.text || s.title), { fontSize: 46, fontWeight: 700, color: '#ffffff', align: 'center', valign: 'middle', lineHeight: 1.5 }),
        s.sub ? fitText(120, 700, 1360, 80, str(s.sub), { fontSize: 30, color: '#a5f3fc', align: 'center' }) : null,
      ].filter(Boolean)
    case 'figure': {
      // AI가 그린 그림: 글머리표가 있으면 그림 왼쪽·설명 오른쪽, 없으면 그림을 크게
      const b = list(s.bullets).slice(0, 5)
      const cap = str(s.caption)
      const figH = cap ? 570 : 640
      if (!s.svg) warn('figure에 svg가 없어 빈 그림 칸으로 넣었어요')
      const fig = s.svg ? figureElement(s.svg, b.length ? { x: 80, y: 170, w: 920, h: figH } : { x: 80, y: 170, w: 1440, h: figH }, warn) : newElement('image', { x: 80, y: 170, w: b.length ? 920 : 1440, h: figH })
      const h = b.length ? Math.min(140, Math.floor(figH / b.length)) : 0
      return [
        ...head,
        fig,
        ...b.flatMap((t, i) => [box(1030, 170 + i * h, 490, h - 12, '#ffffff'), fitText(1054, 170 + i * h, 446, h - 12, t, { fontSize: 28, valign: 'middle', lineHeight: 1.3 })]),
        cap ? fitText(80, 170 + figH + 14, 1440, 820 - figH - 170, cap, { fontSize: 28, color: MUTED, align: 'center' }) : null,
        footer(),
      ].filter(Boolean)
    }
    case 'image':
      // 사진이 필요한 장: svg가 있으면 그림으로, 없으면 빈 그림 칸 (imagePrompt는 발표자 노트로)
      return [...head, s.svg ? figureElement(s.svg, { x: 260, y: 170, w: 1080, h: 560 }, warn) : newElement('image', { x: 260, y: 170, w: 1080, h: 560 }), fitText(80, 750, 1440, 70, str(s.caption), { fontSize: 28, color: MUTED, align: 'center' }), footer()]
    case 'video': {
      const v = parseYoutube(str(s.youtube))
      if (!v) warn('youtube 주소를 알아보지 못해 빈 영상 칸으로 넣었어요 (편집기에서 주소를 넣어 주세요)')
      const start = Math.max(0, Number(s.start) || v?.start || 0)
      const end = Math.max(0, Number(s.end) || 0)
      if (end && end <= start) warn('영상 end(끝 초)가 start보다 앞이라 끝까지 재생하게 했어요')
      return [
        ...head,
        newElement('video', { x: 280, y: 170, w: 1040, h: 585, content: { youtubeId: v?.id || '', start, end: end > start ? end : 0 } }),
        s.caption ? fitText(80, 770, 1440, 60, str(s.caption), { fontSize: 28, color: MUTED, align: 'center' }) : null,
        footer(),
      ].filter(Boolean)
    }
    case 'activity': {
      const quiz = s.activity?.type === 'quiz'
      const top = s.intro ? 290 : 196
      return [...head, s.intro ? fitText(80, 170, 1440, 100, str(s.intro), { fontSize: 30, color: INK }) : null, ...activityBlock(top, { quiz }), footer()].filter(Boolean)
    }
    case 'groupBoard': {
      const cols = list(s.columns).slice(0, 6)
      const w = cols.length ? (1440 - 16 * (cols.length - 1)) / cols.length : 0
      return [
        ...head,
        ...cols.flatMap((c, i) => [box(80 + i * (w + 16), 180, w, 70, NAVY), fitText(80 + i * (w + 16), 180, w, 70, c, { fontSize: 32, fontWeight: 800, color: '#ffffff', align: 'center', valign: 'middle', lineHeight: 1.1 }), box(80 + i * (w + 16), 256, w, 530, '#f8fafc', '#cbd5e1')]),
        fitText(80, cols.length ? 796 : 190, 1440, cols.length ? 44 : 120, str(s.instruction) || '팀원이 함께 글 상자·포스트잇·사진·링크로 채워 보세요', { fontSize: cols.length ? 22 : 32, color: MUTED }),
      ]
    }
    default:
      return []
  }
}

// 개요 → { meta, slides, warnings } — 장마다 문제는 '3번째 장: …'으로 모아 한 번에 알려 준다
export function outlineToSlides(outline) {
  if (outline?.format !== OUTLINE_FORMAT) throw new Error('OnClass 개요 형식이 아니에요.')
  const src = Array.isArray(outline.slides) ? outline.slides : []
  if (!src.length) throw new Error('slides가 비어 있어요.')
  const warnings = []
  const errors = []
  const slides = []
  src.forEach((raw, i) => {
    const where = `${i + 1}번째 장${raw?.title ? `(${str(raw.title).slice(0, 20)})` : ''}`
    const warn = (m) => warnings.push(`${where}: ${m}`)
    let s = { ...(raw || {}) }
    if (!LAYOUTS.includes(s.layout)) {
      warn(`레이아웃 '${s.layout || '(없음)'}'를 몰라서 글머리표로 넣었어요`)
      s = { ...s, layout: s.activity ? 'activity' : 'bullets', bullets: s.bullets || [s.text, s.body].filter(Boolean) }
    }
    if (s.activity && s.layout !== 'activity') {
      warn('활동은 activity 레이아웃에만 넣을 수 있어 활동 장으로 바꿨어요')
      s.layout = 'activity'
    }
    const sl = slide({
      title: str(s.title || s.text).slice(0, 60) || `${i + 1}장`,
      // 그림 생성 프롬프트는 노트에 남겨 선생님이 그림 AI에 넣어 쓰게
      notes: [str(s.notes), s.imagePrompt ? `🎨 그림 생성 프롬프트 (그림 AI에 넣어 만든 뒤 그림 칸을 눌러 올리세요):\n${str(s.imagePrompt)}` : ''].filter(Boolean).join('\n\n'),
      ...(s.period ? { period: Number(s.period) || null } : {}),
      ...(s.layout === 'cover' ? { kind: 'cover', background: '#ffffff' } : {}),
      ...(s.layout === 'statement' ? { background: NAVY } : {}),
      ...(s.layout === 'groupBoard' ? { groupBoard: true, background: '#ffffff' } : {}),
    })
    try {
      if (s.layout === 'activity') {
        if (!s.activity) throw new Error('activity 레이아웃에 activity가 없어요')
        sl.activity = toActivity(s.activity, sl.id, warn)
        sl.kind = 'activity'
      }
      sl.elements = build(s, warn).map(withMath)
    } catch (e) {
      errors.push(`${where}: ${e.message}`)
    }
    slides.push(sl)
  })
  if (errors.length) {
    const err = new Error(`고쳐야 할 곳이 있어요\n${errors.join('\n')}`)
    err.details = errors
    throw err
  }
  const { slides: _, format, version, ...meta } = outline
  return { meta: { title: str(meta.title) || '새 수업 자료', subject: str(meta.subject), grade: str(meta.grade), unit: str(meta.unit) }, slides, warnings }
}

// AI 답·파일 글 → { meta, slides, warnings, kind } — 앞뒤 설명이나 ```json 울타리가 섞여 있어도 첫 JSON 덩어리만 읽는다
export function extractJson(text) {
  const s = String(text || '')
  const start = s.indexOf('{')
  if (start < 0) throw new Error('JSON을 찾지 못했어요. AI가 만든 답 전체를 붙여넣어 주세요.')
  let depth = 0
  let inStr = false
  for (let i = start; i < s.length; i++) {
    const ch = s[i]
    if (inStr) {
      if (ch === '\\') i++
      else if (ch === '"') inStr = false
    } else if (ch === '"') inStr = true
    else if (ch === '{') depth++
    else if (ch === '}' && --depth === 0) {
      const body = s.slice(start, i + 1)
      try {
        return JSON.parse(body)
      } catch {
        // AI가 LaTeX 역슬래시를 한 번만 써서(\sqrt·\pi …) JSON에 없는 이스케이프가 된 경우: 그 역슬래시만 두 번으로 고쳐 다시 읽는다
      }
      try {
        return JSON.parse(body.replace(/\\(["\\/bfnrt]|u[0-9a-fA-F]{4})|\\/g, (m, ok) => (ok ? m : '\\\\')))
      } catch (e) {
        throw new Error(`JSON 문법이 맞지 않아요 (${e.message}). AI에게 "JSON 문법 오류를 고쳐서 다시 보여 줘"라고 해 보세요.`)
      }
    }
  }
  throw new Error('JSON이 중간에 끊겼어요. AI에게 "이어서 끝까지 보여 줘"라고 하거나, 장 수를 줄여 다시 만들어 보세요.')
}

export function readLessonText(text) {
  const data = extractJson(text)
  if (data?.format === OUTLINE_FORMAT) return { ...outlineToSlides(data), kind: 'outline' }
  if (data?.format === LESSON_FILE_FORMAT) return { ...parseLessonFile(JSON.stringify(data)), warnings: [], kind: 'file' }
  throw new Error(`format이 '${OUTLINE_FORMAT}'가 아니에요. AI에게 안내서의 형식을 그대로 따르라고 해 주세요.`)
}
