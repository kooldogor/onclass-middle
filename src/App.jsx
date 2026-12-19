import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './hooks/useAuth.jsx'
import { Spinner } from './components/common/ui.jsx'
import Login from './pages/Login.jsx'
import TeacherRequest from './pages/TeacherRequest.jsx'
import Join from './pages/student/Join.jsx'
import Lesson from './pages/student/Lesson.jsx'
const DemoLesson = lazy(() => import('./pages/student/DemoLesson.jsx'))
const StudentAssignments = lazy(() => import('./pages/student/Assignments.jsx'))
const TeacherHome = lazy(() => import('./pages/teacher/Home.jsx'))
const TeacherAssignments = lazy(() => import('./pages/teacher/Assignments.jsx'))
const StudentRecords = lazy(() => import('./pages/teacher/StudentRecords.jsx'))
const Smartboard = lazy(() => import('./pages/teacher/Smartboard.jsx'))
const Presenter = lazy(() => import('./pages/teacher/Presenter.jsx'))
const Screen = lazy(() => import('./pages/teacher/Screen.jsx'))
const Board = lazy(() => import('./pages/teacher/Board.jsx'))
const Pen = lazy(() => import('./pages/teacher/Pen.jsx'))
const AdminHome = lazy(() => import('./pages/admin/AdminHome.jsx'))
const Library = lazy(() => import('./pages/teacher/Library.jsx'))
const Records = lazy(() => import('./pages/teacher/Records.jsx'))
const Editor = lazy(() => import('./pages/teacher/editor/Editor.jsx'))
import Preview from './pages/Preview.jsx'
const DevLive = lazy(() => import('./pages/DevLive.jsx'))
const DevActivity = lazy(() => import('./pages/DevActivity.jsx'))
const DevPen = lazy(() => import('./pages/DevPen.jsx'))
const DevNotes = lazy(() => import('./pages/DevNotes.jsx'))
const DevHome = lazy(() => import('./pages/DevHome.jsx'))
import TeacherShell from './components/teacher/TeacherShell.jsx'

// level: 'user' | 'teacher' | 'admin'
function RequireLogin({ children, level = 'user' }) {
  const { user, isTeacher, isAdmin, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Spinner />
  if (!user) return <Login redirect={location.pathname + location.search} />
  if (level === 'teacher' && !isTeacher) return <TeacherRequest />
  if (level === 'admin' && !isAdmin) return <Navigate to="/" replace />
  return children
}

function Home() {
  const { user, role, isTeacher, needsAdminVerification, loading } = useAuth()
  if (loading) return <Spinner />
  if (!user) return <Login />
  if (isTeacher) return <Navigate to="/t" replace />
  if (role === 'teacher_pending' || needsAdminVerification) return <TeacherRequest />
  return <Navigate to="/join" replace />
}

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/join" element={<RequireLogin><Join /></RequireLogin>} />
      <Route path="/assignments" element={<RequireLogin><StudentAssignments /></RequireLogin>} />
      <Route path="/s/demo-mid01" element={<RequireLogin><DemoLesson /></RequireLogin>} />
      <Route path="/s/:sessionId" element={<RequireLogin><Lesson /></RequireLogin>} />
      <Route path="/teacher-request" element={<RequireLogin><TeacherRequest /></RequireLogin>} />
      {/* 교사 화면 공통 틀(왼쪽 메뉴) 안의 페이지 */}
      <Route element={<RequireLogin level="teacher"><TeacherShell /></RequireLogin>}>
        <Route path="/t" element={<TeacherHome />} />
        <Route path="/t/lessons" element={<Library />} />
        <Route path="/t/assignments" element={<TeacherAssignments />} />
        <Route path="/t/records" element={<StudentRecords />} />
        <Route path="/t/classes/:classId/records" element={<Records />} />
      </Route>
      <Route element={<RequireLogin level="admin"><TeacherShell /></RequireLogin>}>
        <Route path="/admin" element={<AdminHome />} />
      </Route>
      <Route path="/t/lessons/demo/edit" element={<RequireLogin level="teacher"><Editor demo /></RequireLogin>} />
      <Route path="/t/lessons/:lessonId/edit" element={<RequireLogin level="teacher"><Editor /></RequireLogin>} />
      <Route path="/t/:sessionId/presenter" element={<RequireLogin level="teacher"><Presenter /></RequireLogin>} />
      <Route path="/t/:sessionId/screen" element={<RequireLogin level="teacher"><Screen /></RequireLogin>} />
      <Route path="/t/:sessionId/board" element={<RequireLogin level="teacher"><Board /></RequireLogin>} />
      <Route path="/t/:sessionId/pen" element={<RequireLogin level="teacher"><Pen /></RequireLogin>} />
      <Route path="/preview" element={<Preview />} />
      <Route path="/board" element={<Smartboard />} />
      <Route path="/t/board-demo" element={<Smartboard />} />
      {import.meta.env.DEV && <Route path="/dev/editor" element={<Editor demo />} />}
      {import.meta.env.DEV && <Route path="/dev/live" element={<DevLive />} />}
      {import.meta.env.DEV && <Route path="/dev/activity" element={<DevActivity />} />}
      {import.meta.env.DEV && <Route path="/dev/pen" element={<DevPen />} />}
      {import.meta.env.DEV && <Route path="/dev/notes" element={<DevNotes />} />}
      {import.meta.env.DEV && <Route path="/dev/home" element={<DevHome />} />}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  )
}
