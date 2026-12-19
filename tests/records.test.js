import { describe, expect, it } from 'vitest'
import ExcelJS from 'exceljs'
import { buildRecords } from '../src/lessons/records.js'
import { SEMANTIC_WEB_LESSON } from '../src/lessons/builtin/semanticWeb.js'
import { memoId } from '../src/lessons/lessonIndex.js'

const ts = (d) => ({ seconds: Date.parse(d) / 1000, toDate: () => new Date(d) })
const members = [
  { uid: 'u1', name: '김성균', studentNo: '2026310001', group: 1 },
  { uid: 'u2', name: '이문헌', studentNo: '2026310002', group: 2 },
]
const quiz = { id: 'qz', type: 'quiz', prompt: '?', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], answer: ['a'], timeLimit: 20, points: 1000 }
const quizLesson = { id: 'L2', title: '퀴즈 수업', slides: [{ id: 'qz', title: '퀴즈 1', activity: quiz, elements: [] }] }

const data = [
  {
    session: { code: 'AAAAA', lessonTitle: '시맨틱 웹 개론', createdAt: ts('2026-10-20'), spotlightLog: [{ uid: 'u1', taskId: 'sw_decide', at: 1 }] },
    lesson: SEMANTIC_WEB_LESSON,
    members,
    responses: {
      u1: { answers: { sw_decide: { choice: 'schema', reason: 'JSON-LD로 웹 검색엔진과 학술 데이터를 바로 연결할 수 있다.' }, [memoId('sw_types')]: { text: '기술적·구조적·관리적 메타데이터' } } },
      u2: { answers: {} },
    },
  },
  {
    session: { code: 'BBBBB', lessonTitle: '퀴즈 수업', createdAt: ts('2026-10-27'), quizRuns: { qz: { startedAt: 1000 } } },
    lesson: quizLesson,
    members,
    responses: { u1: { answers: { qz: { choice: 'a', at: 1000 } } }, u2: { answers: { qz: { choice: 'b', at: 2000 } } } },
  },
]

describe('참여·누가기록', () => {
  const r = buildRecords(data)
  it('학생별로 수업 두 번을 합친다', () => {
    expect(r.students).toHaveLength(2)
    const a = r.students[0]
    expect(a).toMatchObject({ studentNo: '2026310001', lessons: 2, memos: 1, spotlights: 1, quizPoints: 1000, quizCorrect: 1, quizCount: 1 })
    expect(a.highlights[0]).toContain('JSON-LD')
    expect(r.students[1]).toMatchObject({ quizPoints: 0, quizCount: 1, quizCorrect: 0 })
    expect(r.lessons.map((l) => l.title)).toEqual(['시맨틱 웹 개론', '퀴즈 수업'])
  })
  it('활동 상세에 발표·점수가 표시된다', () => {
    const decision = r.details.find((d) => d.type === '의사결정')
    expect(decision).toMatchObject({ name: '김성균', spotlighted: '발표' })
    expect(r.details.find((d) => d.type === '퀴즈' && d.name === '김성균').score).toBe(1000)
  })
  it('엑셀에 한글이 그대로 들어간다', async () => {
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet('학생별 요약')
    ws.addRow(['학번', '이름'])
    ws.addRow([r.students[0].studentNo, r.students[0].name])
    const back = new ExcelJS.Workbook()
    await back.xlsx.load(await wb.xlsx.writeBuffer())
    expect(back.getWorksheet('학생별 요약').getRow(2).getCell(2).value).toBe('김성균')
  })
})
