import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'
import { requestTeacherRole } from '../services/users.js'
import { Button, Card } from '../components/common/ui.jsx'

const inputCls = 'min-h-[48px] w-full rounded-lg border border-slate-300 px-3 text-base focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30'

// 교사 권한 요청 → 관리자 승인 대기 (essay-platform의 TeacherRequestCard / PendingApproval 방식)
export default function TeacherRequest() {
  const { user, role, userInfo, needsAdminVerification, signInLocalTeacher, resendVerification, refreshUser, logout } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: user.displayName || '', school: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const submit = async () => {
    if (!form.name.trim()) return setError('이름을 입력하세요.')
    if (user?.isLocal) {
      signInLocalTeacher(form.name.trim())
      navigate('/t', { replace: true })
      return
    }
    setBusy(true)
    setError('')
    try {
      await requestTeacherRole(user.uid, { name: form.name.trim(), school: form.school.trim(), email: user.email || '' })
      setNotice('교사 권한을 요청했어요! 관리자 승인 후 자동으로 전환됩니다.')
    } catch (e) {
      console.error(e)
      setError(`요청하지 못했어요.${e?.code ? ` (${e.code})` : ''} Firebase 로그인 상태를 확인해 주세요.`)
    } finally {
      setBusy(false)
    }
  }

  const onCheckVerification = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const ok = await refreshUser()
      if (!ok) setError('아직 이메일 인증이 확인되지 않았어요. 메일함의 인증 링크를 먼저 눌러 주세요.')
    } catch (e) {
      console.error(e)
      setError('인증 상태를 확인하지 못했어요. 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  const onResend = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await resendVerification()
      setNotice('인증 메일을 다시 보냈어요. 메일함(스팸함 포함)을 확인해 주세요.')
    } catch (e) {
      console.error('이메일 인증 메일 발송 실패:', e)
      if (e?.code === 'auth/too-many-requests') {
        setError('방금 가입할 때 인증 메일이 이미 발송됐어요. 메일함(스팸함 포함)을 먼저 확인하시고, 메일이 없다면 1~2분 뒤 다시 시도해 주세요.')
      } else {
        setError(`인증 메일을 보내지 못했어요.${e?.code ? ` (${e.code})` : ''}`)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center p-5">
      <Card className="p-7 text-center">
        {needsAdminVerification ? (
          <>
            <div className="mb-3 text-4xl">📧</div>
            <h1 className="text-xl font-bold text-slate-900">관리자 이메일 인증이 필요합니다</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              <b>{user.email}</b>로 보낸 인증 메일의 링크를 눌러 이메일 인증을 완료하면 전체 관리자 권한이 자동으로 활성화됩니다.
            </p>
            <div className="mt-5 space-y-2.5">
              <Button size="lg" className="w-full" disabled={busy} onClick={onCheckVerification}>
                {busy ? '확인 중…' : '인증 완료 확인'}
              </Button>
              <Button size="lg" variant="outline" className="w-full" disabled={busy} onClick={onResend}>
                인증 메일 다시 보내기
              </Button>
            </div>
            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            {notice && <p className="mt-3 text-sm text-emerald-700">{notice}</p>}
          </>
        ) : role === 'teacher_pending' ? (
          <>
            <div className="mb-3 text-4xl">⏳</div>
            <h1 className="text-xl font-bold text-slate-900">교사 권한 승인 대기 중입니다</h1>
            <p className="mt-2 text-slate-600">{userInfo?.name || user.displayName}님의 요청을 관리자가 확인하면 이 화면이 자동으로 바뀌어요.</p>
          </>
        ) : (
          <>
            <div className="mb-3 text-4xl">👩‍🏫</div>
            <h1 className="text-xl font-bold text-slate-900">교사 권한 요청</h1>
            <p className="mt-1 text-sm text-slate-500">관리자가 승인하면 학급 수업을 열고 발표자 모드를 쓸 수 있어요.</p>
            <div className="mt-5 space-y-3 text-left">
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-slate-700">이름</span>
                <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-slate-700">소속 학교 · 교과 (선택)</span>
                <input className={inputCls} value={form.school} onChange={(e) => setForm({ ...form, school: e.target.value })} placeholder="예) 쏙크라테스중학교 과학" />
              </label>
            </div>
            <Button size="lg" className="mt-5 w-full" disabled={busy} onClick={submit}>
              {busy ? '요청 중…' : user?.isLocal ? '👩‍🏫 교사 모드로 바로 전환하기 (체험)' : '교사 권한 요청하기'}
            </Button>
            {user?.isLocal && (
              <p className="mt-2 text-xs text-slate-500">
                현재 로컬 체험 계정입니다. 실제 권한 승인을 요청하려면 Google 또는 이메일 계정으로 로그인해 주세요.
              </p>
            )}
            {notice && <p className="mt-2 text-sm text-emerald-700">{notice}</p>}
            {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          </>
        )}
        <p className="mt-6 text-sm text-slate-500">
          {user.email} ·{' '}
          <button className="underline" onClick={logout}>
            계정 바꾸기
          </button>
        </p>
        <Link to="/join" className="mt-2 inline-block text-sm text-brand underline">
          학생으로 수업 참여하기
        </Link>
      </Card>
    </div>
  )
}
