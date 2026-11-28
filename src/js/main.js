// 앱 진입점: 화면 전환, 이벤트 처리, 연출 트리거
import { $, esc, safeLS, isMobile, vibrate, vals, validCode, fmtScore } from './util.js';
import { createStore } from './store.js';
import { Room, lastSession } from './room.js';
import { HostEngine } from './host.js';
import * as D from './dict.js';
import { sfx, unlockAudio, audioPref, setAudio, setBgmMood } from './audio.js';
import { ICON, emblem, avatar, patch, forget, toast, modal, confirmBox, initTimers, toggleFullscreen, isFull, countUp, confetti } from './ui.js';
import * as V from './views.js';
import { openTutorial } from './tutorial.js';
import { addBot } from './bots.js';
import { openDrawPad } from './drawpad.js';
import { protect } from './protect.js';
import { AVATARS, COLORS, LIMITS, MAX_PLAYERS, STOP_SCORE } from './rules.js';

/* global __DEV__ */
// 디자인 테마 (기본: 픽셀)
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = t === 'pixel' ? '#1a1c2c' : '#fff7ec';
}
applyTheme(safeLS('hw.theme') || 'pixel');
if (typeof __DEV__ === 'undefined' || !__DEV__) protect();

const app = {
  store: null, room: null, host: null,
  profile: safeLS('hw.profile') || { name: '', av: AVATARS[Math.floor(Math.random() * 4)], col: COLORS[Math.floor(Math.random() * COLORS.length)] },
  dictReady: false, dictProg: 0, dictErr: false,
  usePiece: false, pendingCode: null,
  chatOpen: false, chatSeen: 0,
  fx: {},
};
if (typeof __DEV__ !== 'undefined' && __DEV__) { window.__hw = app; window.__hwD = D; }
if (!COLORS.includes(app.profile.col)) app.profile.col = COLORS[0]; // 이전 테마 색상 정리
if (!AVATARS.includes(app.profile.av) && !(app.profile.av === 'draw' && app.profile.draw)) app.profile.av = AVATARS[0];

const root = document.getElementById('app');
root.innerHTML = `
  <header class="topbar">
    <div class="brand">${emblem('')}<span>히든 워드</span></div>
    <span class="sp"></span>
    <div data-region="top-room"></div>
    <div data-region="top-chat"></div>
    <button class="icon-btn" data-act="settings" aria-label="설정">${ICON.gear}</button>
    <button class="icon-btn" data-act="full" aria-label="전체 화면" style="${isMobile() ? '' : 'display:none'}">${ICON.full}</button>
  </header>
  <main class="main" id="main"></main>
  <div id="chat"></div>`;
const main = $('#main');

// ───────── 렌더링 ─────────
let curKey = '';
const regionCache = new Map();
let raf = 0;
function render() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }

function screen() {
  const r = app.room;
  if (!r || !r.meta) return { key: 'home', html: V.homeView(app) };
  if (r.meta.status === 'lobby' || !r.game) return { key: 'lobby', html: V.lobbyView(app) };
  const g = r.game;
  const spec = r.me?.role !== 'player' || !vals(g.roster).includes(r.uid);
  const pre = spec ? '<div class="spec-bar">관전 중이에요 · 히든 워드는 공개 전까지 보이지 않아요</div>' : '';
  const k = `g:${g.phase}:${g.tk || ''}:${g.stage || ''}:${g.round}`;
  const views = {
    envelope: V.envelopeView, choose: V.chooseView, lottery: V.lotteryView, turnIntro: V.turnIntroView,
    hint: V.hintView, hintReveal: V.hintView, answer: V.answerView, answerReveal: V.answerRevealView,
    turnEnd: V.turnEndView, roundEnd: V.roundEndView, final: V.finalView,
  };
  const fn = views[g.phase] || (() => '<div class="spinner"></div>');
  return { key: g.phase === 'hintReveal' ? `g:hint:${g.tk}:${g.stage}:${g.round}` : k, html: pre + fn(app) };
}

function draw() {
  const { key, html } = screen();
  if (key !== curKey) {
    curKey = key;
    regionCache.clear();
    const fe = document.activeElement;
    const keep = fe && fe.tagName === 'INPUT' && fe.id && main.contains(fe) ? { id: fe.id, v: fe.value } : null;
    main.innerHTML = html;
    if (keep) { const n = document.getElementById(keep.id); if (n) { n.value = keep.v; n.focus(); } }
    for (const el of main.querySelectorAll('[data-region]')) regionCache.set(el.dataset.region, el.innerHTML);
    window.scrollTo({ top: 0, behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
    afterScreen(key);
  } else {
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    for (const el of tpl.content.querySelectorAll('[data-region]')) {
      if (el.parentElement && el.parentElement.closest('[data-region]')) continue;
      const name = el.dataset.region;
      const h = el.innerHTML;
      if (regionCache.get(name) === h) continue;
      const live = main.querySelector(`[data-region="${name}"]`);
      if (!live) continue;
      // 입력 중인 영역은 포커스를 잃지 않도록 보존
      const focused = live.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' ? document.activeElement : null;
      const saved = focused ? { id: focused.id, v: focused.value, s: focused.selectionStart } : null;
      live.innerHTML = h;
      regionCache.set(name, h);
      if (saved && saved.id) {
        const n = document.getElementById(saved.id);
        if (n) { n.value = saved.v; n.focus(); try { n.setSelectionRange(saved.s, saved.s); } catch { /* noop */ } }
      }
    }
  }
  drawTop();
  drawChat();
  drawDynamic();
  countUp(main);
}

function afterScreen(key) {
  if (key.startsWith('g:hint:') && app.room?.game?.hinter === app.room.uid && app.room.game.phase === 'hint') {
    setTimeout(() => $('#hintin')?.focus(), 200);
  }
  if (key.startsWith('g:answer:')) {
    app.usePiece = false;
    forget($('[data-region="dock-ans"]'));
  }
}

function drawTop() {
  const r = app.room;
  const ap = audioPref();
  $('.topbar').classList.toggle('in-room', !!r?.code);
  patch($('[data-region="top-room"]'), r?.code ? (r.meta?.offline ? '<span class="chip ai">SOLO · AI 대전</span>' : `<button class="chip" data-act="copy-code" style="cursor:pointer">ROOM ${esc(r.code)}</button>`) : '');
  void ap;
  $('[data-act="full"]').innerHTML = isFull() ? ICON.unfull : ICON.full;
}

/** 출제자 입력창 보조 정보 (개수, 자동완성) */
function drawDynamic() {
  const r = app.room;
  if (!r?.game) return;
  const g = r.game;
  const cnt = $('[data-region="hcount"]');
  if (cnt) cnt.textContent = `${r.myHints().length} / ${r.settings.hintMax}`;
}

// ───────── 채팅 ─────────
function drawChat() {
  const box = $('#chat');
  const r = app.room;
  if (!r?.code) { patch(box, ''); patch($('[data-region="top-chat"]'), ''); return; }
  const msgs = Object.entries(r.d.chat || {}).sort((a, b) => (a[1].t || 0) - (b[1].t || 0)).slice(-60);
  const lastT = msgs.length ? msgs[msgs.length - 1][1].t : 0;
  if (app.chatOpen) app.chatSeen = lastT;
  const unread = msgs.filter(([, m]) => m.t > app.chatSeen && m.u !== r.uid).length;
  const locked = r.chatLocked();
  patch($('[data-region="top-chat"]'), `<button class="icon-btn chat-btn ${app.chatOpen ? 'on' : ''}" data-act="chat" aria-label="채팅">${ICON.chat}${unread && !app.chatOpen ? `<span class="badge">${unread > 9 ? '9+' : unread}</span>` : ''}</button>`);
  if (!app.chatOpen) { patch(box, ''); return; }
  const log = msgs.map(([, m]) => `<div class="msg ${m.u === r.uid ? 'me' : ''}"><b>${esc(m.n)}</b>${esc(m.x)}</div>`).join('') || '<div class="msg sys">아직 메시지가 없어요</div>';
  const html = `<div class="chat-panel card"><div class="chat-h">방 채팅<span class="sp"></span><button class="icon-btn" data-act="chat" style="width:32px;height:32px">${ICON.close}</button></div>
    <div class="chat-log" data-region="chatlog">${log}</div>
    ${locked ? '<div class="chat-lock">힌트·정답 단계에서는 정보 누설 방지를 위해 채팅이 잠겨요</div>' : '<div class="chat-in"><input class="field" id="chatin" maxlength="120" placeholder="메시지 입력" autocomplete="off" enterkeyhint="send"><button class="btn sm" data-act="send" style="--h:42px">전송</button></div>'}</div>`;
  const panel = box.querySelector('.chat-panel');
  const lockedNow = !!box.querySelector('.chat-lock');
  if (!panel || lockedNow !== locked) {
    const v = $('#chatin')?.value || '';
    patch(box, html);
    if ($('#chatin')) { $('#chatin').value = v; }
  } else {
    patch(box.querySelector('[data-region="chatlog"]'), log);
  }
  const lg = box.querySelector('.chat-log');
  if (lg) lg.scrollTop = lg.scrollHeight;
}

// ───────── 연출 트리거 ─────────
function effects() {
  const r = app.room;
  if (!r?.game || r.meta?.status === 'lobby') {
    setBgmMood('calm');
    if (r?.meta) {
      const n = Object.keys(r.players).length;
      if (app.fx.pc !== undefined && n > app.fx.pc) sfx.join();
      app.fx.pc = n;
    }
    return;
  }
  const g = r.game, fx = app.fx;
  const phaseKey = `${g.phase}:${g.tk}:${g.stage}`;
  setBgmMood(['hint', 'answer'].includes(g.phase) ? 'tense' : 'calm');
  if (fx.phaseKey !== phaseKey) {
    const first = fx.phaseKey === undefined;
    fx.phaseKey = phaseKey;
    if (!first) onPhase(g);
  }
  // 실시간 힌트 점수
  if (g.phase === 'hint') {
    const l = vals(r.liveStage()?.l);
    const k = `${g.tk}:${g.stage}`;
    if (fx.liveK === k && l.length > fx.liveN) sfx.score(l[l.length - 1]);
    fx.liveK = k; fx.liveN = l.length;
  }
  // 95% STOP
  if (['hint', 'hintReveal'].includes(g.phase)) {
    const live = r.liveStage();
    const k = `${g.tk}:${g.stage}`;
    if (live?.done === 'stop' && fx.stopK !== k) { fx.stopK = k; stopFx(); }
  }
  // 최종 결과 기록 저장
  if (g.phase === 'final' && fx.saved !== r.meta.gid) {
    fx.saved = r.meta.gid;
    const rec = V.buildRecord(r);
    if (rec) {
      const hist = safeLS('hw.history') || [];
      hist.unshift(rec);
      safeLS('hw.history', hist.slice(0, 15));
    }
  }
}
function onPhase(g) {
  const r = app.room;
  if (['hint', 'answer'].includes(g.phase) && app.chatOpen) { app.chatOpen = false; forget($('#chat')); }
  switch (g.phase) {
    case 'envelope': sfx.paper(); break;
    case 'choose': sfx.flip(); break;
    case 'lottery': vals(g.order).forEach((_, i) => setTimeout(() => sfx.flip(), 300 + i * 450)); break;
    case 'turnIntro':
      sfx.paper();
      if (g.hinter === r.uid) { vibrate([60, 40, 60]); toast(g.stage === 1 ? '당신이 출제자예요!' : `${g.stage}차 힌트를 제시하세요`); }
      break;
    case 'hint': sfx.submit(); break;
    case 'answer': sfx.submit(); vibrate(40); break;
    case 'answerReveal': {
      const last = g.last || {};
      const myIdx = vals(last.order).indexOf(r.uid);
      if (myIdx >= 0 && last.out?.[r.uid]?.ok) setTimeout(() => confetti(90), 900 + myIdx * 1100);
      vals(last.order).forEach((u, i) => setTimeout(() => {
        sfx.flip();
        setTimeout(() => (last.out?.[u]?.ok ? sfx.correct() : sfx.wrong()), 380);
      }, 400 + i * 1100));
      break;
    }
    case 'turnEnd': sfx.reveal(); setTimeout(() => confetti(70), 500); break;
    case 'roundEnd': sfx.fanfare(); break;
    case 'final': setTimeout(() => { sfx.fanfare(); confetti(160); }, 2400); break;
    default:
  }
}
function stopFx() {
  sfx.stop();
  vibrate([200, 80, 200]);
  const el = document.createElement('div');
  el.className = 'stop-fx';
  el.innerHTML = '<div class="stop-sign">STOP</div>';
  document.body.appendChild(el);
  main.classList.remove('shake'); void main.offsetWidth; main.classList.add('shake');
  setTimeout(() => el.remove(), 2700);
}

// ───────── 방 연결 ─────────
async function enterRoom(fn) {
  if (!app.profile.name?.trim()) { toast('닉네임을 입력해 주세요.', 'err'); $('#nick')?.focus(); return; }
  safeLS('hw.profile', app.profile);
  const store = createStore();
  const room = new Room(store);
  const wait = modal('<div class="center" style="padding:10px 0"><div class="spinner"></div><p class="muted" style="margin:14px 0 0">방에 연결하는 중이에요…</p></div>');
  try {
    await fn(room);
  } catch (e) {
    wait.close();
    toast(e.message || '입장하지 못했어요.', 'err');
    try { store.close(); } catch { /* noop */ }
    return;
  } finally { wait.el.parentElement?.remove(); }
  app.store = store;
  store.onStatus((st, info) => {
    if (app.room !== room) return;
    if (st === 'reconnecting') toast('방장과 연결이 끊겼어요. 새 방장에게 다시 연결하는 중…');
    if (st === 'client' && app.fx.wasLost) toast('다시 연결됐어요');
    if (st === 'host' && info?.promoted) toast('방장이 나가서 당신이 새 방장이 되었어요');
    if (st === 'lost') {
      modal('<h3>방과의 연결이 끊어졌어요</h3><p class="muted">방장과 다른 참가자 모두와 연결할 수 없어요. 인터넷 연결을 확인한 뒤 같은 방 코드로 다시 들어가 보세요.</p><button class="btn block" data-close>확인</button>');
      leaveRoom();
    }
    if (st === 'kicked') kickedOut();
    app.fx.wasLost = st === 'reconnecting';
  });
  app.room = room;
  app.host = new HostEngine(room);
  app.fx = {};
  room.onChange(() => {
    if (room.kicked) { kickedOut(); return; }
    effects();
    render();
  });
  if (!room.meta?.offline && location.hash !== '#' + room.code) history.replaceState(null, '', '#' + room.code);
  sfx.join();
  render();
}
async function leaveRoom() {
  const r = app.room;
  if (!r) return;
  app.host?.destroy();
  app.host = null; app.room = null; app.chatOpen = false;
  await r.leave();
  history.replaceState(null, '', location.pathname + location.search);
  render();
}
async function kickedOut() {
  const r = app.room;
  if (!r) return;
  app.host?.destroy(); app.host = null; app.room = null;
  r.kicked = false;
  for (const u of r.unsubs) u();
  clearInterval(r.tick);
  try { r.s.close(); } catch { /* noop */ }
  safeLS('hw.session', null);
  history.replaceState(null, '', location.pathname + location.search);
  modal('<h3>방에서 내보내졌어요</h3><p class="muted">방장이 당신을 강퇴했어요.</p><button class="btn block" data-close>확인</button>');
  render();
}

// ───────── 이벤트 ─────────
const actions = {
  async create() { await enterRoom((room) => room.create(app.profile)); },
  async solo() { await enterRoom((room) => room.create(app.profile, { offline: true })); },
  async join() {
    const code = ($('#joincode')?.value || '').toUpperCase().trim();
    if (!validCode(code)) { toast('방 코드 6자리를 정확히 입력해 주세요.', 'err'); return; }
    await enterRoom((room) => room.join(code, app.profile));
  },
  av(el) { app.profile.av = el.dataset.v; saveProfile(); },
  draw() {
    openDrawPad(app.profile.draw, (d) => {
      if (d) { app.profile.draw = d; app.profile.av = 'draw'; toast('프로필 그림을 저장했어요'); }
      else if (app.profile.av === 'draw') app.profile.av = AVATARS[0];
      saveProfile();
    });
  },
  col(el) { app.profile.col = el.dataset.v; saveProfile(); },
  tutorial() { openTutorial(); },
  history() {
    const hist = safeLS('hw.history') || [];
    const body = hist.length
      ? hist.map((h, i) => `<details ${i === 0 ? 'open' : ''} style="margin-bottom:10px"><summary style="cursor:pointer;padding:8px 0"><b>${new Date(h.t).toLocaleString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</b> · 우승 ${esc(h.rank?.[0]?.n || '-')} (${h.rank?.[0]?.s ?? 0}점)</summary>
          <div class="rank-list" style="margin:6px 0 10px">${(h.rank || []).map((x) => `<div class="rank"><span class="no">${x.rank}</span><b class="grow">${esc(x.n)}</b><span class="sc gold-text">${x.s}</span></div>`).join('')}</div>${V.recordHtml(h)}</details>`).join('')
      : '<div class="muted center">아직 완료한 게임이 없어요.</div>';
    modal(`<h3 class="sec-title">지난 게임 기록</h3>${body}<button class="btn block ghost" data-close style="margin-top:10px">닫기</button>`);
  },
  records() {
    const rec = V.buildRecord(app.room);
    modal(`<h3 class="sec-title">이번 게임 기록</h3>${V.recordHtml(rec)}<button class="btn block ghost" data-close style="margin-top:10px">닫기</button>`);
  },
  'retry-dict'() { app.dictErr = false; loadDict(); render(); },
  'copy-link'() { copy(V.inviteLink(app.room.code), '초대 링크를 복사했어요'); },
  'copy-code'() { copy(app.room.code, '방 코드를 복사했어요'); },
  async share() {
    try { await navigator.share({ title: '히든 워드', text: `히든 워드 방 코드: ${app.room.code}`, url: V.inviteLink(app.room.code) }); } catch { /* 취소 */ }
  },
  async leave() {
    const g = app.room?.game;
    if (g && g.phase !== 'final' && !(await confirmBox('게임 중에 나가면 감점을 받을 수 있어요. 나갈까요?', '나가기'))) return;
    await leaveRoom();
  },
  async kick(el) {
    const u = el.dataset.u;
    if (app.room.players[u]?.bot) { await app.room.kick(u); return; }
    if (await confirmBox(`${app.room.name(u)}님을 강퇴할까요?`, '강퇴')) await app.room.kick(u);
  },
  async 'be-player'() { if (app.room.playerList().length < MAX_PLAYERS) await app.room.setRole(app.room.uid, 'player'); },
  async 'be-spec'() { await app.room.setRole(app.room.uid, 'spec'); },
  async 'add-bot'(el) {
    if (app.room.playerList().length >= MAX_PLAYERS) { toast('자리가 모두 찼어요.', 'err'); return; }
    await addBot(app.room, el.dataset.l);
    sfx.join();
  },
  async set(el) { await app.room.setSettings({ [el.dataset.k]: el.dataset.v }); },
  async step(el) {
    const k = el.dataset.k, d = +el.dataset.d;
    const st = app.room.settings;
    const stepBy = { pieces: 1, hintMax: 1, hintSec: st.hintSec >= 120 ? 60 : 15, ansSec: 15 }[k];
    const [lo, hi] = LIMITS[k];
    let v = st[k] + d * stepBy;
    if (k === 'hintSec' && d < 0 && st.hintSec > 120) v = st.hintSec - 60;
    await app.room.setSettings({ [k]: Math.max(lo, Math.min(hi, v)) });
  },
  async start() {
    try { await app.host.start(); } catch (e) { toast(e.message, 'err'); }
  },
  async again() { await app.host.toLobby(); },
  async pick(el) {
    sfx.paper();
    const ok = await app.room.pickEnvelope(+el.dataset.i);
    if (!ok) toast('이미 다른 사람이 고른 봉투예요.', 'err');
  },
  async choose(el) { sfx.click(); await app.room.chooseHidden(el.dataset.w); },
  async hint() {
    const inp = $('#hintin');
    if (!inp) return;
    const v = inp.value;
    const err = $('[data-region="herr"]');
    const res = await app.room.submitHint(v);
    if (res.err) { if (err) err.textContent = res.err; sfx.error(); inp.select(); return; }
    if (err) err.textContent = '';
    inp.value = '';
    patch($('[data-region="hsug"]'), '');
    inp.focus();
  },
  piece(el) {
    const pieces = app.room.game?.pieces?.[app.room.uid] || 0;
    if (!pieces) return;
    app.usePiece = !app.usePiece;
    el.classList.toggle('on', app.usePiece);
    const ex = $('#ans2');
    if (app.usePiece && !ex) {
      el.insertAdjacentHTML('afterend', '<input class="field" id="ans2" maxlength="12" placeholder="두 번째 답안" autocomplete="off">');
      $('#ans2').focus();
    } else if (!app.usePiece && ex) ex.remove();
    sfx.click();
  },
  async answer() {
    const a1 = $('#ans1')?.value || '', a2 = $('#ans2')?.value || '';
    const list = [a1, app.usePiece ? a2 : ''].filter((x) => x.trim());
    if (!list.length) { toast('답안을 입력해 주세요.', 'err'); return; }
    const ok = await app.room.submitAnswer(list, app.usePiece && !!a2.trim());
    if (ok) { sfx.submit(); toast('답안을 제출했어요'); } else toast('지금은 제출할 수 없어요.', 'err');
  },
  chat() {
    app.chatOpen = !app.chatOpen;
    forget($('#chat'));
    render();
    if (app.chatOpen) setTimeout(() => $('#chatin')?.focus(), 50);
  },
  async send() {
    const inp = $('#chatin');
    if (!inp || !inp.value.trim()) return;
    const v = inp.value; inp.value = '';
    await app.room.sendChat(v);
  },
  settings() {
    const cur = document.documentElement.dataset.theme;
    const ap = audioPref();
    const voice = safeLS('hw.voice') !== false;
    const m = modal(`<h3 class="sec-title">설정</h3>
      <div class="label" style="margin-bottom:8px">디자인</div>
      <div class="theme-pick">
        <button data-theme-pick="pixel" class="${cur === 'pixel' ? 'on' : ''}"><div class="pv px">히든 워드</div><div class="nm">픽셀<small>고해상도 도트 레트로</small></div></button>
        <button data-theme-pick="pastel" class="${cur === 'pastel' ? 'on' : ''}"><div class="pv ps">히든 워드</div><div class="nm">파스텔<small>밝고 둥근 캐주얼</small></div></button>
      </div>
      <div class="label" style="margin:18px 0 4px">소리</div>
      <label class="set-toggle ${ap.bgm ? 'on' : ''}" data-tog="bgm">배경음악<span class="switch ${ap.bgm ? 'on' : ''}"></span></label>
      <label class="set-toggle ${ap.sfx ? 'on' : ''}" data-tog="sfx">효과음<span class="switch ${ap.sfx ? 'on' : ''}"></span></label>
      <label class="set-toggle ${voice ? 'on' : ''}" data-tog="voice">게임 설명 음성<span class="switch ${voice ? 'on' : ''}"></span></label>
      <button class="btn block" data-close style="margin-top:16px">닫기</button>`);
    m.el.addEventListener('click', (e) => {
      const tp = e.target.closest('[data-theme-pick]');
      if (tp) {
        const t = tp.dataset.themePick;
        safeLS('hw.theme', t); applyTheme(t);
        m.el.querySelectorAll('[data-theme-pick]').forEach((b) => b.classList.toggle('on', b === tp));
        // 로고 등 테마별 그림 다시 그리기
        document.querySelector('.brand').innerHTML = `${emblem('')}<span>히든 워드</span>`;
        forget(main); curKey = ''; render();
        sfx.click();
      }
      const tg = e.target.closest('[data-tog]');
      if (tg) {
        e.preventDefault();
        const k = tg.dataset.tog;
        let on;
        if (k === 'voice') { on = safeLS('hw.voice') === false; safeLS('hw.voice', on); }
        else { on = !audioPref()[k]; setAudio(k, on); }
        tg.classList.toggle('on', on); tg.querySelector('.switch').classList.toggle('on', on);
        sfx.click();
      }
    });
  },
  sound() {
    // 음악+효과음 → 효과음만 → 끄기 순서로 전환
    const ap = audioPref();
    if (ap.bgm) setAudio('bgm', false);
    else if (ap.sfx) setAudio('sfx', false);
    else { setAudio('sfx', true); setAudio('bgm', true); }
    const n = audioPref();
    toast(n.bgm ? '음악과 효과음을 켰어요' : n.sfx ? '효과음만 켰어요' : '소리를 껐어요');
    drawTop();
  },
  full() { toggleFullscreen(); setTimeout(drawTop, 300); },
};
function saveProfile() {
  safeLS('hw.profile', app.profile);
  patch($('[data-region="pf-av"]'), V.avatarPick ? `${avatarOf(app.profile)}` : '');
  patch($('[data-region="av-pick"]'), V.avatarPick(app.profile));
  patch($('[data-region="col-pick"]'), V.colorPick(app.profile));
  sfx.click();
}
const avatarOf = (p) => avatar(p, 'lg');
async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg); } catch { toast(text); }
}

document.addEventListener('click', async (e) => {
  unlockAudio();
  const el = e.target.closest('[data-act]');
  if (!el || !el.dataset.act) return;
  const fn = actions[el.dataset.act];
  if (!fn) return;
  if (el.tagName === 'LABEL') e.preventDefault();
  if (el.dataset.busy) return;
  el.dataset.busy = '1';
  try { await fn(el); } catch (err) { console.error(err); toast('오류가 발생했어요: ' + (err.message || err), 'err'); } finally { delete el.dataset.busy; }
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  const id = e.target.id;
  if (id === 'hintin') { e.preventDefault(); actions.hint(); }
  else if (id === 'ans1' || id === 'ans2') { e.preventDefault(); actions.answer(); }
  else if (id === 'chatin') { e.preventDefault(); actions.send(); }
  else if (id === 'joincode') { e.preventDefault(); actions.join(); }
  else if (id === 'nick') { e.preventDefault(); e.target.blur(); }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'nick') { app.profile.name = t.value.slice(0, 10); safeLS('hw.profile', app.profile); }
  if (t.id === 'joincode') { const p = t.selectionStart; t.value = t.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); try { t.setSelectionRange(p, p); } catch { /* noop */ } }
  if (t.id === 'hintin' && app.dictReady) {
    const sug = D.suggest(t.value, 6);
    patch($('[data-region="hsug"]'), t.value.trim() && !(sug.length === 1 && sug[0] === t.value.trim()) ? sug.map((w) => `<button data-act="sugpick" data-w="${esc(w)}">${esc(w)}</button>`).join('') : '');
    const err = $('[data-region="herr"]'); if (err) err.textContent = '';
  }
});
actions.sugpick = (el) => { const i = $('#hintin'); if (i) { i.value = el.dataset.w; i.focus(); patch($('[data-region="hsug"]'), ''); } };
addEventListener('hashchange', () => {
  const c = location.hash.slice(1).toUpperCase();
  if (!app.room && validCode(c)) { app.pendingCode = c; forget(main); curKey = ''; render(); }
});
document.addEventListener('fullscreenchange', drawTop);

// ───────── 사전 로딩 ─────────
let lastProgDraw = 0;
function loadDict() {
  D.loadDict((p) => {
    app.dictProg = p;
    const t = performance.now();
    if (t - lastProgDraw > 120 || p >= 1) {
      lastProgDraw = t;
      for (const el of document.querySelectorAll('[data-region="dict"]')) { el.innerHTML = V.dictStatus(app); }
    }
  }).then(() => {
    app.dictReady = true;
    for (const el of document.querySelectorAll('[data-region="dict"]')) el.innerHTML = '';
    // 이미 히든 워드가 있다면 미리 계산
    const h = app.room?.myHidden?.();
    if (h) D.prepare(h);
    app.room?._agent?.();
    render();
  }).catch((e) => {
    console.error(e);
    app.dictErr = true;
    render();
  });
}

// ───────── 시작 ─────────
(async function boot() {
  main.innerHTML = '<div style="padding:80px 0" class="center"><div class="spinner"></div><p class="muted">불러오는 중…</p></div>';
  initTimers(() => (app.room ? app.room.s.now() : Date.now()), (sec) => {
    const g = app.room?.game;
    if (!g || !['hint', 'answer'].includes(g.phase)) return;
    const mine = (g.phase === 'hint' && g.hinter === app.room.uid) || (g.phase === 'answer' && g.hinter !== app.room.uid);
    if (sec <= 10 && sec > 0 && mine) sfx.tickUrgent();
  });
  loadDict();
  const hashCode = location.hash.slice(1).toUpperCase();
  const sess = lastSession();
  if (validCode(hashCode)) app.pendingCode = hashCode;
  const code = validCode(hashCode) ? hashCode : sess?.code;
  if (code && app.profile.name && sess && sess.code === code) {
    // 새로고침/재접속 복구
    await enterRoom((room) => room.join(code, app.profile));
    if (app.room) toast('게임에 다시 연결했어요');
  }
  render();
  setInterval(() => { if (app.room) render(); }, 1000);
})();
