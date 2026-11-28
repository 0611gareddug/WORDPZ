// 모션그래픽 튜토리얼: 장면 타임라인 + 자막 + (선택) 음성 내레이션
import { esc, safeLS } from './util.js';
import { ICON, emblem, avatar } from './ui.js';
import { wordMap } from './wordmap.js';
import { sfx } from './audio.js';

const hintRows = (list, secret = false) => list.map(([w, s], i) => `
  <div class="hint ${s >= 95 ? 'stop' : s >= 80 ? 'hot' : ''}" style="--s:${s};animation-delay:${0.5 + i * 0.55}s"><i class="bar"></i><span class="i">${i + 1}</span>
  ${secret ? '<span class="w secret">? ? ?</span>' : `<span class="w">${esc(w)}</span>`}<span class="s">${s.toFixed(1)}%</span></div>`).join('');

const SCENES = [
  {
    d: 7000,
    cap: '히든 워드에 오신 것을 환영합니다. AI가 계산한 단어 유사도를 단서로, 상대의 비밀 단어를 맞히는 추리 심리 게임입니다.',
    html: () => `<div class="t-anim">${emblem()}<div class="t-kicker">HIDDEN · WORD</div><div class="title gold-text">히든 워드</div><div class="muted">3~6명 · 2라운드 · 온라인 대전</div></div>`,
  },
  {
    d: 7500,
    cap: '먼저 딜러룸에서 봉투 하나를 고릅니다. 봉투 안에는 고유명사가 아닌 명사 다섯 개가 들어 있습니다.',
    html: () => `<div><div class="t-kicker t-anim">STEP 01 · 게임 준비</div><div class="t-title t-anim">봉투 선택</div>
      <div class="env-grid" style="max-width:520px;margin:20px auto 0;grid-template-columns:repeat(3,1fr)">${[0, 1, 2, 3, 4, 5].map((i) => `<div class="env ${i === 4 ? 'mine' : ''}" style="animation-delay:${0.4 + i * 0.18}s"><div class="body"><div class="seal">${'ⅠⅡⅢⅣⅤⅥ'[i]}</div><div class="no">No.0${i + 1}</div></div></div>`).join('')}</div></div>`,
  },
  {
    d: 8000,
    cap: '게임은 총 두 라운드. 라운드가 시작될 때마다 다섯 단어 중 하나를 나만의 히든 워드로 정합니다. 1라운드에 쓴 단어는 다시 쓸 수 없어요.',
    html: () => `<div><div class="t-kicker t-anim">STEP 02 · 히든 워드 지정</div><div class="t-title t-anim">5개 중 단 하나</div>
      <div class="wcards" style="max-width:600px;margin:18px auto 0">${['바다', '거울', '시계', '열쇠', '편지'].map((w, i) => `<div class="wcard ${i === 0 ? 'on' : ''}" style="animation-delay:${0.5 + i * 0.2}s"><small>0${i + 1}</small>${w}</div>`).join('')}</div></div>`,
  },
  {
    d: 9500,
    cap: '출제자는 히든 워드와 관련된 한글 명사를 힌트로 입력합니다. AI가 두 단어를 비교해 0에서 100 사이의 유사도 점수를 매깁니다.',
    html: () => `<div><div class="t-kicker t-anim">STEP 03 · 힌트 제시</div><div class="t-title t-anim">AI 유사도 점수</div>
      <div class="row t-anim" style="justify-content:center;margin:10px 0 14px"><span class="hidden-word-pill"><span class="label">히든 워드</span><b>바다</b></span></div>
      <div class="hints" style="max-width:460px;margin:0 auto;text-align:left">${hintRows([['여름', 78.4], ['소금', 71.2], ['섬', 92.3], ['갈매기', 83.0]])}</div></div>`,
  },
  {
    d: 10000,
    cap: '점수는 세 가지 관점을 종합합니다. 뜻이 얼마나 가까운지, 같은 문맥에서 얼마나 함께 쓰이는지, 그리고 부분과 전체처럼 어떤 관계로 이어지는지.',
    html: () => `<div><div class="t-kicker t-anim">AI 채점 기준</div><div class="t-title t-anim">세 가지 관점</div>
      <div class="t-cards" style="max-width:520px;margin:16px auto 0">
        <div class="t-card t-anim" style="animation-delay:.5s"><b>의미적 거리</b><div class="ex">두 단어의 뜻이 얼마나 가까운가 · 예) 시작 ↔ 출발</div></div>
        <div class="t-card t-anim" style="animation-delay:1.6s"><b>문맥적 공생</b><div class="ex">같은 문맥에서 얼마나 자주 함께 쓰이는가 · 예) 비 ↔ 우산</div></div>
        <div class="t-card t-anim" style="animation-delay:2.7s"><b>관계적 구조</b><div class="ex">어떤 관계로 연결되는가 · 예) 바퀴 ↔ 자전거 (부분과 전체)</div></div>
      </div></div>`,
  },
  {
    d: 9000,
    cap: '힌트를 입력하는 동안 다른 플레이어에게는 점수만 보입니다. 단, 95퍼센트 이상인 힌트가 나오면 그 즉시 힌트 제시가 끝납니다.',
    fx: () => setTimeout(() => sfx.stop(), 3600),
    html: () => `<div><div class="t-kicker t-anim">STEP 04 · 95% 규칙</div><div class="t-title t-anim">너무 가까우면 STOP</div>
      <div class="hints" style="max-width:460px;margin:14px auto 0;text-align:left">${hintRows([['여름', 78.4], ['섬', 92.3], ['파도', 97.1]], true)}</div>
      <div class="stop-sign" style="font-size:54px;display:inline-block;margin-top:18px;animation-delay:3.4s;animation-duration:5s">STOP</div></div>`,
  },
  {
    d: 9500,
    cap: '힌트는 한 차수에 최대 열 개, 제한 시간 안에만 낼 수 있어요. 95퍼센트가 나오지 않으면 AI가 히든 워드와 가장 비슷한 단어 하나를 추가로 공개합니다.',
    html: () => `<div><div class="t-kicker t-anim">힌트 규칙</div>
      <div class="row t-anim" style="justify-content:center;gap:26px;margin:14px 0 18px"><div><div class="t-big-num gold-text">10</div><div class="muted">최대 힌트</div></div><div><div class="t-big-num gold-text">1:00</div><div class="muted">기본 제한 시간</div></div></div>
      <div class="hint near t-anim" style="--s:93.5;max-width:420px;margin:0 auto;text-align:left;animation-delay:1.8s"><i class="bar"></i><span class="i"></span><span class="w">해변</span><span class="tagx">AI 근접 단어</span><span class="s">93.5%</span></div></div>`,
  },
  {
    d: 9500,
    cap: '나머지 플레이어는 제한 시간 안에 히든 워드라고 생각하는 단어를 적고, 모두 동시에 공개합니다. 피스 한 개를 쓰면 답안을 하나 더 낼 수 있습니다.',
    html: () => `<div><div class="t-kicker t-anim">STEP 05 · 추리</div><div class="t-title t-anim">동시 공개</div>
      <div class="ans-grid" style="max-width:560px;margin:16px auto 0">${[['카드1', '여름', 0], ['카드2', '바다', 1], ['카드3', '해변<br>섬', 0]].map(([n, w, ok], i) => `<div class="acard ${ok ? 'ok' : 'no'}" style="animation-delay:${0.8 + i * 0.9}s"><div class="face">${avatar({ av: '♠♥♦'[i], col: ['#d8b45a', '#c8453b', '#6a8fd1'][i] }, 'sm')}<div class="aw">${w}</div><div class="res">${ok ? '정답' : '오답'}${i === 2 ? ' · 피스' : ''}</div></div></div>`).join('')}</div></div>`,
  },
  {
    d: 10000,
    cap: '아무도 맞히지 못하면 같은 출제자가 2차, 최대 3차까지 힌트를 더 냅니다. 실패한 차수마다 출제자가 1점, 2점, 3점을 차곡차곡 얻습니다.',
    html: () => `<div><div class="t-kicker t-anim">STEP 06 · 차수와 득점</div><div class="t-title t-anim">숨길수록 쌓인다</div>
      <div class="t-cards" style="max-width:460px;margin:16px auto 0">
        <div class="t-card t-anim" style="animation-delay:.5s"><b>정답자</b> 맞힌 사람 모두 <b>+1점</b><div class="ex">정답이 나오면 다음 출제자로 넘어가요</div></div>
        <div class="t-card t-anim" style="animation-delay:1.5s"><b>출제자</b> 1차 실패 +1 · 2차 실패 +2 · 3차 실패 +3<div class="ex">3차까지 숨기면 최대 6점 누적</div></div>
        <div class="t-card t-anim" style="animation-delay:2.5s"><b>2라운드</b> 모든 승점 <b>2배</b> · 점수 낮은 순 출제<div class="ex">힌트나 답안을 하나도 내지 않으면 1점 감점</div></div>
      </div></div>`,
  },
  {
    d: 9000,
    cap: '턴이 끝나면 히든 워드가 공개되고, 힌트들이 얼마나 가까웠는지 관계도로 보여 줍니다.',
    html: () => `<div class="t-anim" style="max-width:520px;margin:0 auto">${wordMap('바다', [{ w: '파도', s: 97.1 }, { w: '섬', s: 92.3 }, { w: '갈매기', s: 83 }, { w: '여름', s: 78.4 }, { w: '소금', s: 71.2 }, { w: '해변', s: 93.5, near: true }])}</div>`,
  },
  {
    d: 8000,
    cap: '두 라운드가 끝나면 최종 승점이 가장 높은 사람이 승리합니다. 동점이라면 피스를 더 많이 남긴 사람이 이깁니다. 이제 게임을 시작해 볼까요?',
    fx: () => setTimeout(() => sfx.fanfare(), 900),
    html: () => `<div><div class="t-kicker t-anim">FINAL</div><div class="t-title t-anim gold-text">최종 승점 공개</div>
      <div class="podium">${[['2위', 11, '♥', '#c8453b'], ['1위', 16, '♠', '#d8b45a'], ['3위', 10, '♦', '#6a8fd1']].map(([r, s, a, c], i) => `<div class="pod ${i === 1 ? 'first' : ''}" style="animation-delay:${[1.2, 2.2, 0.6][i]}s">${i === 1 ? '<div class="crown">♛</div>' : ''}<div class="rk">${r}</div><div style="display:grid;place-items:center">${avatar({ av: a, col: c }, i === 1 ? 'xl' : 'lg')}</div><div class="ps gold-text">${s}</div></div>`).join('')}</div></div>`,
  },
];

export function openTutorial() {
  const total = SCENES.reduce((a, s) => a + s.d, 0);
  const el = document.createElement('div');
  el.className = 'tut';
  el.innerHTML = `<div class="tut-stage"><div class="scene"></div><div class="tut-cap"><span></span></div></div>
    <div class="tut-bar">
      <button class="icon-btn" data-t="prev" aria-label="이전">${ICON.prev}</button>
      <button class="icon-btn" data-t="play" aria-label="재생">${ICON.pause}</button>
      <button class="icon-btn" data-t="next" aria-label="다음">${ICON.next}</button>
      <div class="tut-prog"><i></i></div>
      <span class="tut-time">0:00 / ${fmt(total)}</span>
      <button class="icon-btn ${safeLS('hw.voice') === false ? 'off' : ''}" data-t="voice" aria-label="내레이션">${ICON.voice}</button>
      <button class="icon-btn" data-t="close" aria-label="닫기">${ICON.close}</button>
    </div>`;
  document.body.appendChild(el);
  const scene = el.querySelector('.scene');
  const cap = el.querySelector('.tut-cap span');
  const bar = el.querySelector('.tut-prog i');
  const time = el.querySelector('.tut-time');
  let idx = -1, t0 = 0, elapsed = 0, playing = true, raf = 0;
  let voice = safeLS('hw.voice') !== false && 'speechSynthesis' in window;
  const startOf = (i) => SCENES.slice(0, i).reduce((a, s) => a + s.d, 0);

  function speak(text) {
    if (!voice || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ko-KR'; u.rate = 1.05; u.pitch = 0.95;
    const v = speechSynthesis.getVoices().find((x) => x.lang?.startsWith('ko'));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
  function show(i, at = 0) {
    idx = i;
    const s = SCENES[i];
    scene.innerHTML = s.html();
    cap.textContent = s.cap;
    elapsed = startOf(i) + at;
    t0 = performance.now() - at;
    sfx.flip();
    if (s.fx) s.fx();
    if (playing) speak(s.cap);
  }
  function loop() {
    if (playing) {
      const local = performance.now() - t0;
      const s = SCENES[idx];
      elapsed = startOf(idx) + Math.min(local, s.d);
      if (local >= s.d) {
        if (idx < SCENES.length - 1) show(idx + 1);
        else { playing = false; setPlayIcon(); }
      }
    }
    bar.style.width = `${(elapsed / total) * 100}%`;
    time.textContent = `${fmt(elapsed)} / ${fmt(total)}`;
    raf = requestAnimationFrame(loop);
  }
  const setPlayIcon = () => { el.querySelector('[data-t="play"]').innerHTML = playing ? ICON.pause : ICON.play; };
  let pausedAt = 0;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (e.target.closest('.tut-prog')) {
      const r = e.target.closest('.tut-prog').getBoundingClientRect();
      const t = ((e.clientX - r.left) / r.width) * total;
      let acc = 0;
      for (let i = 0; i < SCENES.length; i++) { if (t < acc + SCENES[i].d) { show(i, t - acc); break; } acc += SCENES[i].d; }
      return;
    }
    if (!b) return;
    const k = b.dataset.t;
    if (k === 'close') close();
    if (k === 'prev') show(Math.max(0, idx - 1));
    if (k === 'next') { if (idx < SCENES.length - 1) show(idx + 1); }
    if (k === 'play') {
      if (playing) { playing = false; pausedAt = performance.now() - t0; speechSynthesis?.pause?.(); }
      else {
        playing = true;
        if (idx === SCENES.length - 1 && pausedAt === 0) show(0);
        else { t0 = performance.now() - pausedAt; speechSynthesis?.resume?.(); }
        pausedAt = 0;
      }
      setPlayIcon();
    }
    if (k === 'voice') {
      voice = !voice; safeLS('hw.voice', voice); b.classList.toggle('off', !voice);
      if (!voice) speechSynthesis?.cancel(); else speak(SCENES[idx].cap);
    }
  });
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', onKey);
  function close() {
    cancelAnimationFrame(raf);
    try { speechSynthesis.cancel(); } catch { /* noop */ }
    removeEventListener('keydown', onKey);
    el.remove();
  }
  show(0);
  loop();
}
const fmt = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
