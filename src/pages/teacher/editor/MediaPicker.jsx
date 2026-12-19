import { useEffect, useRef, useState } from 'react'
import { listMyImages } from '../../../services/storage.js'
import { Button, Segmented } from '../../../components/common/ui.jsx'

const EMOJI = {
  수업: ['📚', '✏️', '📝', '📌', '📎', '🔍', '💡', '🎯', '✅', '❌', '❓', '❗', '⭐', '🏆', '🎉', '👏', '👍', '🙋', '👥', '🗣️', '⏰', '📅', '🔔', '🧭'],
  과학: ['🔬', '🧪', '⚗️', '🧬', '🦠', '🧫', '🌡️', '⚡', '🔋', '🧲', '🔭', '🛰️', '🌍', '🌏', '☀️', '🌙', '🌧️', '🌪️', '🌈', '🌱', '🌳', '🔥', '💧', '❄️'],
  데이터: ['📊', '📈', '📉', '🗂️', '🧮', '💻', '📱', '🖥️', '📡', '🤖', '🧠', '🔐', '☁️', '🗺️', '🏙️', '🏫', '🚗', '🏭', '😷', '🫁', '🩺', '💊', '🍦', '🏃'],
  감정: ['😀', '😊', '🤔', '😮', '😢', '😡', '🤩', '😎', '🥳', '😴', '🙌', '💪', '❤️', '💬', '💭', '👀', '🐣', '🐱', '🐶', '🦊', '🐼', '🦄', '🌟', '✨'],
}

const SHAPES = [
  { shape: 'rect', label: '사각형', icon: '▭', w: 400, h: 240 },
  { shape: 'ellipse', label: '원', icon: '◯', w: 300, h: 300 },
  { shape: 'triangle', label: '삼각형', icon: '△', w: 300, h: 260 },
  { shape: 'diamond', label: '마름모', icon: '◇', w: 300, h: 300 },
  { shape: 'star', label: '별', icon: '☆', w: 300, h: 300 },
  { shape: 'bubble', label: '말풍선', icon: '💬', w: 480, h: 280 },
  { shape: 'arrow', label: '화살표', icon: '➜', w: 400, h: 20 },
  { shape: 'line', label: '선', icon: '—', w: 400, h: 10 },
]

// 그림·이모지·도형 넣기 창
export default function MediaPicker({ uid, onClose, onUpload, onImage, onEmoji, onShape }) {
  const [tab, setTab] = useState('image')
  const [images, setImages] = useState(null)
  const [cat, setCat] = useState('수업')
  const fileRef = useRef(null)
  useEffect(() => {
    if (uid) listMyImages(uid).then(setImages).catch(() => setImages([]))
    else setImages([])
  }, [uid])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="flex max-h-[80vh] w-[720px] flex-col rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center gap-3">
          <Segmented
            className="flex-1"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'image', label: '🖼️ 그림' },
              { value: 'emoji', label: '😀 이모지' },
              { value: 'shape', label: '◆ 도형' },
            ]}
          />
          <button className="h-10 w-10 rounded-lg hover:bg-slate-100" onClick={onClose}>
            ✕
          </button>
        </div>

        {tab === 'image' && (
          <div className="min-h-0 flex-1 overflow-auto">
            <button className="mb-3 flex min-h-[90px] w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-slate-600 hover:border-brand hover:bg-brand-soft/40" onClick={() => fileRef.current.click()}>
              <span className="text-2xl">⬆</span>
              <span className="font-medium">컴퓨터에서 그림 올리기</span>
              <span className="text-xs text-slate-500">캔버스에 파일을 끌어 놓거나 Ctrl+V로 붙여넣어도 돼요</span>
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
                if (files.length) {
                  onUpload(files)
                  onClose()
                }
              }}
            />
            <div className="mb-2 text-sm font-semibold text-slate-600">내가 올린 그림 (누르면 넣기)</div>
            {images === null ? (
              <p className="text-sm text-slate-500">불러오는 중…</p>
            ) : images.length === 0 ? (
              <p className="text-sm text-slate-500">아직 올린 그림이 없어요.</p>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {images.map((img) => (
                  <button key={img.id} className="aspect-square overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200 hover:ring-2 hover:ring-brand" onClick={() => { onImage(img); onClose() }}>
                    <img src={img.src} alt={img.name} className="h-full w-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'emoji' && (
          <div className="min-h-0 flex-1 overflow-auto">
            <div className="mb-2 flex gap-1">
              {Object.keys(EMOJI).map((c) => (
                <button key={c} className={`rounded-full px-3 py-1 text-sm ${cat === c ? 'bg-brand text-white' : 'bg-slate-100'}`} onClick={() => setCat(c)}>
                  {c}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-8 gap-1">
              {EMOJI[cat].map((e) => (
                <button key={e} className="aspect-square rounded-lg text-4xl hover:bg-slate-100" onClick={() => { onEmoji(e); onClose() }}>
                  {e}
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'shape' && (
          <div className="grid grid-cols-4 gap-2">
            {SHAPES.map((s) => (
              <button key={s.shape} className="flex aspect-square flex-col items-center justify-center rounded-xl bg-slate-50 hover:bg-brand-soft" onClick={() => { onShape(s); onClose() }}>
                <span className="text-4xl">{s.icon}</span>
                <span className="mt-1 text-sm text-slate-600">{s.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// 그림 자르기 창 — 보이게 할 부분을 사각형으로 고른다
export function CropModal({ element, onApply, onClose }) {
  const imgRef = useRef(null)
  const [size, setSize] = useState(null) // 화면에 보이는 그림 크기
  const [rect, setRect] = useState(null)

  const natural = () => ({ nw: imgRef.current?.naturalWidth, nh: imgRef.current?.naturalHeight })
  const onLoad = () => {
    const img = imgRef.current
    const max = { w: 640, h: 420 }
    const k = Math.min(max.w / img.naturalWidth, max.h / img.naturalHeight)
    const w = Math.round(img.naturalWidth * k)
    const h = Math.round(img.naturalHeight * k)
    setSize({ w, h })
    const c = element.content.crop || { x: 0, y: 0, w: 1, h: 1 }
    setRect({ x: c.x * w, y: c.y * h, w: c.w * w, h: c.h * h })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 font-bold">✂️ 그림 자르기 — 보일 부분을 고르세요</div>
        <div className="relative select-none bg-slate-900" style={size ? { width: size.w, height: size.h } : { width: 640, height: 420 }}>
          <img ref={imgRef} src={element.content.src} alt="" onLoad={onLoad} draggable={false} className="absolute inset-0 h-full w-full opacity-40" />
          {rect && size && (
            <>
              <div className="absolute overflow-hidden" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}>
                <img src={element.content.src} alt="" draggable={false} className="absolute max-w-none" style={{ width: size.w, height: size.h, left: -rect.x, top: -rect.y }} />
              </div>
              <CropBox rect={rect} setRect={setRect} bounds={size} />
            </>
          )}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onApply(null, natural())}>
            자르기 없애기
          </Button>
          <Button variant="outline" onClick={onClose}>
            취소
          </Button>
          <Button disabled={!rect} onClick={() => onApply({ x: rect.x / size.w, y: rect.y / size.h, w: rect.w / size.w, h: rect.h / size.h }, natural())}>
            적용
          </Button>
        </div>
      </div>
    </div>
  )
}

// 자르기 사각형: 가운데를 끌면 이동, 네 모서리를 끌면 크기 조절 (그림 밖으로 못 나감)
function CropBox({ rect, setRect, bounds }) {
  const start = (mode) => (ev) => {
    ev.preventDefault()
    ev.stopPropagation()
    const sx = ev.clientX
    const sy = ev.clientY
    const r0 = rect
    const MIN = 20
    const move = (e) => {
      const dx = e.clientX - sx
      const dy = e.clientY - sy
      let { x, y, w, h } = r0
      if (mode === 'move') {
        x = Math.min(Math.max(0, r0.x + dx), bounds.w - w)
        y = Math.min(Math.max(0, r0.y + dy), bounds.h - h)
      } else {
        if (mode.includes('l')) {
          x = Math.min(Math.max(0, r0.x + dx), r0.x + r0.w - MIN)
          w = r0.x + r0.w - x
        }
        if (mode.includes('r')) w = Math.min(Math.max(MIN, r0.w + dx), bounds.w - r0.x)
        if (mode.includes('t')) {
          y = Math.min(Math.max(0, r0.y + dy), r0.y + r0.h - MIN)
          h = r0.y + r0.h - y
        }
        if (mode.includes('b')) h = Math.min(Math.max(MIN, r0.h + dy), bounds.h - r0.y)
      }
      setRect({ x, y, w, h })
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const handle = (mode, style) => (
    <div onPointerDown={start(mode)} className="absolute h-4 w-4 rounded-full border-2 border-white bg-cyan-500" style={{ ...style, cursor: `${mode === 'tl' || mode === 'br' ? 'nwse' : 'nesw'}-resize` }} />
  )
  return (
    <div className="absolute cursor-move border-2 border-white" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }} onPointerDown={start('move')}>
      {handle('tl', { left: -8, top: -8 })}
      {handle('tr', { right: -8, top: -8 })}
      {handle('bl', { left: -8, bottom: -8 })}
      {handle('br', { right: -8, bottom: -8 })}
    </div>
  )
}
