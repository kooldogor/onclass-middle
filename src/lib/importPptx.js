// PPTX → 수업 자료 슬라이드 (편집 가능한 글상자·그림)
// PPT를 그대로 그리는 것이 아니라 글·그림·단색 상자만 옮긴다. 도형·표·차트·SmartArt는 건너뛰고 개수를 알려 준다
// (모양이 중요하면 PDF로 가져오기 — importPdf.js)
//
// importPptx(file, { upload, onProgress }) → { slides, skipped }
//   upload(blob, name) → Promise<{ src, gif? }> (수업 자료 그림 저장소에 올리기)
import JSZip from 'jszip'
import { STAGE_H, STAGE_W, newElement, newSlide } from '../lessons/model.js'

const EMU_PER_PT = 12700
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml' }

// ── XML 도우미 (태그 이름은 'p:sp'처럼 접두어 포함) ──
const kids = (el, tag) => (el ? [...el.children].filter((c) => !tag || c.tagName === tag) : [])
const kid = (el, tag) => kids(el, tag)[0] || null
const path = (el, ...tags) => tags.reduce((cur, t) => kid(cur, t), el)
const all = (el, tag) => (el ? [...el.getElementsByTagName(tag)] : [])
// 'r:id'처럼 접두어 붙은 속성 (환경에 따라 getAttribute로 안 읽히면 접두어·이름으로 찾는다)
const attr = (el, q) => el.getAttribute(q) ?? [...el.attributes].find((a) => a.name === q || (a.prefix && `${a.prefix}:${a.localName}` === q))?.value ?? null
const num = (v, d = 0) => (v == null || v === '' ? d : Number(v))

export function parseXml(text) {
  return new DOMParser().parseFromString(text, 'application/xml')
}

// 파일 경로 기준 상대 경로 풀기 ('ppt/slides/slide1.xml' + '../media/a.png' → 'ppt/media/a.png')
export function resolvePath(base, target) {
  if (target.startsWith('/')) return target.slice(1)
  const parts = base.split('/').slice(0, -1)
  for (const p of target.split('/')) {
    if (p === '..') parts.pop()
    else if (p !== '.') parts.push(p)
  }
  return parts.join('/')
}
const relsPathOf = (file) => file.replace(/([^/]+)$/, '_rels/$1.rels')

async function readRels(zip, file) {
  const f = zip.file(relsPathOf(file))
  if (!f) return {}
  const doc = parseXml(await f.async('text'))
  const map = {}
  for (const r of all(doc, 'Relationship')) map[r.getAttribute('Id')] = { target: resolvePath(file, r.getAttribute('Target')), type: r.getAttribute('Type') || '', external: r.getAttribute('TargetMode') === 'External' }
  return map
}

// PPT 크기(EMU) → 1600×900 무대: 비율을 지켜 가운데 맞춤
export function stageMapper(cx, cy) {
  const k = Math.min(STAGE_W / cx, STAGE_H / cy)
  const ox = (STAGE_W - cx * k) / 2
  const oy = (STAGE_H - cy * k) / 2
  return {
    k,
    box: ({ x, y, w, h }) => ({ x: Math.round(ox + x * k), y: Math.round(oy + y * k), w: Math.max(10, Math.round(w * k)), h: Math.max(10, Math.round(h * k)) }),
    pt: (pt) => Math.round(pt * EMU_PER_PT * k),
  }
}

// a:xfrm → { x, y, w, h, rot } (EMU, 묶음(grpSp) 변환 적용)
function readXfrm(xfrm, tf) {
  const off = kid(xfrm, 'a:off')
  const ext = kid(xfrm, 'a:ext')
  if (!off || !ext) return null
  const b = { x: num(off.getAttribute('x')), y: num(off.getAttribute('y')), w: num(ext.getAttribute('cx')), h: num(ext.getAttribute('cy')) }
  return { ...tf(b), rot: num(xfrm.getAttribute('rot')) / 60000 }
}

// 묶음 안 좌표 → 바깥 좌표
function groupTransform(grpSp, parentTf) {
  const xfrm = path(grpSp, 'p:grpSpPr', 'a:xfrm')
  const off = kid(xfrm, 'a:off')
  const ext = kid(xfrm, 'a:ext')
  const chOff = kid(xfrm, 'a:chOff')
  const chExt = kid(xfrm, 'a:chExt')
  if (!off || !ext || !chOff || !chExt) return parentTf
  const sx = num(ext.getAttribute('cx')) / (num(chExt.getAttribute('cx')) || 1)
  const sy = num(ext.getAttribute('cy')) / (num(chExt.getAttribute('cy')) || 1)
  const [ox, oy, cx, cy] = [off, off, chOff, chOff].map((e, i) => num(e.getAttribute(i % 2 ? 'y' : 'x')))
  return (b) => parentTf({ x: ox + (b.x - cx) * sx, y: oy + (b.y - cy) * sy, w: b.w * sx, h: b.h * sy })
}

const phOf = (sp) => {
  const ph = path(sp, 'p:nvSpPr', 'p:nvPr', 'p:ph') || path(sp, 'p:nvPicPr', 'p:nvPr', 'p:ph')
  return ph ? { type: ph.getAttribute('type') || 'body', idx: ph.getAttribute('idx') } : null
}
const isTitle = (ph) => ph && (ph.type === 'title' || ph.type === 'ctrTitle')

// 레이아웃·마스터에서 같은 자리표시자(placeholder)의 위치·글자 크기를 찾는다 (슬라이드에 위치가 없을 때)
function findPlaceholder(docs, ph) {
  for (const doc of docs) {
    if (!doc) continue
    for (const sp of all(doc, 'p:sp')) {
      const p = phOf(sp)
      if (!p) continue
      const same = (ph.idx != null && p.idx === ph.idx) || (p.type === ph.type) || (isTitle(ph) && isTitle(p))
      if (same) return sp
    }
  }
  return null
}

const srgb = (el) => {
  const c = kid(el, 'a:srgbClr')
  return c ? `#${c.getAttribute('val')}` : null
}
const solidFill = (el) => srgb(kid(el, 'a:solidFill'))

// 글상자의 첫 글자 크기(pt) — 글자 → 문단 끝 → 상자 목록 스타일 순
function firstSize(txBody) {
  for (const tag of ['a:rPr', 'a:endParaRPr', 'a:defRPr']) {
    for (const r of all(txBody, tag)) if (r.getAttribute('sz')) return num(r.getAttribute('sz')) / 100
  }
  return null
}

// a:txBody → { text, size, bold, color, align, valign }
export function readText(txBody, { bullets = false } = {}) {
  const lines = []
  let bold = null
  let color = null
  let align = null
  for (const p of kids(txBody, 'a:p')) {
    const pPr = kid(p, 'a:pPr')
    if (align == null && pPr?.getAttribute('algn')) align = pPr.getAttribute('algn')
    let line = ''
    for (const c of kids(p)) {
      if (c.tagName === 'a:r' || c.tagName === 'a:fld') {
        const t = kid(c, 'a:t')?.textContent || ''
        line += t
        const rPr = kid(c, 'a:rPr')
        if (t.trim() && bold == null) bold = rPr?.getAttribute('b') === '1'
        if (t.trim() && color == null) color = solidFill(rPr)
      } else if (c.tagName === 'a:br') line += '\n'
    }
    const bullet = pPr && (kid(pPr, 'a:buChar') || kid(pPr, 'a:buAutoNum')) ? true : bullets && !(pPr && kid(pPr, 'a:buNone'))
    const lvl = num(pPr?.getAttribute('lvl'))
    lines.push(line.trim() && bullet ? `${'  '.repeat(lvl)}• ${line}` : line)
  }
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop()
  const anchor = kid(txBody, 'a:bodyPr')?.getAttribute('anchor')
  return {
    text: lines.join('\n'),
    size: firstSize(txBody),
    bold: Boolean(bold),
    color,
    align: align === 'ctr' ? 'center' : align === 'r' ? 'right' : 'left',
    valign: anchor === 'ctr' ? 'middle' : anchor === 'b' ? 'bottom' : 'top',
  }
}

const GEOM = { rect: 'rect', roundRect: 'rect', ellipse: 'ellipse', triangle: 'triangle', diamond: 'diamond', star5: 'star', wedgeRoundRectCallout: 'bubble', wedgeRectCallout: 'bubble' }

// 슬라이드 한 장 변환
async function convertSlide(zip, file, size, upload, skipped) {
  const doc = parseXml(await zip.file(file).async('text'))
  const rels = await readRels(zip, file)
  const layoutRel = Object.values(rels).find((r) => r.type.endsWith('/slideLayout'))
  const layout = layoutRel && zip.file(layoutRel.target) ? parseXml(await zip.file(layoutRel.target).async('text')) : null
  const masterRel = layoutRel && Object.values(await readRels(zip, layoutRel.target)).find((r) => r.type.endsWith('/slideMaster'))
  const master = masterRel && zip.file(masterRel.target) ? parseXml(await zip.file(masterRel.target).async('text')) : null
  const map = stageMapper(size.cx, size.cy)

  const slide = newSlide({ background: '#ffffff' })
  const elements = []
  let z = 1
  const place = (b) => ({ ...map.box(b), rot: Math.round(b.rot || 0) })

  // 배경: 슬라이드 → 레이아웃 → 마스터 순으로 단색 또는 그림
  for (const d of [doc, layout, master]) {
    const bgPr = d && path(d.documentElement, 'p:cSld', 'p:bg', 'p:bgPr')
    if (!bgPr) continue
    const color = solidFill(bgPr)
    const blip = path(bgPr, 'a:blipFill', 'a:blip')
    if (color) slide.background = color
    else if (blip && d === doc) {
      const img = await mediaOf(zip, rels, blip, upload, skipped)
      if (img) slide.backgroundImage = { src: img.src, dim: 0 }
    }
    break
  }

  const walk = async (tree, tf) => {
    for (const node of kids(tree)) {
      if (node.tagName === 'p:grpSp') await walk(node, groupTransform(node, tf))
      else if (node.tagName === 'p:sp') await shape(node, tf)
      else if (node.tagName === 'p:pic') await picture(node, tf)
      else if (node.tagName === 'p:graphicFrame' || node.tagName === 'p:cxnSp') skipped.count++
    }
  }

  const shape = async (sp, tf) => {
    const ph = phOf(sp)
    const inherited = ph && findPlaceholder([layout, master], ph)
    const own = path(sp, 'p:spPr', 'a:xfrm')
    // 위치가 없으면 레이아웃·마스터의 같은 자리표시자 위치 (그건 묶음 밖 좌표)
    const xfrm = own || (inherited && path(inherited, 'p:spPr', 'a:xfrm'))
    const b = xfrm && readXfrm(xfrm, own ? tf : (x) => x)
    const txBody = kid(sp, 'p:txBody')
    const t = txBody ? readText(txBody, { bullets: ph && !isTitle(ph) && ['body', 'obj'].includes(ph.type) }) : null
    const hasText = Boolean(t?.text.trim())
    if (ph && isTitle(ph) && hasText && !slide.title) slide.title = t.text.replace(/\s+/g, ' ').slice(0, 60)
    if (!b) {
      if (hasText) skipped.count++
      return
    }
    const box = place(b)
    // 단색 상자(사각형·원 등)는 도형으로, 그 밖의 모양은 글만
    const spPr = kid(sp, 'p:spPr')
    const fill = solidFill(spPr)
    const geom = path(sp, 'p:spPr', 'a:prstGeom')?.getAttribute('prst')
    if (fill && GEOM[geom]) {
      const line = kid(spPr, 'a:ln')
      elements.push(newElement('shape', { ...box, z: z++, style: { shape: GEOM[geom], fill, stroke: solidFill(line) || 'transparent', strokeWidth: solidFill(line) ? 2 : 0, radius: geom === 'roundRect' ? 24 : 0 } }))
    } else if (!hasText && geom && geom !== 'rect') skipped.count++
    if (!hasText) return
    const inheritedSize = inherited && kid(inherited, 'p:txBody') ? firstSize(kid(inherited, 'p:txBody')) : null
    const pt = t.size || inheritedSize || (isTitle(ph) ? 40 : 20)
    elements.push(
      newElement('text', {
        ...box,
        z: z++,
        style: {
          fontSize: Math.max(12, map.pt(pt)),
          fontWeight: t.bold || isTitle(ph) ? 700 : 400,
          color: t.color || '#0f172a',
          align: t.align,
          valign: t.valign,
          lineHeight: 1.25,
        },
        content: { text: t.text },
      }),
    )
  }

  const picture = async (pic, tf) => {
    const xfrm = path(pic, 'p:spPr', 'a:xfrm')
    const blip = path(pic, 'p:blipFill', 'a:blip')
    if (!xfrm || !blip) return void skipped.count++
    const img = await mediaOf(zip, rels, blip, upload, skipped)
    if (!img) return
    elements.push(newElement('image', { ...place(readXfrm(xfrm, tf)), z: z++, style: { fit: 'cover', radius: 0 }, content: { src: img.src, ...(img.gif ? { gif: true } : {}) } }))
  }

  await walk(path(doc.documentElement, 'p:cSld', 'p:spTree'), (b) => b)
  slide.elements = elements

  // 발표자 노트
  const notesRel = Object.values(rels).find((r) => r.type.endsWith('/notesSlide'))
  if (notesRel && zip.file(notesRel.target)) {
    const notes = parseXml(await zip.file(notesRel.target).async('text'))
    const body = all(notes, 'p:sp').find((sp) => phOf(sp)?.type === 'body')
    if (body && kid(body, 'p:txBody')) slide.notes = readText(kid(body, 'p:txBody')).text
  }
  return slide
}

// 그림 파일을 올린다. EMF·WMF·TIFF처럼 브라우저가 못 그리는 형식은 건너뜀
async function mediaOf(zip, rels, blip, upload, skipped) {
  const rel = rels[attr(blip, 'r:embed')]
  const ext = rel?.target.split('.').pop().toLowerCase()
  const f = rel && !rel.external && zip.file(rel.target)
  if (!f || !MIME[ext]) {
    skipped.count++
    return null
  }
  try {
    const blob = new Blob([await f.async('arraybuffer')], { type: MIME[ext] })
    return await upload(blob, rel.target.split('/').pop())
  } catch (e) {
    console.error('그림 올리기 실패', rel.target, e)
    skipped.count++
    return null
  }
}

export async function importPptx(file, { upload, onProgress } = {}) {
  const zip = await JSZip.loadAsync(file)
  const presFile = 'ppt/presentation.xml'
  if (!zip.file(presFile)) throw new Error('PPTX 파일이 아니에요. (예전 .ppt 파일은 PowerPoint에서 .pptx로 저장해 주세요)')
  const pres = parseXml(await zip.file(presFile).async('text'))
  const sz = all(pres, 'p:sldSz')[0]
  const size = { cx: num(sz?.getAttribute('cx'), 12192000), cy: num(sz?.getAttribute('cy'), 6858000) }
  const rels = await readRels(zip, presFile)
  const files = all(pres, 'p:sldId')
    .map((s) => rels[attr(s, 'r:id')]?.target)
    .filter((f) => f && zip.file(f))
  const skipped = { count: 0 }
  const slides = []
  for (let i = 0; i < files.length; i++) {
    onProgress?.(i, files.length)
    const s = await convertSlide(zip, files[i], size, upload, skipped)
    if (!s.title) s.title = `${i + 1}장`
    slides.push(s)
  }
  onProgress?.(files.length, files.length)
  return { slides, skipped: skipped.count }
}
