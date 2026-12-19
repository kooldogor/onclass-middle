// 새 슬라이드 레이아웃 — 빈 슬라이드에 요소 묶음을 한 번에 넣는다
import { newElement, newSlide } from './model.js'
import { newActivity } from './activityCatalog.js'

const title = (text, y = 92) => newElement('text', { x: 80, y, w: 1440, h: 90, style: { fontSize: 56, fontWeight: 800, color: '#2a3f53' }, content: { text } })
const body = (x, y, w, h, text) => newElement('text', { x, y, w, h, style: { fontSize: 32, fontWeight: 400, color: '#334155', lineHeight: 1.5 }, content: { text } })
const footer = () => newElement('text', { x: 920, y: 846, w: 600, h: 32, style: { fontSize: 20, color: '#94a3b8', align: 'right' }, content: { text: '{slideNo} / {total}' } })

export const LAYOUTS = [
  { id: 'blank', label: '빈 슬라이드', icon: '⬜', make: () => newSlide({ title: '빈 슬라이드' }) },
  {
    id: 'cover',
    label: '표지 + 참여 QR',
    icon: '🎬',
    make: () =>
      newSlide({
        kind: 'cover',
        title: '수업 제목',
        elements: [
          newElement('text', { x: 96, y: 260, w: 880, h: 200, style: { fontSize: 72, fontWeight: 900, color: '#2a3f53', lineHeight: 1.2 }, content: { text: '수업 제목' } }),
          newElement('text', { x: 96, y: 480, w: 880, h: 50, style: { fontSize: 28, color: '#475569' }, content: { text: '과목 · 단원' } }),
          newElement('text', { x: 96, y: 545, w: 880, h: 44, style: { fontSize: 30, fontWeight: 600, color: '#334155' }, content: { text: '{classLabel}' } }),
          newElement('qr', { x: 1040, y: 140, w: 460, h: 620 }),
        ],
      }),
  },
  {
    id: 'title-body',
    label: '제목 + 본문',
    icon: '📝',
    make: () => newSlide({ title: '제목', elements: [title('제목을 입력하세요'), body(80, 220, 1440, 560, '• 내용을 입력하세요\n• 두 번째 줄'), footer()] }),
  },
  {
    id: 'two-col',
    label: '2단',
    icon: '◫',
    make: () =>
      newSlide({
        title: '2단',
        elements: [
          title('제목을 입력하세요'),
          newElement('shape', { x: 80, y: 220, w: 700, h: 560, style: { shape: 'rect', fill: '#ffffff', radius: 24 } }),
          body(120, 250, 620, 500, '왼쪽 내용'),
          newElement('shape', { x: 820, y: 220, w: 700, h: 560, style: { shape: 'rect', fill: '#ffffff', radius: 24 } }),
          body(860, 250, 620, 500, '오른쪽 내용'),
          footer(),
        ],
      }),
  },
  {
    id: 'big-image',
    label: '큰 그림',
    icon: '🖼️',
    make: () => newSlide({ title: '그림', elements: [title('제목을 입력하세요', 60), newElement('image', { x: 160, y: 180, w: 1280, h: 620 }), footer()] }),
  },
  {
    id: 'activity',
    label: '활동 (질문 + 실시간 결과)',
    icon: '✏️',
    make: () =>
      newSlide({
        kind: 'activity',
        title: '활동',
        elements: [
          title('활동 제목'),
          newElement('result', { x: 1330, y: 62, w: 190, h: 110, content: { kind: 'progress' } }),
          newElement('result', { x: 80, y: 196, w: 1440, h: 116, content: { kind: 'prompt' } }),
          newElement('result', { x: 80, y: 332, w: 1440, h: 490, content: { kind: 'auto' } }),
          footer(),
        ],
      }),
  },
  {
    // 모둠 응답 슬라이드: 수업 중 모둠마다 이 장을 틀로 모둠원이 글·포스트잇·사진·링크를 함께 올린다
    id: 'group-board',
    label: '👥 팀 보드 (팀이 함께 작성)',
    icon: '👥',
    make: () =>
      newSlide({
        title: '팀 보드',
        groupBoard: true,
        background: '#ffffff',
        elements: [
          title('우리 팀의 생각'),
          newElement('text', { x: 80, y: 190, w: 1440, h: 70, style: { fontSize: 30, color: '#64748b' }, content: { text: '팀원이 함께 글 상자·포스트잇·사진·링크로 채워 보세요' } }),
        ],
      }),
  },
  {
    id: 'three-cards',
    label: '카드 3개',
    icon: '▦',
    make: () =>
      newSlide({
        title: '카드 3개',
        elements: [
          title('제목을 입력하세요'),
          ...[0, 1, 2].flatMap((i) => [
            newElement('shape', { x: 80 + i * 490, y: 230, w: 460, h: 540, style: { shape: 'rect', fill: '#ffffff', radius: 28 } }),
            newElement('text', { x: 120 + i * 490, y: 270, w: 380, h: 120, style: { fontSize: 88, align: 'left', lineHeight: 1 }, content: { text: ['💡', '🔍', '🚀'][i] } }),
            newElement('text', { x: 120 + i * 490, y: 400, w: 380, h: 60, style: { fontSize: 36, fontWeight: 800, color: '#2a3f53' }, content: { text: `소제목 ${i + 1}` } }),
            body(120 + i * 490, 470, 380, 270, '설명을 입력하세요'),
          ]),
          footer(),
        ],
      }),
  },
  {
    id: 'image-text',
    label: '그림 + 설명',
    icon: '🖼️',
    make: () =>
      newSlide({
        title: '그림 + 설명',
        elements: [
          newElement('image', { x: 80, y: 80, w: 760, h: 740, style: { fit: 'cover', radius: 28 } }),
          newElement('text', { x: 900, y: 120, w: 620, h: 180, style: { fontSize: 56, fontWeight: 800, color: '#2a3f53', lineHeight: 1.2 }, content: { text: '제목을 입력하세요' } }),
          body(900, 330, 620, 460, '• 그림에서 무엇이 보이나요?\n• 왜 그럴까요?'),
        ],
      }),
  },
  {
    id: 'big-question',
    label: '질문 크게',
    icon: '❓',
    make: () =>
      newSlide({
        title: '질문',
        elements: [
          newElement('text', { x: 680, y: 120, w: 240, h: 220, style: { fontSize: 180, align: 'center', lineHeight: 1 }, content: { text: '🤔' } }),
          newElement('text', { x: 160, y: 380, w: 1280, h: 300, style: { fontSize: 64, fontWeight: 800, color: '#2a3f53', align: 'center', valign: 'middle', lineHeight: 1.3 }, content: { text: '생각해 볼 질문을 입력하세요' } }),
        ],
      }),
  },
  {
    id: 'section',
    label: '단원 구분 (큰 번호)',
    icon: '①',
    make: () =>
      newSlide({
        title: '단원 구분',
        background: '#2a3f53',
        elements: [
          newElement('text', { x: 120, y: 200, w: 500, h: 400, style: { fontSize: 320, fontWeight: 900, color: '#06b6d4', lineHeight: 1 }, content: { text: '01' } }),
          newElement('text', { x: 640, y: 330, w: 860, h: 120, style: { fontSize: 72, fontWeight: 900, color: '#ffffff' }, content: { text: '단원 제목' } }),
          newElement('text', { x: 640, y: 460, w: 860, h: 60, style: { fontSize: 32, color: '#cbd5e1' }, content: { text: '이번 시간에 배울 내용' } }),
        ],
      }),
  },
  {
    id: 'compare',
    label: '비교 (A vs B)',
    icon: '⚖️',
    make: () =>
      newSlide({
        title: '비교',
        elements: [
          title('무엇이 다를까?'),
          newElement('shape', { x: 80, y: 220, w: 680, h: 580, style: { shape: 'rect', fill: '#e0f2fe', radius: 28 } }),
          newElement('text', { x: 120, y: 250, w: 600, h: 70, style: { fontSize: 44, fontWeight: 800, color: '#0369a1', align: 'center' }, content: { text: 'A' } }),
          body(120, 340, 600, 430, '• 특징 1\n• 특징 2'),
          newElement('text', { x: 760, y: 450, w: 80, h: 80, style: { fontSize: 44, fontWeight: 900, color: '#94a3b8', align: 'center', valign: 'middle' }, content: { text: 'vs' } }),
          newElement('shape', { x: 840, y: 220, w: 680, h: 580, style: { shape: 'rect', fill: '#fee2e2', radius: 28 } }),
          newElement('text', { x: 880, y: 250, w: 600, h: 70, style: { fontSize: 44, fontWeight: 800, color: '#b91c1c', align: 'center' }, content: { text: 'B' } }),
          body(880, 340, 600, 430, '• 특징 1\n• 특징 2'),
        ],
      }),
  },
  {
    id: 'steps',
    label: '단계 흐름 (1→2→3)',
    icon: '➡️',
    make: () =>
      newSlide({
        title: '단계',
        elements: [
          title('과정을 순서대로'),
          ...[0, 1, 2].flatMap((i) => [
            newElement('shape', { x: 80 + i * 500, y: 300, w: 420, h: 420, style: { shape: 'ellipse', fill: '#e7edf3' } }),
            newElement('text', { x: 80 + i * 500, y: 360, w: 420, h: 110, style: { fontSize: 96, fontWeight: 900, color: '#3d5872', align: 'center', lineHeight: 1 }, content: { text: String(i + 1) } }),
            newElement('text', { x: 130 + i * 500, y: 490, w: 320, h: 150, style: { fontSize: 32, fontWeight: 700, color: '#334155', align: 'center' }, content: { text: `${i + 1}단계` } }),
            ...(i < 2 ? [newElement('shape', { x: 505 + i * 500, y: 505, w: 70, h: 10, style: { shape: 'arrow', stroke: '#94a3b8', strokeWidth: 6 } })] : []),
          ]),
          footer(),
        ],
      }),
  },
  {
    id: 'closing',
    label: '마무리 (오늘 배운 것)',
    icon: '🏁',
    make: () =>
      newSlide({
        title: '마무리',
        elements: [
          newElement('text', { x: 80, y: 80, w: 1440, h: 100, style: { fontSize: 60, fontWeight: 900, color: '#2a3f53' }, content: { text: '🏁 오늘 배운 것' } }),
          newElement('shape', { x: 80, y: 220, w: 1440, h: 420, style: { shape: 'rect', fill: '#ffffff', radius: 28 } }),
          body(130, 260, 1340, 360, '1. \n2. \n3. '),
          newElement('text', { x: 80, y: 690, w: 1440, h: 120, style: { fontSize: 40, fontWeight: 700, color: '#ffffff', bg: '#06b6d4', radius: 24, align: 'center', valign: 'middle' }, content: { text: '다음 시간 예고: ' } }),
        ],
      }),
  },
  {
    id: 'quiz',
    label: '⚡ 퀴즈 (카훗식)',
    icon: '⚡',
    make: () => {
      const s = newSlide({ kind: 'activity', title: '퀴즈' })
      s.activity = newActivity('quiz', s.id)
      s.elements = [
        newElement('text', { x: 80, y: 40, w: 1200, h: 60, style: { fontSize: 36, fontWeight: 800, color: '#6d28d9' }, content: { text: '⚡ 퀴즈' } }),
        newElement('result', { x: 80, y: 120, w: 1440, h: 720, content: { kind: 'auto' } }),
      ]
      return s
    },
  },
  {
    id: 'poll',
    label: '📊 투표·단어 구름·의견 보드',
    icon: '📊',
    make: () => {
      const s = newSlide({ kind: 'activity', title: '투표' })
      s.activity = newActivity('poll', s.id)
      s.elements = [
        title('질문을 입력하세요', 60),
        newElement('result', { x: 80, y: 190, w: 1440, h: 640, content: { kind: 'auto' } }),
      ]
      return s
    },
  },
]

// 첫 수업 자료: 표지 + 제목·본문
export function starterSlides() {
  return [LAYOUTS.find((l) => l.id === 'cover').make(), LAYOUTS.find((l) => l.id === 'title-body').make()]
}

// ── 형식 바꾸기: 지금 슬라이드의 글·그림을 새 레이아웃 틀로 옮겨 담는다 ──
// - id·노트·차시·배경·모둠별 버전 표시 등 슬라이드 속성은 그대로
// - 글은 위→아래(같은 줄이면 왼→오) 순서로 새 틀의 글 상자에 차례로 (꼬리말 {slideNo} 제외)
// - 그림(넣은 것)은 새 틀의 그림 칸에 차례로
// - 자리가 모자라 남은 글·그림과 영상·위젯 등은 버리지 않고 그대로 둔다
// - 옛 틀의 꾸밈(도형·꼬리말)과 새 틀에 같은 종류가 있는 결과 위젯·QR은 새 틀 것을 쓴다
// - 활동은 그대로 두고, 활동이 없을 때만 새 틀의 활동(퀴즈·투표)을 받는다
const isFooter = (e) => e.type === 'text' && /^\s*\{slideNo\}\s*\/\s*\{total\}\s*$/.test(e.content?.text || '')
const byPos = (a, b) => a.y - b.y || a.x - b.x
const hasText = (e) => e.type === 'text' && !isFooter(e) && Boolean((e.content?.text || '').trim() || e.content?.html)
const sameWidget = (a, b) => a.type === b.type && (a.type !== 'result' || a.content?.kind === b.content?.kind)

// decorate: 새 틀에 테마를 입히는 함수 (옮겨 온 요소에는 입히지 않음)
export function changeLayout(slide, layout, decorate = (s) => s) {
  const made = decorate(layout.make())
  const old = slide.elements || []
  const texts = old.filter(hasText).sort(byPos)
  const images = old.filter((e) => e.type === 'image' && e.content?.src).sort(byPos)

  const slotTexts = made.elements.filter((e) => e.type === 'text' && !isFooter(e)).sort(byPos)
  const slotImages = made.elements.filter((e) => e.type === 'image').sort(byPos)
  const fill = new Map()
  slotTexts.forEach((slot, i) => texts[i] && fill.set(slot.id, { text: texts[i].content.text || '', html: texts[i].content.html }))
  slotImages.forEach((slot, i) => images[i] && fill.set(slot.id, images[i].content))
  const used = new Set([...texts.slice(0, slotTexts.length), ...images.slice(0, slotImages.length)].map((e) => e.id))

  const elements = made.elements.map((e) => {
    const c = fill.get(e.id)
    if (!c) return e
    if (e.type === 'image') return { ...e, content: { ...e.content, ...c, crop: c.crop ?? null } }
    const content = { ...e.content, text: c.text }
    if (c.html) content.html = c.html
    else delete content.html
    return { ...e, content }
  })
  const maxZ = Math.max(0, ...elements.map((e) => e.z ?? 0))
  const kept = old.filter((e) => {
    if (used.has(e.id)) return false
    if (e.type === 'shape' || isFooter(e)) return false
    if (e.type === 'text') return hasText(e)
    if (e.type === 'image') return Boolean(e.content?.src)
    if (e.type === 'result' || e.type === 'qr') return !made.elements.some((m) => sameWidget(m, e))
    return true
  })
  const activity = slide.activity || (made.activity ? { ...made.activity, id: slide.id } : null)
  const next = {
    ...slide,
    elements: [...elements, ...kept.map((e, i) => ({ ...e, z: maxZ + 1 + i }))],
    activity,
    groupBoard: made.groupBoard || undefined,
    kind: made.kind || (activity ? 'activity' : undefined),
  }
  for (const k of ['groupBoard', 'kind']) if (next[k] === undefined) delete next[k]
  return next
}
