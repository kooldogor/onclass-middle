// 개발용: 발표자 화면의 '학생 활동' 미리보기와 전체 집계를 가짜 응답으로 확인 (npm run dev의 /dev/activity)
import { useState } from 'react'
import { SEMANTIC_WEB_LESSON } from '../lessons/builtin/semanticWeb.js'
import { ActivityPreview, ActivityTally } from '../components/tasks/ActivityPreview.jsx'
import { PanelRow, VSplit, usePanelLayout } from '../components/common/Panels.jsx'

const DEFAULTS = { order: ['stage', 'activity', 'responses'], widths: { stage: 1.2, activity: 0.9, responses: 1 }, collapsed: {}, stageSplit: 0.62 }
const ACTIVITIES = SEMANTIC_WEB_LESSON.slides.map((s) => s.activity).filter(Boolean)

function fake(act, i) {
  if (act.type === 'quiz') return { choice: act.options[i % act.options.length].id }
  if (act.type === 'decision') return { choice: act.options[i % act.options.length].id }
  if (act.type === 'wordcloud') return { words: ['RDF', '온톨로지', 'JSON-LD', 'Dublin Core'].slice(0, (i % 3) + 1) }
  return null
}

export default function DevActivity() {
  const [id, setId] = useState(ACTIVITIES[0].id)
  const [layout, setLayout, reset] = usePanelLayout('dev:panels', DEFAULTS)
  const activity = ACTIVITIES.find((a) => a.id === id) || ACTIVITIES[0]
  const values = Array.from({ length: 12 }, (_, i) => fake(activity, i))
  return (
    <div className="min-h-screen bg-slate-100 p-3">
      <div className="mb-3 flex gap-2">
        {ACTIVITIES.map((x) => (
          <button key={x.id} className={`rounded px-3 py-1 text-sm ${x.id === id ? 'bg-brand text-white' : 'bg-white'}`} onClick={() => setId(x.id)}>
            {x.id}
          </button>
        ))}
      </div>
      <div className="flex h-[calc(100vh-60px)] flex-col">
        <button className="mb-2 self-start text-sm underline" onClick={reset}>
          배치 초기화
        </button>
        <PanelRow
          className="flex-1"
          layout={layout}
          setLayout={setLayout}
          panels={{
            stage: {
              title: '🖥️ 슬라이드 · 노트',
              body: (
                <VSplit
                  split={layout.stageSplit}
                  onChange={(v) => setLayout((l) => ({ ...l, stageSplit: v }))}
                  top={<div className="m-2 h-[calc(100%-16px)] rounded-xl bg-brand-dark" />}
                  bottom={<div className="m-2 flex-1 rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200">발표자 노트</div>}
                />
              ),
            },
            activity: {
              title: '🎓 학생 화면의 활동',
              body: (
                <div className="min-h-0 flex-1 overflow-auto p-4">
                  <ActivityPreview activity={activity} />
                </div>
              ),
            },
            responses: {
              title: '👥 참여 학생',
              body: <ActivityTally task={activity} values={values} />,
            },
          }}
        />
      </div>
    </div>
  )
}
