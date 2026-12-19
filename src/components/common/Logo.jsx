// 온클 중학(OnClass 중학) 로고: 밝은 에메랄드 보드 + 연결 그래프 + ON 포인트
export function LogoMark({ size = 40, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#059669" />
      <rect x="10" y="15" width="44" height="30" rx="6" fill="#ffffff" />
      <path d="M20 35L32 23L44 35" fill="none" stroke="#059669" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="20" cy="35" r="3.5" fill="#059669" />
      <circle cx="32" cy="23" r="3.5" fill="#0ea5e9" />
      <circle cx="44" cy="35" r="3.5" fill="#059669" />
      <path d="M24 45l-4 7M40 45l4 7" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="50" cy="14" r="6.5" fill="#34d399" stroke="#059669" strokeWidth="3" />
    </svg>
  )
}

export function Logo({ size = 40, light = false }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark size={size} />
      <div className="leading-tight">
        <div className={`whitespace-nowrap font-extrabold tracking-tight ${light ? 'text-white' : 'text-brand-dark'}`} style={{ fontSize: size * 0.5 }}>
          온클 중학
        </div>
        <div className={`text-xs ${light ? 'text-white/75' : 'text-emerald-700/70'}`}>OnClass Middle</div>
      </div>
    </div>
  )
}
