import { describe, expect, it } from 'vitest'
import { answerContrib, answerParts, boardContrib, boardElements, boardSlide, describeContrib, fitNoteFont, groupAnswerValue, groupDocId, isGroupScope, likeCount } from '../src/lessons/groupWork.js'
import { buildRecords } from '../src/lessons/records.js'

const el = (id, uid, name, kind, at, extra = {}) => ({ id, type: kind === 'photo' ? 'image' : 'text', x: 0, y: 0, w: 10, h: 10, kind, by: { uid, name }, at, content: { text: id }, ...extra })

describe('모둠 응답', () => {
  it('문서 ID는 활동(장) · 편성 · 모둠', () => {
    expect(groupDocId('a1', 0, 3)).toBe('a1|0|3')
    expect(groupDocId('1~s2', 2, 0)).toBe('1~s2|2|0')
    expect(groupDocId('a1', undefined, 1)).toBe('a1|0|1')
  })

  it('모둠 응답은 서술형·여러 칸에서만', () => {
    expect(isGroupScope({ type: 'short', scope: 'group' })).toBe(true)
    expect(isGroupScope({ type: 'form', scope: 'group' })).toBe(true)
    expect(isGroupScope({ type: 'poll', scope: 'group' })).toBe(false)
    expect(isGroupScope({ type: 'short' })).toBe(false)
  })

  const board = { elements: { b: el('b', 'u2', '나', 'photo', 2), a: el('a', 'u1', '가', 'text', 1), c: el('c', 'u1', '가', 'link', 3) } }

  it('모둠 슬라이드: 넣은 순서대로 교사 장 위에 쌓고, 누가 무엇을 넣었는지 센다', () => {
    expect(boardElements(board).map((e) => e.id)).toEqual(['a', 'b', 'c'])
    const s = boardSlide({ id: 's', groupBoard: true, elements: [{ id: 't', z: 5 }] }, board)
    expect(s.groupBoard).toBe(false)
    expect(s.elements.map((e) => [e.id, e.z])).toEqual([['t', 5], ['a', 6], ['b', 7], ['c', 8]])
    const c = boardContrib(board)
    expect(c.map((x) => [x.name, x.total])).toEqual([['가', 2], ['나', 1]])
    expect(describeContrib(c[0])).toBe('글 1 · 링크 1')
    expect(boardElements(undefined)).toEqual([])
  })

  it('공동 서술형 작성 기록은 최근 순', () => {
    expect(answerContrib({ contrib: { u1: { name: '가', saves: 2, at: 1 }, u2: { name: '나', saves: 1, at: 5 } } }).map((c) => c.name)).toEqual(['나', '가'])
  })

  it('누가기록: 공동 답은 쓴 학생만, 모둠 슬라이드는 넣은 학생만 작성으로', () => {
    const lesson = {
      slides: [
        { id: 'q', title: '모둠 토의', elements: [], activity: { id: 'q', type: 'short', scope: 'group', prompt: '?' } },
        { id: 'g', title: '우리 모둠 정리', groupBoard: true, elements: [], activity: null },
      ],
    }
    const session = { code: 'X', groupCount: 4 }
    const members = [
      { uid: 'u1', studentNo: '10101', name: '가', group: 1 },
      { uid: 'u3', studentNo: '10103', name: '다', group: 1 },
    ]
    const groupWork = {
      answers: { 'q|0|1': { value: { text: '모둠의 결론' }, contrib: { u1: { name: '가', saves: 3 } } } },
      boards: { 'g|0|1': board },
    }
    const { students, details } = buildRecords([{ session, lesson, members, responses: {}, groupWork }])
    const by = Object.fromEntries(students.map((s) => [s.name, s]))
    expect([by['가'].answered, by['가'].possible]).toEqual([2, 2])
    expect([by['다'].answered, by['다'].possible]).toEqual([0, 2])
    expect(details.filter((d) => d.name === '가').map((d) => d.answer)).toEqual(['[팀] 모둠의 결론', '[팀 보드] 글 1 · 링크 1 — a / c'])
  })
})

describe('모둠 공동 서술형: 동시에 쓰기', () => {
  it('모둠원 칸을 처음 쓴 순서대로 이름과 함께 합친다', () => {
    const doc = {
      parts: {
        u2: { name: '나', value: { text: '둘째 생각' }, at: 30, first: 20 },
        u1: { name: '가', value: { text: '첫째 생각', html: '<p>첫째 <b>생각</b></p>', photos: [{ src: 'a' }] }, at: 40, first: 10 },
        u3: { name: '다', value: { text: '  ' }, at: 50, first: 30 },
      },
    }
    expect(answerParts(doc).map((p) => p.uid)).toEqual(['u1', 'u2', 'u3'])
    const v = groupAnswerValue(doc)
    expect(v.text).toBe('[가] 첫째 생각\n\n[나] 둘째 생각')
    expect(v.html).toBe('<p><b>가</b></p><p>첫째 <b>생각</b></p><p><b>나</b></p><p>둘째 생각</p>')
    expect(v.photos).toEqual([{ src: 'a' }])
  })

  it('예전 차례 방식 답은 맨 앞, 칸이 없으면 그대로', () => {
    expect(groupAnswerValue(null)).toBe(null)
    expect(groupAnswerValue({ value: { text: '예전' } })).toEqual({ text: '예전' })
    const v = groupAnswerValue({ value: { text: '예전' }, parts: { u1: { name: '가', value: { text: '새로' }, first: 1 } } })
    expect(v.text).toBe('예전\n\n[가] 새로')
  })

  it('여러 칸 서술은 칸마다 합친다', () => {
    const v = groupAnswerValue({
      parts: {
        u1: { name: '가', value: { fields: { a: '1', b: '' } }, first: 1 },
        u2: { name: '나', value: { fields: { a: '2', b: '3' } }, first: 2 },
      },
    })
    expect(v.fields).toEqual({ a: '[가] 1\n\n[나] 2', b: '[나] 3' })
  })
})

describe('모둠 슬라이드 포스트잇', () => {
  it('글이 길수록 글자가 작아지고 최솟값은 지킨다', () => {
    const short = fitNoteFont('좋아요', 300, 220)
    const long = fitNoteFont('미세먼지가 높은 날에는 체육 수업을 실내에서 하고 창문을 닫는 것이 좋겠습니다', 300, 220)
    expect(short).toBe(40)
    expect(long).toBeLessThan(short)
    expect(fitNoteFont('가'.repeat(500), 300, 220)).toBe(16)
    expect(fitNoteFont('', 300, 220)).toBe(40)
  })

  it('공감 수를 세고, 칠판 그림에 👍 딱지를 붙인다', () => {
    const note = { id: 'n', type: 'text', kind: 'note', x: 100, y: 100, w: 300, h: 220, by: { uid: 'u1', name: '가' }, at: 1, content: { text: '생각' }, likes: { u2: true, u3: true } }
    const plain = { id: 'm', type: 'text', kind: 'note', x: 0, y: 0, w: 300, h: 220, by: { uid: 'u2', name: '나' }, at: 2, content: { text: '다른 생각' } }
    expect(likeCount(note)).toBe(2)
    const s = boardSlide({ id: 's', elements: [] }, { elements: { n: note, m: plain } })
    expect(s.elements.map((e) => e.id)).toEqual(['n', 'n~like', 'm'])
    expect(s.elements[1].content.text).toBe('👍 2')
    const c = boardContrib({ elements: { n: note, m: plain } })
    expect(c.find((x) => x.uid === 'u1').likes).toBe(2)
    expect(describeContrib(c.find((x) => x.uid === 'u1'))).toBe('글 1 · 👍 2')
  })
})
