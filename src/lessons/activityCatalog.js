// 편집기에서 고를 수 있는 활동 유형 — 새 활동의 기본 설정
// (입력·보기 화면은 components/tasks/TaskInput·AnswerView, 판정·요약은 lesson/tasks.js의 isAnswered·summarize)
import { shortId } from './model.js'

export const ACTIVITY_TYPES = [
  // ── 실시간 응답 (칠판에 실시간으로 모임) ──
  {
    type: 'poll',
    label: '투표',
    icon: '📊',
    make: () => ({
      prompt: '어떻게 생각하나요?',
      multiple: false,
      options: [
        { id: 'p1', label: '선택지 1' },
        { id: 'p2', label: '선택지 2' },
        { id: 'p3', label: '선택지 3' },
      ],
    }),
  },
  { type: 'wordcloud', label: '단어 구름', icon: '☁️', make: () => ({ prompt: '떠오르는 키워드를 적어 보세요', maxWords: 3 }) },
  { type: 'board', label: '의견 보드 (포스트잇)', icon: '🗒️', make: () => ({ prompt: '한 줄 의견을 남겨 주세요', placeholder: '', allowMedia: true }) },
  { type: 'scale', label: '척도 (1~5점)', icon: '📏', make: () => ({ prompt: '얼마나 동의하나요?', min: 1, max: 5, minLabel: '전혀 아니다', maxLabel: '매우 그렇다' }) },
  // ── 퀴즈 ──
  {
    type: 'quiz',
    label: '퀴즈 (시간·점수·순위)',
    icon: '⚡',
    make: () => ({
      prompt: '문제를 입력하세요',
      options: [
        { id: 'q1', label: '보기 1' },
        { id: 'q2', label: '보기 2' },
        { id: 'q3', label: '보기 3' },
        { id: 'q4', label: '보기 4' },
      ],
      answer: ['q1'],
      timeLimit: 20,
      points: 1000,
    }),
  },
  // ── 서술·활동 ──
  {
    type: 'short',
    label: '서술형',
    icon: '✍️',
    make: () => ({ prompt: '질문을 입력하세요', placeholder: '', allowMedia: true }),
  },
  {
    type: 'choice',
    label: '선택형 (정답 확인)',
    icon: '☑️',
    make: () => ({
      prompt: '알맞은 것을 고르세요',
      multiple: false,
      options: [
        { id: 'a', label: '보기 1' },
        { id: 'b', label: '보기 2' },
        { id: 'c', label: '보기 3' },
      ],
      answer: ['a'],
    }),
  },
  {
    type: 'order',
    label: '순서 맞추기',
    icon: '🔢',
    make: () => {
      const cards = ['첫째', '둘째', '셋째', '넷째'].map((label) => ({ id: shortId('c'), label, desc: '' }))
      return { prompt: '순서대로 나열해 보세요', cards, shuffled: [...cards.map((c) => c.id)].reverse() }
    },
  },
  {
    type: 'decision',
    label: '의사결정 (전체 집계)',
    icon: '🗳',
    make: () => ({
      prompt: '근거를 들어 결정하세요',
      question: '무엇을 선택하겠습니까?',
      options: [
        { id: 'o1', label: '선택지 1', desc: '' },
        { id: 'o2', label: '선택지 2', desc: '' },
        { id: 'o3', label: '선택지 3', desc: '' },
      ],
      reasonLabel: '근거',
      reasonPlaceholder: '',
      counterLabel: '예상되는 반론 또는 보완 방안',
      counterPlaceholder: '',
    }),
  },
  {
    type: 'form',
    label: '여러 칸 서술',
    icon: '🧾',
    make: () => ({
      prompt: '아래 칸을 채워 보세요',
      allowMedia: true,
      fields: [
        { key: 'f1', label: '첫째 칸', placeholder: '' },
        { key: 'f2', label: '둘째 칸', placeholder: '' },
      ],
    }),
  },
]

export const ACTIVITY_LABEL = Object.fromEntries(ACTIVITY_TYPES.map((t) => [t.type, `${t.icon} ${t.label}`]))

export function newActivity(type, id) {
  const def = ACTIVITY_TYPES.find((t) => t.type === type)
  return { id, type, ...def.make() }
}
