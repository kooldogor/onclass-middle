import { useEffect, useMemo, useState } from 'react'
import { subscribeLesson } from '../services/lessons.js'
import { subscribeInk, subscribeLiveSlides } from '../services/live.js'
import { buildIndex } from '../lessons/lessonIndex.js'
import { mergeLiveSlides } from '../lessons/liveSlides.js'
import { concatLessons, sessionLessonIds } from '../lessons/sessionLessons.js'

// 수업 중 화면용: 세션에 이어붙인 수업 자료들 + 그 세션의 즉석 슬라이드(판서 모드)를 합친 색인과 장별 판서
export function useSessionLesson(sessionId, session) {
  const ids = session ? sessionLessonIds(session) : []
  const key = ids.join('|')
  const [loaded, setLoaded] = useState({}) // { 자료ID: lesson | null }
  const [live, setLive] = useState([])
  const [ink, setInk] = useState({})
  useEffect(() => {
    if (!key) return undefined
    const unsubs = key.split('|').map((id) => subscribeLesson(id, (l) => setLoaded((m) => ({ ...m, [id]: l }))))
    return () => unsubs.forEach((u) => u())
  }, [key])
  useEffect(() => (sessionId ? subscribeLiveSlides(sessionId, setLive) : undefined), [sessionId])
  useEffect(() => (sessionId ? subscribeInk(sessionId, setInk) : undefined), [sessionId])

  const ready = ids.length > 0 && ids.every((id) => id in loaded)
  const lesson = useMemo(() => {
    if (!ready) return undefined
    const list = ids.map((id) => loaded[id]).filter(Boolean)
    return list.length ? concatLessons(list) : null
  }, [ready, key, loaded])
  const index = useMemo(() => (lesson ? buildIndex({ ...lesson, slides: mergeLiveSlides(lesson.slides, live) }) : null), [lesson, live])
  return { lesson, live, index, ink, loading: lesson === undefined }
}
