// 이메일 아이디 앞 9자리가 '입학연도 4자리 + 학번 5자리' 형식이면 학번을 자동 추출한다
export function parseStudentEmail(email) {
  const local = (email || '').split('@')[0]
  const m = local.match(/^(\d{4})(\d{5})$/)
  if (!m) return null
  return { year: m[1], studentNo: m[2] }
}
