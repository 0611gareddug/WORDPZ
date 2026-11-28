// P2P 저장소: 방장 기기가 서버 역할을 합니다 (WebRTC · PeerJS)
// - 방장: 전체 상태(트리)를 보관하고 변경 사항을 모든 참가자에게 전파
// - 참가자: 상태 사본(미러)을 유지하고, 변경 요청을 방장에게 전송
// - 방장이 끊기면 가장 먼저 들어온 참가자가 새 방장이 되어 같은 방 코드로 이어감
// - 'sec/' 경로(내 히든 워드 등)는 절대 전송하지 않고 내 기기에만 저장
import Peer from 'peerjs';
import { uidGen, safeLS } from './util.js';

const PREFIX = 'hwz7-';
const split = (p) => String(p).split('/').filter(Boolean);
const clone = (v) => (v == null ? null : JSON.parse(JSON.stringify(v)));

function getAt(tree, parts) {
  let n = tree;
  for (const k of parts) {
    if (n == null || typeof n !== 'object') return null;
    n = n[k];
  }
  return n === undefined ? null : n;
}
function clean(v) {
  if (v === null || typeof v !== 'object') return v;
  const o = {};
  const ents = Array.isArray(v) ? v.map((x, i) => [i, x]) : Object.entries(v);
  for (const [k, x] of ents) {
    if (x === null || x === undefined) continue;
    const c = clean(x);
    if (c && typeof c === 'object' && !Object.keys(c).length) continue;
    o[k] = c;
  }
  return o;
}
function setAt(tree, parts, val) {
  if (!parts.length) return;
  let n = tree;
  const stack = [];
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    if (n[k] == null || typeof n[k] !== 'object') n[k] = {};
    stack.push([n, k]);
    n = n[k];
  }
  const last = parts[parts.length - 1];
  if (val === null || val === undefined) delete n[last];
  else n[last] = clean(val);
  for (let i = stack.length - 1; i >= 0; i--) {
    const [p, k] = stack[i];
    if (p[k] && typeof p[k] === 'object' && !Object.keys(p[k]).length) delete p[k];
  }
}
const isSec = (path) => /\/sec\//.test('/' + path + '/');

function peerOptions() {
  const o = {
    debug: 0,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' },
      ],
    },
  };
  // 테스트용: ?peer=localhost:9000 으로 자체 연결 서버 지정
  const q = new URLSearchParams(location.search).get('peer');
  if (q) {
    const [host, port] = q.split(':');
    Object.assign(o, { host, port: +port || 9000, path: '/', secure: location.protocol === 'https:' && host !== 'localhost' });
  }
  return o;
}

export class P2PStore {
  constructor() {
    this.mode = 'p2p';
    let id = safeLS('hw.uid');
    if (!id) { id = 'u' + uidGen(14); safeLS('hw.uid', id); }
    this.uid = id;
    this.tree = {};
    this.subs = new Set();
    this.offset = 0;
    this.role = null;      // 'host' | 'client' | null
    this.code = null;
    this.epoch = 0;
    this.peer = null;
    this.conns = new Map(); // host: conn → uid
    this.hostConn = null;
    this.pending = new Map();
    this.statusSubs = new Set();
    this.status = 'idle';
    this._nt = 0;
    this.closed = false;
  }
  async init() { /* 지연 연결 */ }
  now() { return Date.now() + this.offset; }
  onStatus(cb) { this.statusSubs.add(cb); return () => this.statusSubs.delete(cb); }
  _setStatus(s, info) { this.status = s; for (const cb of this.statusSubs) cb(s, info); }

  // ───────── 비밀 경로 (내 기기 전용) ─────────
  _secKey() { return `hw.sec.${this.code}`; }
  _secTree() { return safeLS(this._secKey()) || {}; }
  _secWrite(parts, val) {
    const t = this._secTree();
    setAt(t, parts, val);
    safeLS(this._secKey(), t);
    this._notify();
  }

  // ───────── 트리 읽기/구독 ─────────
  _read(parts) {
    if (isSec(parts.join('/'))) return getAt(this._secTree(), parts);
    return getAt(this.tree, parts);
  }
  _notify() {
    if (this._nt) return;
    this._nt = setTimeout(() => {
      this._nt = 0;
      for (const s of this.subs) {
        const v = this._read(s.parts);
        const j = JSON.stringify(v);
        if (j !== s.last) { s.last = j; try { s.cb(clone(v)); } catch (e) { console.error(e); } }
      }
    }, 0);
  }
  on(path, cb) {
    const s = { parts: split(path), cb, last: undefined };
    this.subs.add(s);
    const v = this._read(s.parts);
    s.last = JSON.stringify(v);
    queueMicrotask(() => cb(clone(v)));
    return () => this.subs.delete(s);
  }
  async get(path) { return clone(this._read(split(path))); }

  // ───────── 쓰기 ─────────
  _applyOps(ops) {
    for (const [p, v] of ops) setAt(this.tree, split(p), v);
    this._notify();
  }
  async _write(ops) {
    const sec = [], pub = [];
    for (const op of ops) (isSec(op[0]) ? sec : pub).push(op);
    for (const [p, v] of sec) this._secWrite(split(p), v);
    if (!pub.length) return;
    if (this.role === 'host' || !this.role) {
      this._applyOps(pub);
      this._broadcast({ t: 'ops', ops: pub });
    } else {
      this._applyOps(pub); // 낙관적 반영 (방장이 같은 내용을 다시 보냄)
      this._send({ t: 'ops', ops: pub });
    }
  }
  set(path, val) { return this._write([[path, clone(val)]]); }
  update(path, obj) {
    return this._write(Object.entries(obj).map(([k, v]) => [`${path}/${k}`.replace(/\/+/g, '/').replace(/^\//, ''), clone(v)]));
  }
  remove(path) { return this.set(path, null); }
  async push(path, val) {
    const k = Date.now().toString(36).padStart(9, '0') + uidGen(5);
    await this.set(`${path}/${k}`, val);
    return k;
  }
  /** 비교 후 설정: 현재 값이 expect와 같을 때만 value로 설정 */
  async cas(path, expect, value) {
    if (this.role === 'host' || !this.role) return this._casLocal(path, expect, value);
    const id = uidGen(8);
    return new Promise((resolve) => {
      this.pending.set(id, resolve);
      this._send({ t: 'cas', id, path, expect, value });
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); resolve(false); } }, 6000);
    });
  }
  _casLocal(path, expect, value) {
    const cur = getAt(this.tree, split(path));
    if (JSON.stringify(cur ?? null) !== JSON.stringify(expect ?? null)) return false;
    this._applyOps([[path, value]]);
    this._broadcast({ t: 'ops', ops: [[path, value]] });
    return true;
  }

  presence() { return () => {}; }
  isOnline(p) { return !!(p && (p.bot || p.online)); }
  onConnected(cb) { cb(true); return () => {}; }

  // ───────── 네트워크: 방장 ─────────
  _peerId(code, epoch) { return `${PREFIX}${code}-${epoch}`; }
  /** 방 열기 (offline=true면 네트워크 없이 혼자 플레이) */
  async host(code, { offline = false, epoch = 0 } = {}) {
    this.code = code;
    this.epoch = epoch;
    this.role = 'host';
    this.offset = 0;
    if (offline) { this.offline = true; this._setStatus('host'); return; }
    await new Promise((resolve, reject) => {
      const peer = new Peer(this._peerId(code, epoch), peerOptions());
      let done = false;
      peer.on('open', () => { done = true; this.peer = peer; resolve(); });
      peer.on('error', (e) => {
        if (!done) { done = true; peer.destroy(); reject(e); return; }
        console.warn('peer', e.type, e.message);
      });
      peer.on('connection', (conn) => this._accept(conn));
      peer.on('disconnected', () => { if (!this.closed) { try { peer.reconnect(); } catch { /* noop */ } } });
      setTimeout(() => { if (!done) { done = true; peer.destroy(); reject(Object.assign(new Error('연결 서버에 접속하지 못했어요.'), { type: 'timeout' })); } }, 15000);
    });
    this._setStatus('host');
  }
  _accept(conn) {
    conn._seen = Date.now();
    if (!this.reapT) {
      this.reapT = setInterval(() => {
        for (const c of [...this.conns.keys()]) if (Date.now() - (c._seen || 0) > 12000) { try { c.close(); } catch { /* noop */ } this._dropConn(c); }
      }, 3000);
    }
    conn.on('data', (m) => { conn._seen = Date.now(); this._hostMsg(conn, m); });
    conn.on('close', () => this._dropConn(conn));
    conn.on('error', () => this._dropConn(conn));
  }
  _dropConn(conn) {
    const uid = this.conns.get(conn);
    this.conns.delete(conn);
    if (uid && ![...this.conns.values()].includes(uid)) {
      const pp = `rooms/${this.code}/players/${uid}`;
      if (getAt(this.tree, split(pp))) this._write([[`${pp}/online`, false], [`${pp}/seen`, Date.now()]]);
    }
  }
  _hostMsg(conn, m) {
    if (!m || typeof m !== 'object') return;
    switch (m.t) {
      case 'hello': {
        this.conns.set(conn, m.uid);
        conn.send({ t: 'snap', tree: this.tree, h: Date.now(), epoch: this.epoch });
        const pp = `rooms/${this.code}/players/${m.uid}`;
        if (getAt(this.tree, split(pp))) this._write([[`${pp}/online`, true], [`${pp}/seen`, Date.now()]]);
        break;
      }
      case 'ops': {
        const ops = (m.ops || []).filter((op) => Array.isArray(op) && typeof op[0] === 'string' && !isSec(op[0]) && op[0].startsWith(`rooms/${this.code}/`));
        if (ops.length) { this._applyOps(ops); this._broadcast({ t: 'ops', ops }); }
        break;
      }
      case 'cas': conn.send({ t: 'casr', id: m.id, ok: this._casLocal(m.path, m.expect, m.value) }); break;
      case 'ping': conn.send({ t: 'pong', c: m.c, h: Date.now() }); break;
      default:
    }
  }
  _broadcast(msg) {
    if (this.role !== 'host') return;
    for (const c of this.conns.keys()) { if (c.open) { try { c.send(msg); } catch { /* noop */ } } }
  }
  /** 방장 강제 종료(강퇴 등) */
  closeUid(uid) {
    for (const [c, u] of this.conns) if (u === uid) { try { c.send({ t: 'kicked' }); setTimeout(() => c.close(), 300); } catch { /* noop */ } }
  }

  // ───────── 네트워크: 참가자 ─────────
  async connect(code, { epochHint = 0 } = {}) {
    this.code = code;
    this.role = 'client';
    if (!this.peer || this.peer.destroyed) {
      this.peer = await new Promise((resolve, reject) => {
        const p = new Peer(undefined, peerOptions());
        let done = false;
        p.on('open', () => { done = true; resolve(p); });
        p.on('error', (e) => { if (!done) { done = true; p.destroy(); reject(e); } });
        setTimeout(() => { if (!done) { done = true; p.destroy(); reject(Object.assign(new Error('연결 서버에 접속하지 못했어요.'), { type: 'timeout' })); } }, 15000);
      });
      this.peer.on('disconnected', () => { if (!this.closed) { try { this.peer.reconnect(); } catch { /* noop */ } } });
    }
    const order = [...new Set([epochHint, epochHint + 1, 0, 1, 2, 3, 4, 5, 6, 7, 8])];
    for (const e of order) {
      const ok = await this._tryEpoch(code, e);
      if (ok) return true;
    }
    throw Object.assign(new Error('방을 찾을 수 없어요. 방 코드를 확인하거나, 방장의 연결 상태를 확인해 주세요.'), { type: 'not-found' });
  }
  _tryEpoch(code, epoch) {
    return new Promise((resolve) => {
      const target = this._peerId(code, epoch);
      let done = false;
      const finish = (ok) => { if (done) return; done = true; this.peer.off('error', onErr); resolve(ok); };
      const onErr = (e) => { if (e.type === 'peer-unavailable' && String(e.message).includes(target)) { try { conn.close(); } catch { /* noop */ } finish(false); } };
      this.peer.on('error', onErr);
      const conn = this.peer.connect(target, { reliable: true, serialization: 'json' });
      conn.on('open', () => {
        conn.send({ t: 'hello', uid: this.uid });
      });
      conn.on('data', (m) => {
        if (m?.t === 'snap' && !done) {
          this.hostConn = conn;
          this.epoch = m.epoch;
          this.tree = m.tree || {};
          this.offset = m.h - Date.now();
          this._notify();
          this._wireHost(conn);
          finish(true);
          if (this.outbox?.length) {
            const box = this.outbox; this.outbox = [];
            for (const msg of box) { this._applyOps(msg.ops); this._send(msg); }
          }
        } else if (done && this.hostConn === conn) { this.lastHostMsg = Date.now(); this._clientMsg(m); }
      });
      setTimeout(() => { if (!done) { try { conn.close(); } catch { /* noop */ } finish(false); } }, 7000);
    });
  }
  _wireHost(conn) {
    this._setStatus('client');
    clearInterval(this.pingT);
    this.lastHostMsg = Date.now();
    const lost = () => {
      if (this.hostConn !== conn) return;
      this.hostConn = null;
      clearInterval(this.pingT);
      try { conn.close(); } catch { /* noop */ }
      this._hostLost();
    };
    // 생존 신호: 2초마다 확인, 8초간 응답이 없으면 끊긴 것으로 판단
    this.pingT = setInterval(() => {
      if (Date.now() - this.lastHostMsg > 8000 || !conn.open) { lost(); return; }
      this._send({ t: 'ping', c: Date.now() });
    }, 2000);
    conn.on('close', lost);
    conn.on('error', lost);
  }
  _clientMsg(m) {
    if (!m || typeof m !== 'object') return;
    switch (m.t) {
      case 'ops': this._applyOps(m.ops || []); break;
      case 'snap': this.tree = m.tree || {}; this._notify(); break;
      case 'casr': { const r = this.pending.get(m.id); if (r) { this.pending.delete(m.id); r(!!m.ok); } break; }
      case 'pong': {
        const rtt = Date.now() - m.c;
        const off = m.h + rtt / 2 - Date.now();
        this.offset = this.offset * 0.7 + off * 0.3;
        break;
      }
      case 'bye': this.byeNext = m.next; break;
      case 'kicked': this.kicked = true; this._setStatus('kicked'); break;
      default:
    }
  }
  _send(msg) {
    if (this.hostConn && this.hostConn.open) {
      try { this.hostConn.send(msg); return; } catch { /* 아래에서 보관 */ }
    }
    // 재연결 중에 보낸 변경 사항은 보관했다가 다시 연결되면 전송
    if (msg.t === 'ops') { this.outbox = this.outbox || []; this.outbox.push(msg); }
  }

  // ───────── 방장 승계 ─────────
  _successor(exclude) {
    const players = getAt(this.tree, split(`rooms/${this.code}/players`)) || {};
    const host = getAt(this.tree, split(`rooms/${this.code}/meta/host`));
    const cands = Object.entries(players)
      .filter(([uid, p]) => !p.bot && uid !== host && !exclude.has(uid) && (p.online || uid === this.uid))
      .sort((a, b) => (a[1].role === b[1].role ? (a[1].seat || 0) - (b[1].seat || 0) : a[1].role === 'player' ? -1 : 1));
    return cands[0]?.[0] || null;
  }
  async _hostLost() {
    if (this.closed || this.kicked) return;
    this._setStatus('reconnecting');
    const exclude = new Set();
    for (let attempt = 0; attempt < 4 && !this.closed; attempt++) {
      const next = this.byeNext && !exclude.has(this.byeNext) ? this.byeNext : this._successor(exclude);
      if (!next || next === this.uid) {
        try { await this.promote(this.epoch + 1); return; } catch (e) { console.warn('promote', e); }
      }
      // 새 방장이 자리를 잡을 때까지 기다리며 접속 시도
      await new Promise((r) => setTimeout(r, 1500));
      for (let k = 0; k < 6 && !this.closed; k++) {
        for (const e of [this.epoch + 1, this.epoch + 2, this.epoch]) {
          if (await this._tryEpoch(this.code, e)) { this.byeNext = null; return; }
        }
        await new Promise((r) => setTimeout(r, 1000));
      }
      if (next) exclude.add(next);
    }
    this._setStatus('lost');
  }
  /** 내가 새 방장이 됨 */
  async promote(epoch) {
    const old = getAt(this.tree, split(`rooms/${this.code}/meta/host`));
    const prev = this.peer;
    this.peer = null;
    try { prev?.destroy(); } catch { /* noop */ }
    await this.host(this.code, { epoch });
    const players = getAt(this.tree, split(`rooms/${this.code}/players`)) || {};
    const ops = [[`rooms/${this.code}/meta/host`, this.uid], [`rooms/${this.code}/meta/epoch`, epoch]];
    for (const [uid, p] of Object.entries(players)) {
      if (p.bot) continue;
      ops.push([`rooms/${this.code}/players/${uid}/online`, uid === this.uid]);
    }
    for (const msg of this.outbox || []) ops.push(...msg.ops);
    this.outbox = [];
    await this._write(ops);
    this.byeNext = null;
    this._setStatus('host', { promoted: true, old });
  }
  /** 방장이 스스로 나갈 때: 다음 방장을 지정하고 종료 */
  async handoff() {
    if (this.role !== 'host' || this.offline) return;
    const next = this._successor(new Set([this.uid]));
    this._broadcast({ t: 'bye', next });
    await new Promise((r) => setTimeout(r, 300));
  }
  close() {
    this.closed = true;
    clearInterval(this.pingT);
    clearInterval(this.reapT);
    try { this.hostConn?.close(); } catch { /* noop */ }
    for (const c of this.conns.keys()) { try { c.close(); } catch { /* noop */ } }
    try { this.peer?.destroy(); } catch { /* noop */ }
    this.peer = null; this.hostConn = null; this.conns.clear();
    this.role = null; this.tree = {}; this.subs.clear();
  }
}
