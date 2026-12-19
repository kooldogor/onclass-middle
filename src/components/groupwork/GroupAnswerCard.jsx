// 모둠 공동 서술형 (활동 설정 '응답: 모둠') — 모둠원이 동시에 각자 '내 칸'을 쓰고, 모둠 답은 모둠원 칸을 이름과 함께 이어 붙인 것
// 칸이 사람마다 따로 저장되므로(parts.{uid}) 여럿이 한꺼번에 써도 서로 덮지 않는다.
// 아래에 다른 모둠원 칸이 실시간으로 보여 서로 읽으며 이어 쓴다. 교사 화면·칠판에는 합친 답(groupAnswerValue)이 나온다.
import { useEffect, useRef, useState } from 'react'
import { saveGroupPart, subscribeGroupDoc } from '../../services/groupWork.js'
import { answerContrib, answerParts, groupAnswerValue, groupDocId } from '../../lessons/groupWork.js'
import { groupLabel } from '../../lessons/lessonIndex.js'
import { isAnswered, summarize } from '../../lesson/tasks.js'
import TaskInput from '../tasks/TaskInput.jsx'
import AnswerView from '../tasks/AnswerView.jsx'

const timeOf = (ms) => (ms ? new Date(ms).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) : '')

export default function GroupAnswerCard({ activity, session, me, group, readOnly = false }) {
  const id = groupDocId(activity.id, session?.groupPart, group)
  const [doc, setDoc] = useState(undefined)
  const [draft, setDraft] = useState(null) // 내 칸 (처음 불러온 뒤로는 내 화면 값이 기준)
  const [status, setStatus] = useState('') // '' | 'saving' | 'saved' | 'error'
  const timer = useRef(null)
  const pending = useRef(null)
  const first = useRef(null)
  const ready = Boolean(me && session?.id && (group || !session?.groupCount))

  useEffect(() => (ready ? subscribeGroupDoc(session.id, 'groupAnswers', id, setDoc) : undefined), [ready, session?.id, id])
  // 내 칸은 처음 한 번만 서버 값으로 채운다 (쓰는 중에 들어온 내 저장 결과로 글이 되돌아가지 않게)
  useEffect(() => {
    if (doc === undefined || draft != null || !me) return
    const mine = doc?.parts?.[me.uid]
    first.current = mine?.first || null
    setDraft(mine?.value || {})
  }, [doc, me?.uid])

  const latest = useRef({})
  latest.current = { session, id, me, activity, group }
  const flush = () => {
    clearTimeout(timer.current)
    const v = pending.current
    pending.current = null
    if (!v) return
    const { session: s, id: docId, me: who, activity: act, group: g } = latest.current
    first.current ||= Date.now()
    setStatus('saving')
    return saveGroupPart(s.id, docId, who, { activityId: act.id, groupPart: s.groupPart || 0, group: g }, v, summarize(act, v).length, first.current)
      .then(() => setStatus('saved'))
      .catch((e) => {
        console.error('모둠 답 저장 실패', e)
        setStatus('error')
      })
  }
  useEffect(() => () => flush(), [])

  if (!me) return <p className="rounded-xl bg-violet-50 px-4 py-3 text-violet-900">👥 팀 공동 답 — 수업 중에는 팀원이 동시에 각자 칸을 쓰고, 팀 답으로 모아 보여 줘요</p>
  if (!ready) return <p className="rounded-xl bg-amber-50 px-4 py-3 text-amber-900">👥 팀 공동 답이에요 · 먼저 내 팀을 골라 주세요</p>
  if (doc === undefined || (!readOnly && draft == null)) return <div className="h-24 animate-pulse rounded-xl bg-slate-100" />

  const change = (v) => {
    first.current ||= Date.now() // 모둠 답에서의 순서 = 처음 쓰기 시작한 때
    setDraft(v)
    pending.current = v
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, 700)
  }
  const others = answerParts(doc).filter((p) => p.uid !== me.uid && isAnswered(activity, p.value))
  const contrib = answerContrib(doc)

  if (readOnly) {
    const value = groupAnswerValue(doc)
    return (
      <div className="space-y-2">
        <div className="rounded-xl bg-violet-50 px-3 py-2 text-sm font-bold text-violet-900">👥 {groupLabel(group) || '전체'} 공동 답</div>
        {value ? (
          <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
            <AnswerView task={activity} value={value} />
          </div>
        ) : (
          <p className="rounded-xl bg-white p-3 text-slate-400 ring-1 ring-slate-200">아직 아무도 쓰지 않았어요.</p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-violet-50 px-3 py-2 text-sm text-violet-900">
        <span className="font-bold">👥 {groupLabel(group) || '전체'} 공동 답</span>
        <span className="flex-1">팀원이 동시에 각자 칸을 써요 · 팀원 칸이 모여 팀 답이 돼요</span>
        <span className="text-xs text-violet-700">{status === 'saving' ? '저장 중…' : status === 'saved' ? '✓ 저장됨' : status === 'error' ? '⚠️ 저장 실패 — 다시 써 보세요' : ''}</span>
      </div>
      <div className="rounded-xl p-1 ring-2 ring-violet-300">
        <div className="px-2 pb-1 pt-1 text-sm font-semibold text-violet-800">✍️ 내 칸 ({me.name})</div>
        <TaskInput task={activity} value={draft} onChange={change} />
      </div>
      {doc?.value && (
        <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
          <div className="mb-1 text-xs font-semibold text-slate-500">📌 먼저 함께 쓴 답</div>
          <AnswerView task={activity} value={doc.value} />
        </div>
      )}
      {others.length > 0 ? (
        <div className="space-y-2">
          <div className="text-sm font-semibold text-slate-600">👥 팀원 칸 (실시간)</div>
          {others.map((p) => (
            <div key={p.uid} className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
              <div className="mb-1 text-xs font-semibold text-violet-800">
                {p.name} <span className="font-normal text-slate-400">{timeOf(p.at)}</span>
              </div>
              <AnswerView task={activity} value={p.value} />
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-400">아직 다른 팀원이 쓴 칸이 없어요.</p>
      )}
      {contrib.length > 0 && (
        <div className="text-xs text-slate-500">
          <span className="font-semibold text-slate-600">작성 기록 · </span>
          {contrib.map((c) => `${c.name} ${c.saves}번(${timeOf(c.at)})`).join(' · ')}
        </div>
      )}
    </div>
  )
}
