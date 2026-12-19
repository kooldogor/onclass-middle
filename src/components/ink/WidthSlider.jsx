import { INK_WIDTHS, WIDTH_MAX, WIDTH_MIN, snapWidth } from '../../lib/ink.js'

// 굵기: 끌면 연속으로 바뀌고, 가는·보통·굵은(INK_WIDTHS) 자리 가까이 오면 자석처럼 붙는다
//   어두운 도구 막대용 (교사 칠판·학생 필기 공용)
export default function WidthSlider({ value, onChange, color = '#ffffff', className = 'w-32' }) {
  const pct = (w) => ((w - WIDTH_MIN) / (WIDTH_MAX - WIDTH_MIN)) * 100
  const dot = Math.min(26, value + 2) // 검은 펜은 어두운 막대에서 안 보이니 밝은 회색으로
  return (
    <div className="flex h-12 shrink-0 items-center gap-2 px-1" title={`굵기 ${value}`}>
      <div className={`relative ${className}`}>
        <input
          type="range"
          min={WIDTH_MIN}
          max={WIDTH_MAX}
          step="0.5"
          value={value}
          aria-label="굵기"
          onChange={(e) => onChange(snapWidth(Number(e.target.value)))}
          className="relative z-10 h-12 w-full cursor-pointer accent-white"
          style={{ touchAction: 'none' }}
        />
        {/* 자석 자리 눈금 */}
        {INK_WIDTHS.map((w) => (
          <span key={w} className={`pointer-events-none absolute top-[calc(50%+9px)] block h-1.5 w-1.5 -translate-x-1/2 rounded-full ${value === w ? 'bg-white' : 'bg-white/45'}`} style={{ left: `calc(8px + (100% - 16px) * ${pct(w) / 100})` }} />
        ))}
      </div>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center">
        <span className="block rounded-full ring-1 ring-white/50" style={{ width: dot, height: dot, background: color === '#0f172a' ? '#cbd5e1' : color }} />
      </span>
    </div>
  )
}
