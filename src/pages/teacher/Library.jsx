import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.jsx'
import { copyLesson, createLesson, deleteLesson, listMyLessons, listSharedLessons, loadLessonOnce, updateLessonMeta } from '../../services/lessons.js'
import { BUILTIN_LESSONS } from '../../lessons/builtin/index.js'
import { LAYOUTS, starterSlides } from '../../lessons/layouts.js'
import RecipeWizard from './editor/RecipeWizard.jsx'
import { Button, EmptyState, PageHeader } from '../../components/common/ui.jsx'
import LessonThumb from '../../components/teacher/LessonThumb.jsx'
import { freshIds } from '../../lessons/lessonFile.js'
import { readLessonText } from '../../lessons/outline.js'
import AiLessonSheet from '../../components/teacher/AiLessonSheet.jsx'

const GRID = 'grid gap-5 sm:grid-cols-2 xl:grid-cols-3'

// 자료 카드: 첫 슬라이드 축소판 + 제목 + 동작 버튼
function LibCard({ lesson, sub, badge, to, children }) {
  const thumb = <LessonThumb lesson={lesson} />
  return (
    <div className="flex flex-col overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200 transition hover:shadow-md">
      <div className="relative">
        {to ? <Link to={to}>{thumb}</Link> : thumb}
        {badge && <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold text-slate-700 shadow-sm">{badge}</span>}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <div className="truncate text-lg font-bold text-slate-900">{lesson.title}</div>
          <div className="truncate text-sm text-slate-500">{sub}</div>
        </div>
        <div className="mt-auto">{children}</div>
      </div>
    </div>
  )
}

// 수업 자료실: 내 자료 · 공유 자료 · 기본 수업
export default function Library() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [mine, setMine] = useState(null)
  const [shared, setShared] = useState([])
  const [busy, setBusy] = useState('')

  const reload = () => {
    if (user?.isLocal) {
      setMine([])
      setShared([])
      return
    }
    listMyLessons(user.uid).then(setMine).catch(() => setMine([]))
    listSharedLessons().then((l) => setShared(l.filter((x) => x.ownerUid !== user.uid))).catch(() => setShared([]))
  }
  useEffect(reload, [])

  const run = async (key, fn) => {
    setBusy(key)
    try {
      await fn()
    } catch (e) {
      console.error(e)
      alert('작업을 끝내지 못했어요. 다시 시도해 주세요.')
    } finally {
      setBusy('')
    }
  }

  // 교사 홈의 '수업 흐름으로 자료 만들기'는 ?recipe=1로 들어와 도우미를 바로 연다
  const [params, setParams] = useSearchParams()
  const [recipeOpen, setRecipeOpenState] = useState(params.has('recipe'))
  const setRecipeOpen = (v) => {
    setRecipeOpenState(v)
    if (!v && params.has('recipe')) setParams({}, { replace: true })
  }
  // 📦 수업 자료 파일(.json)로 새 자료 — 다른 계정에서 내보낸 자료·미리 만들어 둔 자료
  const fileRef = useRef(null)
  const createFromFile = (file) =>
    run('new', async () => {
      let parsed
      try {
        // 내보낸 자료 파일·AI가 만든 개요 둘 다
        parsed = readLessonText(await file.text())
      } catch (e) {
        return alert(e.message)
      }
      const { meta, slides } = parsed
      if (isLocal) return navigate('/t/lessons/demo/edit')
      navigate(`/t/lessons/${await createLesson(user, meta, freshIds(slides))}/edit`)
    })
  const [aiOpen, setAiOpen] = useState(false)
  const isLocal = Boolean(user?.isLocal)
  const createFromAi = async ({ meta, slides }) => {
    if (isLocal) return navigate('/t/lessons/demo/edit')
    navigate(`/t/lessons/${await createLesson(user, meta, freshIds(slides))}/edit`)
  }
  const createNew = () => run('new', async () => {
    if (isLocal) return navigate('/t/lessons/demo/edit')
    navigate(`/t/lessons/${await createLesson(user, { title: '새 수업 자료' }, starterSlides())}/edit`)
  })
  // 표지 + 고른 수업 흐름으로 새 자료
  const createFromRecipe = (slides, recipe) =>
    run('new', async () => {
      setRecipeOpen(false)
      if (isLocal) return navigate('/t/lessons/demo/edit')
      const cover = LAYOUTS.find((l) => l.id === 'cover').make()
      navigate(`/t/lessons/${await createLesson(user, { title: recipe.label }, [cover, ...slides])}/edit`)
    })
  const copyFrom = (source) =>
    run(source.id, async () => {
      if (isLocal) return navigate('/t/lessons/demo/edit')
      const full = source.builtin ? source : await loadLessonOnce(source.id)
      navigate(`/t/lessons/${await copyLesson(user, full)}/edit`)
    })

  return (
    <div className="space-y-10">
      {aiOpen && <AiLessonSheet onClose={() => setAiOpen(false)} onCreate={createFromAi} />}
      <PageHeader title="📚 수업 자료" desc="슬라이드에 실시간 참여 활동을 얹어 수업 자료를 만들고 공유해요">
        <Button variant="accent" onClick={() => setRecipeOpen(true)} disabled={busy === 'new'}>
          🧩 수업 흐름으로 시작
        </Button>
        <Button variant="outline" onClick={createNew} disabled={busy === 'new'}>
          + 빈 자료로 시작
        </Button>
        <Button variant="soft" onClick={() => setAiOpen(true)} disabled={busy === 'new'} title="내가 쓰는 AI(ChatGPT·Claude·Gemini)에게 양식을 알려 주고 만든 자료를 올리기">
          🤖 AI로 자료 만들기
        </Button>
        <Button variant="ghost" onClick={() => fileRef.current.click()} disabled={busy === 'new'} title="다른 계정에서 내보낸 자료나 미리 만들어 둔 .classlive.json 파일로 새 자료 만들기">
          📦 자료 파일로 새 자료
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) createFromFile(f)
          }}
        />
      </PageHeader>

      <section>
        <h2 className="mb-4 text-xl font-extrabold text-slate-900">내 자료</h2>
        {mine === null ? (
          <div className="h-48 animate-pulse rounded-3xl bg-slate-200/70" />
        ) : mine.length === 0 ? (
          <EmptyState icon="🎨" title="아직 만든 자료가 없어요" desc="수업 흐름으로 시작하거나, 아래 기본 강의를 복사해 고쳐 써 보세요.">
            <Button variant="accent" onClick={() => setRecipeOpen(true)}>
              🧩 수업 흐름으로 시작
            </Button>
          </EmptyState>
        ) : (
          <div className={GRID}>
            {mine.map((l) => (
              <LibCard key={l.id} lesson={l} sub={`${l.slideOrder?.length || 0}장 · ${l.updatedAt?.toDate?.().toLocaleDateString('ko-KR') || ''} 수정`} badge={l.shared ? '🌐 공유 중' : null} to={`/t/lessons/${l.id}/edit`}>
                <div className="flex flex-wrap gap-2">
                  <Link to={`/t/lessons/${l.id}/edit`} className="inline-flex min-h-[44px] items-center rounded-lg bg-brand px-4 font-medium text-white">
                    ✏️ 편집
                  </Link>
                  <a href={`/preview?lesson=${l.id}&mode=stage`} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center rounded-lg bg-brand-soft px-4 font-medium text-brand-dark">
                    ▶ 미리보기
                  </a>
                  <Button variant="outline" size="sm" disabled={busy === l.id} onClick={() => run(l.id, async () => { await updateLessonMeta(l.id, { shared: !l.shared }); reload() })}>
                    {l.shared ? '🌐 공유 중 · 끄기' : '공유하기'}
                  </Button>
                  <Button variant="ghost" size="sm" disabled={busy === l.id} onClick={() => window.confirm(`'${l.title}' 자료를 지울까요? 되돌릴 수 없습니다.`) && run(l.id, async () => { await deleteLesson(l.id); reload() })}>
                    삭제
                  </Button>
                </div>
              </LibCard>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-4 text-xl font-extrabold text-slate-900">기본 샘플 수업</h2>
        <div className={GRID}>
          {Object.values(BUILTIN_LESSONS).map((l) => (
            <LibCard key={l.id} lesson={l} sub={`${l.subject} · ${l.unit} · ${l.slides.length}장`} badge="⭐ 기본">
              <div className="flex flex-wrap gap-2">
                <a href={`/preview?mode=stage`} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center rounded-lg bg-brand-soft px-4 font-medium text-brand-dark">
                  ▶ 미리보기
                </a>
                <Link to="/board" className="inline-flex min-h-[44px] items-center rounded-lg bg-brand px-4 font-medium text-white">
                  🖊️ 전자칠판 필기
                </Link>
                <Button variant="outline" size="sm" disabled={busy === l.id} onClick={() => copyFrom(l)}>
                  내 자료로 복사해 고치기
                </Button>
              </div>
            </LibCard>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-extrabold text-slate-900">다른 선생님이 공유한 자료</h2>
        {shared.length === 0 ? (
          <p className="rounded-2xl bg-white px-5 py-6 text-center text-slate-500 ring-1 ring-slate-200">아직 공유된 자료가 없어요.</p>
        ) : (
          <div className={GRID}>
            {shared.map((l) => (
              <LibCard key={l.id} lesson={l} sub={`${l.ownerName} · ${l.slideOrder?.length || 0}장`}>
                <div className="flex flex-wrap gap-2">
                  <a href={`/preview?lesson=${l.id}&mode=stage`} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center rounded-lg bg-brand-soft px-4 font-medium text-brand-dark">
                    ▶ 미리보기
                  </a>
                  <Button variant="outline" size="sm" disabled={busy === l.id} onClick={() => copyFrom(l)}>
                    내 자료로 복사
                  </Button>
                </div>
              </LibCard>
            ))}
          </div>
        )}
      </section>
      {recipeOpen && <RecipeWizard onClose={() => setRecipeOpen(false)} onInsert={createFromRecipe} insertLabel="이 흐름으로 새 자료 만들기" />}
    </div>
  )
}
