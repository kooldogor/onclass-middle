import { useEffect, useRef, useState } from 'react'

// 바뀐 값을 key별로 모아 두었다가 delay ms 동안 조용하면 한꺼번에 저장한다.
// 화면을 떠날 때도 남은 값을 저장한다.
export function useAutosave(save, delay = 1500) {
  const [status, setStatus] = useState('idle') // idle | pending | saving | saved | error
  const pending = useRef({})
  const timer = useRef(null)
  const saveRef = useRef(save)
  saveRef.current = save

  const flush = async () => {
    clearTimeout(timer.current)
    const batch = pending.current
    if (!Object.keys(batch).length) return
    pending.current = {}
    setStatus('saving')
    try {
      await saveRef.current(batch)
      setStatus(Object.keys(pending.current).length ? 'pending' : 'saved')
    } catch (e) {
      console.error('자동 저장 실패', e)
      pending.current = { ...batch, ...pending.current }
      setStatus('error')
    }
  }

  const schedule = (key, value) => {
    pending.current = { ...pending.current, [key]: value }
    setStatus('pending')
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, delay)
  }

  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      flush()
    }
  }, [])
  return { schedule, flush, status }
}
