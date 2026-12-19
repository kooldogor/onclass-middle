import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.jsx'
import { createSession, listTeacherSessions, updateSession } from '../../services/session.js'
import { listMyLessons } from '../../services/lessons.js'
import { createClass, listMyClasses } from '../../services/classes.js'
import { BUILTIN_LESSONS, DEFAULT_LESSON_ID } from '../../lessons/builtin/index.js'
import { DEMO_CLASSES, makeDemoSessions } from '../../services/localDemo.js'
import { sessionLessonIds } from '../../lessons/sessionLessons.js'
import { Button, Chip, EmptyState } from '../../components/common/ui.jsx'
import NewSessionSheet, { NEW_CLASS } from '../../components/teacher/NewSessionSheet.jsx'
import LessonThumb, { tint } from '../../components/teacher/LessonThumb.jsx'
import UpdateNews from '../../components/teacher/UpdateNews.jsx'

// 교사 홈: 데이터를 불러와 대시보드(TeacherHomeView)에 넘긴다
export default function TeacherHome() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const isLocal = Boolean(user?.isLocal)
  const [sessions, setSessions] = useState(null)
  const [classes, setClasses] = useState([])
  const [lessons, setLessons] = useState([])

  const reload = () => {
    if (isLocal) {
      setSessions(makeDemoSessions(DEFAULT_LESSON_ID, BUILTIN_LESSONS[DEFAULT_LESSON_ID].title))
      return
    }
    listTeacherSessions(user.uid).then(setSessions)
  }
  useEffect(() => {
    if (isLocal) {
      setClasses(DEMO_CLASSES)
      setLessons([])
      reload()
      return
    }
    reload()
    listMyLessons(user.uid).then(setLessons).catch(() => setLessons([]))
    listMyClasses(user.uid).then(setClasses).catch(() => setClasses([]))
  }, [isLocal])

  const create = async ({ classId, classLabel, lessonId, lessonTitle, groupCount, start, lessonIndex }) => {
    if (isLocal) {
      navigate('/preview')
      return
    }
    const cid = classId === NEW_CLASS ? await createClass(user, { label: classLabel }) : classId
    const startSlide = Math.min(Number(start) || 0, lessonIndex.total - 1)
    const id = await createSession(user, { classId: cid, classLabel, lessonId, lessonTitle, groupCount, startSlide, startSlideId: lessonIndex.slides[startSlide]?.id })
    navigate(`/t/${id}/presenter`)
  }

  const toggleActive = async (s) => {
    if (isLocal) {
      setSessions((prev) => prev.map((x) => (x.id === s.id ? { ...x, active: !x.active } : x)))
      return
    }
    await updateSession(s.id, { active: !s.active })
    reload()
  }

  const toggleBrowse = async (s) => {
    if (isLocal) {
      setSessions((prev) => prev.map((x) => (x.id === s.id ? { ...x, browse: !x.browse } : x)))
      return
    }
    await updateSession(s.id, { browse: !s.browse })
    reload()
  }

  return <TeacherHomeView user={user} sessions={sessions} classes={classes} lessons={lessons} onCreate={create} onToggleActive={toggleActive} onToggleBrowse={toggleBrowse} />
}

const seconds = (ts) => ts?.seconds ?? (ts instanceof Date ? ts.getTime() / 1000 : 0)
function ago(ts) {
  const s = seconds(ts)
  if (!s) return ''
  const d = new Date(s * 1000)
  const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5)
  if (days <= 0) return '오늘'
  if (days === 1) return '어제'
  if (days < 7) return `${days}일 전`
  return d.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })
}

export function TeacherHomeView({ user, sessions, classes, lessons, onCreate, onToggleActive, onToggleBrowse }) {
  const { hash } = useLocation()
  const [sheet, setSheet] = useState(null) // null | { newClass: bool }
  const [filter, setFilter] = useState('all')
  const [classFilter, setClassFilter] = useState('')
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    if (hash === '#classes') document.getElementById('classes')?.scrollIntoView({ behavior: 'smooth' })
  }, [hash])

  const name = user?.displayName || user?.email?.split('@')[0] || ''
  const today = new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' })
  const list = sessions || []
  const open = list.filter((s) => s.active).slice(0, 3)
  // 이어붙인 자료까지 합친 장 수 (모둠별 버전 장도 세는 어림값 — 진행 막대용)
  const totalOf = (s) => sessionLessonIds(s).reduce((sum, id) => sum + (BUILTIN_LESSONS[id]?.slides.length || lessons.find((l) => l.id === id)?.slideOrder?.length || 0), 0)
  const byClass = useMemo(() => {
    const m = new Map()
    for (const s of list) {
      if (!s.classId) continue
      if (!m.has(s.classId)) m.set(s.classId, [])
      m.get(s.classId).push(s)
    }
    return m
  }, [sessions])
  const filtered = list.filter((s) => (filter === 'all' || (filter === 'open' ? s.active : !s.active)) && (!classFilter || s.classId === classFilter))
  const shown = showAll ? filtered : filtered.slice(0, 8)
  const recentLessons = [...lessons].slice(0, 3)

  return (
    <div className="space-y-10">
      {/* 인사 */}
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-500">{today}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">안녕하세요{name ? `, ${name} 선생님` : ''} 👋</h1>
        </div>
        <Button size="lg" variant="accent" className="shadow-lg shadow-cyan-500/20" onClick={() => setSheet({})}>
          ＋ 새 수업 열기
        </Button>
      </header>

      {/* 🆕 업데이트 소식 (lib/changelog.js) */}
      <UpdateNews />

      {/* 열려 있는 수업 */}
      <section>
        <SectionTitle title="열려 있는 수업" desc="학생들이 코드로 들어올 수 있는 수업이에요" />
        {sessions === null ? (
          <div className="h-48 animate-pulse rounded-3xl bg-slate-200/70" />
        ) : open.length === 0 ? (
          <EmptyState icon="🌤" title="오늘 수업을 열어 볼까요?" desc="학급과 수업 자료를 고르면 참여 코드와 QR이 바로 만들어져요.">
            <Button size="lg" onClick={() => setSheet({})}>
              🚀 새 수업 열기
            </Button>
          </EmptyState>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {open.map((s, i) => (
              <LiveCard key={s.id} s={s} total={totalOf(s)} hero={i === 0} />
            ))}
          </div>
        )}
      </section>

      {/* 빠르게 시작 */}
      <section>
        <SectionTitle title="빠르게 시작" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <QuickTile color="bg-emerald-50 ring-emerald-100" icon="🖊️" title="전자칠판 바로 필기" desc="손가락·전자펜으로 슬라이드 위 판서 및 새 판 추가" to="/board" />
          <QuickTile color="bg-amber-50 ring-amber-100" icon="🧩" title="수업 자료 만들기" desc="수업 흐름·빈 슬라이드·AI 개요로 자료 제작" to="/t/lessons?recipe=1" />
          <QuickTile color="bg-violet-50 ring-violet-100" icon="📝" title="과제 · 수행평가 관리" desc="제출 현황 확인 및 점수·피드백 채점" to="/t/assignments" />
          <QuickTile color="bg-sky-50 ring-sky-100" icon="📋" title="태도 평가 · 생기부" desc="수업 활동 기반 태도 채점 및 NEIS 세특 초안 작성" to="/t/records" />
        </div>
      </section>

      {/* 내 학급 */}
      <section id="classes" className="scroll-mt-24">
        <SectionTitle title="내 학급 (반·교과)" desc="학급별 학생 활동은 참여 기록에서 모아 볼 수 있어요" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {classes.map((c) => {
            const ss = byClass.get(c.id) || []
            const last = ss[0]
            return (
              <div key={c.id} className="flex flex-col rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl text-lg font-black text-slate-700" style={{ background: tint(c.label) }}>
                    {c.label.slice(0, 2)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-lg font-bold text-slate-900">{c.label}</div>
                    <div className="text-sm text-slate-500">{ss.length ? `수업 ${ss.length}회 · 마지막 ${ago(last.createdAt)}` : '아직 연 수업이 없어요'}</div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link to={c.id.startsWith('demo-') ? '/t/assignments' : `/t/classes/${c.id}/records`} className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-slate-100 px-3 font-semibold text-slate-700 hover:bg-slate-200">
                    {c.id.startsWith('demo-') ? '📝 과제·채점' : '📒 참여 기록'}
                  </Link>
                  {last && (
                    <Link to={last.isLocalDemo ? '/board' : `/t/${last.id}/presenter`} className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-brand-soft px-3 font-semibold text-brand-dark hover:brightness-95">
                      {last.isLocalDemo ? '🖊️ 전자칠판' : '▶ 이어서 하기'}
                    </Link>
                  )}
                </div>
              </div>
            )
          })}
          <button type="button" onClick={() => setSheet({ newClass: true })} className="flex min-h-[140px] flex-col items-center justify-center gap-1 rounded-3xl border-2 border-dashed border-slate-300 text-slate-500 transition hover:border-brand hover:text-brand">
            <span className="text-3xl">＋</span>
            <span className="font-semibold">새 학급으로 수업 열기</span>
          </button>
        </div>
      </section>

      {/* 최근 수업 자료 */}
      <section>
        <SectionTitle title="최근 수업 자료" action={<Link to="/t/lessons" className="text-sm font-semibold text-brand hover:underline">자료실 전체 보기 →</Link>} />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[...recentLessons, ...Object.values(BUILTIN_LESSONS).map((l) => ({ ...l, builtin: true }))].slice(0, 4).map((l) => (
            <Link key={l.id} to={l.builtin ? '/t/lessons' : `/t/lessons/${l.id}/edit`} className="group overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md">
              <LessonThumb lesson={l} />
              <div className="p-3">
                <div className="truncate font-bold text-slate-900 group-hover:text-brand">{l.title}</div>
                <div className="text-xs text-slate-500">{l.builtin ? '⭐ 기본 수업' : `${l.slideOrder?.length || 0}장 · ${ago(l.updatedAt)} 수정`}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 최근 수업 */}
      <section>
        <SectionTitle title="최근 수업" />
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {[
            ['all', '전체'],
            ['open', '열림'],
            ['closed', '닫힘'],
          ].map(([v, l]) => (
            <Chip key={v} active={filter === v} onClick={() => setFilter(v)} className="!min-h-[40px] !px-4 text-sm">
              {l}
            </Chip>
          ))}
          {classes.length > 1 && (
            <select className="min-h-[40px] rounded-full border-2 border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
              <option value="">모든 학급</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
        </div>
        {sessions === null ? (
          <div className="h-40 animate-pulse rounded-3xl bg-slate-200/70" />
        ) : filtered.length === 0 ? (
          <p className="rounded-2xl bg-white px-5 py-6 text-center text-slate-500 ring-1 ring-slate-200">{list.length ? '조건에 맞는 수업이 없어요' : '아직 연 수업이 없어요'}</p>
        ) : (
          <div className="divide-y divide-slate-100 rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
            {shown.map((s) => (
              <SessionRow key={s.id} s={s} onToggleActive={onToggleActive} onToggleBrowse={onToggleBrowse} />
            ))}
            {filtered.length > 8 && (
              <button type="button" className="min-h-[52px] w-full text-sm font-semibold text-brand hover:bg-slate-50" onClick={() => setShowAll((v) => !v)}>
                {showAll ? '접기' : `더 보기 (${filtered.length - 8}개)`}
              </button>
            )}
          </div>
        )}
      </section>

      {sheet && (
        <NewSessionSheet classes={classes} lessons={lessons} sessions={list} startNewClass={sheet.newClass} onClose={() => setSheet(null)} onCreate={onCreate} />
      )}
    </div>
  )
}

function SectionTitle({ title, desc, action }) {
  return (
    <div className="mb-4 flex items-end gap-3">
      <div className="flex-1">
        <h2 className="text-xl font-extrabold text-slate-900">{title}</h2>
        {desc && <p className="text-sm text-slate-500">{desc}</p>}
      </div>
      {action}
    </div>
  )
}

function LiveCard({ s, total, hero }) {
  const now = (s.currentSlide ?? 0) + 1
  const pct = total ? Math.min(100, Math.round((now / total) * 100)) : 0
  return (
    <div className={`relative overflow-hidden rounded-3xl p-6 shadow-lg ${hero ? 'bg-gradient-to-br from-brand-dark via-brand to-brand-light text-white lg:col-span-2' : 'bg-white text-slate-900 ring-1 ring-slate-200'}`}>
      {hero && <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '32px 32px' }} />}
      <div className="relative flex flex-wrap items-start gap-6">
        <div className="min-w-0 flex-1">
          <div className={`flex items-center gap-2 text-sm font-semibold ${hero ? 'text-emerald-300' : 'text-emerald-600'}`}>
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </span>
            열림 · {ago(s.createdAt)} 시작
          </div>
          <div className={`mt-2 font-extrabold ${hero ? 'text-3xl' : 'text-xl'}`}>{s.classLabel}</div>
          <div className={`truncate ${hero ? 'text-lg text-white/80' : 'text-slate-500'}`}>{s.lessonTitle || BUILTIN_LESSONS[DEFAULT_LESSON_ID].title}</div>
          {total > 0 && (
            <div className="mt-4 max-w-md">
              <div className={`mb-1 flex justify-between text-xs ${hero ? 'text-white/70' : 'text-slate-500'}`}>
                <span>진행</span>
                <span className="tabular-nums">
                  {now} / {total}장
                </span>
              </div>
              <div className={`h-2 overflow-hidden rounded-full ${hero ? 'bg-white/20' : 'bg-slate-100'}`}>
                <div className={`h-full rounded-full ${hero ? 'bg-emerald-300' : 'bg-brand'}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}
        </div>
        <div className={`rounded-2xl px-5 py-3 text-center ${hero ? 'bg-white/10 ring-1 ring-white/20' : 'bg-slate-50 ring-1 ring-slate-200'}`}>
          <div className={`text-xs ${hero ? 'text-white/70' : 'text-slate-500'}`}>참여 코드</div>
          <div className="font-mono text-3xl font-black tracking-[0.2em]">{s.code}</div>
        </div>
      </div>
      <div className="relative mt-5 flex flex-wrap gap-2">
        <Link to={s.isLocalDemo ? '/board' : `/t/${s.id}/presenter`} className={`inline-flex min-h-[48px] items-center rounded-xl px-5 font-bold ${hero ? 'bg-white text-brand-dark hover:bg-slate-100' : 'bg-brand text-white hover:bg-brand-dark'}`}>
          {s.isLocalDemo ? '🖊️ 전자칠판에서 필기하기' : '🎤 이어서 수업하기'}
        </Link>
        {!s.isLocalDemo && (
          <>
            <Link to={`/t/${s.id}/screen?mode=projector`} className={`inline-flex min-h-[48px] items-center rounded-xl px-4 font-semibold ${hero ? 'bg-white/15 hover:bg-white/25' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
              📽️ 프로젝터
            </Link>
            <Link to={`/t/${s.id}/screen?pen=1&mode=tablet`} className={`inline-flex min-h-[48px] items-center rounded-xl px-4 font-semibold ${hero ? 'bg-white/15 hover:bg-white/25' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
              📱 태블릿 판서
            </Link>
            <Link to={`/t/${s.id}/board`} className={`inline-flex min-h-[48px] items-center rounded-xl px-4 font-semibold ${hero ? 'bg-white/15 hover:bg-white/25' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
              📋 응답 모아보기
            </Link>
          </>
        )}
        {s.isLocalDemo && (
          <Link to="/t/assignments" className={`inline-flex min-h-[48px] items-center rounded-xl px-4 font-semibold ${hero ? 'bg-white/15 hover:bg-white/25' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
            📝 과제·수행평가 채점
          </Link>
        )}
      </div>
    </div>
  )
}

function QuickTile({ color, icon, title, desc, onClick, to, href }) {
  const cls = `flex min-h-[112px] items-start gap-4 rounded-3xl p-5 text-left ring-1 transition hover:-translate-y-0.5 hover:shadow-md ${color}`
  const body = (
    <>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm">{icon}</span>
      <span>
        <span className="block font-bold text-slate-900">{title}</span>
        <span className="mt-0.5 block text-sm text-slate-500">{desc}</span>
      </span>
    </>
  )
  if (to) return <Link to={to} className={cls}>{body}</Link>
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={cls}>{body}</a>
  return <button type="button" onClick={onClick} className={cls}>{body}</button>
}

function SessionRow({ s, onToggleActive, onToggleBrowse }) {
  const [menu, setMenu] = useState(false)
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard?.writeText(s.code).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }
  return (
    <div className={`flex flex-wrap items-center gap-3 px-5 py-4 ${s.active ? '' : 'bg-slate-50/60'}`}>
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${s.active ? 'bg-emerald-500' : 'bg-slate-300'}`} title={s.active ? '열림' : '닫힘'} />
      <div className="min-w-0 flex-1">
        <div className="truncate font-bold text-slate-900">
          {s.classLabel} <span className="font-normal text-slate-500">· {s.lessonTitle || BUILTIN_LESSONS[DEFAULT_LESSON_ID].title}</span>
        </div>
        <div className="text-sm text-slate-500">
          {ago(s.createdAt)} · 코드 <span className="font-mono font-semibold text-slate-700">{s.code}</span> · {s.groupCount ? `${s.groupCount}개 모둠` : '모둠 없음'}
          {s.lessonIds?.length > 1 && ` · 자료 ${s.lessonIds.length}개`}
          {!s.active && ' · 닫힘'}
          {s.active && s.browse && ' · 📖 넘겨 보기 중'}
        </div>
      </div>
      <Link to={s.isLocalDemo ? '/board' : `/t/${s.id}/presenter`} className="inline-flex min-h-[44px] items-center rounded-xl bg-brand px-4 font-semibold text-white hover:bg-brand-dark">
        {s.isLocalDemo ? '🖊️ 전자칠판' : '🎤 발표자'}
      </Link>
      <Link to={s.isLocalDemo ? '/t/assignments' : `/t/${s.id}/board`} className="inline-flex min-h-[44px] items-center rounded-xl bg-slate-100 px-4 font-semibold text-slate-700 hover:bg-slate-200">
        {s.isLocalDemo ? '📝 채점' : '📋 모아보기'}
      </Link>
      <div className="relative">
        <button type="button" aria-label="더 보기" className="h-11 w-11 rounded-xl text-xl text-slate-500 hover:bg-slate-100" onClick={() => setMenu((v) => !v)}>
          ⋯
        </button>
        {menu && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
            <div className="absolute right-0 top-12 z-20 w-48 overflow-hidden rounded-2xl bg-white py-1 shadow-xl ring-1 ring-slate-200">
              <MenuItem onClick={() => (setMenu(false), onToggleActive(s))}>{s.active ? '🔒 참여 닫기' : '🔓 다시 열기'}</MenuItem>
              {s.active && <MenuItem onClick={() => (setMenu(false), onToggleBrowse(s))}>{s.browse ? '📖 넘겨 보기 끄기' : '📖 학생 넘겨 보기 켜기'}</MenuItem>}
              <MenuItem to={`/t/${s.id}/screen?mode=projector`}>📽️ 프로젝터 화면</MenuItem>
              <MenuItem to={`/t/${s.id}/screen?pen=1&mode=tablet`}>📱 태블릿 판서</MenuItem>
              <MenuItem onClick={copy}>{copied ? '✓ 복사했어요' : '📋 참여 코드 복사'}</MenuItem>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function MenuItem({ onClick, to, children }) {
  const cls = 'flex min-h-[48px] w-full items-center px-4 text-left text-sm font-medium text-slate-700 hover:bg-slate-50'
  return to ? <Link to={to} className={cls}>{children}</Link> : <button type="button" className={cls} onClick={onClick}>{children}</button>
}
