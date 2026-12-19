import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.jsx'
import { findSessionByCode, getMember, joinSession, listMyJoinedSessions } from '../../services/session.js'
import { parseStudentEmail } from '../../lib/studentEmail.js'
import { LOCAL_DEMO_CODE, LOCAL_DEMO_SESSION_ID } from '../../services/localDemo.js'
import { groupLabel, memberGroup, partSession } from '../../lessons/lessonIndex.js'
import GroupPicker from '../../components/common/GroupPicker.jsx'
import { Button, Card } from '../../components/common/ui.jsx'

function MyLessonLink({ s }) {
  return (
    <Link to={`/s/${s.id}`} className={`flex min-h-[64px] items-center gap-3 rounded-xl border-2 px-4 py-3 transition active:scale-[0.99] ${s.active ? 'border-brand/20 bg-brand-soft/60 hover:border-brand' : 'border-slate-200 bg-white hover:border-slate-400'}`}>
      <div className="min-w-0 flex-1">
        <div className={`truncate font-bold ${s.active ? 'text-brand-dark' : 'text-slate-700'}`}>{s.lessonTitle || '수업'}</div>
        <div className="truncate text-sm text-slate-500">
          {[s.classLabel, groupLabel(memberGroup(s.member, partSession(s))), s.member.name].filter(Boolean).join(' · ')}
        </div>
      </div>
      {s.active ? <span className="shrink-0 rounded-lg bg-brand px-3 py-2 font-semibold text-white">들어가기 →</span> : <span className="shrink-0 rounded-lg bg-slate-200 px-3 py-2 font-semibold text-slate-700">👀 보기</span>}
    </Link>
  )
}

const inputCls = 'min-h-[52px] w-full rounded-xl border border-slate-300 px-4 text-lg focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30'

export default function Join() {
  const { user, role, isTeacher, logout } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [code, setCode] = useState(params.get('code') || '')
  const [session, setSession] = useState(null)
  const [form, setForm] = useState({ name: user.displayName || '', studentNo: user.studentNo || parseStudentEmail(user.email)?.studentNo || '', group: user.group || 0 })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const lookup = async (c = code) => {
    const trimmed = c.trim().toUpperCase()
    if (!trimmed) return
    if (trimmed === LOCAL_DEMO_CODE) {
      navigate(`/s/${LOCAL_DEMO_SESSION_ID}`)
      return
    }
    setBusy(true)
    setError('')
    try {
      // 이어붙인 자료에서 모둠을 새로 편성했으면 지금 차시의 편성으로 고른다
      const s = partSession(await findSessionByCode(trimmed))
      if (!s) {
        setError('수업 코드를 찾을 수 없어요. 칠판의 코드를 다시 확인하세요.')
        return
      }
      const existing = await getMember(s.id, user.uid)
      // 수업 중 모둠 수가 바뀌었으면 지금 없는 모둠은 다시 고른다
      if (existing) setForm({ name: existing.name, studentNo: existing.studentNo, group: memberGroup(existing, s), fixed: Boolean(s.groupLocked && memberGroup(existing, s)) })
      setSession(s)
    } catch (e) {
      console.error(e)
      setError('연결에 실패했어요. 인터넷 연결을 확인하세요.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (params.get('code')) lookup(params.get('code'))
  }, [])

  // 이미 참여한 수업은 코드 없이 다시 들어간다 (로컬 체험 모드는 생략)
  const [mine, setMine] = useState([])
  useEffect(() => {
    if (user?.isLocal) return
    listMyJoinedSessions(user)
      .then(setMine)
      .catch((e) => console.warn('내 수업 목록을 불러오지 못했어요', e))
  }, [user])
  const open = mine.filter((s) => s.active)
  const done = mine.filter((s) => !s.active)

  const submit = async () => {
    const noGroups = !session.groupCount
    if (!form.name.trim() || !form.studentNo.trim() || (!noGroups && !form.group)) {
      setError(noGroups ? '이름과 학년·반·번호를 모두 입력하세요.' : '이름, 학년·반·번호, 모둠을 모두 입력하세요.')
      return
    }
    setBusy(true)
    try {
      await joinSession(session.id, user, { name: form.name.trim(), studentNo: form.studentNo.trim(), group: noGroups ? 0 : Number(form.group), groupPart: session.groupPart || 0 })
      navigate(`/s/${session.id}`)
    } catch (e) {
      console.error(e)
      setError('참여하지 못했어요. 다시 시도하세요.')
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-full max-w-lg flex-col justify-center p-5">
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold text-brand-dark">수업 참여하기</h1>
        <p className="mt-1 text-sm text-slate-500">
          {user.isLocal ? `${user.displayName} (${user.studentNo || '체험'})` : user.email} ·{' '}
          <button className="underline" onClick={logout}>
            계정 바꾸기
          </button>
        </p>

        <Link
          to={`/s/${LOCAL_DEMO_SESSION_ID}`}
          className="mt-4 flex min-h-[60px] items-center gap-3 rounded-2xl bg-emerald-50 px-4 py-3 text-emerald-900 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
        >
          <span className="text-2xl">🌱</span>
          <div className="min-w-0 flex-1">
            <div className="font-bold">기후 변화와 탄소 발자국 줄이기</div>
            <div className="text-xs text-emerald-700">2학년 3반 (융합) · 체험 코드 {LOCAL_DEMO_CODE}</div>
          </div>
          <span className="shrink-0 rounded-lg bg-brand px-3 py-1.5 text-sm font-bold text-white">입장 →</span>
        </Link>

        <Link
          to="/assignments"
          className="mt-2.5 flex min-h-[56px] items-center gap-3 rounded-2xl bg-violet-50 px-4 py-3 text-violet-900 ring-1 ring-violet-200 transition hover:bg-violet-100"
        >
          <span className="text-2xl">📝</span>
          <div className="min-w-0 flex-1">
            <div className="font-bold">내 과제 · 수행평가 제출하기</div>
            <div className="text-xs text-violet-700">과제 제출과 선생님 점수·피드백 확인</div>
          </div>
          <span className="font-bold">→</span>
        </Link>

        {!session && open.length > 0 && (
          <div className="mt-6">
            <div className="mb-2 font-semibold text-slate-700">📚 내 수업 — 눌러서 이어서 하기</div>
            <div className="space-y-2">
              {open.map((s) => (
                <MyLessonLink key={s.id} s={s} />
              ))}
            </div>
          </div>
        )}
        {!session && mine.length > 0 && (
          <div className="mt-6 flex items-center gap-3 text-sm text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />새 수업은 코드로<span className="h-px flex-1 bg-slate-200" />
          </div>
        )}

        {!session ? (
          <div className={`${mine.length ? 'mt-4' : 'mt-6'} space-y-3`}>
            <label className="block font-semibold text-slate-700">수업 코드</label>
            <input className={`${inputCls} text-center font-mono text-3xl uppercase tracking-[0.3em]`} maxLength={5} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && lookup()} placeholder="ABCDE" autoFocus={!open.length} />
            <Button size="lg" className="w-full" disabled={busy || code.length < 5} onClick={() => lookup()}>
              {busy ? '확인 중…' : '다음'}
            </Button>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl bg-brand-soft px-4 py-3 text-brand-dark">
              <b>{session.classLabel}</b> 수업에 참여합니다
            </div>
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">이름</span>
              <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">학년·반·번호</span>
              <input className={inputCls} inputMode="numeric" value={form.studentNo} onChange={(e) => setForm({ ...form, studentNo: e.target.value })} placeholder="예) 20312 (2학년 3반 12번)" />
            </label>
            {session.groupCount > 0 && <div>
              <span className="mb-2 block font-semibold text-slate-700">모둠{form.fixed && <span className="ml-2 text-sm font-medium text-slate-500">🔒 선생님이 확정한 모둠이에요</span>}</span>
              <GroupPicker count={session.groupCount} value={form.group} disabled={form.fixed} onChange={(g) => setForm({ ...form, group: g })} />
            </div>}
            <Button size="lg" className="w-full" disabled={busy} onClick={submit}>
              {busy ? '참여 중…' : '수업 시작'}
            </Button>
          </div>
        )}
        {error && <p className="mt-3 text-center text-red-600">{error}</p>}

        {!session && done.length > 0 && (
          <details className="mt-6 rounded-xl bg-slate-50 p-3" open={!open.length}>
            <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-slate-600">🗂 지난 수업 다시 보기 ({done.length})</summary>
            <p className="mb-2 text-sm text-slate-500">끝난 수업은 판서·자료·내가 쓴 답과 메모를 볼 수만 있어요.</p>
            <div className="space-y-2">
              {done.map((s) => (
                <MyLessonLink key={s.id} s={s} />
              ))}
            </div>
          </details>
        )}
      </Card>
      <p className="mt-4 text-center text-sm text-slate-500">
        {isTeacher ? (
          <Link to="/t" className="text-brand underline">
            교사 화면으로 가기
          </Link>
        ) : (
          <>
            선생님이신가요?{' '}
            <Link to="/teacher-request" className="text-brand underline">
              {role === 'teacher_pending' ? '승인 대기 상태 보기' : '교사 권한 요청하기'}
            </Link>
          </>
        )}
      </p>
    </div>
  )
}
