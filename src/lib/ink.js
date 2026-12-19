// 판서·필기 다루기 — 좌표는 모두 1600×900 무대 기준, pts는 [x0, y0, x1, y1, …] 평면 배열
// (Firestore는 배열 안의 배열을 저장할 수 없어서 점을 평면으로 둔다)
//
// 필기 항목(item) 종류 — 교사 판서(ink)와 학생 필기(notes)가 같이 쓴다
//   획   { id, tool: 'pen'|'ballpen'|'marker', color, width, pts, pr? }   pr = 점마다 필압(0~1). 있으면 굵기가 변하는 손글씨
//   도형 { id, kind: 'shape', shape: 'line'|'arrow'|'rect'|'ellipse', x1, y1, x2, y2, color, width }
//   그림 { id, kind: 'image', x, y, w, h, src, path }
//   그래프 양식 { id, kind: 'graph', x, y, w, h, quad: 1|4, color }
import { getStroke } from 'perfect-freehand'

export const INK_COLORS = ['#0f172a', '#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#ffffff']
// 학생 필기 색 (교사 판서보다 조금 더)
export const NOTE_COLORS = ['#0f172a', '#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#9333ea', '#ec4899', '#64748b', '#ffffff']
export const INK_WIDTHS = [4, 8, 16]
// 굵기 슬라이더: WIDTH_MIN~MAX 연속, INK_WIDTHS(가는·보통·굵은) 가까이(±SNAP) 오면 그 값에 붙는다
export const WIDTH_MIN = 2
export const WIDTH_MAX = 24
const SNAP = 1.5
export function snapWidth(v) {
  const n = Number(v)
  const w = Math.min(WIDTH_MAX, Math.max(WIDTH_MIN, Number.isFinite(n) ? n : INK_WIDTHS[1]))
  const near = INK_WIDTHS.find((s) => Math.abs(s - w) <= SNAP)
  return near ?? Math.round(w * 2) / 2
}
// 장 하나의 필기 문서가 Firestore 1MB 한도에 닿지 않게 하는 숫자 개수 상한
export const MAX_INK_NUMBERS = 60000

export const isBox = (it) => it?.kind === 'image' || it?.kind === 'graph'
export const isShape = (it) => it?.kind === 'shape'
export const hasPressure = (s) => Array.isArray(s?.pr) && s.pr.length > 0 && !s.kind && (s.tool || 'pen') === 'pen'

// 형광펜은 굵고 반투명하게
export const strokeStyle = (s) => ({
  stroke: s.color || INK_COLORS[0],
  strokeWidth: s.tool === 'marker' ? (s.width || 8) * 3 : s.width || 8,
  strokeOpacity: s.tool === 'marker' ? 0.35 : 1,
})

// Ramer–Douglas–Peucker: 곧은 구간의 점을 솎아 저장량을 줄인다 — 남길 점 번호
export function simplifyIdx(pts, tol = 1.2) {
  const n = pts.length / 2
  if (n <= 2) return Array.from({ length: n }, (_, i) => i)
  const keep = new Uint8Array(n)
  keep[0] = keep[n - 1] = 1
  const stack = [[0, n - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()
    const ax = pts[a * 2], ay = pts[a * 2 + 1], bx = pts[b * 2], by = pts[b * 2 + 1]
    const dx = bx - ax, dy = by - ay
    const len = Math.hypot(dx, dy) || 1
    let far = -1, farD = tol
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i * 2] - dx * pts[i * 2 + 1] + bx * ay - by * ax) / len
      if (d > farD) {
        farD = d
        far = i
      }
    }
    if (far >= 0) {
      keep[far] = 1
      stack.push([a, far], [far, b])
    }
  }
  const out = []
  for (let i = 0; i < n; i++) if (keep[i]) out.push(i)
  return out
}

export function simplify(pts, tol = 1.2) {
  const out = []
  for (const i of simplifyIdx(pts, tol)) out.push(pts[i * 2], pts[i * 2 + 1])
  return out
}

const r1 = (v) => Math.round(v * 10) / 10
const r2 = (v) => Math.round(v * 100) / 100

// 저장용: 솎고 소수점 한 자리로
export function finishPoints(pts) {
  return simplify(pts).map(r1)
}

// 저장용 획: 필압이 있으면 필압도 같은 점만 남긴다 (손글씨 모양이 살도록 덜 솎는다)
export function finishStroke(s) {
  if (!hasPressure(s)) {
    const { pr: _, ...rest } = s
    return { ...rest, pts: finishPoints(s.pts) }
  }
  const idx = simplifyIdx(s.pts, 0.5)
  return { ...s, pts: idx.flatMap((i) => [r1(s.pts[i * 2]), r1(s.pts[i * 2 + 1])]), pr: idx.map((i) => r2(s.pr[i] ?? 0.5)) }
}

// 획 → SVG path (중간점을 잇는 2차 곡선으로 부드럽게)
export function strokePath(pts) {
  if (!pts || pts.length < 2) return ''
  const r = r1
  if (pts.length === 2) return `M${r(pts[0])} ${r(pts[1])}L${r(pts[0] + 0.1)} ${r(pts[1])}`
  if (pts.length === 4) return `M${r(pts[0])} ${r(pts[1])}L${r(pts[2])} ${r(pts[3])}`
  let d = `M${r(pts[0])} ${r(pts[1])}`
  for (let i = 2; i < pts.length - 2; i += 2) {
    const mx = (pts[i] + pts[i + 2]) / 2
    const my = (pts[i + 1] + pts[i + 3]) / 2
    d += `Q${r(pts[i])} ${r(pts[i + 1])} ${r(mx)} ${r(my)}`
  }
  return d + `L${r(pts[pts.length - 2])} ${r(pts[pts.length - 1])}`
}

// 필압 손글씨: perfect-freehand로 획의 외곽선(채우는 도형)을 만든다
export function freehandPath(s, { last = true } = {}) {
  const pts = s.pts || []
  const input = []
  for (let i = 0; i + 1 < pts.length; i += 2) input.push([pts[i], pts[i + 1], s.pr?.[i / 2] ?? 0.5])
  const outline = getStroke(input, { size: (s.width || 8) * 1.7, thinning: 0.65, smoothing: 0.5, streamline: 0.35, simulatePressure: false, last })
  if (!outline.length) return ''
  let d = `M${r1(outline[0][0])} ${r1(outline[0][1])}`
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i]
    const [x1, y1] = outline[(i + 1) % outline.length]
    d += `Q${r1(x0)} ${r1(y0)} ${r1((x0 + x1) / 2)} ${r1((y0 + y1) / 2)}`
  }
  return d + 'Z'
}

// 도형 → 꺾은선 목록 (그리기·지우개 판정 공용)
export function shapeLines(it) {
  const { x1, y1, x2, y2 } = it
  if (it.shape === 'rect') return [[x1, y1, x2, y1, x2, y2, x1, y2, x1, y1]]
  if (it.shape === 'ellipse') {
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, rx = Math.abs(x2 - x1) / 2, ry = Math.abs(y2 - y1) / 2
    const out = []
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2
      out.push(cx + rx * Math.cos(a), cy + ry * Math.sin(a))
    }
    return [out]
  }
  if (it.shape === 'arrow') {
    const a = Math.atan2(y2 - y1, x2 - x1)
    const head = Math.max(18, (it.width || 6) * 3.5)
    const l = [x2 - head * Math.cos(a - 0.45), y2 - head * Math.sin(a - 0.45)]
    const r = [x2 - head * Math.cos(a + 0.45), y2 - head * Math.sin(a + 0.45)]
    return [[x1, y1, x2, y2], [l[0], l[1], x2, y2, r[0], r[1]]]
  }
  return [[x1, y1, x2, y2]]
}

export const linesPath = (lines) => lines.map((p) => `M${p.slice(0, 2).map(r1).join(' ')}` + Array.from({ length: p.length / 2 - 1 }, (_, i) => `L${r1(p[i * 2 + 2])} ${r1(p[i * 2 + 3])}`).join('')).join('')

// 직선은 수평·수직 가까이면 붙인다 (자 없이도 반듯하게)
export function snapShape(it) {
  if (it.shape !== 'line' && it.shape !== 'arrow') return it
  const dx = it.x2 - it.x1, dy = it.y2 - it.y1
  const deg = Math.abs((Math.atan2(dy, dx) * 180) / Math.PI) % 180
  if (deg < 5 || deg > 175) return { ...it, y2: it.y1 }
  if (Math.abs(deg - 90) < 5) return { ...it, x2: it.x1 }
  return it
}

// 그림·그래프 상자를 왼쪽 위 + 양수 크기로
export function normBox(it) {
  const x = Math.min(it.x, it.x + it.w), y = Math.min(it.y, it.y + it.h)
  return { ...it, x, y, w: Math.abs(it.w), h: Math.abs(it.h) }
}

// 점과 선분 사이 거리
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay
  const l2 = dx * dx + dy * dy
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

const hitLine = (p, x, y, reach) => {
  if (p.length === 2) return Math.hypot(p[0] - x, p[1] - y) <= reach
  for (let i = 0; i + 3 < p.length; i += 2) if (segDist(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]) <= reach) return true
  return false
}

// 지우개: (x, y)에서 반지름 r 안에 닿는 획인가
export function hitStroke(stroke, x, y, r = 16) {
  return hitLine(stroke.pts || [], x, y, r + strokeStyle(stroke).strokeWidth / 2)
}

// 상자 안인가 (그림·그래프 고르기)
export const inBox = (it, x, y, pad = 0) => x >= it.x - pad && x <= it.x + it.w + pad && y >= it.y - pad && y <= it.y + it.h + pad

// 지우개 판정: 획·도형만 (그림·그래프는 지우개로 지워지지 않고 '선택 → 삭제'로 뺀다)
export function hitItem(it, x, y, r = 16) {
  if (isBox(it)) return false
  if (isShape(it)) return shapeLines(it).some((p) => hitLine(p, x, y, r + (it.width || 6) / 2))
  return hitStroke(it, x, y, r)
}

export const itemNumbers = (it) => (it.pts?.length || 0) + (it.pr?.length || 0) + 8
export const inkSize = (strokes) => (strokes || []).reduce((n, s) => n + itemNumbers(s), 0)
