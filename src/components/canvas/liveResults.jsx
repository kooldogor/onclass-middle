// 칠판에 실시간으로 모이는 결과 — 투표·단어 구름·의견 보드·척도·카훗 퀴즈
import { useEffect, useState } from 'react'
import { QUIZ_COLORS, leaderboard, quizScore, toMs } from '../../lessons/quiz.js'
import { SERIES } from '../../lib/chartColors.js'
import { groupLabel, groupsOf } from '../../lessons/lessonIndex.js'

const answersOf = (activity, ctx) =>
  (ctx.members || []).map((m) => ({ m, v: ctx.responses?.[m.uid]?.answers?.[activity.id] })).filter((x) => x.v)

// 칠판 결과를 🙈 가릴 수 있는 활동 (퀴즈는 단계로 진행하므로 뺀다)
export const HIDEABLE_TYPES = ['poll', 'wordcloud', 'scale', 'choice', 'short', 'form', 'board', 'decision']
export const LIVE_LABELS = { poll: '📊 투표', scale: '📏 척도', wordcloud: '☁️ 단어 구름', choice: '✅ 선택', short: '✏️ 짧은 답', form: '✏️ 서술', board: '🗒 의견 보드', decision: '🗳 결정' }

export function Hidden({ n }) {
  return (
    <div className="flex h-full flex-col items-center justify-center rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
      <div className="text-6xl">🙈</div>
      <div className="mt-3 text-3xl font-semibold text-slate-600">결과는 잠시 뒤에 공개해요</div>
      <div className="mt-2 text-2xl text-slate-400">{n}명 응답</div>
    </div>
  )
}

export function PollBars({ activity, ctx }) {
  const vals = answersOf(activity, ctx).map((x) => x.v.selected || []).filter((s) => s.length)
  if (ctx.session?.hiddenResults?.[activity.id]) return <Hidden n={vals.length} />
  const counts = activity.options.map((o) => vals.filter((s) => s.includes(o.id)).length)
  const max = Math.max(1, ...counts)
  return (
    <div className="flex h-full flex-col rounded-3xl bg-white px-10 py-6 shadow-sm ring-1 ring-slate-200">
      <div className="mb-2 text-2xl text-slate-500">{vals.length}명 응답</div>
      <div className="flex min-h-0 flex-1 items-end justify-around gap-6">
        {activity.options.map((o, i) => (
          <div key={o.id} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            <div className="mb-1 text-4xl font-black tabular-nums text-slate-900">{counts[i]}</div>
            <div className="w-full rounded-t-xl transition-all duration-700" style={{ height: `${(counts[i] / max) * 75}%`, minHeight: 6, background: SERIES[i % SERIES.length] }} />
            <div className="mt-3 line-clamp-2 text-center text-[24px] font-semibold leading-tight text-slate-800">{o.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

// 단어 구름: 같은 단어(띄어쓰기·대소문자 무시)가 많을수록 크게
export function WordCloud({ activity, ctx }) {
  const hidden = new Set(ctx.session?.hiddenWords?.[activity.id] || [])
  const freq = wordFrequency(activity, ctx).filter((w) => !hidden.has(w.word))
  if (ctx.session?.hiddenResults?.[activity.id]) return <Hidden n={answersOf(activity, ctx).length} />
  if (!freq.length) return <Empty text="학생들이 낸 단어가 여기에 모여요" />
  const max = freq[0].n
  return (
    <div className="flex h-full flex-wrap content-center items-center justify-center gap-x-8 gap-y-2 overflow-hidden rounded-3xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
      {shuffleStable(freq.slice(0, 40)).map((w, i) => (
        <span key={w.word} className="font-black leading-none transition-all" style={{ fontSize: 28 + (w.n / max) * 92, color: SERIES[i % SERIES.length] }}>
          {w.word}
        </span>
      ))}
    </div>
  )
}

export function wordFrequency(activity, ctx) {
  const map = new Map()
  for (const { v } of answersOf(activity, ctx))
    for (const raw of v.words || []) {
      const w = (raw || '').trim().replace(/\s+/g, '').toLowerCase()
      if (w) map.set(w, (map.get(w) || 0) + 1)
    }
  return [...map].map(([word, n]) => ({ word, n })).sort((a, b) => b.n - a.n)
}

// 크기순으로 고른 단어를 섞어 배치 (매번 같은 순서)
function shuffleStable(list) {
  return [...list].sort((a, b) => hash(a.word) - hash(b.word))
}
function hash(s) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0
  return h
}

const NOTE_COLORS = ['#fef3c7', '#dbeafe', '#dcfce7', '#fce7f3', '#ede9fe', '#ffedd5', '#cffafe', '#f1f5f9']

export function BoardWall({ activity, ctx }) {
  const items = answersOf(activity, ctx).filter((x) => x.v.text?.trim())
  if (!items.length) return <Empty text="학생들의 의견이 포스트잇으로 붙어요" />
  const cols = items.length <= 6 ? 3 : items.length <= 12 ? 4 : 5
  const size = items.length <= 6 ? 28 : items.length <= 12 ? 22 : 18
  return (
    <div className="grid h-full auto-rows-min gap-3 overflow-hidden" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {items.map(({ m, v }) => (
        <div key={m.uid} className="rounded-xl p-4 shadow-md" style={{ background: NOTE_COLORS[(Math.max(m.group, 1) - 1) % NOTE_COLORS.length] }}>
          <div className="line-clamp-4 leading-snug text-slate-800" style={{ fontSize: size }}>
            {v.text}
          </div>
          {m.group > 0 && <div className="mt-1 text-base text-slate-500">{groupLabel(m.group)}</div>}
        </div>
      ))}
    </div>
  )
}

export function ScaleChart({ activity, ctx }) {
  const vals = answersOf(activity, ctx).map((x) => x.v.value).filter((v) => v != null)
  if (ctx.session?.hiddenResults?.[activity.id]) return <Hidden n={vals.length} />
  const min = activity.min ?? 1
  const max = activity.max ?? 5
  const nums = Array.from({ length: max - min + 1 }, (_, i) => min + i)
  const counts = nums.map((n) => vals.filter((v) => v === n).length)
  const top = Math.max(1, ...counts)
  const avg = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null
  return (
    <div className="flex h-full flex-col rounded-3xl bg-white px-10 py-6 shadow-sm ring-1 ring-slate-200">
      <div className="flex items-baseline gap-4">
        <span className="text-5xl font-black text-brand-dark">{avg == null ? '-' : avg.toFixed(1)}</span>
        <span className="text-2xl text-slate-500">평균 · {vals.length}명</span>
      </div>
      <div className="mt-4 flex min-h-0 flex-1 items-end gap-4">
        {nums.map((n, i) => (
          <div key={n} className="flex h-full flex-1 flex-col items-center justify-end">
            <div className="mb-1 text-2xl font-bold tabular-nums">{counts[i]}</div>
            <div className="w-full rounded-t-lg bg-brand transition-all duration-700" style={{ height: `${(counts[i] / top) * 70}%`, minHeight: 4 }} />
            <div className="mt-2 text-2xl font-semibold text-slate-700">{n}</div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xl text-slate-500">
        <span>{activity.minLabel}</span>
        <span>{activity.maxLabel}</span>
      </div>
    </div>
  )
}

// 카훗 퀴즈 칠판: 대기 → 문제(카운트다운) → 정답 공개(분포) → 순위
export function QuizStage({ activity, ctx }) {
  const session = ctx.session
  const run = session?.quizRuns?.[activity.id]
  const phase = session?.quiz?.activityId === activity.id ? session.quiz.phase : run ? 'done' : 'ready'
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (phase !== 'question') return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [phase])

  const startMs = toMs(run?.startedAt)
  const limit = (activity.timeLimit || 20) * 1000
  const left = startMs ? Math.max(0, Math.ceil((startMs + limit - now) / 1000)) : activity.timeLimit || 20
  const answers = answersOf(activity, ctx).filter((x) => x.v.choice && !quizScore(activity, x.v, run).stale)

  if (phase === 'leaderboard') return <Leaderboard ctx={ctx} />

  const reveal = phase === 'reveal' || phase === 'done'
  const counts = activity.options.map((o) => answers.filter((x) => x.v.choice === o.id).length)
  const max = Math.max(1, ...counts)
  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex items-center gap-6 rounded-2xl bg-white px-8 py-5 shadow-sm ring-1 ring-slate-200">
        <div className="flex-1 text-[38px] font-bold leading-snug text-slate-900">{activity.prompt}</div>
        {phase === 'question' && <div className={`flex h-28 w-28 shrink-0 items-center justify-center rounded-full text-6xl font-black text-white ${left <= 5 ? 'bg-red-600' : 'bg-violet-700'}`}>{left}</div>}
        {phase !== 'ready' && (
          <div className="shrink-0 text-center">
            <div className="text-5xl font-black tabular-nums">{answers.length}</div>
            <div className="text-xl text-slate-500">명 답함</div>
          </div>
        )}
      </div>
      {phase === 'ready' && <div className="rounded-2xl bg-violet-50 py-3 text-center text-2xl font-semibold text-violet-800">⚡ 발표자 화면에서 [문제 시작]을 누르면 시작해요</div>}
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-4">
        {activity.options.map((o, i) => {
          const correct = (activity.answer || []).includes(o.id)
          const dim = reveal && !correct
          return (
            <div key={o.id} className="relative flex items-center gap-4 overflow-hidden rounded-2xl px-6 text-white shadow-md" style={{ background: QUIZ_COLORS[i % 4].bg, opacity: dim ? 0.35 : 1 }}>
              {reveal && <div className="absolute inset-y-0 left-0 bg-black/20" style={{ width: `${(counts[i] / max) * 100}%` }} />}
              <span className="relative text-5xl">{QUIZ_COLORS[i % 4].icon}</span>
              <span className="relative flex-1 text-[30px] font-bold leading-tight">{o.label}</span>
              {reveal && (
                <span className="relative text-4xl font-black tabular-nums">
                  {correct && '✓ '}
                  {counts[i]}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Leaderboard({ ctx }) {
  const { people, groups, quizCount } = leaderboard(ctx.index, ctx.session, ctx.members || [], ctx.responses || {})
  const top = people.slice(0, 5)
  const medal = ['🥇', '🥈', '🥉', '4', '5']
  return (
    <div className={`grid h-full gap-6 ${groupsOf(ctx.session).length ? 'grid-cols-[1.4fr_1fr]' : 'grid-cols-1'}`}>
      <div className="flex flex-col rounded-3xl bg-gradient-to-b from-violet-700 to-indigo-800 p-8 text-white shadow-lg">
        <div className="mb-4 text-3xl font-bold">🏆 순위 · 퀴즈 {quizCount}문제</div>
        <div className="space-y-3">
          {top.map((p, i) => (
            <div key={p.uid} className="flex items-center gap-4 rounded-2xl bg-white/15 px-5 py-3">
              <span className="w-12 text-center text-3xl font-black">{medal[i]}</span>
              <span className="flex-1 text-3xl font-bold">{p.name}</span>
              <span className="text-xl opacity-80">{groupLabel(p.group)}</span>
              <span className="w-32 text-right text-3xl font-black tabular-nums">{p.total}</span>
            </div>
          ))}
          {!top.length && <div className="text-2xl opacity-80">아직 점수가 없어요</div>}
        </div>
      </div>
      {groupsOf(ctx.session).length > 0 && <div className="flex flex-col rounded-3xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
        <div className="mb-4 text-3xl font-bold text-slate-900">👥 팀별 평균</div>
        <div className="space-y-2">
          {groups.map((g, i) => (
            <div key={g.group} className="flex items-center gap-3 text-2xl">
              <span className="w-10 font-black text-slate-400">{i + 1}</span>
              <span className="flex-1 font-semibold text-slate-800">{g.group}팀</span>
              <span className="font-bold tabular-nums">{g.avg}</span>
            </div>
          ))}
        </div>
      </div>}
    </div>
  )
}

function Empty({ text }) {
  return <div className="flex h-full items-center justify-center rounded-3xl border-4 border-dashed border-slate-300 px-10 text-center text-3xl text-slate-400">{text}</div>
}
