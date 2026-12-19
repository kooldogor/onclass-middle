import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.jsx'
import { watchTeacherRequests } from '../../services/users.js'
import { Logo, LogoMark } from '../common/Logo.jsx'
import { Spinner } from '../common/ui.jsx'

// 교사 화면 공통 틀 (홈·수업 자료·누가기록·교사 관리)
// 넓은 화면: 왼쪽 메뉴 / 좁은 화면(태블릿 세로): 위 막대 + 아래 탭
export default function TeacherShell({ children }) {
  const { user, isAdmin, logout } = useAuth()
  const { pathname } = useLocation()
  const [pending, setPending] = useState(0)
  useEffect(() => (isAdmin ? watchTeacherRequests((list) => setPending(list.length)) : undefined), [isAdmin])

  const items = [
    { to: '/t', icon: '🏠', label: '홈', end: true },
    { to: '/board', icon: '🖊️', label: '전자칠판' },
    { to: '/t/lessons', icon: '📚', label: '수업 자료' },
    { to: '/t/assignments', icon: '📝', label: '과제·수행평가' },
    { to: '/t/records', icon: '📋', label: '태도·생기부' },
    { to: '/t#classes', icon: '📒', label: '참여 기록', match: pathname.startsWith('/t/classes') },
    ...(isAdmin ? [{ to: '/admin', icon: '🛡', label: '교사 관리', badge: pending }] : []),
  ]
  const name = user?.displayName || user?.email?.split('@')[0] || '선생님'

  return (
    <div className="min-h-full break-keep bg-canvas lg:pl-60">
      {/* 넓은 화면: 왼쪽 메뉴 */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-slate-200 bg-white lg:flex">
        <Link to="/t" className="px-5 py-6">
          <Logo size={36} />
        </Link>
        <nav className="flex-1 space-y-1 px-3">
          {items.map((it) => (
            <NavItem key={it.label} {...it} />
          ))}
        </nav>
        <div className="space-y-1 border-t border-slate-100 p-3">
          <a href="/preview" target="_blank" rel="noreferrer" className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm text-slate-500 hover:bg-slate-50">
            👀 학생·칠판 미리보기
          </a>
          <div className="flex items-center gap-3 rounded-xl px-3 py-2">
            <Avatar user={user} name={name} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-slate-800">{name}</div>
              <div className="truncate text-xs text-slate-400">{user?.email}</div>
            </div>
          </div>
          <button type="button" onClick={logout} className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-sm text-slate-500 hover:bg-slate-50">
            ↩ 로그아웃
          </button>
        </div>
      </aside>

      {/* 좁은 화면: 위 막대 */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-2 backdrop-blur lg:hidden">
        <Link to="/t" className="flex flex-1 items-center gap-2">
          <LogoMark size={34} />
          <span className="font-extrabold text-brand-dark">OnClass</span>
        </Link>
        <Avatar user={user} name={name} />
        <button type="button" onClick={logout} className="min-h-[44px] rounded-xl px-3 text-sm text-slate-500 hover:bg-slate-100">
          로그아웃
        </button>
      </header>

      <main className="mx-auto max-w-[1200px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
        <Suspense fallback={<Spinner />}>{children || <Outlet />}</Suspense>
      </main>

      {/* 좁은 화면: 아래 탭 */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden">
        {items.map((it) => (
          <NavItem key={it.label} {...it} tab />
        ))}
      </nav>
    </div>
  )
}

function NavItem({ to, icon, label, end, match, badge, tab }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) => {
        const on = match ?? (isActive && !to.includes('#'))
        return tab
          ? `relative flex min-h-[60px] flex-1 flex-col items-center justify-center gap-0.5 text-xs ${on ? 'font-bold text-brand-dark' : 'text-slate-500'}`
          : `flex min-h-[48px] items-center gap-3 rounded-xl px-3 font-medium transition ${on ? 'bg-brand-soft font-bold text-brand-dark' : 'text-slate-600 hover:bg-slate-50'}`
      }}
    >
      <span className={tab ? 'text-xl' : 'text-lg'}>{icon}</span>
      <span className={tab ? '' : 'flex-1'}>{label}</span>
      {badge > 0 && <span className={`rounded-full bg-amber-500 px-2 text-xs font-bold text-white ${tab ? 'absolute right-1/4 top-1.5' : ''}`}>{badge}</span>}
    </NavLink>
  )
}

function Avatar({ user, name }) {
  const [broken, setBroken] = useState(false)
  if (user?.photoURL && !broken) return <img src={user.photoURL} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="h-9 w-9 shrink-0 rounded-full object-cover" />
  return <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">{name.slice(0, 1)}</span>
}
