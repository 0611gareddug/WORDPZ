// AI 플레이어: 방장 기기에서 실행됩니다.
// - 봉투 선택, 히든 워드 지정, 힌트 출제, 답안 추리를 사람처럼 '생각하는 시간'을 두고 수행
// - 난이도(easy/normal/hard)에 따라 힌트 범위와 추리 정확도가 달라짐
import * as D from './dict.js';
import { vals, wordHash, norm, randInt, shuffle, uidGen } from './util.js';
import { STOP_SCORE } from './rules.js';

export const BOT_CHARS = [
  { name: 'AI 루카', av: '🤖', col: '#60a5fa' },
  { name: 'AI 미로', av: '👾', col: '#a855f7' },
  { name: 'AI 세라', av: '🦉', col: '#34d399' },
  { name: 'AI 도윤', av: '🐙', col: '#fb923c' },
  { name: 'AI 하람', av: '🦄', col: '#f5b70a' },
  { name: 'AI 노아', av: '🐳', col: '#f0526a' },
];
export const BOT_LEVEL = { easy: '쉬움', normal: '보통', hard: '어려움' };

// 난이도별 성향
const PROFILE = {
  // hints: 차수당 힌트 개수 범위 · band: 차수별 목표 점수 구간 · decoy: 미끼 힌트 확률
  // guess*: 추리 성향 (useTop: 참고할 힌트 수, pick: 상위 몇 개 중 고를지, tier: 봉투 단어 목록 활용, verify: 실제 채점 검증 수, slip: 실수 확률)
  easy: { hints: [7, 10], band: [[75, 92], [78, 93], [82, 94.5]], decoy: 0, think: [3500, 7000], useTop: 2, pick: 8, tier: false, verify: 0, slip: 0.4, pieceP: 0.3 },
  normal: { hints: [6, 9], band: [[62, 88], [68, 90], [74, 93]], decoy: 0.08, think: [3000, 6500], useTop: 4, pick: 5, tier: false, verify: 0, slip: 0.25, pieceP: 0.5 },
  hard: { hints: [5, 8], band: [[50, 82], [58, 86], [66, 90]], decoy: 0.15, think: [2500, 6000], useTop: 99, pick: 3, tier: true, verify: 6, slip: 0.3, pieceP: 0.8 },
};
const rnd = (a, b) => a + Math.random() * (b - a);

// 봇 비밀 데이터는 가볍게 인코딩해서 저장 (방장 승계 시 이어받기 위함)
const enc = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).split('').reverse().join('');
const dec = (s) => { try { return JSON.parse(decodeURIComponent(escape(atob(String(s).split('').reverse().join(''))))); } catch { return null; } };

export class BotBrain {
  constructor(room) {
    this.r = room;
    this.s = room.s;
    this.timers = new Map();
  }
  destroy() { for (const t of this.timers.values()) clearTimeout(t); this.timers.clear(); }

  bots() {
    return Object.entries(this.r.players).filter(([, p]) => p.bot && p.role === 'player').map(([uid, p]) => ({ uid, ...p, lvl: p.bot.lvl || 'normal' }));
  }
  sec(uid) {
    const v = this.r.d.botsec?.[uid];
    const o = v ? dec(v) : null;
    return o && o.gid === this.r.meta?.gid ? o : null;
  }
  async saveSec(uid, o) { await this.s.set(this.r.p(`botsec/${uid}`), enc({ ...o, gid: this.r.meta.gid })); }
  /** key별 1회만 예약 실행 */
  later(key, ms, fn) {
    if (this.timers.has(key)) return;
    this.timers.set(key, setTimeout(async () => {
      try { await fn(); } catch (e) { console.warn('bot', e); }
      setTimeout(() => this.timers.delete(key), 30000);
    }, Math.max(0, ms)));
  }

  /** 방장 엔진의 매 단계마다 호출 */
  tick() {
    const g = this.r.game, m = this.r.meta;
    if (!g || !m || m.status !== 'game' || !D.dictReady()) return;
    const now = this.s.now();
    const bots = this.bots().filter((b) => vals(g.roster).includes(b.uid));
    if (!bots.length) return;
    const gk = `${m.gid}`;
    for (const b of bots) {
      const P = PROFILE[b.lvl] || PROFILE.normal;
      const sec = this.sec(b.uid);
      // 봉투 선택
      if (g.phase === 'envelope') {
        this.later(`${gk}:${b.uid}:env`, rnd(1200, 4500), async () => {
          const picks = this.r.d.picks || {};
          if (Object.values(picks).includes(b.uid)) return;
          const free = shuffle([...Array(g.envN).keys()].filter((i) => !picks[i]));
          for (const i of free) if (await this.s.cas(this.r.p(`picks/${i}`), null, b.uid)) break;
        });
      }
      // 봉투 개봉
      if (g.phase !== 'envelope' && !sec?.env) {
        this.later(`${gk}:${b.uid}:open`, 50, () => this.saveSec(b.uid, { env: D.makeEnvelope(this.r.settings.diff), hid: {}, h: {} }));
        continue;
      }
      if (!sec) continue;
      // 히든 워드 지정
      if (g.phase === 'choose' && !this.r.d.hash?.[b.uid]?.[g.round]) {
        this.later(`${gk}:${b.uid}:choose${g.round}`, Math.min(rnd(2000, 7000), g.deadline - now - 3000), async () => {
          const s2 = this.sec(b.uid);
          const opts = vals(s2.env).filter((w) => w !== s2.hid?.[1]);
          const w = opts[randInt(opts.length)];
          s2.hid = { ...(s2.hid || {}), [g.round]: w };
          await this.saveSec(b.uid, s2);
          await this.s.set(this.r.p(`hash/${b.uid}/${g.round}`), await wordHash(this.r.code, b.uid, g.round, w));
        });
      }
      // 출제자 역할
      if (g.hinter === b.uid && g.tk) this.hinterTick(b, P, g, now);
      // 추리자 역할
      if (g.phase === 'answer' && g.hinter !== b.uid && !this.r.d.ans?.[g.tk]?.['s' + g.stage]?.[b.uid]) {
        const budget = this.r.settings.ansSec * 1000;
        const t = Math.min(rnd(4000, 4000 + budget * 0.25), Math.max(1500, g.deadline - now - 2500));
        this.later(`${gk}:${b.uid}:ans:${g.tk}:${g.stage}`, t, () => this.answer(b, P, g));
      }
      // 지난 턴 히든 워드 공개
      for (const [tk, hv] of Object.entries(g.hist || {})) {
        if (hv.h !== b.uid || this.r.d.reveal?.[tk]?.word) continue;
        const finished = tk !== g.tk || ['turnEnd', 'roundEnd', 'final'].includes(g.phase);
        if (finished && sec.hid?.[hv.r]) this.later(`${gk}:word:${tk}`, 200, () => this.s.set(this.r.p(`reveal/${tk}/word`), sec.hid[hv.r]));
      }
    }
  }

  hinterTick(b, P, g, now) {
    const st = 's' + g.stage;
    const key = `${this.r.meta.gid}:${b.uid}:hint:${g.tk}:${g.stage}`;
    if (g.phase === 'hint') {
      if (this.timers.has(key + ':0')) return;
      // 제한 시간 동안 고르게 나눠 힌트를 냄 (스스로 일찍 끝내지 않음)
      const n = Math.round(rnd(P.hints[0], P.hints[1] + 0.49));
      const max = Math.min(n, this.r.settings.hintMax);
      const span = Math.max(6000, g.deadline - now - 3500);
      let t = rnd(2000, 3800);
      const gap = Math.max(1200, (span - t) / Math.max(1, max));
      for (let k = 0; k < max; k++) {
        this.later(`${key}:${k}`, Math.min(t, span), () => this.giveHint(b, P, g, k, max));
        t += gap * rnd(0.75, 1.15);
      }
    }
    if (g.phase === 'hintReveal' && !this.r.d.reveal?.[g.tk]?.[st]) {
      this.later(`${key}:reveal`, 300, async () => {
        const sec = this.sec(b.uid);
        const hidden = sec.hid?.[g.round];
        const hints = vals(sec.h?.[g.tk]?.[st]);
        const stop = hints.some((x) => x.s >= STOP_SCORE);
        const n = stop ? null : D.nearest(hidden, this.used(g.tk, sec));
        const live = this.r.d.live?.[g.tk]?.[st];
        await this.s.set(this.r.p(`reveal/${g.tk}/${st}`), { h: hints.length ? hints : null, n, stop, cnt: hints.length, done: live?.done || 'time' });
      });
    }
  }
  used(tk, sec) {
    const used = new Set();
    for (const s of Object.values(sec.h?.[tk] || {})) for (const x of vals(s)) used.add(x.w);
    const rv = this.r.d.reveal?.[tk] || {};
    for (const [k, s] of Object.entries(rv)) {
      if (!k.startsWith('s')) continue;
      for (const x of vals(s.h)) if (x.w) used.add(x.w);
      if (s.n?.w) used.add(s.n.w);
    }
    return used;
  }
  async giveHint(b, P, g0, k, max) {
    const g = this.r.game;
    if (!g || g.phase !== 'hint' || g.tk !== g0.tk || g.stage !== g0.stage) return;
    const st = 's' + g.stage;
    if (this.r.d.live?.[g.tk]?.[st]?.done) return;
    const sec = this.sec(b.uid);
    const hidden = sec.hid?.[g.round];
    if (!hidden) return;
    const mine = vals(sec.h?.[g.tk]?.[st]);
    if (mine.length >= this.r.settings.hintMax) return;
    const used = this.used(g.tk, sec);
    const [lo, hi] = P.band[Math.min(2, g.stage - 1)];
    // 목표 점수: 차수 안에서도 갈수록 조금씩 가깝게
    const t = max > 1 ? k / (max - 1) : 0.5;
    const center = lo + (hi - lo) * (0.25 + 0.55 * t);
    const ok = (x) => x.s < STOP_SCORE && !used.has(x.w) && !D.checkHint(hidden, x.w, used);
    // 후보: 아주 흔한 일상어 + 흔한 말 (점수 높은 순)
    const pool = [...D.bandCommon(hidden, 0, 1500, 2), ...D.bandCommon(hidden, 0, 400, 1)]
      .filter((x, n, a) => ok(x) && a.findIndex((y) => y.i === x.i) === n)
      .sort((x, y) => y.s - x.s);
    const prev = mine.map((x) => D.wordIndex(x.w)).filter((x) => x !== undefined);
    // 이전 힌트와 너무 비슷한 단어는 피해서 다양하게
    const fresh = (x) => prev.every((pi) => D.adjSim(pi, x.i) < 0.5);
    let pick = null;
    // 미끼 힌트: 이전 힌트와는 비슷하지만 히든 워드와는 조금 먼 단어 (너무 낮은 단어는 쓰지 않음)
    if (k > 0 && prev.length && Math.random() < P.decoy) {
      const near = new Set(D.neighborIdx(prev[randInt(prev.length)], 60));
      const dec = pool.filter((x) => near.has(x.i) && x.s >= 40 && x.s <= 62);
      if (dec.length) pick = dec[randInt(dec.length)];
    }
    if (!pick) {
      let cands = pool.filter((x) => Math.abs(x.s - center) <= 9 && fresh(x));
      if (cands.length < 3) cands = pool.filter((x) => x.s >= lo - 6 && x.s <= hi + 4 && fresh(x));
      if (cands.length < 2) cands = pool.filter((x) => x.s >= lo - 12 && x.s <= hi + 6);
      // 목표대에 단어가 없으면: 남은 단어 중 점수가 가장 높은 몇 개에서 고름
      if (!cands.length) cands = pool.slice(0, 4);
      if (!cands.length) return;
      pick = cands[randInt(cands.length)];
    }
    const i = mine.length;
    const done = pick.s >= STOP_SCORE || i + 1 >= this.r.settings.hintMax;
    sec.h = sec.h || {};
    sec.h[g.tk] = sec.h[g.tk] || {};
    sec.h[g.tk][st] = [...mine, { w: pick.w, s: pick.s }];
    await this.saveSec(b.uid, sec);
    await this.s.update(this.r.p(''), {
      [`live/${g.tk}/${st}/l/${i}`]: pick.s,
      [`live/${g.tk}/${st}/w/${i}`]: pick.w,
      ...(done ? { [`live/${g.tk}/${st}/done`]: pick.s >= STOP_SCORE ? 'stop' : 'max' } : {}),
    });
  }

  /** 공개된 힌트로 히든 워드 추리 */
  infer(P, g) {
    const items = [];
    const banned = new Set();
    const rv = this.r.d.reveal?.[g.tk] || {};
    for (const [k, s] of Object.entries(rv)) {
      if (!k.startsWith('s')) continue;
      for (const x of vals(s.h)) if (x.w) { items.push(x); banned.add(x.w); }
      if (s.n?.w) { items.push({ ...s.n, near: true }); banned.add(s.n.w); }
    }
    // 지난 차수 오답 제외
    const hk = this.r.game.hist?.[g.tk] || {};
    for (let s = 1; s <= 3; s++) for (const o of Object.values(hk['s' + s]?.out || {})) for (const a of vals(o.a)) banned.add(norm(a));
    const valid = items.map((x) => ({ ...x, i: D.wordIndex(x.w) })).filter((x) => x.i !== undefined);
    if (!valid.length) {
      const pool = D.tierPool(this.r.settings.diff);
      return [D.wordAt(pool[randInt(pool.length)])];
    }
    valid.sort((x, y) => y.s - x.s);
    const use = valid.slice(0, P.useTop);
    // 후보: 고득점 힌트의 이웃 (어려움 AI만 봉투 단어 목록도 참고)
    const cand = new Set(P.tier ? D.tierPool(this.r.settings.diff) : []);
    for (const x of use.slice(0, 3)) for (const j of D.neighborIdx(x.i, x.s >= 85 ? 70 : 35)) cand.add(j);
    const scored = [];
    for (const c of cand) {
      const w = D.wordAt(c);
      if (banned.has(w) || w.length < 1 || valid.some((x) => x.w.includes(w))) continue;
      let sc = 0;
      for (const x of use) {
        const sim = D.adjSim(x.i, c);
        const wgt = (x.s - 45) / 50; // 고득점 힌트는 가까워야, 저득점 힌트는 멀어야
        sc += wgt * sim * (x.near ? 1.4 : 1);
      }
      scored.push([w, sc + Math.random() * 0.04]);
    }
    scored.sort((a, b) => b[1] - a[1]);
    let top = scored.slice(0, Math.max(P.pick, P.verify));
    if (P.verify) {
      top = top.map(([w]) => {
        let err = 0;
        for (const x of valid) err += Math.abs(D.score(w, x.w) - x.s);
        return [w, -err / valid.length];
      }).sort((a, b) => b[1] - a[1]);
    }
    // 사람다운 실수: 일정 확률로 상위 후보 중 다른 것을 고름
    let first = top[0]?.[0];
    if (Math.random() < P.slip || !P.verify) first = top[randInt(Math.min(P.pick, top.length))]?.[0];
    return [first, ...top.map((x) => x[0]).filter((w) => w !== first)];
  }

  async answer(b, P, g0) {
    const g = this.r.game;
    if (!g || g.phase !== 'answer' || g.tk !== g0.tk || g.stage !== g0.stage) return;
    const guesses = this.infer(P, g).filter(Boolean);
    if (!guesses.length) return;
    const pieces = g.pieces?.[b.uid] || 0;
    const usePiece = pieces > 0 && guesses.length > 1 && Math.random() < P.pieceP * (g.stage >= 2 || g.round === 2 ? 1 : 0.5);
    const list = guesses.slice(0, usePiece ? 2 : 1);
    await this.s.set(this.r.p(`ans/${g.tk}/s${g.stage}/${b.uid}`), { a: list, p: usePiece, t: this.s.now() });
  }
}

/** 로비에서 AI 추가 */
export async function addBot(room, lvl) {
  const taken = new Set(Object.values(room.players).map((p) => p.name));
  const ch = BOT_CHARS.find((c) => !taken.has(c.name)) || { ...BOT_CHARS[0], name: 'AI ' + uidGen(3).toUpperCase() };
  const id = 'bot' + uidGen(10);
  await room.s.set(room.p(`players/${id}`), {
    name: ch.name, av: ch.av, col: ch.col, role: 'player', seat: room.s.now(), online: true, bot: { lvl },
  });
}
