// 수업 자료 파일(.json) — 다른 계정으로 옮기기, 미리 만들어 둔 자료(예: 수업자료/*.classlive.json) 가져오기
// { format: 'classroom-live-lesson', version: 1, title, subject, grade, unit, slides: [Slide] } — Slide는 Firestore 슬라이드 그대로
import { shortId } from './model.js'

export const LESSON_FILE_FORMAT = 'classroom-live-lesson'

export function toLessonFile(meta, slides) {
  const clean = (s) => {
    const { fromLesson, fromLessonNo, ...rest } = s
    return rest
  }
  return {
    format: LESSON_FILE_FORMAT,
    version: 1,
    title: meta?.title || '수업 자료',
    subject: meta?.subject || '',
    grade: meta?.grade || '',
    unit: meta?.unit || '',
    slides: slides.map(clean),
  }
}

// 파일 글 → { meta, slides } (형식이 맞지 않으면 알아들을 수 있는 말로 오류)
export function parseLessonFile(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('수업 자료 파일(.json)이 아니에요.')
  }
  if (data?.format !== LESSON_FILE_FORMAT) throw new Error('OnClass 수업 자료 파일이 아니에요.')
  const slides = Array.isArray(data.slides) ? data.slides.filter((s) => s && typeof s === 'object' && s.id) : []
  if (!slides.length) throw new Error('파일에 슬라이드가 없어요.')
  for (const s of slides) if (!Array.isArray(s.elements)) s.elements = []
  const { slides: _, format, version, ...meta } = data
  return { meta, slides }
}

// 슬라이드·요소·활동 ID를 새로 매긴다 — 같은 파일을 두 번 가져와도 답·필기가 섞이지 않게.
// 활동 ID는 슬라이드 ID와 같게 두는 규칙(편집기 newActivity)을 지키고, 장끼리 가리키는 ID(groupOf·showActivityId·결과 위젯)도 함께 바꾼다
export function freshIds(slides) {
  const map = {}
  for (const s of slides) {
    map[s.id] = shortId('s')
    if (s.activity?.id && s.activity.id !== s.id) map[s.activity.id] = map[s.id]
  }
  const id = (v) => (v && map[v]) || v
  return slides.map((s) => ({
    ...s,
    id: map[s.id],
    groupOf: s.groupOf ? id(s.groupOf) : s.groupOf,
    showActivityId: s.showActivityId ? id(s.showActivityId) : s.showActivityId,
    activity: s.activity ? { ...s.activity, id: map[s.id] } : s.activity ?? null,
    elements: (s.elements || []).map((e) => ({
      ...e,
      id: shortId('e'),
      content: e.content?.activityId ? { ...e.content, activityId: id(e.content.activityId) } : e.content,
    })),
  }))
}

// 브라우저: 파일 내려받기
export function downloadLessonFile(meta, slides) {
  const blob = new Blob([JSON.stringify(toLessonFile(meta, slides), null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${(meta?.title || '수업 자료').replace(/[\\/:*?"<>|]/g, '_')}.classlive.json`
  a.click()
  URL.revokeObjectURL(a.href)
}
