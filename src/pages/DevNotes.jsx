// 개발용 /dev/notes — 로그인 없이 ✍️ 학생 필기 확인 (기본 수업 장 + 메모리에만 저장, 그림은 data: 주소)
import { useMemo, useState } from 'react'
import StudentSlide from '../components/slides/StudentSlide.jsx'
import { BUILTIN_LESSONS, DEFAULT_LESSON_ID } from '../lessons/builtin/index.js'
import { buildIndex } from '../lessons/lessonIndex.js'

const LESSON = BUILTIN_LESSONS[DEFAULT_LESSON_ID]
const later = (fn) => new Promise((r) => setTimeout(() => r(fn()), 120)) // 저장 지연 흉내

function readImage(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader()
    fr.onload = () => {
      const img = new Image()
      img.onload = () => resolve({ src: fr.result, path: '', w: img.naturalWidth, h: img.naturalHeight })
      img.onerror = reject
      img.src = fr.result
    }
    fr.onerror = reject
    fr.readAsDataURL(file)
  })
}

export default function DevNotes() {
  const index = useMemo(() => buildIndex(LESSON), [])
  const [i, setI] = useState(1)
  const [mine, setMine] = useState({})
  const [open, setOpen] = useState(false)
  const [readOnly, setReadOnly] = useState(false)
  const [answers, setAnswers] = useState({})
  const slide = index.slides[i]
  const edit = (slideId, fn) => later(() => setMine((m) => ({ ...m, [slideId]: fn(m[slideId] || { uid: 'dev', slideId, items: {} }) })))
  const notes = {
    mine,
    open,
    setOpen,
    api: (slideId) => ({
      put: (items) => edit(slideId, (n) => ({ ...n, items: { ...n.items, ...Object.fromEntries(items.map((it) => [it.id, it])) } })),
      remove: (ids) => edit(slideId, (n) => ({ ...n, items: Object.fromEntries(Object.entries(n.items).filter(([id]) => !ids.includes(id))) })),
      setBg: (bg) => edit(slideId, (n) => ({ ...n, bg })),
      upload: readImage,
    }),
  }
  const ctx = { index, slideIndex: i, total: index.total, session: { id: 'dev', classLabel: '개발 반' }, members: [], responses: {}, ink: {}, me: { uid: 'dev', name: '개발' }, group: 0, notes }
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="flex flex-wrap items-center gap-2 bg-slate-200 p-2">
        <button type="button" className="min-h-[44px] rounded-lg bg-white px-4" onClick={() => setI((v) => Math.max(0, v - 1))}>◀</button>
        <span className="w-20 text-center tabular-nums">{i + 1} / {index.total}</span>
        <button type="button" className="min-h-[44px] rounded-lg bg-white px-4" onClick={() => setI((v) => Math.min(index.total - 1, v + 1))}>▶</button>
        <span className="flex-1 truncate font-semibold">{slide.title}</span>
        <label className="flex min-h-[44px] items-center gap-2 rounded-lg bg-white px-3 text-sm">
          <input type="checkbox" checked={readOnly} onChange={(e) => setReadOnly(e.target.checked)} /> 끝난 수업(보기만)
        </label>
      </div>
      <main className="mx-auto max-w-6xl space-y-4 px-4 py-5">
        <StudentSlide key={slide.id} slide={slide} ctx={ctx} answers={answers} update={(id, v) => setAnswers((a) => ({ ...a, [id]: v }))} readOnly={readOnly} />
      </main>
    </div>
  )
}
