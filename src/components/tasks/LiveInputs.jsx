// 멘티미터·카훗식 활동의 학생 입력 (투표·단어 구름·의견 보드·척도·퀴즈)
import { useEffect, useState } from 'react'
import { QUIZ_COLORS, quizScore, toMs } from '../../lessons/quiz.js'
import RichAnswer from './RichAnswer.jsx'
import { MediaInput, usePhotoAdder } from './AnswerMedia.jsx'

const textCls = 'w-full rounded-xl border border-slate-300 bg-white p-3 text-base focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30'

export function PollInput({ task, value, onChange }) {
  const selected = value.selected || []
  const toggle = (id) => onChange({ selected: task.multiple ? (selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]) : [id] })
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {task.options.map((o) => {
        const on = selected.includes(o.id)
        return (
          <button key={o.id} type="button" onClick={() => toggle(o.id)} className={`min-h-[60px] rounded-xl border-2 px-4 text-left text-lg font-semibold transition ${on ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-800'}`}>
            {on ? '✓ ' : ''}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function WordCloudInput({ task, value, onChange }) {
  const n = task.maxWords || 3
  const words = Array.from({ length: n }, (_, i) => value.words?.[i] || '')
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {words.map((w, i) => (
        <input key={i} className={`${textCls} text-center text-lg`} maxLength={20} placeholder={`단어 ${i + 1}`} value={w} onChange={(e) => onChange({ words: words.map((x, k) => (k === i ? e.target.value : x)) })} />
      ))}
    </div>
  )
}

// 의견 보드: 짧은 서술 입력 도구(목록 없음, 200자) + 사진·링크(활동 설정 allowMedia)
export function BoardInput({ task, value, onChange }) {
  const adder = usePhotoAdder(value, onChange)
  return (
    <div className="space-y-3">
      <RichAnswer simple value={value} onChange={(t) => onChange({ ...value, ...t })} maxLength={200} minHeight={80} placeholder={task.placeholder || '한 줄 의견 (200자 이내)'} onFiles={task.allowMedia ? adder.addFiles : undefined} />
      {task.allowMedia && <MediaInput value={value} onChange={onChange} adder={adder} />}
    </div>
  )
}

export function ScaleInput({ task, value, onChange }) {
  const nums = Array.from({ length: (task.max ?? 5) - (task.min ?? 1) + 1 }, (_, i) => (task.min ?? 1) + i)
  return (
    <div>
      <div className="flex gap-2">
        {nums.map((n) => (
          <button key={n} type="button" onClick={() => onChange({ value: n })} className={`min-h-[60px] flex-1 rounded-xl border-2 text-xl font-bold ${value.value === n ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-700'}`}>
            {n}
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-sm text-slate-500">
        <span>{task.minLabel}</span>
        <span>{task.maxLabel}</span>
      </div>
    </div>
  )
}

// 카훗식 퀴즈: 선생님이 시작하면 색깔 버튼으로 답하고, 빨리 맞힐수록 점수가 높다
export function QuizPlay({ task, value, live }) {
  const session = live?.session
  const quiz = session?.quiz?.activityId === task.id ? session.quiz : null
  const run = session?.quizRuns?.[task.id]
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (quiz?.phase !== 'question') return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [quiz?.phase])

  const startMs = run?.startedAt?.toMillis?.()
  const limit = (task.timeLimit || 20) * 1000
  const left = startMs ? Math.max(0, Math.ceil((startMs + limit - now) / 1000)) : task.timeLimit || 20
  const answered = Boolean(value?.choice) && !(startMs && toMs(value.at) != null && toMs(value.at) < startMs - 2000)

  if (!run) return <div className="rounded-2xl bg-slate-100 p-6 text-center text-lg text-slate-600">⚡ 교수님이 퀴즈를 시작하면 여기에 보기가 나타나요</div>

  if (quiz?.phase === 'question' && !answered) {
    if (left <= 0) return <div className="rounded-2xl bg-slate-800 p-6 text-center text-xl font-bold text-white">⏰ 시간 종료!</div>
    return (
      <div>
        <div className="mb-3 flex items-center justify-between">
          <span className="text-slate-600">빨리 맞힐수록 점수가 높아요</span>
          <span className={`rounded-full px-4 py-1 text-2xl font-black tabular-nums text-white ${left <= 5 ? 'bg-red-600' : 'bg-slate-800'}`}>{left}</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {task.options.map((o, i) => (
            <button
              key={o.id}
              type="button"
              onClick={() => live.saveNow({ choice: o.id })}
              className="flex min-h-[110px] items-center gap-3 rounded-2xl px-5 text-left text-xl font-bold text-white shadow-lg active:scale-95"
              style={{ background: QUIZ_COLORS[i % 4].bg }}
            >
              <span className="text-3xl">{QUIZ_COLORS[i % 4].icon}</span>
              {o.label}
            </button>
          ))}
        </div>
      </div>
    )
  }

  if (quiz?.phase === 'question' && answered) return <div className="rounded-2xl bg-slate-800 p-6 text-center text-xl font-bold text-white">✓ 제출 완료! 정답 공개를 기다려요</div>

  // 정답 공개·순위 단계, 또는 지난 퀴즈
  const r = quizScore(task, value, run)
  if (!answered) return <div className="rounded-2xl bg-slate-100 p-6 text-center text-lg text-slate-600">이 문제에는 답하지 않았어요</div>
  if (quiz?.phase !== 'reveal' && quiz?.phase !== 'leaderboard' && session?.quiz?.activityId === task.id) return null
  return (
    <div className={`rounded-2xl p-6 text-center text-white ${r.correct ? 'bg-emerald-600' : 'bg-red-600'}`}>
      <div className="text-3xl font-black">{r.correct ? '⭕ 정답!' : '❌ 아쉬워요'}</div>
      <div className="mt-1 text-xl">+{r.points}점</div>
    </div>
  )
}
