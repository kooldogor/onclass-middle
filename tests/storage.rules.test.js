// Storage 보안 규칙 테스트 — `npm run test:rules` (Firestore·Storage 에뮬레이터)
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, setDoc } from 'firebase/firestore'
import { ref, uploadBytes, getBytes } from 'firebase/storage'

const RUN = Boolean(process.env.FIREBASE_STORAGE_EMULATOR_HOST)
let env
const img = new Uint8Array([1, 2, 3])

describe.runIf(RUN)('storage.rules', () => {
  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'bigdata-rules-test',
      firestore: { rules: readFileSync('firestore.rules', 'utf8') },
      storage: { rules: readFileSync('storage.rules', 'utf8') },
    })
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'lessons/L1'), { ownerUid: 't1' })
      await setDoc(doc(db, 'sessions/S1'), { teacherUid: 't1', active: true })
      await setDoc(doc(db, 'sessions/S1/members/s1'), { name: '가' })
      await setDoc(doc(db, 'sessions/S2'), { teacherUid: 't1', active: false })
      await setDoc(doc(db, 'sessions/S2/members/s1'), { name: '가' })
    })
  })
  afterAll(() => env?.cleanup())
  const st = (uid) => env.authenticatedContext(uid).storage()

  it('수업 자료 소유 교사만 그림을 올린다', async () => {
    await assertSucceeds(uploadBytes(ref(st('t1'), 'lessons/L1/a.webp'), img, { contentType: 'image/webp' }))
    await assertFails(uploadBytes(ref(st('t2'), 'lessons/L1/b.webp'), img, { contentType: 'image/webp' }))
    await assertFails(uploadBytes(ref(env.unauthenticatedContext().storage(), 'lessons/L1/c.webp'), img, { contentType: 'image/webp' }))
  })
  it('그림이 아닌 파일·5MB 넘는 파일은 막는다', async () => {
    await assertFails(uploadBytes(ref(st('t1'), 'lessons/L1/x.pdf'), img, { contentType: 'application/pdf' }))
    await assertFails(uploadBytes(ref(st('t1'), 'lessons/L1/big.webp'), new Uint8Array(5 * 1024 * 1024 + 1), { contentType: 'image/webp' }))
  })
  it('학생 답 사진: 참여한 학생 본인만, 열린 수업에서, 사진만 올린다', async () => {
    await assertSucceeds(uploadBytes(ref(st('s1'), 'sessions/S1/answers/s1/a.webp'), img, { contentType: 'image/webp' }))
    await assertFails(uploadBytes(ref(st('s2'), 'sessions/S1/answers/s1/b.webp'), img, { contentType: 'image/webp' }))
    await assertFails(uploadBytes(ref(st('s2'), 'sessions/S1/answers/s2/b.webp'), img, { contentType: 'image/webp' }))
    await assertFails(uploadBytes(ref(st('s1'), 'sessions/S2/answers/s1/c.webp'), img, { contentType: 'image/webp' }))
    await assertFails(uploadBytes(ref(st('s1'), 'sessions/S1/answers/s1/v.mp4'), img, { contentType: 'video/mp4' }))
  })
  it('로그인 사용자는 읽고, 다른 경로는 막힌다', async () => {
    await assertSucceeds(getBytes(ref(st('s1'), 'lessons/L1/a.webp')))
    await assertFails(uploadBytes(ref(st('t1'), 'other/a.webp'), img, { contentType: 'image/webp' }))
  })
})
