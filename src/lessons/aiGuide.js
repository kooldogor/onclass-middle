// 🤖 AI로 수업 자료 만들기 — 선생님이 쓰는 AI(ChatGPT·Claude·Gemini …)에 건네는 안내서와 JSON Schema
// 형식은 outline.js가 읽는 그대로 (예시 개요는 테스트로 변환을 확인한다)
import { ACTIVITY_TYPES, LAYOUTS, OUTLINE_FORMAT } from './outline.js'

// 예시 그림 — AI가 이런 정도의 SVG를 직접 그리게 한다 (viewBox 1440×620, 큰 글씨, 단순한 도형과 화살표)
const EXAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 620" font-family="sans-serif">
<defs><marker id="a" markerUnits="userSpaceOnUse" markerWidth="28" markerHeight="28" refX="24" refY="14" orient="auto"><path d="M0,0 L28,14 L0,28 z" fill="#065f46"/></marker></defs>
<rect x="70" y="200" width="340" height="160" rx="28" fill="#ecfdf5" stroke="#059669" stroke-width="6"/>
<text x="240" y="268" font-size="34" font-weight="bold" text-anchor="middle" fill="#065f46">일상 활동</text>
<text x="240" y="318" font-size="26" text-anchor="middle" fill="#334155">전기 · 교통 · 식생활</text>
<line x1="410" y1="280" x2="530" y2="280" stroke="#065f46" stroke-width="6" marker-end="url(#a)"/>
<rect x="550" y="200" width="340" height="160" rx="28" fill="#eff6ff" stroke="#0284c7" stroke-width="6"/>
<text x="720" y="268" font-size="34" font-weight="bold" text-anchor="middle" fill="#0369a1">온실가스 배출</text>
<text x="720" y="318" font-size="26" text-anchor="middle" fill="#334155">탄소 발자국 증가</text>
<line x1="890" y1="280" x2="1010" y2="280" stroke="#065f46" stroke-width="6" marker-end="url(#a)"/>
<rect x="1030" y="200" width="340" height="160" rx="28" fill="#fff7ed" stroke="#ea580c" stroke-width="6"/>
<text x="1200" y="268" font-size="34" font-weight="bold" text-anchor="middle" fill="#c2410c">실천 줄이기</text>
<text x="1200" y="318" font-size="26" text-anchor="middle" fill="#334155">절전 · 도보 · 텀블러</text>
</svg>`

// 짧은 완전한 예시 (중학교 수업용 — AI가 모양을 그대로 따라 하게)
export const EXAMPLE_OUTLINE = {
  format: OUTLINE_FORMAT,
  version: 1,
  title: '기후 변화와 탄소 발자국 줄이기',
  subject: '과학',
  grade: '중학교 2학년',
  unit: '환경과 지속가능한 미래',
  slides: [
    { layout: 'cover', title: '기후 변화와 탄소 발자국 줄이기', subtitle: '중학교 2학년 과학 · 환경과 지속가능한 미래', period: 1, notes: '참여 QR로 들어오는 동안 오늘 학습 주제를 안내한다.' },
    { layout: 'activity', title: '생각 열기', activity: { type: 'poll', prompt: '학교에서 가장 먼저 줄여 보고 싶은 탄소 배출 활동은?', options: ['빈 교실 불 켜두기', '일회용 컵 사용', '급식 잔반 남기기', '에어컨 과도 가동'] }, notes: '학생들의 일상 경험과 연결해 흥미를 이끈다.' },
    { layout: 'formula', title: '간단한 감축량 계산', formula: String.raw`$\text{학급 절감량} = \text{1인당 절감량} \times 30\text{명}$`, caption: '작은 습관도 학급 전체가 함께하면 큰 효과가 된다', bullets: ['1인당 효과는 작아 보여도 1년이면 수천 배로 누적', '학급 공동 목표 설정이 중요'], notes: '학생들이 직접 숫자를 대입해 보도록 유도한다.' },
    {
      layout: 'figure',
      title: '탄소 발자국의 흐름',
      svg: EXAMPLE_SVG,
      caption: '일상 활동에서 나온 온실가스를 줄이는 실천 흐름도',
      notes: '세 단계를 전자칠판에 밑줄 그으며 설명한다.',
    },
    { layout: 'table', title: '일상 영역별 실천 방법 비교', header: ['영역', '배출 사례', '실천 방법'], rows: [['전기·냉난방', '대기전력, 빈 교실 조명', '멀티탭 끄기, 소등'], ['교통·이동', '단거리 자가용 이용', '도보, 자전거, 버스'], ['식생활·소비', '일회용품, 잔반 증가', '텀블러, 잔반 줄이기']], caption: '우리 반에서 바로 실천할 수 있는 방법을 고른다', notes: '가장 쉬운 방법과 어려운 방법을 비교한다.' },
    { layout: 'activity', title: '확인 퀴즈', activity: { type: 'quiz', prompt: '제품의 생산·사용·폐기 과정에서 발생하는 온실가스 총량을 뜻하는 말은?', options: ['산성비', '탄소 발자국', '오존층', '미세먼지'], answer: 2 }, notes: '해설: 탄소 발자국은 일상 활동이 지구에 남기는 온실가스 흔적이다.' },
    {
      layout: 'activity',
      title: '모둠 의사결정',
      intro: '우리 학교에서 한 달 동안 진행할 탄소 줄이기 캠페인을 정하는 상황입니다.',
      activity: {
        type: 'decision',
        prompt: '가장 먼저 추진할 캠페인을 고르고 이유를 적어 보세요.',
        question: '어느 캠페인을 먼저 시작할까요?',
        options: [
          { label: '빈 교실 소등 지킴이', desc: '쉽고 즉시 전기 절약 가능' },
          { label: '개인 텀블러 챌린지', desc: '일회용 컵 쓰레기를 크게 줄임' },
          { label: '급식 잔반 제로 주간', desc: '음식물 쓰레기와 온실가스 감축' },
        ],
        reasonLabel: '근거: 선택한 이유와 기대 효과',
        counterLabel: '예상되는 어려움과 해결 방법',
      },
      notes: '전자칠판에 학급 전체 결정 집계가 실시간으로 뜬다. 소수 의견도 함께 들어 본다.',
    },
    { layout: 'activity', title: '모둠 정리', activity: { type: 'short', prompt: '오늘 배운 내용을 바탕으로 우리 모둠의 탄소 줄이기 약속을 한 문장으로 적어 보세요.', group: true }, notes: '모둠 공동 답을 두세 모둠 칠판에 띄워 비교한다.' },
    { layout: 'statement', text: '작은 습관 하나가,\n우리의 미래를 바꿉니다.', sub: '다음 시간: 재생 에너지와 지속가능한 학교' },
  ],
}

const LAYOUT_DOC = `
| layout | 쓰는 필드 | 쓰임 |
|---|---|---|
| cover | title, subtitle | 첫 장(참여 QR 자동). 수업마다 한 번 |
| bullets | title, bullets[] (최대 6개, 한 줄 40자 이내) | 학습 목표·요점 |
| cards | title, cards[{head, body}] (2~6개, body 80자 이내) | 비교·개념 묶음·사례 |
| formula | title, formula, caption, bullets[] (선택, 최대 4) | 공식·핵심 정의 한 줄을 크게 |
| table | title, header[] (최대 5열), rows[][] (최대 6줄), caption (선택) | 비교표·자료표 |
| figure | title, svg (직접 그린 SVG 코드), caption (선택), bullets[] (선택, 최대 5 — 있으면 그림 왼쪽·설명 오른쪽) | **그림·도식·개념도·흐름도** |
| statement | text, sub (선택) | 핵심 문장·마무리 (강조 배경) |
| image | title, caption, imagePrompt (그림 생성 AI용 영어/한국어 프롬프트) | 실제 사진이 꼭 필요할 때만. 도식·그래프는 figure(SVG)로 직접 그릴 것 |
| video | title, youtube (유튜브 주소), start·end (선택, 초 — 이 구간만 재생), caption (선택) | 영상 (칠판에서만 재생, 학생은 썸네일). 실제 주소를 모르면 쓰지 말 것 |
| activity | title, intro (선택), activity | 학생 활동 + 전자칠판 실시간 결과 |
| groupBoard | title, instruction, columns[] (선택, 최대 6) | 모둠 보드 슬라이드: 모둠원이 포스트잇·사진으로 함께 꾸밈 (columns = 분류 칸 머리) |

모든 장 공통(선택): kicker(장 위 작은 구간 표시, 예: "도입 · 0~5분"), notes(발표자 노트: 발문·정답·해설·시간·유의점), period(차시 번호 — 차시가 시작하는 장에만)`

const ACTIVITY_DOC = `
| activity.type | 필드 | 전자칠판 결과 |
|---|---|---|
| poll | prompt, options[] (2~8), multiple (선택, 여러 개 고르기) | 실시간 막대 |
| quiz | prompt, options[] (2~4), answer (정답 보기 번호 1~4), timeLimit (초, 선택) | 퀴즈·점수·순위 |
| choice | prompt, options[], answer[] (정답 번호 목록) | 선택 집계 |
| decision | prompt, question, options[] (2~8, 글 또는 {label, desc}), reasonLabel·counterLabel (선택), reasonPlaceholder·counterPlaceholder (선택) | **근거 있는 결정** — 선택 + 근거 + 보완 생각, 전자칠판에 전체 결정 집계 |
| order | prompt, cards[] (정답 순서대로 — 학생에게는 섞여서 보임) | 순서 맞추기 |
| short | prompt, placeholder (선택), group (선택, true면 모둠 공동 답) | 답 모음 카드 |
| form | prompt, fields[] (칸 이름, 최대 6), group (선택) | 답 모음 카드 |
| board | prompt | 포스트잇 의견 보드 |
| wordcloud | prompt | 단어 구름 |
| scale | prompt, minLabel, maxLabel | 1~5점 분포 |`

// AI에게 붙여넣을 안내서 (한국어 중학교 프롬프트)
export function buildAiGuide() {
  return `# 쏙크라테스(SoCreates) 수업 자료 만들기 안내서 (AI용)

당신은 대한민국 중학교 수업을 돕는 수업 설계 도우미입니다. 아래 형식에 맞춰 **쏙크라테스(SoCreates)**(교실 전자칠판 + 학생 태블릿·스마트폰·노트북 쌍방향 중학교 수업 앱)에 바로 올릴 수 있는 수업 자료를 JSON으로 만듭니다.
선생님이 이 안내서 아래(또는 첨부 파일)에 수업 내용(교과·학년·단원, 교과서 내용, 학습 목표, 참고자료 등)을 줍니다.

## 출력 규칙 (반드시 지킬 것)
1. **\`\`\`json 코드 블록 하나만** 출력합니다. 설명이 필요하면 코드 블록 뒤에 짧게만.
2. 최상위: \`"format": "${OUTLINE_FORMAT}"\`, \`"version": 1\`, title, subject, grade, unit, slides[].
3. 좌표·색·글꼴은 쓰지 않습니다. 장마다 **layout 이름과 글**만 씁니다 (배치는 앱이 함).
4. 중학교 한 차시(45분)는 **10~18장**, 학생 활동은 **4~6개**를 수업 흐름(도입–전개–정리)에 고루 넣습니다. 설명만 하는 장이 3~4장 넘게 이어지지 않게 합니다.
5. **중학생 눈높이**에 맞춰 쉽고 명확한 용어와 짧은 문장을 씁니다. 자세한 설명·발문·정답·해설·판서 팁·시간 배분은 **notes**에 씁니다.
6. 간단한 표기는 유니코드로 쓰고, 수학·과학 공식처럼 복잡한 식은 화면 글(title·bullets·cards·formula·caption·표 칸) 안에 **\`$LaTeX$\`** 로 씁니다 — 전자칠판에서 수식으로 그려집니다. JSON 문자열이므로 **역슬래시는 두 번** 씁니다. 활동(activity)의 글과 notes에는 LaTeX를 쓰지 말고 일반 텍스트·유니코드로 씁니다.
7. 퀴즈 answer는 **정답 보기의 번호(1부터)** 입니다. 오답 보기는 중학생이 흔히 헷갈리는 개념으로 만듭니다.
8. 교과 사실과 용어는 선생님이 준 내용 및 중학교 교육과정 수준에 맞춥니다. 없는 유튜브 주소는 만들지 않습니다.
9. 문자열 안 줄바꿈은 \\n, 큰따옴표는 \\" 로 씁니다 (JSON 문법).

## layout (장의 모양)
${LAYOUT_DOC}

## 그림 그리기 (figure의 svg) — 당신이 직접 SVG 코드로 그립니다
- \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 620" font-family="sans-serif">\` 로 시작합니다 (bullets가 있으면 viewBox="0 0 920 570").
- 교실 전자칠판에서 뒷자리 학생까지 잘 읽히게 글자는 **font-size 28 이상**, 선 굵기 4~8, 도형은 단순하고 크게. 한국어와 기호를 그대로 씁니다.
- 색은 6개 이내: 진초록 #065f46, 에메랄드 #059669, 스카이 #0284c7, 강조 #ea580c, 보라 #7c3aed, 연한 바탕 #ecfdf5 / #f1f5f9.
- 화살표는 \`<defs><marker>\`로 만들어 \`marker-end\`로 씁니다. 머리가 선 굵기만큼 커지지 않게 **\`markerUnits="userSpaceOnUse"\`, 크기 24~32**로 씁니다 (예시 그림처럼). 색이 다른 화살표는 marker를 색마다 따로 만듭니다.
- 쓰지 말 것: \`<image>\`·외부 링크·외부 글꼴·\`<script>\`·\`<foreignObject>\`·애니메이션. 코드는 15KB 이내.
- JSON 문자열 안이므로 큰따옴표는 \\" 로, 줄바꿈은 없애거나 \\n 으로 씁니다.
- 개념도·과정 흐름도·원인-결과 도식·비교 구조는 figure로 직접 그려서 수업 자료에 시각 자료가 풍부하게 들어가게 합니다.

## activity (학생 활동 — layout이 "activity"인 장에만)
${ACTIVITY_DOC}

## 좋은 중학교 수업 자료를 위한 팁
- 도입(5~7분): 생각 열기 투표(poll)나 단어 구름으로 학생들의 생활 속 경험과 흥미를 먼저 끌어냅니다.
- 전개(25~30분): 개념 장(cards·formula·table·figure) 2~3장마다 확인 활동(quiz·short)을 넣어 집중력을 유지합니다.
- 모둠 활동이 있으면 groupBoard(모둠이 함께 꾸미는 보드)나 short + group: true(모둠 공동 답)를 씁니다.
- 사례·선택지를 비교할 때는 decision(근거 있는 선택)으로 자신의 생각을 말하고 친구 의견과 비교하게 합니다.
- 정리(8~10분): 형성평가 퀴즈 → 배운 점·실천 다짐(short 또는 form) → statement로 마무리합니다.

## 예시 (이 모양을 그대로 따르세요)
\`\`\`json
${JSON.stringify(EXAMPLE_OUTLINE, null, 2)}
\`\`\`

---
## 여기부터 선생님이 준 수업 내용
(아래 내용으로 위 형식의 중학교 수업 자료를 만들어 주세요)
`
}

// 도구를 쓰는 AI(구조화 출력)를 위한 JSON Schema
export function buildOutlineSchema() {
  const s = { type: 'string' }
  const arr = (items, extra = {}) => ({ type: 'array', items, ...extra })
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: '쏙크라테스(SoCreates) 수업 자료 개요',
    type: 'object',
    required: ['format', 'version', 'title', 'slides'],
    properties: {
      format: { const: OUTLINE_FORMAT },
      version: { const: 1 },
      title: s,
      subject: s,
      grade: s,
      unit: s,
      slides: arr(
        {
          type: 'object',
          required: ['layout'],
          properties: {
            layout: { enum: LAYOUTS },
            title: s,
            kicker: s,
            notes: s,
            period: { type: 'integer' },
            subtitle: s,
            bullets: arr(s, { maxItems: 6 }),
            cards: arr({ type: 'object', properties: { head: s, body: s } }, { minItems: 2, maxItems: 6 }),
            formula: s,
            caption: s,
            header: arr(s, { maxItems: 5 }),
            rows: arr(arr(s), { maxItems: 6 }),
            text: s,
            sub: s,
            youtube: s,
            start: { type: 'integer', description: 'video: 시작 초' },
            end: { type: 'integer', description: 'video: 끝 초' },
            svg: { type: 'string', description: 'figure: 직접 그린 SVG 코드 (viewBox 0 0 1440 620)' },
            imagePrompt: { type: 'string', description: 'image: 그림 생성 AI에 넣을 프롬프트' },
            intro: s,
            instruction: s,
            columns: arr(s, { maxItems: 6 }),
            activity: {
              type: 'object',
              required: ['type', 'prompt'],
              properties: {
                type: { enum: ACTIVITY_TYPES },
                prompt: s,
                options: arr({ oneOf: [s, { type: 'object', required: ['label'], properties: { label: s, desc: s } }] }),
                question: s,
                reasonLabel: s,
                reasonPlaceholder: s,
                counterLabel: s,
                counterPlaceholder: s,
                answer: { oneOf: [{ type: 'integer' }, arr({ type: 'integer' })] },
                multiple: { type: 'boolean' },
                timeLimit: { type: 'integer' },
                cards: arr(s),
                placeholder: s,
                group: { type: 'boolean' },
                fields: arr(s),
                minLabel: s,
                maxLabel: s,
              },
            },
          },
        },
        { minItems: 1 },
      ),
    },
  }
}

// 브라우저: 텍스트 파일 내려받기
export function downloadText(name, text, type = 'text/markdown') {
  const blob = new Blob([text], { type: `${type};charset=utf-8` })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}
