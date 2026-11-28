// 방장 엔진: 방장 기기에서만 실행되며 게임 단계를 진행시키고 채점합니다.
// 모든 상태는 DB에 있으므로 방장이 바뀌어도 새 방장이 그대로 이어받습니다.
import { shuffle, wordHash, norm, vals } from './util.js';
import { T, MIN_PLAYERS, MAX_STAGE, mult } from './rules.js';
import { BotBrain } from './bots.js';

export class HostEngine {
  constructor(room) {
    this.r = room;
    this.s = room.s;
    this.running = false;
    this.lock = false;
    this.bots = new BotBrain(room);
    this.timer = setInterval(() => this.step(), 350);
    this.unsub = room.onChange(() => this.step());
  }
  destroy() { clearInterval(this.timer); this.unsub(); this.bots.destroy(); }

  get g() { return this.r.game; }
  now() { return this.s.now(); }
  async set(patch) {
    const upd = {};
    for (const [k, v] of Object.entries(patch)) upd[`game/${k}`] = v;
    upd['game/v'] = (this.g?.v || 0) + 1;
    await this.s.update(this.r.p(''), upd);
  }

  roster() {
    const g = this.g;
    return (g?.roster ? vals(g.roster) : []).filter((u) => this.r.players[u] && this.r.players[u].role === 'player');
  }

  // ───────── 게임 시작/재시작 ─────────
  async start() {
    const r = this.r;
    const ps = r.playerList();
    if (ps.length < MIN_PLAYERS) throw new Error(`최소 ${MIN_PLAYERS}명이 필요해요.`);
    const st = r.settings;
    const roster = ps.map((p) => p.uid);
    const scores = {}, pieces = {}, names = {};
    for (const p of ps) { scores[p.uid] = 0; pieces[p.uid] = st.pieces; names[p.uid] = p.name; }
    const gid = (r.meta.gid || 1) + 1;
    await this.s.update(r.p(''), {
      'meta/status': 'game', 'meta/gid': gid, 'meta/settingsLocked': st,
      picks: null, hash: null, live: null, reveal: null, ans: null, botsec: null,
      game: {
        v: 1, phase: 'envelope', round: 1, roster, scores, pieces, names,
        envN: roster.length + 2, deadline: this.now() + T.envelope, startedAt: this.now(),
      },
    });
  }
  async toLobby() {
    const r = this.r;
    await this.s.update(r.p(''), {
      'meta/status': 'lobby', game: null, picks: null, hash: null, live: null, reveal: null, ans: null, botsec: null,
    });
  }

  // ───────── 단계 진행 ─────────
  async step() {
    if (!this.r.isHost || this.lock) return;
    const g = this.g;
    if (!g || this.r.meta?.status !== 'game') return;
    try { this.bots.tick(); } catch (e) { console.warn('bots', e); }
    this.lock = true;
    try { await this.advance(g); } catch (e) { console.warn('host', e); } finally { this.lock = false; }
  }

  async advance(g) {
    const now = this.now();
    const r = this.r;
    const roster = this.roster();
    const on = (u) => r.online(u);
    switch (g.phase) {
      case 'envelope': {
        const picks = r.d.picks || {};
        const picked = new Set(Object.values(picks));
        const allIn = roster.every((u) => picked.has(u) || !on(u));
        if (!allIn && now < g.deadline) return;
        const free = shuffle([...Array(g.envN).keys()].filter((i) => !picks[i]));
        const upd = {};
        for (const u of roster) if (!picked.has(u)) upd[`picks/${free.pop()}`] = u;
        if (Object.keys(upd).length) await this.s.update(r.p(''), upd);
        await this.set({ phase: 'choose', round: 1, deadline: now + T.choose + 1500 });
        return;
      }
      case 'choose': {
        const hash = r.d.hash || {};
        const ready = roster.every((u) => hash[u]?.[g.round] || !on(u));
        if (!ready && now < g.deadline + 3500) return;
        let order;
        if (g.round === 1) order = shuffle(roster);
        else {
          const prev = vals(g.order1 || g.order || roster);
          order = roster.slice().sort((a, b) => (g.scores[a] - g.scores[b]) || (prev.indexOf(a) - prev.indexOf(b)));
        }
        await this.set({ phase: 'lottery', order, ...(g.round === 1 ? { order1: order } : {}), deadline: now + T.lottery });
        return;
      }
      case 'lottery':
        if (now < g.deadline) return;
        return this.startTurn(g, 0);
      case 'turnIntro':
        if (now < g.deadline) return;
        await this.set({ phase: 'hint', deadline: now + r.settings.hintSec * 1000, revealAt: null });
        return;
      case 'hint': {
        const live = r.d.live?.[g.tk]?.['s' + g.stage];
        if (!live?.done && now < g.deadline + T.grace) return;
        await this.set({ phase: 'hintReveal', deadline: now + T.revealMax, revealAt: null });
        return;
      }
      case 'hintReveal': {
        const rv = r.d.reveal?.[g.tk]?.['s' + g.stage];
        if (rv) {
          if (!g.revealAt) { await this.set({ revealAt: now }); return; }
          const wait = rv.stop ? T.revealStop : T.revealShow;
          if (now < g.revealAt + wait) return;
          await this.set({ phase: 'answer', deadline: now + r.settings.ansSec * 1000 });
          return;
        }
        if (now < g.deadline) return;
        // 출제자 연결 끊김: 점수만 공개
        const live = r.d.live?.[g.tk]?.['s' + g.stage];
        const h = vals(live?.l).map((s, i) => ({ w: live?.w?.[i] || null, s }));
        await this.s.set(r.p(`reveal/${g.tk}/s${g.stage}`), { h: h.length ? h : null, n: null, stop: h.some((x) => x.s >= 95), cnt: h.length, miss: true });
        return;
      }
      case 'answer': {
        const ans = r.d.ans?.[g.tk]?.['s' + g.stage] || {};
        const guessers = roster.filter((u) => u !== g.hinter);
        const all = guessers.every((u) => ans[u] || !on(u));
        if (!all && now < g.deadline + T.grace) return;
        return this.judge(g, guessers, ans);
      }
      case 'answerReveal': {
        if (now < g.deadline) return;
        const last = g.last || {};
        if ((last.correct && vals(last.correct).length) || g.stage >= MAX_STAGE) {
          await this.set({ phase: 'turnEnd', deadline: now + T.turnEnd });
          return;
        }
        await this.set({ phase: 'turnIntro', stage: g.stage + 1, deadline: now + T.turnIntro, last: null });
        return;
      }
      case 'turnEnd':
        if (now < g.deadline) return;
        return this.startTurn(g, (g.ti || 0) + 1);
      case 'roundEnd':
        if (now < g.deadline) return;
        if (g.round === 1) {
          await this.set({ phase: 'choose', round: 2, deadline: now + T.choose + 1500, tk: null, hinter: null, last: null });
        } else {
          await this.set({ phase: 'final', deadline: 0, endedAt: now });
          await this.s.update(r.p(''), { 'meta/status': 'over' });
        }
        return;
      default:
    }
  }

  async startTurn(g, ti) {
    const now = this.now();
    const order = vals(g.order);
    const hash = this.r.d.hash || {};
    let i = ti;
    const skipped = vals(g.skipped);
    while (i < order.length && (!hash[order[i]]?.[g.round] || !this.r.players[order[i]])) {
      skipped.push(`r${g.round}t${i}`);
      i++;
    }
    if (i >= order.length) {
      await this.set({ phase: 'roundEnd', deadline: now + T.roundEnd, skipped, last: null });
      return;
    }
    const tk = `r${g.round}t${i}`;
    const hist = g.hist || {};
    hist[tk] = { h: order[i], r: g.round };
    await this.set({
      phase: 'turnIntro', ti: i, hinter: order[i], stage: 1, tk, deadline: now + T.turnIntro,
      last: null, revealAt: null, skipped, hist,
    });
  }

  async judge(g, guessers, ans) {
    const now = this.now();
    const r = this.r;
    const target = r.d.hash?.[g.hinter]?.[g.round];
    const m = mult(g.round);
    const scores = { ...g.scores };
    const pieces = { ...g.pieces };
    const delta = {};
    const out = {};
    const correct = [];
    const add = (u, n) => { scores[u] = (scores[u] || 0) + n; delta[u] = (delta[u] || 0) + n; };
    for (const u of guessers) {
      const a = ans[u];
      let list = a ? vals(a.a).map(norm).filter(Boolean) : [];
      const canPiece = (pieces[u] || 0) > 0;
      list = list.slice(0, a?.p && canPiece ? 2 : 1);
      const usedPiece = list.length > 1;
      if (usedPiece) pieces[u] -= 1;
      if (!list.length) { add(u, -1); out[u] = { a: null, ok: false, none: true }; continue; }
      let ok = false;
      for (const w of list) if ((await wordHash(r.code, g.hinter, g.round, w)) === target) ok = true;
      if (ok) { add(u, m); correct.push(u); }
      out[u] = { a: list, ok, p: usedPiece };
    }
    const live = r.d.live?.[g.tk]?.['s' + g.stage];
    const hintCnt = vals(live?.l).length;
    if (!hintCnt) add(g.hinter, -1);
    if (!correct.length) add(g.hinter, g.stage * m);
    const hist = g.hist || {};
    const hk = hist[g.tk] || { h: g.hinter, r: g.round };
    hk['s' + g.stage] = { out, correct, delta, hc: hintCnt };
    hist[g.tk] = hk;
    await this.set({
      phase: 'answerReveal', scores, pieces, hist,
      last: { stage: g.stage, out, correct, delta, order: guessers, hc: hintCnt },
      deadline: now + T.answerRevealBase + T.answerRevealPer * guessers.length,
    });
  }
}
