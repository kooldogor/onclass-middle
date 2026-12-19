// 학생 필기: sessions/{id}/notes/{uid}__{slideId} = { uid, slideId, items: { 항목ID: 항목 }, bg: { pattern, cover }, updatedAt }
// 장마다 문서를 나눠 1MB 한도를 피하고, 항목은 지도(map)라 하나씩 넣고·고치고·뺄 수 있다 (순서는 항목의 t)
import { collection, deleteField, doc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'
import { db } from '../firebase.js'

export const noteDocId = (uid, slideId) => `${uid}__${slideId}`
const noteRef = (sid, uid, slideId) => doc(db, 'sessions', sid, 'notes', noteDocId(uid, slideId))
const notesCol = (sid) => collection(db, 'sessions', sid, 'notes')

const quiet = (cb) => (err) => {
  console.warn('필기를 읽지 못했어요', err?.code || err)
  cb({})
}
const toMap = (key) => (snap) => Object.fromEntries(snap.docs.map((d) => [d.data()[key], d.data()]))

// 내 필기 전체 { slideId: 문서 }
export function subscribeMyNotes(sid, uid, cb) {
  return onSnapshot(query(notesCol(sid), where('uid', '==', uid)), (snap) => cb(toMap('slideId')(snap)), quiet(cb))
}

// 교사: 한 장(모둠별 버전 장까지, 30개 이하)의 학생 필기 { uid: 문서 } — 학생은 그중 한 장만 본다
export function subscribeSlideNotes(sid, slideIds, cb) {
  const ids = [].concat(slideIds).filter(Boolean).slice(0, 30)
  if (!ids.length) {
    cb({})
    return () => {}
  }
  const q = ids.length === 1 ? where('slideId', '==', ids[0]) : where('slideId', 'in', ids)
  return onSnapshot(query(notesCol(sid), q), (snap) => cb(Object.fromEntries(snap.docs.map((d) => d.data()).filter(hasNote).map((n) => [n.uid, n]))), quiet(cb))
}

// 교사: 학생 한 명의 한 장 (칠판에 띄우기)
export function subscribeNote(sid, uid, slideId, cb) {
  return onSnapshot(noteRef(sid, uid, slideId), (snap) => cb(snap.exists() ? snap.data() : null), () => cb(null))
}

const base = (uid, slideId) => ({ uid, slideId, updatedAt: serverTimestamp() })

export function putNoteItems(sid, uid, slideId, items) {
  return setDoc(noteRef(sid, uid, slideId), { ...base(uid, slideId), items: Object.fromEntries(items.map((it) => [it.id, it])) }, { merge: true })
}

export function removeNoteItems(sid, uid, slideId, ids) {
  if (!ids.length) return Promise.resolve()
  return updateDoc(noteRef(sid, uid, slideId), { ...base(uid, slideId), ...Object.fromEntries(ids.map((id) => [`items.${id}`, deleteField()])) })
}

export function setNoteBg(sid, uid, slideId, bg) {
  return setDoc(noteRef(sid, uid, slideId), { ...base(uid, slideId), bg }, { merge: true })
}

export function clearNote(sid, uid, slideId) {
  return updateDoc(noteRef(sid, uid, slideId), { ...base(uid, slideId), items: {} })
}

// 문서 → 그릴 순서대로 항목 목록: 그림·그래프 양식이 아래, 그 위에 획·도형 (각각 넣은 순서)
const layer = (it) => (it.kind === 'image' || it.kind === 'graph' ? 0 : 1)
export const noteItems = (note) => Object.values(note?.items || {}).sort((a, b) => layer(a) - layer(b) || (a.t || 0) - (b.t || 0))
export const hasNote = (note) => Boolean(note && (Object.keys(note.items || {}).length || note.bg?.cover || note.bg?.pattern))
