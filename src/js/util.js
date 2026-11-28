// 공통 유틸리티
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** 띄어쓰기·공백 제거 정규화 */
export const norm = (s) => String(s ?? '').normalize('NFC').replace(/\s+/g, '').trim();
export const isHangulWord = (s) => /^[가-힣]{1,12}$/.test(s);

export function randInt(n) {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] % n;
}
export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function uidGen(len = 20) {
  const c = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < len; i++) s += c[randInt(c.length)];
  return s;
}
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function roomCodeGen() {
  let s = '';
  for (let i = 0; i < 6; i++) s += CODE_CHARS[randInt(CODE_CHARS.length)];
  return s;
}
export const validCode = (c) => /^[A-HJ-NP-Z2-9]{6}$/.test(c);

export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}
export const wordHash = (code, uid, round, word) => sha256(`hw|${code}|${uid}|${round}|${norm(word)}`);

export const fmtScore = (s) => (Math.round(s * 10) / 10).toFixed(1).padStart(4, '0');

export function safeLS(key, val) {
  try {
    if (val === undefined) return JSON.parse(localStorage.getItem(key) ?? 'null');
    if (val === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(val));
  } catch { return null; }
  return val;
}
export function safeSS(key, val) {
  try {
    if (val === undefined) return sessionStorage.getItem(key);
    if (val === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, val);
  } catch { return null; }
  return val;
}

export const isTouch = () => matchMedia('(pointer: coarse)').matches;
export const isMobile = () => isTouch() || innerWidth < 760;

export function vibrate(p) {
  try { if (navigator.vibrate) navigator.vibrate(p); } catch { /* noop */ }
}

/** 객체 맵 → 배열 (Firebase는 배열을 객체로 저장할 수 있음) */
export const vals = (o) => (o ? (Array.isArray(o) ? o.filter((x) => x != null) : Object.values(o)) : []);
