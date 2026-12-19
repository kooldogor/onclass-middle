import { useEffect, useState } from 'react'
import { subscribeSlideNotes } from '../services/notes.js'

// 교사: 지금 장(+모둠별 버전 장)의 학생 필기 { uid: 문서 } (sessionId·장이 없으면 빈 값)
export function useSlideNotes(sessionId, slideIds) {
  const [notes, setNotes] = useState({})
  const key = [].concat(slideIds || []).join(',')
  useEffect(() => {
    setNotes({})
    if (!sessionId || !key) return
    return subscribeSlideNotes(sessionId, key.split(','), setNotes)
  }, [sessionId, key])
  return notes
}
