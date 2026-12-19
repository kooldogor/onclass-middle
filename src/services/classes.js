// 반(학급) — 같은 반에서 연 수업들을 묶어 학생별 누가기록을 모으는 단위
import { addDoc, collection, doc, getDocs, query, serverTimestamp, where, writeBatch } from 'firebase/firestore'
import { db } from '../firebase.js'

const classesCol = collection(db, 'classes')

export async function listMyClasses(uid) {
  const snap = await getDocs(query(classesCol, where('ownerUid', '==', uid)))
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.label || '').localeCompare(b.label || '', 'ko', { numeric: true }))
}

// 반 이름 바꾸기: 반 문서와 그 반에서 연 내 수업들의 classLabel을 함께 (교사 홈·누가기록·학생 '내 수업'이 같은 이름을 보게)
// classId가 없는 예전 수업은 그 수업(sessionId)만 바꾼다
export async function renameClass(uid, { classId, sessionId }, label) {
  const batch = writeBatch(db)
  if (classId) {
    batch.update(doc(db, 'classes', classId), { label })
    const snap = await getDocs(query(collection(db, 'sessions'), where('teacherUid', '==', uid), where('classId', '==', classId)))
    snap.docs.forEach((d) => batch.update(d.ref, { classLabel: label }))
  } else {
    batch.update(doc(db, 'sessions', sessionId), { classLabel: label })
  }
  await batch.commit()
}

export async function createClass(user, { label, year }) {
  const ref = await addDoc(classesCol, { ownerUid: user.uid, label, year: year || new Date().getFullYear(), createdAt: serverTimestamp() })
  return ref.id
}
