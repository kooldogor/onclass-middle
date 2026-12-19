import { useEffect, useState } from 'react'
import { CHANGELOG, upcoming } from '../../lib/changelog.js'

const KEY = 'cl-news-open'
const fmt = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' })

// 🆕 업데이트 소식 (교사 첫 화면): 가장 최근 날의 한 일 + 앞으로 할 일, 지난 소식은 펼쳐서
export default function UpdateNews() {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(KEY) !== '0'
    } catch {
      return true
    }
  })
  const [past, setPast] = useState(false)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, open ? '1' : '0')
    } catch {}
  }, [open])
  const [latest, ...older] = CHANGELOG
  const todo = upcoming()
  if (!latest) return null

  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6">
      <button type="button" className="flex min-h-[48px] w-full items-center gap-3 text-left" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className="text-2xl">🆕</span>
        <span className="flex-1">
          <span className="block text-lg font-extrabold text-slate-900">업데이트 소식</span>
          <span className="block text-sm text-slate-500">
            {fmt(latest.date)} · 새로 바뀐 것 {latest.done.length}가지{todo.length ? ` · 앞으로 할 일 ${todo.length}가지` : ''}
          </span>
        </span>
        <span className="text-sm text-slate-400">{open ? '접기 ▴' : '펼치기 ▾'}</span>
      </button>
      {open && (
        <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_minmax(0,22rem)]">
          <div>
            <h3 className="mb-2 text-sm font-bold text-emerald-700">✅ 한 일 · {fmt(latest.date)}</h3>
            <Items items={latest.done} />
            {older.length > 0 && (
              <div className="mt-4">
                <button type="button" className="min-h-[40px] text-sm font-medium text-brand hover:underline" onClick={() => setPast((v) => !v)}>
                  {past ? '지난 소식 접기 ▴' : `지난 소식 더 보기 (${older.length}) ▾`}
                </button>
                {past && (
                  <div className="mt-2 space-y-4">
                    {older.map((e) => (
                      <div key={e.date}>
                        <h4 className="mb-1 text-sm font-semibold text-slate-600">{fmt(e.date)}</h4>
                        <Items items={e.done} muted />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          {todo.length > 0 && (
            <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-100">
              <h3 className="mb-2 text-sm font-bold text-amber-800">🛠 앞으로 할 일</h3>
              <Items items={todo} muted />
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function Items({ items, muted }) {
  return (
    <ul className={`space-y-1.5 text-[15px] leading-relaxed ${muted ? 'text-slate-600' : 'text-slate-800'}`}>
      {items.map((t) => (
        <li key={t} className="flex gap-2">
          <span className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  )
}
