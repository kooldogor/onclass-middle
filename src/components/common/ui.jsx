// 태블릿 터치에 맞춘 공통 UI (버튼 최소 48px)

export function Button({ variant = 'primary', size = 'md', className = '', ...props }) {
  const v = {
    primary: 'bg-brand text-white hover:bg-brand-dark disabled:bg-slate-300',
    soft: 'bg-brand-soft text-brand-dark hover:bg-slate-200',
    ghost: 'bg-transparent text-slate-700 hover:bg-slate-100',
    outline: 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50',
    accent: 'bg-accent text-white hover:brightness-95',
    danger: 'bg-red-600 text-white hover:bg-red-700',
  }[variant]
  const s = { sm: 'min-h-[40px] px-3 text-sm', md: 'min-h-[48px] px-4 text-base', lg: 'min-h-[56px] px-6 text-lg' }[size]
  return <button type="button" className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition ${v} ${s} ${className}`} {...props} />
}

// 고르는 칩 (반·모둠 수·차시 등)
export function Chip({ active, className = '', ...props }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-full border-2 px-4 font-semibold transition ${active ? 'border-brand bg-brand text-white shadow-sm' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'} ${className}`}
      {...props}
    />
  )
}

// 교사 화면 머리: 제목 · 한 줄 설명 · 오른쪽 동작
export function PageHeader({ title, desc, children }) {
  return (
    <header className="flex flex-wrap items-end gap-4">
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
        {desc && <p className="mt-1 text-slate-500">{desc}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  )
}

export function EmptyState({ icon, title, desc, children, className = '' }) {
  return (
    <div className={`flex flex-col items-center rounded-3xl border-2 border-dashed border-slate-200 bg-white px-6 py-10 text-center ${className}`}>
      <div className="text-5xl">{icon}</div>
      <div className="mt-3 text-lg font-bold text-slate-800">{title}</div>
      {desc && <p className="mt-1 max-w-md text-slate-500">{desc}</p>}
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  )
}

export function Select({ label, value, onChange, options, className = '' }) {
  return (
    <label className={`flex min-w-0 flex-col gap-1 text-sm text-slate-600 ${className}`}>
      {label && <span className="font-medium">{label}</span>}
      <select
        className="min-h-[48px] w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export function Segmented({ value, onChange, options, className = '' }) {
  return (
    <div className={`flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 ${className}`} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-[44px] flex-1 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition ${
            value === o.value ? 'bg-white text-brand-dark shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {o.icon && <span className="mr-1">{o.icon}</span>}
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label, desc }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex min-h-[48px] items-center gap-3 text-left">
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? 'bg-emerald-500' : 'bg-slate-300'}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${checked ? 'left-6' : 'left-1'}`} />
      </span>
      <span>
        <span className="block font-medium text-slate-800">{label}</span>
        {desc && <span className="block text-xs text-slate-500">{desc}</span>}
      </span>
    </button>
  )
}

export function Card({ className = '', ...props }) {
  return <div className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`} {...props} />
}

export function Spinner({ label = '불러오는 중…' }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center gap-3 text-slate-500">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-brand" />
      {label}
    </div>
  )
}

export function SaveBadge({ status }) {
  const map = {
    idle: null,
    pending: ['작성 중…', 'text-slate-500'],
    saving: ['저장 중…', 'text-slate-500'],
    saved: ['✓ 저장됨', 'text-emerald-600'],
    error: ['저장 실패 — 인터넷 연결을 확인하세요', 'text-red-600'],
  }[status]
  if (!map) return null
  return <span className={`text-sm ${map[1]}`}>{map[0]}</span>
}
