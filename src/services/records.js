// 누가기록: 한 반에서 연 모든 수업의 학생 활동을 모아 학생별로 정리한다 (교사 브라우저에서만 처리)
import { collection, getDocs } from 'firebase/firestore'
import { db } from '../firebase.js'
import { listTeacherSessions } from './session.js'
import { loadLessonOnce } from './lessons.js'
import { loadLiveSlides } from './live.js'
import { mergeLiveSlides } from '../lessons/liveSlides.js'
import { BUILTIN_LESSONS, isBuiltinId } from '../lessons/builtin/index.js'
import { concatLessons, sessionLessonIds } from '../lessons/sessionLessons.js'
export { buildRecords } from '../lessons/records.js'

export async function loadClassData(uid, classId) {
  const sessions = (await listTeacherSessions(uid)).filter((s) => s.classId === classId)
  const lessonCache = {}
  const out = []
  for (const s of sessions) {
    // 이어붙인 자료가 있으면 수업 중 화면과 같은 방식으로 잇는다
    const ids = sessionLessonIds(s)
    for (const lid of ids) if (!(lid in lessonCache)) lessonCache[lid] = isBuiltinId(lid) ? BUILTIN_LESSONS[lid] : await loadLessonOnce(lid)
    const [mSnap, rSnap, live, gaSnap, gbSnap] = await Promise.all([
      getDocs(collection(db, 'sessions', s.id, 'members')),
      getDocs(collection(db, 'sessions', s.id, 'responses')),
      loadLiveSlides(s.id),
      // 모둠 응답(공동 서술형·모둠 슬라이드) — 누가기록에 함께 쓴 학생으로 남긴다
      getDocs(collection(db, 'sessions', s.id, 'groupAnswers')),
      getDocs(collection(db, 'sessions', s.id, 'groupBoards')),
    ])
    const found = ids.map((lid) => lessonCache[lid]).filter(Boolean)
    const lesson = found.length ? concatLessons(found) : null
    out.push({
      session: s,
      // 판서 모드에서 보낸 즉석 질문도 누가기록에 들어가게
      lesson: lesson && live.length ? { ...lesson, slides: mergeLiveSlides(lesson.slides, live) } : lesson,
      members: mSnap.docs.map((d) => ({ uid: d.id, ...d.data() })),
      responses: Object.fromEntries(rSnap.docs.map((d) => [d.id, d.data()])),
      groupWork: { answers: Object.fromEntries(gaSnap.docs.map((d) => [d.id, d.data()])), boards: Object.fromEntries(gbSnap.docs.map((d) => [d.id, d.data()])) },
    })
  }
  return out.sort((a, b) => (a.session.createdAt?.seconds || 0) - (b.session.createdAt?.seconds || 0))
}

// 엑셀(.xlsx) 만들기 — 시트: 학생별 요약 · 활동 상세 · 수업 목록
export async function downloadRecordsXlsx(classLabel, records) {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  wb.creator = 'classroom-live'
  const head = (ws, cols) => {
    ws.columns = cols
    ws.getRow(1).font = { bold: true }
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE7EDF3' } }
    ws.views = [{ state: 'frozen', ySplit: 1 }]
  }

  const s1 = wb.addWorksheet('학생별 요약')
  head(s1, [
    { header: '학번', key: 'studentNo', width: 9 },
    { header: '이름', key: 'name', width: 10 },
    { header: '참여 수업', key: 'lessons', width: 9 },
    { header: '활동 작성률(%)', key: 'rate', width: 13 },
    { header: '작성한 활동', key: 'answered', width: 11 },
    { header: '메모 수', key: 'memos', width: 8 },
    { header: '발표(스크린에 띄움)', key: 'spotlights', width: 15 },
    { header: '퀴즈 정답', key: 'quiz', width: 10 },
    { header: '퀴즈 총점', key: 'quizPoints', width: 10 },
    { header: '주요 활동 내용 (참여 기록 참고)', key: 'highlights', width: 100 },
  ])
  for (const s of records.students) s1.addRow({ ...s, quiz: s.quizCount ? `${s.quizCorrect}/${s.quizCount}` : '', highlights: s.highlights.join('\n') })
  s1.getColumn('highlights').alignment = { wrapText: true, vertical: 'top' }

  const s2 = wb.addWorksheet('활동 상세')
  head(s2, [
    { header: '날짜', key: 'date', width: 12 },
    { header: '수업', key: 'lesson', width: 26 },
    { header: '학번', key: 'studentNo', width: 9 },
    { header: '이름', key: 'name', width: 10 },
    { header: '팀', key: 'group', width: 6 },
    { header: '활동', key: 'activity', width: 30 },
    { header: '유형', key: 'type', width: 12 },
    { header: '학생 응답', key: 'answer', width: 80 },
    { header: '점수', key: 'score', width: 8 },
    { header: '발표', key: 'spotlighted', width: 6 },
  ])
  records.details.forEach((d) => s2.addRow(d))
  s2.getColumn('answer').alignment = { wrapText: true, vertical: 'top' }
  s2.autoFilter = { from: 'A1', to: 'J1' }

  const s3 = wb.addWorksheet('수업 목록')
  head(s3, [
    { header: '날짜', key: 'date', width: 12 },
    { header: '수업', key: 'title', width: 36 },
    { header: '참여 인원', key: 'joined', width: 10 },
    { header: '활동 수', key: 'activities', width: 9 },
    { header: '참여 코드', key: 'code', width: 10 },
  ])
  records.lessons.forEach((l) => s3.addRow(l))

  const buf = await wb.xlsx.writeBuffer()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  a.download = `${classLabel}_참여기록_${new Date().toISOString().slice(0, 10)}.xlsx`
  a.click()
  URL.revokeObjectURL(a.href)
}
