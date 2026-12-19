// 보안 규칙 테스트 — `npm run test:rules` (Firestore 에뮬레이터 필요)
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, collectionGroup, doc, getDoc, getDocs, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore'

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST)
let env

const ADMIN = { uid: 'admin', token: { email: 'kooldogor@gmail.com', email_verified: true } }
const FAKE_ADMIN = { uid: 'fake', token: { email: 'kooldogor@gmail.com', email_verified: false } }
const TEACHER = { uid: 't1', token: { email: 't1@school.kr', email_verified: true } }
const STUDENT = { uid: 's1', token: { email: 's1@school.kr', email_verified: true } }
const OTHER = { uid: 's2', token: { email: 's2@school.kr', email_verified: true } }

const as = (u) => env.authenticatedContext(u.uid, u.token).firestore()

describe.runIf(RUN)('firestore.rules', () => {
  beforeAll(async () => {
    env = await initializeTestEnvironment({ projectId: 'bigdata-rules-test', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
  })
  afterAll(() => env?.cleanup())
  beforeEach(async () => {
    await env.clearFirestore()
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'users/t1'), { role: 'teacher' })
      await setDoc(doc(db, 'users/s1'), { role: 'student' })
      await setDoc(doc(db, 'sessions/x'), { teacherUid: 't1', code: 'ABCDE', active: true })
      await setDoc(doc(db, 'sessions/x/responses/s1'), { answers: {} })
      await setDoc(doc(db, 'sessions/x/members/s1'), { uid: 's1', name: '학생', group: 1, email: 's1@school.kr' })
    })
  })

  it('모둠 응답: 참여한 학생·교사만 열린 수업에서 쓰고, 끝난 수업에서는 못 쓴다', async () => {
    for (const name of ['groupAnswers', 'groupBoards']) {
      await assertSucceeds(setDoc(doc(as(STUDENT), `sessions/x/${name}/a|0|1`), { value: { text: '답' } }, { merge: true }))
      await assertFails(setDoc(doc(as(OTHER), `sessions/x/${name}/a|0|1`), { value: { text: '남' } }, { merge: true }))
      await assertSucceeds(setDoc(doc(as(TEACHER), `sessions/x/${name}/a|0|2`), { value: {} }))
      await assertSucceeds(getDoc(doc(as(OTHER), `sessions/x/${name}/a|0|1`)))
    }
    await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), 'sessions/x'), { active: false }))
    await assertFails(setDoc(doc(as(STUDENT), 'sessions/x/groupBoards/a|0|1'), { elements: {} }, { merge: true }))
  })

  it('학생 필기: 본인만 열린 수업에서 쓰고, 본인·교사만 본다', async () => {
    const mine = 'sessions/x/notes/s1__a'
    await assertSucceeds(setDoc(doc(as(STUDENT), mine), { uid: 's1', slideId: 'a', items: { k: { id: 'k', pts: [1, 2] } } }, { merge: true }))
    await assertSucceeds(updateDoc(doc(as(STUDENT), mine), { 'items.k2': { id: 'k2', pts: [3, 4] } }))
    await assertSucceeds(getDoc(doc(as(STUDENT), mine)))
    await assertSucceeds(getDoc(doc(as(STUDENT), 'sessions/x/notes/s1__none'))) // 아직 없는 내 장
    await assertSucceeds(getDocs(query(collection(as(STUDENT), 'sessions/x/notes'), where('uid', '==', 's1'))))
    await assertSucceeds(getDocs(query(collection(as(TEACHER), 'sessions/x/notes'), where('slideId', '==', 'a'))))
    await assertSucceeds(getDoc(doc(as(TEACHER), mine)))
    await assertFails(getDoc(doc(as(OTHER), mine)))
    await assertFails(getDocs(query(collection(as(OTHER), 'sessions/x/notes'), where('slideId', '==', 'a'))))
    // 남의 이름으로 쓰기·참여하지 않은 학생 쓰기 막기
    await assertFails(setDoc(doc(as(STUDENT), 'sessions/x/notes/s2__a'), { uid: 's2', slideId: 'a' }))
    await assertFails(setDoc(doc(as(STUDENT), 'sessions/x/notes/s1__b'), { uid: 's2', slideId: 'b' }))
    await assertFails(setDoc(doc(as(OTHER), 'sessions/x/notes/s2__a'), { uid: 's2', slideId: 'a' }))
    await assertFails(setDoc(doc(as(TEACHER), mine), { uid: 's1', slideId: 'a', items: {} }))
    await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), 'sessions/x'), { active: false }))
    await assertFails(updateDoc(doc(as(STUDENT), mine), { 'items.k3': { id: 'k3' } }))
    await assertSucceeds(getDoc(doc(as(STUDENT), mine)))
  })

  it('학생은 student로만 가입하고, 스스로 teacher가 될 수 없다', async () => {
    await assertSucceeds(setDoc(doc(as(OTHER), 'users/s2'), { role: 'student' }))
    await assertFails(setDoc(doc(as({ uid: 's3', token: {} }), 'users/s3'), { role: 'teacher' }))
    await assertFails(updateDoc(doc(as(STUDENT), 'users/s1'), { role: 'teacher' }))
    await assertSucceeds(updateDoc(doc(as(STUDENT), 'users/s1'), { role: 'teacher_pending' }))
  })

  it('관리자 이메일만 super_admin으로 가입하고 교사를 승인한다', async () => {
    await assertSucceeds(setDoc(doc(as(ADMIN), 'users/admin'), { role: 'super_admin' }))
    await assertFails(setDoc(doc(as(FAKE_ADMIN), 'users/fake'), { role: 'super_admin' }))
    await assertSucceeds(updateDoc(doc(as(ADMIN), 'users/s1'), { role: 'teacher' }))
    await assertFails(updateDoc(doc(as(TEACHER), 'users/s1'), { role: 'teacher' }))
  })

  it('승인된 교사·관리자만 수업을 만든다', async () => {
    await assertSucceeds(setDoc(doc(as(TEACHER), 'sessions/new1'), { teacherUid: 't1' }))
    await assertSucceeds(setDoc(doc(as(ADMIN), 'sessions/new2'), { teacherUid: 'admin' }))
    await assertFails(setDoc(doc(as(STUDENT), 'sessions/new3'), { teacherUid: 's1' }))
  })

  it('수업 자료는 소유 교사만 쓰고, 로그인 사용자는 읽는다', async () => {
    const tdb = as(TEACHER)
    const batch = writeBatch(tdb)
    batch.set(doc(tdb, 'lessons/L1'), { ownerUid: 't1', title: '수업', slideOrder: ['a'] })
    batch.set(doc(tdb, 'lessons/L1/slides/a'), { elements: [] })
    await assertSucceeds(batch.commit())
    await assertSucceeds(getDoc(doc(as(STUDENT), 'lessons/L1/slides/a')))
    await assertFails(setDoc(doc(as(STUDENT), 'lessons/L1/slides/a'), { elements: [1] }))
    await assertFails(setDoc(doc(as(STUDENT), 'lessons/L2'), { ownerUid: 's1' }))
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'users/t2'), { role: 'teacher' }))
    const T2 = { uid: 't2', token: { email: 't2@school.kr', email_verified: true } }
    await assertFails(setDoc(doc(as(T2), 'lessons/L1/slides/a'), { elements: [2] }))
    await assertFails(updateDoc(doc(as(T2), 'lessons/L1'), { title: '탈취' }))
  })

  it('반은 만든 교사만 다룬다', async () => {
    await assertSucceeds(setDoc(doc(as(TEACHER), 'classes/C1'), { ownerUid: 't1', label: '1-3' }))
    await assertSucceeds(getDoc(doc(as(TEACHER), 'classes/C1')))
    await assertFails(getDoc(doc(as(STUDENT), 'classes/C1')))
    await assertFails(setDoc(doc(as(STUDENT), 'classes/C2'), { ownerUid: 's1', label: 'x' }))
  })

  it('판서·즉석 슬라이드는 그 수업 교사만 쓰고 참여자는 읽는다', async () => {
    await assertSucceeds(setDoc(doc(as(TEACHER), 'sessions/x/ink/s_1'), { strokes: [{ id: 'a', pts: [1, 2] }] }))
    await assertSucceeds(setDoc(doc(as(TEACHER), 'sessions/x/live/s_2'), { title: '판서', afterId: null }))
    await assertSucceeds(getDoc(doc(as(STUDENT), 'sessions/x/ink/s_1')))
    await assertSucceeds(getDoc(doc(as(STUDENT), 'sessions/x/live/s_2')))
    await assertFails(setDoc(doc(as(STUDENT), 'sessions/x/ink/s_1'), { strokes: [] }))
    await assertFails(setDoc(doc(as(STUDENT), 'sessions/x/live/s_3'), { title: '몰래' }))
  })

  it('칠판 시뮬레이션 동기화는 그 수업 교사만 쓰고, 학생은 읽기만 (같은 설정으로 따라 그림)', async () => {
    await assertSucceeds(setDoc(doc(as(TEACHER), 'sessions/x/sim/e_1'), { state: { k: 20 }, by: 'w1' }))
    await assertSucceeds(getDoc(doc(as(TEACHER), 'sessions/x/sim/e_1')))
    await assertSucceeds(getDoc(doc(as(STUDENT), 'sessions/x/sim/e_1')))
    await assertFails(setDoc(doc(as(STUDENT), 'sessions/x/sim/e_1'), { state: {} }))
    await assertFails(setDoc(doc(as(OTHER), 'sessions/x/sim/e_2'), { state: {} }))
  })

  it('학생은 내 이메일로 참여한 수업만 모아 본다 (내 수업 목록)', async () => {
    const mine = (u, email) => getDocs(query(collectionGroup(as(u), 'members'), where('email', '==', email)))
    await assertSucceeds(mine(STUDENT, 's1@school.kr'))
    await assertFails(mine(OTHER, 's1@school.kr'))
    await assertFails(getDocs(collectionGroup(as(STUDENT), 'members')))
    await assertFails(getDoc(doc(as(OTHER), 'sessions/x/members/s1')))
  })

  it('끝난 수업(참여 닫기)에는 답을 쓰지 못하고 읽기만 한다', async () => {
    await assertSucceeds(updateDoc(doc(as(STUDENT), 'sessions/x/responses/s1'), { 'answers.a': { text: '열림' } }))
    await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), 'sessions/x'), { active: false }))
    await assertFails(updateDoc(doc(as(STUDENT), 'sessions/x/responses/s1'), { 'answers.a': { text: '닫힘' } }))
    await assertSucceeds(getDoc(doc(as(STUDENT), 'sessions/x/responses/s1')))
    await assertSucceeds(getDoc(doc(as(STUDENT), 'sessions/x/ink/none')))
  })

  it('학생 답은 본인과 그 수업의 교사·관리자만 본다', async () => {
    await assertSucceeds(getDoc(doc(as(STUDENT), 'sessions/x/responses/s1')))
    await assertSucceeds(getDoc(doc(as(TEACHER), 'sessions/x/responses/s1')))
    await assertSucceeds(getDoc(doc(as(ADMIN), 'sessions/x/responses/s1')))
    await assertFails(getDoc(doc(as(OTHER), 'sessions/x/responses/s1')))
    await assertFails(updateDoc(doc(as(TEACHER), 'sessions/x/responses/s1'), { answers: { a: 1 } }))
  })
})
