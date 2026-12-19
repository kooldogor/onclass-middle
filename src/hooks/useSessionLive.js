import { useEffect, useMemo, useState } from 'react'
import { subscribeMembers, subscribeResponses, subscribeSession } from '../services/session.js'
import { subscribeGroupWork } from '../services/groupWork.js'
import { memberGroup, partSession, savedGroupOf } from '../lessons/lessonIndex.js'

// 교사 화면용: 세션 · 참여 학생 · 전체 응답을 실시간으로 구독
// session은 지금 차시(currentPart)의 모둠 설정으로 펼친 것 (이어붙인 자료마다 모둠 편성이 다를 수 있음 — partSession)
// 학생의 group은 그 편성의 '지금 모둠'으로 바꿔 준다 (수업 중 모둠을 끄거나 줄이면 0) — 저장된 번호는 savedGroup
export function useSessionLive(sessionId) {
  const [raw0, setSession] = useState(undefined)
  const session = useMemo(() => partSession(raw0), [raw0])
  const [raw, setMembers] = useState([])
  const [responses, setResponses] = useState({})
  useEffect(() => subscribeSession(sessionId, setSession), [sessionId])
  useEffect(() => subscribeMembers(sessionId, (list) => setMembers(list.sort((a, b) => String(a.studentNo).localeCompare(String(b.studentNo))))), [sessionId])
  useEffect(() => subscribeResponses(sessionId, setResponses), [sessionId])
  // 모둠 응답 (공동 서술형·모둠 슬라이드) { answers: {문서ID: …}, boards: {문서ID: …} }
  const [answers, setAnswers] = useState({})
  const [boards, setBoards] = useState({})
  useEffect(() => subscribeGroupWork(sessionId, 'groupAnswers', setAnswers), [sessionId])
  useEffect(() => subscribeGroupWork(sessionId, 'groupBoards', setBoards), [sessionId])
  const groupWork = useMemo(() => ({ answers, boards }), [answers, boards])
  const members = useMemo(() => raw.map((m) => ({ ...m, savedGroup: savedGroupOf(m, session), group: memberGroup(m, session) })), [raw, session])
  return { session, members, responses, groupWork }
}
