// 로컬 테스트 모드 저장소: 같은 브라우저의 여러 탭이 localStorage로 실시간 동기화됩니다.
import { safeSS, uidGen } from './util.js';

const KEY = 'hw.localdb.v1';
const split = (p) => String(p).split('/').filter(Boolean);

function getAt(tree, parts) {
  let n = tree;
  for (const k of parts) {
    if (n == null || typeof n !== 'object') return null;
    n = n[k];
  }
  return n === undefined ? null : n;
}
function setAt(tree, parts, val) {
  if (!parts.length) return val ?? {};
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
  // 빈 객체 정리
  for (let i = stack.length - 1; i >= 0; i--) {
    const [p, k] = stack[i];
    if (p[k] && typeof p[k] === 'object' && !Object.keys(p[k]).length) delete p[k];
  }
  return tree;
}
function clean(v) {
  if (v === null || typeof v !== 'object') return v;
  const o = Array.isArray(v) ? {} : {};
  const ents = Array.isArray(v) ? v.map((x, i) => [i, x]) : Object.entries(v);
  for (const [k, x] of ents) {
    if (x === null || x === undefined) continue;
    const c = clean(x);
    if (c && typeof c === 'object' && !Object.keys(c).length) continue;
    o[k] = c;
  }
  return o;
}

let pushLast = 0;
function pushId() {
  let t = Date.now();
  if (t <= pushLast) t = pushLast + 1;
  pushLast = t;
  return t.toString(36).padStart(9, '0') + uidGen(5);
}

export class LocalStore {
  constructor() {
    this.mode = 'local';
    this.subs = new Set();
    this._cache = null;
    this._timer = 0;
    let id = safeSS('hw.localUid');
    if (!id) { id = 'L' + uidGen(14); safeSS('hw.localUid', id); }
    this.uid = id;
    this.presences = new Map();
  }
  async init() {
    addEventListener('storage', (e) => {
      if (e.key === KEY) { this._cache = null; this._notify(); }
    });
    setInterval(() => this._beat(), 2000);
    addEventListener('pagehide', () => {
      for (const p of this.presences.keys()) this._raw((t) => setAt(t, split(p + '/online'), false));
    });
  }
  now() { return Date.now(); }
  _read() {
    if (this._cache) return this._cache;
    try { this._cache = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { this._cache = {}; }
    return this._cache;
  }
  _raw(fn) {
    let t;
    try { t = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { t = {}; }
    const r = fn(t);
    try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* 용량 초과 */ }
    this._cache = t;
    this._notify();
    return r;
  }
  _notify() {
    if (this._timer) return;
    this._timer = setTimeout(() => {
      this._timer = 0;
      const t = this._read();
      for (const s of this.subs) {
        const v = getAt(t, s.parts);
        const j = JSON.stringify(v);
        if (j !== s.last) { s.last = j; try { s.cb(v == null ? null : JSON.parse(j)); } catch (e) { console.error(e); } }
      }
    }, 0);
  }
  on(path, cb) {
    const s = { parts: split(path), cb, last: undefined };
    this.subs.add(s);
    const v = getAt(this._read(), s.parts);
    s.last = JSON.stringify(v);
    queueMicrotask(() => cb(v == null ? null : JSON.parse(s.last)));
    return () => this.subs.delete(s);
  }
  async get(path) {
    this._cache = null;
    const v = getAt(this._read(), split(path));
    return v == null ? null : JSON.parse(JSON.stringify(v));
  }
  async set(path, val) { this._raw((t) => setAt(t, split(path), val)); }
  async update(path, obj) {
    this._raw((t) => {
      for (const [k, v] of Object.entries(obj)) setAt(t, [...split(path), ...split(k)], v);
    });
  }
  async remove(path) { return this.set(path, null); }
  async push(path, val) {
    const k = pushId();
    await this.set(`${path}/${k}`, val);
    return k;
  }
  async tx(path, fn) {
    return this._raw((t) => {
      const parts = split(path);
      const cur = getAt(t, parts);
      const nv = fn(cur == null ? null : JSON.parse(JSON.stringify(cur)));
      if (nv === undefined) return { committed: false, value: cur };
      setAt(t, parts, nv);
      return { committed: true, value: nv };
    });
  }
  presence(path) {
    this.presences.set(path, true);
    this._raw((t) => { setAt(t, split(path + '/online'), true); setAt(t, split(path + '/seen'), Date.now()); });
    return () => this.presences.delete(path);
  }
  _beat() {
    if (!this.presences.size) return;
    this._raw((t) => {
      for (const p of this.presences.keys()) {
        if (getAt(t, split(p)) == null) continue;
        setAt(t, split(p + '/online'), true);
        setAt(t, split(p + '/seen'), Date.now());
      }
    });
  }
  /** 로컬 모드: seen이 6초 넘게 갱신되지 않으면 오프라인 */
  isOnline(p) { return !!(p && p.online && (!p.seen || Date.now() - p.seen < 6500)); }
  onConnected(cb) { cb(true); return () => {}; }
}
