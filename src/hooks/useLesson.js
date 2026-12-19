import { useEffect, useMemo, useState } from 'react'
import { subscribeLesson } from '../services/lessons.js'
import { buildIndex } from '../lessons/lessonIndex.js'
import { DEFAULT_LESSON_ID } from '../lessons/builtin/index.js'

// 수업 자료를 읽어 색인과 함께 돌려준다. lessonId가 없는 예전 세션은 기본 수업을 쓴다.
export function useLesson(lessonId) {
  const id = lessonId || DEFAULT_LESSON_ID
  const [lesson, setLesson] = useState(undefined)
  useEffect(() => {
    setLesson(undefined)
    return subscribeLesson(id, setLesson)
  }, [id])
  const index = useMemo(() => (lesson ? buildIndex(lesson) : null), [lesson])
  return { lesson, index, loading: lesson === undefined }
}
