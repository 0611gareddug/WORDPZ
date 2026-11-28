// UI 공통: 아이콘, 엠블럼, 토스트, 모달, 타이머, 부분 갱신
import { esc, $ } from './util.js';
import { drawURL, validDraw } from './drawpad.js';

export const ICON = {
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/></svg>',
  music: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>',
  unfull: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  voice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
};

/** 엠블럼: 말풍선 속 돋보기와 물음표 */
// 도트 로고: 물음표 말풍선 (픽셀 테마)
const PX_LOGO = [
  '..oooooooooo..',
  '.obbbbbbbbbbo.',
  'obbbbwwwwbbbbo',
  'obbbwwccwwbbbo',
  'obbbccbbwwbbbo',
  'obbbbbbwwcbbbo',
  'obbbbbwwcbbbbo',
  'obbbbbccbbbbbo',
  'obbbbbwwbbbbbo',
  '.obbbbccbbbbo.',
  '..ooobboooooo.',
  '....obo.......',
  '....oo........',
];
const PX_COL = { o: '#1a1c2c', b: '#41a6f6', w: '#f4f4f4', c: '#94b0c2' };
function pixelEmblem(cls) {
  let r = '';
  PX_LOGO.forEach((row, y) => [...row].forEach((ch, x) => { if (PX_COL[ch]) r += `<rect x="${x + 1}" y="${y + 1}" width="1" height="1" fill="${PX_COL[ch]}"/>`; }));
  return `<svg class="${cls}" viewBox="0 0 16 15" shape-rendering="crispEdges" aria-hidden="true">${r}<rect x="13" y="1" width="1" height="1" fill="#ffcd75"/><rect x="14" y="0" width="1" height="1" fill="#ffcd75"/><rect x="0" y="5" width="1" height="1" fill="#a7f070"/><rect x="15" y="9" width="1" height="1" fill="#ef7d57"/></svg>`;
}
export const theme = () => document.documentElement.dataset.theme || 'pixel';
export function emblem(cls = 'emblem') {
  if (theme() === 'pixel') return pixelEmblem(cls);
  return `<svg class="${cls}" viewBox="0 0 120 120" aria-hidden="true">
  <path d="M60 10c29 0 50 18 50 42S89 94 60 94c-5 0-10-.5-14-1.6L24 106l5-20C17 78 10 66 10 52 10 28 31 10 60 10Z" fill="#8b7cf6"/>
  <path d="M60 10c29 0 50 18 50 42 0 6-1.3 11.6-3.7 16.6C99 51 82 38 60 38S21 51 13.7 68.6C11.3 63.6 10 58 10 52 10 28 31 10 60 10Z" fill="#a597ff"/>
  <circle cx="55" cy="50" r="19" fill="#fff"/>
  <circle cx="55" cy="50" r="19" fill="none" stroke="#2a2340" stroke-width="6"/>
  <path d="M69 64l12 12" stroke="#2a2340" stroke-width="8" stroke-linecap="round"/>
  <text x="55" y="58" text-anchor="middle" font-size="24" font-weight="900" fill="#f472b6" font-family="Jua, sans-serif">?</text>
  <circle cx="92" cy="22" r="7" fill="#facc15"/><circle cx="18" cy="30" r="5" fill="#34d399"/><circle cx="100" cy="84" r="5" fill="#f472b6"/>
</svg>`;
}

export function avatar(p, cls = '') {
  if (p?.av === 'draw' && validDraw(p.draw)) {
    return `<div class="av drawn ${cls}" style="--c:${esc(p.col || '#8b7cf6')}"><img src="${drawURL(p.draw)}" alt=""></div>`;
  }
  return `<div class="av ${cls}" style="--c:${esc(p?.col || '#8b7cf6')}"><span>${esc(p?.av && p.av !== 'draw' ? p.av : '🐱')}</span></div>`;
}

// ───────── 부분 갱신 ─────────
const htmlCache = new WeakMap();
export function patch(el, html) {
  if (!el) return false;
  if (htmlCache.get(el) === html) return false;
  htmlCache.set(el, html);
  el.innerHTML = html;
  return true;
}
export function forget(el) { if (el) htmlCache.delete(el); }

// ───────── 토스트 ─────────
export function toast(msg, type = '') {
  let box = $('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, type === 'err' ? 3600 : 2600);
}

// ───────── 모달 ─────────
export function modal(html, { onClose, cls = '' } = {}) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal card deco ${cls}">${html}</div>`;
  const close = () => { bg.remove(); onClose && onClose(); };
  bg.addEventListener('click', (e) => { if (e.target === bg || e.target.closest('[data-close]')) close(); });
  document.body.appendChild(bg);
  return { el: bg.firstElementChild, close };
}
export function confirmBox(text, okLabel = '확인') {
  return new Promise((res) => {
    const m = modal(`<h3>${esc(text)}</h3><div class="row" style="margin-top:16px"><button class="btn ghost grow" data-close>취소</button><button class="btn grow" data-ok>${esc(okLabel)}</button></div>`, { onClose: () => res(false) });
    m.el.querySelector('[data-ok]').onclick = () => { m.el.parentElement.remove(); res(true); };
  });
}

// ───────── 타이머 ─────────
export function timerHtml(deadline, total) {
  return `<div class="timer" data-dl="${deadline}" data-total="${total}"><svg viewBox="0 0 58 58"><circle class="bg" cx="29" cy="29" r="24"/><circle class="fg" cx="29" cy="29" r="24"/></svg><b>--</b></div>`;
}
let nowFn = () => Date.now();
let lastSec = {};
export function initTimers(now, onTick) {
  nowFn = now;
  setInterval(() => {
    const t = nowFn();
    for (const el of document.querySelectorAll('[data-dl]')) {
      const dl = +el.dataset.dl, total = +el.dataset.total || 1;
      const left = Math.max(0, dl - t);
      const sec = Math.ceil(left / 1000);
      const b = el.querySelector('b');
      const txt = sec >= 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : String(sec);
      if (b && b.textContent !== txt) b.textContent = txt;
      el.style.setProperty('--p', Math.min(1, left / total).toFixed(3));
      el.classList.toggle('urgent', sec <= 10);
      const key = el.dataset.dl;
      if (lastSec[key] !== sec) { lastSec[key] = sec; onTick && el.dataset.sound !== '0' && onTick(sec); }
    }
  }, 200);
}

// ───────── 전체 화면 ─────────
export function toggleFullscreen() {
  const d = document;
  const el = d.documentElement;
  if (!d.fullscreenElement && !d.webkitFullscreenElement) {
    (el.requestFullscreen || el.webkitRequestFullscreen || (() => {})).call(el);
  } else {
    (d.exitFullscreen || d.webkitExitFullscreen || (() => {})).call(d);
  }
}
export const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

// ───────── 숫자 카운트업 (새 힌트 점수) ─────────
export function countUp(root = document) {
  for (const el of root.querySelectorAll('.hint.new .s[data-v]:not([data-c])')) {
    el.dataset.c = '1';
    const v = +el.dataset.v, t0 = performance.now(), dur = 900;
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      el.firstChild.nodeValue = (v * e).toFixed(1);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

// ───────── 색종이 (핵심 순간 연출) ─────────
export function confetti(n = 110) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  c.className = 'confetti';
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  document.body.appendChild(c);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  const cols = ['#8b7cf6', '#f472b6', '#34d399', '#fb923c', '#facc15', '#60a5fa'];
  const P = Array.from({ length: n }, () => ({
    x: innerWidth * (0.2 + Math.random() * 0.6), y: innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 15 - 5,
    r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
    w: 6 + Math.random() * 7, h: 9 + Math.random() * 9, c: cols[(Math.random() * cols.length) | 0],
  }));
  const t0 = performance.now();
  const step = (t) => {
    const el = t - t0;
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of P) {
      p.vy += 0.38; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.max(0, 1 - el / 2600);
      g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
    }
    if (el < 2600) requestAnimationFrame(step); else c.remove();
  };
  requestAnimationFrame(step);
}
