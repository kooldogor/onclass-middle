// 수업 세션 · 참여 학생 · 응답 Firestore 처리
import {
  arrayRemove, arrayUnion, collection, collectionGroup, doc, FieldPath, getDoc, getDocs, limit, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where, deleteField, writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase.js'
import { sessionLessonIds } from '../lessons/sessionLessons.js'

const sessionsCol = collection(db, 'sessions')

function randomCode() {
  // 헷갈리는 글자(0과 O, 1과 I)는 뺀다
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = ''
  for (let i = 0; i < 5; i++) s += chars[Math.floor(Math.random() * chars.length)]
  return s
}

export async function createSession(user, { classId, classLabel, lessonId, lessonTitle, groupCount, startSlide, startSlideId }) {
  const ref = doc(sessionsCol)
  await setDoc(ref, {
    teacherUid: user.uid,
    teacherEmail: user.email,
    code: randomCode(),
    classId: classId || null,
    classLabel,
    lessonId,
    lessonTitle: lessonTitle || '',
    groupCount,
    currentSlide: startSlide,
    currentSlideId: startSlideId || null,
    maxSlide: startSlide,
    spotlight: null,
    reps: {},
    roleOverrides: {},
    blackout: false,
    active: true,
    createdAt: serverTimestamp(),
  })
  return ref.id
}

export async function listTeacherSessions(uid) {
  const snap = await getDocs(query(sessionsCol, where('teacherUid', '==', uid)))
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
}

export async function findSessionByCode(code) {
  const snap = await getDocs(query(sessionsCol, where('code', '==', code.trim().toUpperCase()), where('active', '==', true), limit(1)))
  if (snap.empty) return null
  const d = snap.docs[0]
  return { id: d.id, ...d.data() }
}

export async function getSession(sessionId) {
  const snap = await getDoc(doc(db, 'sessions', sessionId))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

export function subscribeSession(sessionId, cb) {
  return onSnapshot(doc(db, 'sessions', sessionId), (snap) => cb(snap.exists() ? { id: snap.id, ...snap.data() } : null))
}

export function updateSession(sessionId, patch) {
  return updateDoc(doc(db, 'sessions', sessionId), patch)
}

// 열린 수업에 다른 자료를 이어붙인다 — 같은 코드·학생·답으로 계속 (lessonId는 첫 자료로 둔다)
// groupCount: null이면 앞 자료의 모둠 그대로, 숫자면 이 자료부터 새로 편성 (0 = 모둠 없음) — lessonIndex.partSession
export function appendLesson(session, lessonId, title, groupCount = null) {
  const ids = sessionLessonIds(session)
  const titles = session.lessonTitles?.length ? session.lessonTitles : [session.lessonTitle || '']
  if (ids.includes(lessonId)) return Promise.resolve()
  const patch = { lessonIds: [...ids, lessonId], lessonTitles: [...titles, title || ''] }
  if (groupCount != null) patch[`parts.${ids.length}`] = { groupCount }
  return updateSession(session.id, patch)
}

// part: 그 장이 몇 번째 이어붙인 자료인지 (lessonIndex.partOf) — 차시마다 다른 모둠 편성을 고르는 데 쓴다
export function setCurrentSlide(session, index, slideId, part = 0) {
  return updateSession(session.id, {
    currentSlide: index,
    currentSlideId: slideId || null,
    currentPart: part,
    maxSlide: Math.max(session.maxSlide ?? 0, index),
    spotlight: null,
  })
}

// 칠판에 띄운 기록은 spotlightLog에 쌓아 누가기록의 '발표' 근거로 쓴다
export function setSpotlight(sessionId, spotlight) {
  if (!spotlight) return updateSession(sessionId, { spotlight: null })
  // 모둠 응답 띄우기({ group, taskId|board })는 학생 한 명의 발표가 아니므로 기록하지 않는다
  if (!spotlight.uid) return updateSession(sessionId, { spotlight })
  return updateSession(sessionId, {
    spotlight,
    spotlightLog: arrayUnion({ uid: spotlight.uid, taskId: spotlight.taskId || (spotlight.notes ? `notes_${spotlight.notes}` : ''), at: Date.now() }),
  })
}

// ── 모둠 설정 쓰기: session은 partSession으로 펼친 것 (groupPart가 있으면 parts.{편성}. 아래에 쓴다) ──
const partPath = (session) => (session.groupPart ? ['parts', String(session.groupPart)] : [])

// 모둠별 슬라이드에서 모둠이 볼 버전을 바꾼다 (version null = 기본 배정으로).
// 이어붙인 자료의 장 ID에는 '~'가 들어갈 수 있어 점 표기 대신 FieldPath를 쓴다
export function setVersionOverride(session, baseSlideId, group, version) {
  return updateDoc(doc(db, 'sessions', session.id), new FieldPath(...partPath(session), 'versionOverrides', baseSlideId, String(group)), version ?? deleteField())
}

export function setRep(session, group, uid) {
  return updateDoc(doc(db, 'sessions', session.id), new FieldPath(...partPath(session), 'reps', String(group)), uid ?? deleteField())
}

export function setRoleOverride(session, group, roleId) {
  return updateDoc(doc(db, 'sessions', session.id), new FieldPath(...partPath(session), 'roleOverrides', String(group)), roleId)
}

// 모둠 확정(잠금): 켜면 학생은 모둠을 바꾸지 못하고 교사만 옮긴다
export function setGroupLock(session, locked) {
  return updateDoc(doc(db, 'sessions', session.id), new FieldPath(...partPath(session), 'groupLocked'), Boolean(locked))
}

// 자동 편성 한꺼번에 쓰기: assignment = { uid: 모둠 } — 학생 모둠 + 잠금을 한 번에
export async function applyGroupAssignment(session, assignment) {
  const batch = writeBatch(db)
  for (const [uid, g] of Object.entries(assignment)) {
    batch.update(doc(db, 'sessions', session.id, 'members', uid), session.groupPart ? { [`groups.${session.groupPart}`]: g } : { group: g })
  }
  batch.update(doc(db, 'sessions', session.id), new FieldPath(...partPath(session), 'groupLocked'), true)
  await batch.commit()
}

// 지금 차시의 모둠 수 (수업 설정)
export function setGroupCount(session, groupCount) {
  return updateDoc(doc(db, 'sessions', session.id), new FieldPath(...partPath(session), 'groupCount'), groupCount)
}

// ── 학생 ──
// groupPart: 지금 차시의 편성 번호 — 이어붙인 자료에서 새로 편성했으면 그 편성의 모둠으로 들어간다
export async function joinSession(sessionId, user, { name, studentNo, group, groupPart = 0 }) {
  const member = { uid: user.uid, name, studentNo, ...(groupPart ? { groups: { [groupPart]: group } } : { group }), email: user.email, joinedAt: serverTimestamp() }
  await setDoc(doc(db, 'sessions', sessionId, 'members', user.uid), member, { merge: true })
  const resRef = doc(db, 'sessions', sessionId, 'responses', user.uid)
  const res = await getDoc(resRef)
  if (!res.exists()) await setDoc(resRef, { answers: {}, prefs: {}, updatedAt: serverTimestamp() })
}

// 학생의 '내 수업': 참여(모둠 편성)한 수업, 최근 참여 순 (active=false는 끝난 수업 — 다시 보기만)
export async function listMyJoinedSessions(user) {
  const snap = await getDocs(query(collectionGroup(db, 'members'), where('uid', '==', user.uid)))
  const mine = snap.docs.filter((d) => d.id === user.uid && d.ref.parent.parent?.parent.id === 'sessions')
  const list = await Promise.all(
    mine.map(async (d) => {
      const s = await getSession(d.ref.parent.parent.id).catch(() => null)
      return s ? { ...s, member: d.data() } : null
    }),
  )
  return list.filter(Boolean).sort((a, b) => (b.member.joinedAt?.seconds || 0) - (a.member.joinedAt?.seconds || 0))
}

export async function getMember(sessionId, uid) {
  const snap = await getDoc(doc(db, 'sessions', sessionId, 'members', uid))
  return snap.exists() ? snap.data() : null
}

// 학생 화면: 내 참여 정보(모둠) — 선생님이 모둠을 옮기면 바로 반영
export function subscribeMember(sessionId, uid, cb) {
  return onSnapshot(doc(db, 'sessions', sessionId, 'members', uid), (snap) => cb(snap.exists() ? snap.data() : null))
}

export function subscribeMyResponse(sessionId, uid, cb) {
  return onSnapshot(doc(db, 'sessions', sessionId, 'responses', uid), (snap) => cb(snap.exists() ? snap.data() : null))
}

// answers = { [taskId]: value } — 바뀐 과제만 필드 단위로 덮어쓴다
export function saveAnswers(sessionId, uid, answers) {
  const patch = { updatedAt: serverTimestamp() }
  for (const [taskId, value] of Object.entries(answers)) patch[`answers.${taskId}`] = value
  return updateDoc(doc(db, 'sessions', sessionId, 'responses', uid), patch)
}

export function savePref(sessionId, uid, key, value) {
  return updateDoc(doc(db, 'sessions', sessionId, 'responses', uid), { [`prefs.${key}`]: value })
}

// 칠판에 내 답이 띄워진 동안 답 칸을 내려 본 비율(0~1) — 칠판이 같은 위치로 따라간다
export function saveView(sessionId, uid, taskId, y) {
  return updateDoc(doc(db, 'sessions', sessionId, 'responses', uid), { view: { taskId, y } })
}

// ── 교사 ──
export function subscribeMembers(sessionId, cb) {
  return onSnapshot(collection(db, 'sessions', sessionId, 'members'), (snap) => {
    cb(snap.docs.map((d) => ({ uid: d.id, ...d.data() })))
  })
}

export function subscribeResponses(sessionId, cb) {
  return onSnapshot(collection(db, 'sessions', sessionId, 'responses'), (snap) => {
    const map = {}
    snap.docs.forEach((d) => (map[d.id] = d.data()))
    cb(map)
  })
}

// groupPart: 편성 번호 (0 = 첫 편성 members.group, 그 밖은 members.groups.{편성})
export function moveMember(sessionId, uid, group, groupPart = 0) {
  return updateDoc(doc(db, 'sessions', sessionId, 'members', uid), groupPart ? { [`groups.${groupPart}`]: group } : { group })
}

// ── 퀴즈·실시간 결과 진행 (교사) ──
// session.quiz = { activityId, phase: 'question'|'reveal'|'leaderboard' }
// session.quizRuns[활동ID] = { startedAt } — 점수 계산 기준(서버 시각)
export function startQuiz(sessionId, activityId) {
  return updateSession(sessionId, {
    quiz: { activityId, phase: 'question' },
    [`quizRuns.${activityId}`]: { startedAt: serverTimestamp() },
  })
}

export function setQuizPhase(sessionId, activityId, phase) {
  return updateSession(sessionId, { quiz: phase ? { activityId, phase } : null })
}

// 다시 하기: 이 퀴즈의 기록(시작 시각)을 지운다 — 학생 답은 새로 낼 때 덮어써진다
export function resetQuiz(sessionId, activityId) {
  return updateSession(sessionId, { quiz: null, [`quizRuns.${activityId}`]: deleteField() })
}

// 투표·척도·단어 구름 결과 가리기/공개
export function setHidden(sessionId, activityId, hidden) {
  return updateSession(sessionId, { [`hiddenResults.${activityId}`]: hidden || deleteField() })
}

// 단어 구름에서 부적절한 단어 숨기기
export function setHiddenWord(sessionId, activityId, word, hidden) {
  return updateSession(sessionId, { [`hiddenWords.${activityId}`]: hidden ? arrayUnion(word) : arrayRemove(word) })
}

// ── 3화면 연동 (교수자 ↔ 프로젝터 ↔ 아이패드/갤럭시 탭) ──
// 실시간 레이저 포인터 위치 (1600×900 무대 좌표)
export function setPointer(sessionId, pointer) {
  return updateSession(sessionId, { pointer: pointer?.on ? { x: pointer.x, y: pointer.y, on: true, at: Date.now() } : { on: false, at: Date.now() } })
}

// 다른 기기의 프로젝터 창에서도 유튜브 재생/일시정지 연동
export function sendVideoCmd(sessionId, id, cmd) {
  return updateSession(sessionId, { videoCmd: { id, cmd, k: Date.now() } })
}
