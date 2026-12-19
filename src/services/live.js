// 판서 모드: 즉석 슬라이드(sessions/{id}/live/{slideId})와 장별 필기(sessions/{id}/ink/{slideId})
import { arrayRemove, arrayUnion, collection, deleteDoc, doc, getDocs, onSnapshot, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase.js'

const liveCol = (sid) => collection(db, 'sessions', sid, 'live')
const inkDoc = (sid, slideId) => doc(db, 'sessions', sid, 'ink', slideId)

// 규칙이 아직 배포되지 않았거나 권한이 없으면 빈 값으로 (수업 진행은 막지 않는다)
const quiet = (cb, empty) => (err) => {
  console.warn('판서 데이터를 읽지 못했어요', err?.code || err)
  cb(empty)
}

export function subscribeLiveSlides(sid, cb) {
  return onSnapshot(liveCol(sid), (snap) => cb(snap.docs.map((d) => ({ ...d.data(), id: d.id }))), quiet(cb, []))
}

export async function loadLiveSlides(sid) {
  try {
    return (await getDocs(liveCol(sid))).docs.map((d) => ({ ...d.data(), id: d.id }))
  } catch {
    return []
  }
}

export function addLiveSlide(sid, slide) {
  return setDoc(doc(db, 'sessions', sid, 'live', slide.id), slide)
}

export async function removeLiveSlide(sid, slideId) {
  await deleteDoc(doc(db, 'sessions', sid, 'live', slideId))
  await deleteDoc(inkDoc(sid, slideId))
}

// { 슬라이드ID: [획] }
export function subscribeInk(sid, cb) {
  return onSnapshot(collection(db, 'sessions', sid, 'ink'), (snap) => cb(Object.fromEntries(snap.docs.map((d) => [d.id, d.data().strokes || []]))), quiet(cb, {}))
}

export function addStroke(sid, slideId, stroke) {
  return setDoc(inkDoc(sid, slideId), { strokes: arrayUnion(stroke) }, { merge: true })
}

export function removeStrokes(sid, slideId, strokes) {
  if (!strokes.length) return Promise.resolve()
  return updateDoc(inkDoc(sid, slideId), { strokes: arrayRemove(...strokes) })
}

export function setInk(sid, slideId, strokes) {
  return setDoc(inkDoc(sid, slideId), { strokes })
}
