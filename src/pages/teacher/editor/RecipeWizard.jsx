import { useMemo, useState } from 'react'
import { RECIPES, defaultValues } from '../../../lessons/recipes.js'
import { buildIndex } from '../../../lessons/lessonIndex.js'
import { ACTIVITY_LABEL } from '../../../lessons/activityCatalog.js'
import SlideCanvas from '../../../components/canvas/SlideCanvas.jsx'
import { ScaledStage } from '../../../components/slides/Stage.jsx'
import { Button } from '../../../components/common/ui.jsx'

const field = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30'

// 수업 흐름(레시피) 고르기 → 빈칸 채우기 → 미리보기 → 넣기
export default function RecipeWizard({ onClose, onInsert, insertLabel = '이 흐름 넣기' }) {
  const [recipe, setRecipe] = useState(null)
  const [values, setValues] = useState({})
  const choose = (r) => {
    setRecipe(r)
    setValues(defaultValues(r))
  }
  const slides = useMemo(() => (recipe ? recipe.build(values) : []), [recipe, values])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="flex max-h-[92vh] w-[1040px] max-w-full flex-col rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-3">
          {recipe && (
            <button className="h-10 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-100" onClick={() => setRecipe(null)}>
              ← 다른 흐름
            </button>
          )}
          <div className="flex-1 text-lg font-bold">{recipe ? `${recipe.icon} ${recipe.label}` : '🧩 수업 흐름 고르기'}</div>
          <button className="h-10 w-10 rounded-lg hover:bg-slate-100" onClick={onClose}>
            ✕
          </button>
        </div>

        {!recipe ? (
          <div className="grid min-h-0 flex-1 gap-3 overflow-auto p-5 sm:grid-cols-2">
            <p className="text-sm text-slate-500 sm:col-span-2">흐름을 고르고 빈칸만 채우면 활동·스크린 결과·팀 공유·발표자 노트가 들어간 슬라이드가 만들어져요. 만든 뒤에는 자유롭게 고칠 수 있습니다.</p>
            {RECIPES.map((r) => (
              <button key={r.id} className="rounded-xl border border-slate-200 p-4 text-left transition hover:border-brand hover:bg-brand-soft/30" onClick={() => choose(r)}>
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{r.icon}</span>
                  <span className="flex-1 font-bold text-slate-900">{r.label}</span>
                  <span className="text-xs text-slate-400">약 {r.minutes}분</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{r.desc}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1 text-xs">
                  {r.flow.map((f, i) => (
                    <span key={f} className="flex items-center gap-1">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">{f}</span>
                      {i < r.flow.length - 1 && <span className="text-slate-300">→</span>}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="grid min-h-0 flex-1 gap-5 overflow-auto p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="space-y-4">
                <p className="text-sm text-slate-500">{recipe.desc} 예시가 채워져 있으니 바꿔 쓰세요.</p>
                {recipe.fields.map((f) => (
                  <label key={f.key} className="block">
                    <span className="mb-1 block text-sm font-semibold text-slate-700">{f.label}</span>
                    <FieldInput field={f} value={values[f.key]} onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))} />
                  </label>
                ))}
              </div>
              <div>
                <div className="mb-2 text-sm font-semibold text-slate-700">만들어질 슬라이드 {slides.length}장</div>
                <Preview slides={slides} />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <span className="mr-auto text-sm text-slate-500">발표자 노트에 진행 팁과 시간이 들어가요</span>
              <Button variant="outline" onClick={onClose}>
                취소
              </Button>
              <Button disabled={!slides.length} onClick={() => onInsert(slides, recipe)}>
                {insertLabel}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function Preview({ slides }) {
  const ctx = { session: null, members: [], responses: {}, index: buildIndex({ slides }), total: slides.length, viewer: 'editor' }
  return (
    <ol className="space-y-2">
      {slides.map((s, i) => (
        <li key={s.id} className="flex items-start gap-3 rounded-lg bg-slate-50 p-2">
          <span className="w-5 pt-1 text-right text-xs text-slate-400">{i + 1}</span>
          <ScaledStage className="pointer-events-none aspect-video w-40 shrink-0 overflow-hidden rounded ring-1 ring-slate-200">
            <SlideCanvas slide={s} ctx={{ ...ctx, slideIndex: i }} />
          </ScaledStage>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-slate-800">{s.title}</div>
            {s.activity && <div className="text-xs text-brand-dark">{ACTIVITY_LABEL[s.activity.type]}</div>}
            <div className="line-clamp-2 text-xs text-slate-500">{s.notes}</div>
          </div>
        </li>
      ))}
    </ol>
  )
}

function FieldInput({ field: f, value, onChange }) {
  if (f.type === 'textarea' || f.type === 'lines') return <textarea className={`${field} min-h-[110px]`} value={value || ''} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />
  if (f.type === 'quizzes') return <QuizzesInput value={value || []} onChange={onChange} />
  return <input className={field} value={value || ''} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />
}

// 퀴즈 문항들: 문제 + 보기 4칸 + 정답 고르기
function QuizzesInput({ value, onChange }) {
  const set = (i, patch) => onChange(value.map((q, k) => (k === i ? { ...q, ...patch } : q)))
  return (
    <div className="space-y-3">
      {value.map((q, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-violet-200 bg-violet-50/40 p-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-violet-800">⚡ {i + 1}번</span>
            <div className="flex-1" />
            <button type="button" className="text-sm text-red-600 underline" onClick={() => onChange(value.filter((_, k) => k !== i))}>
              빼기
            </button>
          </div>
          <input className={field} placeholder="문제" value={q.q || ''} onChange={(e) => set(i, { q: e.target.value })} />
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="flex items-center gap-2">
              <button type="button" title="정답으로" className={`h-9 w-9 shrink-0 rounded-full text-sm font-bold ${q.answer === k ? 'bg-emerald-500 text-white' : 'bg-white text-slate-400 ring-1 ring-slate-300'}`} onClick={() => set(i, { answer: k })}>
                {q.answer === k ? '✓' : k + 1}
              </button>
              <input className={field} placeholder={`보기 ${k + 1}${k >= 2 ? ' (비워도 됨)' : ''}`} value={q.options?.[k] || ''} onChange={(e) => set(i, { options: [0, 1, 2, 3].map((j) => (j === k ? e.target.value : q.options?.[j] || '')) })} />
            </div>
          ))}
          <p className="text-xs text-slate-500">초록 ✓ 보기가 정답이에요.</p>
        </div>
      ))}
      {value.length < 5 && (
        <button type="button" className="min-h-[44px] w-full rounded-xl border-2 border-dashed border-violet-300 text-sm font-medium text-violet-700 hover:bg-violet-50" onClick={() => onChange([...value, { q: '', options: ['', '', '', ''], answer: 0 }])}>
          + 문항 추가
        </button>
      )}
    </div>
  )
}
