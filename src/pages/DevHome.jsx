// 개발용: 로그인 없이 교사 홈 대시보드 확인 (npm run dev의 /dev/home, ?empty=1이면 빈 상태). 저장하지 않는다
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import TeacherShell from '../components/teacher/TeacherShell.jsx'
import { TeacherHomeView } from './teacher/Home.jsx'
import { DEFAULT_LESSON_ID } from '../lessons/builtin/index.js'

const day = (n) => ({ seconds: Date.now() / 1000 - n * 86400 })
const CLASSES = [
  { id: 'c1', label: '2학년 1반 (과학)' },
  { id: 'c2', label: '2학년 2반 (과학)' },
  { id: 'c3', label: '2학년 3반 (융합)' },
]
const SESSIONS = [
  { id: 's1', classId: 'c1', classLabel: '2학년 1반 (과학)', lessonId: DEFAULT_LESSON_ID, lessonTitle: '기후 변화와 탄소 발자국 줄이기', code: 'MID01', groupCount: 6, currentSlide: 3, active: true, createdAt: day(0) },
  { id: 's2', classId: 'c2', classLabel: '2학년 2반 (과학)', lessonId: DEFAULT_LESSON_ID, lessonTitle: '에너지 절약과 우리 반 약속', code: 'SCI22', groupCount: 6, currentSlide: 5, active: true, createdAt: day(1) },
  { id: 's3', classId: 'c3', classLabel: '2학년 3반 (융합)', lessonId: 'L1', lessonTitle: '재생 에너지와 지속가능한 학교', code: 'ENV23', groupCount: 5, currentSlide: 2, active: false, createdAt: day(3) },
  ...Array.from({ length: 8 }, (_, i) => ({ id: `old${i}`, classId: CLASSES[i % 3].id, classLabel: CLASSES[i % 3].label, lessonId: 'L1', lessonTitle: '재생 에너지와 지속가능한 학교', code: `OLD${i}A`, groupCount: 6, active: false, createdAt: day(8 + i * 3) })),
]
const LESSONS = [
  { id: 'L1', title: '기후 변화와 탄소 발자국 줄이기', slideOrder: ['a', 'b', 'c', 'd', 'e', 'f'], updatedAt: day(2), slides: [] },
  { id: 'L2', title: '재생 에너지와 지속가능한 학교', slideOrder: ['a', 'b', 'c'], updatedAt: day(6), slides: [] },
]

export default function DevHome() {
  const [params] = useSearchParams()
  const empty = params.has('empty')
  const [sessions, setSessions] = useState(empty ? [] : SESSIONS)
  return (
    <TeacherShell>
      <TeacherHomeView
        user={{ displayName: '김선생', email: 'teacher@school.go.kr' }}
        sessions={sessions}
        classes={empty ? [] : CLASSES}
        lessons={empty ? [] : LESSONS}
        onCreate={async (f) => console.log('[DevHome] 수업 열기', { ...f, lessonIndex: undefined })}
        onToggleActive={(s) => setSessions((list) => list.map((x) => (x.id === s.id ? { ...x, active: !x.active } : x)))}
      />
    </TeacherShell>
  )
}
