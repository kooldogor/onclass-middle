// 모둠 응답 (수업 자료와 분리된 세션 하위 데이터)
//   sessions/{sid}/groupAnswers/{활동ID}|{편성}|{모둠}: 모둠 공동 서술형 — { parts: {uid: {name, value, at, first}}, contrib: {uid: {name, saves, len, at}}, (예전) value }
//   sessions/{sid}/groupBoards/{장ID}|{편성}|{모둠}:  모둠 슬라이드 — { elements: {요소ID: {...요소, by:{uid,name}, at, likes:{uid:true}}} }
// 편성 = 이어붙인 자료마다의 모둠 편성 번호(lessonIndex.partSession의 groupPart)
import { collection, deleteField, doc, FieldPath, increment, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase.js'
import { groupDocId } from '../lessons/groupWork.js'

export { groupDocId }

const col = (sessionId, name) => collection(db, 'sessions', sessionId, name)
const ref = (sessionId, name, id) => doc(db, 'sessions', sessionId, name, id)

// 교사 화면·칠판: 모둠 응답 전체 { 문서ID: 데이터 }
export function subscribeGroupWork(sessionId, name, cb) {
  return onSnapshot(col(sessionId, name), (snap) => {
    const map = {}
    snap.docs.forEach((d) => (map[d.id] = d.data()))
    cb(map)
  })
}

export function subscribeGroupDoc(sessionId, name, id, cb) {
  return onSnapshot(ref(sessionId, name, id), (snap) => cb(snap.exists() ? snap.data() : null))
}

// ── 모둠 공동 서술형: 모둠원이 동시에 각자 칸(parts.{uid})을 쓴다 ──
// mergeFields로 내 칸·내 작성 기록만 통째로 바꾼다 → 다른 모둠원 칸을 덮지 않고, 지운 내용도 제대로 지워진다
export function saveGroupPart(sessionId, id, me, meta, value, len, first) {
  const at = Date.now()
  return setDoc(
    ref(sessionId, 'groupAnswers', id),
    {
      ...meta,
      parts: { [me.uid]: { name: me.name, value, at, first: first || at } },
      contrib: { [me.uid]: { name: me.name, saves: increment(1), len, at } },
      updatedAt: serverTimestamp(),
    },
    { mergeFields: [...Object.keys(meta), new FieldPath('parts', me.uid), new FieldPath('contrib', me.uid), 'updatedAt'] },
  )
}

// ── 모둠 슬라이드: 요소 단위로 써서 모둠원이 동시에 넣어도 서로 덮지 않는다 ──
export function putBoardElement(sessionId, id, meta, element) {
  return setDoc(ref(sessionId, 'groupBoards', id), { ...meta, elements: { [element.id]: element }, updatedAt: serverTimestamp() }, { merge: true })
}

// 바뀐 값만 필드 단위로 (모둠원이 같은 요소를 동시에 옮기고 고쳐도 서로 덮지 않게)
// patch: { x, y, w, h, 'content.text': …, 'style.fontSize': …, 'likes.{uid}': true | null }
export function patchBoardElement(sessionId, id, elementId, patch) {
  const args = []
  for (const [k, v] of Object.entries(patch)) args.push(new FieldPath('elements', elementId, ...k.split('.')), v === null ? deleteField() : v)
  args.push('updatedAt', serverTimestamp())
  return updateDoc(ref(sessionId, 'groupBoards', id), ...args)
}

export function removeBoardElement(sessionId, id, elementId) {
  return updateDoc(ref(sessionId, 'groupBoards', id), new FieldPath('elements', elementId), deleteField())
}
