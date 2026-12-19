// 커밋 전에 스테이징된 파일에서 비밀 정보를 찾는다 (.githooks/pre-commit에서 실행)
// 걸리면 커밋을 막는다. 정말 괜찮은 경우에만 `git commit --no-verify`로 넘긴다.
import { execFileSync } from 'node:child_process'

// Firebase 웹 API 키(AIza…)는 브라우저에 공개되는 값이라 src/firebase.js에서는 허용한다
const ALLOW_WEB_API_KEY = new Set(['src/firebase.js'])

const PATTERNS = [
  ['개인 키', /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['서비스 계정 키', /"private_key"\s*:|"type"\s*:\s*"service_account"/],
  ['OAuth 클라이언트 비밀', /client_secret|GOCSPX-[A-Za-z0-9_-]{10,}/],
  ['GitHub 토큰', /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}/],
  ['AWS 키', /AKIA[0-9A-Z]{16}/],
  ['Slack 토큰', /xox[abpr]-[A-Za-z0-9-]{10,}/],
  ['OpenAI·Anthropic 키', /\bsk-(ant-)?[A-Za-z0-9_-]{20,}/],
  ['Google API 키', /AIza[0-9A-Za-z_-]{35}/],
]
const BLOCKED_NAMES = [/(^|\/)\.env(\.|$)(?!example)/, /service-?account.*\.json$/i, /firebase-adminsdk.*\.json$/i, /\.(pem|key|p12|pfx)$/i, /\.secret\.local$/]

// -z: 한글 등 비ASCII 파일 이름을 따옴표·이스케이프 없이 그대로 받는다
const files = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACM', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean)

const problems = []
for (const file of files) {
  if (BLOCKED_NAMES.some((re) => re.test(file))) {
    problems.push(`${file}: 비밀 정보 파일로 보이는 이름`)
    continue
  }
  // 검사기 자신은 패턴 문자열을 담고 있어 내용 검사에서 뺀다
  if (file === 'scripts/check-secrets.mjs' || file === 'package-lock.json' || file.endsWith('.png') || file.endsWith('.jpg')) continue
  let text
  try {
    text = execFileSync('git', ['show', `:${file}`], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
  } catch {
    // 읽지 못한 파일은 조용히 넘기지 않고 커밋을 막는다
    problems.push(`${file}: 내용을 읽지 못해 검사할 수 없음`)
    continue
  }
  for (const [label, re] of PATTERNS) {
    if (label === 'Google API 키' && ALLOW_WEB_API_KEY.has(file)) continue
    if (re.test(text)) problems.push(`${file}: ${label}`)
  }
}

if (problems.length) {
  console.error('\n⛔ 커밋 중단 — 비밀 정보로 보이는 내용이 있습니다:')
  for (const p of problems) console.error('  - ' + p)
  console.error('\n비밀 값은 .env 파일이나 Firebase Secret Manager(functions:secrets:set)에 두세요.')
  console.error('오탐이 확실할 때만 `git commit --no-verify`로 넘기세요.\n')
  process.exit(1)
}
