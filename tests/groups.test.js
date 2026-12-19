import { describe, expect, it } from 'vitest'
import { buildIndex, groupField, groupLabel, groupPartOf, groupsOf, groupsOfVersion, memberGroup, partSession, savedGroupOf, versionFor, versionLabel } from '../src/lessons/lessonIndex.js'
import { leaderboard } from '../src/lessons/quiz.js'
import { concatLessons, sessionLessonIds } from '../src/lessons/sessionLessons.js'
import { buildRecords } from '../src/lessons/records.js'

const slide = (id, extra = {}) => ({ id, title: id, elements: [], activity: { id, type: 'short', prompt: id }, ...extra })

describe('모둠 없는 수업', () => {
  it('모둠 0은 표시하지 않고 모둠 목록이 비어 있다', () => {
    expect(groupLabel(3)).toBe('3팀')
    expect(groupLabel(0)).toBe('')
    expect(groupsOf({ groupCount: 0 })).toEqual([])
    expect(groupsOf({ groupCount: 3 })).toEqual([1, 2, 3])
  })

  it('수업 중 모둠을 끄거나 줄이면 지금 모둠은 0, 다시 켜면 원래 모둠', () => {
    const m = { group: 5 }
    expect(memberGroup(m, { groupCount: 6 })).toBe(5)
    expect(memberGroup(m, { groupCount: 0 })).toBe(0)
    expect(memberGroup(m, { groupCount: 4 })).toBe(0)
    expect(memberGroup({ group: 0 }, { groupCount: 6 })).toBe(0)
    expect(memberGroup({}, { groupCount: 6 })).toBe(0)
  })

  it('퀴즈 모둠 평균에서 모둠 없는 학생은 뺀다', () => {
    const members = [{ uid: 'a', group: 0 }, { uid: 'b', group: 2 }]
    expect(leaderboard(buildIndex({ slides: [] }), {}, members, {}).groups.map((g) => g.group)).toEqual([2])
  })
})

describe('모둠별 슬라이드', () => {
  const lesson = { slides: [slide('a'), slide('b'), slide('b2', { groupOf: 'b' }), slide('b3', { groupOf: 'b' }), slide('c')] }
  const index = buildIndex(lesson)

  it('버전 장은 진행 순서에서 빠지고 기본 장에 묶인다', () => {
    expect(index.slides.map((s) => s.id)).toEqual(['a', 'b', 'c'])
    expect(index.versionsOf(index.slides[1]).map((s) => s.id)).toEqual(['b', 'b2', 'b3'])
    expect(index.versionsOf(index.slides[0]).map((s) => s.id)).toEqual(['a'])
  })

  it('모둠은 버전을 차례로 돌아가며 보고, 모둠 없는 수업은 A안', () => {
    const b = index.slides[1]
    expect([1, 2, 3, 4, 5].map((g) => index.slideForGroup(b, g).id)).toEqual(['b', 'b2', 'b3', 'b', 'b2'])
    expect(index.slideForGroup(b, 0).id).toBe('b')
    // 모둠을 끈 수업: 원래 2모둠이던 학생도 A안
    expect(index.slideForGroup(b, memberGroup({ group: 2 }, { groupCount: 0 })).id).toBe('b')
    expect(index.slideForGroup(index.slides[0], 2).id).toBe('a')
    expect(groupsOfVersion(1, 3, 6)).toEqual([2, 5])
    expect(versionLabel(2)).toBe('C안')
  })

  it('버전 활동도 색인에 들어가고, 모둠마다 볼 수 있는 활동이 다르다', () => {
    expect(index.activityIds).toEqual(['a', 'b', 'b2', 'b3', 'c'])
    expect(index.titleOf('b2')).toBe('b2 (B안)')
    expect(index.canSee('b2', 2)).toBe(true)
    expect(index.canSee('b2', 1)).toBe(false)
    expect(index.canSee('b', 0)).toBe(true)
    expect(index.canSee('a', 3)).toBe(true)
    // 메모는 기본 장에만
    expect(index.memoIds).toEqual(['memo_a', 'memo_b', 'memo_c'])
  })

  it('교사가 바꾼 배정이 먼저 (7모둠 · 버전 3개)', () => {
    const b = index.slides[1]
    const session = { groupCount: 7, versionOverrides: { b: { 7: 2 } } }
    expect(versionFor('b', 3, 7, {})).toBe(0)
    expect(index.slideForGroup(b, 7, session).id).toBe('b3')
    expect(index.slideForGroup(b, 4, session).id).toBe('b')
    expect(index.groupsSeeing(b, 0, session)).toEqual([1, 4])
    expect(index.groupsSeeing(b, 2, session)).toEqual([3, 6, 7])
    expect(index.canSee('b3', 7, session)).toBe(true)
    expect(index.canSee('b', 7, session)).toBe(false)
    // 범위를 벗어난 값(버전을 지운 뒤 등)은 무시하고 기본 배정
    expect(versionFor('b', 3, 7, { versionOverrides: { b: { 7: 5 } } })).toBe(0)
  })

  it('누가기록 작성률은 자기 모둠 버전만 센다', () => {
    const members = [{ uid: 'u1', studentNo: '10101', name: '가', group: 2 }]
    const responses = { u1: { answers: { a: { text: '답' }, b2: { text: '답' }, c: { text: '답' } } } }
    const { students } = buildRecords([{ session: { code: 'X' }, lesson, members, responses }])
    expect(students[0].possible).toBe(3)
    expect(students[0].rate).toBe(100)
  })
})

describe('자료 이어붙이기', () => {
  it('예전 세션은 lessonId 하나', () => {
    expect(sessionLessonIds({ lessonId: 'L1' })).toEqual(['L1'])
    expect(sessionLessonIds({ lessonId: 'L1', lessonIds: ['L1', 'L2'] })).toEqual(['L1', 'L2'])
    expect(sessionLessonIds({}).length).toBe(1)
  })

  it('자료들을 순서대로 잇고 어느 자료의 장인지 표시한다', () => {
    const out = concatLessons([{ id: 'L1', title: '질문', slides: [slide('a')] }, { id: 'L2', slides: [slide('x'), slide('y')] }])
    expect(out.title).toBe('질문')
    expect(out.slides.map((s) => [s.id, s.fromLessonNo])).toEqual([['a', 0], ['x', 1], ['y', 1]])
  })

  it('ID가 겹치는 자료(복사본)는 접두를 붙여 답이 섞이지 않게 한다', () => {
    const copy = { id: 'L2', slides: [slide('a', { showActivityId: 'a' }), slide('a2', { groupOf: 'a', elements: [{ id: 'e', type: 'result', content: { activityId: 'a' } }] })] }
    const out = concatLessons([{ id: 'L1', slides: [slide('a')] }, copy])
    expect(out.slides.map((s) => s.id)).toEqual(['a', '1~a', '1~a2'])
    expect(out.slides[1].activity.id).toBe('1~a')
    expect(out.slides[1].showActivityId).toBe('1~a')
    expect(out.slides[2].groupOf).toBe('1~a')
    expect(out.slides[2].elements[0].content.activityId).toBe('1~a')
    // 늘 같은 결과
    expect(concatLessons([{ id: 'L1', slides: [slide('a')] }, copy]).slides.map((s) => s.id)).toEqual(['a', '1~a', '1~a2'])
    const index = buildIndex(out)
    expect(index.slides.map((s) => s.id)).toEqual(['a', '1~a'])
  })
})

describe('이어붙인 자료마다 모둠 편성', () => {
  // 자료 0: 6모둠, 자료 1: 그대로 이어서, 자료 2: 4모둠 새로, 자료 3: 모둠 없이
  const session = { groupCount: 6, reps: { 1: 'a' }, roleOverrides: {}, parts: { 2: { groupCount: 4, reps: { 2: 'b' } }, 3: { groupCount: 0 } } }
  const m = { group: 5, groups: { 2: 3 } }

  it('편성이 없는 자료는 앞 자료의 편성을 이어 쓴다', () => {
    expect([0, 1, 2, 3, 4].map((p) => groupPartOf(session, p))).toEqual([0, 0, 2, 3, 3])
    expect(groupPartOf({ groupCount: 6 }, 5)).toBe(0)
  })

  it('차시마다 모둠 수·대표·학생 모둠이 따로', () => {
    expect(memberGroup(m, partSession(session, 0))).toBe(5)
    expect(memberGroup(m, partSession(session, 1))).toBe(5)
    const p2 = partSession(session, 2)
    expect(p2).toMatchObject({ groupCount: 4, groupPart: 2, reps: { 2: 'b' } })
    expect(memberGroup(m, p2)).toBe(3)
    expect(memberGroup({ group: 5 }, p2)).toBe(0) // 새 편성에서 아직 안 고름
    expect(memberGroup(m, partSession(session, 3))).toBe(0)
    expect(savedGroupOf(m, p2)).toBe(3)
    expect(groupField(p2, 'reps')).toBe('parts.2.reps')
    expect(groupField(partSession(session, 1), 'reps')).toBe('reps')
    // 지금 차시는 session.currentPart
    expect(partSession({ ...session, currentPart: 2 }).groupCount).toBe(4)
  })

  it('색인: 장마다 자료 번호 (즉석 슬라이드는 앞 장을 따름)', () => {
    const out = concatLessons([{ id: 'L1', slides: [slide('a'), slide('b')] }, { id: 'L2', slides: [slide('x')] }])
    const slides = [...out.slides.slice(0, 2), { id: 'live1', title: '즉석', elements: [], activity: { id: 'live1', type: 'short' } }, out.slides[2]]
    const index = buildIndex({ slides })
    expect([0, 1, 2, 3].map(index.partOf)).toEqual([0, 0, 0, 1])
    expect(index.partOfActivity('x')).toBe(1)
    expect(index.partOfActivity('memo_x')).toBe(1)
    expect(index.partOfActivity('a')).toBe(0)
  })

  it('누가기록 모둠 칸은 그 활동이 있던 차시의 모둠', () => {
    const lesson = concatLessons([{ id: 'L1', slides: [slide('a')] }, { id: 'L2', slides: [slide('x')] }])
    const s = { code: 'X', lessonIds: ['L1', 'L2'], groupCount: 6, parts: { 1: { groupCount: 4 } } }
    const members = [{ uid: 'u1', studentNo: '10101', name: '가', group: 5, groups: { 1: 2 } }]
    const responses = { u1: { answers: { a: { text: '답' }, x: { text: '답' } } } }
    const { details } = buildRecords([{ session: s, lesson, members, responses }])
    expect(details.map((d) => [d.activity, d.group])).toEqual([['a', 5], ['x', 2]])
  })
})
