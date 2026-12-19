import { describe, expect, it } from 'vitest'
import { currentScores, diligenceScores, snakeAssign } from '../src/lessons/grouping.js'
import { partSession } from '../src/lessons/lessonIndex.js'

const slide = (id) => ({ id, title: id, elements: [], activity: { id, type: 'short', prompt: id } })

describe('모둠 자동 편성', () => {
  const members = Array.from({ length: 12 }, (_, i) => ({ uid: `u${i}`, studentNo: String(10101 + i), name: `학생${i}` }))
  // 학생 i의 이전 점수 = 12 - i (u0이 가장 성실)
  const past = Object.fromEntries(members.map((m, i) => [`no:${m.studentNo}`, 12 - i]))

  it('뱀 순서로 나눠 모둠별 점수 합이 고르고 인원 차는 1 이하', () => {
    const a = snakeAssign(members, 4, past)
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((i) => a[`u${i}`])).toEqual([1, 2, 3, 4, 4, 3, 2, 1])
    const sums = [1, 2, 3, 4].map((g) => members.filter((m) => a[m.uid] === g).reduce((s, m) => s + past[`no:${m.studentNo}`], 0))
    expect(Math.max(...sums) - Math.min(...sums)).toBeLessThanOrEqual(4)
    const sizes = [1, 2, 3, 4].map((g) => members.filter((m) => a[m.uid] === g).length)
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
    const odd = snakeAssign(members.slice(0, 7), 3, past)
    const oddSizes = [1, 2, 3].map((g) => Object.values(odd).filter((x) => x === g).length)
    expect(Math.max(...oddSizes) - Math.min(...oddSizes)).toBeLessThanOrEqual(1)
  })

  it('기록 없는 학생은 뒤로, 이번 수업 점수·학번 순으로 늘 같은 결과', () => {
    const extra = [...members.slice(0, 3), { uid: 'new1', studentNo: '10199', name: '전학' }]
    const a = snakeAssign(extra, 2, past, { 'no:10199': 0 })
    expect(a).toEqual({ u0: 1, u1: 2, u2: 2, new1: 1 })
    expect(snakeAssign(extra, 2, past)).toEqual(a)
    expect(snakeAssign(members, 0, past)).toEqual({})
  })

  it('성실도 = 이전 수업 응답+메모 (이번 수업 제외, 학번으로 합산)', () => {
    const lesson = { slides: [slide('a'), slide('b')] }
    const data = [
      { session: { id: 'S1' }, lesson, members: [{ uid: 'x', studentNo: '10101', name: '가' }], responses: { x: { answers: { a: { text: '1' }, memo_a: { text: '메모' } } } } },
      { session: { id: 'S2' }, lesson, members: [{ uid: 'y', studentNo: '10101', name: '가' }], responses: { y: { answers: { b: { text: '2' } } } } },
      { session: { id: 'NOW' }, lesson, members: [{ uid: 'z', studentNo: '10101', name: '가' }], responses: { z: { answers: { a: { text: '3' }, b: { text: '3' } } } } },
    ]
    expect(diligenceScores(data, 'NOW')).toEqual({ 'no:10101': 3 })
    expect(currentScores([{ uid: 'z', studentNo: '10101' }], data[2].responses)).toEqual({ 'no:10101': 2 })
  })

  it('모둠 확정은 편성(이어붙인 자료)마다 따로', () => {
    const s = { groupCount: 6, groupLocked: true, parts: { 1: { groupCount: 4 } } }
    expect(partSession(s, 0).groupLocked).toBe(true)
    expect(partSession(s, 1).groupLocked).toBe(false)
  })
})
