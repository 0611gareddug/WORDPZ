// 게임 규칙 상수
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 6;
export const STOP_SCORE = 95;
export const MAX_STAGE = 3;
export const ROUNDS = 2;

export const DEFAULT_SETTINGS = {
  diff: 'normal',   // easy | normal | hard
  pieces: 2,        // 시작 피스 0~5
  hintMax: 10,      // 차수당 최대 힌트
  hintSec: 60,      // 힌트 입력 시간(초)
  ansSec: 60,       // 답안 시간(초)
};
export const LIMITS = {
  pieces: [0, 5], hintMax: [3, 10], hintSec: [30, 900], ansSec: [30, 300],
};

export const T = {
  envelope: 25000,
  choose: 30000,
  lottery: 6500,
  turnIntro: 3800,
  revealMax: 9000,
  revealShow: 4200,
  revealStop: 5600,
  grace: 1500,
  answerRevealBase: 2600,
  answerRevealPer: 1300,
  turnEnd: 11000,
  roundEnd: 9000,
};

export const DIFF_LABEL = { easy: '쉬움', normal: '보통', hard: '어려움' };

export const AVATARS = ['🐱', '🐶', '🦊', '🐻', '🐼', '🐰', '🐸', '🐵', '🦁', '🐯', '🐨', '🐷'];
export const COLORS = ['#8b7cf6', '#f472b6', '#34d399', '#60a5fa', '#fb923c', '#f5b70a', '#a855f7', '#f0526a'];

export const PHASE_LABEL = {
  envelope: '봉투 선택', choose: '히든 워드 지정', lottery: '출제 순서', turnIntro: '출제 준비',
  hint: '힌트 제시', hintReveal: '힌트 공개', answer: '정답 제출', answerReveal: '답안 공개',
  turnEnd: '히든 워드 공개', roundEnd: '라운드 종료', final: '최종 결과',
};

export const mult = (round) => (round === 2 ? 2 : 1);
