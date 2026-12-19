import { useEffect, useRef, useState } from 'react'

// 📑 장 목록 — 학생이 혼자 넘겨 볼 때 원하는 장으로 바로 간다 (장이 많은 수업에서 ◀▶만으로는 힘들어서)
// items: [{ index, title, period, task: 'todo' | 'done' | 'group' | null, locked }]
export default function SlideJump({ items, current, onPick, onClose }) {
  const [todoOnly, setTodoOnly] = useState(false)
  const currentRef = useRef(null)
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center' })
  }, [])
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const todoCount = items.filter((it) => !it.locked && it.task === 'todo').length
  const shown = todoOnly ? items.filter((it) => !it.locked && it.task === 'todo') : items
  let lastPeriod

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" onClick={onClose}>
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
          <h2 className="flex-1 text-lg font-bold text-brand-dark">📑 장 목록</h2>
          <button type="button" onClick={onClose} className="min-h-[48px] min-w-[48px] rounded-xl text-xl text-slate-500 hover:bg-slate-100" aria-label="닫기">
            ✕
          </button>
        </div>
        <div className="flex flex-wrap gap-2 border-b border-slate-100 px-4 py-2">
          <button
            type="button"
            onClick={() => setTodoOnly((v) => !v)}
            className={`min-h-[44px] rounded-xl px-3 text-sm font-semibold ${todoOnly ? 'bg-amber-500 text-white' : 'bg-amber-50 text-amber-900 ring-1 ring-amber-200'}`}
          >
            ✏️ 아직 안 쓴 활동만 ({todoCount})
          </button>
        </div>
        <ol className="flex-1 overflow-y-auto px-2 py-2">
          {shown.length === 0 && <li className="p-6 text-center text-slate-500">🎉 안 쓴 활동이 없어요</li>}
          {shown.map((it) => {
            const header = it.period != null && it.period !== lastPeriod
            lastPeriod = it.period ?? lastPeriod
            const isCurrent = it.index === current
            return (
              <li key={it.index}>
                {header && <div className="px-3 pb-1 pt-3 text-xs font-bold text-slate-500">{it.period}차시</div>}
                <button
                  ref={isCurrent ? currentRef : null}
                  type="button"
                  disabled={it.locked}
                  onClick={() => onPick(it.index)}
                  className={`flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3 text-left ${
                    isCurrent ? 'bg-brand text-white' : 'hover:bg-slate-100 disabled:text-slate-300 disabled:hover:bg-transparent'
                  }`}
                >
                  <span className={`w-8 shrink-0 text-right text-sm tabular-nums ${isCurrent ? 'text-white/80' : 'text-slate-400'}`}>{it.index + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{it.title || '(제목 없음)'}</span>
                  <span className="shrink-0 text-sm">
                    {it.locked ? '🔒' : it.task === 'done' ? '✅' : it.task === 'todo' ? '✏️' : it.task === 'group' ? '👥' : ''}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">✏️ 작성할 활동 · ✅ 완료한 활동 · 👥 팀 활동 · 🔒 아직 공개되지 않은 장</p>
      </div>
    </div>
  )
}
