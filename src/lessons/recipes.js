// 활동 레시피 — 수업 흐름의 틀. 빈칸(질문·선택지·문제)만 채우면 슬라이드 묶음이 만들어진다
// 만들어진 슬라이드는 보통 슬라이드와 같아서 편집기에서 자유롭게 고칠 수 있다
import { newElement, newSlide, shortId } from './model.js'
import { newActivity } from './activityCatalog.js'

// fields.type: text | textarea | lines(한 줄에 하나) | quizzes([{ q, options: [], answer: 보기 번호 }])

// ── 조립 도우미 ──
const titleEl = (text, y = 72) => newElement('text', { x: 80, y, w: 1440, h: 90, style: { fontSize: 52, fontWeight: 800, color: '#065f46' }, content: { text } })
const footerEl = () => newElement('text', { x: 920, y: 846, w: 600, h: 32, style: { fontSize: 20, color: '#94a3b8', align: 'right' }, content: { text: '참여 코드 {code}     {slideNo} / {total}' } })
const lines = (v) => String(v || '').split('\n').map((x) => x.trim()).filter(Boolean)
const or = (v, d) => (String(v ?? '').trim() ? String(v).trim() : d)

export function contentSlide(title, body, notes = '') {
  return newSlide({
    kind: 'content',
    title,
    notes,
    elements: [
      titleEl(title),
      newElement('text', { x: 80, y: 200, w: 1440, h: 600, style: { fontSize: 34, fontWeight: 400, color: '#334155', lineHeight: 1.55 }, content: { text: body } }),
      footerEl(),
    ],
  })
}

// 활동 슬라이드: 제목 + 진행 현황 + 질문 + 실시간 결과 (layouts.js의 '활동' 레이아웃과 같은 구성)
export function activitySlide(type, config, title, notes = '') {
  const s = newSlide({ kind: 'activity', title, notes })
  s.activity = { ...newActivity(type, s.id), ...config }
  s.elements = [
    titleEl(title),
    newElement('result', { x: 1330, y: 54, w: 190, h: 110, content: { kind: 'progress' } }),
    newElement('result', { x: 80, y: 184, w: 1440, h: 116, content: { kind: 'prompt' } }),
    newElement('result', { x: 80, y: 320, w: 1440, h: 510, content: { kind: 'auto' } }),
    footerEl(),
  ]
  return s
}

// 모둠 공유 슬라이드: 앞 활동의 모둠 대표 답을 칠판에 모아 보고, 모둠 의견을 정리한다
export function shareSlide(source, prompt, notes = '') {
  const s = newSlide({ kind: 'share', title: '👥 팀 토론', notes, showActivityId: source.activity.id })
  s.activity = { ...newActivity('short', s.id), prompt, placeholder: '우리 팀의 의견: … / 이유: …' }
  s.elements = [
    titleEl('👥 팀 토론 — 대표 의견 모아 보기'),
    newElement('result', { x: 1330, y: 54, w: 190, h: 110, content: { kind: 'progress' } }),
    newElement('result', { x: 80, y: 184, w: 1440, h: 640, content: { kind: 'shareBoard', activityId: source.activity.id } }),
  ]
  return s
}

// 카훗식 퀴즈 한 문항당 한 장 (layouts.js의 '퀴즈' 레이아웃과 같은 구성)
export function quizSlides(list, notes = '') {
  return (list || [])
    .filter((q) => q?.q?.trim() && (q.options || []).filter((o) => o?.trim()).length >= 2)
    .map((q, i) => {
      const s = newSlide({ kind: 'activity', title: `퀴즈 ${i + 1}`, notes })
      // 빈 보기는 빼되, 정답 번호는 원래 칸 기준
      const kept = q.options.map((label, k) => ({ label, k })).filter((x) => x.label?.trim())
      const options = kept.map((x) => ({ id: shortId('q'), label: x.label.trim() }))
      const answer = options[Math.max(0, kept.findIndex((x) => x.k === (q.answer ?? 0)))].id
      s.activity = { ...newActivity('quiz', s.id), prompt: q.q.trim(), options, answer: [answer], timeLimit: Number(q.timeLimit) || 20 }
      s.elements = [
        newElement('text', { x: 80, y: 40, w: 1200, h: 60, style: { fontSize: 36, fontWeight: 800, color: '#6d28d9' }, content: { text: `⚡ 퀴즈 ${i + 1}` } }),
        newElement('result', { x: 80, y: 120, w: 1440, h: 720, content: { kind: 'auto' } }),
      ]
      return s
    })
}

const options = (list, d) => (lines(list).length >= 2 ? lines(list) : d).map((label) => ({ id: shortId('o'), label, desc: '' }))
const EXAMPLE_QUIZ = [
  { q: '오늘 배운 내용과 맞는 것은?', options: ['정답 보기', '틀린 보기 1', '틀린 보기 2', '틀린 보기 3'], answer: 0 },
]

export const RECIPES = [
  {
    id: 'open-explain-check',
    label: '생각 열기 → 설명 → 확인',
    icon: '🧠',
    desc: '도입에서 학생 생각을 모으고, 개념을 설명한 뒤, 카훗식 퀴즈로 바로 확인합니다.',
    flow: ['☁️ 단어 구름', '📄 설명', '⚡ 퀴즈', '🏆 순위'],
    minutes: 15,
    fields: [
      { key: 'open', label: '여는 질문', type: 'text', default: '이 단어를 들으면 무엇이 떠오르나요?' },
      { key: 'title', label: '설명 슬라이드 제목', type: 'text', default: '오늘의 개념' },
      { key: 'body', label: '설명 내용', type: 'textarea', default: '• 핵심 내용 1\n• 핵심 내용 2\n• 핵심 내용 3' },
      { key: 'quizzes', label: '확인 퀴즈 (1~3문항)', type: 'quizzes', default: EXAMPLE_QUIZ },
    ],
    build: (v) => [
      activitySlide('wordcloud', { prompt: or(v.open, '떠오르는 단어를 적어 보세요'), maxWords: 3 }, '생각 열기', '학생들이 단어를 내는 동안 칠판의 단어 구름이 커집니다. 큰 단어 2~3개를 짚으며 오늘 개념으로 연결하세요. 부적절한 단어는 발표자 화면에서 눌러 숨길 수 있어요. (3분)'),
      contentSlide(or(v.title, '오늘의 개념'), or(v.body, ''), '단어 구름에서 나온 말을 예시로 들며 설명하세요. (5분)'),
      ...quizSlides(v.quizzes, '발표자 화면에서 [▶ 문제 시작] → [정답 공개] → [🏆 순위 보기] 순서로 진행합니다. 많이 틀린 보기는 왜 헷갈렸는지 짧게 물어보세요. (문항당 1~2분)'),
    ],
  },
  {
    id: 'think-group-decide',
    label: '개인 생각 → 팀 토론 → 전체 결정',
    icon: '🗣️',
    desc: '각자 근거를 들어 결정하고, 팀에서 의견을 모은 뒤, 전체 수강생이 최종 투표합니다.',
    flow: ['🗳 개인 결정·근거', '👥 팀 공유', '📊 전체 투표'],
    minutes: 20,
    fields: [
      { key: 'question', label: '논제 (무엇을 결정하나요?)', type: 'text', default: '우리 학교에 가장 먼저 필요한 것은 무엇일까?' },
      { key: 'options', label: '선택지 (한 줄에 하나, 2~6개)', type: 'lines', default: '선택지 A\n선택지 B\n선택지 C' },
    ],
    build: (v) => {
      const q = or(v.question, '무엇을 선택하겠습니까?')
      const think = activitySlide(
        'decision',
        { prompt: '자신의 생각을 정하고 근거를 쓰세요.', question: q, options: options(v.options, ['선택지 A', '선택지 B']), reasonLabel: '근거', counterLabel: '예상되는 반대 의견과 나의 답' },
        '나의 결정',
        '혼자 먼저 결정하게 하세요. 스크린에는 선택별 인원이 실시간으로 나옵니다. 각 팀에서 ☆로 대표를 정해 두면 다음 장에서 바로 모아 볼 수 있어요. (5분)',
      )
      const group = shareSlide(think, `팀원의 결정과 근거를 비교하고, 팀 의견을 하나로 정리하세요. — ${q}`, '스크린에 팀 대표들의 결정과 근거가 모입니다. 근거가 서로 다른 두 팀을 골라 📺로 띄우고 비교하게 하세요. (7분)')
      const vote = activitySlide('poll', { prompt: `토론을 마친 지금, 최종 선택은? — ${q}`, options: options(v.options, ['선택지 A', '선택지 B']).map((o, i) => ({ id: `p${i + 1}`, label: o.label })) }, '전체 최종 투표', '처음 결정(1장)과 최종 투표를 비교해 생각이 바뀐 학생에게 이유를 물어보세요. 결과를 가렸다가 공개할 수도 있어요. (3분)')
      return [think, group, vote]
    },
  },
  {
    id: 'debate',
    label: '찬반 토론 (생각 변화 보기)',
    icon: '⚖️',
    desc: '토론 전후에 같은 척도로 물어 생각이 어떻게 바뀌었는지 봅니다.',
    flow: ['📏 사전 척도', '🗒️ 의견 보드', '📏 사후 척도'],
    minutes: 15,
    fields: [{ key: 'claim', label: '논제 (찬성·반대할 문장)', type: 'text', default: '학교에서 휴대전화 사용을 허용해야 한다.' }],
    build: (v) => {
      const claim = or(v.claim, '논제를 입력하세요')
      const scale = { min: 1, max: 5, minLabel: '매우 반대', maxLabel: '매우 찬성' }
      return [
        activitySlide('scale', { prompt: `토론 전: "${claim}"에 얼마나 동의하나요?`, ...scale }, '토론 전 내 생각', '근거 없이 지금 생각만 고르게 하세요. 결과는 가려 두었다가 토론 뒤에 비교해도 좋아요. (2분)'),
        activitySlide('board', { prompt: `"${claim}" — 찬성 또는 반대 근거를 한 줄로 남기세요. (앞에 [찬성]/[반대]를 붙이세요)` }, '근거 모으기', '의견 보드에서 찬성·반대 근거를 하나씩 크게 띄워 반박하게 하세요. (8분)'),
        activitySlide('scale', { prompt: `토론 후: "${claim}"에 얼마나 동의하나요?`, ...scale }, '토론 후 내 생각', '앞 장과 평균·분포를 비교하세요. 생각이 바뀐 학생에게 어떤 근거 때문인지 물어보세요. (3분)'),
      ]
    },
  },
  {
    id: 'observe-interpret',
    label: '자료 보고 해석하기',
    icon: '🔍',
    desc: '그림·도표·글을 보고 관찰한 것, 해석한 것, 궁금한 것을 나눠 씁니다.',
    flow: ['🖼️ 자료', '🧾 관찰·해석·질문', '🗒️ 궁금한 점 보드'],
    minutes: 15,
    fields: [
      { key: 'title', label: '자료 제목', type: 'text', default: '이 자료에서 무엇이 보이나요?' },
      { key: 'caption', label: '자료 설명 (출처 등)', type: 'text', default: '출처: ' },
    ],
    build: (v) => {
      const t = or(v.title, '자료 보기')
      const material = newSlide({
        kind: 'content',
        title: t,
        notes: '그림 칸을 눌러 편집기 오른쪽 [그림 바꾸기]로 자료를 넣으세요. 학생 태블릿에서는 [🔍 크게 보기]로 확대해 볼 수 있어요. (2분)',
        elements: [titleEl(t, 40), newElement('image', { x: 200, y: 150, w: 1200, h: 620, style: { fit: 'contain', radius: 16 } }), newElement('text', { x: 200, y: 786, w: 1200, h: 40, style: { fontSize: 22, color: '#64748b', align: 'center' }, content: { text: or(v.caption, '') } })],
      })
      const fields = [
        { key: 'see', label: '👀 관찰: 무엇이 보이나요? (사실만)', placeholder: '예) ○○가 △△보다 크다' },
        { key: 'think', label: '💭 해석: 왜 그럴까요?', placeholder: '예) ~때문인 것 같다' },
        { key: 'wonder', label: '❓ 질문: 더 알고 싶은 것은?', placeholder: '' },
      ]
      return [
        material,
        activitySlide('form', { prompt: `"${t}" 자료를 보고 세 칸을 채우세요.`, fields }, '관찰 · 해석 · 질문', '관찰(사실)과 해석(생각)을 구분하는 것이 핵심입니다. 두 칸이 섞인 답을 하나 띄워 함께 고쳐 보세요. (7분)'),
        activitySlide('board', { prompt: '가장 궁금한 질문 하나를 보드에 올리세요.' }, '궁금한 점 모으기', '비슷한 질문을 묶어 다음 수업 탐구 질문으로 쓰세요. (4분)'),
      ]
    },
  },
  {
    id: 'order-check',
    label: '개념 순서 맞추기 → 확인',
    icon: '🔢',
    desc: '과정·단계·연대를 순서대로 놓고, 선택형 문제로 이해를 확인합니다.',
    flow: ['🔢 순서 맞추기', '☑️ 확인 문제'],
    minutes: 10,
    fields: [
      { key: 'prompt', label: '순서 맞추기 질문', type: 'text', default: '다음 과정을 순서대로 나열해 보세요.' },
      { key: 'cards', label: '카드 (정답 순서대로 한 줄에 하나, 3~8개)', type: 'lines', default: '첫째 단계\n둘째 단계\n셋째 단계\n넷째 단계' },
      { key: 'check', label: '확인 문제', type: 'text', default: '위 과정에서 가장 먼저 해야 하는 것은?' },
    ],
    build: (v) => {
      const cl = lines(v.cards).length >= 2 ? lines(v.cards) : ['첫째', '둘째', '셋째']
      const cards = cl.map((label) => ({ id: shortId('c'), label, desc: '' }))
      // 섞인 처음 순서: 정답과 같아지지 않게 뒤집고 앞 두 장을 바꾼다
      const shuffled = [...cards.map((c) => c.id)].reverse()
      if (shuffled.length > 2) [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]]
      const opts = cl.slice(0, 4).map((label, i) => ({ id: 'abcd'[i], label }))
      return [
        activitySlide('order', { prompt: or(v.prompt, '순서대로 나열해 보세요'), cards, shuffled }, '순서 맞추기', '발표자 화면 집계에서 자리별로 가장 많이 놓인 카드를 보면 어디서 헷갈리는지 알 수 있어요. 정답은 학생 활동 칸에 초록색으로 보입니다. (5분)'),
        activitySlide('choice', { prompt: or(v.check, '확인 문제'), multiple: false, options: opts, answer: [opts[0].id] }, '확인 문제', '정답은 첫 번째 카드로 넣어 두었습니다. 편집기 활동 탭에서 문제와 정답을 바꿀 수 있어요. (3분)'),
      ]
    },
  },
  {
    id: 'wrap-up',
    label: '마무리 성찰',
    icon: '🏁',
    desc: '3-2-1 정리, 이해도 자기 평가, 나가기 퀴즈로 수업을 마칩니다.',
    flow: ['🧾 3-2-1 정리', '📏 이해도', '⚡ 나가기 퀴즈'],
    minutes: 8,
    fields: [{ key: 'quizzes', label: '나가기 퀴즈 (비우면 넣지 않음)', type: 'quizzes', default: [] }],
    build: (v) => [
      activitySlide(
        'form',
        {
          prompt: '오늘 수업을 3-2-1로 정리해 보세요.',
          fields: [
            { key: 'learned', label: '새로 알게 된 것 3가지', placeholder: '1. \n2. \n3. ' },
            { key: 'interesting', label: '흥미로웠던 것 2가지', placeholder: '' },
            { key: 'question', label: '아직 궁금한 것 1가지', placeholder: '' },
          ],
        },
        '3-2-1 정리',
        '이 답은 참여 기록 엑셀의 대표 답으로 모입니다. (4분)',
      ),
      activitySlide('scale', { prompt: '오늘 내용을 얼마나 이해했나요?', min: 1, max: 5, minLabel: '잘 모르겠다', maxLabel: '친구에게 설명할 수 있다' }, '이해도 확인', '낮은 점수가 많으면 다음 시간 도입에서 다시 짚으세요. (1분)'),
      ...quizSlides(v.quizzes, '나가기 전에 한 문제로 확인합니다. (1분)'),
    ],
  },
]

export const recipeById = (id) => RECIPES.find((r) => r.id === id)
export const defaultValues = (recipe) => Object.fromEntries(recipe.fields.map((f) => [f.key, structuredClone(f.default ?? '')]))
