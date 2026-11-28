// 튜토리얼: 텍스트 중심 애니메이션 설명 (음성은 선택)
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


const SCENES = [
  {
    kicker: 'WELCOME', title: '히든 워드',
    lines: [
      '히든 워드는 AI가 매긴 단어 유사도 점수를 단서로 상대의 비밀 단어를 맞히는 게임이에요.',
      '3명에서 6명이 함께하고, 혼자서 AI와도 할 수 있어요.',
      '두 라운드가 끝났을 때 점수가 가장 높은 사람이 우승해요.',
    ],
    fx: [() => sfx.reveal(), null, () => sfx.fanfare()],
    visual: () => `<div class="tv-hero"><div class="tv-logo">${emblem()}</div><div class="title tv-title" style="font-size:52px"><span class="t1">히든</span> <span class="t2">워드</span></div>
      <div class="row tv-hop" style="justify-content:center;gap:14px;margin-top:14px" ${at(1)}>${P.map((p, i) => `<div class="center" style="--d:${i * 0.15}s">${avatar(p, 'lg')}<div class="tv-nm">${p.name}</div></div>`).join('')}</div>
      <div class="tv-badge tv-stamp" ${at(2)}>ROUND 1 → ROUND 2 · 최고 점수 우승</div></div>`,
  },
  {
    kicker: 'STEP 1 · 게임 준비', title: '봉투 고르기',
    lines: [
      '게임이 시작되면 딜러룸에서 봉투 하나를 고릅니다.',
      '봉투 안에는 고유명사가 아닌 명사 다섯 개가 들어 있어요.',
      '봉투 속 단어는 나만 볼 수 있어요.',
    ],
    fx: [() => [0, 1, 2, 3, 4, 5].forEach((i) => setTimeout(() => sfx.paper(), i * 140)), () => sfx.reveal(), null],
    visual: () => phone('봉투 선택', `<div class="env-grid tv-env tv-deal">${[0, 1, 2, 3, 4, 5].map((i) => `<div class="env ${i === 1 ? 'mine' : ''}" style="--d:${i * 0.14}s"><div class="body"><div class="seal">${'ⅠⅡⅢⅣⅤⅥ'[i]}</div></div></div>`).join('')}</div>
      <div class="tv-words tv-pop" ${at(1)}>${['바다', '거울', '시계', '열쇠', '편지'].map((w, i) => `<span style="--d:${i * 0.12}s">${w}</span>`).join('')}</div>
      <div class="tv-note tv-lock" ${at(2)}>🔒 다른 사람에게는 보이지 않아요</div>`),
  },
  {
    kicker: 'STEP 2 · 히든 워드', title: '다섯 개 중 단 하나',
    lines: [
      '라운드마다 봉투 속 다섯 단어 중 하나를 나의 히든 워드로 정해요.',
      '1라운드에 쓴 단어는 2라운드에 다시 쓸 수 없어요.',
    ],
    fx: [() => sfx.flip(), () => sfx.wrong()],
    visual: () => phone('히든 워드 지정', `<div class="wcards tv-wc tv-flip">${['바다', '거울', '시계', '열쇠', '편지'].map((w, i) => `<div class="wcard ${i === 0 ? 'on tv-glow' : ''}" style="--d:${i * 0.12}s"><small>0${i + 1}</small>${w}</div>`).join('')}</div>
      <div class="tv-note tv-strike" ${at(1)}>2라운드: <s>바다</s> → 남은 네 단어 중에서</div>`),
  },
  {
    kicker: 'STEP 3 · 출제 순서', title: '누가 먼저 낼까',
    lines: [
      '출제 순서는 1라운드에는 추첨으로 정해요.',
      '2라운드에는 점수가 낮은 사람부터 출제해서 역전 기회를 줘요.',
    ],
    fx: [() => [0, 1, 2, 3].forEach((i) => setTimeout(() => sfx.flip(), i * 220)), null],
    visual: () => phone('출제 순서', `<div class="lottery tv-shuffle">${P.map((p, i) => `<div class="lot-item" style="--d:${i * 0.2}s;--o:${[2, 0, 3, 1][i]}"><span class="n gold-text">${i + 1}</span>${avatar(p, 'sm')}<b class="grow">${p.name}</b></div>`).join('')}</div>
      <div class="tv-note tv-stamp" ${at(1)}>2라운드 · 점수 낮은 순 ⬆</div>`),
  },
  {
    kicker: 'STEP 4 · 힌트 제시', title: 'AI 유사도 점수',
    lines: [
      '출제자는 히든 워드와 관련된 한글 명사를 힌트로 입력해요.',
      'AI가 히든 워드와 힌트를 비교해 0에서 100퍼센트 사이의 점수를 매겨요.',
      '힌트를 낼 때마다 단어와 점수가 모두에게 바로 공개돼요.',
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
    kicker: 'AI 채점 기준', title: '세 가지 관점',
    lines: [
      '첫째, 의미적 거리. 시작과 출발처럼 뜻이 가까울수록 점수가 높아요.',
      '둘째, 문맥적 공생. 비와 우산처럼 함께 자주 쓰이면 점수가 높아요.',
      '셋째, 관계적 구조. 바퀴와 자전거처럼 부분과 전체로 이어지면 점수가 높아요.',
      '뜻이 여러 개인 단어는 가장 가까운 뜻으로 계산돼요. 겨울과 눈처럼요. 이걸 이용해 상대를 헷갈리게 해 보세요!',
    ],
    fx: [() => sfx.flip(), () => sfx.flip(), () => sfx.flip(), () => sfx.reveal()],
    visual: () => `<div class="tv-pairs">${[['의미적 거리', '시작', '출발', 91], ['문맥적 공생', '비', '우산', 84], ['관계적 구조', '바퀴', '자전거', 86], ['동음이의어 · 가장 가까운 뜻', '겨울', '눈(雪)', 88]].map(([k, a, b, s], i) => `<div class="tv-pair tv-link-anim" ${at(i)}><div class="label">${k}</div><div class="row" style="justify-content:center"><span class="tv-w tv-l">${a}</span><i class="tv-link"></i><span class="tv-w tv-r">${b}</span><span class="tv-sc">${s}%</span></div></div>`).join('')}</div>`,
  },
  {
    kicker: 'STEP 5 · 95% 규칙', title: '너무 가까우면 STOP',
    lines: [
      '점수판은 95퍼센트 이상 구역과 그 아래 구역으로 나뉘어요.',
      '95퍼센트 이상인 힌트가 나오면 그 즉시 힌트 제시가 끝나요.',
    ],
    fx: [null, () => { setTimeout(() => { sfx.stop(); shakeStage(); }, 700); }],
    visual: () => phone('1차 힌트 제시', `<div class="card board" style="padding:0">
      <div class="zone top"><div class="zone-h"><span class="zone-range">95% 이상</span></div><div class="hints"><div ${at(1)} class="tv-drop">${hint('파도', 97.1, 3)}</div></div></div>
      <div class="zone low"><div class="zone-h"><span class="zone-range">95% 미만</span></div><div class="hints">${hint('여름', 78.4, 1)}${hint('섬', 92.3, 2)}</div></div></div>
      <div class="tv-stop tv-slam" ${at(1)}>STOP</div>`),
  },
  {
    kicker: 'STEP 6 · 힌트 규칙', title: '힌트의 한계',
    lines: [
      '힌트는 한 차수에 최대 열 개, 기본 1분 안에 내야 해요.',
      '히든 워드 자체나, 히든 워드가 들어간 단어는 힌트로 쓸 수 없어요.',
      '시간이 끝나거나 힌트를 다 써도 95퍼센트가 안 나오면, AI가 90퍼센트 이상인 비슷한 단어 하나를 강제로 공개해요.',
    ],
    fx: [() => sfx.submit(), () => sfx.error(), () => sfx.reveal()],
    visual: () => phone('힌트 공개', `<div class="row tv-limits" ${at(0)}><div class="tv-pulse"><b class="gold-text">10</b><span>최대 힌트</span></div><div class="tv-pulse" style="--d:.3s"><b class="gold-text">1:00</b><span>제한 시간</span></div></div>
      <div class="tv-ban" ${at(1)}><span style="--d:0s">바다</span><span style="--d:.25s">바닷가</span><span style="--d:.5s">바닷물</span></div>
      <div class="hints tv-glow-in" ${at(2)}>${hint('해변', 93.5, '', 'near')}</div>`),
  },
  {
    kicker: 'STEP 7 · 추리', title: '정답 동시 공개',
    lines: [
      '나머지 플레이어는 1분 안에 히든 워드라고 생각하는 단어를 적어요.',
      '피스 한 개를 쓰면 답안을 하나 더 낼 수 있어요.',
      '마감되면 모든 답안이 동시에 공개돼요.',
    ],
    fx: [() => typeSfx(2), () => sfx.click(), () => { [0, 1, 2].forEach((i) => setTimeout(() => sfx.flip(), 300 + i * 500)); setTimeout(() => { sfx.correct(); confetti(70); }, 900); }],
    visual: () => phone('1차 정답 제출', `${typing('바다', 0)}
      <div class="piece-toggle tv-toggle" ${at(1)}><i class="piece-ico"></i><div class="grow"><b>피스 사용</b><div class="muted" style="font-size:12px">답안 1개 추가</div></div><span class="switch"></span></div>
      <div class="ans-grid tv-ans tv-cards" ${at(2)}>${[['서연', '여름', 0], ['지호', '바다', 1], ['AI 루카', '해변<br>섬', 0]].map(([n, w, ok], i) => `<div class="acard ${ok ? 'ok' : 'no'}" style="--d:${0.3 + i * 0.5}s"><div class="face"><div class="muted" style="font-size:11px">${n}</div><div class="aw">${w}</div><div class="res">${ok ? '정답 +1' : '오답'}</div></div></div>`).join('')}</div>`),
  },
  {
    kicker: 'STEP 8 · 차수', title: '최대 3차까지',
    lines: [
      '아무도 맞히지 못하면 같은 출제자가 2차 힌트를 더 내요.',
      '그래도 못 맞히면 3차까지 이어져요. 이전 힌트는 계속 보여요.',
    ],
    fx: [() => sfx.submit(), () => sfx.submit()],
    visual: () => phone('2차 힌트 제시', `<div class="stage-dots tv-dots" style="justify-content:center;margin-bottom:10px"><i class="past"></i><i class="on" ${at(0)}></i><i ${at(1)}></i></div>
      <div class="stage-sep">1차</div>${hint('여름', 78.4, 1)}${hint('소금', 71.2, 2)}
      <div class="stage-sep" ${at(0)}>2차</div><div ${at(0)} class="tv-hint">${hint('수평선', 88.6, 1)}</div><div ${at(1)} class="tv-hint">${hint('항구', 90.2, 2)}</div>`),
  },
  {
    kicker: 'STEP 9 · 점수', title: '숨길수록 쌓인다',
    lines: [
      '정답을 맞힌 사람은 모두 1점을 얻어요.',
      '아무도 못 맞히면 출제자가 차수마다 1점, 2점, 3점을 쌓아 최대 6점까지 얻어요.',
      '2라운드는 모든 점수가 2배! 힌트나 답안을 하나도 내지 않으면 1점이 깎여요.',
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
    kicker: 'FINAL', title: '공개와 우승',
    lines: [
      '턴이 끝나면 히든 워드가 공개되고, 힌트들이 얼마나 가까웠는지 관계도로 보여 줘요.',
      '두 라운드가 끝나면 점수가 가장 높은 사람이 우승! 동점이면 피스를 더 많이 남긴 사람이 이겨요.',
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

// ───────── 음성 (선택) ─────────
let koVoice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter((v) => (v.lang || '').toLowerCase().startsWith('ko'));
  // 남성 목소리가 있으면 우선
  koVoice = vs.find((v) => /google|yuna|sora|heami|natural|neural/i.test(v.name)) || vs[0] || null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.addEventListener?.('voiceschanged', pickVoice); }

function speak(text, token, isLive, onStart) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) { resolve(false); return; }
    try { speechSynthesis.cancel(); } catch { /* noop */ }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ko-KR'; u.rate = 1.0; u.pitch = 1.0;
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
const readTime = (text) => 1800 + text.length * 110;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function openTutorial() {
  const el = document.createElement('div');
  el.className = 'tut';
  const canVoice = 'speechSynthesis' in window;
  let voice = canVoice && safeLS('hw.voice') === true; // 기본은 텍스트 위주 (음성 꺼짐)
  el.innerHTML = `
    <div class="tut-head"><span class="label">게임 설명</span><span class="sp"></span><span class="tut-count disp"></span>
      <button class="icon-btn" data-t="close" aria-label="닫기">${ICON.close}</button></div>
    <div class="tut-stage">
      <div class="tut-visual"></div>
      <div class="tut-text">
        <div class="tut-host"><div><div class="t-kicker"></div><h2 class="tut-title"></h2></div></div>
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
  let idx = 0, line = 0, playing = true, token = 0, closed = false;
  const live = (t) => t === token && playing && !closed;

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
        await speak(text, t, live);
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
      if (playing) { playing = false; token++; try { speechSynthesis.cancel(); } catch { /* noop */ } }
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
