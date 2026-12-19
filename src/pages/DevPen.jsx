// 개발용: 로그인 없이 칠판(판서·조작) 확인 (npm run dev의 /dev/pen, ?student=1이면 옆에 학생 화면). 저장하지 않고, 응답은 가짜로 채운다
import { useMemo, useState } from 'react'
import { BUILTIN_LESSONS, DEFAULT_LESSON_ID } from '../lessons/builtin/index.js'
import { buildIndex, currentIndexOf } from '../lessons/lessonIndex.js'
import TabletView, { DeviceButtons } from '../components/slides/TabletView.jsx'
import { mergeLiveSlides } from '../lessons/liveSlides.js'
import { PenBoard } from './teacher/Pen.jsx'

const LESSON = BUILTIN_LESSONS[DEFAULT_LESSON_ID]
const NAMES = ['김하늘', '이도윤', '박서연', '최지호', '정유나', '한시우']
const MEMBERS = NAMES.map((name, i) => ({ uid: `u${i}`, name, studentNo: `2030${i + 1}`, group: (i % 3) + 1 }))
const later = (fn) => new Promise((r) => setTimeout(() => r(fn()), 150)) // 저장 지연 흉내

function fakeAnswer(a, i) {
  if (!a) return null
  if (a.type === 'poll' || a.type === 'choice') return { selected: [a.options[i % a.options.length].id] }
  if (a.type === 'scale') return { value: (i % 5) + 1 }
  if (a.type === 'wordcloud') return { words: [['기후변화', '탄소중립', '텀블러'][i % 3]] }
  return { text: `${NAMES[i]}의 답: ${['텀블러 사용', '빈 교실 소등', '잔반 줄이기'][i % 3]}부터 실천해 보면 좋겠어요` }
}

export default function DevPen() {
  const params = new URLSearchParams(window.location.search)
  const mode = params.get('mode') === 'projector' ? 'projector' : params.get('mode') === 'tablet' ? 'tablet' : 'board'
  const [session, setSession] = useState({ id: 'dev', code: 'MID01', classLabel: '2학년 3반 (과학·사회 융합)', groupCount: 3, currentSlide: 0, currentSlideId: null, spotlight: null, hiddenResults: {} })
  const [live, setLive] = useState([])
  const [ink, setInkMap] = useState({})
  const [responses, setResponses] = useState({})
  const [pointer, setPointer] = useState(null)
  const index = useMemo(() => buildIndex({ ...LESSON, slides: mergeLiveSlides(LESSON.slides, live) }), [live])
  const showStudent = params.has('student')
  const [device, setDevice] = useState('landscape')
  const [tryAnswers, setTry] = useState({})

  const store = {
    mode,
    session,
    members: MEMBERS,
    responses,
    index,
    ink,
    live,
    baseSlides: LESSON.slides,
    pointer,
    setPointer: (p) => setPointer(p?.on ? { ...p, at: Date.now() } : { on: false, at: Date.now() }),
    go: (i, id) => setSession((s) => ({ ...s, currentSlide: i, currentSlideId: id, spotlight: null })),
    addStroke: (slideId, st) => later(() => setInkMap((m) => ({ ...m, [slideId]: [...(m[slideId] || []), st] }))),
    removeStrokes: (slideId, list) => later(() => setInkMap((m) => ({ ...m, [slideId]: (m[slideId] || []).filter((x) => !list.some((y) => y.id === x.id)) }))),
    setInk: (slideId, list) => later(() => setInkMap((m) => ({ ...m, [slideId]: list }))),
    addLive: (slide) => {
      setLive((l) => [...l, slide])
      // 질문이면 잠시 뒤 가짜 학생들이 답한다
      if (slide.activity) setTimeout(() => setResponses((r) => Object.fromEntries(MEMBERS.map((m, i) => [m.uid, { answers: { ...(r[m.uid]?.answers || {}), ...(i < 5 ? { [slide.activity.id]: fakeAnswer(slide.activity, i) } : {}) } }]))), 1200)
      return Promise.resolve()
    },
    removeLive: (id) => {
      setLive((l) => l.filter((s) => s.id !== id))
      return Promise.resolve()
    },
    spotlight: (sp) => setSession((s) => ({ ...s, spotlight: sp })),
    setHidden: (aid, h) => setSession((s) => ({ ...s, hiddenResults: { ...s.hiddenResults, [aid]: h } })),
    post: () => {},
    backHref: '/dev/editor',
    projectorHref: '/dev/pen?mode=projector',
    notes: false, // 개발용: 학생 필기는 읽지 않는다
    toggleBlackout: () => setSession((s) => ({ ...s, blackout: !s.blackout })),
  }
  if (!showStudent) return <PenBoard store={store} />
  // ?student=1: 옆에 학생 태블릿 화면(발표자 '학생 화면' 칸과 같은 TabletView)을 띄워 판서·즉석 질문이 어떻게 보이는지 확인
  const i = currentIndexOf(session, index)
  return (
    <div className="flex h-screen">
      <div className="min-w-0 flex-1">
        <PenBoard store={store} />
      </div>
      <div className="flex w-[420px] shrink-0 flex-col bg-slate-100">
        <div className="flex items-center gap-1 border-b bg-white px-3 py-2">
          <span className="flex-1 text-sm font-bold">🧑‍🎓 학생 화면</span>
          <DeviceButtons device={device} setDevice={setDevice} onReset={() => setTry({})} />
        </div>
        <TabletView slide={index.slides[i]} lessonIndex={index} slideIndex={i} device={device} session={session} ink={ink} answers={tryAnswers} setAnswers={setTry} />
      </div>
    </div>
  )
}
