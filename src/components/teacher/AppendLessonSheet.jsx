import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth.jsx'
import { listMyLessons } from '../../services/lessons.js'
import { sessionLessonIds } from '../../lessons/sessionLessons.js'
import { Button, Chip } from '../common/ui.jsx'
import LessonPicker, { lessonChoices } from './LessonPicker.jsx'

// 열린 수업에 다른 자료 이어붙이기 (발표자 화면). onAppend(자료, 바로 이동?, 모둠 수|null) → Promise
// 모둠: null = 앞 자료의 모둠 그대로, 0 = 이 자료는 모둠 없이, 4~8 = 이 자료부터 새로 편성 (학생이 새 차시 첫 장에서 다시 고름)
export default function AppendLessonSheet({ session, onClose, onAppend }) {
  const { user } = useAuth()
  const [lessons, setLessons] = useState(null)
  const [pick, setPick] = useState(null)
  const [jump, setJump] = useState(true)
  const [groups, setGroups] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    listMyLessons(user.uid).then(setLessons).catch(() => setLessons([]))
  }, [user.uid])

  const used = sessionLessonIds(session)
  const list = lessonChoices(lessons || [])
  const chosen = list.find((l) => l.id === pick)

  const submit = async () => {
    if (!chosen) return
    setBusy(true)
    setError('')
    try {
      await onAppend(chosen, jump, groups)
    } catch (e) {
      console.error(e)
      setError('자료를 붙이지 못했어요. 다시 시도해 주세요.')
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end bg-slate-900/40 sm:items-stretch" onClick={onClose}>
      <div className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-none sm:max-w-lg sm:rounded-none sm:rounded-l-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5">
          <div className="flex-1">
            <h2 className="text-xl font-extrabold text-slate-900">＋ 자료 이어붙이기</h2>
            <p className="text-sm text-slate-500">지금 수업 뒤에 붙여요 · 같은 코드, 같은 학생, 앞에서 쓴 답이 그대로 이어져요</p>
          </div>
          <button type="button" className="h-11 w-11 rounded-full text-xl text-slate-400 hover:bg-slate-100" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {lessons === null ? <div className="h-40 animate-pulse rounded-2xl bg-slate-100" /> : <LessonPicker list={list} value={pick} onChange={setPick} used={used} />}
        </div>
        <div className="border-t border-slate-100 bg-slate-50 px-6 py-4">
          <div className="mb-3">
            <div className="mb-2 text-sm font-semibold text-slate-700">이 자료의 팀 편성</div>
            <div className="flex flex-wrap gap-2">
              <Chip active={groups === null} onClick={() => setGroups(null)}>
                {session.groupCount ? `지금 팀 그대로 (${session.groupCount}팀)` : '지금처럼 팀 없이'}
              </Chip>
              {session.groupCount > 0 && (
                <Chip active={groups === 0} onClick={() => setGroups(0)}>
                  팀 없음
                </Chip>
              )}
              {[4, 5, 6, 7, 8].map((n) => (
                <Chip key={n} active={groups === n} onClick={() => setGroups(n)}>
                  {n}팀 새로
                </Chip>
              ))}
            </div>
            {groups > 0 && <p className="mt-2 text-xs text-slate-500">이 자료의 첫 장으로 넘어가면 학생 화면에 팀 고르기가 떠요. 앞 자료 장으로 돌아가면 그때 팀이 다시 적용돼요.</p>}
          </div>
          <label className="mb-3 flex min-h-[44px] items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="h-5 w-5" checked={jump} onChange={(e) => setJump(e.target.checked)} />
            붙인 자료의 첫 장으로 바로 넘기기
          </label>
          {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
          <Button size="lg" className="w-full" disabled={busy || !chosen} onClick={submit}>
            {busy ? '붙이는 중…' : chosen ? `「${chosen.title}」 이어붙이기` : '자료를 골라 주세요'}
          </Button>
        </div>
      </div>
    </div>
  )
}
