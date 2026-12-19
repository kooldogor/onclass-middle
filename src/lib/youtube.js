// 유튜브 영상 요소 — 주소 읽기 · 썸네일 · 칠판 재생(iframe) 조작

const ID = /^[\w-]{11}$/

// '1m30s' · '90' · '1:30' → 초
export function parseTime(t) {
  if (t == null || t === '') return 0
  const s = String(t).trim()
  if (/^\d+$/.test(s)) return Number(s)
  if (/^\d+(:\d{1,2}){1,2}$/.test(s)) return s.split(':').reduce((sum, x) => sum * 60 + Number(x), 0)
  const m = s.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/)
  if (m && (m[1] || m[2] || m[3])) return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0)
  return 0
}

// 초 → '1:30' (편집기 입력칸 표시용, 0은 빈칸)
export function formatTime(sec) {
  if (!sec) return ''
  const m = Math.floor(sec / 60)
  const s = String(sec % 60).padStart(2, '0')
  return `${m}:${s}`
}

// 유튜브 주소(또는 영상 ID) → { id, start } / 알 수 없으면 null
export function parseYoutube(input) {
  const s = (input || '').trim()
  if (!s) return null
  if (ID.test(s)) return { id: s, start: 0 }
  let url
  try {
    url = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`)
  } catch {
    return null
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '')
  let id = null
  if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0]
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v')
    else {
      const m = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})/)
      if (m) id = m[1]
    }
  }
  if (!id || !ID.test(id)) return null
  return { id, start: parseTime(url.searchParams.get('t') || url.searchParams.get('start')) }
}

export const thumbOf = (id) => `https://img.youtube.com/vi/${id}/hqdefault.jpg`

export function embedUrl(id, { start, end } = {}) {
  const q = new URLSearchParams({ enablejsapi: '1', rel: '0', playsinline: '1', modestbranding: '1' })
  if (start) q.set('start', String(start))
  if (end) q.set('end', String(end))
  return `https://www.youtube-nocookie.com/embed/${id}?${q}`
}

// 칠판 iframe에 재생·정지 명령 (enablejsapi=1 필요)
export function ytCommand(iframe, func) {
  iframe?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args: [] }), '*')
}
