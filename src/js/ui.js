// UI 공통: 아이콘, 엠블럼, 토스트, 모달, 타이머, 부분 갱신
import { esc, $ } from './util.js';

export const ICON = {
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

/** 오리지널 엠블럼: 마름모 프레임 + 봉인된 열쇠 구멍 */
export function emblem(cls = 'emblem') {
  return `<svg class="${cls}" viewBox="0 0 120 120" aria-hidden="true">
  <defs><linearGradient id="eg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7e3a3"/><stop offset=".45" stop-color="#d8b45a"/><stop offset=".7" stop-color="#9c7a2c"/><stop offset="1" stop-color="#e9cd7e"/></linearGradient></defs>
  <g fill="none" stroke="url(#eg)">
    <path d="M60 4 116 60 60 116 4 60Z" stroke-width="2.5"/>
    <path d="M60 14 106 60 60 106 14 60Z" stroke-width="1" opacity=".6"/>
    <path d="M60 4v10M60 106v10M4 60h10M106 60h10" stroke-width="1.5"/>
  </g>
  <circle cx="60" cy="60" r="27" fill="#16110a" stroke="url(#eg)" stroke-width="2"/>
  <path d="M60 44a8 8 0 0 1 4.6 14.5L68 76H52l3.4-17.5A8 8 0 0 1 60 44Z" fill="url(#eg)"/>
  <circle cx="60" cy="60" r="33" fill="none" stroke="url(#eg)" stroke-width=".8" stroke-dasharray="2 4" opacity=".7"/>
</svg>`;
}

export function avatar(p, cls = '') {
  return `<div class="av ${cls}" style="--c:${esc(p?.col || '#d8b45a')}"><span>${esc(p?.av || '♦')}</span></div>`;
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
