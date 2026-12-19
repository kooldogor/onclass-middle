# OnClass (온클)

성균관대학교 문헌정보학(메타데이터 · 시맨틱 웹 · 온톨로지) 대학 강의를 위해 만든 **실시간 쌍방향 수업 웹앱**입니다.

교수자는 **노트북(발표자 화면) · 강의실 프로젝터 · 아이패드/갤럭시 탭** 3개 화면을 실시간으로 연동해 강의하고, 학생은 성균관대 Google 계정(`@g.skku.edu`)으로 참여해 퀴즈·투표·팀 보드·슬라이드 필기·메모 활동에 실시간으로 참여합니다.

- **배포 주소**: https://hyun-sem-classroom.web.app
- **미리보기 (로그인 없이, 저장 안 됨)**: https://hyun-sem-classroom.web.app/preview

---

## 주요 기능

| 대상 | 기능 |
|---|---|
| **3화면 실시간 연동** | **교수자 화면(노트북) ↔ 프로젝터 전용 화면 ↔ 아이패드(Apple Pencil) · 갤럭시 탭(S펜)** 간 슬라이드 이동, 펜 판서, **🔴 실시간 레이저 포인터**, **학생 응답 띄우기**, **유튜브 재생/정지**를 실시간 동기화합니다 |
| **프로젝터 전용 모드** | `?mode=projector` — 도구 막대·발표자 노트 없이 순수 16:9 슬라이드, 태블릿 판서, 레이저 포인터, 실시간 학생 응답만 깔끔하게 송출합니다 |
| **태블릿 판서 · 리모컨** | `?pen=1&mode=tablet` — Apple Pencil · S펜 손바닥 무시(Palm Rejection), 펜·형광펜·지우개, **🔴 레이저 포인터(`L`)**, **📝 태블릿 전용 발표자 노트**(프로젝터 비노출), 즉석 새 판·즉석 질문 전송을 지원합니다 |
| **교수자 발표자 화면** | 현재·다음 슬라이드, 발표자 노트, 학생 화면 미리보기, 팀별 응답 관리, 학생 답·필기 프로젝터 띄우기, 팀 대표 지정, 📡 기기 연동 QR 허브 |
| **실시간 참여 활동** | 투표(실시간 막대), 단어 구름, 의견 보드(포스트잇), 척도, 카훗형 시간 점수 퀴즈, 선택형, 순서 맞추기, 서술형(서식·사진·링크 첨부), 의사결정 집계, **팀 공동 서술형 · 팀 보드 슬라이드**, 슬라이드별 필기·메모 |
| **캔바식 자료 편집기** | 자유 배치(끌기·크기·회전·정렬선), 서식·수식(KaTeX/MathLive), 도형·이미지·GIF·유튜브, PPTX/PDF 가져오기, AI 수업 자료 자동 생성, 레시피 마법사, 7가지 테마 |
| **강좌별 참여 기록** | 강좌/분반별 학생 참여 타임라인, 응답 모아보기·인쇄·CSV 및 엑셀(`.xlsx`) 내보내기 |
| **인증 · 권한** | **Google 계정 로그인(`@g.skku.edu` 권장)** 및 이메일/비밀번호 로그인 지원, 시스템 관리자 고정(`kooldogor@gmail.com`), 교수자 권한 요청 → 관리자 승인 |

---

## 기본 내장 수업 자료

기본 샘플 수업으로 **문헌정보학 1주차 「메타데이터와 시맨틱 웹 개론」** (`src/lessons/builtin/semanticWeb.js`)이 들어 있습니다.

- 표지(참여 QR) → 메타데이터 생각 열기(단어 구름) → 메타데이터 3유형(기술·구조·관리) → Dublin Core 핵심 요소 확인(선택형) → 시맨틱 웹과 RDF 트리플(주어-술어-목적어) → RDF 트리플 직접 작성(팀 토론·서술형) → 정리 및 성찰

---

## 기술 스택

- **Frontend**: React 18, Vite 5, Tailwind CSS 3, React Router 6
- **UI · 편집기**: `react-moveable`, `perfect-freehand`, `katex`, `mathlive`, `qrcode`, `jszip`, `pdfjs-dist`, `exceljs`
- **Backend**: Firebase (`hyun-sem-classroom`) — Authentication (Google + Email/Password), Cloud Firestore (`asia-northeast3` 서울), Hosting, Storage
- **Test**: Vitest, `@firebase/rules-unit-testing`

---

## 폴더 구조

```text
src/
  components/
    canvas/      1600×900 슬라이드 캔버스, 판서 레이어, 실시간 결과 위젯
    groupwork/   팀 공동 서술형, 팀 보드 슬라이드
    ink/         스타일러스 판서 입력층(DrawSurface), 실시간 레이저 포인터(LaserOverlay)
    math/        KaTeX · MathLive 수식 편집기
    notes/       학생 전체화면 슬라이드 필기장
    slides/      무대(ScaledStage), 스포트라이트, QR, 학생 슬라이드
    tasks/       활동 입력·보기 컴포넌트
    teacher/     교수자 셸, 수업 설정·팀 편성·AI 자료 생성·PPT/PDF 가져오기 시트
  hooks/         인증, 세션 실시간 구독, BroadcastChannel 동기화, 자동 저장
  lesson/        과제 응답 판정·요약(tasks.js)
  lessons/       슬라이드 모델·색인·테마·레이아웃·레시피·AI 개요 변환·기본 수업(builtin/)
  pages/
    admin/       교수자 권한 승인 관리
    student/     학생 참여(Join), 실시간 수업 화면(Lesson)
    teacher/     교수자 홈, 발표자 화면(Presenter), 프로젝터/태블릿(Screen·Pen), 자료실, 편집기, 모아보기, 참여 기록
  services/      Firebase Auth · Firestore · Storage 연동
tests/           단위 테스트 및 보안 규칙 테스트
```

---

## 시작하기

```bash
npm install          # 의존성 설치 및 pre-commit 시크릿 검사 훅 연결
npm run dev          # 로컬 개발 서버 (http://localhost:5180)
npm test             # 단위 테스트 (Vitest)
npm run test:rules   # Firestore / Storage 보안 규칙 테스트 (Java 필요)
npm run build        # 프로덕션 빌드 (dist/)
npm run check:secrets # 민감 정보(키/토큰) 포함 여부 점검
```

### Firebase 배포

```bash
npm run build
npx -y firebase-tools@latest deploy --only hosting --project hyun-sem-classroom
```

보안 규칙·인덱스 배포:

```bash
npx -y firebase-tools@latest deploy --only firestore --project hyun-sem-classroom
```

---

## Firebase 구성 및 보안 원칙

- **Firebase 프로젝트**: `hyun-sem-classroom` (`https://hyun-sem-classroom.web.app`)
- **인증 방식**: Google 로그인(기본) + 이메일/비밀번호 로그인(보조)
- **권한 구조 (`users/{uid}.role`)**: `student` → `teacher_pending`(교수자 권한 요청) → `teacher`(관리자 승인). 전체 시스템 관리자는 `src/firebase.js`의 `SUPER_ADMIN_EMAIL`과 `firestore.rules`의 `isAdmin()`에 동일하게 고정되어 있습니다.
- **데이터 보안**: 브라우저용 Firebase 웹 설정(`src/firebase.js`)은 공개되어도 안전하며, 실제 데이터 접근은 `firestore.rules`로 통제합니다(학생은 본인 문서와 참여 세션만, 교수자는 본인 강좌·수업만 접근).
- **절대 커밋 금지**: 서비스 계정 키(`*-firebase-adminsdk-*.json`), `.env*`, 학생 응답 내보내기 파일(`.xlsx`, `*_응답.csv`). 커밋 전 `scripts/check-secrets.mjs`로 자동 검사합니다.

---

## 관련 문서

- [`수업운영안내.md`](./수업운영안내.md): 교수자용 강의실 운영 안내 (3화면 연동, 단축키, 팀 편성, 자료 편집)
- [`CLAUDE.md`](./CLAUDE.md): 프로젝트 아키텍처와 개발 규칙 요약
