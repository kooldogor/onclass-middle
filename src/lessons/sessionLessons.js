// 한 수업(세션)에 이어붙인 여러 자료를 하나의 수업 자료처럼 잇는다
// session.lessonIds = [첫 자료, 이어붙인 자료…] — 없는 예전 세션은 lessonId 하나
import { DEFAULT_LESSON_ID } from './builtin/index.js'

export function sessionLessonIds(session) {
  if (session?.lessonIds?.length) return session.lessonIds
  return [session?.lessonId || DEFAULT_LESSON_ID]
}

// 슬라이드 ID·활동 ID에 접두를 붙인다 (장 안에서 서로 가리키는 ID도 함께)
function prefixSlide(s, p) {
  const id = (v) => (v ? `${p}${v}` : v)
  return {
    ...s,
    id: id(s.id),
    groupOf: id(s.groupOf),
    showActivityId: id(s.showActivityId),
    activity: s.activity ? { ...s.activity, id: id(s.activity.id) } : s.activity,
    elements: (s.elements || []).map((e) => (e.content?.activityId ? { ...e, content: { ...e.content, activityId: id(e.content.activityId) } } : e)),
  }
}

// lessons: [{ id, title, slides }] (이어붙인 순서) → { title, slides }
// 복사본처럼 앞 자료와 슬라이드·활동 ID가 겹치는 자료는 그 자료 전체에 `${n}~` 접두를 붙여 답이 섞이지 않게 한다 (늘 같은 결과)
export function concatLessons(lessons) {
  const seen = new Set()
  const slides = []
  lessons.forEach((lesson, n) => {
    const own = lesson?.slides || []
    const ids = own.flatMap((s) => [s.id, s.activity?.id].filter(Boolean))
    const clash = ids.some((x) => seen.has(x))
    for (const s of own) {
      const out = { ...(clash ? prefixSlide(s, `${n}~`) : s), fromLesson: lesson.id, fromLessonNo: n }
      seen.add(out.id)
      if (out.activity?.id) seen.add(out.activity.id)
      slides.push(out)
    }
  })
  return { ...(lessons[0] || {}), slides }
}
