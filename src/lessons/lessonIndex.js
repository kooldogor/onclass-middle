// 수업 한 개에 대한 색인 — 활동·메모·제목·차시 시작 위치를 한곳에서 계산한다.
// 화면들(발표자·칠판·학생·모아보기)은 수업 내용을 직접 뒤지지 않고 이 색인만 쓴다.

const MEMO_PREFIX = 'memo_'
export const memoId = (slideId) => `${MEMO_PREFIX}${slideId}`
export const isMemoId = (id) => typeof id === 'string' && id.startsWith(MEMO_PREFIX)

export function isCover(slide) {
  return slide.kind === 'cover'
}

// 모둠 번호 표시 (0 = 모둠 없는 수업)
export const groupLabel = (g) => (g ? `${g}팀` : '')
// 세션의 모둠 번호 목록 (모둠 없는 수업은 빈 배열)
export const groupsOf = (session) => Array.from({ length: session?.groupCount || 0 }, (_, i) => i + 1)
// ── 이어붙인 자료(차시)마다 모둠 편성 ──
// 세션의 자료 순서 번호 = part (첫 자료 0). 자료를 붙일 때 '새로 편성'하면 session.parts[part] = { groupCount, reps, roleOverrides, versionOverrides, groupLocked }
// 그 자료부터 이 편성을 쓰고, 편성이 없는 자료는 앞 자료의 편성을 그대로 이어 쓴다. 첫 편성(0)은 예전처럼 세션 최상위 필드.
// 학생의 편성별 모둠: 0은 members.group, 그 밖은 members.groups[편성 번호]
export function groupPartOf(session, part = 0) {
  for (let k = Math.max(0, Number(part) || 0); k >= 1; k--) if (session?.parts?.[k]) return k
  return 0
}

// 그 자료(차시)에서 쓰는 모둠 설정을 세션 최상위로 펼친 세션 — 화면들은 이것을 받아 예전처럼 groupCount·reps 등을 읽는다
// groupPart = 실제 편성 번호 (쓰기 경로·학생 모둠 읽기에 씀)
export function partSession(session, part = session?.currentPart) {
  if (!session) return session
  const k = groupPartOf(session, part)
  if (!k) return session
  const p = session.parts[k]
  return { ...session, groupPart: k, groupCount: p.groupCount || 0, reps: p.reps || {}, roleOverrides: p.roleOverrides || {}, versionOverrides: p.versionOverrides || {}, groupLocked: Boolean(p.groupLocked) }
}

// 편성 k의 설정을 쓰는 필드 경로 (0은 최상위 — 예전 세션 그대로)
export const groupField = (session, name) => (session?.groupPart ? `parts.${session.groupPart}.${name}` : name)

// 학생이 그 편성에서 고른 모둠 번호 (저장된 값 그대로, 범위 확인 전)
export const savedGroupOf = (m, session) => Number(session?.groupPart ? m?.groups?.[session.groupPart] : m?.group) || 0

// 학생의 '지금 모둠' — 수업 중 모둠을 끄거나 줄여도 학생 문서의 group은 남겨 두고 세션 기준으로 읽는다
// (모둠 없는 수업이거나 1~groupCount 밖이면 0 = 모둠 없음·아직 안 고름). session은 partSession으로 펼친 것
export function memberGroup(m, session) {
  const n = session?.groupCount || 0
  const g = savedGroupOf(m, session)
  return g >= 1 && g <= n ? g : 0
}

// 모둠별 슬라이드: 버전 장 = 보통 슬라이드 + groupOf(기본 장 ID). 모둠 g는 versions[(g-1) % K]를 본다
export const isVersion = (slide) => Boolean(slide?.groupOf)
export const versionLabel = (i) => `${String.fromCharCode(65 + i)}안`
// 버전 i를 보는 모둠 번호들 (groupCount를 모르면 8모둠까지 기준) — 편집기처럼 세션이 없을 때의 기본 배정
export function groupsOfVersion(i, k, groupCount = 8) {
  const out = []
  for (let g = i + 1; g <= groupCount; g += k) out.push(g)
  return out
}

// 모둠 g가 보는 버전 번호: 교사가 발표자 화면에서 바꾼 배정(session.versionOverrides[기본 장 ID][g])이 먼저, 없으면 차례로 돌아가며
export function versionFor(baseId, k, group, session) {
  const o = session?.versionOverrides?.[baseId]?.[group]
  if (Number.isInteger(o) && o >= 0 && o < k) return o
  return group ? (group - 1) % k : 0
}

export function buildIndex(lesson) {
  const all = lesson?.slides || []
  // 진행 순서에는 기본 장만, 버전 장은 기본 장에 묶는다
  const slides = all.filter((s) => !isVersion(s))
  const versions = {}
  for (const s of all) if (isVersion(s)) (versions[s.groupOf] ??= []).push(s)
  const activities = {}
  const titles = {}
  const activityIds = []
  for (const s of all) {
    if (s.activity?.id && !activities[s.activity.id]) {
      activities[s.activity.id] = s.activity
      const base = isVersion(s) ? slides.find((b) => b.id === s.groupOf) : null
      const k = base ? 1 + (versions[s.groupOf] || []).indexOf(s) : 0
      titles[s.activity.id] = (s.title || base?.title || '(제목 없음)') + (base ? ` (${versionLabel(k)})` : versions[s.id] ? ` (${versionLabel(0)})` : '')
      activityIds.push(s.activity.id)
    }
  }
  // 버전 장 활동 → 그 모둠만 보는 활동 (누가기록 작성률에서 다른 모둠 버전은 빼기)
  const activityVersion = {}
  for (const [baseId, vs] of Object.entries(versions)) {
    const group = [slides.find((b) => b.id === baseId), ...vs].filter(Boolean)
    group.forEach((s, i) => s.activity?.id && (activityVersion[s.activity.id] = { baseId, i, k: group.length }))
  }
  const versionsOf = (slide) => (slide && versions[slide.id]?.length ? [slide, ...versions[slide.id]] : slide ? [slide] : [])
  const memoSlides = slides.filter((s) => !isCover(s))
  const memoIds = memoSlides.map((s) => memoId(s.id))
  for (const s of memoSlides) titles[memoId(s.id)] = `📝 ${s.title || '(제목 없음)'}`

  const getActivity = (id) => {
    if (activities[id]) return activities[id]
    if (isMemoId(id)) {
      const slide = slides.find((s) => memoId(s.id) === id)
      if (slide) return { id, type: 'short', memo: true, prompt: `📝 메모 — ${slide.title || ''}` }
    }
    return null
  }

  // 장마다 몇 번째 이어붙인 자료인지 (즉석 슬라이드는 앞 장을 따름)
  const parts = []
  slides.forEach((s, i) => parts.push(s.fromLessonNo ?? (i ? parts[i - 1] : 0)))

  // 차시별 첫 슬라이드 위치 (교사 홈의 '시작 위치')
  const periodStarts = {}
  slides.forEach((s, i) => {
    if (s.period != null && periodStarts[s.period] == null) periodStarts[s.period] = i
  })

  // 역할 카드(미션 활동에 들어 있음)
  const roles = slides.map((s) => s.activity).find((a) => a?.type === 'mission' && a.roles)?.roles || []

  return {
    lesson,
    slides,
    total: slides.length,
    activityIds,
    memoIds,
    allIds: [...activityIds, ...memoIds],
    getActivity,
    titleOf: (id) => titles[id] || id,
    periodStarts,
    roles,
    slideIndexOf: (id) => slides.findIndex((s) => s.id === id),
    partOf: (i) => parts[Math.min(Math.max(0, i), parts.length - 1)] ?? 0,
    // 활동이 들어 있는 자료 번호 (누가기록에서 그 차시의 모둠으로 판단)
    partOfActivity: (id) => {
      const s = all.find((x) => x.activity?.id === id || (isMemoId(id) && memoId(x.id) === id))
      const base = s && isVersion(s) ? slides.find((b) => b.id === s.groupOf) : s
      const i = base ? slides.indexOf(base) : -1
      return i >= 0 ? parts[i] : 0
    },
    versionsOf,
    // 이 모둠 학생에게 보이는 활동인가 (모둠별 버전이 아니면 늘 true, 모둠 없는 수업은 A안)
    canSee: (activityId, group, session) => {
      const v = activityVersion[activityId]
      return !v || v.i === versionFor(v.baseId, v.k, group, session)
    },
    // 이 모둠이 보는 버전 (모둠 없는 수업·버전 없는 장은 기본 장)
    slideForGroup: (slide, group, session) => {
      const vs = versionsOf(slide)
      return vs.length > 1 && group ? vs[versionFor(slide.id, vs.length, group, session)] : slide
    },
    // 수업 중 버전 i를 보는 모둠들 (교사가 바꾼 배정 반영)
    groupsSeeing: (slide, i, session) => {
      const k = versionsOf(slide).length
      return groupsOf(session).filter((g) => versionFor(slide.id, k, g, session) === i)
    },
    // 슬라이드가 '보여 줄 활동'(모둠 토론 슬라이드는 앞 활동을 보여 줌)
    shownActivityId: (slide) => slide?.showActivityId || slide?.activity?.id || null,
    usesRoles: (slide) =>
      Boolean(slide?.useRoles) || slide?.activity?.type === 'mission' || activities[slide?.showActivityId]?.type === 'mission',
  }
}

// 모둠 번호 → 역할 카드 (교사가 바꾼 역할이 있으면 그것)
export function roleForGroup(roles, group, overrides) {
  if (!roles?.length) return null
  if (overrides && overrides[group]) return roles.find((r) => r.id === overrides[group]) || roles[0]
  return roles[(Math.max(1, group) - 1) % roles.length]
}

// 세션이 가리키는 현재 슬라이드 위치 (슬라이드 ID를 우선해 수업 자료가 고쳐져도 같은 장을 가리킨다)
export function currentIndexOf(session, index) {
  if (session?.currentSlideId) {
    const i = index.slideIndexOf(session.currentSlideId)
    if (i >= 0) return i
  }
  return Math.min(Math.max(session?.currentSlide ?? 0, 0), Math.max(index.total - 1, 0))
}
