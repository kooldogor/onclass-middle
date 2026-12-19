import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../../firebase.js'
import { useAuth } from '../../hooks/useAuth.jsx'
import { buildRecords, downloadRecordsXlsx, loadClassData } from '../../services/records.js'
import { Button, Card, PageHeader, Spinner } from '../../components/common/ui.jsx'

// 반별 누가기록: 이 반에서 연 모든 수업의 학생 활동을 학생별로 모아 보고 엑셀로 받는다
export default function Records() {
  const { classId } = useParams()
  const { user } = useAuth()
  const [klass, setKlass] = useState(null)
  const [records, setRecords] = useState(null)
  const [pick, setPick] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getDoc(doc(db, 'classes', classId)).then((d) => setKlass(d.exists() ? d.data() : { label: '학급' }))
    loadClassData(user.uid, classId)
      .then((data) => setRecords(buildRecords(data)))
      .catch((e) => {
        console.error(e)
        setError('기록을 불러오지 못했어요.')
      })
  }, [classId])

  if (error) return <p className="p-8 text-red-600">{error}</p>
  if (!records || !klass) return <Spinner label="수업 기록을 모으는 중…" />

  const student = pick && records.students.find((s) => s.key === pick)
  const timeline = student ? records.details.filter((d) => (d.studentNo ? `no:${d.studentNo}` : null) === student.key || (!d.studentNo && d.name === student.name)) : []

  return (
    <div className="space-y-6">
      <PageHeader title={`📒 ${klass.label} 참여 기록`} desc="이 학급에서 진행한 학생 활동을 한눈에 모아 봐요">
        <Link to="/t#classes" className="inline-flex min-h-[48px] items-center rounded-xl px-3 text-sm font-semibold text-slate-500 hover:bg-slate-100">
          다른 학급 보기
        </Link>
        <Button
          disabled={busy || !records.students.length}
          onClick={async () => {
            setBusy(true)
            try {
              await downloadRecordsXlsx(klass.label, records)
            } finally {
              setBusy(false)
            }
          }}
        >
          ⬇ 엑셀로 받기
        </Button>
      </PageHeader>
      <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
        수업 {records.lessons.length}회 · 학생 {records.students.length}명의 활동 기록입니다. 엑셀 파일에는 학생 개인정보가 들어 있으니 안전하게 관리하고 외부로 공유하지 마세요.
      </p>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              {['학년·반·번호', '이름', '참여 수업', '작성률', '메모', '발표', '퀴즈', '퀴즈 총점'].map((h) => (
                <th key={h} className="whitespace-nowrap px-3 py-2 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {records.students.map((s) => (
              <tr key={s.key} onClick={() => setPick(s.key)} className={`cursor-pointer border-t border-slate-100 hover:bg-cyan-50 ${pick === s.key ? 'bg-cyan-50' : ''}`}>
                <td className="px-3 py-2 tabular-nums">{s.studentNo}</td>
                <td className="px-3 py-2 font-semibold">{s.name}</td>
                <td className="px-3 py-2 tabular-nums">{s.lessons}</td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full bg-emerald-500" style={{ width: `${s.rate}%` }} />
                    </div>
                    <span className="tabular-nums">{s.rate}%</span>
                  </div>
                </td>
                <td className="px-3 py-2 tabular-nums">{s.memos}</td>
                <td className="px-3 py-2 tabular-nums">{s.spotlights}</td>
                <td className="px-3 py-2 tabular-nums">{s.quizCount ? `${s.quizCorrect}/${s.quizCount}` : '-'}</td>
                <td className="px-3 py-2 tabular-nums">{s.quizPoints || '-'}</td>
              </tr>
            ))}
            {!records.students.length && (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-slate-500">
                  이 강좌에서 진행한 수업이 아직 없어요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      {student && (
        <Card className="p-5">
          <div className="mb-3 flex items-baseline gap-3">
            <h2 className="text-xl font-bold">
              {student.studentNo} {student.name}
            </h2>
            <span className="text-sm text-slate-500">활동 {timeline.length}건 · 학생을 누르면 바뀝니다</span>
          </div>
          <ol className="space-y-2">
            {timeline.map((d, i) => (
              <li key={i} className="rounded-lg bg-slate-50 px-3 py-2">
                <div className="text-xs text-slate-500">
                  {d.date} · {d.lesson} · {d.activity} · {d.type}
                  {d.score !== '' && ` · ${d.score}점`}
                  {d.spotlighted && ' · 📺 발표'}
                </div>
                <div className="whitespace-pre-wrap text-slate-900">{d.answer}</div>
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  )
}
