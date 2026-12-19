import { describe, expect, it } from 'vitest'
import { buildMiddleStudentNo, formatMiddleStudentNo, parseMiddleStudentNo } from '../src/lib/studentNo.js'
import { BUILTIN_LESSONS, DEFAULT_LESSON_ID } from '../src/lessons/builtin/index.js'
import { getAchievementLevel } from '../src/services/assignments.js'

describe('중학교 학년·반·번호 유틸', () => {
  it('5자리 학번을 학년·반·번호로 정확히 파싱하고 표시한다', () => {
    expect(parseMiddleStudentNo('20312')).toEqual({ grade: 2, classNum: 3, number: 12, code: '20312' })
    expect(formatMiddleStudentNo('20312')).toBe('2학년 3반 12번')
    expect(buildMiddleStudentNo(2, 3, 5)).toBe('20305')
  })

  it('형식에 맞지 않는 입력은 안전하게 처리한다', () => {
    expect(parseMiddleStudentNo('40101')).toBeNull()
    expect(parseMiddleStudentNo('20001')).toBeNull()
    expect(formatMiddleStudentNo('자유입력')).toBe('자유입력')
  })
})

describe('중학교 기본 샘플 수업 및 과제 성취도', () => {
  it('기본 내장 수업이 중학교 기후 변화 수업으로 설정되어 있다', () => {
    const lesson = BUILTIN_LESSONS[DEFAULT_LESSON_ID]
    expect(lesson).toBeTruthy()
    expect(lesson.grade).toContain('중학교')
    expect(lesson.slides.length).toBeGreaterThanOrEqual(6)
    expect(lesson.slides.some((s) => s.activity?.type === 'quiz')).toBe(true)
    expect(lesson.slides.some((s) => s.activity?.type === 'poll')).toBe(true)
    expect(lesson.slides.some((s) => s.activity?.type === 'wordcloud')).toBe(true)
  })

  it('점수 비율에 따라 A~E 성취도를 계산한다', () => {
    expect(getAchievementLevel(19, 20)).toBe('A')
    expect(getAchievementLevel(16, 20)).toBe('B')
    expect(getAchievementLevel(14, 20)).toBe('C')
    expect(getAchievementLevel(12, 20)).toBe('D')
    expect(getAchievementLevel(8, 20)).toBe('E')
    expect(getAchievementLevel('', 20)).toBe('')
  })
})
