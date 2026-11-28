// 방 세션: 입장/퇴장, 실시간 구독, 출석, 방장 승계, 채팅, 플레이어 행동(봉투·히든 워드·힌트·답안)
import { roomCodeGen, validCode, norm, wordHash, vals, safeLS, randInt, shuffle } from './util.js';
import { DEFAULT_SETTINGS, MAX_PLAYERS, STOP_SCORE, T } from './rules.js';
import * as D from './dict.js';

const NODES = ['meta', 'players', 'game', 'picks', 'hash', 'live', 'reveal', 'ans', 'chat'];

export class Room {
  constructor(store) {
    this.s = store;
    this.uid = store.uid;
    this.code = null;
    this.d = {};            // 구독 데이터
    this.sec = null;        // 내 비밀 데이터
    this.unsubs = [];
    this.listeners = new Set();
    this.offlineSince = {};
    this.busy = new Set();
    this.lastGid = null;
  }
  onChange(cb) { this.listeners.add(cb); return () => this.listeners.delete(cb); }
  emit() { for (const cb of this.listeners) cb(this); }
  p(path = '') { return `rooms/${this.code}${path ? '/' + path : ''}`; }

  get meta() { return this.d.meta || null; }
  get game() { return this.d.game || null; }
  get players() { return this.d.players || {}; }
  get me() { return this.players[this.uid] || null; }
  get isHost() { return this.meta && this.meta.host === this.uid; }
  get settings() { return { ...DEFAULT_SETTINGS, ...(this.meta?.settings || {}) }; }
  online(uid) { return this.s.isOnline(this.players[uid]); }
  playerList() {
    return Object.entries(this.players)
      .filter(([, p]) => p.role === 'player')
      .sort((a, b) => (a[1].seat || 0) - (b[1].seat || 0))
      .map(([uid, p]) => ({ uid, ...p }));
  }
  specList() {
    return Object.entries(this.players).filter(([, p]) => p.role === 'spec').map(([uid, p]) => ({ uid, ...p }));
  }
  name(uid) { return this.players[uid]?.name || (this.game?.names?.[uid]) || '???'; }

  // ───────── 입장 ─────────
  async create(profile) {
    let code;
    for (let i = 0; i < 8; i++) {
      code = roomCodeGen();
      const ex = await this.s.get(`rooms/${code}/meta`);
      if (!ex) break;
    }
    const now = this.s.now();
    await this.s.set(`rooms/${code}/meta`, {
      code, host: this.uid, status: 'lobby', createdAt: now, gid: 1,
      settings: { ...DEFAULT_SETTINGS },
    });
    return this.join(code, profile);
  }

  async join(code, profile) {
    code = String(code || '').toUpperCase().trim();
    if (!validCode(code)) throw new Error('방 코드는 영문·숫자 6자리예요.');
    const meta = await this.s.get(`rooms/${code}/meta`);
    if (!meta) throw new Error('방을 찾을 수 없어요. 코드를 확인해 주세요.');
    if (meta.banned && meta.banned[this.uid]) throw new Error('이 방에서 내보내져 다시 들어갈 수 없어요.');
    this.code = code;
    const players = (await this.s.get(this.p('players'))) || {};
    const mine = players[this.uid];
    let role = mine?.role;
    if (!role) {
      const cnt = Object.values(players).filter((p) => p.role === 'player').length;
      role = meta.status === 'lobby' && cnt < MAX_PLAYERS ? 'player' : 'spec';
    }
    await this.s.update(this.p(`players/${this.uid}`), {
      name: profile.name, av: profile.av, col: profile.col, role,
      seat: mine?.seat || this.s.now(), online: true, seen: this.s.now(),
    });
    this.stopPresence = this.s.presence(this.p(`players/${this.uid}`));
    for (const n of NODES) {
      this.unsubs.push(this.s.on(this.p(n), (v) => { this.d[n] = v; this._changed(n); }));
    }
    this.unsubs.push(this.s.on(this.p(`sec/${this.uid}`), (v) => { this.sec = v; this._changed('sec'); }));
    safeLS('hw.session', { code, t: Date.now() });
    this.tick = setInterval(() => this._tick(), 1000);
    return role;
  }

  async leave() {
    clearInterval(this.tick);
    for (const u of this.unsubs) u();
    this.unsubs = [];
    if (this.stopPresence) this.stopPresence();
    if (this.code) {
      try {
        if (this.meta?.status === 'lobby') await this.s.remove(this.p(`players/${this.uid}`));
        else await this.s.update(this.p(`players/${this.uid}`), { online: false });
        if (this.isHost) await this._handoffHost(true);
      } catch { /* noop */ }
    }
    safeLS('hw.session', null);
    this.code = null; this.d = {}; this.sec = null;
  }

  _changed(node) {
    if (node === 'meta' && this.meta?.banned?.[this.uid]) {
      this.kicked = true;
    }
    this._agent();
    this.emit();
  }

  // ───────── 방장 승계 ─────────
  _tick() {
    if (!this.code || !this.meta) return;
    const now = Date.now();
    for (const uid of Object.keys(this.players)) {
      if (this.online(uid)) delete this.offlineSince[uid];
      else if (!this.offlineSince[uid]) this.offlineSince[uid] = now;
    }
    const host = this.meta.host;
    const hostGone = !this.players[host] || (this.offlineSince[host] && now - this.offlineSince[host] > 4000);
    if (hostGone) this._handoffHost(false);
    this._agent();
    this.emit();
  }
  async _handoffHost(leaving) {
    const cands = Object.entries(this.players)
      .filter(([uid]) => this.online(uid) && !(leaving && uid === this.uid))
      .sort((a, b) => (a[1].role === b[1].role ? (a[1].seat || 0) - (b[1].seat || 0) : a[1].role === 'player' ? -1 : 1));
    const next = cands[0]?.[0];
    if (!next) return;
    if (!leaving && next !== this.uid) return; // 가장 먼저 들어온 접속자만 승계 시도
    const old = this.meta.host;
    await this.s.tx(this.p('meta/host'), (cur) => (cur === old ? next : undefined));
  }

  // ───────── 방장 기능 ─────────
  setSettings(patch) { return this.s.update(this.p('meta/settings'), patch); }
  async kick(uid) {
    await this.s.update(this.p(''), { [`meta/banned/${uid}`]: true, [`players/${uid}`]: null });
  }
  async setRole(uid, role) { await this.s.update(this.p(`players/${uid}`), { role }); }

  // ───────── 채팅 ─────────
  chatLocked() {
    const ph = this.game?.phase;
    return this.meta?.status === 'game' && ['hint', 'hintReveal', 'answer'].includes(ph);
  }
  async sendChat(text) {
    const x = String(text || '').trim().slice(0, 120);
    if (!x || this.chatLocked()) return;
    await this.s.push(this.p('chat'), { u: this.uid, n: this.me?.name || '?', x, t: this.s.now() });
    const all = this.d.chat ? Object.keys(this.d.chat) : [];
    if (this.isHost && all.length > 80) {
      const upd = {};
      for (const k of all.slice(0, all.length - 60)) upd[k] = null;
      this.s.update(this.p('chat'), upd);
    }
  }

  // ───────── 플레이어 행동 ─────────
  myPick() {
    const picks = this.d.picks || {};
    const e = Object.entries(picks).find(([, u]) => u === this.uid);
    return e ? +e[0] : null;
  }
  async pickEnvelope(idx) {
    if (this.myPick() !== null) return false;
    const r = await this.s.tx(this.p('picks'), (cur) => {
      cur = cur || {};
      if (Object.values(cur).includes(this.uid)) return undefined;
      if (cur[idx]) return undefined;
      cur[idx] = this.uid;
      return cur;
    });
    return r.committed;
  }
  secFresh() { return this.sec && this.sec.gid === this.meta?.gid ? this.sec : null; }
  myEnvelope() { return this.secFresh()?.env ? vals(this.secFresh().env) : null; }
  myHidden(round = this.game?.round) { return this.secFresh()?.hid?.[round] || null; }
  usedHidden() { const h = this.secFresh()?.hid || {}; return vals(h); }

  async chooseHidden(word) {
    const g = this.game;
    if (!g || g.phase !== 'choose') return;
    const env = this.myEnvelope();
    if (!env || !env.includes(word)) return;
    if (g.round === 2 && this.myHidden(1) === word) return;
    const h = await wordHash(this.code, this.uid, g.round, word);
    await this.s.update(this.p(`sec/${this.uid}`), { gid: this.meta.gid, [`hid/${g.round}`]: word });
    await this.s.set(this.p(`hash/${this.uid}/${g.round}`), h);
    if (D.dictReady()) setTimeout(() => D.prepare(word), 50);
  }

  /** 현재 턴에서 이미 쓰인 단어 (모든 차수 힌트 + 공개된 근접 단어) */
  usedWords(tk = this.game?.tk) {
    const used = new Set();
    const mine = this.secFresh()?.h?.[tk] || {};
    for (const s of Object.values(mine)) for (const x of vals(s)) used.add(x.w);
    const rv = this.d.reveal?.[tk] || {};
    for (const [k, s] of Object.entries(rv)) {
      if (!k.startsWith('s')) continue;
      for (const x of vals(s.h)) if (x.w) used.add(x.w);
      if (s.n?.w) used.add(s.n.w);
    }
    return used;
  }
  myHints(tk = this.game?.tk, stage = this.game?.stage) {
    return vals(this.secFresh()?.h?.[tk]?.['s' + stage]);
  }
  liveStage(tk = this.game?.tk, stage = this.game?.stage) {
    return this.d.live?.[tk]?.['s' + stage] || null;
  }

  async submitHint(raw) {
    const g = this.game;
    if (!g || g.phase !== 'hint' || g.hinter !== this.uid) return { err: '지금은 힌트를 낼 수 없어요.' };
    if (this.s.now() > g.deadline) return { err: '시간이 끝났어요.' };
    const hidden = this.myHidden();
    if (!hidden) return { err: '히든 워드를 찾을 수 없어요.' };
    if (!D.dictReady()) return { err: '사전을 불러오는 중이에요. 잠시만요.' };
    const live = this.liveStage();
    if (live?.done) return { err: '이번 차수 힌트 제시가 끝났어요.' };
    const mine = this.myHints();
    const max = this.settings.hintMax;
    if (mine.length >= max) return { err: `힌트는 최대 ${max}개까지예요.` };
    const w = norm(raw);
    const err = D.checkHint(hidden, w, this.usedWords());
    if (err) return { err };
    const sc = D.score(hidden, w);
    const i = mine.length;
    const done = sc >= STOP_SCORE || i + 1 >= max;
    const st = 's' + g.stage;
    await this.s.update(this.p(''), {
      [`sec/${this.uid}/gid`]: this.meta.gid,
      [`sec/${this.uid}/h/${g.tk}/${st}/${i}`]: { w, s: sc },
      [`live/${g.tk}/${st}/l/${i}`]: sc,
      ...(done ? { [`live/${g.tk}/${st}/done`]: sc >= STOP_SCORE ? 'stop' : 'max' } : {}),
    });
    return { ok: true, w, s: sc, stop: sc >= STOP_SCORE };
  }

  async submitAnswer(words, usePiece) {
    const g = this.game;
    if (!g || g.phase !== 'answer' || g.hinter === this.uid || this.me?.role !== 'player') return false;
    const pieces = g.pieces?.[this.uid] || 0;
    const list = words.map(norm).filter(Boolean).slice(0, usePiece && pieces > 0 ? 2 : 1);
    if (!list.length) return false;
    await this.s.set(this.p(`ans/${g.tk}/s${g.stage}/${this.uid}`), { a: list, p: !!(usePiece && list.length > 1), t: this.s.now() });
    return true;
  }
  myAnswer() { const g = this.game; return g ? this.d.ans?.[g.tk]?.['s' + g.stage]?.[this.uid] || null : null; }

  // ───────── 클라이언트 에이전트: 내 비밀 데이터 관련 자동 처리 ─────────
  async _agent() {
    const g = this.game, m = this.meta;
    if (!g || !m || m.status === 'lobby' || this.me?.role !== 'player') return;
    const once = async (key, fn) => {
      if (this.busy.has(key)) return;
      this.busy.add(key);
      try { await fn(); } catch (e) { console.warn(e); } finally { setTimeout(() => this.busy.delete(key), 1500); }
    };
    // 봉투 개봉: 내 봉투가 정해지면 단어 5개 생성
    if (g.phase !== 'envelope' && this.myPick() !== null && !this.myEnvelope() && D.dictReady()) {
      once('env' + m.gid, async () => {
        const env = D.makeEnvelope(this.settings.diff);
        await this.s.set(this.p(`sec/${this.uid}`), { gid: m.gid, env });
      });
    }
    // 히든 워드 미선택 시 마감 직전 자동 선택
    if (g.phase === 'choose' && !this.myHidden() && this.myEnvelope() && this.s.now() > g.deadline - 1200) {
      once('auto' + g.round, async () => {
        const opts = this.myEnvelope().filter((w) => w !== this.myHidden(1));
        await this.chooseHidden(opts[randInt(opts.length)]);
      });
    }
    // 해시가 없어진 경우 재기록 (재접속 대비)
    const myH = this.myHidden();
    if (myH && !this.d.hash?.[this.uid]?.[g.round] && ['choose', 'lottery'].includes(g.phase)) {
      once('rehash' + g.round, async () => {
        await this.s.set(this.p(`hash/${this.uid}/${g.round}`), await wordHash(this.code, this.uid, g.round, myH));
      });
    }
    // 지난 턴 중 공개되지 않은 내 히든 워드 공개 (재접속 대비)
    for (const [tk, hv] of Object.entries(g.hist || {})) {
      if (hv.h !== this.uid || this.d.reveal?.[tk]?.word) continue;
      const finished = tk !== g.tk || ['turnEnd', 'roundEnd', 'final'].includes(g.phase);
      const w = this.myHidden(hv.r);
      if (finished && w) once('word' + tk, () => this.s.set(this.p(`reveal/${tk}/word`), w));
    }
    if (g.hinter !== this.uid || !g.tk) return;
    const hidden = this.myHidden();
    if (!hidden) return;
    // 힌트 공개 단계: 내 힌트 단어 + 근접 단어 공개
    const st = 's' + g.stage;
    if (g.phase === 'hintReveal' && !this.d.reveal?.[g.tk]?.[st] && D.dictReady()) {
      once('rv' + g.tk + st, async () => {
        const hints = this.myHints();
        const live = this.liveStage();
        const stop = hints.some((x) => x.s >= STOP_SCORE);
        let n = null;
        if (!stop) {
          const used = this.usedWords();
          n = D.nearest(hidden, used);
        }
        await this.s.set(this.p(`reveal/${g.tk}/${st}`), { h: hints.length ? hints : null, n, stop, cnt: hints.length, done: live?.done || 'time' });
      });
    }
  }
}

export function lastSession() {
  const s = safeLS('hw.session');
  if (!s || Date.now() - s.t > 6 * 3600e3) return null;
  return s;
}

export { shuffle, T };
