import { describe, expect, it } from 'vitest'
import {
  calcNeisBytes,
  checkRecordCautions,
  evaluateAttitude,
  generateSeteukDraft,
  getAttitudeGrade,
} from '../src/lib/attitudeAndRecord.js'

describe('NEIS 바이트 및 태도 평가 유틸', () => {
  it('한글(3B), 영문/숫자/공백(1B), 줄바꿈(2B) 기준으로 바이트를 계산한다', () => {
    expect(calcNeisBytes('가나다')).toBe(9)
    expect(calcNeisBytes('AB 1')).toBe(4)
    expect(calcNeisBytes('가\nA')).toBe(6)
  })

  it('활동 지표 기반으로 4영역 태도 평가와 총점 등급을 산출한다', () => {
    const att = evaluateAttitude({
      participationRate: 95,
      spotlights: 2,
      memos: 3,
      quizRate: 100,
      assignmentsSubmitted: 2,
      assignmentsTotal: 2,
    })
    expect(att).toEqual({
      participation: '상',
      presentation: '상',
      diligence: '상',
      inquiry: '상',
    })
    expect(getAttitudeGrade(att)).toMatchObject({ total: 12, label: '매우 우수' })
  })

  it('생기부 초안을 생성하고 유의어/바이트 경고를 점검한다', () => {
    const student = {
      name: '김민서',
      topic: '기후 변화와 탄소 발자국 줄이기',
      participationRate: 100,
      spotlights: 2,
      quizCorrect: 4,
      quizCount: 4,
      assignmentsSubmitted: 1,
      bestLevel: 'A',
      highlight: '개인 텀블러 사용과 빈 교실 소등을 꾸준히 실천함',
    }
    const att = { participation: '상', presentation: '상', diligence: '상', inquiry: '상' }
    const draft = generateSeteukDraft(student, att, 'balanced', '과학·사회 융합')
    expect(draft).toContain('기후 변화와 탄소 발자국 줄이기')
    expect(draft).toContain('개인 텀블러 사용과 빈 교실 소등을 꾸준히 실천함')
    expect(checkRecordCautions('교외 대회 수상 경력이 있음')).toHaveLength(1)
  })
})
