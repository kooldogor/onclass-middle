// PDF → 수업 자료 슬라이드 (쪽마다 원본 그대로 그림 한 장)
// PowerPoint에서 'PDF로 저장'한 파일을 올리면 모양이 그대로 나온다. 글 수정은 안 되지만 위에 글·활동·판서를 더할 수 있다
//
// importPdf(file, { upload, onProgress }) → { slides, skipped: 0 }
//   upload(blob, name) → Promise<{ src }>
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { STAGE_H, STAGE_W, newElement, newSlide } from '../lessons/model.js'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

const RENDER_W = 1920

export async function importPdf(file, { upload, onProgress } = {}) {
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const doc = await task.promise
  const slides = []
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      onProgress?.(i - 1, doc.numPages)
      const page = await doc.getPage(i)
      const base = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: RENDER_W / Math.max(base.width, base.height) })
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvas, canvasContext: ctx, viewport }).promise
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
      const { src } = await upload(blob, `${i}쪽.png`)
      page.cleanup()

      // 16:9 쪽은 배경 그림으로 꽉, 그 밖(4:3·A4)은 가운데 그림 요소로
      const ratio = canvas.width / canvas.height
      const wide = Math.abs(ratio - STAGE_W / STAGE_H) < 0.03
      const title = `${i}쪽`
      if (wide) slides.push(newSlide({ title, background: '#ffffff', backgroundImage: { src, dim: 0 } }))
      else {
        const k = Math.min(STAGE_W / canvas.width, STAGE_H / canvas.height)
        const w = Math.round(canvas.width * k)
        const h = Math.round(canvas.height * k)
        const img = newElement('image', { x: Math.round((STAGE_W - w) / 2), y: Math.round((STAGE_H - h) / 2), w, h, style: { fit: 'contain', radius: 0 }, content: { src, nw: canvas.width, nh: canvas.height } })
        slides.push(newSlide({ title, background: '#ffffff', elements: [img] }))
      }
    }
  } finally {
    task.destroy()
  }
  onProgress?.(slides.length, slides.length)
  return { slides, skipped: 0 }
}
