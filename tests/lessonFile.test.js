import { describe, expect, it } from 'vitest'
import { freshIds, parseLessonFile, toLessonFile } from '../src/lessons/lessonFile.js'
import { buildIndex } from '../src/lessons/lessonIndex.js'
import { SEMANTIC_WEB_LESSON } from '../src/lessons/builtin/semanticWeb.js'

describe('수업 자료 파일', () => {
  it('형식이 아니면 알아들을 수 있는 오류', () => {
    expect(() => parseLessonFile('그냥 글')).toThrow('수업 자료 파일(.json)이 아니에요.')
    expect(() => parseLessonFile('{"a":1}')).toThrow('OnClass 수업 자료 파일이 아니에요.')
    expect(() => parseLessonFile(JSON.stringify({ format: 'classroom-live-lesson', slides: [] }))).toThrow('파일에 슬라이드가 없어요.')
  })

  it('내보낸 파일을 다시 읽으면 같은 장, 이어붙이기 표시는 뺀다', () => {
    const slides = [{ id: 's1', title: 'a', elements: [], fromLesson: 'L', fromLessonNo: 0 }]
    const { meta, slides: back } = parseLessonFile(JSON.stringify(toLessonFile({ title: '자료', grade: '대학 학부' }, slides)))
    expect(meta).toMatchObject({ title: '자료', grade: '대학 학부' })
    expect(back).toEqual([{ id: 's1', title: 'a', elements: [] }])
  })

  it('ID를 새로 매기면서 장끼리의 연결(버전·보여 줄 활동·결과 위젯)은 지킨다', () => {
    const slides = [
      { id: 'a', elements: [{ id: 'e1', type: 'text' }], activity: { id: 'act', type: 'short' } },
      { id: 'b', groupOf: 'a', showActivityId: 'act', elements: [{ id: 'e2', type: 'result', content: { activityId: 'act' } }], activity: null },
    ]
    const [a, b] = freshIds(slides)
    expect(a.id).not.toBe('a')
    expect(a.activity.id).toBe(a.id)
    expect(b.groupOf).toBe(a.id)
    expect(b.showActivityId).toBe(a.id)
    expect(b.elements[0].content.activityId).toBe(a.id)
    expect(b.elements[0].id).not.toBe('e2')
  })

  it('기본 문헌정보학 수업 자료가 파일로 내보내고 다시 읽어도 무결하다', () => {
    const exported = toLessonFile(SEMANTIC_WEB_LESSON, SEMANTIC_WEB_LESSON.slides)
    const { meta, slides } = parseLessonFile(JSON.stringify(exported))
    expect(meta.title).toBe(SEMANTIC_WEB_LESSON.title)
    const index = buildIndex({ slides: freshIds(slides) })
    expect(index.total).toBe(SEMANTIC_WEB_LESSON.slides.length)
    expect(new Set(index.activityIds).size).toBe(index.activityIds.length)
    expect(slides.filter((s) => s.groupBoard)).toHaveLength(1)
  })
})
