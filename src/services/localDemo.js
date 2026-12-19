// 로컬/미리보기 모드용 데모 계정 및 기본 데이터 관리
// 추후 새 Firebase 프로젝트가 연결되면 실제 Auth/Firestore로 전환된다.

export const LOCAL_USER_KEY = 'onclass_middle_local_user'
export const LOCAL_DEMO_CODE = 'MID01'
export const LOCAL_DEMO_SESSION_ID = 'demo-mid01'

export function getLocalUser() {
  try {
    const raw = localStorage.getItem(LOCAL_USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function setLocalUser(user) {
  try {
    if (!user) localStorage.removeItem(LOCAL_USER_KEY)
    else localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(user))
  } catch {
    // 저장 공간 제한 시 무시
  }
}

export function isLocalUser(user) {
  return Boolean(user && user.isLocal)
}

export function makeLocalTeacher(name = '김선생') {
  return {
    uid: 'local-teacher',
    email: 'teacher@middle.local',
    displayName: name.trim() || '김선생',
    role: 'teacher',
    isLocal: true,
    emailVerified: true,
  }
}

export function makeLocalStudent({ studentNo, name, group = 0, code = LOCAL_DEMO_CODE }) {
  const no = String(studentNo || '').trim() || '20301'
  const nm = String(name || '').trim() || '홍길동'
  return {
    uid: `local-student-${no}`,
    email: `${no}@student.local`,
    displayName: nm,
    studentNo: no,
    group: Number(group) || 0,
    joinCode: String(code || '').toUpperCase() || LOCAL_DEMO_CODE,
    role: 'student',
    isLocal: true,
    emailVerified: true,
  }
}

export const DEMO_CLASSES = [
  { id: 'demo-c-2-1', label: '2학년 1반 (과학)', grade: 2, classNum: 1, subject: '과학', year: 2026 },
  { id: 'demo-c-2-2', label: '2학년 2반 (과학)', grade: 2, classNum: 2, subject: '과학', year: 2026 },
  { id: 'demo-c-2-3', label: '2학년 3반 (융합)', grade: 2, classNum: 3, subject: '과학 · 사회 융합', year: 2026 },
]

export const DEMO_STUDENTS = [
  { uid: 'local-student-20301', studentNo: '20301', name: '김민서', group: 1 },
  { uid: 'local-student-20302', studentNo: '20302', name: '박도윤', group: 1 },
  { uid: 'local-student-20303', studentNo: '20303', name: '이서연', group: 2 },
  { uid: 'local-student-20304', studentNo: '20304', name: '정지후', group: 2 },
  { uid: 'local-student-20305', studentNo: '20305', name: '최하은', group: 3 },
  { uid: 'local-student-20306', studentNo: '20306', name: '조우진', group: 3 },
]

export function makeDemoSessions(defaultLessonId, defaultLessonTitle) {
  const now = new Date()
  const day = (offset) => ({ seconds: Math.floor((now.getTime() - offset * 86400000) / 1000) })
  return [
    {
      id: LOCAL_DEMO_SESSION_ID,
      classId: 'demo-c-2-3',
      classLabel: '2학년 3반 (융합)',
      lessonId: defaultLessonId,
      lessonTitle: defaultLessonTitle,
      code: LOCAL_DEMO_CODE,
      groupCount: 6,
      currentSlide: 0,
      active: true,
      browse: true,
      createdAt: day(0),
      isLocalDemo: true,
    },
    {
      id: 'demo-mid02',
      classId: 'demo-c-2-1',
      classLabel: '2학년 1반 (과학)',
      lessonId: defaultLessonId,
      lessonTitle: defaultLessonTitle,
      code: 'SCI21',
      groupCount: 5,
      currentSlide: 4,
      active: false,
      browse: false,
      createdAt: day(3),
      isLocalDemo: true,
    },
  ]
}
