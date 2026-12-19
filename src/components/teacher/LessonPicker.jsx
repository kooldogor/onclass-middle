import { BUILTIN_LESSONS } from '../../lessons/builtin/index.js'

// 기본 수업 + 내 자료 목록 (새 수업 열기·자료 이어붙이기 공용)
export function lessonChoices(lessons) {
  return [
    ...Object.values(BUILTIN_LESSONS).map((l) => ({ id: l.id, title: l.title, n: l.slides.length, sub: '⭐ 기본 수업' })),
    ...lessons.map((l) => ({ id: l.id, title: l.title, n: l.slideOrder?.length || 0, sub: l.updatedAt?.toDate?.().toLocaleDateString('ko-KR') ? `${l.updatedAt.toDate().toLocaleDateString('ko-KR')} 수정` : '내 자료' })),
  ]
}

// 자료 하나 고르기. used: 이미 쓰는 자료(고를 수 없음)
export default function LessonPicker({ list, value, onChange, used = [] }) {
  return (
    <div className="space-y-2">
      {list.map((l) => {
        const on = value === l.id
        const off = used.includes(l.id)
        return (
          <button
            key={l.id}
            type="button"
            disabled={off}
            onClick={() => onChange(l.id)}
            className={`flex min-h-[60px] w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${on ? 'border-brand bg-brand-soft/60' : 'border-slate-200 hover:border-slate-300'}`}
          >
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-brand bg-brand text-xs text-white' : 'border-slate-300'}`}>{on ? '✓' : ''}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold text-slate-900">{l.title}</span>
              <span className="block text-sm text-slate-500">
                {off ? '이 수업에서 쓰는 중' : `${l.sub} · ${l.n}장`}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
