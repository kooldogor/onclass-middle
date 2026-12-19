// 모둠 슬라이드 (학생 태블릿) — 교사가 만든 장을 틀로, 모둠원이 포스트잇·글 상자·사진·링크를 함께 올려 꾸민다 (miro처럼)
// - 포스트잇: 색을 고르고 원하는 자리를 누르거나(또는 색을 끌어다 놓아) 붙이고, 포스트잇 위에서 바로 쓴다
// - 포스트잇은 모둠원 누구나 옮길 수 있고(분류하기), 글 고치기·크기·지우기는 붙인 사람만. 다른 요소는 넣은 사람만
// - 👍 공감: 다른 모둠원의 포스트잇에 누른다 (칠판에도 수가 보임)
// - 저장은 바뀐 필드만(patchBoardElement) → 여럿이 동시에 옮기고 써도 서로 덮지 않는다
// 칠판에는 모둠 슬라이드가 모둠별 격자로 보이고, 교사가 한 모둠을 골라 크게 띄운다 (SlideCanvas·Presenter).
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import Moveable from 'react-moveable'
import { patchBoardElement, putBoardElement, removeBoardElement, subscribeGroupDoc } from '../../services/groupWork.js'
import { boardContrib, boardElements, describeContrib, fitNoteFont, groupDocId, likeCount } from '../../lessons/groupWork.js'
import { STAGE_H, STAGE_W, newElement, shortId } from '../../lessons/model.js'
import { groupLabel } from '../../lessons/lessonIndex.js'
import SlideCanvas, { ElementView } from '../canvas/SlideCanvas.jsx'
import { AnswerMediaContext, linkLabel, normalizeUrl } from '../tasks/AnswerMedia.jsx'
import { Button } from '../common/ui.jsx'

const NOTE_COLORS = ['#fef08a', '#fbcfe8', '#bbf7d0', '#bfdbfe', '#fed7aa']
const NOTE = { w: 300, h: 220 }
const NOTE_STYLE = { fontWeight: 500, color: '#1e293b', radius: 10, padding: '20px 24px', lineHeight: 1.35, shadow: true }
// 예전 포스트잇(kind 'text' + 포스트잇 색)도 포스트잇으로 본다
const isNote = (e) => e?.kind === 'note' || (e?.type === 'text' && e?.kind !== 'link' && NOTE_COLORS.includes(e?.style?.bg) && e?.style?.radius >= 10)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

export default function GroupBoardEditor({ slide, session, me, group, readOnly = false }) {
  const media = useContext(AnswerMediaContext)
  const id = groupDocId(slide.id, session?.groupPart, group)
  const ready = Boolean(me && session?.id && (group || !session?.groupCount))
  const [board, setBoard] = useState(undefined)
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(null) // 바로 쓰는 중인 포스트잇 ID
  const [noteText, setNoteText] = useState('')
  const [placeColor, setPlaceColor] = useState(null) // 붙일 자리를 기다리는 포스트잇 색
  const [ghost, setGhost] = useState(null) // 색을 끌고 있는 위치 { color, x, y }
  const [showNames, setShowNames] = useState(true)
  const [linkText, setLinkText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [scale, setScale] = useState(0)
  const boxRef = useRef(null)
  const fileRef = useRef(null)
  const live = useRef({}) // 끄는 중인 요소의 위치·크기 (끝날 때 한 번 저장)
  const textTimer = useRef(null)
  const lastTap = useRef({ id: null, at: 0 })

  useEffect(() => (ready ? subscribeGroupDoc(session.id, 'groupBoards', id, setBoard) : undefined), [ready, session?.id, id])
  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    const fit = () => setScale(el.clientWidth / STAGE_W)
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ready])
  useEffect(() => () => clearTimeout(textTimer.current), [])

  if (!me) return <p className="rounded-xl bg-violet-50 px-4 py-3 text-violet-900">👥 팀 보드 — 수업 중에는 팀마다 이 장을 틀로 팀원이 함께 작성해요</p>
  if (!ready) return <p className="rounded-xl bg-amber-50 px-4 py-3 text-amber-900">👥 팀 보드예요 · 먼저 내 팀을 골라 주세요</p>

  const elements = boardElements(board)
  const sel = elements.find((e) => e.id === selected)
  const canEdit = (e) => !readOnly && e?.by?.uid === me.uid
  const canMove = (e) => !readOnly && Boolean(e) && (canEdit(e) || isNote(e))
  const meta = { slideId: slide.id, groupPart: session.groupPart || 0, group }
  const fail = (err) => {
    console.error(err)
    setError('저장하지 못했어요. 다시 해 보세요.')
  }
  const put = (e) => putBoardElement(session.id, id, meta, e).catch(fail)
  const patch = (elId, p) => patchBoardElement(session.id, id, elId, p).catch(fail)

  // 화면 좌표 → 무대(1600×900) 좌표. 판 밖이면 null
  const toStage = (clientX, clientY) => {
    const r = boxRef.current?.getBoundingClientRect()
    if (!r || !scale || clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null
    return { x: (clientX - r.left) / scale, y: (clientY - r.top) / scale }
  }

  const add = (el, kind) => {
    const e = { ...el, kind, by: { uid: me.uid, name: me.name }, at: Date.now() }
    put(e)
    setSelected(e.id)
    return e
  }
  // 새 요소는 가운데 근처에 조금씩 비켜서 (모둠원이 동시에 넣어도 겹치지 않게)
  const jittered = (el) => {
    const j = () => Math.round((Math.random() - 0.5) * 240)
    return { ...el, x: el.x + j(), y: el.y + j() }
  }
  const addNoteAt = (bg, at) => {
    const pos = at ? { x: clamp(Math.round(at.x - NOTE.w / 2), 0, STAGE_W - NOTE.w), y: clamp(Math.round(at.y - NOTE.h / 2), 0, STAGE_H - NOTE.h) } : {}
    const base = newElement('text', { id: shortId('b'), ...NOTE, ...pos, style: { ...NOTE_STYLE, fontSize: 40, bg }, content: { text: '' } })
    const e = add(at ? base : jittered(base), 'note')
    setPlaceColor(null)
    startEdit(e)
  }
  const addText = () => add(jittered(newElement('text', { id: shortId('b'), w: 640, h: 120, style: { fontSize: 44, fontWeight: 700, color: '#0f172a', bg: '#ffffff', radius: 12, padding: '12px 20px' }, content: { text: '' } })), 'text')
  const addLink = () => {
    const url = normalizeUrl(linkText)
    if (!url) return setError('링크 주소를 확인해 주세요.')
    setError('')
    setLinkText('')
    add(jittered(newElement('text', { id: shortId('b'), w: 560, h: 130, style: { fontSize: 30, fontWeight: 600, color: '#1d4ed8', bg: '#eff6ff', radius: 16, padding: '16px 20px' }, content: { text: `🔗 ${linkLabel(url)}\n${url}`, url } })), 'link')
  }
  const addPhotos = async (files) => {
    if (!media) return setError('사진은 수업에 참여한 학생 화면에서 넣을 수 있어요.')
    setBusy(true)
    setError('')
    try {
      for (const f of files.slice(0, 4)) {
        const p = await media.upload(f)
        const k = Math.min(1, 560 / p.w, 420 / p.h)
        add(jittered(newElement('image', { id: shortId('b'), w: Math.round(p.w * k), h: Math.round(p.h * k), style: { fit: 'cover', radius: 12, shadow: true }, content: { src: p.src, path: p.path, nw: p.w, nh: p.h } })), 'photo')
      }
    } catch (e) {
      console.error(e)
      setError('사진을 올리지 못했어요.')
    } finally {
      setBusy(false)
    }
  }
  const removeEl = (e) => {
    if (!canEdit(e)) return
    removeBoardElement(session.id, id, e.id).catch(() => {})
    if (e.content?.path) media?.remove({ path: e.content.path })
    if (selected === e.id) setSelected(null)
  }

  // ── 포스트잇 바로 쓰기 ──
  function startEdit(e) {
    if (!canEdit(e) || !isNote(e)) return
    setSelected(e.id)
    setEditing(e.id)
    setNoteText(e.content?.text || '')
  }
  const saveNote = (elId, text) => {
    const e = elements.find((x) => x.id === elId)
    patch(elId, { 'content.text': text, 'style.fontSize': fitNoteFont(text, e?.w || NOTE.w, e?.h || NOTE.h) })
  }
  const typeNote = (text) => {
    setNoteText(text)
    const elId = editing
    clearTimeout(textTimer.current)
    textTimer.current = setTimeout(() => saveNote(elId, text), 800)
  }
  const endEdit = () => {
    clearTimeout(textTimer.current)
    const e = elements.find((x) => x.id === editing)
    setEditing(null)
    if (!e) return
    // 아무것도 안 쓴 새 포스트잇은 떼어 낸다
    if (!noteText.trim()) return removeEl(e)
    if (noteText !== e.content?.text) saveNote(e.id, noteText)
  }

  const toggleLike = (e) => {
    if (!e || e.by?.uid === me.uid || readOnly) return
    patch(e.id, { [`likes.${me.uid}`]: e.likes?.[me.uid] ? null : true })
  }

  // 요소를 눌렀을 때: 붙이기 중이면 그 자리에 붙이고, 같은 포스트잇을 두 번 누르면 바로 쓰기
  const tapElement = (ev, e) => {
    if (placeColor) {
      ev.stopPropagation()
      return addNoteAt(placeColor, toStage(ev.clientX, ev.clientY))
    }
    const now = Date.now()
    const again = lastTap.current.id === e.id && now - lastTap.current.at < 450
    lastTap.current = { id: e.id, at: now }
    if (again || (selected === e.id && editing !== e.id && isNote(e) && canEdit(e) && !e.content?.text)) startEdit(e)
    setSelected(e.id)
  }
  const tapEmpty = (ev) => {
    if (ev.target !== ev.currentTarget) return
    if (placeColor) return addNoteAt(placeColor, toStage(ev.clientX, ev.clientY))
    setSelected(null)
  }

  // 색 칩: 누르면 '붙일 곳 고르기', 끌어서 판에 놓으면 그 자리에 붙이기 (터치·마우스 모두 pointer 이벤트)
  const chipDown = (ev, color) => {
    if (readOnly) return
    ev.preventDefault()
    const start = { x: ev.clientX, y: ev.clientY }
    let dragging = false
    const move = (m) => {
      if (!dragging && Math.hypot(m.clientX - start.x, m.clientY - start.y) > 12) dragging = true
      if (dragging) setGhost({ color, x: m.clientX, y: m.clientY })
    }
    const up = (u) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      setGhost(null)
      if (dragging) {
        const at = toStage(u.clientX, u.clientY)
        if (at) addNoteAt(color, at)
      } else setPlaceColor((c) => (c === color ? null : color))
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const finish = () => {
    const p = live.current
    live.current = {}
    if (!sel || !Object.keys(p).length) return
    // 크기를 바꾼 포스트잇은 글자 크기도 다시 맞춘다
    if (isNote(sel) && p.w) p['style.fontSize'] = fitNoteFont(sel.content?.text, p.w, p.h)
    patch(sel.id, p)
  }

  const contrib = boardContrib(board)
  const tool = 'inline-flex min-h-[48px] items-center gap-1 rounded-xl bg-white px-3 font-medium text-slate-700 ring-1 ring-slate-300 disabled:opacity-40'
  const editingEl = elements.find((e) => e.id === editing)
  return (
    <div className="space-y-3 rounded-2xl bg-violet-50 p-3 ring-2 ring-violet-300">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-lg bg-violet-600 px-3 py-1 font-bold text-white">👥 {groupLabel(group) || '전체'} 팀 보드</span>
        <span className="text-sm text-violet-900">포스트잇은 누구나 옮길 수 있고, 고치기·지우기는 붙인 사람만 해요</span>
        <div className="flex-1" />
        <label className="flex min-h-[44px] items-center gap-1 text-sm text-violet-900">
          <input type="checkbox" className="h-5 w-5" checked={showNames} onChange={(e) => setShowNames(e.target.checked)} />
          이름표
        </label>
      </div>

      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-violet-900">포스트잇</span>
          {NOTE_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={`${tool} touch-none px-2 ${placeColor === c ? '!ring-4 !ring-violet-500' : ''}`}
              onPointerDown={(ev) => chipDown(ev, c)}
              aria-label="포스트잇 붙이기"
              title="눌러서 붙일 곳 고르기 · 끌어서 놓기"
            >
              <span className="h-8 w-8 rounded-md shadow ring-1 ring-black/10" style={{ background: c }} />
            </button>
          ))}
          <span className="mx-1 h-8 w-px bg-violet-200" />
          <button type="button" className={tool} onClick={addText}>
            🅣 글 상자
          </button>
          <button type="button" className={tool} disabled={busy} onClick={() => fileRef.current.click()}>
            📷 {busy ? '올리는 중…' : '사진'}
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
              if (files.length) addPhotos(files)
            }}
          />
          <input className="min-h-[48px] min-w-[180px] flex-1 rounded-xl border border-slate-300 bg-white px-3" placeholder="🔗 링크 붙여넣기 (유튜브·드라이브…)" value={linkText} onChange={(e) => setLinkText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addLink()} />
          <button type="button" className={tool} disabled={!linkText.trim()} onClick={addLink}>
            붙이기
          </button>
        </div>
      )}
      {placeColor && (
        <div className="flex items-center gap-2 rounded-xl bg-violet-600 px-3 py-2 text-white">
          <span className="h-6 w-6 rounded ring-1 ring-white/60" style={{ background: placeColor }} />
          <span className="flex-1 font-semibold">포스트잇을 붙일 곳을 슬라이드에서 눌러 주세요</span>
          <button type="button" className="min-h-[44px] rounded-lg px-3 hover:bg-white/10" onClick={() => setPlaceColor(null)}>
            그만
          </button>
        </div>
      )}

      <div
        ref={boxRef}
        className={`relative w-full overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200 ${placeColor ? 'cursor-crosshair ring-4 ring-violet-400' : ''}`}
        style={{ aspectRatio: '16 / 9' }}
        onPointerDown={tapEmpty}
      >
        <div className="absolute left-0 top-0 origin-top-left" style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale || 0.0001})` }}>
          <SlideCanvas slide={{ ...slide, groupBoard: false }} ctx={{ viewer: 'student', index: { versionsOf: () => [] } }} />
          <div className="absolute inset-0" onPointerDown={tapEmpty}>
            {elements.map((e) => {
              const likes = likeCount(e)
              const note = isNote(e)
              const isEditing = editing === e.id
              return (
                <div
                  key={e.id}
                  data-board-id={e.id}
                  className={`absolute ${canMove(e) && !isEditing ? 'cursor-move' : ''} ${selected === e.id && !canMove(e) ? 'outline outline-4 outline-violet-400' : ''}`}
                  style={{ left: e.x, top: e.y, width: e.w, height: e.h, transform: e.rot ? `rotate(${e.rot}deg)` : undefined }}
                  onPointerDown={(ev) => tapElement(ev, e)}
                  onDoubleClick={() => startEdit(e)}
                >
                  {isEditing ? (
                    <textarea
                      autoFocus
                      className="h-full w-full resize-none outline-none ring-4 ring-violet-500"
                      style={{
                        fontSize: fitNoteFont(noteText, e.w, e.h),
                        fontWeight: e.style?.fontWeight || 500,
                        color: e.style?.color || '#1e293b',
                        background: e.style?.bg,
                        borderRadius: e.style?.radius || 10,
                        padding: e.style?.padding || '20px 24px',
                        lineHeight: e.style?.lineHeight || 1.35,
                        boxShadow: '0 8px 18px rgba(15, 23, 42, 0.18)',
                      }}
                      placeholder="여기에 써요"
                      value={noteText}
                      onChange={(ev) => typeNote(ev.target.value)}
                      onBlur={endEdit}
                      onPointerDown={(ev) => ev.stopPropagation()}
                    />
                  ) : (
                    <div className="pointer-events-none h-full w-full">
                      <ElementView element={e} slide={slide} ctx={{ viewer: 'student' }} />
                    </div>
                  )}
                  {showNames && (
                    <span className={`pointer-events-none absolute -top-9 left-0 whitespace-nowrap rounded-full px-3 py-0.5 text-xl font-semibold ${e.by?.uid === me.uid ? 'bg-violet-600 text-white' : 'bg-slate-800/80 text-white'}`}>
                      {e.by?.name || '?'}
                    </span>
                  )}
                  {note && !isEditing && (likes > 0 || (e.by?.uid !== me.uid && !readOnly)) && (
                    <button
                      type="button"
                      className={`absolute -bottom-5 -right-3 flex h-14 min-w-[88px] items-center justify-center gap-1 rounded-full px-3 text-2xl font-bold shadow-md ring-2 ${e.likes?.[me.uid] ? 'bg-violet-600 text-white ring-violet-700' : 'bg-white text-slate-700 ring-slate-200'}`}
                      onPointerDown={(ev) => {
                        ev.stopPropagation()
                        toggleLike(e)
                      }}
                      title={e.by?.uid === me.uid ? '받은 공감' : '공감하기'}
                    >
                      👍{likes > 0 && <span>{likes}</span>}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
          {canMove(sel) && !editing && !placeColor && (
            <Moveable
              key={sel.id}
              target={boxRef.current?.querySelector(`[data-board-id="${sel.id}"]`)}
              zoom={1 / (scale || 1)}
              origin={false}
              draggable
              resizable={canEdit(sel)}
              keepRatio={sel.type === 'image'}
              // 고른 요소는 Moveable이 누르기를 받으므로, 두 번 누르기(고쳐 쓰기)도 여기서
              onClick={({ isDouble }) => isDouble && startEdit(sel)}
              onDrag={({ target, left, top }) => {
                const x = clamp(Math.round(left), -sel.w / 2, STAGE_W - sel.w / 2)
                const y = clamp(Math.round(top), 0, STAGE_H - 40)
                target.style.left = `${x}px`
                target.style.top = `${y}px`
                live.current = { ...live.current, x, y }
              }}
              onDragEnd={finish}
              onResize={({ target, width, height, drag }) => {
                target.style.width = `${width}px`
                target.style.height = `${height}px`
                target.style.left = `${drag.left}px`
                target.style.top = `${drag.top}px`
                live.current = { w: Math.round(width), h: Math.round(height), x: Math.round(drag.left), y: Math.round(drag.top) }
              }}
              onResizeEnd={finish}
            />
          )}
        </div>
        {ghost && <div className="pointer-events-none fixed z-50 h-20 w-24 -translate-x-1/2 -translate-y-1/2 rounded-md opacity-80 shadow-xl" style={{ left: ghost.x, top: ghost.y, background: ghost.color }} />}
      </div>

      {sel && !editingEl && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 ring-1 ring-slate-200">
          {canEdit(sel) ? (
            <>
              {isNote(sel) ? (
                <Button variant="soft" onClick={() => startEdit(sel)}>
                  ✏️ 고쳐 쓰기
                </Button>
              ) : (
                sel.type === 'text' &&
                sel.kind !== 'link' && (
                  <textarea
                    key={sel.id}
                    autoFocus={!sel.content.text}
                    className="min-h-[72px] min-w-0 flex-1 rounded-xl border border-slate-300 p-3 text-base"
                    placeholder="여기에 쓰면 슬라이드에 바로 나와요"
                    defaultValue={sel.content.text}
                    onBlur={(ev) => ev.target.value !== sel.content.text && patch(sel.id, { 'content.text': ev.target.value })}
                  />
                )
              )}
              {isNote(sel) && likeCount(sel) > 0 && <span className="text-sm text-slate-600">👍 공감 {likeCount(sel)}</span>}
              <div className="flex-1" />
              <Button variant="outline" onClick={() => removeEl(sel)}>
                🗑 지우기
              </Button>
            </>
          ) : (
            <>
              <p className="flex-1 text-sm text-slate-600">
                👤 {sel.by?.name}이(가) 넣었어요 · {isNote(sel) ? '옮길 수 있고, 고치기는 붙인 사람만 해요' : '넣은 사람만 옮기고 고칠 수 있어요'}
              </p>
              {isNote(sel) && !readOnly && (
                <Button variant={sel.likes?.[me.uid] ? 'primary' : 'soft'} onClick={() => toggleLike(sel)}>
                  👍 공감 {likeCount(sel) || ''}
                </Button>
              )}
            </>
          )}
          <Button variant="ghost" onClick={() => setSelected(null)}>
            닫기
          </Button>
        </div>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="text-sm text-violet-900">
        <span className="font-semibold">누가 무엇을 · </span>
        {contrib.length ? contrib.map((c) => `${c.name} (${describeContrib(c)})`).join(' · ') : '아직 아무도 넣지 않았어요'}
      </div>
    </div>
  )
}
