import { useEffect, useRef } from 'react'

const clamp01 = (v) => Math.max(0, Math.min(1, v || 0))

// 학생 화면: 칠판에 내 답이 띄워진 동안 답 칸을 얼마나 내려 봤는지(0~1)를 알린다 (0.3초에 한 번)
//   답 칸 안쪽이 따로 스크롤되면 그 비율, 아니면 화면(페이지) 스크롤로 답 칸이 지나간 비율
export function useReportScroll(ref, active, report) {
  const cb = useRef(report)
  cb.current = report
  useEffect(() => {
    if (!active) return undefined
    let timer = 0
    let last = -1
    let pending = null
    const send = () => {
      timer = 0
      if (pending == null || Math.abs(pending - last) < 0.01) return
      last = pending
      cb.current?.(Math.round(pending * 1000) / 1000)
      timer = setTimeout(send, 300)
      pending = null
    }
    const measure = (e) => {
      const box = ref.current
      if (!box) return
      const t = e?.target
      if (t && t !== document && t !== box && box.contains(t) && t.scrollHeight > t.clientHeight + 4) {
        pending = clamp01(t.scrollTop / (t.scrollHeight - t.clientHeight))
      } else {
        const r = box.getBoundingClientRect()
        const vh = window.innerHeight
        pending = r.height > vh ? clamp01(-r.top / (r.height - vh)) : 0
      }
      if (!timer) send()
    }
    window.addEventListener('scroll', measure, { capture: true, passive: true })
    measure()
    return () => {
      window.removeEventListener('scroll', measure, { capture: true })
      clearTimeout(timer)
    }
  }, [active, ref])
}

// 칠판: 학생이 알린 비율 y로 답 칸을 부드럽게 옮긴다 (교사가 직접 스크롤해도 됨 — 다음 알림 때 다시 따라감)
export function useFollowScroll(ref, y) {
  useEffect(() => {
    const el = ref.current
    if (!el || y == null) return
    el.scrollTo({ top: clamp01(y) * (el.scrollHeight - el.clientHeight), behavior: 'smooth' })
  }, [ref, y])
}
