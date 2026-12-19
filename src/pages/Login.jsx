import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'
import { SCHOOL_EMAIL_DOMAIN } from '../firebase.js'
import { LOCAL_DEMO_CODE } from '../services/localDemo.js'
import { Button } from '../components/common/ui.jsx'
import { Logo } from '../components/common/Logo.jsx'

const FEATURES = [
  { icon: '🎨', title: '수업 슬라이드 제작', text: '개념 설명과 실시간 탐구 활동을 한 화면에 자연스럽게' },
  { icon: '📡', title: '실시간 참여 · 집계', text: '투표·단어 구름·퀴즈·모둠 보드 결과가 칠판에 바로' },
  { icon: '📝', title: '과제 · 수행평가 피드백', text: '학생 제출부터 점수·성취도 채점과 따뜻한 피드백까지' },
  { icon: '📊', title: '학급별 참여 기록', text: '학년·반·번호별 활동과 발표 기록을 엑셀로 한 번에' },
]

const inputCls =
  'min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30'

// QR·링크로 들어온 학생에게 어느 수업에 들어가는지 알려 준다
function joinHint(redirect) {
  if (!redirect) return null
  const [path, query = ''] = redirect.split('?')
  const code = new URLSearchParams(query).get('code')
  if (path === '/join' && code) return code.toUpperCase()
  if (path.startsWith('/s/')) return ''
  return null
}

function authErrorMessage(code) {
  switch (code) {
    case 'auth/invalid-email':
      return '올바른 이메일 주소를 입력해 주세요.'
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return '이메일 또는 비밀번호가 올바르지 않아요. 아직 가입하지 않으셨다면 [회원가입] 탭에서 계정을 먼저 만들어 주세요.'
    case 'auth/email-already-in-use':
      return '이미 가입된 이메일이에요. 로그인해 주세요.'
    case 'auth/weak-password':
      return '비밀번호는 6자 이상으로 입력해 주세요.'
    case 'auth/too-many-requests':
      return '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.'
    case 'auth/unauthorized-domain':
      return '허용되지 않은 도메인입니다. Firebase 콘솔의 승인된 도메인 설정을 확인해 주세요.'
    case 'auth/popup-blocked':
      return '브라우저가 로그인 팝업을 막았어요. 팝업 허용 후 다시 눌러 주세요.'
    case 'auth/network-request-failed':
      return '네트워크 연결을 확인해 주세요.'
    default:
      return code ? `로그인하지 못했어요. (${code})` : '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.'
  }
}

export default function Login({ redirect }) {
  const { signInLocalTeacher, signInLocalStudent, signInWithGoogle, signIn, signUp, resetPassword } = useAuth()
  const navigate = useNavigate()
  const [showEmail, setShowEmail] = useState(false)
  const [showQuickJoin, setShowQuickJoin] = useState(true)
  const [quickCode, setQuickCode] = useState(LOCAL_DEMO_CODE)
  const [quickStudentNo, setQuickStudentNo] = useState('20301')
  const [quickName, setQuickName] = useState('')
  const [mode, setMode] = useState('login') // 'login' | 'signup' | 'reset'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const hint = joinHint(redirect)

  const switchMode = (next) => {
    setMode(next)
    setError('')
    setNotice('')
  }

  const onGoogleLogin = async () => {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await signInWithGoogle()
      if (redirect) navigate(redirect, { replace: true })
    } catch (err) {
      if (err.code !== 'auth/popup-closed-by-user') {
        console.error('Google auth error:', err)
        setError(authErrorMessage(err.code))
      }
    } finally {
      setBusy(false)
    }
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setNotice('')

    if (!email.trim()) return setError('이메일을 입력해 주세요.')

    if (mode === 'reset') {
      setBusy(true)
      try {
        await resetPassword(email)
        setNotice('비밀번호 재설정 메일을 보냈어요. 메일함을 확인해 주세요.')
      } catch (err) {
        console.error('Auth reset error:', err)
        setError(authErrorMessage(err.code))
      } finally {
        setBusy(false)
      }
      return
    }

    if (mode === 'signup') {
      if (!name.trim()) return setError('이름을 입력해 주세요.')
      if (password.length < 6) return setError('비밀번호는 6자 이상으로 입력해 주세요.')
      if (password !== confirmPassword) return setError('비밀번호가 서로 달라요.')
    } else if (!password) {
      return setError('비밀번호를 입력해 주세요.')
    }

    setBusy(true)
    try {
      if (mode === 'signup') {
        await signUp(email, password, name)
      } else {
        await signIn(email, password)
      }
      if (redirect) navigate(redirect, { replace: true })
    } catch (err) {
      console.error('Auth error:', err)
      setError(authErrorMessage(err.code))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative flex min-h-full flex-col overflow-hidden break-keep bg-gradient-to-br from-emerald-50 via-teal-50/60 to-sky-50 text-slate-900">
      {/* 밝고 은은한 도트 배경 */}
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{ backgroundImage: 'radial-gradient(#10b98126 1.5px, transparent 1.5px)', backgroundSize: '28px 28px' }}
      />
      <div className="pointer-events-none absolute -right-28 -top-28 h-96 w-96 rounded-full bg-emerald-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-sky-200/40 blur-3xl" />

      <main className="relative mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-6 py-10 lg:grid-cols-[1.2fr_1fr] lg:gap-16 lg:py-16">
        {/* 로그인 카드: 좁은 화면에서는 먼저 보이게 */}
        <section className="order-1 lg:order-2">
          <div className="mx-auto w-full max-w-md rounded-3xl bg-white/95 p-8 text-slate-900 shadow-xl shadow-emerald-900/10 ring-1 ring-emerald-100 backdrop-blur">
            <div className="mb-6 lg:hidden">
              <Logo size={44} />
            </div>
            {hint != null && (
              <div className="mb-5 rounded-2xl bg-emerald-50 px-4 py-3 text-emerald-900 ring-1 ring-emerald-200">
                {hint ? (
                  <>
                    수업 <b className="font-mono tracking-widest">{hint}</b>에 참여하려면 로그인하세요
                  </>
                ) : (
                  '수업에 들어가려면 로그인하세요'
                )}
              </div>
            )}

            <h2 className="text-2xl font-extrabold text-brand-dark">시작하기</h2>
            <p className="mt-1 text-slate-500">참여 코드·학번으로 바로 입장하거나 Google 계정으로 로그인하세요.</p>

            {/* 학생 간편 입장 (로컬/미리보기 체험 및 추후 참여 코드 연동) */}
            <div className="mt-5 rounded-2xl bg-emerald-50/80 p-4 ring-1 ring-emerald-200">
              <button
                type="button"
                className="flex w-full items-center justify-between text-left font-bold text-brand-dark"
                onClick={() => setShowQuickJoin((v) => !v)}
              >
                <span>🎒 학생 간편 입장 (로그인 없이)</span>
                <span className="text-xs text-slate-500">{showQuickJoin ? '접기 ▲' : '열기 ▼'}</span>
              </button>
              {showQuickJoin && (
                <form
                  className="mt-3 space-y-2.5"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!quickStudentNo.trim() || !quickName.trim()) {
                      return setError('학년·반·번호와 이름을 입력해 주세요.')
                    }
                    setError('')
                    signInLocalStudent({ studentNo: quickStudentNo, name: quickName, code: quickCode })
                    navigate(redirect || (quickCode.trim().toUpperCase() === LOCAL_DEMO_CODE ? '/s/demo-mid01' : '/join'), { replace: true })
                  }}
                >
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      className={inputCls}
                      placeholder="참여 코드 (예: MID01)"
                      value={quickCode}
                      onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
                      maxLength={6}
                    />
                    <input
                      className={inputCls}
                      inputMode="numeric"
                      placeholder="학번 5자리 (20301)"
                      value={quickStudentNo}
                      onChange={(e) => setQuickStudentNo(e.target.value)}
                    />
                  </div>
                  <input
                    className={inputCls}
                    placeholder="이름 (예: 김민서)"
                    value={quickName}
                    onChange={(e) => setQuickName(e.target.value)}
                  />
                  <Button type="submit" size="md" className="w-full rounded-xl">
                    학생으로 바로 입장하기 →
                  </Button>
                </form>
              )}
            </div>

            <Button
              size="md"
              variant="soft"
              className="mt-3 w-full rounded-xl font-bold"
              onClick={() => {
                signInLocalTeacher('김선생')
                navigate('/t', { replace: true })
              }}
            >
              👩‍🏫 교사 모드로 바로 체험하기 (로컬)
            </Button>

            <Button
              size="lg"
              variant="outline"
              className="mt-3 w-full gap-3 rounded-xl border-slate-300 bg-white font-semibold text-slate-800 shadow-sm hover:border-brand hover:bg-brand-soft/40"
              disabled={busy}
              onClick={onGoogleLogin}
            >
              <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
              </svg>
              Google 계정으로 로그인
            </Button>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              <button
                type="button"
                className="min-h-[36px] px-1 font-medium text-slate-500 hover:text-brand"
                onClick={() => {
                  setShowEmail((v) => !v)
                  setError('')
                  setNotice('')
                }}
              >
                {showEmail ? '이메일 로그인 닫기 ▲' : '이메일·비밀번호로 로그인 ▼'}
              </button>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            {showEmail && (
              <div className="mb-4 rounded-2xl bg-slate-50/80 p-4 ring-1 ring-slate-200/80">
                <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1">
                  <button
                    type="button"
                    className={`min-h-[40px] rounded-lg text-sm font-bold transition ${mode !== 'signup' ? 'bg-white text-brand-dark shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    onClick={() => switchMode('login')}
                  >
                    로그인
                  </button>
                  <button
                    type="button"
                    className={`min-h-[40px] rounded-lg text-sm font-bold transition ${mode === 'signup' ? 'bg-white text-brand-dark shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    onClick={() => switchMode('signup')}
                  >
                    회원가입
                  </button>
                </div>

                <form className="space-y-3" onSubmit={onSubmit}>
                  {mode === 'signup' && (
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-slate-600">이름</span>
                      <input className={inputCls} type="text" autoComplete="name" placeholder="홍길동" value={name} onChange={(e) => setName(e.target.value)} />
                    </label>
                  )}
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600">이메일</span>
                    <input className={inputCls} type="email" autoComplete="email" placeholder={`id@${SCHOOL_EMAIL_DOMAIN}`} value={email} onChange={(e) => setEmail(e.target.value)} />
                  </label>
                  {mode !== 'reset' && (
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-slate-600">비밀번호</span>
                      <input
                        className={inputCls}
                        type="password"
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        placeholder={mode === 'signup' ? '6자 이상 입력' : '비밀번호 입력'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </label>
                  )}
                  {mode === 'signup' && (
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-slate-600">비밀번호 확인</span>
                      <input className={inputCls} type="password" autoComplete="new-password" placeholder="비밀번호를 한 번 더 입력" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                    </label>
                  )}
                  <Button type="submit" size="md" className="w-full rounded-xl" disabled={busy}>
                    {busy ? '처리 중…' : mode === 'signup' ? '이메일로 회원가입' : mode === 'reset' ? '재설정 메일 보내기' : '이메일로 로그인'}
                  </Button>
                </form>

                <div className="mt-2 text-right">
                  {mode === 'login' ? (
                    <button type="button" className="text-xs text-slate-500 underline-offset-4 hover:text-brand hover:underline" onClick={() => switchMode('reset')}>
                      비밀번호를 잊으셨나요?
                    </button>
                  ) : mode === 'reset' ? (
                    <button type="button" className="text-xs text-brand underline-offset-4 hover:underline" onClick={() => switchMode('login')}>
                      로그인으로 돌아가기
                    </button>
                  ) : null}
                </div>
              </div>
            )}

            {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}
            {notice && <p className="mt-3 text-sm font-medium text-emerald-700">{notice}</p>}

            <div className="mt-5 space-y-3 border-t border-slate-100 pt-5 text-sm leading-relaxed text-slate-600">
              <p className="flex gap-3">
                <span className="text-xl">🎒</span>
                <span>
                  <b className="text-slate-800">학생</b> — 참여 코드와 <b className="text-slate-800">학년·반·번호, 이름</b>만 입력하거나 학교 Google 계정으로 로그인하세요.
                </span>
              </p>
              <p className="flex gap-3">
                <span className="text-xl">👩‍🏫</span>
                <span>
                  <b className="text-slate-800">교사</b> — 로컬 체험 모드로 먼저 살펴보거나 Google 계정으로 로그인해 학급을 관리할 수 있어요.
                </span>
              </p>
            </div>
          </div>
        </section>

        {/* 소개 */}
        <section className="order-2 lg:order-1">
          <div className="hidden lg:block">
            <Logo size={52} />
          </div>
          <div className="mt-0 inline-flex items-center gap-2 rounded-full bg-white/90 px-3.5 py-1.5 text-sm font-semibold text-brand-dark shadow-sm ring-1 ring-emerald-200 lg:mt-8">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            중학교 실시간 수업 · 과제 · 수행평가 통합 플랫폼
          </div>
          <h1 className="mt-4 text-4xl font-black leading-tight tracking-tight text-slate-900 sm:text-5xl">
            함께 생각하고 참여하는
            <br />
            <span className="text-brand">실시간 중학교 수업</span>
          </h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-slate-600">
            수업 슬라이드와 실시간 참여 활동, 모둠 보드, 과제·수행평가 피드백까지 하나로 연결해 모든 학생이 주도적으로 참여하는 교실을 만듭니다.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex gap-3 rounded-2xl bg-white/85 p-4 shadow-sm ring-1 ring-emerald-100/90 backdrop-blur-sm">
                <span className="text-3xl">{f.icon}</span>
                <div>
                  <div className="font-bold text-slate-900">{f.title}</div>
                  <div className="mt-0.5 text-sm leading-snug text-slate-600">{f.text}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="relative flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-6 pb-6 text-sm text-slate-500">
        <span>온클 중학 · OnClass Middle</span>
        <Link to="/preview" className="inline-flex min-h-[48px] items-center rounded-lg px-2 font-medium text-brand-dark underline-offset-4 hover:text-brand hover:underline">
          👀 로그인 없이 미리보기
        </Link>
      </footer>
    </div>
  )
}
