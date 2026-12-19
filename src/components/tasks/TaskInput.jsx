import { BoardInput, PollInput, QuizPlay, ScaleInput, WordCloudInput } from './LiveInputs.jsx'
import { Button } from '../common/ui.jsx'
import { MediaInput, usePhotoAdder } from './AnswerMedia.jsx'
import RichAnswer from './RichAnswer.jsx'

// 학생 답안 입력. value는 과제 type별 형태(tasks.js 참고), onChange(newValue)로 바뀐 전체 값을 넘긴다.
export default function TaskInput({ task, value, onChange, live }) {
  const v = value || {}
  switch (task.type) {
    case 'short':
      return <ShortAnswer task={task} value={v} onChange={onChange} />
    case 'choice':
      return <Choice task={task} value={v} onChange={onChange} />
    case 'order':
      return <OrderCards task={task} value={v} onChange={onChange} />
    case 'decision':
      return <Decision task={task} value={v} onChange={onChange} />
    case 'form':
      return <Form task={task} value={v} onChange={onChange} />
    case 'poll':
      return <PollInput task={task} value={v} onChange={onChange} />
    case 'wordcloud':
      return <WordCloudInput task={task} value={v} onChange={onChange} />
    case 'board':
      return <BoardInput task={task} value={v} onChange={onChange} />
    case 'scale':
      return <ScaleInput task={task} value={v} onChange={onChange} />
    case 'quiz':
      return <QuizPlay task={task} value={value} live={live} />
    default:
      return null
  }
}

const textareaCls = 'w-full rounded-xl border border-slate-300 bg-white p-3 text-base leading-relaxed focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30'

function ShortAnswer({ task, value, onChange }) {
  const adder = usePhotoAdder(value, onChange)
  return (
    <div className="space-y-3">
      <RichAnswer value={value} onChange={(t) => onChange({ ...value, ...t })} placeholder={task.placeholder} minHeight={140} onFiles={task.allowMedia ? adder.addFiles : undefined} />
      {task.allowMedia && <MediaInput value={value} onChange={onChange} adder={adder} />}
    </div>
  )
}

function Choice({ task, value, onChange }) {
  const selected = value.selected || []
  const toggle = (id) => {
    const next = task.multiple ? (selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]) : [id]
    onChange({ ...value, selected: next })
  }
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {task.options.map((o) => {
        const on = selected.includes(o.id)
        return (
          <button key={o.id} type="button" onClick={() => toggle(o.id)} className={`flex min-h-[56px] items-start gap-3 rounded-xl border-2 p-3 text-left transition ${on ? 'border-brand bg-brand-soft' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
            <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-sm font-bold ${on ? 'bg-brand text-white' : 'bg-slate-100 text-slate-500'}`}>{on ? '✓' : o.id.toUpperCase()}</span>
            <span className="text-slate-800">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

function OrderCards({ task, value, onChange }) {
  const order = value.order || task.shuffled
  const move = (i, d) => {
    const j = i + d
    if (j < 0 || j >= order.length) return
    const next = [...order]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange({ order: next, touched: true })
  }
  return (
    <ol className="space-y-2">
      {order.map((id, i) => {
        const card = task.cards.find((c) => c.id === id)
        return (
          <li key={id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2 pl-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand font-bold text-white">{i + 1}</span>
            <div className="flex-1">
              <div className="font-semibold text-slate-900">{card.label}</div>
              <div className="text-sm text-slate-500">{card.desc}</div>
            </div>
            <Button variant="soft" size="sm" aria-label="위로" disabled={i === 0} onClick={() => move(i, -1)}>
              ▲
            </Button>
            <Button variant="soft" size="sm" aria-label="아래로" disabled={i === order.length - 1} onClick={() => move(i, 1)}>
              ▼
            </Button>
          </li>
        )
      })}
    </ol>
  )
}

function Decision({ task, value, onChange }) {
  return (
    <div className="space-y-3">
      <div className="font-semibold text-slate-800">🗳 {task.question}</div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {task.options.map((o) => {
          const on = value.choice === o.id
          return (
            <button key={o.id} type="button" onClick={() => onChange({ ...value, choice: o.id })} className={`min-h-[64px] rounded-xl border-2 p-3 text-left transition ${on ? 'border-brand bg-brand-soft' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
              <div className={`font-semibold ${on ? 'text-brand-dark' : 'text-slate-900'}`}>{o.label}</div>
              <div className="text-sm text-slate-500">{o.desc}</div>
            </button>
          )
        })}
      </div>
      <label className="block">
        <span className="mb-1 block font-semibold text-slate-800">{task.reasonLabel || '근거'}</span>
        <textarea className={textareaCls} rows={3} placeholder={task.reasonPlaceholder} value={value.reason || ''} onChange={(e) => onChange({ ...value, reason: e.target.value })} />
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold text-slate-800">{task.counterLabel || '예상되는 반론 또는 보완 방안'}</span>
        <textarea className={textareaCls} rows={2} placeholder={task.counterPlaceholder} value={value.counter || ''} onChange={(e) => onChange({ ...value, counter: e.target.value })} />
      </label>
    </div>
  )
}

// 여러 칸 서술: 칸마다 서술 입력 도구 — 평문은 fields[칸], 꾸밈 글은 fieldsHtml[칸]
function Form({ task, value, onChange }) {
  const fields = value.fields || {}
  const fieldsHtml = value.fieldsHtml || {}
  const adder = usePhotoAdder(value, onChange)
  return (
    <div className="space-y-3">
      {task.link && (
        <a href={task.link.href} target="_blank" rel="noopener noreferrer" className="flex min-h-[56px] items-center justify-center gap-2 rounded-xl bg-accent px-4 text-lg font-semibold text-white">
          🔗 {task.link.label}
        </a>
      )}
      {task.fields.map((f) => (
        <div key={f.key}>
          <span className="mb-1 block font-semibold text-slate-800">{f.label}</span>
          <RichAnswer
            value={{ text: fields[f.key] || '', html: fieldsHtml[f.key] }}
            onChange={(t) => onChange({ ...value, fields: { ...fields, [f.key]: t.text }, fieldsHtml: { ...fieldsHtml, [f.key]: t.html } })}
            placeholder={f.placeholder}
            minHeight={72}
            onFiles={task.allowMedia ? adder.addFiles : undefined}
          />
        </div>
      ))}
      {task.allowMedia && <MediaInput value={value} onChange={onChange} adder={adder} />}
    </div>
  )
}
