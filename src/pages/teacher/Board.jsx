import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSessionLive } from '../../hooks/useSessionLive.js'
import { setSpotlight } from '../../services/session.js'
import { isAnswered, summarize } from '../../lesson/tasks.js'
import { useSessionLesson } from '../../hooks/useSessionLesson.js'
import { currentIndexOf, groupLabel, groupsOf, isCover, memoId } from '../../lessons/lessonIndex.js'
import AnswerView from '../../components/tasks/AnswerView.jsx'
import { answerContrib, groupAnswerValue, groupDocId, isGroupScope } from '../../lessons/groupWork.js'
import { Button, Spinner } from '../../components/common/ui.jsx'

// 과제별 전체 응답 모아보기 (모둠별 열). 인쇄·CSV 내보내기 지원.
export default function Board() {
  const { sessionId } = useParams()
  const { session, members, responses, groupWork } = useSessionLive(sessionId)
  const [taskId, setTaskId] = useState(null)
  const { index: lessonIndex } = useSessionLesson(sessionId, session)

  if (session === undefined || (session && !lessonIndex)) return <Spinner />
  if (!session) return <p className="p-8">수업을 찾을 수 없어요.</p>

  const getTask = lessonIndex.getActivity
  const TASK_IDS = lessonIndex.activityIds
  const MEMO_IDS = lessonIndex.memoIds
  const current = lessonIndex.slides[currentIndexOf(session, lessonIndex)]
  const tid = taskId || lessonIndex.shownActivityId(current) || (current && !isCover(current) ? memoId(current.id) : TASK_IDS[0] || MEMO_IDS[0])
  const task = getTask(tid) || { type: 'short', prompt: '' }
  // 모둠 없는 수업은 '참여 학생' 한 덩어리 (모둠 0), 모둠 수업에서 아직 모둠이 없는 학생은 맨 끝 '모둠 미정'
  const hasGroups = groupsOf(session).length > 0
  const groups = hasGroups ? [...groupsOf(session), ...(members.some((m) => !m.group) ? [0] : [])] : [0]
  const done = members.filter((m) => isAnswered(task, responses[m.uid]?.answers?.[tid])).length

  const exportCSV = () => {
    const esc = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`
    const head = ['모둠', '학년·반·번호', '이름', ...TASK_IDS.map((id) => lessonIndex.titleOf(id)), '슬라이드 메모']
    const memos = (uid) =>
      MEMO_IDS.map((id) => [lessonIndex.titleOf(id).replace('📝 ', ''), responses[uid]?.answers?.[id]?.text?.trim()])
        .filter(([, t]) => t)
        .map(([title, t]) => `[${title}] ${t}`)
        .join('\n')
    const lines = [...members]
      .sort((a, b) => a.group - b.group || String(a.studentNo).localeCompare(String(b.studentNo)))
      .map((m) => [m.group, m.studentNo, m.name, ...TASK_IDS.map((id) => summarize(getTask(id), responses[m.uid]?.answers?.[id])), memos(m.uid)].map(esc).join(','))
    const blob = new Blob(['﻿' + [head.map(esc).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${session.classLabel}_${session.lessonTitle || '수업'}_응답.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="min-h-full p-4">
      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <Link to="/t" className="text-sm text-slate-500">
          ← 목록
        </Link>
        <h1 className="text-xl font-bold text-brand-dark">{session.classLabel} · 응답 모아보기</h1>
        <select className="min-h-[44px] rounded-lg border border-slate-300 px-3" value={tid} onChange={(e) => setTaskId(e.target.value)}>
          <optgroup label="과제">
            {TASK_IDS.map((id) => (
              <option key={id} value={id}>
                {lessonIndex.titleOf(id)}
              </option>
            ))}
          </optgroup>
          <optgroup label="슬라이드 메모">
            {MEMO_IDS.map((id) => (
              <option key={id} value={id}>
                {lessonIndex.titleOf(id)}
              </option>
            ))}
          </optgroup>
        </select>
        <span className="text-slate-600">
          작성 {done} / {members.length}
        </span>
        <div className="flex-1" />
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          🖨 인쇄
        </Button>
        <Button variant="soft" size="sm" onClick={exportCSV}>
          ⬇ 전체 응답 CSV
        </Button>
      </div>
      <p className="mb-4 rounded-lg bg-white px-4 py-3 text-slate-700 ring-1 ring-slate-200">✏️ {task.prompt}</p>

      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(groups.length, 4)}, minmax(0, 1fr))` }}>
        {groups.map((g) => (
          <section key={g} className={hasGroups ? 'space-y-2' : 'grid gap-2 sm:grid-cols-2 lg:grid-cols-3'}>
            <h2 className={`rounded-lg px-3 py-2 font-bold text-white ${g || !hasGroups ? 'bg-brand' : 'bg-slate-400'} ${hasGroups ? '' : 'col-span-full'}`}>{groupLabel(g) || (hasGroups ? '모둠 미정' : `참여 학생 ${members.length}명`)}</h2>
            {isGroupScope(task) && (g > 0 || !hasGroups) && (() => {
              // 모둠 공동 답: 모둠 칸 맨 위에 한 개
              const gdoc = groupWork.answers[groupDocId(tid, session.groupPart, g)]
              return (
                <article className={`break-inside-avoid rounded-xl bg-violet-50 p-3 ring-2 ring-violet-200 ${hasGroups ? '' : 'col-span-full'}`}>
                  <div className="mb-2 flex items-center gap-2">
                    <span className="font-semibold text-violet-800">👥 모둠 공동 답</span>
                    <span className="text-xs text-slate-500">{answerContrib(gdoc).map((c) => c.name).join(', ')}</span>
                    <div className="flex-1" />
                    <button className="no-print rounded px-2 py-1 text-sm hover:bg-slate-100" title="칠판에 띄우기" onClick={() => setSpotlight(sessionId, { group: g, groupPart: session.groupPart || 0, taskId: tid })}>
                      📺
                    </button>
                  </div>
                  <AnswerView task={task} value={groupAnswerValue(gdoc)} />
                </article>
              )
            })()}
            {members
              .filter((m) => m.group === g)
              .map((m) => (
                <article key={m.uid} className="break-inside-avoid rounded-xl bg-white p-3 ring-1 ring-slate-200">
                  <div className="mb-2 flex items-center gap-2">
                    <span className="font-semibold">{m.name}</span>
                    <span className="text-xs text-slate-400">{m.studentNo}</span>
                    {session.reps?.[g] === m.uid && <span className="rounded bg-amber-100 px-1.5 text-xs text-amber-800">대표</span>}
                    <div className="flex-1" />
                    <button className="no-print rounded px-2 py-1 text-sm hover:bg-slate-100" title="칠판에 띄우기" onClick={() => setSpotlight(sessionId, { uid: m.uid, taskId: tid })}>
                      📺
                    </button>
                  </div>
                  <AnswerView task={task} value={responses[m.uid]?.answers?.[tid]} />
                </article>
              ))}
          </section>
        ))}
      </div>
    </div>
  )
}
