// 누가기록 집계 (순수 함수) — Firebase 없이 테스트할 수 있게 분리
import { buildIndex, isMemoId, partSession, savedGroupOf } from './lessonIndex.js'
import { boardElements, groupAnswerValue, groupDocId, isGroupScope } from './groupWork.js'
import { isAnswered, summarize } from '../lesson/tasks.js'
import { quizScore } from './quiz.js'

const TYPE_LABEL = {
  short: '서술', choice: '선택', order: '순서', decision: '의사결정',
  form: '서술(여러 칸)', poll: '투표', wordcloud: '단어 구름', board: '의견', scale: '척도', quiz: '퀴즈', memo: '메모',
}

const dateOf = (s) => s.createdAt?.toDate?.().toLocaleDateString('ko-KR') || ''

// 순수 함수: 불러온 데이터 → 학생별 요약·활동 상세 (테스트 가능)
export function buildRecords(classData) {
  const students = new Map()
  const details = []
  const lessons = []
  for (const { session, lesson, members, responses, groupWork } of classData) {
    if (!lesson) continue
    const index = buildIndex(lesson)
    const date = dateOf(session)
    // 자료를 이어붙인 수업은 제목을 이어서
    const title = session.lessonTitles?.length > 1 ? session.lessonTitles.filter(Boolean).join(' + ') : session.lessonTitle || lesson.title
    lessons.push({ date, title, joined: members.length, activities: index.activityIds.length, code: session.code })
    const spotlights = session.spotlightLog || []
    for (const m of members) {
      const key = m.studentNo ? `no:${m.studentNo}` : `uid:${m.uid}`
      if (!students.has(key)) students.set(key, { key, studentNo: m.studentNo || '', name: m.name, lessons: 0, answered: 0, possible: 0, memos: 0, quizPoints: 0, quizCorrect: 0, quizCount: 0, spotlights: 0, highlights: [] })
      const st = students.get(key)
      st.lessons++
      st.name = m.name || st.name
      const answers = responses[m.uid]?.answers || {}
      st.spotlights += spotlights.filter((x) => x.uid === m.uid).length
      for (const id of index.allIds) {
        const act = index.getActivity(id)
        const memo = isMemoId(id)
        // 그 활동이 있던 자료(차시)의 모둠 — 이어붙인 자료마다 모둠을 새로 짰을 수 있다
        const ps = partSession(session, index.partOfActivity(id))
        const group = savedGroupOf(m, ps)
        // 모둠 공동 답: 그 모둠 답에 한 번이라도 쓴 학생만 작성으로 (답 내용은 모둠 것)
        const gdoc = !memo && isGroupScope(act) ? groupWork?.answers?.[groupDocId(id, ps.groupPart, group)] : null
        const v = gdoc ? (gdoc.contrib?.[m.uid] ? groupAnswerValue(gdoc) : undefined) : answers[id]
        // 다른 모둠의 버전 활동은 이 학생에게 보이지 않았으니 작성률에서 뺀다
        if (!memo && !index.canSee(id, group, ps) && !isAnswered(act, v)) continue
        if (!memo) st.possible++
        if (!isAnswered(act, v)) continue
        let text = (gdoc ? '[팀] ' : '') + summarize(act, v)
        let score = ''
        if (act.type === 'quiz') {
          const r = quizScore(act, v, session.quizRuns?.[id])
          score = r.points
          st.quizPoints += r.points
          st.quizCount++
          if (r.correct) st.quizCorrect++
        }
        if (memo) st.memos++
        else st.answered++
        if (!memo && ['short', 'decision', 'form', 'board'].includes(act.type) && text.length > 20) st.highlights.push(`[${index.titleOf(id)}] ${text}`)
        details.push({
          date,
          lesson: title,
          studentNo: m.studentNo || '',
          name: m.name,
          group: group || '',
          activity: index.titleOf(id).replace(/^📝 /, ''),
          type: memo ? TYPE_LABEL.memo : TYPE_LABEL[act.type] || act.type,
          answer: text,
          score,
          spotlighted: spotlights.some((x) => x.uid === m.uid && x.taskId === id) ? '발표' : '',
        })
      }
      // 모둠 슬라이드: 이 학생이 넣은 요소 수 (같은 슬라이드·편성의 모든 모둠 문서에서 by.uid로 찾는다)
      for (const s of index.slides.filter((x) => x.groupBoard)) {
        const ps = partSession(session, index.partOf(index.slideIndexOf(s.id)))
        const mine = Object.entries(groupWork?.boards || {})
          .filter(([docId]) => docId.startsWith(`${s.id}|${ps.groupPart || 0}|`))
          .flatMap(([, b]) => boardElements(b))
          .filter((e) => e.by?.uid === m.uid)
        st.possible++
        if (!mine.length) continue
        st.answered++
        const kinds = { text: 0, photo: 0, link: 0 }
        mine.forEach((e) => kinds[e.kind || 'text']++)
        const text = `[팀 보드] ${[kinds.text && `글 ${kinds.text}`, kinds.photo && `사진 ${kinds.photo}`, kinds.link && `링크 ${kinds.link}`].filter(Boolean).join(' · ')} — ${mine
          .filter((e) => e.content?.text)
          .map((e) => e.content.text.replace(/\s+/g, ' '))
          .join(' / ')}`
        if (text.length > 30) st.highlights.push(`[${s.title || '팀 보드'}] ${text}`)
        details.push({ date, lesson: title, studentNo: m.studentNo || '', name: m.name, group: savedGroupOf(m, ps) || '', activity: s.title || '팀 보드', type: '팀 보드', answer: text, score: '', spotlighted: '' })
      }
    }
  }
  const list = [...students.values()].sort((a, b) => String(a.studentNo).localeCompare(String(b.studentNo), 'ko', { numeric: true }))
  for (const s of list) s.rate = s.possible ? Math.round((s.answered / s.possible) * 100) : 0
  return { students: list, details, lessons }
}

