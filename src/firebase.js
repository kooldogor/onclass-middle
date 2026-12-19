// Firebase 초기화 — 공개 키는 커밋해도 되며 보안은 firestore.rules로 관리한다.
import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: 'AIzaSyAgxxLpUqtZbk4yNalgrVf3NJ9Iuytm9Gk',
  authDomain: 'hyun-sem-classroom.firebaseapp.com',
  projectId: 'hyun-sem-classroom',
  storageBucket: 'hyun-sem-classroom.firebasestorage.app',
  messagingSenderId: '370356998142',
  appId: '1:370356998142:web:18e3e93ae5fc214b877aaf',
  measurementId: 'G-6QD6C1WXCF',
}

// 전체 시스템 관리자 — 교사 권한 요청을 승인한다 (firestore.rules에도 같은 이메일이 고정되어 있음)
export const SUPER_ADMIN_EMAIL = 'kooldogor@gmail.com'

// 학교 Google 로그인 안내 도메인 (추후 새 중학교 Firebase 프로젝트 연결 시 변경)
export const SCHOOL_EMAIL_DOMAIN = 'school.go.kr'
export const SKKU_EMAIL_DOMAIN = SCHOOL_EMAIL_DOMAIN

const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const db = getFirestore(app)
export const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })

export default app
