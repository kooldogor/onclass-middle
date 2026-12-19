import { useEffect, useState } from 'react'

// 예전 iPad Safari는 webkit 접두어만 있다. 아이폰 Safari처럼 아예 없으면 supported=false (버튼을 숨김)
const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null
export function useFullscreen() {
  const [isFull, setIsFull] = useState(Boolean(fsElement()))
  const root = document.documentElement
  const supported = Boolean(root.requestFullscreen || root.webkitRequestFullscreen)
  useEffect(() => {
    const onChange = () => setIsFull(Boolean(fsElement()))
    document.addEventListener('fullscreenchange', onChange)
    document.addEventListener('webkitfullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      document.removeEventListener('webkitfullscreenchange', onChange)
    }
  }, [])
  const toggle = () => {
    try {
      if (fsElement()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)
      else if (root.requestFullscreen) root.requestFullscreen().catch(() => {})
      else root.webkitRequestFullscreen?.()
    } catch {}
  }
  return { isFull, toggle, supported }
}

// 마우스를 3초 움직이지 않으면 커서를 숨긴다 (StudentHub DisplayPage 방식)
// 전자칠판·태블릿은 mousemove가 없으니 화면을 누르기만 해도 깨운다
export function useIdleCursor(ms = 3000) {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    let t
    const wake = () => {
      setIdle(false)
      clearTimeout(t)
      t = setTimeout(() => setIdle(true), ms)
    }
    wake()
    const events = ['mousemove', 'pointerdown', 'touchstart', 'keydown']
    for (const ev of events) window.addEventListener(ev, wake, { passive: true, capture: true })
    return () => {
      clearTimeout(t)
      for (const ev of events) window.removeEventListener(ev, wake, { capture: true })
    }
  }, [ms])
  return idle
}
