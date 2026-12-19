// 수업 활동 기반 태도 평가 및 학교생활기록부(교과 세특) 초안 생성 유틸
import { DEMO_STUDENTS } from '../services/localDemo.js'
import { getAchievementLevel } from '../services/assignments.js'
import { formatMiddleStudentNo } from './studentNo.js'

export const ATTITUDE_CRITERIA = [
  { key: 'participation', label: '참여도', desc: '실시간 활동·투표·퀴즈 응답 참여' },
  { key: 'presentation', label: '발표·소통', desc: '칠판 발표 및 모둠 의견 공유' },
  { key: 'diligence', label: '성실성·과제', desc: '슬라이드 메모 및 과제·수행평가 제출' },
  { key: 'inquiry', label: '이해도·탐구', desc: '퀴즈 정답률 및 서술형·과제 완성도' },
]

export const LEVEL_SCORE = { '상': 3, '중': 2, '하': 1 }
export const LEVEL_BADGE = {
  '상': 'bg-emerald-100 text-emerald-800 border-emerald-300',
  '중': 'bg-sky-100 text-sky-800 border-sky-300',
  '하': 'bg-amber-100 text-amber-800 border-amber-300',
}

export const DRAFT_STYLES = [
  { id: 'balanced', label: '균형형 (기본)' },
  { id: 'attitude', label: '태도·참여 강조' },
  { id: 'inquiry', label: '탐구·사고력 강조' },
  { id: 'collaboration', label: '협업·모둠 강조' },
]

// NEIS 바이트 계산 (한글·전각 3B, 영문·숫자·공백 1B, 줄바꿈 2B)
export function calcNeisBytes(text = '') {
  let bytes = 0
  for (const ch of String(text)) {
    if (ch === '\n') bytes += 2
    else if (ch.charCodeAt(0) > 127) bytes += 3
    else bytes += 1
  }
  return bytes
}

export function getAttitudeGrade(scores = {}) {
  const vals = ATTITUDE_CRITERIA.map((c) => LEVEL_SCORE[scores[c.key]] || 2)
  const total = vals.reduce((a, b) => a + b, 0) // 4 ~ 12
  if (total >= 11) return { total, label: '매우 우수', color: 'text-emerald-700 bg-emerald-50 ring-emerald-200' }
  if (total >= 9) return { total, label: '우수', color: 'text-sky-700 bg-sky-50 ring-sky-200' }
  if (total >= 7) return { total, label: '보통', color: 'text-slate-700 bg-slate-100 ring-slate-200' }
  return { total, label: '노력 필요', color: 'text-amber-700 bg-amber-50 ring-amber-200' }
}

// 학생 활동 지표로 4영역 태도 평가 기본값 자동 산출
export function evaluateAttitude(m = {}) {
  const rate = Number(m.participationRate ?? 0)
  const spots = Number(m.spotlights ?? 0)
  const memos = Number(m.memos ?? 0)
  const quizRate = Number(m.quizRate ?? 0)
  const submitted = Number(m.assignmentsSubmitted ?? 0)
  const totalAsg = Number(m.assignmentsTotal ?? 0)
  const asgRatio = totalAsg > 0 ? submitted / totalAsg : 0

  return {
    participation: rate >= 85 ? '상' : rate >= 60 ? '중' : '하',
    presentation: spots >= 2 ? '상' : spots >= 1 ? '중' : '하',
    diligence: asgRatio >= 1 || memos >= 3 ? '상' : asgRatio >= 0.5 || memos >= 1 ? '중' : '하',
    inquiry: quizRate >= 80 ? '상' : quizRate >= 50 ? '중' : '하',
  }
}

// NEIS 기재 유의어 간단 점검 (교사가 최종 확인하도록 안내)
export function checkRecordCautions(text = '') {
  const warns = []
  if (/대회|수상|입상|올림피아드|인증시험|토익|텝스/.test(text)) {
    warns.push('교외 대회·수상·공인어학성적 등 기재 금지 항목이 포함되었는지 확인하세요.')
  }
  if (/최고|1등|천재|완벽/.test(text)) {
    warns.push('과도한 서열·과장 표현은 구체적인 활동 사실 중심으로 다듬는 것이 좋아요.')
  }
  if (calcNeisBytes(text) > 1500) {
    warns.push('NEIS 교과 세특 기본 권장 한도(1,500바이트)를 초과했습니다.')
  }
  return warns
}

function trimSnippet(s = '', max = 46) {
  const clean = String(s).replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  return clean.length > max ? `${clean.slice(0, max)}…` : clean
}

// 학생별 실제 활동·과제·태도 지표로 세특 초안 자동 생성
export function generateSeteukDraft(student, attitude, style = 'balanced', subject = '과학·사회 융합') {
  const topic = student.topic || '기후 변화와 탄소 발자국 줄이기'
  const rate = student.participationRate ?? 0
  const spots = student.spotlights ?? 0
  const quizText = student.quizCount ? `${student.quizCount}문항 중 ${student.quizCorrect}문항을 해결` : '개념 확인 활동에 참여'
  const highlight = trimSnippet(student.highlight || student.latestSubmissionText || '')
  const grade = getAttitudeGrade(attitude)

  const openingByStyle = {
    balanced: `‘${topic}’ 수업에서 개념 학습과 실시간 참여 활동 전반에 ${rate >= 85 ? '적극적으로' : '성실하게'} 참여함.`,
    attitude: `‘${topic}’ 단원 수업 중 높은 집중력과 ${grade.label === '매우 우수' ? '모범적인 학습 태도를 보이며' : '꾸준한 참여 태도를 보이며'} 실시간 활동(작성률 ${rate}%)을 끝까지 수행함.`,
    inquiry: `‘${topic}’ 주제를 중심으로 원인과 해결 방안을 탐구하는 활동에 관심을 가지고 참여하며, 퀴즈에서 ${quizText}하며 핵심 개념을 이해함.`,
    collaboration: `‘${topic}’ 모둠 토의 활동에서 자신의 생각을 표현하고 친구들의 의견을 경청하며 협력적으로 결론을 도출하는 태도를 보임.`,
  }

  const parts = [openingByStyle[style] || openingByStyle.balanced]

  if (highlight) {
    parts.push(`특히 활동 및 과제에서 “${highlight}”와 같은 내용을 제시하며 학습 내용을 일상생활의 실천과 연결하려는 모습을 보임.`)
  } else {
    parts.push(`실생활의 에너지 사용 사례를 바탕으로 탄소 발자국을 줄일 수 있는 구체적인 실천 방안을 모색함.`)
  }

  if (attitude.presentation === '상' || spots >= 2) {
    parts.push(`자신의 생각과 모둠 토의 결과를 학급 전체에 자신감 있게 공유하여 수업의 활발한 상호작용에 기여함.`)
  } else if (attitude.presentation === '중' || spots >= 1) {
    parts.push(`수업 중 의견을 공유하며 동료 학생들과 소통하고 다양한 관점을 수용함.`)
  }

  if (style === 'inquiry' || attitude.inquiry === '상') {
    parts.push(`개념 확인 퀴즈에서 ${quizText}하는 등 ${subject} 핵심 원리에 대한 이해도가 우수하며, 배운 내용을 스스로 정리해 과제에 반영함.`)
  }

  if (student.assignmentsSubmitted > 0) {
    const levelNote = student.bestLevel ? `(성취도 ${student.bestLevel})` : ''
    parts.push(`수행평가 및 과제 제출에 성실히 임해 ${student.assignmentsSubmitted}건의 결과물을 기한 내 완성함${levelNote}.`)
  }

  const closingByGrade = {
    '매우 우수': '향후 심화 탐구 및 자기주도적 실천 활동에서도 꾸준한 성장이 기대됨.',
    '우수': '지속적인 관심과 성실한 탐구 태도가 돋보이며 다음 차시 활동에서도 활약이 기대됨.',
    '보통': '기본 개념 이해와 참여를 바탕으로 자신만의 아이디어를 한 걸음 더 확장해 나갈 가능성이 있음.',
    '노력 필요': '교사의 안내에 따라 핵심 활동을 단계별로 수행하며 참여 폭을 넓혀 가는 과정에 있음.',
  }
  parts.push(closingByGrade[grade.label])

  return parts.join(' ')
}

// 기본 데모 학생별 수업 참여 시뮬레이션 지표
const DEMO_METRICS = {
  '20301': {
    participationRate: 100,
    spotlights: 2,
    memos: 4,
    quizCorrect: 4,
    quizCount: 4,
    highlight: '개인 텀블러를 매일 챙겨 일회용 컵을 줄이고 빈 교실 불을 끄며 학급이 함께 실천할 수 있는 방안을 제안함',
  },
  '20302': {
    participationRate: 90,
    spotlights: 1,
    memos: 2,
    quizCorrect: 3,
    quizCount: 4,
    highlight: '컴퓨터 사용 후 멀티탭을 꺼 대기전력을 차단하면 발전소의 온실가스 배출을 줄일 수 있음을 설명함',
  },
  '20303': {
    participationRate: 85,
    spotlights: 1,
    memos: 3,
    quizCorrect: 3,
    quizCount: 4,
    highlight: '등교 시 자전거 이용과 잔반 줄이기를 통해 건강과 환경 보호를 동시에 실천할 수 있음을 제시함',
  },
  '20304': {
    participationRate: 78,
    spotlights: 2,
    memos: 2,
    quizCorrect: 4,
    quizCount: 4,
    highlight: '폭염 일수 증가 기사를 분석해 학교 내 에어컨 적정 온도 유지의 중요성을 도출함',
  },
  '20305': {
    participationRate: 65,
    spotlights: 0,
    memos: 1,
    quizCorrect: 2,
    quizCount: 4,
    highlight: '쉬는 시간에 빈 교실 조명을 끄는 작은 습관이 모이면 학교 전체 전기 사용량을 줄일 수 있다는 의견을 냄',
  },
  '20306': {
    participationRate: 55,
    spotlights: 0,
    memos: 0,
    quizCorrect: 2,
    quizCount: 4,
    highlight: '',
  },
}

// 과제·수행평가 데이터와 수업 활동 지표를 결합해 학생별 포트폴리오 배열 생성
export function buildStudentPortfolios(assignments = []) {
  return DEMO_STUDENTS.map((s) => {
    const m = DEMO_METRICS[s.studentNo] || {
      participationRate: 70,
      spotlights: 0,
      memos: 1,
      quizCorrect: 2,
      quizCount: 4,
      highlight: '',
    }
    const mySubs = assignments
      .map((a) => ({ assignment: a, sub: a.submissions?.[s.studentNo] || null }))
      .filter((x) => Boolean(x.sub))

    const gradedSubs = mySubs.filter((x) => x.sub.score !== null && x.sub.score !== undefined)
    let bestLevel = ''
    if (gradedSubs.length) {
      const top = gradedSubs.reduce((best, cur) => {
        const bp = (best.sub.score / (best.assignment.maxScore || 100)) * 100
        const cp = (cur.sub.score / (cur.assignment.maxScore || 100)) * 100
        return cp > bp ? cur : best
      })
      bestLevel = getAchievementLevel(top.sub.score, top.assignment.maxScore)
    }

    const latestSubmissionText = mySubs[0]?.sub?.content || ''
    const quizRate = m.quizCount ? Math.round((m.quizCorrect / m.quizCount) * 100) : 0

    return {
      ...s,
      displayNo: formatMiddleStudentNo(s.studentNo),
      topic: '기후 변화와 탄소 발자국 줄이기',
      classLabel: '2학년 3반 (융합)',
      subject: '과학 · 사회 융합',
      ...m,
      quizRate,
      assignmentsSubmitted: mySubs.length,
      assignmentsTotal: assignments.length,
      bestLevel,
      latestSubmissionText,
      submissions: mySubs,
    }
  })
}

export function exportAttitudeRecordsCsv(rows = []) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const head = [
    '학년·반·번호',
    '이름',
    '모둠',
    '참여율(%)',
    '발표(회)',
    '메모(건)',
    '퀴즈',
    '과제 제출',
    '참여도',
    '발표·소통',
    '성실성·과제',
    '이해도·탐구',
    '태도 총점',
    '태도 등급',
    '세특 초안',
    'NEIS 바이트',
  ]
  const lines = rows.map((r) => {
    const g = getAttitudeGrade(r.attitude)
    return [
      r.studentNo,
      r.name,
      r.group ? `${r.group}모둠` : '',
      r.participationRate,
      r.spotlights,
      r.memos,
      r.quizCount ? `${r.quizCorrect}/${r.quizCount}` : '',
      `${r.assignmentsSubmitted}/${r.assignmentsTotal}`,
      r.attitude.participation,
      r.attitude.presentation,
      r.attitude.diligence,
      r.attitude.inquiry,
      g.total,
      g.label,
      r.draft || '',
      calcNeisBytes(r.draft || ''),
    ].map(esc).join(',')
  })
  const blob = new Blob(['\ufeff' + [head.map(esc).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `태도평가_생기부초안_${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}
