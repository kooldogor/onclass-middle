// 서술형 답의 사진·링크 첨부 (활동 설정 allowMedia)
// 답 값: { text, photos: [{ src, path, w, h }], links: [{ url, label }] }
// 영상은 저장 용량 때문에 직접 올리지 않고 유튜브·드라이브 링크로 붙인다
import { createContext, useContext, useRef, useState } from 'react'
import { parseYoutube, thumbOf } from '../../lib/youtube.js'

export const MAX_PHOTOS = 4
export const MAX_LINKS = 5

// 학생 수업 화면이 { upload(file) → Promise<photo>, remove(photo) }를 넣어 준다.
// 미리보기·발표자 '눌러 보기'처럼 저장하지 않는 화면에는 없음 → 사진 올리기 대신 안내
export const AnswerMediaContext = createContext(null)

export function normalizeUrl(input) {
  const s = (input || '').trim()
  if (!s) return null
  const url = /^https?:\/\//i.test(s) ? s : `https://${s}`
  try {
    const u = new URL(url)
    if (!u.hostname.includes('.')) return null
    return u.href
  } catch {
    return null
  }
}

export function linkLabel(url) {
  try {
    const { hostname, pathname } = new URL(url)
    const host = hostname.replace(/^(www|m)\./, '')
    if (parseYoutube(url)) return '유튜브 영상'
    if (host === 'drive.google.com' || host === 'docs.google.com') return '구글 드라이브'
    const last = pathname.split('/').filter(Boolean).pop()
    return last && last.includes('.') ? decodeURIComponent(last) : host
  } catch {
    return url
  }
}

// 사진 올리기 (사진 넣기 버튼과 입력칸 붙여넣기가 같이 씀) — 하나씩 올라오는 대로 최신 값에 이어 붙인다
export function usePhotoAdder(value, onChange) {
  const media = useContext(AnswerMediaContext)
  const [busy, setBusy] = useState(0)
  const [error, setError] = useState('')
  const latest = useRef(value)
  latest.current = value
  const addFiles = async (files) => {
    if (!media) return setError('사진은 수업에 참여한 학생 화면에서 넣을 수 있어요.')
    setError('')
    const room = MAX_PHOTOS - (latest.current.photos?.length || 0)
    if (files.length > room) setError(`사진은 ${MAX_PHOTOS}장까지 넣을 수 있어요.`)
    for (const f of files.slice(0, Math.max(0, room))) {
      setBusy((n) => n + 1)
      try {
        const photo = await media.upload(f)
        const cur = latest.current
        onChange({ ...cur, photos: [...(cur.photos || []), photo] })
      } catch (e) {
        console.error(e)
        setError('사진을 올리지 못했어요. 다시 해 보세요.')
      } finally {
        setBusy((n) => n - 1)
      }
    }
  }
  return { media, addFiles, busy, error, setError }
}

// 학생 입력: 📷 사진 넣기 + 🔗 링크 붙이기 (adder: 입력칸과 같은 usePhotoAdder를 넘기면 올리는 중 표시를 함께 씀)
export function MediaInput({ value, onChange, adder: shared }) {
  const own = usePhotoAdder(value, onChange)
  const { media, addFiles, busy, error, setError } = shared || own
  const fileRef = useRef(null)
  const [link, setLink] = useState('')
  const photos = value.photos || []
  const links = value.links || []
  const removePhoto = (p) => {
    onChange({ ...value, photos: photos.filter((x) => x.path !== p.path) })
    media?.remove(p)
  }
  const addLink = () => {
    if (!link.trim()) return
    const url = normalizeUrl(link)
    if (!url) return setError('링크 주소를 확인해 주세요.')
    if (links.length >= MAX_LINKS) return setError(`링크는 ${MAX_LINKS}개까지 붙일 수 있어요.`)
    setError('')
    onChange({ ...value, links: [...links, { url, label: linkLabel(url) }] })
    setLink('')
  }

  return (
    <div className="space-y-3 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
      {(photos.length > 0 || busy > 0) && (
        <div className="flex flex-wrap gap-2">
          {photos.map((p) => (
            <div key={p.path} className="relative h-28 w-28 overflow-hidden rounded-lg bg-white ring-1 ring-slate-200">
              <img src={p.src} alt="" className="h-full w-full object-cover" />
              <button type="button" className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/70 text-white" onClick={() => removePhoto(p)} aria-label="사진 빼기">
                ✕
              </button>
            </div>
          ))}
          {Array.from({ length: busy }, (_, i) => (
            <div key={`b${i}`} className="flex h-28 w-28 animate-pulse items-center justify-center rounded-lg bg-slate-200 text-sm text-slate-500">
              올리는 중…
            </div>
          ))}
        </div>
      )}
      {links.length > 0 && (
        <ul className="space-y-1">
          {links.map((l, i) => (
            <li key={`${l.url}-${i}`} className="flex min-h-[44px] items-center gap-2 rounded-lg bg-white px-3 ring-1 ring-slate-200">
              <span>{parseYoutube(l.url) ? '▶️' : '🔗'}</span>
              <a href={l.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-sm font-medium text-brand underline">
                {l.label}
              </a>
              <button type="button" className="h-9 w-9 shrink-0 rounded-full text-slate-500 hover:bg-slate-100" onClick={() => onChange({ ...value, links: links.filter((_, j) => j !== i) })} aria-label="링크 빼기">
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {media ? (
          <>
            <button type="button" disabled={photos.length >= MAX_PHOTOS} className="inline-flex min-h-[48px] items-center gap-1 rounded-xl bg-white px-4 font-medium text-slate-700 ring-1 ring-slate-300 disabled:opacity-40" onClick={() => fileRef.current.click()}>
              📷 사진 넣기
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = [...(e.target.files || [])]
                e.target.value = ''
                if (files.length) addFiles(files)
              }}
            />
          </>
        ) : (
          <span className="text-sm text-slate-500">📷 사진은 수업에 참여한 학생 화면에서 넣을 수 있어요</span>
        )}
        <input
          className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-base"
          placeholder="🔗 링크 붙여넣기 (유튜브·구글 드라이브 등)"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addLink())}
        />
        <button type="button" disabled={!link.trim()} className="min-h-[48px] rounded-xl bg-brand px-4 font-medium text-white disabled:opacity-40" onClick={addLink}>
          붙이기
        </button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <p className="text-xs text-slate-500">영상은 직접 올릴 수 없어요 · 유튜브나 구글 드라이브에 올린 뒤 링크를 붙여 주세요 (사진 {MAX_PHOTOS}장, 링크 {MAX_LINKS}개까지)</p>
    </div>
  )
}

// 읽기 전용 (발표자 상세·칠판 띄우기·모아보기)
export function MediaView({ value, large = false }) {
  const photos = value?.photos || []
  const links = value?.links || []
  if (!photos.length && !links.length) return null
  return (
    <div className="space-y-3">
      {photos.length > 0 && (
        <div className={`grid gap-2 ${photos.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {photos.map((p) => (
            <a key={p.path} href={p.src} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200">
              <img src={p.src} alt="" className={`w-full object-contain ${large ? 'max-h-[520px]' : 'max-h-64'}`} />
            </a>
          ))}
        </div>
      )}
      {links.length > 0 && (
        <ul className="space-y-2">
          {links.map((l, i) => {
            const yt = parseYoutube(l.url)
            return (
              <li key={`${l.url}-${i}`}>
                <a href={l.url} target="_blank" rel="noreferrer" className={`flex items-center gap-3 rounded-xl bg-white p-2 ring-1 ring-slate-200 hover:ring-brand ${large ? 'text-xl' : 'text-sm'}`}>
                  {yt ? (
                    <span className="relative shrink-0 overflow-hidden rounded-lg bg-black">
                      <img src={thumbOf(yt.id)} alt="" className={large ? 'h-24' : 'h-14'} />
                      <span className="absolute inset-0 flex items-center justify-center text-2xl text-white">▶</span>
                    </span>
                  ) : (
                    <span className="px-2 text-xl">🔗</span>
                  )}
                  <span className="min-w-0">
                    <span className="block font-semibold text-slate-800">{l.label}</span>
                    <span className="block truncate text-slate-500">{l.url}</span>
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
