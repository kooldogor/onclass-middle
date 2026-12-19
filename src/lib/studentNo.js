// 중학교 학년·반·번호 형식 파싱 및 표시 유틸
// 지원 형식: 5자리(예: 20312 → 2학년 3반 12번) 또는 자유 문자열

export function parseMiddleStudentNo(raw) {
  const s = String(raw || '').trim()
  const m = s.match(/^([1-3])(\d{2})(\d{2})$/)
  if (!m) return null
  const grade = Number(m[1])
  const classNum = Number(m[2])
  const number = Number(m[3])
  if (classNum < 1 || number < 1) return null
  return { grade, classNum, number, code: s }
}

export function formatMiddleStudentNo(raw) {
  const parsed = parseMiddleStudentNo(raw)
  if (!parsed) return String(raw || '').trim()
  return `${parsed.grade}학년 ${parsed.classNum}반 ${parsed.number}번`
}

export function buildMiddleStudentNo(grade, classNum, number) {
  const g = String(Number(grade) || '').trim()
  const c = String(Number(classNum) || '').padStart(2, '0')
  const n = String(Number(number) || '').padStart(2, '0')
  if (!g || c === '00' || n === '00') return ''
  return `${g}${c}${n}`
}
