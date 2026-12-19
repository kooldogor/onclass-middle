// 학생 서술 입력 도구 — essay-platform의 EssayEditor를 옮겨 온 것 (contentEditable + execCommand, Tailwind)
// 수식·문단 끌기는 빼고, 태블릿에 맞게 버튼을 키웠다. 붙여넣은 그림은 본문이 아니라 답의 사진 목록으로 보낸다.
//
// value: 답 값({ text, html, ... }) / onChange({ text, html }): 바뀐 글만 넘긴다 (부모가 답 값에 합침)
//   text = 평문(제출 현황·단어 구름·누가기록이 그대로 씀), html = 정화한 꾸밈 글
// simple: 의견 보드처럼 짧은 글 — 목록 버튼 없음 / onFiles(files): 붙여넣은 그림 (없으면 무시)
import { useEffect, useRef, useState } from 'react'
import { answerHtml, htmlToText, sanitizeAnswerHtml } from '../../lessons/richText.js'

const TOOLS = [
  { cmd: 'bold', glyph: 'B', label: '굵게', cls: 'font-bold' },
  { cmd: 'italic', glyph: 'I', label: '기울임', cls: 'italic font-serif' },
  { cmd: 'underline', glyph: 'U', label: '밑줄', cls: 'underline' },
  { cmd: 'insertUnorderedList', glyph: '•', label: '글머리표 목록', list: true },
  { cmd: 'insertOrderedList', glyph: '1.', label: '번호 목록', list: true },
]

export default function RichAnswer({ value, onChange, placeholder = '', maxLength, simple = false, minHeight = 140, onFiles, disabled = false }) {
  const ref = useRef(null)
  const composing = useRef(false)
  const html = answerHtml(value)

  // 바깥 값이 바뀐 경우(처음 불러올 때·다른 기기에서 저장)만 다시 그린다 — 내가 친 글의 메아리면 그대로 두어 커서가 튀지 않게
  useEffect(() => {
    const el = ref.current
    if (el && sanitizeAnswerHtml(el.innerHTML) !== html) el.innerHTML = html
  }, [html])
  // 끝난 수업 다시 보기: 바깥 <fieldset disabled> 안이면 입력칸도 막는다 (contentEditable은 fieldset에 안 막힘)
  const [locked, setLocked] = useState(false)
  useEffect(() => setLocked(Boolean(ref.current?.closest('fieldset')?.disabled)))
  disabled = disabled || locked

  const commit = () => {
    const el = ref.current
    if (!el) return
    const clean = sanitizeAnswerHtml(el.innerHTML)
    onChange({ html: clean, text: htmlToText(clean) })
  }
  const exec = (cmd) => {
    if (disabled) return
    ref.current?.focus()
    document.execCommand(cmd, false, null)
    commit()
  }
  const onPaste = (e) => {
    const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'))
    e.preventDefault()
    if (files.length) return onFiles?.(files)
    // 다른 곳의 서식·그림은 가져오지 않고 글만
    document.execCommand('insertText', false, e.clipboardData?.getData('text/plain') || '')
    commit()
  }
  const onDrop = (e) => {
    const files = [...(e.dataTransfer?.files || [])].filter((f) => f.type.startsWith('image/'))
    if (!files.length) return
    e.preventDefault()
    onFiles?.(files)
  }

  const len = (value?.text || '').length
  const over = maxLength && len > maxLength
  const tools = simple ? TOOLS.filter((t) => !t.list) : TOOLS
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1">
        {tools.map((t) => (
          <button
            key={t.cmd}
            type="button"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec(t.cmd)}
            title={t.label}
            aria-label={t.label}
            className={`flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-base text-slate-700 hover:bg-slate-50 disabled:opacity-40 ${t.cls || ''}`}
          >
            {t.glyph}
          </button>
        ))}
        <div className="flex-1" />
        <span className={`text-xs tabular-nums ${over ? 'font-semibold text-red-600' : 'text-slate-400'}`}>
          {len}
          {maxLength ? ` / ${maxLength}자` : '자'}
        </span>
      </div>
      <div className="relative">
        {!len && placeholder && <div className="pointer-events-none absolute left-3 top-3 select-none text-base leading-relaxed text-slate-400">{placeholder}</div>}
        <div
          ref={ref}
          contentEditable={!disabled}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          onInput={() => !composing.current && commit()}
          onCompositionStart={() => (composing.current = true)}
          onCompositionEnd={() => {
            // 한글 조합이 끝난 글자를 확실히 저장 (브라우저마다 마지막 input 순서가 다름)
            composing.current = false
            commit()
          }}
          onKeyDown={(e) => {
            if (composing.current || e.nativeEvent?.isComposing || e.key === 'Process') return
            if (simple && e.key === 'Enter') e.preventDefault()
          }}
          onPaste={onPaste}
          onDrop={onDrop}
          onDragOver={(e) => e.preventDefault()}
          style={{ minHeight }}
          className={`w-full rounded-xl border bg-white p-3 text-base leading-relaxed focus:outline-none focus:ring-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 ${
            over ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:border-brand focus:ring-brand/30'
          } ${disabled ? 'bg-slate-50 text-slate-500' : 'text-slate-900'}`}
        />
      </div>
      {over && <p className="mt-1 text-sm text-red-600">{maxLength}자 안으로 줄여 주세요.</p>}
    </div>
  )
}

// 읽기 전용 (발표자·칠판·모아보기): 꾸밈 글이 있으면 정화해서, 없으면 평문
export function RichAnswerView({ value, className = '' }) {
  if (value?.html) return <div className={`[&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 ${className}`} dangerouslySetInnerHTML={{ __html: sanitizeAnswerHtml(value.html) }} />
  return value?.text ? <p className={`whitespace-pre-wrap ${className}`}>{value.text}</p> : null
}
