// Firebase 초기화 — 공개 웹 키는 커밋해도 되며 보안은 firestore.rules로 관리한다.
import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: 'AIzaSyCgtwKa4AixvyOjShE9ic-5voR_hcXp91c',
  authDomain: 'onclass-middle.firebaseapp.com',
  projectId: 'onclass-middle',
  storageBucket: 'onclass-middle.firebasestorage.app',
  messagingSenderId: '52089729072',
  appId: '1:52089729072:web:85f6f38ec8ca8d2225bdf5',
}

// 전체 시스템 관리자 — 교사 권한 요청을 승인한다 (firestore.rules에도 같은 이메일이 고정되어 있음)
export const SUPER_ADMIN_EMAIL = 'kooldogor@gmail.com'

// 학교 Google 로그인 안내 도메인
export const SCHOOL_EMAIL_DOMAIN = 'school.go.kr'
export const SKKU_EMAIL_DOMAIN = SCHOOL_EMAIL_DOMAIN

const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const db = getFirestore(app)
export const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })

export default app
