// 사용자 · 교사 권한 요청/승인 (essay-platform services/users.js 방식)
//
// role 값: 'student'(기본) → 'teacher_pending'(요청) → 'teacher'(승인) | 'student'(거절·해제)
// 전체 시스템 관리자(SUPER_ADMIN_EMAIL)는 firestore.rules가 이메일로 고정해 항상 'super_admin'이다.
import { collection, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'
import { db, SUPER_ADMIN_EMAIL } from '../firebase.js'

export function isSuperAdminEmail(email) {
  return (email || '').toLowerCase() === SUPER_ADMIN_EMAIL
}

// 로그인할 때 users/{uid} 문서가 없으면 만든다. 이메일 인증된 관리자 계정은 role을 항상 super_admin으로 맞춘다.
export async function ensureUserDoc(user, fallbackName = '') {
  const ref = doc(db, 'users', user.uid)
  const snap = await getDoc(ref)
  const verifiedAdmin = isSuperAdminEmail(user.email) && Boolean(user.emailVerified)
  const name = fallbackName || user.displayName || ''
  if (!snap.exists()) {
    await setDoc(ref, {
      email: user.email,
      name,
      role: verifiedAdmin ? 'super_admin' : 'student',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  } else {
    const patch = {}
    if (verifiedAdmin && snap.data().role !== 'super_admin') patch.role = 'super_admin'
    if (name && !snap.data().name) patch.name = name
    if (Object.keys(patch).length) {
      await updateDoc(ref, { ...patch, updatedAt: serverTimestamp() })
    }
  }
}

export function watchUser(uid, cb) {
  return onSnapshot(doc(db, 'users', uid), (snap) => cb(snap.exists() ? snap.data() : null), () => cb(null))
}

/** 본인 계정에 교사 권한을 요청한다 (student → teacher_pending) */
export function requestTeacherRole(uid, { name, school, email = '' }) {
  return setDoc(
    doc(db, 'users', uid),
    {
      role: 'teacher_pending',
      name,
      email,
      school: school || '',
      roleRequestedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

/** 대기 중인 교사 권한 요청 (관리자 전용) */
export function watchTeacherRequests(cb) {
  const q = query(collection(db, 'users'), where('role', '==', 'teacher_pending'))
  return onSnapshot(
    q,
    (snap) =>
      cb(
        snap.docs
          .map((d) => ({ uid: d.id, ...d.data() }))
          .sort((a, b) => (a.roleRequestedAt?.seconds || 0) - (b.roleRequestedAt?.seconds || 0)),
      ),
    (err) => {
      console.error('교사 권한 요청 목록 구독 실패', err)
      cb([])
    },
  )
}

/** 승인된 교사 목록 (관리자 전용) */
export function watchTeachers(cb) {
  const q = query(collection(db, 'users'), where('role', '==', 'teacher'))
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ uid: d.id, ...d.data() })).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ko'))),
    (err) => {
      console.error('교사 목록 구독 실패', err)
      cb([])
    },
  )
}

export function approveTeacherRequest(uid) {
  return updateDoc(doc(db, 'users', uid), { role: 'teacher', roleApprovedAt: serverTimestamp(), updatedAt: serverTimestamp() })
}

export function rejectTeacherRequest(uid) {
  return updateDoc(doc(db, 'users', uid), { role: 'student', updatedAt: serverTimestamp() })
}

export function revokeTeacherRole(uid) {
  return updateDoc(doc(db, 'users', uid), { role: 'student', updatedAt: serverTimestamp() })
}
