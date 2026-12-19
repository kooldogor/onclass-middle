// 과제·수행평가 관리 서비스 (현재 로컬 저장소 기반, 추후 Firestore로 교체 가능)
import { DEMO_CLASSES, DEMO_STUDENTS } from './localDemo.js'

const STORAGE_KEY = 'onclass_middle_assignments_v1'

export const ASSIGNMENT_TYPES = [
  { id: 'performance', label: '수행평가', badge: 'bg-violet-100 text-violet-800' },
  { id: 'homework', label: '과제', badge: 'bg-sky-100 text-sky-800' },
  { id: 'formative', label: '형성평가', badge: 'bg-emerald-100 text-emerald-800' },
]

export const QUICK_FEEDBACK = [
  '핵심 개념을 정확하게 이해하고 잘 정리했어요!',
  '구체적인 예시가 들어가 있어 설득력이 좋아요.',
  '실천 아이디어가 창의적이고 현실적이에요.',
  '근거를 한 문장 더 보완해 보면 더 완성도가 높아질 거예요.',
  '수고했어요! 다음 차시 활동에도 기대할게요.',
]

export function getAchievementLevel(score, maxScore = 100) {
  if (score === '' || score === null || score === undefined || !maxScore) return ''
  const pct = (Number(score) / Number(maxScore)) * 100
  if (pct >= 90) return 'A'
  if (pct >= 80) return 'B'
  if (pct >= 70) return 'C'
  if (pct >= 60) return 'D'
  return 'E'
}

function seedData() {
  const today = new Date()
  const addDays = (d) => new Date(today.getTime() + d * 86400000).toISOString().slice(0, 10)
  return [
    {
      id: 'asg-1',
      title: '일주일 탄소 발자국 줄이기 실천 일지',
      subject: '과학 · 사회 융합',
      classId: 'demo-c-2-3',
      classLabel: '2학년 3반 (융합)',
      type: 'performance',
      dueDate: addDays(5),
      maxScore: 20,
      status: 'open',
      description: '일주일 동안 학교와 집에서 실천한 탄소 줄이기 행동 3가지를 적고, 느낀 점과 앞으로의 계획을 5문장 이상으로 작성해 제출하세요.',
      rubric: '실천 구체성(8점) · 과학적 근거/효과 설명(6점) · 성찰 및 계획(6점)',
      createdAt: addDays(-2),
      submissions: {
        '20301': {
          studentNo: '20301',
          name: '김민서',
          group: 1,
          content: '1. 개인 텀블러를 매일 챙겨 일회용 컵을 5개 아꼈다.\n2. 쉬는 시간에 빈 교실 불을 껐다.\n3. 급식을 남기지 않고 먹었다.\n처음에는 귀찮았지만 반 친구들도 같이 참여해서 뿌듯했다. 다음 주에는 가까운 거리는 걸어 다녀 보려 한다.',
          link: '',
          submittedAt: `${addDays(-1)} 16:42`,
          score: 19,
          feedback: '구체적인 실천 사례와 반 친구들과 함께한 성찰이 아주 좋아요!',
          gradedAt: `${addDays(0)} 09:10`,
        },
        '20302': {
          studentNo: '20302',
          name: '박도윤',
          group: 1,
          content: '텀블러를 사용했고, 컴퓨터 사용 후 멀티탭을 껐다. 대기전력을 줄이면 발전소에서 나오는 온실가스를 줄일 수 있다는 것을 알게 되었다.',
          link: '',
          submittedAt: `${addDays(0)} 08:25`,
          score: null,
          feedback: '',
          gradedAt: '',
        },
        '20303': {
          studentNo: '20303',
          name: '이서연',
          group: 2,
          content: '등교할 때 버스 대신 자전거를 타고 갔다. 일주일 동안 잔반도 거의 남기지 않았다. 조금 힘들었지만 건강에도 도움이 되는 것 같다.',
          link: '',
          submittedAt: `${addDays(0)} 09:05`,
          score: null,
          feedback: '',
          gradedAt: '',
        },
      },
    },
    {
      id: 'asg-2',
      title: '기후 변화 뉴스 기사 한 줄 요약 과제',
      subject: '과학',
      classId: 'demo-c-2-1',
      classLabel: '2학년 1반 (과학)',
      type: 'homework',
      dueDate: addDays(2),
      maxScore: 10,
      status: 'open',
      description: '최근 1년 이내의 기후 변화 관련 뉴스 기사를 1개 찾아 링크를 붙이고, 핵심 내용과 내 생각을 3줄로 정리하세요.',
      rubric: '기사 적합성(3점) · 핵심 요약 정확도(4점) · 자신의 생각(3점)',
      createdAt: addDays(-4),
      submissions: {
        '20304': {
          studentNo: '20304',
          name: '정지후',
          group: 2,
          content: '여름철 폭염 일수가 예년보다 크게 늘었다는 기사를 읽었다. 온실가스 배출을 줄이기 위해 학교에서 에어컨 적정 온도를 지키는 것이 중요하다고 생각했다.',
          link: 'https://www.kma.go.kr',
          submittedAt: `${addDays(-1)} 20:15`,
          score: 9,
          feedback: '기사의 핵심을 잘 뽑았고 학교 생활과 연결한 생각이 좋아요.',
          gradedAt: `${addDays(0)} 08:40`,
        },
      },
    },
  ]
}

function loadAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const seeded = seedData()
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded))
      return seeded
    }
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return seedData()
  }
}

function saveAll(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch {
    // 저장 공간 제한 시 무시
  }
}

export function listAssignments() {
  return loadAll().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
}

export function getAssignment(id) {
  return loadAll().find((a) => a.id === id) || null
}

export function createAssignment(data) {
  const list = loadAll()
  const item = {
    id: `asg-${Date.now()}`,
    title: data.title.trim(),
    subject: (data.subject || '').trim() || '공통',
    classId: data.classId || DEMO_CLASSES[0].id,
    classLabel: data.classLabel || DEMO_CLASSES[0].label,
    type: data.type || 'performance',
    dueDate: data.dueDate || '',
    maxScore: Number(data.maxScore) || 100,
    status: 'open',
    description: (data.description || '').trim(),
    rubric: (data.rubric || '').trim(),
    createdAt: new Date().toISOString().slice(0, 10),
    submissions: {},
  }
  saveAll([item, ...list])
  return item
}

export function updateAssignmentStatus(id, status) {
  const list = loadAll().map((a) => (a.id === id ? { ...a, status } : a))
  saveAll(list)
  return list.find((a) => a.id === id) || null
}

export function deleteAssignment(id) {
  saveAll(loadAll().filter((a) => a.id !== id))
}

export function submitAssignment(id, { studentNo, name, group = 0, content, link = '' }) {
  const list = loadAll()
  const now = new Date()
  const stamp = `${now.toISOString().slice(0, 10)} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const key = String(studentNo || '').trim()
  if (!key) throw new Error('학번(학년·반·번호)이 필요합니다.')
  const updated = list.map((a) => {
    if (a.id !== id) return a
    const prev = a.submissions?.[key] || {}
    return {
      ...a,
      submissions: {
        ...(a.submissions || {}),
        [key]: {
          ...prev,
          studentNo: key,
          name: String(name || prev.name || '').trim() || key,
          group: Number(group) || prev.group || 0,
          content: String(content || '').trim(),
          link: String(link || '').trim(),
          submittedAt: stamp,
        },
      },
    }
  })
  saveAll(updated)
  return updated.find((a) => a.id === id) || null
}

export function gradeSubmission(assignmentId, studentNo, { score, feedback }) {
  const list = loadAll()
  const now = new Date()
  const stamp = `${now.toISOString().slice(0, 10)} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const key = String(studentNo || '').trim()
  const updated = list.map((a) => {
    if (a.id !== assignmentId) return a
    const prev = a.submissions?.[key] || { studentNo: key, name: key, content: '' }
    const numScore = score === '' || score === null || score === undefined ? null : Math.max(0, Math.min(Number(a.maxScore) || 100, Number(score)))
    return {
      ...a,
      submissions: {
        ...(a.submissions || {}),
        [key]: {
          ...prev,
          score: Number.isNaN(numScore) ? null : numScore,
          feedback: String(feedback || '').trim(),
          gradedAt: numScore !== null || String(feedback || '').trim() ? stamp : '',
        },
      },
    }
  })
  saveAll(updated)
  return updated.find((a) => a.id === assignmentId) || null
}

export function getRosterWithSubmissions(assignment) {
  const subs = assignment?.submissions || {}
  const map = new Map()
  for (const s of DEMO_STUDENTS) {
    map.set(s.studentNo, { ...s, submission: subs[s.studentNo] || null })
  }
  for (const [key, sub] of Object.entries(subs)) {
    if (!map.has(key)) {
      map.set(key, { uid: `student-${key}`, studentNo: key, name: sub.name || key, group: sub.group || 0, submission: sub })
    }
  }
  return Array.from(map.values()).sort((a, b) => String(a.studentNo).localeCompare(String(b.studentNo)))
}

export function exportAssignmentCsv(assignment) {
  const rows = getRosterWithSubmissions(assignment)
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const head = ['학년·반·번호', '이름', '모둠', '제출 상태', '제출 일시', '점수', '성취도', '제출 내용', '링크', '선생님 피드백']
  const lines = rows.map((r) => {
    const sub = r.submission
    const status = !sub ? '미제출' : sub.score !== null && sub.score !== undefined ? '채점 완료' : '제출됨'
    const level = sub ? getAchievementLevel(sub.score, assignment.maxScore) : ''
    return [r.studentNo, r.name, r.group ? `${r.group}모둠` : '', status, sub?.submittedAt || '', sub?.score ?? '', level, sub?.content || '', sub?.link || '', sub?.feedback || ''].map(esc).join(',')
  })
  const blob = new Blob(['\ufeff' + [head.map(esc).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${assignment.classLabel}_${assignment.title}_채점결과.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}
