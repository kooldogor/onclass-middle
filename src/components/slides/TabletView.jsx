import { useLayoutEffect, useRef, useState } from 'react'
import { groupLabel } from '../../lessons/lessonIndex.js'
import StudentSlide from './StudentSlide.jsx'

// 안드로이드 태블릿 화면 크기 (CSS 픽셀)
export const DEVICES = {
  landscape: { w: 1280, h: 800, label: '가로' },
  portrait: { w: 800, h: 1280, label: '세로' },
}

// 가로/세로 · ↺ 버튼 (편집기·발표자 칸 머리에 둔다)
export function DeviceButtons({ device, setDevice, onReset }) {
  return (
    <>
      {Object.entries(DEVICES).map(([k, v]) => (
        <button key={k} className={`h-8 rounded-md px-2 text-xs ${device === k ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-100'}`} onClick={() => setDevice(k)}>
          {v.label}
        </button>
      ))}
      <button className="h-8 rounded-md px-2 text-xs text-slate-600 hover:bg-slate-100" title="입력해 본 답 지우기" onClick={onReset}>
        ↺
      </button>
    </>
  )
}

const DEMO_SESSION = { code: 'DEMO1', classLabel: '문헌정보학 01분반', groupCount: 4, reps: {}, roleOverrides: {} }

// 학생 태블릿 한 화면을 그대로 그려 칸 너비에 맞게 줄인다 (편집기 📱 학생 화면 · 발표자 학생 화면 칸 공용)
// 눌러 보고 입력해 볼 수 있지만 저장하지 않는다. 결과 위젯은 학생 화면처럼 가려진다(members·responses 비움)
// group: 미리보기 학생의 팀 (팀별 슬라이드 버전 미리보기, 팀 없는 수업은 표시 안 함)
export default function TabletView({ slide, lessonIndex, slideIndex, device = 'landscape', session, ink, answers, setAnswers, group = 1 }) {
  const boxRef = useRef(null)
  const [boxW, setBoxW] = useState(0)
  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setBoxW((w) => (Math.abs(w - el.clientWidth) > 1 ? el.clientWidth : w)))
    ro.observe(el)
    setBoxW(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  const d = DEVICES[device]
  const zoom = boxW ? (boxW - 24) / d.w : 0.3 // clientWidth에는 안쪽 여백(p-3 양쪽)이 들어 있다
  const s = session || DEMO_SESSION
  const ctx = { session: s, members: [], responses: {}, index: lessonIndex, slideIndex, total: lessonIndex.total, ink }

  return (
    // 스크롤 막대 자리를 늘 비워 둬야 너비 → 확대 비율 → 스크롤 막대 → 너비가 되풀이되지 않는다
    <div ref={boxRef} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3" style={{ scrollbarGutter: 'stable' }}>
      <div className="overflow-hidden rounded-xl bg-white shadow ring-4 ring-slate-800" style={{ width: d.w, height: d.h, zoom }}>
        <div className="h-full overflow-auto" style={{ background: '#f8fafc' }}>
          <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95">
            <div className="flex items-center gap-2 px-4 py-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs text-slate-500">{[s.classLabel, s.groupCount ? groupLabel(group) : '', '미리보기 학생'].filter(Boolean).join(' · ')}</div>
                <div className="truncate font-bold text-brand-dark">
                  {slide.period ? `${slide.period}차시 · ` : ''}
                  {slide.title}
                </div>
              </div>
              <span className="text-sm tabular-nums text-slate-600">
                {slideIndex + 1}/{lessonIndex.total}
              </span>
            </div>
          </header>
          <main className="space-y-4 px-4 py-5">
            <StudentSlide
              key={slide.id}
              slide={slide}
              ctx={ctx}
              answers={answers}
              update={(id, v) => setAnswers((a) => ({ ...a, [id]: v }))}
              viewportH={d.h}
            />
          </main>
        </div>
      </div>
      <div className="mt-2 text-center text-xs text-slate-400">
        {d.w}×{d.h} 태블릿 기준
      </div>
    </div>
  )
}
