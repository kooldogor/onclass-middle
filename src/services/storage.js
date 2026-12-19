// 수업 자료 그림 업로드 — 브라우저에서 줄이고 WebP로 압축한 뒤 Storage에 올린다
import { deleteObject, getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage'
import { addDoc, collection, getDocs, limit, orderBy, query, serverTimestamp } from 'firebase/firestore'
import app, { auth, db } from '../firebase.js'
import { shortId } from '../lessons/model.js'

const MAX_SIDE = 2000

async function compress(file, maxSide = MAX_SIDE) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85))
  return { blob, w, h }
}

const MAX_GIF = 5 * 1024 * 1024 // storage.rules와 같게

// 움직이는 GIF는 줄이면(WebP 변환) 멈춘 그림이 되므로 원본 그대로 올린다
async function gifSize(file) {
  if (file.size >= MAX_GIF) throw new Error(`GIF는 5MB 이하만 올릴 수 있어요. (지금 ${(file.size / 1024 / 1024).toFixed(1)}MB)`)
  const bitmap = await createImageBitmap(file)
  return { blob: file, w: bitmap.width, h: bitmap.height }
}

// 그림 파일 → { src, w, h, gif? } (w·h는 원래 비율을 지키는 데 쓴다)
// record: false — PPT·PDF 가져오기처럼 한꺼번에 올리는 그림은 '내가 올린 그림' 목록에 넣지 않는다
export async function uploadLessonImage(lessonId, file, { record = true } = {}) {
  if (!file.type.startsWith('image/')) throw new Error('그림 파일만 올릴 수 있어요.')
  const gif = file.type === 'image/gif'
  const { blob, w, h } = gif ? await gifSize(file) : await compress(file)
  const path = `lessons/${lessonId}/${shortId('img')}.${gif ? 'gif' : 'webp'}`
  const storage = getStorage(app)
  const snap = await uploadBytes(ref(storage, path), blob, { contentType: gif ? 'image/gif' : 'image/webp', cacheControl: 'public,max-age=31536000' })
  const src = await getDownloadURL(snap.ref)
  // 내 그림 목록에 기록 (실패해도 그림 넣기는 계속)
  const uid = auth.currentUser?.uid
  if (uid && record) addDoc(collection(db, 'users', uid, 'assets'), { src, w, h, ...(gif ? { gif } : {}), name: file.name || '', createdAt: serverTimestamp() }).catch(() => {})
  return gif ? { src, w, h, gif } : { src, w, h }
}

export async function listMyImages(uid, n = 60) {
  const snap = await getDocs(query(collection(db, 'users', uid, 'assets'), orderBy('createdAt', 'desc'), limit(n)))
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

// ── 학생 답 사진 (서술형 '사진·링크 첨부') ──
// sessions/{수업}/answers/{학생 uid}/*.webp — 태블릿 카메라 사진(수 MB)을 1600px WebP(수백 KB)로 줄여 올린다
export async function uploadAnswerPhoto(sessionId, uid, file) {
  if (!file.type.startsWith('image/')) throw new Error('사진 파일만 올릴 수 있어요.')
  const { blob, w, h } = await compress(file, 1600)
  const path = `sessions/${sessionId}/answers/${uid}/${shortId('p')}.webp`
  const snap = await uploadBytes(ref(getStorage(app), path), blob, { contentType: 'image/webp', cacheControl: 'public,max-age=31536000' })
  return { src: await getDownloadURL(snap.ref), path, w, h }
}

// 답에서 뺀 사진은 저장소에서도 지운다 (이미 없으면 그냥 넘어감)
export function deleteAnswerPhoto(photo) {
  if (!photo?.path) return Promise.resolve()
  return deleteObject(ref(getStorage(app), photo.path)).catch((e) => {
    if (e?.code !== 'storage/object-not-found') console.error('사진 지우기 실패', e)
  })
}
