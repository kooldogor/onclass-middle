// 범용 슬라이드 본문 블록 (large = 칠판 1600×900 기준)
export default function Blocks({ blocks = [], large = false }) {
  return (
    <div className={large ? 'space-y-8' : 'space-y-4'}>
      {blocks.map((b, i) => (
        <Block key={i} b={b} large={large} />
      ))}
    </div>
  )
}

function Block({ b, large }) {
  const t = (lg, sm) => (large ? lg : sm)
  switch (b.kind) {
    case 'lead':
      return <p className={`font-medium text-slate-700 ${t('text-[34px] leading-snug', 'text-lg')}`}>{b.text}</p>
    case 'bullets':
      return (
        <div>
          {b.title && <div className={`mb-2 font-bold text-slate-800 ${t('text-3xl', 'text-base')}`}>{b.title}</div>}
          <ul className={`space-y-2 ${t('text-[30px] leading-snug', 'text-base')}`}>
            {(b.items || []).map((it) => (
              <li key={it} className="flex gap-3 text-slate-800">
                <span className="text-brand">●</span>
                <span>{it}</span>
              </li>
            ))}
          </ul>
        </div>
      )
    case 'cards':
      return (
        <div className={`grid gap-4 ${t('grid-cols-4', 'grid-cols-2 lg:grid-cols-4')}`}>
          {(b.items || []).map((c) => (
            <div key={c.title} className={`rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 ${t('p-6', 'p-3')}`}>
              <div className={t('text-5xl', 'text-2xl')}>{c.icon}</div>
              <div className={`mt-2 font-bold text-brand-dark ${t('text-[28px]', 'text-base')}`}>{c.title}</div>
              <div className={`mt-1 text-slate-600 ${t('text-2xl', 'text-sm')}`}>{c.text}</div>
            </div>
          ))}
        </div>
      )
    case 'steps':
      return (
        <ol className={`grid gap-3 ${t('grid-cols-6', 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6')}`}>
          {(b.items || []).map((s, i) => (
            <li key={s.title} className={`relative rounded-2xl bg-brand text-white ${t('p-6', 'p-3')}`}>
              <div className={`font-black opacity-50 ${t('text-4xl', 'text-xl')}`}>{i + 1}</div>
              <div className={`font-bold ${t('text-[30px]', 'text-base')}`}>{s.title}</div>
              <div className={`opacity-80 ${t('text-xl', 'text-xs')}`}>{s.text}</div>
            </li>
          ))}
        </ol>
      )
    case 'callout': {
      const tone = b.tone === 'warn' ? 'border-amber-400 bg-amber-50' : 'border-brand bg-brand-soft'
      return (
        <div className={`rounded-2xl border-l-8 ${tone} ${t('p-6', 'p-4')}`}>
          <div className={`font-bold text-slate-900 ${t('text-3xl', 'text-base')}`}>{b.title}</div>
          <div className={`mt-1 text-slate-700 ${t('text-[26px] leading-snug', 'text-sm')}`}>{b.text}</div>
        </div>
      )
    }
    default:
      return null
  }
}
