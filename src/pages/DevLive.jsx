// 개발용: 멘티미터·카훗 결과 화면을 가짜 응답으로 확인 (npm run dev의 /dev/live)
import { useState } from 'react'
import { buildIndex } from '../lessons/lessonIndex.js'
import { LAYOUTS } from '../lessons/layouts.js'
import { newActivity } from '../lessons/activityCatalog.js'
import SlideCanvas from '../components/canvas/SlideCanvas.jsx'
import { ScaledStage } from '../components/slides/Stage.jsx'

const NAMES = ['김가온', '이누리', '박솔내', '최가람', '정푸른', '한빛', '오세나', '윤다온', '서하람', '임도윤', '강시우', '조하은']
const WORDS = ['황사', '마스크', '미세먼지', '공기청정기', '황사', '건강', '마스크', '황사', '환기', '중국', '자동차', '마스크', '나무']

export default function DevLive() {
  const [type, setType] = useState('quiz')
  const [phase, setPhase] = useState('question')
  const slide = (type === 'quiz' ? LAYOUTS.find((l) => l.id === 'quiz') : LAYOUTS.find((l) => l.id === 'poll')).make()
  slide.activity = newActivity(type, slide.id)
  const a = slide.activity
  const now = Date.now()
  const members = NAMES.map((name, i) => ({ uid: `u${i}`, name, group: (i % 4) + 1 }))
  const responses = {}
  members.forEach((m, i) => {
    const v =
      type === 'quiz' ? { choice: a.options[i % 3].id, at: now - 15000 + i * 900 }
      : type === 'poll' ? { selected: [a.options[i % 3 === 0 ? 0 : i % 2].id] }
      : type === 'wordcloud' ? { words: [WORDS[i], WORDS[(i + 3) % WORDS.length]] }
      : type === 'board' ? { text: ['등교할 때 현관에서 먼지를 털면 좋겠어요', '공기청정기를 교실마다!', '체육은 실내에서', '미세먼지 알림 앱을 만들자'][i % 4] }
      : { value: (i % 5) + 1 }
    responses[m.uid] = { answers: { [a.id]: v } }
  })
  const session = { code: 'DEMO1', groupCount: 4, quiz: type === 'quiz' && phase !== 'ready' ? { activityId: a.id, phase } : null, quizRuns: type === 'quiz' && phase !== 'ready' ? { [a.id]: { startedAt: now - 16000 } } : {} }
  const index = buildIndex({ slides: [slide] })
  return (
    <div className="min-h-screen bg-black">
      <div className="flex gap-2 bg-slate-900 p-2 text-sm text-white">
        {['quiz', 'poll', 'wordcloud', 'board', 'scale'].map((t) => (
          <button key={t} className={`rounded px-3 py-1 ${type === t ? 'bg-white text-black' : 'bg-white/10'}`} onClick={() => setType(t)}>
            {t}
          </button>
        ))}
        {type === 'quiz' &&
          ['ready', 'question', 'reveal', 'leaderboard'].map((p) => (
            <button key={p} className={`rounded px-3 py-1 ${phase === p ? 'bg-violet-300 text-black' : 'bg-white/10'}`} onClick={() => setPhase(p)}>
              {p}
            </button>
          ))}
      </div>
      <ScaledStage className="h-[calc(100vh-40px)] w-full">
        <SlideCanvas slide={slide} ctx={{ session, members, responses, index, slideIndex: 0, total: 1, viewer: 'stage' }} />
      </ScaledStage>
    </div>
  )
}
