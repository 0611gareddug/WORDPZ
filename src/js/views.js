// 화면 HTML 생성
import { esc, fmtScore, vals } from './util.js';
import { avatar, emblem, timerHtml, ICON } from './ui.js';
import { AVATARS, COLORS, DIFF_LABEL, MIN_PLAYERS, MAX_PLAYERS, STOP_SCORE, LIMITS, mult, T } from './rules.js';
import { wordMap } from './wordmap.js';
import qrcode from 'qrcode-generator';
import { BOT_LEVEL } from './bots.js';

// ───────────────────────── 홈 ─────────────────────────
export function homeView(app) {
  const pf = app.profile;
  return `
  <section class="hero">
    ${emblem()}
    <h1 class="title"><span class="t1">히든</span> <span class="t2">워드</span></h1>
    <p class="subtitle">HIDDEN WORD</p>
    <p class="tagline">AI가 매긴 유사도 점수만으로 상대의 비밀 단어를 추리하고,<br>내 단어는 끝까지 숨겨라.</p>
  </section>
  <div class="home-grid">
    <div class="card deco col">
      <div class="label">플레이어 프로필</div>
      <div class="row">
        <div data-region="pf-av">${avatar(pf, 'lg')}</div>
        <input class="field grow" id="nick" maxlength="10" placeholder="닉네임 (최대 10자)" value="${esc(pf.name)}" autocomplete="off">
      </div>
      <div class="av-pick" data-region="av-pick">${avatarPick(pf)}</div>
      <div class="col-pick" data-region="col-pick">${colorPick(pf)}</div>
    </div>
    <div class="row">
      <button class="btn lg grow" data-act="create">방 만들기</button>
      <button class="btn lg ghost grow" data-act="solo">혼자 하기 · AI 대전</button>
    </div>
    <div class="card col">
      <div class="label">방 코드로 입장</div>
      <div class="row">
        <input class="field code grow" id="joincode" maxlength="6" placeholder="ABC123" value="${esc(app.pendingCode || '')}" autocomplete="off" autocapitalize="characters" spellcheck="false">
        <button class="btn" data-act="join" style="--h:50px">입장</button>
      </div>
    </div>
    <div class="row">
      <button class="btn ghost grow" data-act="tutorial">${ICON.play} 게임 설명</button>
      <button class="btn ghost grow" data-act="history">${ICON.list} 지난 게임 기록</button>
    </div>
    <div data-region="dict">${dictStatus(app)}</div>
    <p class="foot">© 히든 워드 · 유사도는 한국어 의미 모델과 관계 사전을 바탕으로 계산돼요</p>
  </div>`;
}
export const avatarPick = (pf) => `<button data-act="draw" class="dp-open ${pf.av === 'draw' ? 'on' : ''}" title="직접 그리기">${pf.draw ? avatar({ av: 'draw', draw: pf.draw, col: pf.col }, 'sm') : '<span class="dp-plus">🎨</span>'}</button>`
  + AVATARS.map((a) => `<button data-act="av" data-v="${a}" class="${pf.av === a ? 'on' : ''}">${avatar({ av: a, col: pf.col }, 'sm')}</button>`).join('');
export const colorPick = (pf) => COLORS.map((c) => `<button data-act="col" data-v="${c}" class="${pf.col === c ? 'on' : ''}" style="background:${c}" aria-label="색상"></button>`).join('');
export function dictStatus(app) {
  if (app.dictErr) return `<div class="notice">사전을 불러오지 못했어요. <button class="btn sm ghost" data-act="retry-dict">다시 시도</button></div>`;
  if (app.dictReady) return '';
  const p = Math.round(app.dictProg * 100);
  return `<div class="col" style="gap:6px"><div class="row muted" style="font-size:12px"><span>AI 단어 사전 준비 중</span><span class="sp"></span><span class="disp">${p}%</span></div><div class="load-bar"><i style="width:${p}%"></i></div></div>`;
}

// ───────────────────────── 로비 ─────────────────────────
export function lobbyView(app) {
  const r = app.room;
  const st = r.settings;
  const players = r.playerList();
  const specs = r.specList();
  const host = r.isHost;
  const link = inviteLink(r.code);
  const slots = Math.max(0, MAX_PLAYERS - players.length);
  return `<div data-region="lobby">
  <div class="lobby">
    <div class="col" style="gap:14px">
      ${r.meta.offline ? `<div class="card deco code-box"><div class="label">SOLO MODE</div><div class="code-big gold-text" style="font-size:clamp(28px,8vw,40px);letter-spacing:.05em;padding:0">AI 대전</div><p class="muted" style="margin:0">AI 플레이어를 추가해 혼자 플레이해요.<br>최소 AI 2명이 필요해요.</p></div>` : `<div class="card deco code-box">
        <div class="label">방 코드</div>
        <div class="code-big gold-text">${esc(r.code)}</div>
        <div class="qr">${qrSvg(link)}</div>
        <div class="row" style="justify-content:center">
          <button class="btn sm ghost" data-act="copy-link">${ICON.copy} 초대 링크 복사</button>
          ${navigator.share ? '<button class="btn sm ghost" data-act="share">공유하기</button>' : ''}
        </div>
        <p class="muted" style="font-size:12px;margin:10px 0 0">방장 기기가 서버 역할을 해요. 방장이 나가도 다음 사람이 이어받아요.</p>
      </div>`}
      <div class="card">
        <h3 class="sec-title">참가자 ${players.length}/${MAX_PLAYERS}</h3>
        <div class="plist">
          ${players.map((p) => playerRow(app, p)).join('')}
          ${Array.from({ length: slots }, () => '<div class="pslot">빈 자리</div>').join('')}
        </div>
        ${host && slots > 0 ? `<div class="bot-add"><div class="label" style="margin:14px 0 8px">AI 플레이어 추가</div><div class="row">${['easy', 'normal', 'hard'].map((l) => `<button class="btn sm ghost grow" data-act="add-bot" data-l="${l}">+ ${BOT_LEVEL[l]}</button>`).join('')}</div></div>` : ''}
        ${specs.length ? `<div class="label" style="margin:14px 0 8px">관전자 ${specs.length}</div><div class="plist">${specs.map((p) => playerRow(app, p)).join('')}</div>` : ''}
      </div>
    </div>
    <div class="col" style="gap:14px">
      <div class="card">
        <h3 class="sec-title">게임 설정 ${host ? '' : '<span class="chip">방장만 변경</span>'}</h3>
        ${setRow('봉투 단어 난이도', '봉투에 들어갈 명사의 난이도', host
    ? `<div class="seg" style="width:210px">${['easy', 'normal', 'hard'].map((d) => `<button data-act="set" data-k="diff" data-v="${d}" class="${st.diff === d ? 'on' : ''}">${DIFF_LABEL[d]}</button>`).join('')}</div>`
    : `<b class="gold">${DIFF_LABEL[st.diff]}</b>`)}
        ${setRow('시작 피스', '피스 1개로 답안 1개 추가', stepper(host, 'pieces', st.pieces, `${st.pieces}개`))}
        ${setRow('힌트 개수', '차수당 최대 힌트 수', stepper(host, 'hintMax', st.hintMax, `${st.hintMax}개`))}
        ${setRow('힌트 시간', '출제자 입력 제한 시간', stepper(host, 'hintSec', st.hintSec, fmtSec(st.hintSec)))}
        ${setRow('답안 시간', '추리자 제출 제한 시간', stepper(host, 'ansSec', st.ansSec, fmtSec(st.ansSec)))}
      </div>
      <div class="card col">
        ${host
    ? `<button class="btn lg block" data-act="start" ${players.length < MIN_PLAYERS || !app.dictReady ? 'disabled' : ''}>게임 시작</button>
           <div class="muted center" style="font-size:13px">${players.length < MIN_PLAYERS ? `최소 ${MIN_PLAYERS}명이 필요해요 · AI를 추가해 인원을 채울 수 있어요` : app.dictReady ? '모두 모이면 시작해 주세요' : '사전을 불러오는 중이에요'}</div>`
    : `<div class="waiting">방장이 게임을 시작하기를 기다리는 중 <span class="dots"><i></i><i></i><i></i></span></div>`}
        <div class="row">
          <button class="btn ghost grow" data-act="tutorial">${ICON.play} 게임 설명</button>
          <button class="btn dark grow" data-act="leave">${ICON.out} 나가기</button>
        </div>
      </div>
      <div data-region="dict">${dictStatus(app)}</div>
    </div>
  </div></div>`;
}
const fmtSec = (s) => (s >= 60 ? `${Math.floor(s / 60)}분${s % 60 ? ` ${s % 60}초` : ''}` : `${s}초`);
const setRow = (k, sub, v) => `<div class="set-row"><div class="k">${k}<small>${sub}</small></div><div>${v}</div></div>`;
function stepper(host, k, v, label) {
  if (!host) return `<b class="gold disp">${label}</b>`;
  const [lo, hi] = LIMITS[k];
  return `<div class="stepper"><button data-act="step" data-k="${k}" data-d="-1" ${v <= lo ? 'disabled' : ''}>−</button><b>${label}</b><button data-act="step" data-k="${k}" data-d="1" ${v >= hi ? 'disabled' : ''}>+</button></div>`;
}
function playerRow(app, p) {
  const r = app.room;
  const me = p.uid === r.uid;
  const isHost = r.meta.host === p.uid;
  const on = r.online(p.uid);
  return `<div class="pitem">
    ${avatar(p, on ? '' : 'off')}
    <div class="grow"><div class="nm">${esc(p.name)} ${me ? '<span class="chip">나</span>' : ''}${p.bot ? `<span class="chip ai">AI · ${BOT_LEVEL[p.bot.lvl] || '보통'}</span>` : ''}</div>
      <div class="tag muted">${isHost ? '👑 방장' : p.bot ? '생각하는 AI 플레이어' : p.role === 'spec' ? '관전자' : '플레이어'}${on ? '' : ' · 연결 끊김'}</div></div>
    ${r.isHost && !me ? `<button class="btn sm dark" data-act="kick" data-u="${p.uid}">${p.bot ? '빼기' : '강퇴'}</button>` : ''}
    ${me && r.meta.status === 'lobby' && p.role === 'spec' && r.playerList().length < MAX_PLAYERS ? '<button class="btn sm ghost" data-act="be-player">참가하기</button>' : ''}
    ${me && r.meta.status === 'lobby' && p.role === 'player' && !r.meta.offline ? '<button class="btn sm dark" data-act="be-spec">관전</button>' : ''}
  </div>`;
}
export function inviteLink(code) {
  return `${location.origin}${location.pathname}#${code}`;
}
function qrSvg(text) {
  try {
    const q = qrcode(0, 'M');
    q.addData(text); q.make();
    return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  } catch { return ''; }
}

// ───────────────────────── 게임 공통 ─────────────────────────
export function strip(app) {
  const r = app.room, g = r.game;
  const roster = vals(g.roster);
  const ans = g.tk ? r.d.ans?.[g.tk]?.['s' + g.stage] || {} : {};
  const hash = r.d.hash || {};
  const deltas = g.phase === 'answerReveal' && g.last ? g.last.delta || {} : {};
  return `<div data-region="strip"><div class="strip">${roster.map((u) => {
    const p = r.players[u] || { name: g.names?.[u] || '?', av: '?', col: '#555' };
    let stat = '', done = false;
    if (g.phase === 'answer' && u !== g.hinter) { done = !!ans[u]; stat = done ? '제출 완료' : '작성 중'; }
    if (g.phase === 'choose') { done = !!hash[u]?.[g.round]; stat = done ? '지정 완료' : '고르는 중'; }
    if (g.phase === 'envelope') { done = Object.values(r.d.picks || {}).includes(u); stat = done ? '선택 완료' : ''; }
    if (!r.online(u)) stat = '연결 끊김';
    const d = deltas[u];
    return `<div class="pcard ${u === g.hinter && g.tk ? 'hinter' : ''} ${done ? 'done' : ''}">
      ${avatar(p, (r.online(u) ? '' : 'off') + ' sm')}
      <div class="nm">${esc(p.name)}${u === r.uid ? ' (나)' : ''}</div>
      <div class="sc gold-text">${g.scores?.[u] ?? 0}</div>
      <div class="pc"><i class="piece-ico sm"></i>${g.pieces?.[u] ?? 0}</div>
      <div class="stat">${stat}</div>
      ${d ? `<div class="delta ${d > 0 ? 'plus' : 'minus'}">${d > 0 ? '+' : ''}${d}</div>` : ''}
    </div>`;
  }).join('')}</div></div>`;
}

export function hud(app, title, timer = '') {
  const g = app.room.game;
  return `<div data-region="hud"><div class="hud">
    <span class="round-tag">ROUND ${g.round}${g.round === 2 ? ' · ×2' : ''}</span>
    <div class="grow"><div class="phase">${title}</div></div>
    ${timer}
  </div></div>`;
}

// ───────────────────────── 봉투 ─────────────────────────
export function envelopeView(app) {
  const r = app.room, g = r.game;
  const picks = r.d.picks || {};
  const mine = r.myPick();
  const isPlayer = r.me?.role === 'player' && vals(g.roster).includes(r.uid);
  return `${hud(app, '봉투 선택', timerHtml(g.deadline, T.envelope))}${strip(app)}
  <div data-region="env"><div class="card deco">
    <h3 class="sec-title">딜러룸</h3>
    <p class="muted center" style="margin:0 0 16px">봉투마다 고유명사가 아닌 명사 5개가 들어 있어요.<br>${isPlayer ? (mine === null ? '<b class="gold">마음에 드는 봉투 하나를 고르세요.</b>' : '선택 완료! 다른 플레이어를 기다리는 중이에요.') : '플레이어들이 봉투를 고르고 있어요.'}</p>
    <div class="env-grid" style="padding-bottom:26px">
      ${Array.from({ length: g.envN }, (_, i) => {
    const u = picks[i];
    const cls = u ? (u === r.uid ? 'mine' : 'taken') : '';
    return `<button class="env ${cls}" data-act="${!u && mine === null && isPlayer ? 'pick' : ''}" data-i="${i}" style="animation-delay:${i * 0.08}s">
          <div class="body"><div class="seal">${'ⅠⅡⅢⅣⅤⅥⅦⅧ'[i]}</div><div class="no">No.${String(i + 1).padStart(2, '0')}</div></div>
          ${u ? `<div class="owner">${esc(r.name(u))}</div>` : ''}
        </button>`;
  }).join('')}
    </div>
  </div></div>`;
}

// ───────────────────────── 히든 워드 지정 ─────────────────────────
export function chooseView(app) {
  const r = app.room, g = r.game;
  const env = r.myEnvelope();
  const hid = r.myHidden();
  const used1 = g.round === 2 ? r.myHidden(1) : null;
  const isPlayer = vals(g.roster).includes(r.uid);
  let body;
  if (!isPlayer) body = '<div class="waiting">플레이어들이 히든 워드를 정하고 있어요 <span class="dots"><i></i><i></i><i></i></span></div>';
  else if (!env) body = '<div class="waiting">봉투를 여는 중 <span class="dots"><i></i><i></i><i></i></span></div>';
  else {
    body = `<p class="muted center" style="margin:0 0 14px">${g.round === 1 ? '이번 라운드에 사용할 <b class="gold">히든 워드 1개</b>를 고르세요.' : '2라운드 히든 워드를 고르세요. <b class="gold">1라운드에 쓴 단어는 쓸 수 없어요.</b>'}<br>시간 안에 고르지 않으면 무작위로 정해져요.</p>
    <div class="wcards">${env.map((w, i) => `<button class="wcard ${hid === w ? 'on' : ''} ${used1 === w ? 'used' : ''}" data-act="choose" data-w="${esc(w)}" style="animation-delay:${i * 0.1}s"><small>0${i + 1}</small>${esc(w)}</button>`).join('')}</div>
    ${hid ? `<p class="center" style="margin:16px 0 0;font-weight:700">히든 워드 <span class="chip" style="font-size:16px">${esc(hid)}</span> · 마감 전까지 바꿀 수 있어요</p>` : ''}`;
  }
  return `${hud(app, '히든 워드 지정', timerHtml(g.deadline, T.choose))}${strip(app)}
  <div data-region="choose"><div class="card deco"><h3 class="sec-title">내 봉투</h3>${body}</div></div>
  ${g.round === 2 ? '<div class="notice center" style="margin-top:12px"><b>2라운드</b>에서는 모든 승점이 <b>2배</b>로 적용돼요. 출제는 점수가 낮은 사람부터 시작해요.</div>' : ''}`;
}

// ───────────────────────── 출제 순서 ─────────────────────────
export function lotteryView(app) {
  const r = app.room, g = r.game;
  const order = vals(g.order);
  return `${hud(app, g.round === 1 ? '출제 순서 추첨' : '2라운드 출제 순서')}${strip(app)}
  <div class="card deco">
    <h3 class="sec-title">${g.round === 1 ? '추첨 결과' : '점수가 낮은 순서'}</h3>
    <div class="lottery">${order.map((u, i) => `<div class="lot-item" style="animation-delay:${0.3 + i * 0.45}s"><span class="n gold-text">${i + 1}</span>${avatar(r.players[u] || {}, 'sm')}<b class="grow">${esc(r.name(u))}</b>${g.round === 2 ? `<span class="disp gold">${g.scores[u]}점</span>` : ''}</div>`).join('')}</div>
  </div>`;
}

// ───────────────────────── 턴 인트로 ─────────────────────────
export function turnIntroView(app) {
  const r = app.room, g = r.game;
  const me = g.hinter === r.uid;
  const order = vals(g.order);
  return `${hud(app, `${g.ti + 1}번째 출제`)}${strip(app)}
  <div class="card deco banner">
    <div class="label">${g.stage === 1 ? `${g.ti + 1} / ${order.length} 출제자` : '아무도 맞히지 못했어요'}</div>
    <div style="display:grid;place-items:center;margin-top:14px">${avatar(r.players[g.hinter] || {}, 'xl')}</div>
    <div class="big gold-text">${g.stage === 1 ? esc(r.name(g.hinter)) : `${g.stage}차 힌트`}</div>
    <div class="line"></div>
    <div class="muted">${me ? `당신의 차례예요. 히든 워드는 <b class="gold">${esc(r.myHidden() || '')}</b>` : g.stage === 1 ? `${esc(r.name(g.hinter))}님의 히든 워드를 추리하세요` : `${esc(r.name(g.hinter))}님이 추가 힌트를 제시해요`}</div>
    <div class="stage-dots" style="justify-content:center;margin-top:14px">${[1, 2, 3].map((s) => `<i class="${s === g.stage ? 'on' : s < g.stage ? 'past' : ''}"></i>`).join('')}</div>
  </div>`;
}

// ───────────────────────── 힌트 보드 ─────────────────────────
/** 현재 턴의 모든 힌트 항목 수집 */
export function collectHints(app, upto) {
  const r = app.room, g = r.game;
  const items = [];
  for (let s = 1; s <= upto; s++) {
    const rv = r.d.reveal?.[g.tk]?.['s' + s];
    const current = s === g.stage && (g.phase === 'hint' || (g.phase === 'hintReveal' && !rv));
    if (current) {
      if (g.hinter === r.uid) {
        r.myHints(g.tk, s).forEach((x, i) => items.push({ w: x.w, s: x.s, st: s, i }));
      } else {
        const lv = r.liveStage(g.tk, s);
        vals(lv?.l).forEach((sc, i) => items.push({ w: lv?.w?.[i] || null, s: sc, st: s, i }));
      }
    } else if (rv) {
      vals(rv.h).forEach((x, i) => items.push({ w: x.w, s: x.s, st: s, i }));
      if (rv.n) items.push({ w: rv.n.w, s: rv.n.s, st: s, near: true });
    }
  }
  return items;
}
/** 이미 화면에 나온 힌트 (새 힌트만 등장 연출) */
export const seenHints = new Set();
export const scoreTier = (s) => (s >= STOP_SCORE ? 'stop' : s >= 90 ? 'vhot' : s >= 70 ? 'hot' : s >= 40 ? 't-mid' : '');
function hintRow(x, key) {
  const k = key ? `${key}:${x.st}:${x.near ? 'n' : x.i}:${x.w || ''}` : '';
  const fresh = k && !seenHints.has(k);
  if (k) seenHints.add(k);
  return `<div class="hint ${scoreTier(x.s)} ${x.near ? 'near' : ''} ${fresh ? 'new' : ''}" style="--s:${x.s}">
    <i class="bar"></i><span class="i">${x.near ? 'AI' : x.i + 1}</span>
    ${x.w ? `<span class="w">${esc(x.w)}</span>` : '<span class="w secret">? ? ?</span>'}
    ${x.near ? '<span class="tagx">AI 근접 단어</span>' : ''}
    <span class="s" data-v="${x.s}">${fmtScore(x.s)}<small>%</small></span></div>`;
}
export function boardView(app) {
  const g = app.room.game;
  const items = collectHints(app, g.stage);
  const top = items.filter((x) => x.s >= STOP_SCORE);
  let low = '';
  for (let s = 1; s <= g.stage; s++) {
    const li = items.filter((x) => x.st === s && x.s < STOP_SCORE);
    if (g.stage > 1) low += `<div class="stage-sep">${s}차</div>`;
    low += li.length ? li.map((x) => hintRow(x, g.tk)).join('') : `<div class="empty-z">${s === g.stage && g.phase === 'hint' ? '힌트를 기다리는 중…' : '제시된 힌트 없음'}</div>`;
  }
  return `<div class="card board">
    <div class="zone top"><div class="zone-h"><span class="zone-range">95% 이상</span><span class="zone-note">이 구역에 들어오면 즉시 STOP</span></div>
      <div class="hints">${top.length ? top.map((x) => hintRow(x, g.tk)).join('') : '<div class="empty-z">—</div>'}</div></div>
    <div class="zone low"><div class="zone-h"><span class="zone-range">95% 미만</span></div><div class="hints">${low}</div></div>
  </div>`;
}

// ───────────────────────── 힌트 단계 ─────────────────────────
export function hintView(app) {
  const r = app.room, g = r.game;
  const me = g.hinter === r.uid;
  const title = g.phase === 'hint' ? `${g.stage}차 힌트 제시` : `${g.stage}차 힌트 공개`;
  const timer = g.phase === 'hint' ? timerHtml(g.deadline, r.settings.hintSec * 1000) : '';
  return `${hud(app, title, timer)}${strip(app)}
  <div class="game-grid">
    <div>
      <div class="row" style="margin-bottom:10px"><span class="muted" style="font-size:13px">출제자</span>${avatar(r.players[g.hinter] || {}, 'sm')}<b>${esc(r.name(g.hinter))}</b><span class="sp"></span><div class="stage-dots">${[1, 2, 3].map((s) => `<i class="${s === g.stage ? 'on' : s < g.stage ? 'past' : ''}"></i>`).join('')}</div></div>
      <div data-region="board">${boardView(app)}</div>
    </div>
    <div data-region="side">${hintSide(app, me)}</div>
  </div>`;
}
export function hintSide(app, me) {
  const r = app.room, g = r.game;
  if (g.phase === 'hintReveal') {
    const rv = r.d.reveal?.[g.tk]?.['s' + g.stage];
    if (!rv) return '<div class="card"><div class="waiting">힌트를 공개하는 중 <span class="dots"><i></i><i></i><i></i></span></div></div>';
    return `<div class="card col">
      <h3 class="sec-title">힌트 공개</h3>
      ${rv.stop ? '<div class="notice"><b>95% 이상</b> 힌트가 나와 힌트 제시가 즉시 종료됐어요.</div>' : ''}
      ${rv.n ? `<div class="notice">95%를 넘는 힌트가 없어 AI가 <b>90% 이상인 비슷한 단어</b>를 강제로 공개했어요: <b>${esc(rv.n.w)} ${fmtScore(rv.n.s)}%</b></div>` : ''}
      ${rv.miss ? '<div class="notice">출제자의 연결이 끊겨 AI 근접 단어는 공개되지 않았어요.</div>' : ''}
      ${!rv.cnt ? '<div class="notice">출제자가 힌트를 하나도 내지 않아 <b>1점 감점</b>돼요.</div>' : ''}
      <div class="muted center" style="font-size:13px">잠시 후 정답 제출이 시작돼요</div>
    </div>`;
  }
  if (me) {
    return `<div class="card deco col dock" data-region="dock-hint">${hintDock(app)}</div>`;
  }
  return `<div class="card col">
    <h3 class="sec-title">추리 노트</h3>
    <div class="notice">출제자가 힌트를 낼 때마다 <b>단어와 점수가 바로 공개</b>돼요. 힌트를 보며 미리 추리해 두세요.</div>
    <div class="muted" style="font-size:13px">· 95% 이상 힌트가 나오면 즉시 종료<br>· 최대 ${r.settings.hintMax}개 / ${r.settings.hintSec}초<br>· 95%가 안 나오면 AI가 90% 이상 단어를 강제 공개</div>
  </div>`;
}
export function hintDock(app) {
  const r = app.room;
  const hid = r.myHidden();
  return `
    <div class="row"><span class="hidden-word-pill"><span class="label" style="letter-spacing:.1em">히든 워드</span><b>${esc(hid || '')}</b></span><span class="sp"></span><span class="count-pill" data-region="hcount"></span></div>
    <div class="inbox"><input class="field" id="hintin" maxlength="12" placeholder="연관된 한글 명사" autocomplete="off" enterkeyhint="send"><button class="btn" data-act="hint" style="--h:50px">제출</button></div>
    <div class="sug" data-region="hsug"></div>
    <div class="inerr" data-region="herr"></div>
    <div class="muted" style="font-size:12px">히든 워드 자체·히든 워드를 포함한 단어·이미 낸 힌트는 쓸 수 없어요. 95% 이상이 나오면 즉시 종료돼요.</div>`;
}

// ───────────────────────── 정답 제출 ─────────────────────────
export function answerView(app) {
  const r = app.room, g = r.game;
  const me = g.hinter === r.uid;
  const isGuesser = vals(g.roster).includes(r.uid) && !me;
  return `${hud(app, `${g.stage}차 정답 제출`, timerHtml(g.deadline, r.settings.ansSec * 1000))}${strip(app)}
  <div class="game-grid">
    <div><div data-region="board">${boardView(app)}</div></div>
    <div data-region="side">${isGuesser ? `<div class="card deco col dock" data-region="dock-ans">${answerDock(app)}</div>` : `<div class="card"><div class="waiting">${me ? '추리자들이 답안을 작성 중이에요' : '플레이어들이 답안을 작성 중이에요'} <span class="dots"><i></i><i></i><i></i></span></div><div class="muted center" style="font-size:12px">모든 답안은 마감 후 동시에 공개돼요</div></div>`}</div>
  </div>`;
}
export function answerDock(app) {
  const r = app.room, g = r.game;
  const pieces = g.pieces?.[r.uid] || 0;
  const mine = r.myAnswer();
  return `
    <h3 class="sec-title">히든 워드는?</h3>
    <input class="field" id="ans1" maxlength="12" placeholder="정답 단어" autocomplete="off" value="${esc(vals(mine?.a)[0] || '')}">
    <label class="piece-toggle ${app.usePiece ? 'on' : ''}" data-act="piece" ${pieces > 0 ? '' : 'style="opacity:.45;pointer-events:none"'}>
      <i class="piece-ico"></i><div class="grow"><b>피스 사용</b><div class="muted" style="font-size:12px">답안 1개 추가 · 보유 ${pieces}개${pieces ? '' : ' (없음)'}</div></div><span class="switch"></span>
    </label>
    ${app.usePiece && pieces > 0 ? `<input class="field" id="ans2" maxlength="12" placeholder="두 번째 답안" autocomplete="off" value="${esc(vals(mine?.a)[1] || '')}">` : ''}
    <button class="btn block" data-act="answer">${mine ? '답안 수정' : '답안 제출'}</button>
    <div class="muted center" style="font-size:12px" data-region="ans-state">${mine ? `제출됨: <b class="gold">${vals(mine.a).map(esc).join(', ')}</b> · 마감 전까지 수정 가능` : '띄어쓰기는 무시하고 판정해요. 미제출 시 1점 감점'}</div>`;
}

// ───────────────────────── 답안 공개 ─────────────────────────
export function answerRevealView(app) {
  const r = app.room, g = r.game;
  const last = g.last || {};
  const order = vals(last.order);
  const correct = vals(last.correct);
  const m = mult(g.round);
  const endDelay = 0.4 + order.length * 1.1;
  return `${hud(app, `${last.stage || g.stage}차 답안 공개`)}${strip(app)}
  <div class="card deco">
    <h3 class="sec-title">동시 공개</h3>
    <div class="ans-grid">${order.map((u, i) => {
    const o = last.out?.[u] || {};
    const ok = o.ok;
    return `<div class="acard ${ok ? 'ok' : 'no'}" style="animation-delay:${0.4 + i * 1.1}s"><div class="face">
        ${avatar(r.players[u] || {}, 'sm')}<div class="muted" style="font-size:12px">${esc(r.name(u))}</div>
        <div class="aw">${o.none ? '<span class="dim">미제출</span>' : vals(o.a).map(esc).join('<br>')}</div>
        <div class="res">${ok ? `정답 +${m}` : o.none ? '감점 -1' : '오답'}${o.p ? ' · 피스' : ''}</div></div></div>`;
  }).join('')}</div>
    <div class="center" style="margin-top:16px;animation:tIn .6s ${endDelay}s both">
      ${correct.length
    ? `<div class="round" style="font-size:30px;color:var(--mint-d)">정답자 ${correct.length}명! 🎉</div><div class="muted" style="font-weight:700">정답자 모두 +${m}점</div>`
    : `<div class="round" style="font-size:30px">아무도 못 맞혔어요</div><div class="muted" style="font-weight:700">출제자 ${esc(r.name(g.hinter))} +${last.stage * m}점${last.stage < 3 ? ` · ${last.stage + 1}차 힌트로 이어져요` : ''}</div>`}
      ${!last.hc ? '<div class="muted" style="font-size:12px">힌트 미제출로 출제자 -1점</div>' : ''}
    </div>
  </div>`;
}

// ───────────────────────── 히든 워드 공개 ─────────────────────────
export function turnEndView(app) {
  const r = app.room, g = r.game;
  const word = turnWord(r, g.tk);
  const items = collectHints(app, g.stage);
  const hk = g.hist?.[g.tk] || {};
  let hinterPts = 0;
  for (let s = 1; s <= 3; s++) hinterPts += hk['s' + s]?.delta?.[g.hinter] || 0;
  const solved = vals(g.last?.correct).length > 0;
  return `${hud(app, '히든 워드 공개')}${strip(app)}
  <div data-region="tend"><div class="card deco">
    <div class="reveal-word"><div class="label">${esc(r.name(g.hinter))}님의 히든 워드</div><div class="w gold-text">${esc(word || '? ? ?')}</div>
    <div class="muted">${solved ? `${g.stage}차에서 정답자가 나왔어요` : '3차까지 아무도 맞히지 못했어요'} · 출제자 이번 턴 ${hinterPts >= 0 ? '+' : ''}${hinterPts}점</div></div>
    ${word ? wordMap(word, items) : ''}
  </div></div>`;
}
export function turnWord(r, tk) {
  const rv = r.d.reveal?.[tk]?.word;
  if (rv) return rv;
  const hk = r.game?.hist?.[tk];
  if (hk) for (let s = 1; s <= 3; s++) {
    const st = hk['s' + s];
    if (!st) continue;
    for (const u of vals(st.correct)) {
      const a = vals(st.out?.[u]?.a);
      if (a.length === 1) return a[0];
    }
  }
  return null;
}

// ───────────────────────── 라운드 종료 & 최종 ─────────────────────────
export function ranking(g) {
  const list = vals(g.roster).map((u) => ({ u, s: g.scores?.[u] || 0, p: g.pieces?.[u] || 0 }));
  list.sort((a, b) => b.s - a.s || b.p - a.p);
  let rank = 0, prev = null;
  list.forEach((x, i) => { if (!prev || prev.s !== x.s || prev.p !== x.p) rank = i + 1; x.rank = rank; prev = x; });
  return list;
}
export function roundEndView(app) {
  const r = app.room, g = r.game;
  const rk = ranking(g);
  return `${hud(app, `${g.round}라운드 종료`)}
  <div class="card deco banner" style="padding:26px 14px">
    <div class="big gold-text">ROUND ${g.round} 종료</div><div class="line"></div>
    <div class="rank-list" style="max-width:480px;margin:0 auto;text-align:left">${rk.map((x, i) => `<div class="rank" style="animation:lotIn .5s ${0.2 + i * 0.15}s both"><span class="no">${x.rank}</span>${avatar(r.players[x.u] || {}, 'sm')}<b class="grow">${esc(r.name(x.u))}</b><span class="muted" style="font-size:12px"><i class="piece-ico sm"></i>${x.p}</span><span class="sc gold-text">${x.s}</span></div>`).join('')}</div>
    ${g.round === 1 ? '<div class="notice" style="margin-top:16px">곧 <b>2라운드</b>가 시작돼요. 모든 승점 <b>2배</b> · 점수가 낮은 사람부터 출제</div>' : ''}
  </div>`;
}
export function finalView(app) {
  const r = app.room, g = r.game;
  const rk = ranking(g);
  const n = rk.length;
  const top = rk.slice(0, 3);
  const podOrder = top.length === 3 ? [top[1], top[0], top[2]] : top;
  return `
  <div class="card deco banner" style="padding:26px 14px">
    <div class="label">FINAL RESULT</div>
    <div class="big">최종 결과</div><div class="line"></div>
    <div class="podium">${podOrder.map((x) => {
    const idx = rk.indexOf(x);
    return `<div class="pod ${x.rank === 1 ? 'first' : ''}" style="animation-delay:${0.6 + (n - idx) * 0.7}s">
        ${x.rank === 1 ? '<div class="crown">♛</div>' : ''}<div class="rk">${x.rank}위</div>
        <div style="display:grid;place-items:center">${avatar(r.players[x.u] || { name: g.names?.[x.u] }, x.rank === 1 ? 'xl' : 'lg')}</div>
        <div class="nm">${esc(r.name(x.u))}</div><div class="ps">${x.s}</div><div class="stand">${x.rank}</div></div>`;
  }).join('')}</div>
    ${rk.length > 3 ? `<div class="rank-list" style="max-width:480px;margin:10px auto 0;text-align:left">${rk.slice(3).map((x, i) => `<div class="rank" style="animation:lotIn .5s ${0.3 + i * 0.2}s both"><span class="no">${x.rank}</span>${avatar(r.players[x.u] || {}, 'sm')}<b class="grow">${esc(r.name(x.u))}</b><span class="sc gold-text">${x.s}</span></div>`).join('')}</div>` : ''}
    <div class="muted" style="font-size:12px;margin-top:14px">동점이면 남은 피스가 많은 사람이 앞서요</div>
  </div>
  <div class="row wrap" style="margin-top:14px">
    <button class="btn ghost grow" data-act="records">${ICON.list} 게임 기록 보기</button>
    ${r.isHost ? '<button class="btn grow" data-act="again">대기실로 돌아가기</button>' : ''}
    <button class="btn dark grow" data-act="leave">${ICON.out} 나가기</button>
  </div>`;
}

// ───────────────────────── 기록 ─────────────────────────
export function recordHtml(rec) {
  if (!rec || !rec.turns?.length) return '<div class="muted center">기록이 없어요.</div>';
  return rec.turns.map((t) => `<div class="rec-turn">
    <div class="row"><span class="round-tag">R${t.r}</span><b>${esc(t.hinter)}</b><span class="sp"></span><span class="hw">${esc(t.word || '???')}</span></div>
    ${t.stages.map((s) => `<div style="margin-top:8px"><div class="stage-sep">${s.n}차 ${s.correct.length ? `· 정답 ${s.correct.map(esc).join(', ')}` : '· 정답자 없음'}</div>
      <div class="rec-hints">${s.hints.map((h) => `<span class="${h.s >= 95 ? 'st' : ''}">${esc(h.w || '?')} ${fmtScore(h.s)}</span>`).join('')}${s.near ? `<span class="nr">${esc(s.near.w)} ${fmtScore(s.near.s)}</span>` : ''}</div>
      <div class="muted" style="font-size:12px;margin-top:4px">${s.answers.map((a) => `${esc(a.n)}: ${a.a ? a.a.map(esc).join('/') : '미제출'}${a.ok ? ' ✓' : ''}`).join(' · ')}</div></div>`).join('')}
  </div>`).join('');
}
/** 현재 게임 상태로 기록 객체 만들기 */
export function buildRecord(r) {
  const g = r.game;
  if (!g) return null;
  const turns = [];
  for (const [tk, hk] of Object.entries(g.hist || {}).sort((a, b) => (a[1].r - b[1].r) || (+a[0].split('t')[1] - +b[0].split('t')[1]))) {
    const stages = [];
    for (let s = 1; s <= 3; s++) {
      const st = hk['s' + s];
      const rv = r.d.reveal?.[tk]?.['s' + s];
      if (!st && !rv) continue;
      stages.push({
        n: s,
        hints: vals(rv?.h).map((x) => ({ w: x.w, s: x.s })),
        near: rv?.n || null,
        correct: vals(st?.correct).map((u) => r.name(u)),
        answers: Object.entries(st?.out || {}).map(([u, o]) => ({ n: r.name(u), a: o.a ? vals(o.a) : null, ok: o.ok })),
      });
    }
    turns.push({ r: hk.r, hinter: r.name(hk.h), word: turnWord(r, tk), stages });
  }
  const rk = ranking(g).map((x) => ({ n: r.name(x.u), s: x.s, p: x.p, rank: x.rank }));
  return { t: g.endedAt || Date.now(), code: r.code, turns, rank: rk };
}
