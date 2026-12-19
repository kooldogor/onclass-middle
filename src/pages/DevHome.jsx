// 개발용: 로그인 없이 교사 홈 대시보드 확인 (npm run dev의 /dev/home, ?empty=1이면 빈 상태). 저장하지 않는다
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import TeacherShell from '../components/teacher/TeacherShell.jsx'
import { TeacherHomeView } from './teacher/Home.jsx'
import { DEFAULT_LESSON_ID } from '../lessons/builtin/index.js'

const day = (n) => ({ seconds: Date.now() / 1000 - n * 86400 })
const CLASSES = [
  { id: 'c1', label: '메타데이터론 01분반' },
  { id: 'c2', label: '시맨틱웹 개론 01분반' },
  { id: 'c3', label: '온톨로지 설계 02분반' },
]
const SESSIONS = [
  { id: 's1', classId: 'c1', classLabel: '메타데이터론 01분반', lessonId: DEFAULT_LESSON_ID, lessonTitle: '메타데이터와 시맨틱 웹 개론', code: 'K7QXP', groupCount: 6, currentSlide: 3, active: true, createdAt: day(0) },
  { id: 's2', classId: 'c2', classLabel: '시맨틱웹 개론 01분반', lessonId: DEFAULT_LESSON_ID, lessonTitle: 'RDF 트리플과 링크드 데이터', code: 'MZ4TA', groupCount: 6, currentSlide: 5, active: true, createdAt: day(1) },
  { id: 's3', classId: 'c3', classLabel: '온톨로지 설계 02분반', lessonId: 'L1', lessonTitle: 'OWL 클래스와 속성 모델링', code: 'HB82N', groupCount: 5, currentSlide: 2, active: false, createdAt: day(3) },
  ...Array.from({ length: 8 }, (_, i) => ({ id: `old${i}`, classId: CLASSES[i % 3].id, classLabel: CLASSES[i % 3].label, lessonId: 'L1', lessonTitle: 'OWL 클래스와 속성 모델링', code: `OLD${i}A`, groupCount: 6, active: false, createdAt: day(8 + i * 3) })),
]
const LESSONS = [
  { id: 'L1', title: 'OWL 클래스와 속성 모델링', slideOrder: ['a', 'b', 'c', 'd', 'e', 'f'], updatedAt: day(2), slides: [] },
  { id: 'L2', title: 'Dublin Core와 Schema.org 비교', slideOrder: ['a', 'b', 'c'], updatedAt: day(6), slides: [] },
]

export default function DevHome() {
  const [params] = useSearchParams()
  const empty = params.has('empty')
  const [sessions, setSessions] = useState(empty ? [] : SESSIONS)
  return (
    <TeacherShell>
      <TeacherHomeView
        user={{ displayName: '김교수', email: 'professor@g.skku.edu' }}
        sessions={sessions}
        classes={empty ? [] : CLASSES}
        lessons={empty ? [] : LESSONS}
        onCreate={async (f) => console.log('[DevHome] 수업 열기', { ...f, lessonIndex: undefined })}
        onToggleActive={(s) => setSessions((list) => list.map((x) => (x.id === s.id ? { ...x, active: !x.active } : x)))}
      />
    </TeacherShell>
  )
}
