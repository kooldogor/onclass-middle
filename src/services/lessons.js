// 수업 자료 Firestore 처리
//   lessons/{lessonId}                  메타 + slideOrder
//   lessons/{lessonId}/slides/{slideId} 슬라이드 한 장
import {
  collection, doc, getDoc, getDocs, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where, writeBatch, deleteDoc,
} from 'firebase/firestore'
import { db } from '../firebase.js'
import { BUILTIN_LESSONS, isBuiltinId } from '../lessons/builtin/index.js'

const lessonsCol = collection(db, 'lessons')

// Firestore는 undefined를 저장하지 못한다 — 저장 전에 걸러 낸다
const clean = (v) => JSON.parse(JSON.stringify(v))

export function subscribeLesson(lessonId, cb) {
  if (isBuiltinId(lessonId)) {
    cb(BUILTIN_LESSONS[lessonId] || null)
    return () => {}
  }
  let meta
  let slides
  const emit = () => {
    if (meta === undefined || slides === undefined) return
    if (!meta) return cb(null)
    const byId = new Map(slides.map((s) => [s.id, s]))
    const ordered = (meta.slideOrder || []).map((id) => byId.get(id)).filter(Boolean)
    cb({ id: lessonId, ...meta, slides: ordered })
  }
  const u1 = onSnapshot(doc(db, 'lessons', lessonId), (snap) => {
    meta = snap.exists() ? snap.data() : null
    emit()
  }, () => cb(null))
  const u2 = onSnapshot(collection(db, 'lessons', lessonId, 'slides'), (snap) => {
    slides = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    emit()
  })
  return () => {
    u1()
    u2()
  }
}

export async function listMyLessons(uid) {
  const snap = await getDocs(query(lessonsCol, where('ownerUid', '==', uid)))
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0))
}

// 썸네일용: 첫 슬라이드 한 장만 읽는다
export async function loadFirstSlide(lesson) {
  if (lesson.slides) return lesson.slides[0] || null
  const id = lesson.slideOrder?.[0]
  if (!id) return null
  const snap = await getDoc(doc(db, 'lessons', lesson.id, 'slides', id))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

export async function listSharedLessons() {
  const snap = await getDocs(query(lessonsCol, where('shared', '==', true)))
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0))
}

// 수업 자료 새로 만들기 (slides: 처음에 넣을 슬라이드 배열)
export async function createLesson(user, meta, slides) {
  const ref = doc(lessonsCol)
  const batch = writeBatch(db)
  batch.set(ref, clean({
    ownerUid: user.uid,
    ownerName: user.displayName || user.email,
    title: meta.title || '새 수업',
    subject: meta.subject || '',
    grade: meta.grade || '',
    unit: meta.unit || '',
    shared: false,
    sourceLessonId: meta.sourceLessonId || null,
    slideOrder: slides.map((s) => s.id),
  }))
  batch.update(ref, { createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
  for (const s of slides) batch.set(doc(db, 'lessons', ref.id, 'slides', s.id), clean({ ...s, id: undefined }))
  await batch.commit()
  return ref.id
}

// 다른 수업(기본 수업·공유 자료)을 내 자료로 복사
export async function copyLesson(user, source) {
  return createLesson(user, { ...source, title: `${source.title} (복사본)`, sourceLessonId: source.id }, source.slides)
}

export function updateLessonMeta(lessonId, patch) {
  return updateDoc(doc(db, 'lessons', lessonId), { ...clean(patch), updatedAt: serverTimestamp() })
}

export async function saveSlide(lessonId, slide) {
  await setDoc(doc(db, 'lessons', lessonId, 'slides', slide.id), clean({ ...slide, id: undefined }))
  await updateDoc(doc(db, 'lessons', lessonId), { updatedAt: serverTimestamp() })
}

export async function deleteSlide(lessonId, slideId, slideOrder) {
  await updateDoc(doc(db, 'lessons', lessonId), { slideOrder: slideOrder.filter((id) => id !== slideId), updatedAt: serverTimestamp() })
  await deleteDoc(doc(db, 'lessons', lessonId, 'slides', slideId))
}

export async function getLessonMeta(lessonId) {
  if (isBuiltinId(lessonId)) return BUILTIN_LESSONS[lessonId] || null
  const snap = await getDoc(doc(db, 'lessons', lessonId))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

// 편집기용: 실시간 구독 대신 한 번만 읽는다 (편집 중인 내용과 서버 갱신이 서로 덮어쓰지 않게)
export async function loadLessonOnce(lessonId) {
  const metaSnap = await getDoc(doc(db, 'lessons', lessonId))
  if (!metaSnap.exists()) return null
  const meta = metaSnap.data()
  const slideSnap = await getDocs(collection(db, 'lessons', lessonId, 'slides'))
  const byId = new Map(slideSnap.docs.map((d) => [d.id, { id: d.id, ...d.data() }]))
  return { id: lessonId, ...meta, slides: (meta.slideOrder || []).map((id) => byId.get(id)).filter(Boolean) }
}

// 슬라이드를 먼저 지우고 수업 문서를 지운다 (슬라이드 규칙이 수업 문서의 소유자를 확인하므로 한 배치로 묶으면 거부됨)
export async function deleteLesson(lessonId) {
  const slideSnap = await getDocs(collection(db, 'lessons', lessonId, 'slides'))
  const batch = writeBatch(db)
  slideSnap.docs.forEach((d) => batch.delete(d.ref))
  await batch.commit()
  await deleteDoc(doc(db, 'lessons', lessonId))
}
