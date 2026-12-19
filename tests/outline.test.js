import { describe, expect, it } from 'vitest'
import { extractJson, outlineToSlides, readLessonText, LAYOUTS } from '../src/lessons/outline.js'
import { EXAMPLE_OUTLINE, buildAiGuide, buildOutlineSchema } from '../src/lessons/aiGuide.js'
import { buildIndex } from '../src/lessons/lessonIndex.js'
import { freshIds, toLessonFile } from '../src/lessons/lessonFile.js'
import { SEMANTIC_WEB_LESSON } from '../src/lessons/builtin/semanticWeb.js'

const inStage = (slides) => {
  for (const s of slides) for (const e of s.elements) {
    expect(e.x).toBeGreaterThanOrEqual(0)
    expect(e.y).toBeGreaterThanOrEqual(0)
    expect(e.x + e.w).toBeLessThanOrEqual(1600.5)
    expect(e.y + e.h).toBeLessThanOrEqual(900.5)
  }
}
const O = (slides) => ({ format: 'classroom-live-outline', version: 1, title: 't', slides })

describe('AI 개요 형식 → 슬라이드', () => {
  it('안내서 속 예시가 경고 없이 그대로 변환된다', () => {
    const { meta, slides, warnings } = outlineToSlides(EXAMPLE_OUTLINE)
    expect(meta).toMatchObject({ title: '메타데이터와 RDF 트리플', subject: '문헌정보학' })
    expect(warnings).toEqual([])
    expect(slides).toHaveLength(EXAMPLE_OUTLINE.slides.length)
    expect(slides[0]).toMatchObject({ kind: 'cover', period: 1 })
    inStage(slides)
    const index = buildIndex({ slides: freshIds(slides) })
    const acts = index.activityIds.map((id) => index.getActivity(id))
    expect(acts.map((a) => a.type)).toEqual(['poll', 'quiz', 'decision', 'short'])
    expect(acts[1].answer).toEqual(['q2'])
    expect(acts[2].options.map((o) => o.id)).toEqual(['o1', 'o2', 'o3'])
    expect(acts[2].options[0]).toMatchObject({ label: 'Dublin Core', desc: '빠른 적용과 높은 호환성' })
    expect(acts[3].scope).toBe('group')
    const f = slides.find((s) => s.title === 'RDF 트리플 모델').elements.find((e) => e.content?.html)
    expect(f.content.html).toContain('data-math=')
    expect(f.content.text).toContain('\\in')
  })

  it('모든 레이아웃이 무대 안에 그려지고, 활동마다 앱 형식', () => {
    const all = O([
      { layout: 'cover', title: '제목', subtitle: '부제' },
      { layout: 'bullets', title: 'b', bullets: Array.from({ length: 8 }, (_, i) => `항목 ${i}`) },
      { layout: 'cards', title: 'c', cards: Array.from({ length: 5 }, (_, i) => ({ head: `머리 ${i}`, body: '긴 본문 '.repeat(30) })) },
      { layout: 'formula', title: 'f', formula: 'S → P → O', caption: '설명', bullets: ['a', 'b'] },
      { layout: 'table', title: 't', header: ['가', '나', '다'], rows: [['1', '2', '3'], ['4', '5']], caption: '표 설명' },
      { layout: 'statement', text: '마무리' },
      { layout: 'image', title: 'i', caption: '아카이브 사진' },
      { layout: 'video', title: 'v', youtube: 'https://youtu.be/dQw4w9WgXcQ' },
      { layout: 'groupBoard', title: 'g', instruction: '분류', columns: ['A', 'B', 'C'] },
      ...['poll', 'quiz', 'short', 'form', 'board', 'wordcloud', 'scale', 'choice', 'order', 'decision'].map((type) => ({
        layout: 'activity',
        title: type,
        intro: '도입 글',
        activity: { type, prompt: '질문', options: ['a', 'b', 'c'], answer: type === 'choice' ? [1] : 1, cards: ['1', '2', '3'], fields: ['칸'] },
      })),
    ])
    const { slides, warnings } = outlineToSlides(all)
    expect(warnings).toEqual(['2번째 장(b): 글머리표는 6개까지만 넣었어요'])
    inStage(slides)
    expect(slides[7].elements.find((e) => e.type === 'video').content.youtubeId).toBe('dQw4w9WgXcQ')
    expect(slides[8].groupBoard).toBe(true)
    const types = slides.filter((s) => s.activity).map((s) => s.activity.type)
    expect(types).toHaveLength(10)
    expect(slides[4].elements.filter((e) => e.type === 'text').some((e) => e.content.text === '')).toBe(true)
    const body = slides[2].elements.filter((e) => e.type === 'text').find((e) => e.content.text.startsWith('긴'))
    expect(body.style.fontSize).toBeLessThan(26)
  })

  it('고칠 곳은 장 번호와 함께 한 번에 알려 준다', () => {
    const bad = O([
      { layout: 'activity', title: '퀴즈', activity: { type: 'quiz', prompt: '?', options: ['a', 'b'], answer: 3 } },
      { layout: 'activity', title: '없음' },
      { layout: 'activity', title: '이상', activity: { type: 'debate', prompt: '?' } },
    ])
    expect(() => outlineToSlides(bad)).toThrow(/1번째 장\(퀴즈\): 퀴즈 answer는 정답 보기 번호\(1~2\)예요/)
    try {
      outlineToSlides(bad)
    } catch (e) {
      expect(e.details).toHaveLength(3)
    }
  })

  it('모르는 레이아웃·활동이 붙은 장은 고쳐서 넣고 경고', () => {
    const { slides, warnings } = outlineToSlides(O([{ layout: 'hero', title: '히어로', text: '본문' }, { layout: 'bullets', title: '활동 붙음', activity: { type: 'poll', prompt: '?', options: ['a', 'b'] } }]))
    expect(warnings).toHaveLength(2)
    expect(slides[1].activity.type).toBe('poll')
  })
})

describe('수식·의사결정·영상 구간', () => {
  it('$…$는 수식으로, 나머지 글은 그대로 (줄바꿈·꺾쇠는 안전하게)', () => {
    const { slides } = outlineToSlides(O([{ layout: 'bullets', title: '집합 $A \\cup B$', bullets: ['a < b\n둘째 줄', '수식 없음'] }]))
    const [t, b1, b2] = slides[0].elements.filter((e) => e.type === 'text')
    expect(t.content.html).toMatch(/^집합 <span class="cl-math/)
    expect(t.content.text).toBe('집합 A \\cup B')
    expect(b1.content.html).toBeUndefined()
    expect(b2.content.html).toBeUndefined()
  })

  it('역슬래시를 한 번만 쓴 LaTeX도 고쳐 읽는다', () => {
    const answer = String.raw`{"format":"classroom-live-outline","version":1,"title":"t","slides":[{"layout":"formula","title":"f","formula":"$\frac{1}{2} + \theta + \nu$"}]}`
    const r = readLessonText(answer)
    const el = r.slides[0].elements.find((e) => e.content?.html)
    expect(el.content.text).toBe(String.raw`\frac{1}{2} + \theta + \nu`)
  })

  it('decision: 보기는 글이나 {label, desc}, 2개 미만이면 고칠 곳', () => {
    const { slides } = outlineToSlides(O([{ layout: 'activity', title: 'd', activity: { type: 'decision', prompt: '결정', question: '무엇을?', options: ['가', { label: '나', desc: '설명' }] } }]))
    expect(slides[0].activity).toMatchObject({ question: '무엇을?', options: [{ id: 'o1', label: '가', desc: '' }, { id: 'o2', label: '나', desc: '설명' }], reasonLabel: '근거' })
    expect(() => outlineToSlides(O([{ layout: 'activity', title: 'd', activity: { type: 'decision', prompt: '결정', options: ['가'] } }]))).toThrow('options가 2개 이상')
  })

  it('영상 구간: start·end (주소의 t=도 시작으로), 끝이 앞이면 경고', () => {
    const { slides, warnings } = outlineToSlides(O([
      { layout: 'video', title: 'a', youtube: 'https://youtu.be/dQw4w9WgXcQ?t=30', end: 90, caption: '30초~1분 30초' },
      { layout: 'video', title: 'b', youtube: 'https://youtu.be/dQw4w9WgXcQ', start: 60, end: 10 },
    ]))
    expect(slides[0].elements.find((e) => e.type === 'video').content).toMatchObject({ start: 30, end: 90 })
    expect(slides[1].elements.find((e) => e.type === 'video').content).toMatchObject({ start: 60, end: 0 })
    expect(warnings).toHaveLength(1)
    inStage(slides)
  })
})

describe('AI 답 읽기', () => {
  it('앞뒤 설명과 ```json 울타리가 섞여도 JSON만 읽는다 (문자열 속 괄호도 괜찮다)', () => {
    const answer = `네, 만들었어요!\n\`\`\`json\n${JSON.stringify(O([{ layout: 'statement', text: '괄호 } { 가 들어간 "문장"' }]))}\n\`\`\`\n수정이 필요하면 말해 주세요 {끝}`
    const r = readLessonText(answer)
    expect(r.kind).toBe('outline')
    expect(r.slides[0].elements[0].content.text).toBe('괄호 } { 가 들어간 "문장"')
  })

  it('끊긴 JSON·문법 오류·다른 형식은 알아들을 수 있게', () => {
    expect(() => extractJson('아무 말')).toThrow('JSON을 찾지 못했어요')
    expect(() => extractJson('{"a": [1, 2')).toThrow('JSON이 중간에 끊겼어요')
    expect(() => extractJson('{"a": 1,}')).toThrow('JSON 문법이 맞지 않아요')
    expect(() => readLessonText('{"format": "pptx"}')).toThrow("format이 'classroom-live-outline'가 아니에요")
  })

  it('원본 형식 파일(내보낸 자료)도 같은 입구로 읽는다', () => {
    const exported = toLessonFile(SEMANTIC_WEB_LESSON, SEMANTIC_WEB_LESSON.slides)
    const r = readLessonText(JSON.stringify(exported))
    expect(r.kind).toBe('file')
    expect(r.slides).toHaveLength(SEMANTIC_WEB_LESSON.slides.length)
  })
})

describe('안내서', () => {
  it('형식·레이아웃·활동·예시를 모두 담는다', () => {
    const g = buildAiGuide()
    for (const l of LAYOUTS) expect(g).toContain(`| ${l} |`)
    expect(g).toContain('"format": "classroom-live-outline"')
    expect(g).toContain('여기부터 교수자가 준 강의 내용')
    const schema = buildOutlineSchema()
    expect(schema.properties.slides.items.properties.layout.enum).toEqual(LAYOUTS)
  })
})

describe('AI가 그린 그림 (SVG)', async () => {
  const { cleanSvg, srcToSvg, svgToSrc, isSvgSrc } = await import('../src/lib/svg.js')

  it('<svg>만 뽑고 스크립트·이벤트·외부 링크·외부 그림을 지운다', () => {
    const dirty = '그림입니다: <svg viewBox="0 0 10 10" onload="alert(1)"><script>alert(2)</script><a href="https://evil.com"><rect width="5" height="5"/></a><image href="https://x.com/a.png"/><use href="#r"/></svg> 끝'
    const { svg } = cleanSvg(dirty)
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)
    expect(svg).not.toMatch(/script|onload|evil|<image/)
    expect(svg).toContain('href="#r"')
    expect(cleanSvg('그림 없음').error).toMatch('svg 코드')
    expect(srcToSvg(svgToSrc(svg))).toBe(svg)
    expect(isSvgSrc(svgToSrc(svg))).toBe(true)
  })

  it('figure는 그림 요소(data: 주소)로, 글머리표가 없으면 그림을 크게 · 있으면 그림 왼쪽·설명 오른쪽', () => {
    const { slides, warnings } = outlineToSlides(EXAMPLE_OUTLINE)
    expect(warnings).toEqual([])
    const fig = slides.find((s) => s.title === 'RDF 트리플의 그래프 표현')
    const img = fig.elements.find((e) => e.type === 'image')
    expect(img.content.svg).toBe(true)
    expect(isSvgSrc(img.content.src)).toBe(true)
    expect(srcToSvg(img.content.src)).toContain('dc:creator')
    expect(img.w).toBe(1440)
    inStage([fig])
    const side = outlineToSlides(O([{ layout: 'figure', title: 'f', svg: '<svg viewBox="0 0 920 570"></svg>', bullets: ['a', 'b'] }])).slides[0]
    expect(side.elements.find((e) => e.type === 'image').w).toBe(920)
    inStage([side])
  })

  it('그림 코드가 망가졌으면 빈 그림 칸 + 경고, 그림 생성 프롬프트는 발표자 노트로', () => {
    const { slides, warnings } = outlineToSlides(O([
      { layout: 'figure', title: '깨진 그림', svg: '<svg><rect' },
      { layout: 'image', title: '아카이브 사진', caption: '도서관 서고', imagePrompt: 'university library archive shelves', notes: '참고 설명' },
    ]))
    expect(warnings[0]).toMatch('1번째 장(깨진 그림)')
    expect(slides[0].elements.find((e) => e.type === 'image').content.src).toBe('')
    expect(slides[1].notes).toContain('참고 설명')
    expect(slides[1].notes).toContain('🎨 그림 생성 프롬프트')
    expect(slides[1].notes).toContain('university library archive shelves')
  })

  it('안내서에 그림 그리기 규칙과 예시 그림이 있고, 예시 JSON이 안내서에서 다시 읽힌다', () => {
    const g = buildAiGuide()
    expect(g).toContain('그림 그리기 (figure의 svg)')
    expect(g).toContain('줄바꿈은 없애거나 \\n 으로 씁니다')
    const r = readLessonText(g.slice(g.indexOf('## 예시')))
    expect(r.slides.length).toBe(EXAMPLE_OUTLINE.slides.length)
  })
})
