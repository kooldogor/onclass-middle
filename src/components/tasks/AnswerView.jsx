import { isAnswered, summarize } from '../../lesson/tasks.js'
import { MediaView } from './AnswerMedia.jsx'
import { RichAnswerView } from './RichAnswer.jsx'

// 학생 답안 읽기 전용 보기 (발표자 화면 상세, 칠판 띄우기, 모아보기)
export default function AnswerView({ task, value, large = false }) {
  if (!isAnswered(task, value)) return <p className="text-slate-400">아직 작성하지 않았어요.</p>
  const text = large ? 'text-2xl leading-relaxed' : 'text-base leading-relaxed'

  switch (task.type) {
    case 'short':
      return (
        <div className="space-y-3">
          <RichAnswerView value={value} className={`text-slate-900 ${text}`} />
          <MediaView value={value} large={large} />
        </div>
      )
    case 'choice':
      return (
        <ul className="space-y-1">
          {task.options.map((o) => {
            const on = value.selected.includes(o.id)
            const correct = task.answer?.includes(o.id)
            return (
              <li key={o.id} className={`${text} ${on ? 'font-semibold text-slate-900' : 'text-slate-400'}`}>
                {on ? '☑' : '☐'} {o.label}
                {on && task.answer && <span className={`ml-2 text-sm ${correct ? 'text-emerald-600' : 'text-amber-600'}`}>{correct ? '정답' : '다시 생각'}</span>}
              </li>
            )
          })}
        </ul>
      )
    case 'order':
      return (
        <ol className={`flex flex-wrap items-center gap-2 ${text}`}>
          {value.order.map((id, i) => (
            <li key={id} className="flex items-center gap-2">
              <span className="rounded-lg bg-brand-soft px-3 py-1 font-semibold text-brand-dark">{task.cards.find((c) => c.id === id)?.label}</span>
              {i < value.order.length - 1 && <span className="text-slate-400">→</span>}
            </li>
          ))}
        </ol>
      )
    case 'decision': {
      const opt = task.options.find((o) => o.id === value.choice)
      return (
        <div className="space-y-3">
          <div className={`rounded-xl bg-brand-soft px-4 py-3 font-bold text-brand-dark ${large ? 'text-3xl' : 'text-lg'}`}>🗳 {opt?.label}</div>
          <dl className="space-y-3">
            {value.reason && (
              <div>
                <dt className={`font-semibold text-slate-500 ${large ? 'text-lg' : 'text-sm'}`}>근거</dt>
                <dd className={`whitespace-pre-wrap text-slate-900 ${text}`}>{value.reason}</dd>
              </div>
            )}
            {value.counter && (
              <div>
                <dt className={`font-semibold text-slate-500 ${large ? 'text-lg' : 'text-sm'}`}>예상 반론과 보완</dt>
                <dd className={`whitespace-pre-wrap text-slate-900 ${text}`}>{value.counter}</dd>
              </div>
            )}
          </dl>
        </div>
      )
    }
    case 'form':
      return (
        <dl className="space-y-2">
          {task.fields.map((f) =>
            value.fields?.[f.key] ? (
              <div key={f.key}>
                <dt className={`font-semibold text-slate-500 ${large ? 'text-lg' : 'text-sm'}`}>{f.label}</dt>
                <dd>
                  <RichAnswerView value={{ text: value.fields[f.key], html: value.fieldsHtml?.[f.key] }} className={`text-slate-900 ${text}`} />
                </dd>
              </div>
            ) : null,
          )}
          <MediaView value={value} large={large} />
        </dl>
      )
    case 'wordcloud':
      return (
        <div className="flex flex-wrap gap-2">
          {value.words.filter((w) => w?.trim()).map((w, i) => (
            <span key={i} className={`rounded-full bg-brand-soft px-4 py-1 font-semibold text-brand-dark ${large ? 'text-3xl' : ''}`}>
              {w}
            </span>
          ))}
        </div>
      )
    case 'board':
      return (
        <div className="space-y-3">
          <RichAnswerView value={value} className={`text-slate-900 ${text}`} />
          <MediaView value={value} large={large} />
        </div>
      )
    case 'poll':
    case 'scale':
    case 'quiz':
      return <p className={`whitespace-pre-wrap text-slate-900 ${text}`}>{summarize(task, value)}</p>
    default:
      return null
  }
}
