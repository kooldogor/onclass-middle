import { useEffect, useRef } from 'react'

// 같은 노트북의 발표자 창 ↔ 칠판 창을 즉시 동기화한다 (Firestore 왕복보다 빠름)
export function usePresenterChannel(sessionId, onMessage) {
  const channelRef = useRef(null)
  const handlerRef = useRef(onMessage)
  handlerRef.current = onMessage

  useEffect(() => {
    if (!sessionId || typeof BroadcastChannel === 'undefined') return
    const ch = new BroadcastChannel(`bigdata-presenter-${sessionId}`)
    ch.onmessage = (e) => handlerRef.current?.(e.data)
    channelRef.current = ch
    return () => ch.close()
  }, [sessionId])

  return (msg) => channelRef.current?.postMessage(msg)
}
