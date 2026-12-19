// AI가 그린 그림(SVG 코드) — 그림 요소(image)의 data: 주소로 넣는다
// <img>로 그리는 SVG는 스크립트가 돌지 않고 외부 파일도 불러오지 않지만, 저장 전에 한 번 더 걸러 깨끗하게 둔다.
export const MAX_SVG = 200 * 1024
const PREFIX = 'data:image/svg+xml;charset=utf-8,'

// 코드 정리: <svg>…</svg>만 뽑고, 스크립트·이벤트·외부 링크·외부 그림을 지운다 → { svg } 또는 { error }
export function cleanSvg(code) {
  const s = String(code || '')
  const start = s.search(/<svg[\s>]/i)
  const end = s.toLowerCase().lastIndexOf('</svg>')
  if (start < 0 || end < start) return { error: 'svg 코드(<svg …>…</svg>)를 찾지 못했어요' }
  let svg = s.slice(start, end + 6)
  if (svg.length > MAX_SVG) return { error: `그림 코드가 너무 커요 (${Math.round(svg.length / 1024)}KB, 200KB까지)` }
  svg = svg
    .replace(/<script[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject\s*>/gi, '')
    .replace(/<image\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, '')
    .replace(/\s(?:xlink:)?href\s*=\s*("(?!#)[^"]*"|'(?!#)[^']*')/gi, '')
    .replace(/@import[^;]*;/gi, '')
  if (!/xmlns\s*=/.test(svg.slice(0, svg.indexOf('>')))) svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"')
  return { svg }
}

export const svgToSrc = (svg) => PREFIX + encodeURIComponent(svg)
export const isSvgSrc = (src) => typeof src === 'string' && src.startsWith('data:image/svg+xml')
export function srcToSvg(src) {
  if (!isSvgSrc(src)) return ''
  const i = src.indexOf(',')
  try {
    return src.slice(0, i).includes(';base64') ? atob(src.slice(i + 1)) : decodeURIComponent(src.slice(i + 1))
  } catch {
    return ''
  }
}
