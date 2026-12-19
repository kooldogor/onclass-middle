# OnClass 중학 (온클)

중학교 수업 환경을 위해 [MLT(대학용 OnClass)](https://github.com/kooldogor/MLT) 구조를 기반으로 개편한 **실시간 쌍방향 수업 · 전자칠판 · 과제/수행평가 웹앱**입니다.

- **배포 주소**: https://onclass-middle.web.app
- **전자칠판 모드**: https://onclass-middle.web.app/board
- **미리보기**: https://onclass-middle.web.app/preview

## 주요 기능

| 영역 | 내용 |
|---|---|
| **전자칠판 필기 (`/board`)** | 열자마자 펜 도구가 활성화되어 교실 전자칠판에서 손가락·전자펜으로 바로 필기, 형광펜, 지우개, 도형, 레이저 포인터, 새 판(백지·줄·모눈·칠판) 추가, 손바닥 무시 및 브라우저 자동 저장 지원 |
| **수업 자료 제작 (`/t/lessons`)** | 캔바식 슬라이드 편집기, 수업 흐름 템플릿, AI 개요 변환, PPTX/PDF 가져오기, 수식(KaTeX/MathLive), 기본 중학교 샘플 수업(「기후 변화와 탄소 발자국 줄이기」) |
| **과제 · 수행평가 (`/t/assignments`, `/assignments`)** | 과제/수행평가/형성평가 생성·마감, 학생 제출·수정, 점수 및 성취도(A~E) 자동 계산, 빠른 피드백 칩, CSV 내보내기 |
| **학생 간편 입장 (`/`, `/join`)** | 참여 코드(`MID01`) + 학년·반·번호(5자리 예: `20312`) + 이름으로 간편 입장, Google/이메일 로그인 병행 |
| **로컬 체험 모드** | Firebase Auth/Firestore 설정 전에도 교사 대시보드·전자칠판·수업 자료 편집기·과제 채점을 바로 체험 가능 |

## 기술 스택

- **Frontend**: React 18, Vite 5, Tailwind CSS 3, React Router 6
- **UI · 도구**: `react-moveable`, `perfect-freehand`, `katex`, `mathlive`, `qrcode`, `jszip`, `pdfjs-dist`, `exceljs`
- **Backend**: Firebase (`onclass-middle`) — Authentication, Cloud Firestore, Hosting, Storage

## 로컬 실행 및 배포

```bash
npm install
npm run dev       # 개발 서버 (http://localhost:5180)
npm test          # Vitest 단위 테스트
npm run build     # 프로덕션 빌드 (dist/)
npx firebase-tools deploy --only hosting --project onclass-middle
```

## Firebase 콘솔 초기 설정 안내

배포 직후 실제 실시간 수업(다중 기기 연동)을 사용하려면 Firebase 콘솔(`https://console.firebase.google.com/project/onclass-middle/overview`)에서 아래 항목을 켜 주세요:

1. **Authentication** → Sign-in method에서 `Google` 및 `이메일/비밀번호` 사용 설정
2. **Firestore Database** → 데이터베이스 만들기 (`asia-northeast3` 서울 권장)
3. 보안 규칙·인덱스 배포:
   ```bash
   npx firebase-tools deploy --only firestore --project onclass-middle
   ```
