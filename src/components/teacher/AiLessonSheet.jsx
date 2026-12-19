import { useRef, useState } from 'react'
import { buildAiGuide, buildOutlineSchema, downloadText } from '../../lessons/aiGuide.js'
import { readLessonText } from '../../lessons/outline.js'
import { Button } from '../common/ui.jsx'

// 🤖 AI로 수업 자료 만들기 (자료실): ① 안내서를 내가 쓰는 AI에 건네고 ② AI 답을 붙여넣어 확인 ③ 자료 만들기
// onCreate({ meta, slides }) → Promise (자료실이 createLesson 후 편집기로 이동)
export default function AiLessonSheet({ onClose, onCreate }) {
  const [copied, setCopied] = useState(false)
  const [answer, setAnswer] = useState('')
  const [parsed, setParsed] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef(null)

  const copyGuide = async () => {
    try {
      await navigator.clipboard.writeText(buildAiGuide())
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      downloadText('classlive-ai-guide.md', buildAiGuide())
    }
  }
  const check = (text) => {
    setError('')
    setParsed(null)
    try {
      setParsed(readLessonText(text))
    } catch (e) {
      setError(e.message)
    }
  }
  const create = async () => {
    setBusy(true)
    try {
      await onCreate(parsed)
    } catch (e) {
      console.error(e)
      setError('자료를 만들지 못했어요. 다시 시도해 주세요.')
      setBusy(false)
    }
  }
  const acts = parsed ? parsed.slides.filter((s) => s.activity).length : 0
  const step = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-600 font-bold text-white'

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end bg-slate-900/40 sm:items-stretch" onClick={busy ? undefined : onClose}>
      <div className="flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-none sm:max-w-2xl sm:rounded-none sm:rounded-l-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5">
          <div className="flex-1">
            <h2 className="text-xl font-extrabold text-slate-900">🤖 AI로 수업 자료 만들기</h2>
            <p className="text-sm text-slate-500">ChatGPT·Claude·Gemini 등 내가 쓰는 AI에게 우리 앱의 자료 양식을 알려 주고, 만든 결과를 그대로 올려요</p>
          </div>
          <button type="button" disabled={busy} className="h-11 w-11 rounded-full text-xl text-slate-400 hover:bg-slate-100" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
          <section className="flex gap-3">
            <span className={step}>1</span>
            <div className="min-w-0 flex-1 space-y-2">
              <h3 className="font-bold text-slate-900">안내서를 AI에게 건네기</h3>
              <p className="text-sm text-slate-600">
                안내서를 복사해 AI 채팅에 붙여넣고, <b>그 아래에 강의 내용</b>(강의안·논문·메모, 또는 md·PDF 파일 첨부)을 넣어 보내세요. AI가 JSON 코드 블록으로 강의 자료를 만들어 줘요.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={copyGuide}>{copied ? '✅ 복사했어요' : '📋 안내서 복사'}</Button>
                <Button variant="outline" onClick={() => downloadText('classlive-ai-guide.md', buildAiGuide())}>
                  ⬇ 안내서 파일 (.md)
                </Button>
                <Button variant="ghost" onClick={() => downloadText('classlive-outline.schema.json', JSON.stringify(buildOutlineSchema(), null, 2), 'application/json')} title="구조화 출력·도구를 쓰는 AI용">
                  JSON Schema
                </Button>
              </div>
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">예) "위 안내서대로, 아래 강의안으로 문헌정보학 시맨틱 웹·RDF 75분 강의 자료를 만들어 줘. 퀴즈 3개, 팀 활동 1개 넣어 줘." — 결과가 마음에 안 들면 AI에게 바로 고쳐 달라고 한 뒤 다시 붙여넣으면 돼요.</p>
            </div>
          </section>

          <section className="flex gap-3">
            <span className={step}>2</span>
            <div className="min-w-0 flex-1 space-y-2">
              <h3 className="font-bold text-slate-900">AI의 답을 붙여넣기</h3>
              <textarea
                className="min-h-[180px] w-full rounded-xl border border-slate-300 p-3 font-mono text-xs leading-relaxed focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
                placeholder={'AI가 준 답 전체를 붙여넣으세요 (```json … ``` 앞뒤 설명이 섞여도 괜찮아요)'}
                value={answer}
                onChange={(e) => {
                  setAnswer(e.target.value)
                  setParsed(null)
                  setError('')
                }}
              />
              <div className="flex flex-wrap gap-2">
                <Button variant="soft" disabled={!answer.trim()} onClick={() => check(answer)}>
                  🔍 확인하기
                </Button>
                <Button variant="ghost" onClick={() => fileRef.current.click()}>
                  📂 파일에서 (.json·.txt)
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,.txt,.md,application/json,text/plain"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0]
                    e.target.value = ''
                    if (!f) return
                    const t = await f.text()
                    setAnswer(t)
                    check(t)
                  }}
                />
              </div>
              {error && <pre className="whitespace-pre-wrap rounded-xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">{error}</pre>}
              {error && <p className="text-xs text-slate-500">위 내용을 그대로 AI에게 보내 "이 부분을 고쳐서 JSON 전체를 다시 보여 줘"라고 하면 돼요.</p>}
            </div>
          </section>

          {parsed && (
            <section className="flex gap-3">
              <span className={step}>3</span>
              <div className="min-w-0 flex-1 space-y-2">
                <h3 className="font-bold text-slate-900">확인하고 자료 만들기</h3>
                <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
                  <b>{parsed.meta.title || '새 수업 자료'}</b> · {parsed.slides.length}장 · 학생 활동 {acts}개{parsed.meta.grade ? ` · ${parsed.meta.grade}` : ''}
                </div>
                {parsed.warnings?.length > 0 && (
                  <ul className="space-y-0.5 rounded-xl bg-amber-50 p-3 text-xs text-amber-900 ring-1 ring-amber-200">
                    {parsed.warnings.map((w) => (
                      <li key={w}>⚠️ {w}</li>
                    ))}
                  </ul>
                )}
                <ol className="max-h-56 overflow-y-auto rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                  {parsed.slides.map((s, i) => (
                    <li key={s.id} className="truncate">
                      {i + 1}. {s.activity ? '✏️ ' : s.groupBoard ? '👥 ' : ''}
                      {s.title}
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          )}
        </div>

        <div className="border-t border-slate-100 bg-slate-50 px-6 py-4">
          <Button size="lg" className="w-full" disabled={!parsed || busy} onClick={create}>
            {busy ? '만드는 중…' : parsed ? `이 ${parsed.slides.length}장으로 새 자료 만들기 → 편집기에서 다듬기` : '먼저 AI의 답을 붙여넣고 확인해 주세요'}
          </Button>
        </div>
      </div>
    </div>
  )
}
