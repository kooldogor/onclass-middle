import { useRef, useState } from 'react'
import { uploadLessonImage } from '../../services/storage.js'
import { Button } from '../common/ui.jsx'
import { freshIds } from '../../lessons/lessonFile.js'
import { readLessonText } from '../../lessons/outline.js'

// 편집기: PPT·PDF 가져오기. 만든 슬라이드는 onInsert(slides)로 지금 장 뒤에 끼운다 (Ctrl+Z 한 번으로 취소)
// 읽기 도구(jszip·pdf.js)는 크니까 파일을 고른 뒤에 불러온다
export default function ImportSheet({ lessonId, onClose, onInsert }) {
  const fileRef = useRef(null)
  const [progress, setProgress] = useState(null) // { done, total }
  const [error, setError] = useState('')

  const run = async (file) => {
    const name = file.name.toLowerCase()
    if (name.endsWith('.json')) {
      // 수업 자료 파일: 그림 업로드 없이 슬라이드를 그대로 (ID만 새로)
      try {
        // 내보낸 자료 파일·AI가 만든 개요 둘 다
        const { slides, warnings } = readLessonText(await file.text())
        onInsert(freshIds(slides))
        if (warnings?.length) alert(`${slides.length}장을 넣었어요.\n\n${warnings.join('\n')}`)
      } catch (e) {
        setError(e.message)
      }
      return
    }
    const pdf = name.endsWith('.pdf')
    if (!pdf && !name.endsWith('.pptx')) {
      setError(name.endsWith('.ppt') ? '예전 .ppt 파일은 PowerPoint에서 .pptx로 저장한 뒤 올려 주세요.' : 'PPTX나 PDF 파일만 가져올 수 있어요.')
      return
    }
    setError('')
    setProgress({ done: 0, total: 0 })
    try {
      const upload = (blob, n) => uploadLessonImage(lessonId, new File([blob], n, { type: blob.type }), { record: false })
      const onProgress = (done, total) => setProgress({ done, total })
      const { slides, skipped } = pdf
        ? await (await import('../../lib/importPdf.js')).importPdf(file, { upload, onProgress })
        : await (await import('../../lib/importPptx.js')).importPptx(file, { upload, onProgress })
      if (!slides.length) throw new Error('가져올 장이 없어요.')
      onInsert(slides)
      if (skipped) alert(`${slides.length}장을 가져왔어요.\n\n도형·표·차트·그림 ${skipped}개는 옮기지 못했어요. 모양이 중요하면 PowerPoint에서 'PDF로 저장'한 뒤 PDF로 가져와 보세요.`)
    } catch (e) {
      console.error(e)
      setError('가져오지 못했어요. ' + (e.message || ''))
      setProgress(null)
    }
  }

  const busy = Boolean(progress)
  const card = 'flex min-h-[120px] w-full flex-col items-start gap-1 rounded-2xl p-5 text-left ring-1 ring-slate-200 hover:ring-2 hover:ring-brand disabled:opacity-50'
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end bg-slate-900/40 sm:items-stretch" onClick={busy ? undefined : onClose}>
      <div className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-none sm:max-w-lg sm:rounded-none sm:rounded-l-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5">
          <div className="flex-1">
            <h2 className="text-xl font-extrabold text-slate-900">📥 PPT·PDF 가져오기</h2>
            <p className="text-sm text-slate-500">지금 슬라이드 뒤에 끼워요 · 마음에 안 들면 Ctrl+Z 한 번으로 모두 빠져요</p>
          </div>
          <button type="button" disabled={busy} className="h-11 w-11 rounded-full text-xl text-slate-400 hover:bg-slate-100" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto px-6 py-6">
          <button type="button" disabled={busy} className={`${card} bg-sky-50`} onClick={() => { fileRef.current.accept = '.pptx'; fileRef.current.click() }}>
            <span className="text-lg font-bold text-slate-900">📝 PPTX — 고쳐 쓸 수 있게</span>
            <span className="text-sm text-slate-600">글상자·그림·단색 상자를 편집할 수 있는 요소로 옮겨요. 글꼴·도형·표·차트·애니메이션은 원본과 달라지거나 빠질 수 있어요.</span>
          </button>
          <button type="button" disabled={busy} className={`${card} bg-amber-50`} onClick={() => { fileRef.current.accept = '.pdf'; fileRef.current.click() }}>
            <span className="text-lg font-bold text-slate-900">🖼️ PDF — 모양 그대로</span>
            <span className="text-sm text-slate-600">PowerPoint에서 '파일 → 내보내기 → PDF'로 저장한 파일을 올리면, 쪽마다 원본과 똑같은 그림 슬라이드가 돼요. 글은 고칠 수 없지만 위에 글·활동을 더할 수 있어요.</span>
          </button>
          <button type="button" disabled={busy} className={`${card} bg-emerald-50`} onClick={() => { fileRef.current.accept = '.json,application/json'; fileRef.current.click() }}>
            <span className="text-lg font-bold text-slate-900">📦 수업 자료 파일 (.classlive.json)</span>
            <span className="text-sm text-slate-600">다른 계정에서 내보낸 자료나 미리 만들어 둔 자료 파일의 슬라이드·활동·발표자 노트를 그대로 끼워 넣어요.</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) run(f)
            }}
          />
          {busy && (
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="mb-2 text-sm font-medium text-slate-700">{progress.total ? `${progress.done} / ${progress.total}장 올리는 중…` : '파일 읽는 중…'}</div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full bg-brand transition-all" style={{ width: progress.total ? `${(progress.done / progress.total) * 100}%` : '5%' }} />
              </div>
            </div>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
        <div className="border-t border-slate-100 bg-slate-50 px-6 py-4">
          <Button variant="outline" size="lg" className="w-full" disabled={busy} onClick={onClose}>
            닫기
          </Button>
        </div>
      </div>
    </div>
  )
}
