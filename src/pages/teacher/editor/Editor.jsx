import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../../hooks/useAuth.jsx'
import { useAutosave } from '../../../hooks/useAutosave.js'
import { deleteSlide, loadLessonOnce, saveSlide, updateLessonMeta } from '../../../services/lessons.js'
import { uploadLessonImage } from '../../../services/storage.js'
import { buildIndex, isVersion, versionLabel } from '../../../lessons/lessonIndex.js'
import { LAYOUTS, changeLayout, starterSlides } from '../../../lessons/layouts.js'
import { THEMES, applyTheme, themeById } from '../../../lessons/themes.js'
import { SEMANTIC_WEB_LESSON } from '../../../lessons/builtin/semanticWeb.js'
import { DEFAULT_BG, STAGE_H, STAGE_W, newElement, shortId } from '../../../lessons/model.js'
import SlideCanvas from '../../../components/canvas/SlideCanvas.jsx'
import { ScaledStage } from '../../../components/slides/Stage.jsx'
import { SaveBadge, Spinner } from '../../../components/common/ui.jsx'
import CanvasEditor from './CanvasEditor.jsx'
import Inspector from './Inspector.jsx'
import RichToolbar from './RichToolbar.jsx'
import MediaPicker, { CropModal } from './MediaPicker.jsx'
import RecipeWizard from './RecipeWizard.jsx'
import StudentPreview from './StudentPreview.jsx'
import ImportSheet from '../../../components/teacher/ImportSheet.jsx'
import { parseYoutube } from '../../../lib/youtube.js'
import { downloadLessonFile } from '../../../lessons/lessonFile.js'

// 도형 고르기 창에서 고른 도형 → 요소
function shapeElement(sh) {
  const line = ['arrow', 'line'].includes(sh.shape)
  const bubble = sh.shape === 'bubble'
  const style = line
    ? { shape: sh.shape, stroke: '#334155', strokeWidth: 6, fill: 'transparent' }
    : { shape: sh.shape, fill: bubble ? '#ffffff' : '#cffafe', stroke: bubble ? '#334155' : 'transparent', strokeWidth: bubble ? 3 : 0, radius: 24 }
  return newElement('shape', { w: sh.w, h: sh.h, style })
}

// ── 실행 취소 기록: slides 배열 전체를 스냅숏으로 ──
function historyReducer(state, action) {
  switch (action.type) {
    case 'load':
      return { past: [], present: action.slides, future: [] }
    case 'set':
      if (action.slides === state.present) return state
      return { past: [...state.past, state.present].slice(-100), present: action.slides, future: [] }
    case 'undo':
      if (!state.past.length) return state
      return { past: state.past.slice(0, -1), present: state.past[state.past.length - 1], future: [state.present, ...state.future] }
    case 'redo':
      if (!state.future.length) return state
      return { past: [...state.past, state.present], present: state.future[0], future: state.future.slice(1) }
    default:
      return state
  }
}

// 레이아웃 고르기 격자 (슬라이드 추가 · 형식 바꾸기 공용)
export function LayoutGrid({ onPick }) {
  return LAYOUTS.map((l) => (
    <button key={l.id} className="flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-slate-100" onClick={() => onPick(l)}>
      <span>{l.icon}</span>
      {l.label}
    </button>
  ))
}

const cloneSlide = (s) => {
  const id = shortId('s')
  return {
    ...structuredClone(s),
    id,
    elements: s.elements.map((e) => ({ ...structuredClone(e), id: shortId('e') })),
    activity: s.activity ? { ...structuredClone(s.activity), id } : null,
  }
}

// demo: 개발용 — 로그인·저장 없이 메모리에서만 편집 (npm run dev의 /dev/editor)
export default function Editor({ demo = false }) {
  const params = useParams()
  const lessonId = demo ? 'demo' : params.lessonId
  const { user } = useAuth()
  const [meta, setMeta] = useState(undefined)
  const [hist, dispatch] = useReducer(historyReducer, { past: [], present: [], future: [] })
  const slides = hist.present
  const [current, setCurrent] = useState(0)
  const [selected, setSelected] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [tab, setTab] = useState('element')
  const [layoutMenu, setLayoutMenu] = useState(false)
  const [changeMenu, setChangeMenu] = useState(null) // 형식 바꾸기 창을 연 슬라이드 위치
  const [picker, setPicker] = useState(false)
  const [themeMenu, setThemeMenu] = useState(false)
  const [recipeOpen, setRecipeOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [studentView, setStudentView] = useState(() => {
    try {
      return localStorage.getItem('classroom-live:editorStudentView') === '1'
    } catch {
      return false
    }
  })
  const toggleStudentView = () =>
    setStudentView((v) => {
      try {
        localStorage.setItem('classroom-live:editorStudentView', v ? '0' : '1')
      } catch {}
      return !v
    })
  const [cropId, setCropId] = useState(null)
  const clipboard = useRef([])
  const fileRef = useRef(null)
  const imageTarget = useRef(null)
  const saved = useRef(null) // 마지막으로 저장한 slides (무엇이 바뀌었는지 비교용)

  // 저장: 바뀐 슬라이드만, 순서·메타는 따로
  const { schedule, flush, status } = useAutosave(async (batch) => {
    if (demo) return
    for (const [key, value] of Object.entries(batch)) {
      if (key === '__meta') await updateLessonMeta(lessonId, value)
      else if (key.startsWith('__delete:')) await deleteSlide(lessonId, key.slice(9), value)
      else await saveSlide(lessonId, value)
    }
  }, 1200)

  useEffect(() => {
    const load = demo ? Promise.resolve({ id: 'demo', title: '데모 수업 자료', ownerUid: 'demo', slides: [...starterSlides(), ...SEMANTIC_WEB_LESSON.slides.slice(1, 4)] }) : loadLessonOnce(lessonId)
    load.then((l) => {
      if (!l) return setMeta(null)
      const { slides: loaded, ...m } = l
      setMeta(m)
      saved.current = loaded
      dispatch({ type: 'load', slides: loaded })
    })
  }, [lessonId])

  // slides가 바뀔 때마다 저장할 것을 계산한다 (실행 취소·다시 실행도 같은 경로)
  useEffect(() => {
    const prev = saved.current
    if (!prev || prev === slides) return
    const prevById = new Map(prev.map((s) => [s.id, s]))
    for (const s of slides) if (prevById.get(s.id) !== s) schedule(s.id, s)
    const order = slides.map((s) => s.id)
    if (order.join() !== prev.map((s) => s.id).join()) {
      for (const p of prev) if (!order.includes(p.id)) schedule(`__delete:${p.id}`, order)
      schedule('__meta', { title: meta?.title || '', slideOrder: order })
    }
    saved.current = slides
  }, [slides])

  const lessonIndex = useMemo(() => buildIndex({ slides }), [slides])
  const slide = slides[Math.min(current, slides.length - 1)]
  const selectedEls = slide ? slide.elements.filter((e) => selected.includes(e.id)) : []

  const setSlides = (next) => dispatch({ type: 'set', slides: next })
  const updateSlide = (patch, idx = current) => setSlides(slides.map((s, i) => (i === idx ? { ...s, ...patch } : s)))
  const updateElements = (patches) =>
    updateSlide({
      elements: slide.elements.map((e) => {
        const p = patches[e.id]
        if (!p) return e
        return { ...e, ...p, style: p.style ? { ...e.style, ...p.style } : e.style, content: p.content ? { ...e.content, ...p.content } : e.content }
      }),
    })
  const addElements = (els) => {
    const maxZ = Math.max(0, ...slide.elements.map((e) => e.z ?? 0))
    const placed = els.map((e, i) => ({ ...e, z: maxZ + 1 + i }))
    updateSlide({ elements: [...slide.elements, ...placed] })
    setSelected(placed.map((e) => e.id))
    setTab('element')
  }

  const actions = {
    remove: () => {
      updateSlide({ elements: slide.elements.filter((e) => !selected.includes(e.id)) })
      setSelected([])
    },
    duplicate: () => addElements(selectedEls.map((e) => ({ ...structuredClone(e), id: shortId('e'), x: e.x + 30, y: e.y + 30 }))),
    order: (where) => {
      const zs = slide.elements.map((e) => e.z ?? 0)
      const z = where === 'front' ? Math.max(...zs) + 1 : Math.min(...zs) - 1
      updateElements(Object.fromEntries(selected.map((id) => [id, { z }])))
    },
    align: (where) => {
      const pos = (e) =>
        ({
          left: { x: 80 },
          center: { x: Math.round((STAGE_W - e.w) / 2) },
          right: { x: STAGE_W - 80 - e.w },
          top: { y: 60 },
          middle: { y: Math.round((STAGE_H - e.h) / 2) },
          bottom: { y: STAGE_H - 60 - e.h },
        })[where]
      updateElements(Object.fromEntries(selectedEls.map((e) => [e.id, pos(e)])))
    },
    group: () => {
      if (selected.length < 2) return
      const groupId = shortId('g')
      updateElements(Object.fromEntries(selected.map((id) => [id, { groupId }])))
    },
    ungroup: () => updateElements(Object.fromEntries(selected.map((id) => [id, { groupId: null }]))),
    lock: (locked) => updateElements(Object.fromEntries(selected.map((id) => [id, { locked }]))),
    copy: () => (clipboard.current = structuredClone(selectedEls)),
    paste: () => clipboard.current.length && addElements(clipboard.current.map((x) => ({ ...structuredClone(x), id: shortId('e'), groupId: null, x: x.x + 30, y: x.y + 30 }))),
    // 간격 똑같이: 양 끝 요소는 그대로, 사이 요소들을 같은 간격으로
    distribute: (axis) => {
      if (selectedEls.length < 3) return
      const [pos, size] = axis === 'h' ? ['x', 'w'] : ['y', 'h']
      const list = [...selectedEls].sort((a, b) => a[pos] - b[pos])
      const total = list.reduce((sum, e) => sum + e[size], 0)
      const span = list[list.length - 1][pos] + list[list.length - 1][size] - list[0][pos]
      const gap = (span - total) / (list.length - 1)
      let cur = list[0][pos]
      const patches = {}
      for (const e of list) {
        patches[e.id] = { [pos]: Math.round(cur) }
        cur += e[size] + gap
      }
      updateElements(patches)
    },
    crop: (id) => setCropId(id),
    // 첫 슬라이드 배경색 = 자료 전체 배경색: 첫 장과 같은 색(또는 기본색)인 장은 함께 바뀌고, 따로 바꾼 장은 그대로
    firstSlide: current === 0,
    background: (v) => {
      if (current !== 0) return updateSlide({ background: v })
      const old = slides[0].background || DEFAULT_BG
      setSlides(slides.map((s, i) => (i === 0 || [old, DEFAULT_BG, undefined, ''].includes(s.background) ? { ...s, background: v } : s)))
    },
    backgroundFile: async (file) => {
      try {
        const { src } = await uploadLessonImage(lessonId, file)
        updateSlide({ backgroundImage: { src, dim: slide.backgroundImage?.dim ?? 0.35 } })
      } catch (e) {
        alert('배경 그림을 올리지 못했어요.\n\n' + (e.code || e.message))
      }
    },
    replaceImage: (id) => {
      imageTarget.current = id
      fileRef.current.click()
    },
  }

  // 그림 크기를 무대에 맞게 줄여 넣는다 (at: 끌어 놓은 위치)
  const imageElement = ({ src, w, h, gif }, at) => {
    const fit = Math.min(1, 1200 / w, 700 / h)
    const ew = Math.round(w * fit)
    const eh = Math.round(h * fit)
    const pos = at ? { x: Math.round(at.x - ew / 2), y: Math.round(at.y - eh / 2) } : {}
    return newElement('image', { w: ew, h: eh, ...pos, content: { src, nw: w, nh: h, ...(gif ? { gif } : {}) } })
  }
  const insertImageFile = async (files, at) => {
    const list = Array.isArray(files) ? files : [files]
    try {
      const uploaded = []
      for (const f of list) uploaded.push(await uploadLessonImage(lessonId, f))
      if (imageTarget.current) updateElements({ [imageTarget.current]: { content: { src: uploaded[0].src, nw: uploaded[0].w, nh: uploaded[0].h, gif: Boolean(uploaded[0].gif), crop: null } } })
      else addElements(uploaded.map((u, i) => imageElement(u, at && { x: at.x + i * 40, y: at.y + i * 40 })))
    } catch (e) {
      console.error(e)
      alert('그림을 올리지 못했어요. 그림 저장소(Storage) 설정이 끝났는지 확인해 주세요.\n\n' + (e.code || e.message))
    } finally {
      imageTarget.current = null
    }
  }

  // 모둠별 버전 장은 기본 장 바로 뒤에 붙어 다닌다: i번 장이 속한 묶음의 [시작, 끝] (끝 포함)
  const blockOf = (i, list = slides) => {
    let start = i
    while (start > 0 && isVersion(list[start])) start--
    let end = start
    while (end + 1 < list.length && list[end + 1].groupOf === list[start].id) end++
    return [start, end]
  }
  // 새 장은 첫 슬라이드 배경색을 따른다 (단원 구분처럼 배경색이 정해진 레이아웃은 그대로)
  const followFirstBg = (list) => {
    const bg = slides[0]?.background
    return bg ? list.map((s) => (!s.background || s.background === DEFAULT_BG || (meta.theme && s.background === themeById(meta.theme)?.bg) ? { ...s, background: bg } : s)) : list
  }
  // 새 장은 지금 장이 속한 묶음 뒤에 끼운다
  const insertAt = () => (slides.length ? blockOf(Math.min(current, slides.length - 1))[1] + 1 : 0)
  const addSlide = (layout) => {
    const made = layout.make()
    const s = followFirstBg(meta.theme ? applyTheme([made], themeById(meta.theme)) : [made])[0]
    const at = insertAt()
    setSlides([...slides.slice(0, at), s, ...slides.slice(at)])
    setCurrent(at)
    setSelected([])
    setLayoutMenu(false)
  }
  // 수업 흐름(레시피)·가져온 PPT 묶음을 지금 슬라이드 뒤에 한 번에 끼운다 (Ctrl+Z 한 번으로 모두 빠짐)
  // 가져온 자료는 원본 색을 지키도록 테마를 입히지 않는다
  const insertSlides = (list, { theme = true } = {}) => {
    const themed = theme ? followFirstBg(meta.theme ? applyTheme(list, themeById(meta.theme)) : list) : list
    const at = insertAt()
    setSlides([...slides.slice(0, at), ...themed, ...slides.slice(at)])
    setCurrent(at)
    setSelected([])
    setRecipeOpen(false)
    setImportOpen(false)
  }
  // 유튜브 영상: 주소를 받아 16:9 상자로
  const addVideo = () => {
    const url = window.prompt('유튜브 영상 주소를 붙여넣어 주세요 (예: https://youtu.be/…)')
    if (!url) return
    const v = parseYoutube(url)
    if (!v) return alert('유튜브 영상 주소를 알아보지 못했어요.')
    addElements([newElement('video', { content: { youtubeId: v.id, start: v.start || 0, end: 0 } })])
  }
  // 기본 장을 지우면 그 장의 모둠별 버전도 함께 지운다
  const removeSlide = (i) => {
    const s = slides[i]
    const [start, end] = isVersion(s) ? [i, i] : blockOf(i)
    if (slides.length - (end - start + 1) < 1) return
    const extra = end - start
    if (!window.confirm(isVersion(s) ? '이 팀 버전을 지울까요?' : extra ? `이 슬라이드와 팀별 버전 ${extra}개를 함께 지울까요?` : '이 슬라이드를 지울까요?')) return
    setSlides([...slides.slice(0, start), ...slides.slice(end + 1)])
    setCurrent(Math.max(0, Math.min(start > 0 && isVersion(s) ? start - 1 : start, slides.length - (end - start + 1) - 1)))
    setSelected([])
  }
  // 묶음째 옮긴다. 버전 장은 자기 묶음 안에서만 순서를 바꾼다
  const moveSlide = (from, to) => {
    if (to < 0 || to >= slides.length || from === to) return
    if (isVersion(slides[from])) {
      const [start, end] = blockOf(from)
      if (to <= start || to > end) return
      const next = [...slides]
      const [s] = next.splice(from, 1)
      next.splice(to, 0, s)
      setSlides(next)
      setCurrent(to)
      return
    }
    const [start, end] = blockOf(from)
    if (to >= start && to <= end) return
    const block = slides.slice(start, end + 1)
    const rest = [...slides.slice(0, start), ...slides.slice(end + 1)]
    const targetId = slides[blockOf(to)[0]].id
    const t = rest.findIndex((s) => s.id === targetId)
    const at = to > end ? blockOf(t, rest)[1] + 1 : t
    setSlides([...rest.slice(0, at), ...block, ...rest.slice(at)])
    setCurrent(at)
  }
  // 슬라이드 복제: 복제본은 원본 바로 아래. 기본 장은 모둠별 버전까지 묶음째 복제해 묶음 뒤에 붙인다
  // (차시 시작 표시는 복제하지 않는다)
  const duplicateSlide = (i) => {
    const s = slides[i]
    let copies
    let at
    if (isVersion(s)) {
      copies = [{ ...cloneSlide(s), groupOf: s.groupOf, period: null }]
      at = i + 1
    } else {
      const [start, end] = blockOf(i)
      const base = { ...cloneSlide(s), period: null }
      copies = [base, ...slides.slice(start + 1, end + 1).map((v) => ({ ...cloneSlide(v), groupOf: base.id, period: null }))]
      at = end + 1
    }
    setSlides([...slides.slice(0, at), ...copies, ...slides.slice(at)])
    setCurrent(at)
    setSelected([])
  }
  // 형식 바꾸기: 글·그림을 새 틀로 옮겨 담는다 (Ctrl+Z 한 번으로 되돌림)
  const changeSlideLayout = (layout, idx = current) => {
    const s = slides[idx]
    if (!s) return
    const next = changeLayout(s, layout, (made) => (meta.theme ? applyTheme([made], themeById(meta.theme))[0] : made))
    setSlides(slides.map((x, i) => (i === idx ? next : x)))
    setCurrent(idx)
    setSelected([])
    setChangeMenu(null)
  }
  // 모둠별 화면: 지금 장(또는 그 기본 장)을 복제해 새 버전으로 묶음 끝에 붙인다
  const addVersion = () => {
    const [start, end] = blockOf(current)
    const base = slides[start]
    const v = { ...cloneSlide(slides[current]), groupOf: base.id, period: null }
    setSlides([...slides.slice(0, end + 1), v, ...slides.slice(end + 1)])
    setCurrent(end + 1)
    setSelected([])
  }

  // 단축키
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target.tagName
      // MATH-FIELD: 수식 입력 창 (Backspace가 요소 지우기로 가지 않게)
      if (['INPUT', 'TEXTAREA', 'SELECT', 'MATH-FIELD'].includes(tag) || e.target.isContentEditable || e.target.closest?.('[role="dialog"]')) return
      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        dispatch({ type: e.shiftKey ? 'redo' : 'undo' })
      } else if (ctrl && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        dispatch({ type: 'redo' })
      } else if (ctrl && e.key.toLowerCase() === 'a') {
        e.preventDefault()
        setSelected(slide.elements.filter((x) => !x.locked).map((x) => x.id))
      } else if (!selected.length) {
        if (ctrl && e.key.toLowerCase() === 'v' && clipboard.current.length) {
          e.preventDefault()
          addElements(clipboard.current.map((x) => ({ ...structuredClone(x), id: shortId('e') })))
        }
        return
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        actions.remove()
      } else if (ctrl && e.key.toLowerCase() === 'c') {
        clipboard.current = structuredClone(selectedEls)
      } else if (ctrl && e.key.toLowerCase() === 'v') {
        e.preventDefault()
        addElements(clipboard.current.map((x) => ({ ...structuredClone(x), id: shortId('e'), x: x.x + 30, y: x.y + 30 })))
      } else if (ctrl && e.key.toLowerCase() === 'g') {
        e.preventDefault()
        e.shiftKey ? actions.ungroup() : actions.group()
      } else if (ctrl && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        actions.duplicate()
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        const d = e.shiftKey ? 10 : 1
        const [dx, dy] = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key]
        updateElements(Object.fromEntries(selectedEls.filter((x) => !x.locked).map((x) => [x.id, { x: x.x + dx, y: x.y + dy }])))
      } else if (e.key === 'Escape') {
        setSelected([])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // 그림 붙여넣기(Ctrl+V)
  useEffect(() => {
    const onPaste = (e) => {
      const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'))
      if (file && !['INPUT', 'TEXTAREA'].includes(e.target.tagName)) {
        e.preventDefault()
        insertImageFile(file)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  })

  useEffect(() => setSelected([]), [current])

  if (meta === undefined) return <Spinner />
  if (meta === null) return <p className="p-8">수업 자료를 찾을 수 없어요.</p>
  if (!demo && meta.ownerUid !== user?.uid) return <p className="p-8">내가 만든 자료만 편집할 수 있어요. 자료실에서 복사한 뒤 편집하세요.</p>

  const ctx = { session: null, members: [], responses: {}, index: lessonIndex, slideIndex: current, total: slides.length, viewer: 'editor' }
  const tool = 'inline-flex min-h-[40px] items-center gap-1 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100'

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-100">
      {/* 상단: 제목 · 저장 상태 · 삽입 도구 */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-white px-3 py-2">
        <Link to="/t/lessons" onClick={flush} className="mr-1 text-sm text-slate-500 hover:text-slate-800">
          ← 자료실
        </Link>
        <input
          className="min-h-[40px] w-72 rounded-lg border border-transparent px-2 text-lg font-bold text-brand-dark hover:border-slate-200 focus:border-brand focus:outline-none"
          value={meta.title}
          onChange={(e) => {
            setMeta({ ...meta, title: e.target.value })
            schedule('__meta', { title: e.target.value, slideOrder: slides.map((s) => s.id) })
          }}
        />
        <SaveBadge status={status} />
        <div className="mx-2 h-6 w-px bg-slate-200" />
        <button className={tool} onClick={() => addElements([newElement('text', { x: 80, y: 92, w: 1440, h: 90, style: { fontSize: 56, fontWeight: 800, color: '#2a3f53' }, content: { text: '제목' } })])}>
          🅣 제목
        </button>
        <button className={tool} onClick={() => addElements([newElement('text', { style: { fontSize: 32, fontWeight: 400, color: '#334155', lineHeight: 1.5 }, content: { text: '본문을 입력하세요' } })])}>
          ¶ 본문
        </button>
        <button className={tool} onClick={() => addElements([newElement('shape')])}>
          ▭ 사각형
        </button>
        <button className={tool} onClick={() => setPicker(true)}>
          🖼️ 그림·이모지·도형
        </button>
        <button className={tool} onClick={addVideo} title="칠판 화면에서만 재생돼요 (학생 태블릿에는 안내만)">
          ▶ 유튜브
        </button>
        <button className={tool} onClick={() => addElements([newElement('result', { x: 80, y: 332, w: 1440, h: 490, content: { kind: 'auto' } })])}>
          📊 결과 위젯
        </button>
        <button className={tool} onClick={() => addElements([newElement('qr', { x: 1040, y: 140 })])}>
          ▦ 참여 QR
        </button>
        <button className={tool} onClick={() => setImportOpen(true)} title="PPTX(고쳐 쓰기)·PDF(모양 그대로)·수업 자료 파일(.json)을 슬라이드로">
          📥 PPT·PDF 가져오기
        </button>
        <button className={tool} onClick={() => downloadLessonFile(meta, slides)} title="이 자료를 파일(.classlive.json)로 내려받기 — 다른 계정의 자료실에서 '📦 자료 파일로 새 자료'로 올릴 수 있어요">
          📦 파일로 내보내기
        </button>
        <button className={tool} onClick={() => setRecipeOpen(true)} title="흐름을 고르고 빈칸만 채우면 슬라이드 묶음이 만들어져요">
          🧩 수업 흐름 넣기
        </button>
        <div className="relative">
          <button className={tool} onClick={() => setThemeMenu((v) => !v)}>
            🎨 테마
          </button>
          {themeMenu && (
            <div className="absolute left-0 top-11 z-40 w-72 rounded-xl bg-white p-2 shadow-xl ring-1 ring-slate-200">
              <div className="px-2 pb-1 text-xs text-slate-500">모든 슬라이드의 색·글꼴을 바꿉니다 (Ctrl+Z로 되돌리기)</div>
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-slate-100 ${meta.theme === t.id ? 'bg-brand-soft' : ''}`}
                  onClick={() => {
                    if (!demo && !window.confirm(`'${t.label}' 테마를 모든 슬라이드에 적용할까요? 글·도형 색이 바뀝니다.`)) return
                    setSlides(applyTheme(slides, t))
                    setMeta({ ...meta, theme: t.id })
                    schedule('__meta', { title: meta.title, theme: t.id, slideOrder: slides.map((x) => x.id) })
                    setThemeMenu(false)
                  }}
                >
                  <span className="flex h-10 w-16 shrink-0 flex-col justify-between overflow-hidden rounded-md p-1 ring-1 ring-slate-200" style={{ background: t.bg }}>
                    <span className="h-2 w-10 rounded-sm" style={{ background: t.title }} />
                    <span className="flex gap-0.5">
                      <span className="h-3 w-5 rounded-sm" style={{ background: t.surface }} />
                      <span className="h-3 w-3 rounded-sm" style={{ background: t.accent }} />
                    </span>
                  </span>
                  <span className="text-sm font-medium" style={{ fontFamily: t.titleFont }}>
                    {t.label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex-1" />
        <button className={tool} disabled={!hist.past.length} onClick={() => dispatch({ type: 'undo' })} title="실행 취소 (Ctrl+Z)">
          ↶
        </button>
        <button className={tool} disabled={!hist.future.length} onClick={() => dispatch({ type: 'redo' })} title="다시 실행 (Ctrl+Y)">
          ↷
        </button>
        <button className={`${tool} ${studentView ? '!bg-slate-800 !text-white' : ''}`} onClick={toggleStudentView} title="이 슬라이드가 학생 태블릿에서 어떻게 보이는지 옆에 띄워요">
          📱 학생 화면
        </button>
        <a
          href={`/preview?lesson=${lessonId}&mode=stage&i=${Math.max(0, lessonIndex.slideIndexOf(slide?.groupOf || slide?.id))}`}
          target="_blank"
          rel="noreferrer"
          onClick={flush}
          className="inline-flex min-h-[40px] items-center rounded-lg bg-brand px-4 text-sm font-medium text-white"
        >
          ▶ 미리보기
        </a>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) insertImageFile([f])
          }}
        />
      </div>

      {editingId && <RichToolbar />}
      {changeMenu != null && slides[changeMenu] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={() => setChangeMenu(null)}>
          <div className="max-h-[85vh] w-[460px] max-w-full overflow-auto rounded-2xl bg-white p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-1 flex items-center">
              <h2 className="flex-1 text-lg font-bold text-brand-dark">🔁 슬라이드 형식 바꾸기</h2>
              <button className="h-10 w-10 rounded-lg text-slate-500 hover:bg-slate-100" onClick={() => setChangeMenu(null)} aria-label="닫기">
                ✕
              </button>
            </div>
            <p className="mb-3 text-sm text-slate-500">쓴 글과 그림은 새 틀로 옮겨 담고, 꾸밈 도형은 새 틀 것으로 바뀌어요. 자리가 모자라 남은 글·그림은 그대로 두니 정리해 주세요. 활동은 그대로예요. (Ctrl+Z로 되돌리기)</p>
            <div className="grid grid-cols-2 gap-1">
              <LayoutGrid onPick={(l) => changeSlideLayout(l, changeMenu)} />
            </div>
          </div>
        </div>
      )}
      {importOpen && <ImportSheet lessonId={lessonId} onClose={() => setImportOpen(false)} onInsert={(list) => insertSlides(list, { theme: false })} />}
      {recipeOpen && <RecipeWizard onClose={() => setRecipeOpen(false)} onInsert={(list) => insertSlides(list)} />}
      {picker && (
        <MediaPicker
          uid={demo ? null : user?.uid}
          onClose={() => setPicker(false)}
          onUpload={(files) => insertImageFile(files)}
          onImage={(img) => addElements([imageElement(img)])}
          onEmoji={(ch) => addElements([newElement('text', { w: 200, h: 200, style: { fontSize: 160, align: 'center', valign: 'middle', lineHeight: 1 }, content: { text: ch } })])}
          onShape={(sh) => addElements([shapeElement(sh)])}
        />
      )}
      {cropId && slide.elements.find((x) => x.id === cropId) && (
        <CropModal
          element={slide.elements.find((x) => x.id === cropId)}
          onClose={() => setCropId(null)}
          onApply={(crop, natural) => {
            // 상자 비율을 잘라 낸 부분의 원래 비율에 맞춘다 (그림이 늘어나지 않게)
            const el = slide.elements.find((x) => x.id === cropId)
            const nw = natural?.nw || el.content.nw || el.w
            const nh = natural?.nh || el.content.nh || el.h
            const ratio = crop ? (crop.h * nh) / (crop.w * nw) : nh / nw
            updateElements({ [cropId]: { content: { ...el.content, crop, nw, nh }, h: Math.round(el.w * ratio) } })
            setCropId(null)
          }}
        />
      )}
      <div className={`grid min-h-0 flex-1 ${studentView ? 'grid-cols-[200px_minmax(0,1fr)_380px_320px]' : 'grid-cols-[200px_minmax(0,1fr)_320px]'}`}>
        {/* 왼쪽: 슬라이드 목록 */}
        <div className="flex min-h-0 flex-col border-r border-slate-200 bg-white">
          <div className="min-h-0 flex-1 space-y-2 overflow-auto p-2">
            {slides.map((s, i) => (
              <div
                key={s.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('text/plain', String(i))}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => moveSlide(Number(e.dataTransfer.getData('text/plain')), i)}
                className={`group relative cursor-pointer rounded-lg p-1 ${isVersion(s) ? 'ml-4 border-l-2 border-violet-300' : ''} ${i === current ? 'bg-brand-soft ring-2 ring-brand' : 'hover:bg-slate-100'}`}
                onClick={() => setCurrent(i)}
              >
                <div className="mb-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                  {isVersion(s) ? (
                    <span className="rounded bg-violet-100 px-1 font-semibold text-violet-800">{versionLabel(i - blockOf(i)[0])}</span>
                  ) : (
                    <>
                      <span className="font-semibold">{lessonIndex.slideIndexOf(s.id) + 1}</span>
                      {lessonIndex.versionsOf(s).length > 1 && <span className="rounded bg-violet-100 px-1 font-semibold text-violet-800" title="팀별 슬라이드">👥 {versionLabel(0)}</span>}
                    </>
                  )}
                  {s.groupBoard && <span className="rounded bg-violet-600 px-1 font-semibold text-white" title="팀 보드 — 팀마다 이 장을 함께 작성해요">👥 팀 보드</span>}
                  {s.activity && <span title="활동 있음">✏️</span>}
                  <span className="truncate">{s.title}</span>
                </div>
                <ScaledStage className="pointer-events-none aspect-video w-full overflow-hidden rounded ring-1 ring-slate-200">
                  <SlideCanvas slide={s} ctx={{ ...ctx, slideIndex: i }} />
                </ScaledStage>
                <div className="absolute right-1 top-5 hidden gap-0.5 group-hover:flex">
                  <button className="rounded bg-white/90 px-1 text-xs shadow" title="복제" onClick={(e) => { e.stopPropagation(); duplicateSlide(i) }}>
                    ⧉
                  </button>
                  <button className="rounded bg-white/90 px-1 text-xs shadow" title="형식 바꾸기" onClick={(e) => { e.stopPropagation(); setCurrent(i); setChangeMenu(i) }}>
                    🔁
                  </button>
                  <button className="rounded bg-white/90 px-1 text-xs shadow" title="삭제" onClick={(e) => { e.stopPropagation(); removeSlide(i) }}>
                    🗑
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="relative border-t border-slate-200 p-2">
            <button className="min-h-[44px] w-full rounded-lg bg-brand text-sm font-medium text-white" onClick={() => setLayoutMenu((v) => !v)}>
              + 슬라이드 추가
            </button>
            {layoutMenu && (
              <div className="absolute bottom-14 left-2 z-20 grid max-h-[70vh] w-[420px] grid-cols-2 gap-1 overflow-auto rounded-xl bg-white p-2 shadow-xl ring-1 ring-slate-200">
                <LayoutGrid onPick={addSlide} />
              </div>
            )}
          </div>
        </div>

        {/* 가운데: 캔버스 */}
        {slide ? (
          <CanvasEditor
            slide={slide}
            ctx={ctx}
            selected={selected}
            setSelected={(ids) => {
              setSelected(ids)
              if (ids.length) setTab('element')
            }}
            onChange={updateElements}
            onDropFiles={(files, at, emptyId) => {
              if (emptyId) imageTarget.current = emptyId
              insertImageFile(emptyId ? files.slice(0, 1) : files, at)
            }}
            onFillImage={(id) => actions.replaceImage(id)}
            menu={(onElement) => {
              const grouped = selectedEls.some((x) => x.groupId)
              const locked = selectedEls.length > 0 && selectedEls.every((x) => x.locked)
              return onElement
                ? [
                    { label: '복사', key: 'Ctrl+C', run: actions.copy },
                    { label: '붙여넣기', key: 'Ctrl+V', run: actions.paste, disabled: !clipboard.current.length },
                    { label: '복제', key: 'Ctrl+D', run: actions.duplicate },
                    '-',
                    { label: '맨 앞으로', run: () => actions.order('front') },
                    { label: '맨 뒤로', run: () => actions.order('back') },
                    '-',
                    { label: '묶기', key: 'Ctrl+G', run: actions.group, disabled: selected.length < 2 },
                    { label: '묶음 풀기', key: 'Ctrl+Shift+G', run: actions.ungroup, disabled: !grouped },
                    { label: locked ? '잠금 풀기' : '잠그기', run: () => actions.lock(!locked) },
                    '-',
                    { label: '삭제', key: 'Delete', run: actions.remove },
                  ]
                : [
                    { label: '붙여넣기', key: 'Ctrl+V', run: actions.paste, disabled: !clipboard.current.length },
                    { label: '모두 선택', key: 'Ctrl+A', run: () => setSelected(slide.elements.filter((x) => !x.locked).map((x) => x.id)) },
                    { label: '실행 취소', key: 'Ctrl+Z', run: () => dispatch({ type: 'undo' }), disabled: !hist.past.length },
                  ]
            }}
            editingId={editingId}
            setEditingId={setEditingId}
          />
        ) : (
          <div />
        )}

        {/* 학생 태블릿 화면 (켰을 때) */}
        {studentView && (
          <div className="min-h-0 border-l border-slate-200">
            {slide && <StudentPreview slide={slide} lessonIndex={lessonIndex} slideIndex={current} onClose={toggleStudentView} />}
          </div>
        )}

        {/* 오른쪽: 속성 */}
        <div className="min-h-0 border-l border-slate-200 bg-white">
          {slide && (
            <Inspector
              tab={tab}
              setTab={setTab}
              slide={slide}
              lessonIndex={lessonIndex}
              selectedEls={selectedEls}
              updateElements={updateElements}
              updateSlide={updateSlide}
              actions={actions}
              onChangeLayout={() => setChangeMenu(current)}
              group={{
                versions: lessonIndex.versionsOf(slides[blockOf(Math.min(current, slides.length - 1))[0]]),
                add: addVersion,
                open: (id) => setCurrent(slides.findIndex((s) => s.id === id)),
                remove: (id) => removeSlide(slides.findIndex((s) => s.id === id)),
              }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
