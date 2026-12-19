// 활동 결과 위젯 — 캔버스의 result 요소가 그리는 실시간 화면 (칠판·발표자용)
import { groupLabel, groupsOf, roleForGroup } from '../../lessons/lessonIndex.js'
import { isAnswered, summarize } from '../../lesson/tasks.js'
import { groupAnswerValue, groupDocId, isGroupScope } from '../../lessons/groupWork.js'
import { BoardWall, HIDEABLE_TYPES, Hidden, PollBars, QuizStage, ScaleChart, WordCloud } from './liveResults.jsx'
import Blocks from '../slides/Blocks.jsx'
import { JoinQR } from '../slides/Stage.jsx'

export function ResultView({ kind, element, slide, ctx }) {
  const activityId = element.content.activityId || ctx.index.shownActivityId(slide)
  const activity = activityId ? ctx.index.getActivity(activityId) : null
  switch (kind) {
    case 'progress':
      return <Progress activity={slide.activity} ctx={ctx} />
    case 'prompt':
      return slide.activity ? <Prompt activity={slide.activity} /> : null
    case 'tally':
      return activity?.options ? <Tally activity={activity} ctx={ctx} /> : null
    case 'shareBoard':
      return <ShareBoard slide={slide} activity={activity} blocks={element.content.blocks || []} ctx={ctx} />
    case 'auto':
      return activity ? <AutoResult activity={activity} ctx={ctx} /> : <EmptyResult text="이 슬라이드에 활동을 넣으면 실시간 결과가 여기에 나타납니다" />
    default:
      return null
  }
}

function EmptyResult({ text }) {
  return <div className="flex h-full items-center justify-center rounded-3xl border-4 border-dashed border-slate-300 px-10 text-center text-3xl text-slate-400">{text}</div>
}

// 활동 유형에 맞는 실시간 결과를 고른다
function AutoResult({ activity, ctx }) {
  if (ctx.session?.hiddenResults?.[activity.id] && HIDEABLE_TYPES.includes(activity.type)) {
    const n = (ctx.members || []).filter((m) => isAnswered(activity, ctx.responses?.[m.uid]?.answers?.[activity.id])).length
    return <Hidden n={n} />
  }
  if (activity.type === 'decision') return <Tally activity={activity} ctx={ctx} />
  if (activity.type === 'choice') return <ChoiceBars activity={activity} ctx={ctx} />
  if (activity.type === 'poll') return <PollBars activity={activity} ctx={ctx} />
  if (activity.type === 'wordcloud') return <WordCloud activity={activity} ctx={ctx} />
  if (activity.type === 'board') return <BoardWall activity={activity} ctx={ctx} />
  if (activity.type === 'scale') return <ScaleChart activity={activity} ctx={ctx} />
  if (activity.type === 'quiz') return <QuizStage activity={activity} ctx={ctx} />
  if (activity.type === 'short' || activity.type === 'form') return <AnswerWall activity={activity} ctx={ctx} />
  return <EmptyResult text="학생 답은 발표자 화면에서 골라 📺로 띄우세요" />
}

// 선택형: 보기별 인원 (정답은 초록)
function ChoiceBars({ activity, ctx }) {
  const { members = [], responses = {} } = ctx
  const values = members.map((m) => responses[m.uid]?.answers?.[activity.id]?.selected).filter((v) => v?.length)
  const total = values.length
  return (
    <div className="flex h-full flex-col justify-center gap-3 rounded-3xl bg-white px-10 py-6 shadow-sm ring-1 ring-slate-200">
      <div className="text-2xl text-slate-500">{total}명 응답</div>
      {activity.options.map((o) => {
        const n = values.filter((v) => v.includes(o.id)).length
        const correct = activity.answer?.includes(o.id)
        return (
          <div key={o.id} className="flex items-center gap-4">
            <div className="w-[480px] shrink-0 truncate text-[24px] font-semibold text-slate-800">{o.label}</div>
            <div className="h-9 flex-1 overflow-hidden rounded-r-lg bg-slate-100">
              <div className={`h-full rounded-r-lg transition-all duration-500 ${correct && ctx.session?.revealAnswers ? 'bg-emerald-500' : 'bg-brand'}`} style={{ width: total ? `${(n / total) * 100}%` : 0 }} />
            </div>
            <div className="w-20 text-right text-2xl font-bold tabular-nums">{n}</div>
          </div>
        )
      })}
    </div>
  )
}

// 서술형: 최근 답을 카드로 (이름 대신 모둠만)
// 모둠 공동 답: 모둠마다 카드 하나 (함께 쓴 사람 수)
function GroupAnswerWall({ activity, ctx }) {
  const gs = groupsOf(ctx.session)
  const items = (gs.length ? gs : [0])
    .map((g) => {
      const doc = ctx.groupWork?.answers?.[groupDocId(activity.id, ctx.session?.groupPart, g)]
      return { g, doc, value: groupAnswerValue(doc) }
    })
    .filter((x) => x.value && isAnswered(activity, x.value))
  if (!items.length) return <EmptyResult text="팀마다 함께 작성한 답이 여기에 모입니다" />
  return (
    <div className="grid h-full auto-rows-min grid-cols-3 gap-4 overflow-hidden">
      {items.map(({ g, doc, value }) => (
        <div key={g} className="rounded-2xl bg-violet-50 p-4 shadow-sm ring-2 ring-violet-200">
          <div className="mb-1 text-lg font-bold text-violet-800">👥 {groupLabel(g) || '전체'}</div>
          {value.photos?.[0] && <img src={value.photos[0].src} alt="" className="mb-2 h-28 w-full rounded-xl object-cover" />}
          <div className="line-clamp-4 text-[22px] leading-snug text-slate-800">{summarize(activity, value)}</div>
          <div className="mt-1 text-base text-slate-400">{Object.keys(doc.contrib || {}).length}명이 함께 씀</div>
        </div>
      ))}
    </div>
  )
}

function AnswerWall({ activity, ctx }) {
  if (isGroupScope(activity)) return <GroupAnswerWall activity={activity} ctx={ctx} />
  const { members = [], responses = {} } = ctx
  const items = members
    .map((m) => ({ m, v: responses[m.uid]?.answers?.[activity.id] }))
    .filter((x) => isAnswered(activity, x.v))
    .map((x) => ({ ...x, text: summarize(activity, x.v) }))
    .slice(-12)
  if (!items.length) return <EmptyResult text="학생들의 답이 여기에 모입니다" />
  return (
    <div className="grid h-full auto-rows-min grid-cols-3 gap-4 overflow-hidden">
      {items.map(({ m, v, text }) => (
        <div key={m.uid} className="rounded-2xl bg-amber-50 p-4 shadow-sm ring-1 ring-amber-200">
          {v.photos?.[0] && <img src={v.photos[0].src} alt="" className="mb-2 h-32 w-full rounded-xl object-cover" />}
          <div className="line-clamp-3 text-[22px] leading-snug text-slate-800">{(v.text || '').trim() || text}</div>
          {(v.photos?.length > 0 || v.links?.length > 0) && (
            <div className="mt-1 text-lg text-slate-500">{[v.photos?.length && `📷 ${v.photos.length}`, v.links?.length && `🔗 ${v.links.length}`].filter(Boolean).join('  ')}</div>
          )}
          <div className="mt-1 text-base text-slate-400">{groupLabel(m.group)}</div>
        </div>
      ))}
    </div>
  )
}

function Progress({ activity, ctx }) {
  if (!activity) return null
  const { members = [], responses = {} } = ctx
  const answered = members.filter((m) => isAnswered(activity, responses[m.uid]?.answers?.[activity.id])).length
  return (
    <div className="flex h-full flex-col items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
      <div className="text-xl text-slate-500">작성</div>
      <div className="text-4xl font-bold tabular-nums">
        {answered}
        <span className="text-2xl text-slate-400"> / {members.length}</span>
      </div>
    </div>
  )
}

function Prompt({ activity }) {
  return <p className="flex h-full items-center rounded-2xl bg-white px-8 text-[32px] font-semibold leading-snug text-slate-800 shadow-sm ring-1 ring-slate-200">✏️ {activity.prompt}</p>
}

// 참여 QR 카드
export function QrCard({ ctx }) {
  const code = ctx.session?.code
  return (
    <div className="flex h-full flex-col items-center justify-center overflow-hidden rounded-3xl bg-white p-6 shadow-lg ring-1 ring-slate-200">
      {code ? (
        <>
          <JoinQR code={code} size={232} />
          <div className="mt-3 text-center text-xl text-slate-500">QR을 스캔하거나 참여 코드를 입력하세요</div>
          <div className="mt-1.5 font-mono text-6xl font-black tracking-[0.2em] text-brand-dark">{code}</div>
          <div className="mt-1.5 text-lg text-slate-400">{window.location.host}/join</div>
          <div className="mt-2 text-xl font-semibold text-emerald-600">참여 {ctx.members?.length ?? 0}명</div>
        </>
      ) : (
        <div className="text-center text-2xl text-slate-400">수업을 열면 참여 QR이 여기에 나타납니다</div>
      )}
    </div>
  )
}

// 모둠 토론: 모둠별 대표 학생의 응답을 나란히
function ShareBoard({ slide, activity, blocks, ctx }) {
  const { session, members = [], responses = {}, index } = ctx
  const activityId = activity?.id
  const groups = groupsOf(session)
  const hasReps = groups.some((g) => session?.reps?.[g])
  if (!hasReps) {
    return (
      <div className="grid h-full grid-cols-[1fr_1fr] gap-10">
        <Blocks blocks={blocks} large />
        {activity?.type === 'decision' ? (
          <Tally activity={activity} ctx={ctx} compact />
        ) : (
          <div className="flex items-center justify-center rounded-3xl border-4 border-dashed border-slate-300 text-center text-3xl text-slate-400">
            {groups.length ? (
              <>
                발표자 화면에서 팀 대표를 정하면
                <br />
                여기에 팀별 응답이 나타납니다
              </>
            ) : (
              '팀 없는 수업이에요 · 발표자 화면에서 학생 답을 스크린에 띄워 보세요'
            )}
          </div>
        )}
      </div>
    )
  }
  const cols = groups.length <= 4 ? 'grid-cols-2' : groups.length <= 6 ? 'grid-cols-3' : 'grid-cols-4'
  return (
    <div className={`grid h-full ${cols} auto-rows-fr gap-5`}>
      {groups.map((g) => {
        const uid = session.reps?.[g]
        const m = members.find((x) => x.uid === uid)
        const value = activityId ? responses[uid]?.answers?.[activityId] : null
        const role = index.usesRoles(slide) ? roleForGroup(index.roles, g, session.roleOverrides) : null
        return (
          <div key={g} className="flex min-h-0 flex-col overflow-hidden rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="mb-2 flex items-center gap-3">
              <span className="rounded-lg bg-brand px-3 py-1 text-2xl font-bold text-white">{g}팀</span>
              {role && (
                <span className="text-2xl font-semibold" style={{ color: role.color }}>
                  {role.icon} {role.label}
                </span>
              )}
              <span className="text-xl text-slate-500">{m ? m.name : '대표 미지정'}</span>
            </div>
            {m && (
              <div className="min-h-0 flex-1">
                <p className={`overflow-hidden text-[22px] leading-snug text-slate-800 ${groups.length <= 4 ? 'line-clamp-6' : 'line-clamp-4'}`}>{(activity && summarize(activity, value)) || '아직 작성하지 않았어요.'}</p>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// 의사결정 과제: 선택지별 인원을 실시간 막대로 (우리 반의 결정)
export function Tally({ activity, ctx, compact = false }) {
  const { members = [], responses = {} } = ctx
  const values = members.map((m) => ({ m, v: responses[m.uid]?.answers?.[activity.id] })).filter((x) => x.v?.choice)
  const counts = activity.options.map((o) => ({ ...o, n: values.filter((x) => x.v.choice === o.id).length }))
  const total = values.length
  const top = [...counts].sort((a, b) => b.n - a.n)[0]
  const quotes = top?.n ? values.filter((x) => x.v.choice === top.id && x.v.reason?.trim()).slice(-2) : []
  return (
    <div className={`flex h-full flex-col rounded-3xl bg-white shadow-sm ring-1 ring-slate-200 ${compact ? 'p-6' : 'px-8 py-6'}`}>
      <div className="mb-3 flex items-baseline gap-3">
        <span className="text-3xl font-bold text-slate-900">🗳 전체 결정 집계</span>
        <span className="text-2xl text-slate-500">{total}명 참여</span>
      </div>
      {!compact && activity.question && <p className="-mt-2 mb-4 text-2xl text-slate-600">{activity.question}</p>}
      <div className="space-y-2">
        {counts.map((o) => (
          <div key={o.id} className="flex items-center gap-4">
            <div className={`shrink-0 truncate font-semibold text-slate-800 ${compact ? 'w-64 text-xl' : 'w-[400px] text-[22px]'}`}>{o.label}</div>
            <div className="h-8 flex-1 overflow-hidden rounded-r-lg bg-slate-100">
              <div className="h-full rounded-r-lg bg-brand transition-all duration-500" style={{ width: total ? `${(o.n / total) * 100}%` : 0 }} />
            </div>
            <div className="w-24 text-right text-2xl font-bold tabular-nums text-slate-900">{o.n}명</div>
          </div>
        ))}
      </div>
      {!compact && quotes.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-4">
          {quotes.map(({ m, v }) => (
            <blockquote key={m.uid} className="rounded-2xl bg-brand-soft px-4 py-3 text-xl leading-snug text-slate-800">
              “{v.reason}”<span className="mt-1 block text-base text-slate-500">— {groupLabel(m.group)} {m.name}</span>
            </blockquote>
          ))}
        </div>
      )}
    </div>
  )
}
