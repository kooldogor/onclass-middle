import { useEffect, useMemo, useRef, useState } from 'react'
import { loadFirstSlide } from '../../services/lessons.js'
import { buildIndex } from '../../lessons/lessonIndex.js'
import { ScaledStage } from '../slides/Stage.jsx'
import SlideCanvas from '../canvas/SlideCanvas.jsx'

const TILE = ['#e0e7ff', '#dcfce7', '#fef3c7', '#fce7f3', '#cffafe', '#ede9fe']
export const tint = (s = '') => TILE[[...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TILE.length]

// 수업 자료 첫 슬라이드 축소판 — 화면에 보일 때만 한 장 읽고, 못 읽으면 색 타일
export default function LessonThumb({ lesson, className = '' }) {
  const ref = useRef(null)
  const [slide, setSlide] = useState(lesson.slides?.[0])
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (slide || failed) return
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      loadFirstSlide(lesson)
        .then((s) => (s ? setSlide(s) : setFailed(true)))
        .catch(() => setFailed(true))
    })
    io.observe(el)
    return () => io.disconnect()
  }, [lesson.id])

  const ctx = useMemo(() => (slide ? { viewer: 'student', index: buildIndex({ slides: [slide] }), slideIndex: 0, total: 1, members: [], responses: {} } : null), [slide])

  return (
    <div ref={ref} className={`relative aspect-video overflow-hidden ${className}`} style={{ background: tint(lesson.title) }}>
      {slide ? (
        <div className="pointer-events-none absolute inset-0">
          <ScaledStage className="h-full w-full">
            <SlideCanvas slide={slide} ctx={ctx} />
          </ScaledStage>
        </div>
      ) : (
        <div className="flex h-full items-center justify-center p-4 text-center text-lg font-bold text-slate-600/70">{failed ? lesson.title : ''}</div>
      )}
    </div>
  )
}
