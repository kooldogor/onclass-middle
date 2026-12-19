// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { formatTime, parseTime, parseYoutube } from '../src/lib/youtube.js'
import { importPptx, resolvePath, stageMapper } from '../src/lib/importPptx.js'

describe('유튜브 주소', () => {
  it('여러 주소 형태에서 영상 ID와 시작 시각을 읽는다', () => {
    expect(parseYoutube('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual({ id: 'dQw4w9WgXcQ', start: 0 })
    expect(parseYoutube('https://youtu.be/dQw4w9WgXcQ?t=90')).toEqual({ id: 'dQw4w9WgXcQ', start: 90 })
    expect(parseYoutube('youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s')).toEqual({ id: 'dQw4w9WgXcQ', start: 90 })
    expect(parseYoutube('https://m.youtube.com/shorts/dQw4w9WgXcQ').id).toBe('dQw4w9WgXcQ')
    expect(parseYoutube('https://www.youtube.com/embed/dQw4w9WgXcQ?start=12')).toEqual({ id: 'dQw4w9WgXcQ', start: 12 })
    expect(parseYoutube('dQw4w9WgXcQ').id).toBe('dQw4w9WgXcQ')
  })

  it('유튜브가 아니면 null', () => {
    expect(parseYoutube('')).toBeNull()
    expect(parseYoutube('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull()
    expect(parseYoutube('https://youtu.be/짧음')).toBeNull()
  })

  it('분:초 입력', () => {
    expect(parseTime('1:30')).toBe(90)
    expect(parseTime('1:02:03')).toBe(3723)
    expect(parseTime('')).toBe(0)
    expect(formatTime(90)).toBe('1:30')
    expect(formatTime(0)).toBe('')
  })
})

describe('PPTX 가져오기', () => {
  it('경로·좌표 환산', () => {
    expect(resolvePath('ppt/slides/slide1.xml', '../media/a.png')).toBe('ppt/media/a.png')
    // 4:3 PPT는 가운데 맞춤
    const m = stageMapper(9144000, 6858000)
    expect(m.box({ x: 0, y: 0, w: 9144000, h: 6858000 })).toEqual({ x: 200, y: 0, w: 1200, h: 900 })
    // 16:9 (12192000 EMU = 960pt 폭) → 44pt는 1600/960배
    expect(stageMapper(12192000, 6858000).pt(44)).toBe(73)
  })

  it('제목·글상자·글머리표·단색 상자·노트를 옮기고, 표는 건너뛴 개수로 센다', async () => {
    const zip = new JSZip()
    const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'
    const rel = (id, type, target) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`
    const rels = (...r) => `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${r.join('')}</Relationships>`
    const xfrm = (x, y, w, h) => `<a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm>`
    zip.file('ppt/presentation.xml', `<p:presentation ${NS}><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`)
    zip.file('ppt/_rels/presentation.xml.rels', rels(rel('rId2', 'slide', 'slides/slide1.xml')))
    zip.file(
      'ppt/slides/slide1.xml',
      `<p:sld ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFF7E0"/></a:solidFill></p:bgPr></p:bg><p:spTree>
        <p:sp><p:nvSpPr><p:cNvPr id="2" name="t"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr/>
          <p:txBody><a:bodyPr/><a:p><a:r><a:rPr sz="4400"/><a:t>미세먼지 데이터</a:t></a:r></a:p></p:txBody></p:sp>
        <p:sp><p:nvSpPr><p:cNvPr id="3" name="b"/><p:cNvSpPr/><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm(0, 1371600, 6096000, 3429000)}</p:spPr>
          <p:txBody><a:bodyPr anchor="ctr"/><a:p><a:pPr algn="ctr"/><a:r><a:rPr b="1"><a:solidFill><a:srgbClr val="FF0000"/></a:solidFill></a:rPr><a:t>첫째</a:t></a:r></a:p><a:p><a:r><a:t>둘째</a:t></a:r></a:p></p:txBody></p:sp>
        <p:sp><p:nvSpPr><p:cNvPr id="4" name="box"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(6096000, 0, 6096000, 6858000)}<a:prstGeom prst="rect"/><a:solidFill><a:srgbClr val="2A3F53"/></a:solidFill></p:spPr></p:sp>
        <p:graphicFrame/>
      </p:spTree></p:cSld></p:sld>`,
    )
    zip.file('ppt/slides/_rels/slide1.xml.rels', rels(rel('rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'), rel('rId3', 'notesSlide', '../notesSlides/notesSlide1.xml')))
    zip.file('ppt/slideLayouts/slideLayout1.xml', `<p:sldLayout ${NS}><p:cSld><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="2" name="t"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm(838200, 365125, 10515600, 1325563)}</p:spPr></p:sp></p:spTree></p:cSld></p:sldLayout>`)
    zip.file('ppt/notesSlides/notesSlide1.xml', `<p:notes ${NS}><p:cSld><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="2" name="n"/><p:cNvSpPr/><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:p><a:r><a:t>질문부터 던지기</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:notes>`)
    const blob = await zip.generateAsync({ type: 'uint8array' })

    const { slides, skipped } = await importPptx(blob, { upload: async () => ({ src: 'x' }) })
    expect(slides).toHaveLength(1)
    const s = slides[0]
    expect(s.title).toBe('미세먼지 데이터')
    expect(s.background).toBe('#FFF7E0')
    expect(s.notes).toBe('질문부터 던지기')
    expect(skipped).toBe(1)
    const [title, body, box] = [s.elements.find((e) => e.content.text === '미세먼지 데이터'), s.elements.find((e) => e.content.text?.includes('첫째')), s.elements.find((e) => e.type === 'shape')]
    // 제목 위치는 레이아웃에서
    expect(title.x).toBe(110)
    expect(title.style.fontSize).toBe(73)
    expect(body.content.text).toBe('• 첫째\n• 둘째')
    expect(body.style).toMatchObject({ align: 'center', valign: 'middle', color: '#FF0000', fontWeight: 700 })
    expect(body).toMatchObject({ x: 0, y: 180, w: 800, h: 450 })
    expect(box.style.fill).toBe('#2A3F53')
  })
})

describe('서술형 사진·링크 첨부', async () => {
  const { isAnswered, summarize } = await import('../src/lesson/tasks.js')
  const { normalizeUrl, linkLabel } = await import('../src/components/tasks/AnswerMedia.jsx')
  const task = { type: 'short', allowMedia: true }

  it('사진이나 링크만 있어도 작성한 것으로 센다', () => {
    expect(isAnswered(task, { photos: [{ src: 'x', path: 'p' }] })).toBe(true)
    expect(isAnswered(task, { links: [{ url: 'https://a.com' }] })).toBe(true)
    expect(isAnswered(task, { text: ' ', photos: [], links: [] })).toBe(false)
    expect(summarize(task, { text: '관찰 결과', photos: [{}, {}], links: [{ url: 'https://youtu.be/dQw4w9WgXcQ' }] })).toBe('관찰 결과 · 📷 사진 2 · 🔗 https://youtu.be/dQw4w9WgXcQ')
  })

  it('링크 주소 정리와 이름', () => {
    expect(normalizeUrl('drive.google.com/file/d/abc')).toBe('https://drive.google.com/file/d/abc')
    expect(normalizeUrl('그냥 글')).toBeNull()
    expect(linkLabel('https://youtu.be/dQw4w9WgXcQ')).toBe('유튜브 영상')
    expect(linkLabel('https://drive.google.com/file/d/abc')).toBe('구글 드라이브')
    expect(linkLabel('https://example.com/report.pdf')).toBe('report.pdf')
  })
})
