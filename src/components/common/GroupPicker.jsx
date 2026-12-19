// 모둠 고르기 버튼 묶음 (참여하기 · 수업 중 모둠을 다시 고를 때)
export default function GroupPicker({ count, value, onChange, disabled = false }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {Array.from({ length: count }, (_, i) => i + 1).map((g) => (
        <button key={g} type="button" disabled={disabled} onClick={() => onChange(g)} className={`min-h-[56px] rounded-xl border-2 text-lg font-bold transition disabled:opacity-50 ${value === g ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-700'}`}>
          {g}팀
        </button>
      ))}
    </div>
  )
}
