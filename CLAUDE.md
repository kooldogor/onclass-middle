# OnClass (온클) — 대학 문헌정보학 실시간 수업 웹앱

교수자가 캔바처럼 수업 자료를 만들고, 강의실에서는 **교수자 노트북(발표자 화면) ↔ 프로젝터 전용 화면 ↔ 아이패드/갤럭시 탭(판서·레이저 포인터·발표자 노트)** 3개 화면을 실시간 연동해 진행하며, 수업 후 강좌별 참여 기록을 엑셀로 내려받는 웹앱입니다. 기본 내장 수업으로 문헌정보학 「메타데이터와 시맨틱 웹 개론」(`src/lessons/builtin/semanticWeb.js`)이 들어 있습니다.

## 스택 / 배포
- React 18 + Vite 5 + Tailwind CSS 3 + React Router 6 + qrcode + exceljs + katex/mathlive
- Firebase 프로젝트 `hyun-sem-classroom` (Auth: Google + Email/Password, Cloud Firestore `asia-northeast3`, Hosting, Storage)
- 배포: `npm run build` → `npx -y firebase-tools@latest deploy --only hosting --project hyun-sem-classroom`
- URL: https://hyun-sem-classroom.web.app
- 테스트: `npm test` (Vitest 단위 테스트 16개 스위트), `npm run test:rules` (에뮬레이터 규칙 테스트, Java 필요)

## 구조
- **수업 = 데이터**: `lessons/{id}`(+`slides/{slideId}`) 또는 기본 내장 수업(`src/lessons/builtin/semanticWeb.js`). 슬라이드 = 캔버스 요소(1600×900) + 활동 0~1개(학생 입력)
- `src/lessons/` — `model`(요소·슬라이드), `lessonIndex`(활동·메모·차시·역할 색인), `activityCatalog`(편집기 활동 유형), `layouts`, `quiz`(점수·순위), `records`(참여 기록 집계), `recipes`(수업 흐름 템플릿), `outline`·`aiGuide`(AI 개요 변환)
- `src/components/canvas/` — `SlideCanvas`(요소 렌더), `results`·`liveResults`(실시간 결과 위젯: 작성 현황·집계·투표·단어 구름·의견 보드·척도·퀴즈)
- `src/pages/teacher/editor/` — 캔바식 편집기(`react-moveable`), `Library`(자료실), `Records`(강좌별 참여 기록·exceljs)
- **3화면 실시간 연동 (`Presenter.jsx` ↔ `Screen.jsx` ↔ `Pen.jsx`)**:
  - `Screen.jsx` 모드: `?mode=projector`(도구 막대·노트 없는 순수 프로젝터 출력), `?mode=tablet`(Apple Pencil/S펜 판서 + `🔴` 레이저 포인터 + `📝` 태블릿 전용 발표자 노트), 기본(`board`)
  - 같은 기기 창은 `BroadcastChannel`로 즉시 동기화하고, 다른 기기 간(태블릿 ↔ 프로젝터 ↔ 노트북)은 Firestore `sessions/{id}`의 `currentSlide`, `spotlight`, `pointer`(85ms 스로틀), `videoCmd`, `ink/{slideId}`, `live/{slideId}`로 실시간 동기화
  - `src/components/ink/LaserOverlay.jsx` — 1600×900 무대 좌표 기반 `LaserDot` 및 스타일러스/터치 입력용 `LaserSurface`
- **수식**: `components/math/MathComposerDialog.jsx`(MathLive) + KaTeX(`lib/math.js`), `richText.js` 정화
- **미디어**: 유튜브 요소(`video`, `lib/youtube.js`) — 프로젝터/스크린에서만 iframe 재생, 발표자 미리보기의 ▶/⏸ 버튼이 `BroadcastChannel` + Firestore `videoCmd`로 원격 제어. GIF는 원본 유지 + 클릭 일시정지
- **가져오기**: `lib/importPptx.js`(jszip) · `lib/importPdf.js`(pdf.js) — `ImportSheet`에서 동적 import
- **팀 편성 및 팀 활동**: 이어붙인 자료(part)마다 `session.parts[part]`에 팀 수·대표·역할·버전 배정 저장, `lessons/grouping.js`(이전 참여도 기반 자동 편성), `services/groupWork.js`(팀 공동 서술형 + 팀 보드 포스트잇 슬라이드)
- **학생 필기**: `components/notes/StudentNotebook.jsx` (`sessions/{id}/notes/{uid}__{slideId}`), 교수자가 ✍️ 버튼으로 프로젝터에 띄우기 가능
- **개발용 라우트**: `/preview`(로그인 없이 슬라이드·학생 미리보기), `/dev/home`, `/dev/editor`, `/dev/live`, `/dev/pen`(`?mode=tablet` / `?mode=projector` / `?student=1`), `/dev/notes`

## Firestore
- `users/{uid}.role`: `student` → `teacher_pending`(교수자 권한 요청) → `teacher`(관리자 승인)
- 전체 시스템 관리자 = `kooldogor@gmail.com` (`firestore.rules`의 `isAdmin()`과 `src/firebase.js`의 `SUPER_ADMIN_EMAIL`에 동일하게 고정 — 변경 시 두 곳 함께 수정)
- `lessons/{id}`(+slides) · `classes/{id}` · `sessions/{id}`(lessonId·classId·currentSlideId·pointer·videoCmd·quiz·quizRuns·spotlightLog) · `members/{uid}` · `responses/{uid}`
- 규칙: `firestore.rules` — 학생은 본인 문서와 참여 세션만, 교수자는 본인 세션 전체, 관리자는 전체 읽기/승인

## 규칙
- 한국어 대학 수업 UI (`교수자`, `강좌/분반`, `팀`, `참여 기록`), 터치 버튼 최소 48px, iPad(Safari + Apple Pencil) · Galaxy Tab(Chrome + S펜) 친화적
- 평가 감시 기능(탭 이탈 감지 등)은 넣지 않는다
- Firebase 웹 키는 커밋해도 됨(보안은 `firestore.rules`로 통제)
- 기능 변경 시 `src/lib/changelog.js`(교수자 홈 '🆕 업데이트 소식')에 평이한 한국어로 기록한다
