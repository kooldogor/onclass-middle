// 글상자를 고치는 동안 나타나는 글자 꾸미기 도구 (선택한 글자에만 적용)
// 버튼은 onMouseDown에서 기본 동작을 막아 편집 칸의 선택 영역이 풀리지 않게 한다.
import { lazy, Suspense, useEffect, useState } from 'react'
import { FONTS } from '../../../lessons/richText.js'
import { cancelMath, insertMath, latexOfNode, mathEditState, modeOfNode, rememberCaret } from '../../../components/math/mathEditing.js'

// 수식 입력 창(MathLive)은 처음 누를 때만 불러온다
const MathComposerDialog = lazy(() => import('../../../components/math/MathComposerDialog.jsx'))

const COLORS = ['#0f172a', '#ffffff', '#dc2626', '#ea580c', '#ca8a04', '#16a34a', '#2563eb', '#7c3aed', '#3d5872']
const MARKS = ['#fef08a', '#bbf7d0', '#bfdbfe', '#fbcfe8', 'transparent']
const SIZES = [20, 24, 28, 32, 40, 48, 56, 72, 96]

function exec(cmd, value) {
  document.execCommand('styleWithCSS', false, true)
  document.execCommand(cmd, false, value)
}

// 글자 크기: execCommand('fontSize')는 1~7만 받으므로 7로 감싼 뒤 실제 px로 바꾼다
function setSize(px) {
  document.execCommand('styleWithCSS', false, false)
  document.execCommand('fontSize', false, '7')
  const root = document.getElementById('rich-editing')
  root?.querySelectorAll('font[size="7"]').forEach((f) => {
    const span = document.createElement('span')
    span.style.fontSize = `${px}px`
    span.innerHTML = f.innerHTML
    f.replaceWith(span)
  })
}

const keep = (fn) => ({ onMouseDown: (e) => { e.preventDefault(); fn() } })
const btn = 'inline-flex h-9 min-w-[36px] items-center justify-center rounded-md px-2 text-sm hover:bg-slate-100'

export default function RichToolbar() {
  const [math, setMath] = useState(null) // { latex, mode, node? }
  useEffect(() => {
    const onEdit = (e) => {
      mathEditState.open = true
      mathEditState.range = null
      setMath({ latex: latexOfNode(e.detail), mode: modeOfNode(e.detail), node: e.detail })
    }
    window.addEventListener('cl-math-edit', onEdit)
    return () => window.removeEventListener('cl-math-edit', onEdit)
  }, [])
  const openNew = () => {
    rememberCaret()
    setMath({ latex: '', mode: 'inline' })
  }
  return (
    <>
    {math && (
      <Suspense fallback={null}>
        <MathComposerDialog
          initialLatex={math.latex}
          initialMode={math.mode}
          onCancel={() => {
            setMath(null)
            cancelMath()
          }}
          onConfirm={(latex, mode) => {
            const node = math.node
            setMath(null)
            insertMath(latex, mode, node)
          }}
        />
      </Suspense>
    )}
    <div className="flex flex-wrap items-center gap-1 border-b border-cyan-200 bg-cyan-50 px-3 py-1.5">
      <span className="mr-1 text-xs font-semibold text-cyan-800">글자 꾸미기 (선택한 글자)</span>
      <button className={`${btn} font-bold`} {...keep(() => exec('bold'))}>B</button>
      <button className={`${btn} italic`} {...keep(() => exec('italic'))}>I</button>
      <button className={`${btn} underline`} {...keep(() => exec('underline'))}>U</button>
      <button className={`${btn} line-through`} {...keep(() => exec('strikeThrough'))}>S</button>
      <span className="mx-1 h-5 w-px bg-cyan-200" />
      {COLORS.map((c) => (
        <button key={c} title="글자 색" className="h-6 w-6 rounded-full ring-1 ring-slate-300" style={{ background: c }} {...keep(() => exec('foreColor', c))} />
      ))}
      <span className="mx-1 h-5 w-px bg-cyan-200" />
      {MARKS.map((c) => (
        <button key={c} title={c === 'transparent' ? '형광펜 지우기' : '형광펜'} className="flex h-6 w-6 items-center justify-center rounded text-[10px] ring-1 ring-slate-300" style={{ background: c }} {...keep(() => exec('hiliteColor', c))}>
          {c === 'transparent' ? '✕' : ''}
        </button>
      ))}
      <span className="mx-1 h-5 w-px bg-cyan-200" />
      <Pop label="크기 ▾">
        {SIZES.map((n) => (
          <button key={n} className={`${btn} w-full justify-start`} {...keep(() => setSize(n))}>
            {n}
          </button>
        ))}
      </Pop>
      <Pop label="글꼴 ▾">
        {FONTS.map((f) => (
          <button key={f.value} className={`${btn} w-full justify-start whitespace-nowrap`} style={{ fontFamily: f.value }} {...keep(() => exec('fontName', f.value))}>
            {f.label}
          </button>
        ))}
      </Pop>
      <span className="mx-1 h-5 w-px bg-cyan-200" />
      <button className={btn} title="글머리표" {...keep(() => exec('insertUnorderedList'))}>• 목록</button>
      <button className={btn} title="번호 목록" {...keep(() => exec('insertOrderedList'))}>1. 목록</button>
      <button className={btn} title="꾸밈 지우기" {...keep(() => exec('removeFormat'))}>꾸밈 지우기</button>
      <span className="mx-1 h-5 w-px bg-cyan-200" />
      <button className={`${btn} border border-cyan-300 bg-white font-semibold text-cyan-800`} title="수식 넣기 (넣은 수식은 눌러서 고치기)" {...keep(openNew)}>
        ∑ 수식
      </button>
      <span className="ml-auto text-xs text-cyan-700">Esc 또는 바깥 클릭으로 끝내기</span>
    </div>
    </>
  )
}

// 포커스를 빼앗지 않는 작은 펼침 목록
function Pop({ label, children }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button className={`${btn} border border-slate-300 bg-white`} {...keep(() => setOpen((v) => !v))}>
        {label}
      </button>
      {open && (
        <div className="absolute left-0 top-10 z-50 max-h-72 w-44 overflow-auto rounded-lg bg-white p-1 shadow-xl ring-1 ring-slate-200" onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  )
}
