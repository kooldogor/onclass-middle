import { useState } from 'react'
import { setGroupCount as saveGroupCount } from '../../services/session.js'
import { renameClass } from '../../services/classes.js'
import { Button, Chip } from '../common/ui.jsx'

// 열린 수업 설정 바꾸기 (발표자 화면): 반 이름 · 모둠 수 · 📚 자료 이어붙이기(onAppend → AppendLessonSheet)
// members: useSessionLive의 학생 목록 (savedGroup = 학생이 고른 모둠 번호)
// session은 지금 차시로 펼친 것 — 이어붙인 자료에서 새로 편성했으면 모둠 수는 그 편성만 바뀐다
export default function SessionSettingsSheet({ session, members, onClose, onAppend }) {
  const [label, setLabel] = useState(session.classLabel || '')
  const [groupCount, setGroupCount] = useState(session.groupCount || 0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const name = label.trim()
  const changed = name !== (session.classLabel || '') || groupCount !== (session.groupCount || 0)
  // 줄였을 때 모둠을 다시 골라야 하는 학생 (모둠 없음으로 바꿀 때는 해당 없음)
  const outside = groupCount ? members.filter((m) => m.savedGroup > groupCount || !m.savedGroup) : []

  const save = async () => {
    if (!name || !changed) return
    setBusy(true)
    setError('')
    try {
      if (groupCount !== (session.groupCount || 0)) await saveGroupCount(session, groupCount)
      if (name !== (session.classLabel || '')) await renameClass(session.teacherUid, { classId: session.classId, sessionId: session.id }, name)
      onClose()
    } catch (e) {
      console.error(e)
      setError('설정을 바꾸지 못했어요. 다시 시도해 주세요.')
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end bg-slate-900/40 sm:items-stretch" onClick={onClose}>
      <div className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-none sm:max-w-lg sm:rounded-none sm:rounded-l-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5">
          <div className="flex-1">
            <h2 className="text-xl font-extrabold text-slate-900">🛠 수업 설정</h2>
            <p className="text-sm text-slate-500">수업 중에도 바꿀 수 있어요 · 학생 답은 그대로예요</p>
          </div>
          <button type="button" className="h-11 w-11 rounded-full text-xl text-slate-400 hover:bg-slate-100" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6">
          <section>
            <h3 className="mb-3 font-bold text-slate-800">반 이름</h3>
            <input className="min-h-[52px] w-full rounded-xl border-2 border-slate-200 px-4 text-lg focus:border-brand focus:outline-none" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="예) 시맨틱웹 개론 01분반" />
            {session.classId && <p className="mt-2 text-sm text-slate-500">이 강좌에서 진행한 다른 수업과 참여 기록에도 같이 바뀌어요.</p>}
          </section>

          <section>
            <h3 className="mb-3 font-bold text-slate-800">팀(조){session.groupPart ? <span className="ml-2 text-sm font-medium text-violet-700">지금 자료부터 새로 편성한 팀</span> : null}</h3>
            <div className="flex flex-wrap gap-2">
              <Chip active={groupCount === 0} onClick={() => setGroupCount(0)}>
                팀 없음
              </Chip>
              {[4, 5, 6, 7, 8].map((n) => (
                <Chip key={n} className="w-16" active={groupCount === n} onClick={() => setGroupCount(n)}>
                  {n}
                </Chip>
              ))}
            </div>
            <div className="mt-3 space-y-1 text-sm text-slate-600">
              {groupCount === 0 ? (
                <p>학생 화면에서 팀이 사라지고 팀별 슬라이드는 모두 A안을 봐요. 학생들이 고른 팀 번호는 남겨 둬서, 다시 켜면 그대로 돌아와요.</p>
              ) : (
                outside.length > 0 && (
                  <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-900 ring-1 ring-amber-200">
                    팀이 없는 학생 {outside.length}명({outside.slice(0, 5).map((m) => m.name).join(', ')}
                    {outside.length > 5 ? ' 등' : ''})은 학생 화면에서 팀을 다시 골라요. 발표자 화면의 '팀 미정' 칸에서 직접 옮겨 줄 수도 있어요.
                  </p>
                )
              )}
            </div>
          </section>

          {onAppend && (
            <section>
              <h3 className="mb-1 font-bold text-slate-800">📚 자료 이어붙이기</h3>
              <p className="mb-3 text-sm text-slate-500">같은 코드·같은 학생으로 다른 수업 자료를 이어서 진행해요. 지금까지의 답은 그대로예요.</p>
              <Button variant="soft" className="w-full" onClick={onAppend}>
                ＋ 다른 자료 이어붙이기
              </Button>
            </section>
          )}
        </div>

        <div className="border-t border-slate-100 bg-slate-50 px-6 py-4">
          {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
          <Button size="lg" className="w-full" disabled={busy || !name || !changed} onClick={save}>
            {busy ? '바꾸는 중…' : '저장'}
          </Button>
        </div>
      </div>
    </div>
  )
}
