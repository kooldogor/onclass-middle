# 쏙크라테스 (SoCreates) — 중학교 실시간 수업 · 전자칠판 · 과제/수행평가 웹앱

중학교 교실에서 **전자칠판 직접 필기**, 실시간 참여 활동, 수업 자료 제작, 과제·수행평가 채점 및 피드백, 수업 활동 기반 **태도 평가 및 생기부(NEIS 세특) 초안 작성**까지 하나로 지원하는 웹앱입니다.

## 스택 / 배포
- React 18 + Vite 5 + Tailwind CSS 3 + React Router 6 + qrcode + exceljs + katex/mathlive
- Firebase 프로젝트 `onclass-middle` (Auth: Google + Email/Password, Cloud Firestore, Hosting, Storage)
- 배포: `npm run build` → `npx -y firebase-tools@latest deploy --only hosting --project onclass-middle`
- URL: https://onclass-middle.web.app
- 테스트: `npm test` (Vitest 단위 테스트), `npm run test:rules` (에뮬레이터 규칙 테스트, Java 필요)

## 주요 구조
- **기본 샘플 수업**: 중학교 2학년 과학·사회 융합 「기후 변화와 탄소 발자국 줄이기」 (`src/lessons/builtin/middleClimate.js`)
- **전자칠판 모드 (`/board`)**: `src/pages/teacher/Smartboard.jsx` — 열자마자 펜 도구가 활성화되어 손가락·전자펜 필기, 형광펜, 지우개, 도형, 레이저 포인터, 새 판 추가, `localStorage` 자동 저장
- **과제·수행평가 (`/t/assignments`, `/assignments`)**: `src/pages/teacher/Assignments.jsx`, `src/pages/student/Assignments.jsx`, `src/services/assignments.js`
- **태도 평가·생기부 (`/t/records`)**: `src/pages/teacher/StudentRecords.jsx`, `src/lib/attitudeAndRecord.js` — 4영역 태도 평가(`상/중/하`), NEIS 바이트 계산(1,500B), 세특 초안 자동 생성, CSV 내보내기
- **학생 간편 입장 (`/`, `/join`, `/s/demo-mid01`)**: 참여 코드(`MID01`) + 학년·반·번호(5자리) + 이름 간편 입장 및 `src/pages/student/DemoLesson.jsx`
- **AI 수업 자료 안내서**: `src/lessons/aiGuide.js` — 쏙크라테스(SoCreates) 45분 차시 맞춤형 AI 프롬프트 및 JSON Schema

## Firestore
- `users/{uid}.role`: `student` → `teacher_pending`(교사 권한 요청) → `teacher`(관리자 승인)
- 전체 시스템 관리자 = `kooldogor@gmail.com` (`firestore.rules`의 `isAdmin()`과 `src/firebase.js`의 `SUPER_ADMIN_EMAIL`에 동일하게 고정)

## 규칙
- 한국어 중학교 수업 UI (`선생님/교사`, `학급(반·교과)`, `모둠`, `학년·반·번호`, `참여 기록`), 터치 버튼 최소 48px, 전자칠판·태블릿 친화적
- 평가 감시 기능(탭 이탈 감지 등)은 넣지 않는다
- 기능 변경 시 `src/lib/changelog.js`에 평이한 한국어로 기록한다
