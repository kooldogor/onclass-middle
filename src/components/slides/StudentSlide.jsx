import { useRef, useState } from 'react'
import { saveView } from '../../services/session.js'
import { useReportScroll } from '../../hooks/useSpotScroll.js'
import { memoId, isCover } from '../../lessons/lessonIndex.js'
import TaskInput from '../tasks/TaskInput.jsx'
import { Card } from '../common/ui.jsx'
import SlideCanvas from '../canvas/SlideCanvas.jsx'
import { ScaledStage } from './Stage.jsx'
import GroupAnswerCard from '../groupwork/GroupAnswerCard.jsx'
import GroupBoardEditor from '../groupwork/GroupBoardEditor.jsx'
import { isGroupScope } from '../../lessons/groupWork.js'
import { InkStrokes, NoteBackground } from '../canvas/InkLayer.jsx'
import StudentNotebook from '../notes/StudentNotebook.jsx'
import { hasNote, noteItems } from '../../services/notes.js'

// 학생 태블릿에 보이는 한 단계: 위 = 슬라이드(칠판과 같은 화면 축소판), 아래 = 활동 입력·분석 도구·메모
// viewportH: 편집기 미리보기처럼 태블릿 화면 높이를 흉내 낼 때(px), 없으면 실제 화면 높이
// readOnly: 끝난 수업 다시 보기 — 답·메모는 보이지만 고칠 수 없다
// ctx.me = { uid, name }, ctx.group: 학생 수업 화면만 넣는다 — 모둠 공동 답·모둠 슬라이드 (미리보기에는 없어 안내만)
// ctx.notes = { mine: { 장ID: 필기 문서 }, api(장ID), open, setOpen }: ✍️ 학생 필기 (학생 수업 화면·개발용 화면만)
export default function StudentSlide({ slide, ctx, answers, update, saveNow, viewportH, readOnly = false }) {
  const [big, setBig] = useState(isCover(slide) || !slide.activity)
  const activity = slide.activity
  const taskId = activity?.id
  const shown = slide.showActivityId ? ctx.index.getActivity(slide.showActivityId) : null
  // 📺 교수님이 내 답을 칠판에 띄웠으면: 알려 주고, 내가 스크롤하는 위치를 칠판이 따라가게
  const spot = ctx.session?.spotlight
  const onAir = Boolean(taskId && ctx.me?.uid && spot?.uid === ctx.me.uid && spot.taskId === taskId && !spot.notes)
  const answerRef = useRef(null)
  useReportScroll(answerRef, onAir && !readOnly, (y) => saveView(ctx.session.id, ctx.me.uid, taskId, y).catch(() => {}))

  const notes = ctx.notes
  const note = notes?.mine?.[slide.id]
  const canNote = notes && !slide.groupBoard && (!readOnly || hasNote(note))

  return (
    <>
      {/* 모둠 슬라이드: 위 슬라이드 대신 모둠이 함께 꾸미는 편집기 */}
      {slide.groupBoard && <GroupBoardEditor slide={slide} session={ctx.session} me={ctx.me} group={ctx.group || 0} readOnly={readOnly} />}
      {/* 태블릿 화면을 슬라이드가 다 차지하지 않게 기본은 화면 높이의 40%, 누르면 크게 */}
      {!slide.groupBoard && <div className="relative mx-auto w-full" style={{ maxWidth: big ? undefined : viewportH ? (viewportH * 0.4 * 16) / 9 : 'calc(40vh * 16 / 9)' }}>
        <div className="overflow-hidden rounded-2xl shadow-sm ring-1 ring-slate-200">
          <ScaledStage className="aspect-video w-full">
            <SlideCanvas slide={slide} ctx={{ ...ctx, viewer: 'student' }} />
            {note && <NoteBackground bg={note.bg} />}
            {note && <InkStrokes strokes={noteItems(note)} />}
          </ScaledStage>
        </div>
        <div className="mt-2 flex justify-end gap-2">
          {canNote && (
            <button type="button" onClick={() => notes.setOpen(true)} className="min-h-[40px] rounded-xl bg-brand px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-dark">
              ✍️ {readOnly ? '내 필기 보기' : '필기'}
            </button>
          )}
          <button type="button" onClick={() => setBig((v) => !v)} className="min-h-[40px] rounded-xl bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50">
            {big ? '작게 보기' : '🔍 크게 보기'}
          </button>
        </div>
      </div>}
      {canNote && notes.open && <StudentNotebook slide={slide} ctx={ctx} note={note} api={notes.api(slide.id)} readOnly={readOnly} onClose={() => notes.setOpen(false)} />}

      {isCover(slide) ? (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-center text-emerald-800">✓ 참여 완료! 교수님이 수업을 시작할 때까지 기다려 주세요.</p>
      ) : (
        <>
          {slide.kind === 'share' && (
            <div className="rounded-xl bg-violet-50 px-4 py-3 text-violet-900">
              👥 <b>팀 토론 시간</b> — 각자 쓴 내용을 공유하며 이야기하고, 아래에 정리하세요.
            </div>
          )}
          {/* fieldset disabled: 끝난 수업에서는 입력칸·버튼을 한 번에 막는다 */}
          <fieldset disabled={readOnly} className="min-w-0 space-y-4">
          {activity && (
            <Card className={`border-2 p-4 sm:p-5 ${onAir ? 'border-rose-400 ring-4 ring-rose-200' : 'border-brand/30'}`}>
              {onAir && (
                <div className="mb-3 flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">
                  <span className="relative flex h-3 w-3"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" /><span className="relative inline-flex h-3 w-3 rounded-full bg-rose-500" /></span>
                  📺 내 답이 칠판에 나오는 중 — 스크롤하면 칠판도 같이 움직여요
                </div>
              )}
              <div ref={answerRef}>
              <div className="mb-3 flex items-start gap-2">
                <span className="text-xl">✏️</span>
                <p className="flex-1 text-lg font-semibold leading-snug text-slate-900">{activity.prompt}</p>
              </div>
              {isGroupScope(activity) ? (
                <GroupAnswerCard activity={activity} session={ctx.session} me={ctx.me} group={ctx.group || 0} readOnly={readOnly} />
              ) : (
                <TaskInput task={activity} value={answers[taskId]} onChange={(v) => update(taskId, v)} live={{ session: ctx.session, saveNow: (v) => (saveNow || update)(taskId, v) }} />
              )}
              {shown && answers[shown.id] && (
                <details className="mt-4 rounded-xl bg-slate-50 p-3">
                  <summary className="cursor-pointer font-medium text-slate-700">📄 내가 앞에서 쓴 답 보기</summary>
                  <div className="mt-2">
                    <TaskInput task={shown} value={answers[shown.id]} onChange={(v) => update(shown.id, v)} />
                  </div>
                </details>
              )}
              </div>
            </Card>
          )}
          {/* 모둠별 버전 장의 메모는 기본 장에 모은다 */}
          <MemoCard value={answers[memoId(slide.groupOf || slide.id)]} onChange={(v) => update(memoId(slide.groupOf || slide.id), v)} />
          </fieldset>
        </>
      )}
    </>
  )
}

// 모든 슬라이드에 있는 개인 메모 (선생님도 볼 수 있음)
function MemoCard({ value, onChange }) {
  const text = value?.text || ''
  return (
    <Card className="border border-amber-200 bg-amber-50/60 p-4">
      <label className="block">
        <span className="mb-1 flex flex-wrap items-center gap-2 font-semibold text-amber-900">
          📝 내 메모 <span className="text-xs font-normal text-amber-700">핵심 개념, 질문, 토론 내용 등을 자유롭게 · 교수님도 볼 수 있어요</span>
        </span>
        <textarea
          className="w-full rounded-xl border border-amber-200 bg-white p-3 text-base leading-relaxed focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-200"
          rows={text ? 3 : 2}
          placeholder="자유롭게 메모하세요"
          value={text}
          onChange={(e) => onChange({ text: e.target.value })}
        />
      </label>
    </Card>
  )
}
