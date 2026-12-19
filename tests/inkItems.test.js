import { describe, expect, it } from 'vitest'
import { finishStroke, freehandPath, hasPressure, hitItem, inkSize, normBox, shapeLines, simplify, snapShape, strokePath } from '../src/lib/ink.js'

const line = (n, f = () => 0.5) => {
  const pts = [], pr = []
  for (let i = 0; i < n; i++) {
    pts.push(100 + i * 5, 200 + Math.sin(i / 3) * 20)
    pr.push(f(i))
  }
  return { id: 'a', tool: 'pen', color: '#000', width: 8, pts, pr }
}

describe('필기 획', () => {
  it('필압 획은 솎아도 점과 필압 개수가 맞는다', () => {
    const s = finishStroke(line(80, (i) => i / 80))
    expect(s.pr.length * 2).toBe(s.pts.length)
    expect(s.pts.length).toBeLessThan(160)
    expect(s.pr.every((p) => p >= 0 && p <= 1)).toBe(true)
  })
  it('필압 없는 획(예전 판서·볼펜)은 pr을 남기지 않는다', () => {
    const s = finishStroke({ ...line(30), pr: undefined, tool: 'ballpen' })
    expect(s.pr).toBeUndefined()
    expect(hasPressure(s)).toBe(false)
    const m = finishStroke({ ...line(30), tool: 'marker' })
    expect(m.pr).toBeUndefined()
  })
  it('필압 획은 채운 외곽선, 예전 획은 선 path', () => {
    const p = freehandPath(finishStroke(line(40)))
    expect(p.startsWith('M')).toBe(true)
    expect(p.endsWith('Z')).toBe(true)
    expect(strokePath(simplify(line(10).pts))).toMatch(/^M/)
  })
  it('필압이 세면 획이 더 굵다', () => {
    const area = (pr) => {
      const nums = freehandPath({ ...line(40, () => pr) }).match(/-?\d+(\.\d+)?/g).map(Number)
      const ys = nums.filter((_, i) => i % 2 === 1)
      return Math.max(...ys) - Math.min(...ys)
    }
    expect(area(1)).toBeGreaterThan(area(0.1))
  })
})

describe('도형·상자', () => {
  it('직선은 수평·수직 가까이면 붙는다', () => {
    expect(snapShape({ shape: 'line', x1: 0, y1: 0, x2: 300, y2: 10 }).y2).toBe(0)
    expect(snapShape({ shape: 'arrow', x1: 0, y1: 0, x2: 8, y2: 300 }).x2).toBe(0)
    expect(snapShape({ shape: 'line', x1: 0, y1: 0, x2: 300, y2: 150 }).y2).toBe(150)
    expect(snapShape({ shape: 'rect', x1: 0, y1: 0, x2: 300, y2: 10 }).y2).toBe(10)
  })
  it('지우개는 도형 테두리에만 닿고 그림·그래프는 지우지 않는다', () => {
    const rect = { kind: 'shape', shape: 'rect', x1: 100, y1: 100, x2: 300, y2: 300, width: 4 }
    expect(hitItem(rect, 100, 200)).toBe(true)
    expect(hitItem(rect, 200, 200)).toBe(false)
    const ell = { kind: 'shape', shape: 'ellipse', x1: 0, y1: 0, x2: 200, y2: 100, width: 4 }
    expect(hitItem(ell, 200, 50)).toBe(true)
    expect(shapeLines({ shape: 'arrow', x1: 0, y1: 0, x2: 100, y2: 0 })).toHaveLength(2)
    expect(hitItem({ kind: 'image', x: 0, y: 0, w: 100, h: 100 }, 50, 50)).toBe(false)
  })
  it('뒤집어 끈 상자도 왼쪽 위 + 양수 크기로', () => {
    expect(normBox({ x: 300, y: 300, w: -100, h: -50 })).toMatchObject({ x: 200, y: 250, w: 100, h: 50 })
  })
  it('저장량 계산에 필압도 들어간다', () => {
    expect(inkSize([{ pts: [1, 2, 3, 4], pr: [0.5, 0.5] }])).toBe(4 + 2 + 8)
  })
})
