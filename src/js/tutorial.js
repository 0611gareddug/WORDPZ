// 튜토리얼: 악마 딜러가 진행하는 애니메이션 설명 영상
// - 문장을 하나씩 낮은 목소리로 읽고, 말이 끝나면 다음으로 진행 (끊김 방지)
// - 문장마다 화면 예시 속 연출이 단계적으로 재생됨 (data-at · data-fx)
import { safeLS } from './util.js';
import { ICON, emblem, avatar, confetti } from './ui.js';
import { wordMap } from './wordmap.js';
import { sfx, setBgmMood } from './audio.js';

const P = [
  { name: '민준', av: '🐱', col: '#8b7cf6' },
  { name: '서연', av: '🐰', col: '#f472b6' },
  { name: '지호', av: '🐸', col: '#34d399' },
  { name: 'AI 루카', av: '🤖', col: '#60a5fa' },
];
const at = (n) => `data-at="${n}"`;
const tier = (s) => (s >= 95 ? 'stop' : s >= 90 ? 'vhot' : s >= 70 ? 'hot' : s >= 40 ? 't-mid' : '');
const hint = (w, s, n, extra = '') => `<div class="hint ${tier(s)} ${extra}" style="--s:${s}"><i class="bar"></i><span class="i">${n || 'AI'}</span><span class="w">${w}</span>${extra.includes('near') ? '<span class="tagx">AI 근접 단어</span>' : ''}<span class="s" data-v="${s}">${s.toFixed(1)}<small>%</small></span></div>`;
const phone = (title, body) => `<div class="tphone"><div class="tphone-in"><div class="tp-bar"><span>${title}</span></div><div class="tp-body">${body}</div></div></div>`;
const typing = (text, n) => `<div class="tv-input" ${at(n)} data-type="${text}"><b></b><i></i></div>`;

// 악마 딜러 캐릭터 (오리지널 도트 디자인)
const DEVIL = `<svg class="devil" viewBox="0 0 32 32" shape-rendering="crispEdges" aria-hidden="true">
  <g class="dv-body">
    <rect x="6" y="2" width="3" height="2" fill="#5d275d"/><rect x="5" y="4" width="3" height="3" fill="#b13e53"/>
    <rect x="23" y="2" width="3" height="2" fill="#5d275d"/><rect x="24" y="4" width="3" height="3" fill="#b13e53"/>
    <rect x="7" y="6" width="18" height="15" fill="#b13e53"/><rect x="6" y="8" width="20" height="11" fill="#b13e53"/>
    <rect x="8" y="7" width="16" height="2" fill="#ef7d57"/>
    <g class="dv-eyes"><rect x="10" y="10" width="4" height="3" fill="#ffcd75"/><rect x="18" y="10" width="4" height="3" fill="#ffcd75"/>
    <rect x="12" y="11" width="2" height="2" fill="#1a1c2c"/><rect x="20" y="11" width="2" height="2" fill="#1a1c2c"/></g>
    <rect x="9" y="9" width="5" height="1" fill="#5d275d"/><rect x="18" y="9" width="5" height="1" fill="#5d275d"/>
    <g class="dv-mouth-c"><rect x="11" y="16" width="10" height="1" fill="#1a1c2c"/><rect x="10" y="15" width="1" height="1" fill="#1a1c2c"/><rect x="21" y="15" width="1" height="1" fill="#1a1c2c"/></g>
    <g class="dv-mouth-o"><rect x="11" y="15" width="10" height="3" fill="#1a1c2c"/><rect x="12" y="15" width="2" height="1" fill="#f4f4f4"/><rect x="18" y="15" width="2" height="1" fill="#f4f4f4"/><rect x="13" y="17" width="6" height="1" fill="#ef7d57"/></g>
    <rect x="9" y="21" width="14" height="2" fill="#1a1c2c"/><rect x="14" y="21" width="4" height="3" fill="#ffcd75"/>
    <rect x="7" y="23" width="18" height="8" fill="#29366f"/><rect x="15" y="23" width="2" height="8" fill="#f4f4f4"/><rect x="15" y="24" width="2" height="2" fill="#b13e53"/>
    <rect x="26" y="17" width="2" height="2" fill="#b13e53"/><rect x="28" y="15" width="2" height="2" fill="#b13e53"/><rect x="29" y="13" width="2" height="2" fill="#5d275d"/>
  </g>
</svg>`;

const SCENES = [
  {
    kicker: 'WELCOME', title: '어서 와라, 플레이어',
    lines: [
      '후후후. 어서 와라. 나는 이 게임의 딜러다.',
      '여기는 히든 워드. 에이아이가 매긴 점수만 보고, 남의 비밀 단어를 훔쳐내는 곳이지.',
      '세 명에서 여섯 명. 두 라운드. 마지막에 가장 많이 가진 자가 이긴다.',
    ],
    fx: [() => sfx.reveal(), null, () => sfx.fanfare()],
    visual: () => `<div class="tv-hero"><div class="tv-logo">${emblem()}</div><div class="title tv-title" style="font-size:52px"><span class="t1">히든</span> <span class="t2">워드</span></div>
      <div class="row tv-hop" style="justify-content:center;gap:14px;margin-top:14px" ${at(1)}>${P.map((p, i) => `<div class="center" style="--d:${i * 0.15}s">${avatar(p, 'lg')}<div class="tv-nm">${p.name}</div></div>`).join('')}</div>
      <div class="tv-badge tv-stamp" ${at(2)}>ROUND 1 → ROUND 2 · 최고 점수 우승</div></div>`,
  },
  {
    kicker: 'STEP 1 · 준비', title: '봉투를 골라라',
    lines: [
      '먼저 내 앞에 놓인 봉투 중 하나를 골라라.',
      '봉투 안에는 평범한 명사 다섯 개가 들어 있다.',
      '그 단어들은 너만 볼 수 있다. 절대 들키지 마라.',
    ],
    fx: [() => [0, 1, 2, 3, 4, 5].forEach((i) => setTimeout(() => sfx.paper(), i * 140)), () => sfx.reveal(), null],
    visual: () => phone('봉투 선택', `<div class="env-grid tv-env tv-deal">${[0, 1, 2, 3, 4, 5].map((i) => `<div class="env ${i === 1 ? 'mine' : ''}" style="--d:${i * 0.14}s"><div class="body"><div class="seal">${'ⅠⅡⅢⅣⅤⅥ'[i]}</div></div></div>`).join('')}</div>
      <div class="tv-words tv-pop" ${at(1)}>${['바다', '거울', '시계', '열쇠', '편지'].map((w, i) => `<span style="--d:${i * 0.12}s">${w}</span>`).join('')}</div>
      <div class="tv-note tv-lock" ${at(2)}>🔒 다른 사람에게는 보이지 않아요</div>`),
  },
  {
    kicker: 'STEP 2 · 히든 워드', title: '단 하나를 숨겨라',
    lines: [
      '라운드마다 다섯 단어 중 하나를 골라 너의 히든 워드로 삼아라.',
      '한 번 쓴 단어는 다음 라운드에 다시 쓸 수 없다. 후후.',
    ],
    fx: [() => sfx.flip(), () => sfx.wrong()],
    visual: () => phone('히든 워드 지정', `<div class="wcards tv-wc tv-flip">${['바다', '거울', '시계', '열쇠', '편지'].map((w, i) => `<div class="wcard ${i === 0 ? 'on tv-glow' : ''}" style="--d:${i * 0.12}s"><small>0${i + 1}</small>${w}</div>`).join('')}</div>
      <div class="tv-note tv-strike" ${at(1)}>2라운드: <s>바다</s> → 남은 네 단어 중에서</div>`),
  },
  {
    kicker: 'STEP 3 · 순서', title: '운명의 추첨',
    lines: [
      '1라운드 출제 순서는 추첨으로 정한다.',
      '2라운드는 점수가 낮은 놈부터. 역전의 기회를 주지.',
    ],
    fx: [() => [0, 1, 2, 3].forEach((i) => setTimeout(() => sfx.flip(), i * 220)), null],
    visual: () => phone('출제 순서', `<div class="lottery tv-shuffle">${P.map((p, i) => `<div class="lot-item" style="--d:${i * 0.2}s;--o:${[2, 0, 3, 1][i]}"><span class="n gold-text">${i + 1}</span>${avatar(p, 'sm')}<b class="grow">${p.name}</b></div>`).join('')}</div>
      <div class="tv-note tv-stamp" ${at(1)}>2라운드 · 점수 낮은 순 ⬆</div>`),
  },
  {
    kicker: 'STEP 4 · 힌트', title: '점수로 말하는 힌트',
    lines: [
      '출제자는 히든 워드와 관련된 명사를 힌트로 입력한다.',
      '그러면 에이아이가 둘 사이의 거리를 재서, 0에서 100퍼센트로 점수를 매기지.',
      '힌트는 내는 순간 모두에게 공개된다. 가까울수록 들키기 쉽겠지?',
    ],
    fx: [() => typeSfx(5), () => sfx.score(78), () => [0, 1, 2].forEach((i) => setTimeout(() => sfx.score(70 + i * 8), i * 450))],
    visual: () => phone('1차 힌트 제시', `<div class="tv-pill">히든 워드 <b>바다</b> <span class="dim">(출제자에게만)</span></div>
      ${typing('갈매기', 0)}
      <div class="hints">
        <div ${at(1)} class="tv-hint">${hint('갈매기', 83.0, 1)}</div>
        <div ${at(2)} class="tv-hint" style="--d:.2s">${hint('여름', 78.4, 2)}</div>
        <div ${at(2)} class="tv-hint" style="--d:.6s">${hint('섬', 92.3, 3)}</div>
        <div ${at(2)} class="tv-hint" style="--d:1s">${hint('소금', 71.2, 4)}</div>
      </div>`),
  },
  {
    kicker: 'AI 채점', title: '에이아이의 눈',
    lines: [
      '첫째, 뜻이 가까운가. 시작과 출발처럼.',
      '둘째, 함께 쓰이는가. 비와 우산처럼.',
      '셋째, 이어져 있는가. 바퀴와 자전거처럼, 부분과 전체로.',
      '그리고 뜻이 여러 개인 단어는, 가장 가까운 뜻으로 계산된다. 이걸로 상대를 속여 봐라.',
    ],
    fx: [() => sfx.flip(), () => sfx.flip(), () => sfx.flip(), () => sfx.reveal()],
    visual: () => `<div class="tv-pairs">${[['의미적 거리', '시작', '출발', 91], ['문맥적 공생', '비', '우산', 84], ['관계적 구조', '바퀴', '자전거', 86], ['동음이의어 · 가장 가까운 뜻', '겨울', '눈(雪)', 88]].map(([k, a, b, s], i) => `<div class="tv-pair tv-link-anim" ${at(i)}><div class="label">${k}</div><div class="row" style="justify-content:center"><span class="tv-w tv-l">${a}</span><i class="tv-link"></i><span class="tv-w tv-r">${b}</span><span class="tv-sc">${s}%</span></div></div>`).join('')}</div>`,
  },
  {
    kicker: 'STEP 5 · 95%', title: '선을 넘으면 STOP',
    lines: [
      '점수판은 95퍼센트를 기준으로 두 구역으로 나뉜다.',
      '95퍼센트를 넘는 힌트를 내는 순간, 쾅! 힌트 제시는 그 자리에서 끝이다.',
    ],
    fx: [null, () => { setTimeout(() => { sfx.stop(); shakeStage(); }, 700); }],
    visual: () => phone('1차 힌트 제시', `<div class="card board" style="padding:0">
      <div class="zone top"><div class="zone-h"><span class="zone-range">95% 이상</span></div><div class="hints"><div ${at(1)} class="tv-drop">${hint('파도', 97.1, 3)}</div></div></div>
      <div class="zone low"><div class="zone-h"><span class="zone-range">95% 미만</span></div><div class="hints">${hint('여름', 78.4, 1)}${hint('섬', 92.3, 2)}</div></div></div>
      <div class="tv-stop tv-slam" ${at(1)}>STOP</div>`),
  },
  {
    kicker: 'STEP 6 · 규칙', title: '딜러의 규칙',
    lines: [
      '힌트는 한 차수에 최대 열 개. 제한 시간은 1분이다.',
      '히든 워드 그 자체나, 그 단어가 들어간 말은 쓸 수 없다.',
      '95퍼센트가 안 나오면? 내가 직접, 가장 비슷한 단어 하나를 공개해 주지. 후후.',
    ],
    fx: [() => sfx.submit(), () => sfx.error(), () => sfx.reveal()],
    visual: () => phone('힌트 공개', `<div class="row tv-limits" ${at(0)}><div class="tv-pulse"><b class="gold-text">10</b><span>최대 힌트</span></div><div class="tv-pulse" style="--d:.3s"><b class="gold-text">1:00</b><span>제한 시간</span></div></div>
      <div class="tv-ban" ${at(1)}><span style="--d:0s">바다</span><span style="--d:.25s">바닷가</span><span style="--d:.5s">바닷물</span></div>
      <div class="hints tv-glow-in" ${at(2)}>${hint('해변', 93.5, '', 'near')}</div>`),
  },
  {
    kicker: 'STEP 7 · 추리', title: '정답을 걸어라',
    lines: [
      '나머지는 1분 안에 히든 워드라고 생각하는 단어를 적어라.',
      '피스 하나를 바치면, 답을 하나 더 낼 수 있다.',
      '시간이 끝나면 모든 답이 동시에 뒤집힌다!',
    ],
    fx: [() => typeSfx(2), () => sfx.click(), () => { [0, 1, 2].forEach((i) => setTimeout(() => sfx.flip(), 300 + i * 500)); setTimeout(() => { sfx.correct(); confetti(70); }, 900); }],
    visual: () => phone('1차 정답 제출', `${typing('바다', 0)}
      <div class="piece-toggle tv-toggle" ${at(1)}><i class="piece-ico"></i><div class="grow"><b>피스 사용</b><div class="muted" style="font-size:12px">답안 1개 추가</div></div><span class="switch"></span></div>
      <div class="ans-grid tv-ans tv-cards" ${at(2)}>${[['서연', '여름', 0], ['지호', '바다', 1], ['AI 루카', '해변<br>섬', 0]].map(([n, w, ok], i) => `<div class="acard ${ok ? 'ok' : 'no'}" style="--d:${0.3 + i * 0.5}s"><div class="face"><div class="muted" style="font-size:11px">${n}</div><div class="aw">${w}</div><div class="res">${ok ? '정답 +1' : '오답'}</div></div></div>`).join('')}</div>`),
  },
  {
    kicker: 'STEP 8 · 차수', title: '버티면 쌓인다',
    lines: [
      '아무도 못 맞히면, 같은 출제자가 2차 힌트를 낸다.',
      '그래도 못 맞히면 3차까지. 이전 힌트는 계속 남아 있다.',
    ],
    fx: [() => sfx.submit(), () => sfx.submit()],
    visual: () => phone('2차 힌트 제시', `<div class="stage-dots tv-dots" style="justify-content:center;margin-bottom:10px"><i class="past"></i><i class="on" ${at(0)}></i><i ${at(1)}></i></div>
      <div class="stage-sep">1차</div>${hint('여름', 78.4, 1)}${hint('소금', 71.2, 2)}
      <div class="stage-sep" ${at(0)}>2차</div><div ${at(0)} class="tv-hint">${hint('수평선', 88.6, 1)}</div><div ${at(1)} class="tv-hint">${hint('항구', 90.2, 2)}</div>`),
  },
  {
    kicker: 'STEP 9 · 점수', title: '숨길수록 강해진다',
    lines: [
      '맞힌 자는 모두 1점.',
      '아무도 못 맞히면 출제자가 차수마다 1점, 2점, 3점. 최대 6점을 챙긴다.',
      '2라운드는 모든 점수가 두 배. 아무것도 안 낸 겁쟁이는 1점을 잃는다.',
    ],
    fx: [() => sfx.correct(), () => sfx.score(80), () => sfx.stop()],
    visual: () => `<table class="tv-table tv-rows"><tr><th></th><th>1라운드</th><th>2라운드</th></tr>
      <tr ${at(0)}><td>정답자 (모두)</td><td>+1</td><td>+2</td></tr>
      <tr ${at(1)} style="--d:0s"><td>1차 실패 → 출제자</td><td>+1</td><td>+2</td></tr>
      <tr ${at(1)} style="--d:.25s"><td>2차 실패 → 출제자</td><td>+2</td><td>+4</td></tr>
      <tr ${at(1)} style="--d:.5s"><td>3차 실패 → 출제자</td><td>+3</td><td>+6</td></tr>
      <tr ${at(2)} class="neg"><td>미제출</td><td>−1</td><td>−1</td></tr></table>
      <div class="tv-x2 tv-stamp" ${at(2)}>×2</div>`,
  },
  {
    kicker: 'FINAL', title: '마지막에 웃는 자',
    lines: [
      '턴이 끝나면 히든 워드가 드러나고, 힌트들의 거리가 지도로 그려진다.',
      '두 라운드가 끝나면 가장 높은 점수를 가진 자가 승리한다. 동점이면 피스를 더 남긴 쪽이 이긴다.',
      '자, 준비됐나? 게임을 시작하지. 후후후.',
    ],
    fx: [() => sfx.reveal(), () => { setTimeout(() => { sfx.fanfare(); confetti(150); }, 600); }, () => sfx.reveal()],
    visual: () => `<div class="tv-final"><div ${at(0)} class="tv-map">${wordMap('바다', [{ w: '파도', s: 97.1 }, { w: '섬', s: 92.3 }, { w: '갈매기', s: 83 }, { w: '여름', s: 78.4 }, { w: '소금', s: 71.2 }, { w: '해변', s: 93.5, near: true }])}</div>
      <div ${at(1)} class="podium tv-pod tv-rise">${[[P[1], 11, '2위'], [P[0], 16, '1위'], [P[2], 10, '3위']].map(([p, s, r], i) => `<div class="pod ${i === 1 ? 'first' : ''}" style="--d:${[0.5, 1.1, 0.2][i]}s">${i === 1 ? '<div class="crown">♛</div>' : ''}<div class="rk">${r}</div><div style="display:grid;place-items:center">${avatar(p, i === 1 ? 'lg' : '')}</div><div class="nm">${p.name}</div><div class="ps gold-text">${s}</div><div class="stand">${r[0]}</div></div>`).join('')}</div></div>`,
  },
];

// ───────── 연출 도우미 ─────────
let stageEl = null;
function shakeStage() {
  if (!stageEl) return;
  stageEl.classList.remove('shake'); void stageEl.offsetWidth; stageEl.classList.add('shake');
  const f = document.createElement('div'); f.className = 'tv-flash'; stageEl.appendChild(f); setTimeout(() => f.remove(), 700);
}
function typeSfx(n) { for (let i = 0; i < n; i++) setTimeout(() => sfx.tick(), 120 + i * 140); }
function runTyping(root) {
  for (const el of root.querySelectorAll('.tv-input.shown[data-type]:not([data-typed])')) {
    el.dataset.typed = '1';
    const t = [...el.dataset.type]; const b = el.querySelector('b');
    t.forEach((ch, i) => setTimeout(() => { b.textContent += ch; }, 150 + i * 260));
  }
}
function countIn(root) {
  for (const s of root.querySelectorAll('[data-at].shown .hint .s[data-v]:not([data-c]), .tv-hint.shown .s[data-v]:not([data-c])')) {
    s.dataset.c = '1';
    const v = +s.dataset.v, t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / 900); s.firstChild.nodeValue = (v * (1 - Math.pow(1 - k, 3))).toFixed(1); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
}

// ───────── 음성: 낮고 느린 악마 딜러 목소리 ─────────
let koVoice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter((v) => (v.lang || '').toLowerCase().startsWith('ko'));
  // 남성 목소리가 있으면 우선
  koVoice = vs.find((v) => /injoon|male|남|minsu|hyunsu|seoyeon/i.test(v.name) && !/female/i.test(v.name))
    || vs.find((v) => /google|natural|neural/i.test(v.name)) || vs[0] || null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.addEventListener?.('voiceschanged', pickVoice); }

function speak(text, token, isLive, onStart) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) { resolve(false); return; }
    try { speechSynthesis.cancel(); } catch { /* noop */ }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ko-KR'; u.rate = 0.86; u.pitch = 0.3; u.volume = 1;
    if (koVoice) u.voice = koVoice;
    let done = false;
    const fin = (ok) => { if (!done) { done = true; clearTimeout(t); resolve(ok); } };
    u.onstart = () => onStart && onStart();
    u.onend = () => fin(true);
    u.onerror = () => fin(false);
    const t = setTimeout(() => fin(false), 3000 + text.length * 300);
    setTimeout(() => { if (isLive(token)) speechSynthesis.speak(u); else fin(false); }, 80);
  });
}
const readTime = (text) => 1500 + text.length * 120;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function openTutorial() {
  const el = document.createElement('div');
  el.className = 'tut';
  const canVoice = 'speechSynthesis' in window;
  let voice = canVoice && safeLS('hw.voice') !== false;
  el.innerHTML = `
    <div class="tut-head"><span class="label">게임 설명</span><span class="sp"></span><span class="tut-count disp"></span>
      <button class="icon-btn" data-t="close" aria-label="닫기">${ICON.close}</button></div>
    <div class="tut-stage">
      <div class="tut-visual"></div>
      <div class="tut-text">
        <div class="tut-host">${DEVIL}<div><div class="t-kicker"></div><h2 class="tut-title"></h2></div></div>
        <ol class="tut-lines"></ol>
      </div>
    </div>
    <div class="tut-bar">
      <button class="icon-btn" data-t="prev" aria-label="이전 장면">${ICON.prev}</button>
      <button class="icon-btn tut-play" data-t="play" aria-label="재생/일시정지">${ICON.pause}</button>
      <button class="icon-btn" data-t="next" aria-label="다음 장면">${ICON.next}</button>
      <div class="tut-dots">${SCENES.map((_, i) => `<button data-t="go" data-i="${i}" aria-label="${i + 1}번 장면"></button>`).join('')}</div>
      <button class="icon-btn ${voice ? '' : 'off'}" data-t="voice" aria-label="음성 설명" ${canVoice ? '' : 'style="display:none"'}>${ICON.voice}</button>
    </div>
    <div class="tut-wipe"></div>`;
  document.body.appendChild(el);
  document.documentElement.classList.add('tut-open');
  if (voice) { try { speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch { /* noop */ } }
  setBgmMood('tense');
  const $ = (s) => el.querySelector(s);
  stageEl = $('.tut-stage');
  const host = $('.devil');
  let idx = 0, line = 0, playing = true, token = 0, closed = false;
  const live = (t) => t === token && playing && !closed;
  // 말하는 동안 딜러 입이 움직임
  const talk = (on) => host.classList.toggle('talking', on);

  function renderScene(i) {
    const s = SCENES[i];
    $('.tut-visual').innerHTML = `<div class="tv-fit"><div class="tv t-anim">${s.visual()}</div></div>`;
    $('.t-kicker').textContent = s.kicker;
    $('.tut-title').textContent = s.title;
    $('.tut-lines').innerHTML = s.lines.map((l) => `<li>${l}</li>`).join('');
    $('.tut-count').textContent = `${i + 1} / ${SCENES.length}`;
    el.querySelectorAll('.tut-dots button').forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('past', k < i); });
    $('.tut-text').scrollTop = 0;
    requestAnimationFrame(fit);
    // 장면 전환 막
    const w = $('.tut-wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go');
    host.classList.remove('pop'); void host.getBoundingClientRect(); host.classList.add('pop');
  }
  function fit() {
    const box = $('.tut-visual'), f = $('.tv-fit');
    if (!box || !f) return;
    const s = Math.min(1, (box.clientWidth - 8) / f.offsetWidth, (box.clientHeight - 8) / f.offsetHeight);
    f.style.transform = `translate(-50%, -50%) scale(${s.toFixed(3)})`;
  }
  addEventListener('resize', fit);
  function setLine(k) {
    line = k;
    el.querySelectorAll('.tut-lines li').forEach((li, n) => { li.classList.toggle('cur', n === k); li.classList.toggle('done', n < k); });
    el.querySelectorAll('.tut-visual [data-at]').forEach((x) => x.classList.toggle('shown', +x.dataset.at <= k));
    runTyping(el); countIn(el);
    const cur = el.querySelectorAll('.tut-lines li')[k];
    // 설명 영역 안에서만 스크롤 (화면 전체가 밀리지 않도록)
    const box = $('.tut-text');
    if (cur && box) {
      const top = cur.offsetTop - box.offsetTop;
      if (top + cur.offsetHeight > box.scrollTop + box.clientHeight || top < box.scrollTop) box.scrollTo({ top: Math.max(0, top - 8), behavior: 'smooth' });
    }
    const fx = SCENES[idx].fx?.[k];
    if (fx && playing) fx();
  }
  async function run(fromLine = 0) {
    const t = ++token;
    for (let k = fromLine; k < SCENES[idx].lines.length; k++) {
      if (!live(t)) return;
      setLine(k);
      const text = SCENES[idx].lines[k];
      const started = Date.now();
      if (voice) {
        talk(true);
        await speak(text, t, live);
        talk(false);
      }
      const rest = voice ? 650 : readTime(text) - (Date.now() - started);
      if (rest > 0) await wait(rest);
      if (!live(t)) return;
    }
    await wait(1000);
    if (!live(t)) return;
    if (idx < SCENES.length - 1) go(idx + 1);
    else { playing = false; setPlayIcon(); }
  }
  function go(i, autoplay = true) {
    idx = Math.max(0, Math.min(SCENES.length - 1, i));
    token++;
    try { speechSynthesis.cancel(); } catch { /* noop */ }
    talk(false);
    renderScene(idx);
    setLine(0);
    sfx.flip();
    if (autoplay) { playing = true; setPlayIcon(); run(0); }
  }
  const setPlayIcon = () => { $('.tut-play').innerHTML = playing ? ICON.pause : ICON.play; };
  function close() {
    closed = true; token++;
    try { speechSynthesis.cancel(); } catch { /* noop */ }
    removeEventListener('keydown', onKey);
    removeEventListener('resize', fit);
    setBgmMood('calm');
    stageEl = null;
    document.documentElement.classList.remove('tut-open');
    el.remove();
  }
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    const k = b.dataset.t;
    if (k === 'close') close();
    if (k === 'prev') go(idx - 1);
    if (k === 'next') go(idx + 1);
    if (k === 'go') go(+b.dataset.i);
    if (k === 'play') {
      if (playing) { playing = false; token++; talk(false); try { speechSynthesis.cancel(); } catch { /* noop */ } }
      else {
        playing = true;
        if (idx === SCENES.length - 1 && line >= SCENES[idx].lines.length - 1) go(0);
        else run(line);
      }
      setPlayIcon();
    }
    if (k === 'voice') {
      voice = !voice; safeLS('hw.voice', voice); b.classList.toggle('off', !voice);
      if (playing) run(line);
      else try { speechSynthesis.cancel(); } catch { /* noop */ }
    }
  });
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') go(idx + 1);
    if (e.key === 'ArrowLeft') go(idx - 1);
  };
  addEventListener('keydown', onKey);
  go(0);
}
