// 모둠 응답 (순수 함수) — 모둠 공동 서술형·모둠 슬라이드 문서 ID, 모둠 슬라이드 그리기, 누가 무엇을 넣었는지
// 데이터 읽기·쓰기는 services/groupWork.js

// 활동ID 또는 장ID + 편성 번호 + 모둠 → 문서 ID ('|'는 슬라이드·활동 ID에 쓰지 않는 글자)
export const groupDocId = (id, groupPart, group) => `${id}|${groupPart || 0}|${group}`

// 모둠 공동 응답 활동인가 (서술형·여러 칸에서 '응답: 모둠')
export const isGroupScope = (activity) => activity?.scope === 'group' && ['short', 'form'].includes(activity.type)

// 모둠 슬라이드에 학생이 넣은 요소 (넣은 순서대로, 위로 쌓임)
export function boardElements(board) {
  return Object.values(board?.elements || {}).sort((a, b) => (a.at || 0) - (b.at || 0))
}

// 교사가 만든 장(틀) 위에 모둠이 넣은 요소를 얹은 장 — 칠판·발표자·학생 화면이 같은 SlideCanvas로 그린다
// 포스트잇에 받은 공감(👍)은 오른쪽 아래 작은 딱지로 함께 그린다
export const likeCount = (e) => Object.values(e?.likes || {}).filter(Boolean).length
export const LIKE_BADGE = { w: 96, h: 44 }
export function likeBadge(e, z) {
  const n = likeCount(e)
  if (!n) return null
  return {
    id: `${e.id}~like`, type: 'text', x: e.x + e.w - LIKE_BADGE.w + 8, y: e.y + e.h - LIKE_BADGE.h + 12, w: LIKE_BADGE.w, h: LIKE_BADGE.h, rot: 0, z,
    style: { fontSize: 24, fontWeight: 700, color: '#1e293b', bg: '#ffffff', radius: 22, align: 'center', valign: 'middle', lineHeight: 1 },
    content: { text: `👍 ${n}` },
  }
}

export function boardSlide(slide, board) {
  const base = slide.elements || []
  let z = Math.max(0, ...base.map((e) => e.z ?? 0))
  const added = []
  for (const e of boardElements(board)) {
    added.push({ ...e, z: ++z })
    const badge = likeBadge(e, z + 0.5)
    if (badge) added.push(badge)
  }
  return { ...slide, groupBoard: false, elements: [...base, ...added] }
}

// 포스트잇 글자 크기: 글이 상자에 들어가는 가장 큰 크기 (한글은 글자 폭 ≈ 크기, 영문·숫자·공백은 절반쯤)
const NOTE_SIZES = [40, 36, 32, 28, 24, 20, 18, 16]
export function fitNoteFont(text, w, h, { padX = 48, padY = 40, lineHeight = 1.35 } = {}) {
  const lines = String(text || '').split('\n')
  const width = (str) => [...str].reduce((sum, ch) => sum + (/[\x00-\x7f]/.test(ch) ? 0.55 : 1), 0)
  for (const size of NOTE_SIZES) {
    const perLine = Math.max(1, (w - padX) / size)
    const rows = lines.reduce((n, l) => n + Math.max(1, Math.ceil(width(l) / perLine)), 0)
    if (rows * size * lineHeight <= h - padY) return size
  }
  return NOTE_SIZES[NOTE_SIZES.length - 1]
}

// 모둠원별 기여: [{ uid, name, text, photo, link, total }] (많이 넣은 순)
export function boardContrib(board) {
  const by = {}
  for (const e of boardElements(board)) {
    const k = e.by?.uid || '?'
    const c = (by[k] ??= { uid: k, name: e.by?.name || '?', text: 0, photo: 0, link: 0, total: 0 })
    const kind = e.kind || (e.type === 'image' ? 'photo' : 'text')
    c[kind === 'photo' ? 'photo' : kind === 'link' ? 'link' : 'text']++
    c.total++
    c.likes = (c.likes || 0) + likeCount(e)
  }
  return Object.values(by).sort((a, b) => b.total - a.total)
}

// 모둠 공동 서술형 작성 기록: [{ uid, name, saves, len, at }] (최근 순)
export function answerContrib(doc) {
  return Object.entries(doc?.contrib || {})
    .map(([uid, c]) => ({ uid, ...c }))
    .sort((a, b) => (b.at || 0) - (a.at || 0))
}

export const describeContrib = (c) => [c.text && `글 ${c.text}`, c.photo && `사진 ${c.photo}`, c.link && `링크 ${c.link}`, c.likes && `👍 ${c.likes}`].filter(Boolean).join(' · ')

// ── 모둠 공동 서술형: 모둠원이 동시에 각자 칸(parts.{uid})을 쓰고, 합친 답을 보여 준다 ──
// 처음 쓴 순서대로 모둠원 칸 [{ uid, name, value, at, first }]
export function answerParts(doc) {
  return Object.entries(doc?.parts || {})
    .map(([uid, p]) => ({ uid, ...p }))
    .filter((p) => p.value)
    .sort((a, b) => (a.first || a.at || 0) - (b.first || b.at || 0))
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const textToHtml = (t) => (t || '').split('\n').map((l) => `<p>${esc(l) || '<br>'}</p>`).join('')
// 글 하나 + 꾸밈 글 하나를 [이름] 머리와 함께 이어 붙인다 (빈 칸은 뺀다)
function joinText(items) {
  const filled = items.filter((x) => (x.text || '').trim() || x.html)
  if (!filled.length) return { text: '', html: '' }
  const text = filled.map((x) => (x.name ? `[${x.name}] ` : '') + (x.text || '').trim()).join('\n\n')
  const anyHtml = filled.some((x) => x.html)
  const html = anyHtml ? filled.map((x) => (x.name ? `<p><b>${esc(x.name)}</b></p>` : '') + (x.html || textToHtml(x.text))).join('') : undefined
  return { text, html }
}

// 합친 답 (예전 차례 방식으로 쓴 value가 있으면 맨 앞) — 없으면 null
export function groupAnswerValue(doc) {
  if (!doc) return null
  const parts = answerParts(doc)
  if (!parts.length) return doc.value || null
  const all = [...(doc.value ? [{ name: '', value: doc.value }] : []), ...parts]
  const out = {}
  const t = joinText(all.map((p) => ({ name: p.name, text: p.value.text, html: p.value.html })))
  if (t.text) out.text = t.text
  if (t.html) out.html = t.html
  const keys = [...new Set(all.flatMap((p) => Object.keys(p.value.fields || {})))]
  if (keys.length) {
    out.fields = {}
    const fieldsHtml = {}
    for (const k of keys) {
      const f = joinText(all.map((p) => ({ name: p.name, text: p.value.fields?.[k], html: p.value.fieldsHtml?.[k] })))
      out.fields[k] = f.text
      if (f.html) fieldsHtml[k] = f.html
    }
    if (Object.keys(fieldsHtml).length) out.fieldsHtml = fieldsHtml
  }
  const photos = all.flatMap((p) => p.value.photos || [])
  const links = all.flatMap((p) => p.value.links || [])
  if (photos.length) out.photos = photos
  if (links.length) out.links = links
  const chart = all.find((p) => p.value.chart)?.value.chart
  if (chart) out.chart = chart
  return out
}
