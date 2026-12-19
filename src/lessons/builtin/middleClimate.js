// 기본 샘플 수업: 중학교 2학년 과학·사회 융합 「기후 변화와 탄소 발자국 줄이기」
import { newElement } from '../model.js'
import { ACCENT, NAVY, activityBlock, box, card, fitText, footer, kicker, poll, quiz, slide, table, text, title } from '../slideKit.js'

export const MIDDLE_CLIMATE_ID = 'builtin:middle-climate'

export const MIDDLE_CLIMATE_LESSON = {
  id: MIDDLE_CLIMATE_ID,
  builtin: true,
  title: '기후 변화와 탄소 발자국 줄이기',
  subject: '과학 · 사회 융합',
  grade: '중학교 2학년',
  unit: '환경과 지속가능한 미래 · 1차시',
  slides: [
    slide({
      id: 'mc_cover',
      kind: 'cover',
      title: '기후 변화와 탄소 발자국 줄이기',
      notes: '수업 시작 전 참여 QR과 5자리 코드를 칠판에 띄워 학생들이 학번·이름 또는 계정으로 접속하게 합니다. (3분)',
      elements: [
        box(0, 0, 1600, 900, '#ecfdf5'),
        text(90, 90, 920, 44, '중학교 2학년 · 과학·사회 융합 수업', { fontSize: 28, fontWeight: 700, color: ACCENT }),
        fitText(90, 154, 960, 210, '기후 변화와\n탄소 발자국 줄이기', { fontSize: 78, fontWeight: 900, color: NAVY, lineHeight: 1.15 }),
        text(90, 390, 920, 100, '우리 일상 속 에너지 사용이 지구에 남기는 흔적을 찾고,\n우리 모둠만의 탄소 중립 실천 약속을 만들어 봅시다.', { fontSize: 32, color: '#1e293b', lineHeight: 1.5 }),
        newElement('qr', { x: 1120, y: 170, w: 380, h: 520, content: {} }),
        text(90, 770, 960, 44, '학급: {classLabel}   ·   참여 코드 {code}', { fontSize: 28, fontWeight: 700, color: NAVY }),
      ],
    }),
    slide({
      id: 'mc_open',
      kind: 'activity',
      title: '생각 열기: 기후 변화 하면 떠오르는 말',
      notes: '학생들이 일상에서 체감한 이상 기후(폭염, 폭우, 산불 등)와 관련 키워드를 자유롭게 입력하게 합니다. (5분)',
      activity: {
        id: 'mc_open',
        type: 'wordcloud',
        prompt: '“기후 변화” 하면 떠오르는 현상이나 단어를 1~3개 적어 보세요.',
        maxWords: 3,
      },
      elements: [
        kicker('생각 열기'),
        title('“기후 변화” 하면 무엇이 떠오르나요?'),
        ...activityBlock(196),
        footer(),
      ],
    }),
    slide({
      id: 'mc_concepts',
      kind: 'content',
      title: '탄소 발자국을 만드는 3가지 일상 영역',
      notes: '학교와 가정에서 흔히 겪는 전력·이동·식생활의 탄소 배출 사례를 학생들과 함께 이야기합니다. (7분)',
      elements: [
        kicker('핵심 개념 1'),
        title('우리 일상의 탄소 발자국'),
        ...card(80, 200, 460, 560, '⚡ 전기 · 냉난방', '학교와 집에서 쓰는 에너지\n\n• 대기전력과 빈 교실 조명\n• 여름철 과도한 에어컨 가동\n• 줄이기: 26°C 유지, 플러그 뽑기', { fill: '#ffffff', color: NAVY, size: 28 }),
        ...card(570, 200, 460, 560, '🚲 이동 · 교통', '등하교와 이동에서 나오는 탄소\n\n• 자가용 단거리 이동\n• 공회전과 교통 혼잡\n• 줄이기: 대중교통, 자전거, 도보', { fill: '#ffffff', color: NAVY, size: 28 }),
        ...card(1060, 200, 460, 560, '🍱 식생활 · 소비', '만들고 버리는 과정의 탄소\n\n• 음식물 쓰레기 증가\n• 일회용 컵·비닐 사용\n• 줄이기: 다회용기, 잔반 줄이기', { fill: '#ffffff', color: NAVY, size: 28 }),
        footer(),
      ],
    }),
    slide({
      id: 'mc_table',
      kind: 'content',
      title: '실천 방법별 연간 감축 효과 비교',
      notes: '작은 습관이라도 학급 전체(30명)가 1년 동안 함께 실천하면 큰 차이가 난다는 점을 표로 확인합니다. (6분)',
      elements: [
        kicker('핵심 개념 2'),
        title('작은 습관이 모이면 얼마나 줄어들까?'),
        ...table(
          80,
          200,
          [440, 320, 680],
          96,
          [
            ['실천 활동', '1인당 효과(예시)', '우리 반 30명이 함께하면'],
            ['개인 텀블러 사용하기', '일회용 컵 절약', '1년에 수천 개 폐기물 감소'],
            ['빈 교실 불 끄기 · 절전', '대기전력 차단', '학급 전기 사용량 눈에 띄게 감소'],
            ['잔반 없이 급식 먹기', '음식물 쓰레기 감축', '처리 과정 온실가스 배출 감소'],
          ],
          { size: 26, headFill: NAVY },
        ),
        box(80, 620, 1440, 165, '#ecfdf5', '#10b981'),
        fitText(116, 648, 1368, 112, '💡 핵심 질문: 혼자서는 작아 보이는 행동이지만, 우리 학교 전체가 1년 동안 함께 바꾸면 어떤 변화가 생길까요?', { fontSize: 30, fontWeight: 600, color: NAVY, lineHeight: 1.45 }),
        footer(),
      ],
    }),
    slide({
      id: 'mc_quiz',
      kind: 'activity',
      title: '개념 확인 퀴즈',
      notes: '발표자 화면에서 [문제 시작] → [정답 공개] → [순위 보기] 순서로 진행합니다. (3분)',
      activity: quiz(
        'mc_quiz',
        '다음 중 ‘탄소 발자국’에 대한 설명으로 가장 알맞은 것은?',
        [
          '사람이 흙길에 남기는 발자국의 크기',
          '제품을 생산·사용·폐기하는 과정에서 발생하는 온실가스의 총량',
          '자동차 타이어가 도로에 남기는 고무 자국',
          '겨울철에만 측정하는 대기 온도 변화량',
        ],
        2,
        20,
      ),
      elements: [
        kicker('개념 확인'),
        title('⚡ 퀴즈: 탄소 발자국의 뜻'),
        ...activityBlock(196, { quiz: true }),
        footer(),
      ],
    }),
    slide({
      id: 'mc_poll',
      kind: 'activity',
      title: '우리 반 실천 투표',
      notes: '학급에서 이번 주 가장 먼저 도전해 볼 실천 약속을 투표로 정합니다. (4분)',
      activity: poll(
        'mc_poll',
        '이번 주 우리 반이 가장 먼저 도전할 탄소 줄이기 약속은?',
        ['텀블러 · 개인 물병 쓰기', '쉬는 시간 빈 교실 소등하기', '급식 잔반 줄이기 챌린지', '가까운 거리는 걷거나 자전거 타기'],
      ),
      elements: [
        kicker('학급 투표'),
        title('이번 주 우리 반의 첫 번째 약속은?'),
        ...activityBlock(196),
        footer(),
      ],
    }),
    slide({
      id: 'mc_group',
      kind: 'activity',
      title: '모둠 토의: 우리 학교 탄소 중립 아이디어',
      notes: '모둠별로 학교에서 실천할 수 있는 구체적인 아이디어를 한 문장으로 모아 칠판에 띄워 비교합니다. (8분)',
      activity: {
        id: 'mc_group',
        type: 'short',
        prompt: '우리 모둠이 제안하는 “우리 학교 탄소 발자국 줄이기” 아이디어와 실행 방법을 적어 보세요.',
        group: true,
      },
      elements: [
        kicker('모둠 토의'),
        title('우리 모둠만의 실천 아이디어'),
        ...activityBlock(196),
        footer(),
      ],
    }),
    slide({
      id: 'mc_end',
      kind: 'content',
      title: '정리 및 수행평가 안내',
      notes: '수업 후 [과제·수행평가] 메뉴에서 개인 실천 일지와 소감을 제출하도록 안내합니다. (3분)',
      elements: [
        kicker('마무리'),
        title('오늘 수업 정리 & 과제 안내'),
        ...card(80, 210, 690, 520, '✅ 오늘 배운 내용', '• 기후 변화의 원인과 탄소 발자국 이해\n• 전기·이동·식생활 속 탄소 배출 사례\n• 학급 공동 실천 목표 투표\n• 모둠별 학교 탄소 중립 아이디어 공유', { fill: '#ffffff', color: NAVY, size: 30 }),
        ...card(830, 210, 690, 520, '📝 과제 · 수행평가', '• [과제·수행평가] 탭에서 제출\n• 제목: 일주일 탄소 줄이기 실천 일지\n• 내가 실천한 3가지 행동과 사진·느낀 점\n• 제출 후 선생님 피드백 확인하기', { fill: '#ecfdf5', color: NAVY, size: 30 }),
        footer(),
      ],
    }),
  ],
}
