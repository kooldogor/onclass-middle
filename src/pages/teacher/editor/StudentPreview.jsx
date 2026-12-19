import { useState } from 'react'
import TabletView, { DeviceButtons } from '../../../components/slides/TabletView.jsx'

// 편집 중인 슬라이드가 학생 태블릿에서 어떻게 보이는지 (고치는 대로 바로 바뀜, 눌러 볼 수 있음, 저장 안 함)
export default function StudentPreview({ slide, lessonIndex, slideIndex, onClose }) {
  const [device, setDevice] = useState('landscape')
  const [big, setBig] = useState(false) // 화면 가운데에 크게 (같은 상태 그대로)
  const [answers, setAnswers] = useState({})

  return (
    <>
    {big && <div className="fixed inset-0 z-40 bg-black/40" onClick={() => setBig(false)} />}
    <div className={big ? 'fixed inset-y-6 left-1/2 z-50 flex w-[min(1100px,92vw)] -translate-x-1/2 flex-col overflow-hidden rounded-2xl bg-slate-100 shadow-2xl' : 'flex h-full min-h-0 flex-col bg-slate-100'}>
      <div className="flex items-center gap-1 border-b border-slate-200 bg-white px-3 py-2">
        <div className="flex-1 text-sm font-bold text-slate-800">📱 학생 태블릿 화면</div>
        <DeviceButtons device={device} setDevice={setDevice} onReset={() => setAnswers({})} />
        <button className={`h-8 rounded-md px-2 text-xs ${big ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-100'}`} title="화면 가운데에 크게 보기" onClick={() => setBig((v) => !v)}>
          {big ? '↙ 작게' : '⤢ 크게'}
        </button>
        <button className="h-8 w-8 rounded-md text-slate-500 hover:bg-slate-100" onClick={big ? () => setBig(false) : onClose} aria-label="닫기">
          ✕
        </button>
      </div>
      <p className="px-3 pt-2 text-xs text-slate-500">고치는 대로 바로 바뀌어요. 직접 눌러 보고 입력해 볼 수 있어요 (저장 안 됨).</p>
      <TabletView slide={slide} lessonIndex={lessonIndex} slideIndex={slideIndex} device={device} answers={answers} setAnswers={setAnswers} />
    </div>
    </>
  )
}
