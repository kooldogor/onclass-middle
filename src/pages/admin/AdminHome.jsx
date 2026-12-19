import { useEffect, useState } from 'react'
import { approveTeacherRequest, rejectTeacherRequest, revokeTeacherRole, watchTeacherRequests, watchTeachers } from '../../services/users.js'
import { listTeacherSessions } from '../../services/session.js'
import { Button, Card, PageHeader } from '../../components/common/ui.jsx'

function formatDate(ts) {
  return ts?.toDate ? ts.toDate().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' }) : '—'
}

// 전체 시스템 관리자 전용: 교사 권한 요청 승인 · 교사 목록 관리
export default function AdminHome() {
  const [requests, setRequests] = useState([])
  const [teachers, setTeachers] = useState([])
  const [counts, setCounts] = useState({})
  const [busy, setBusy] = useState('')

  useEffect(() => watchTeacherRequests(setRequests), [])
  useEffect(
    () =>
      watchTeachers(async (list) => {
        setTeachers(list)
        const pairs = await Promise.all(list.map(async (t) => [t.uid, (await listTeacherSessions(t.uid)).length]))
        setCounts(Object.fromEntries(pairs))
      }),
    [],
  )

  const run = async (uid, fn) => {
    setBusy(uid)
    try {
      await fn(uid)
    } catch (e) {
      console.error(e)
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="🛡 교수자 계정 관리" desc="교수자 권한을 요청한 계정을 승인하거나 거절합니다." />

      <Card className="p-5">
        <h2 className="mb-3 text-lg font-bold">
          승인 대기 <span className="text-amber-600">{requests.length}</span>
        </h2>
        {requests.length === 0 ? (
          <p className="text-slate-500">대기 중인 요청이 없어요.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {requests.map((r) => (
              <li key={r.uid} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900">
                    {r.name || '(이름 없음)'} {r.school && <span className="font-normal text-slate-500">· {r.school}</span>}
                  </div>
                  <div className="text-sm text-slate-500">
                    {r.email} · {formatDate(r.roleRequestedAt)} 요청
                  </div>
                </div>
                <Button size="sm" disabled={busy === r.uid} onClick={() => run(r.uid, approveTeacherRequest)}>
                  승인
                </Button>
                <Button size="sm" variant="outline" disabled={busy === r.uid} onClick={() => run(r.uid, rejectTeacherRequest)}>
                  거절
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-5">
        <h2 className="mb-3 text-lg font-bold">승인된 교수자 {teachers.length}명</h2>
        {teachers.length === 0 ? (
          <p className="text-slate-500">아직 승인된 교수자가 없어요.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {teachers.map((t) => (
              <li key={t.uid} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900">
                    {t.name || '(이름 없음)'} {t.school && <span className="font-normal text-slate-500">· {t.school}</span>}
                  </div>
                  <div className="text-sm text-slate-500">
                    {t.email} · {formatDate(t.roleApprovedAt)} 승인 · 수업 {counts[t.uid] ?? '…'}개
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy === t.uid}
                  onClick={() => window.confirm(`${t.name || t.email}님의 교수자 권한을 해제할까요?`) && run(t.uid, revokeTeacherRole)}
                >
                  권한 해제
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
