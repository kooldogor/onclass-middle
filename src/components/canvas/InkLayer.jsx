import { memo } from 'react'
import { STAGE_H, STAGE_W } from '../../lessons/model.js'
import { freehandPath, hasPressure, linesPath, shapeLines, strokePath, strokeStyle } from '../../lib/ink.js'

// 판서·필기 보여 주기 (1600×900 좌표). 슬라이드 위 필기층, ink 요소, 학생 필기가 함께 쓴다
// 항목 종류는 lib/ink.js 맨 위 설명 참고
export const InkStrokes = memo(function InkStrokes({ strokes, className = 'pointer-events-none absolute inset-0', preserve = 'none' }) {
  if (!strokes?.length) return null
  return (
    <svg className={className} width="100%" height="100%" viewBox={`0 0 ${STAGE_W} ${STAGE_H}`} preserveAspectRatio={preserve}>
      {strokes.map((s) => (
        <InkItem key={s.id} item={s} />
      ))}
    </svg>
  )
})

export const InkItem = memo(function InkItem({ item, live = false }) {
  if (item.kind === 'image') return <image href={item.src} x={item.x} y={item.y} width={item.w} height={item.h} preserveAspectRatio="xMidYMid meet" />
  if (item.kind === 'graph') return <GraphFrame item={item} />
  if (item.kind === 'shape')
    return <path d={linesPath(shapeLines(item))} fill="none" stroke={item.color} strokeWidth={item.width || 6} strokeLinecap="round" strokeLinejoin="round" />
  if (hasPressure(item)) return <path d={freehandPath(item, { last: !live })} fill={item.color} stroke="none" />
  return <path d={strokePath(item.pts)} fill="none" strokeLinecap="round" strokeLinejoin="round" {...strokeStyle(item)} />
})

// 그래프 양식: 모눈 + x·y축(화살표·눈금). quad 1 = 원점 왼쪽 아래, 4 = 가운데
function GraphFrame({ item }) {
  const { x, y, w, h } = item
  const quad = item.quad === 4 ? 4 : 1
  const step = Math.max(20, Math.round(Math.min(w, h) / 10))
  const pad = 30
  const ox = quad === 4 ? x + w / 2 : x + pad
  const oy = quad === 4 ? y + h / 2 : y + h - pad
  const color = item.color || '#0f172a'
  const grid = []
  for (let gx = ox - step; gx >= x; gx -= step) grid.push(`M${gx} ${y}V${y + h}`)
  for (let gx = ox + step; gx <= x + w; gx += step) grid.push(`M${gx} ${y}V${y + h}`)
  for (let gy = oy - step; gy >= y; gy -= step) grid.push(`M${x} ${gy}H${x + w}`)
  for (let gy = oy + step; gy <= y + h; gy += step) grid.push(`M${x} ${gy}H${x + w}`)
  const a = 12
  const x0 = quad === 4 ? x : ox - 10
  const y1 = quad === 4 ? y + h : oy + 10
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#ffffff" fillOpacity="0.85" stroke="#cbd5e1" strokeWidth="1.5" />
      <path d={grid.join('')} stroke="#bfdbfe" strokeWidth="1.2" />
      <path d={`M${x0} ${oy}H${x + w - 4}M${ox} ${y1}V${y + 4}`} stroke={color} strokeWidth="3" />
      <path d={`M${x + w - 4} ${oy}l${-a} ${-a / 2}v${a}zM${ox} ${y + 4}l${-a / 2} ${a}h${a}z`} fill={color} />
      <text x={x + w - 14} y={oy + 28} fontSize="22" fill={color} fontStyle="italic" textAnchor="end">x</text>
      <text x={ox - 14} y={y + 22} fontSize="22" fill={color} fontStyle="italic" textAnchor="end">y</text>
      <text x={ox - 8} y={oy + 24} fontSize="20" fill={color} textAnchor="end">O</text>
    </g>
  )
}

// 필기 바탕: 모눈·줄·점 (cover면 슬라이드를 흰 종이로 가린다)
export const NOTE_BACKGROUNDS = [
  { id: '', label: '없음' },
  { id: 'grid', label: '모눈' },
  { id: 'lines', label: '줄' },
  { id: 'dots', label: '점' },
]

export function NoteBackground({ bg }) {
  if (!bg?.pattern && !bg?.cover) return null
  const p = bg.pattern
  return (
    <svg className="pointer-events-none absolute inset-0" width="100%" height="100%" viewBox={`0 0 ${STAGE_W} ${STAGE_H}`} preserveAspectRatio="none">
      <defs>
        <pattern id="nb-grid" width="50" height="50" patternUnits="userSpaceOnUse">
          <path d="M50 0H0V50" fill="none" stroke="#93c5fd" strokeOpacity="0.7" strokeWidth="1.2" />
        </pattern>
        <pattern id="nb-lines" width="60" height="60" patternUnits="userSpaceOnUse">
          <path d="M0 59.5H60" stroke="#93c5fd" strokeOpacity="0.8" strokeWidth="1.5" />
        </pattern>
        <pattern id="nb-dots" width="40" height="40" patternUnits="userSpaceOnUse">
          <circle cx="20" cy="20" r="2.2" fill="#94a3b8" />
        </pattern>
      </defs>
      {bg.cover && <rect width={STAGE_W} height={STAGE_H} fill="#ffffff" />}
      {p && <rect width={STAGE_W} height={STAGE_H} fill={`url(#nb-${p})`} />}
    </svg>
  )
}
