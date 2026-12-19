// 중학교 교실용 전자칠판 모드 (/board, /t/board-demo)
// Firebase 연결 없이도 전자칠판에서 바로 펜·형광펜·지우개·도형·레이저·새 판 필기가 가능하며,
// 판서 내용과 즉석 새 판은 브라우저 localStorage에 자동 저장된다.
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BUILTIN_LESSONS, DEFAULT_LESSON_ID } from '../../lessons/builtin/index.js'
import { buildIndex } from '../../lessons/lessonIndex.js'
import { mergeLiveSlides } from '../../lessons/liveSlides.js'
import { DEMO_STUDENTS, LOCAL_DEMO_CODE } from '../../services/localDemo.js'
import { useLesson } from '../../hooks/useLesson.js'
import { Spinner } from '../../components/common/ui.jsx'
import { PenBoard } from './Pen.jsx'

const INK_KEY_PREFIX = 'onclass_middle_board_ink_'
const LIVE_KEY_PREFIX = 'onclass_middle_board_live_'

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 저장 용량 초과 등 무시
  }
}

function fakeAnswer(a, i) {
  if (!a) return null
  if (a.type === 'poll' || a.type === 'choice') return { selected: [a.options[i % a.options.length]?.id].filter(Boolean) }
  if (a.type === 'scale') return { value: (i % 5) + 1 }
  if (a.type === 'wordcloud') return { words: [['폭염', '탄소중립', '텀블러', '절전', '재활용'].slice(i % 2, (i % 2) + 2)] }
  return { text: `${DEMO_STUDENTS[i]?.name || '학생'}: 우리 반에서도 충분히 실천할 수 있을 것 같아요!` }
}

export default function Smartboard() {
  const [params] = useSearchParams()
  const lessonId = params.get('lesson') || DEFAULT_LESSON_ID
  const startSlide = Number(params.get('i') || 0)
  const { index: baseIndex } = useLesson(lessonId)
  const baseLesson = BUILTIN_LESSONS[lessonId] || (baseIndex ? { id: lessonId, title: baseIndex.title || '수업 자료', slides: baseIndex.slides } : BUILTIN_LESSONS[DEFAULT_LESSON_ID])

  const inkKey = `${INK_KEY_PREFIX}${lessonId}`
  const liveKey = `${LIVE_KEY_PREFIX}${lessonId}`

  const [session, setSession] = useState({
    id: 'local-board',
    code: LOCAL_DEMO_CODE,
    classLabel: '2학년 3반 (전자칠판)',
    groupCount: 6,
    currentSlide: startSlide,
    currentSlideId: null,
    spotlight: null,
    hiddenResults: {},
  })
  const [live, setLive] = useState(() => readJson(liveKey, []))
  const [ink, setInkMap] = useState(() => readJson(inkKey, {}))
  const [responses, setResponses] = useState({})
  const [pointer, setPointer] = useState(null)

  useEffect(() => {
    setInkMap(readJson(inkKey, {}))
    setLive(readJson(liveKey, []))
  }, [inkKey, liveKey])

  useEffect(() => {
    writeJson(inkKey, ink)
  }, [inkKey, ink])

  useEffect(() => {
    writeJson(liveKey, live)
  }, [liveKey, live])

  const index = useMemo(
    () => buildIndex({ ...baseLesson, slides: mergeLiveSlides(baseLesson.slides || [], live) }),
    [baseLesson, live],
  )

  if (!baseLesson?.slides?.length) return <Spinner label="전자칠판을 준비하는 중…" />

  const store = {
    mode: 'board',
    startTool: 'pen', // 전자칠판에서 열자마자 바로 필기 가능
    session,
    members: DEMO_STUDENTS,
    responses,
    groupWork: { answers: {}, boards: {} },
    index,
    ink,
    live,
    baseSlides: baseLesson.slides,
    pointer,
    setPointer: (p) => setPointer(p?.on ? { ...p, at: Date.now() } : { on: false, at: Date.now() }),
    go: (i, id) => setSession((s) => ({ ...s, currentSlide: i, currentSlideId: id, spotlight: null })),
    addStroke: (slideId, st) => {
      setInkMap((m) => ({ ...m, [slideId]: [...(m[slideId] || []), st] }))
      return Promise.resolve()
    },
    removeStrokes: (slideId, list) => {
      setInkMap((m) => ({ ...m, [slideId]: (m[slideId] || []).filter((x) => !list.some((y) => y.id === x.id)) }))
      return Promise.resolve()
    },
    setInk: (slideId, list) => {
      setInkMap((m) => ({ ...m, [slideId]: list }))
      return Promise.resolve()
    },
    addLive: (slide) => {
      setLive((l) => [...l, slide])
      if (slide.activity) {
        setTimeout(() => {
          setResponses((r) =>
            Object.fromEntries(
              DEMO_STUDENTS.map((m, i) => [
                m.uid,
                {
                  answers: {
                    ...(r[m.uid]?.answers || {}),
                    ...(i < 5 ? { [slide.activity.id]: fakeAnswer(slide.activity, i) } : {}),
                  },
                },
              ]),
            ),
          )
        }, 900)
      }
      return Promise.resolve()
    },
    removeLive: (id) => {
      setLive((l) => l.filter((s) => s.id !== id))
      return Promise.resolve()
    },
    spotlight: (sp) => setSession((s) => ({ ...s, spotlight: sp })),
    setHidden: (aid, h) => setSession((s) => ({ ...s, hiddenResults: { ...s.hiddenResults, [aid]: h } })),
    post: () => {},
    backHref: '/t',
    projectorHref: `/preview?mode=stage&i=${session.currentSlide}`,
    notes: false,
    toggleBlackout: () => setSession((s) => ({ ...s, blackout: !s.blackout })),
  }

  return <PenBoard store={store} />
}
