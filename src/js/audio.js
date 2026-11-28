// Web Audio 합성 효과음 + 생성형 배경음악 (외부 음원 없음)
import { safeLS } from './util.js';

let ctx = null, master = null, sfxBus = null, bgmBus = null;
const pref = safeLS('hw.audio') || { sfx: true, bgm: true };
let bgmTimer = 0, bgmMood = 'calm', bgmStep = 0, bgmNext = 0;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = pref.sfx ? 0.7 : 0; sfxBus.connect(comp);
  bgmBus = ctx.createGain(); bgmBus.gain.value = pref.bgm ? 0.22 : 0; bgmBus.connect(comp);
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
  if (pref.bgm) startBgm();
}
export const audioPref = () => ({ ...pref });
export function setAudio(kind, on) {
  pref[kind] = on; safeLS('hw.audio', pref);
  ensure();
  if (!ctx) return;
  const t = ctx.currentTime;
  if (kind === 'sfx') sfxBus.gain.setTargetAtTime(on ? 0.7 : 0, t, 0.05);
  if (kind === 'bgm') { bgmBus.gain.setTargetAtTime(on ? 0.22 : 0, t, 0.3); if (on) startBgm(); }
}

function tone(freq, dur, { type = 'sine', vol = 0.3, at = 0, attack = 0.005, slide = 0, bus = sfxBus, filter = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o;
  if (filter) {
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter;
    o.connect(f); node = f;
  }
  node.connect(g); g.connect(bus);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, { vol = 0.2, at = 0, hp = 800, lp = 6000 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const len = Math.floor(ctx.sampleRate * dur);
  const b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ctx.createBufferSource(); s.buffer = b;
  const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp;
  const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp;
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(h); h.connect(l); l.connect(g); g.connect(sfxBus);
  s.start(t);
}

const N = (m) => 440 * 2 ** ((m - 69) / 12);

export const sfx = {
  click() { ensure(); tone(1400, 0.05, { type: 'triangle', vol: 0.12 }); },
  tick() { ensure(); tone(1900, 0.04, { type: 'square', vol: 0.05, filter: 3000 }); },
  tickUrgent() { ensure(); tone(880, 0.09, { type: 'square', vol: 0.09, filter: 2500 }); },
  paper() { ensure(); noise(0.35, { vol: 0.25, hp: 1200, lp: 7000 }); },
  submit() { ensure(); tone(N(84), 0.25, { type: 'sine', vol: 0.18 }); tone(N(91), 0.35, { type: 'sine', vol: 0.12, at: 0.06 }); },
  score(s) {
    ensure();
    const base = 300 + s * 9;
    tone(base, 0.18, { type: 'triangle', vol: 0.15, slide: 1.25 });
    if (s >= 80) tone(base * 1.5, 0.3, { type: 'sine', vol: 0.1, at: 0.08 });
  },
  stop() {
    ensure();
    tone(N(45), 1.2, { type: 'sawtooth', vol: 0.3, filter: 900, slide: 0.5 });
    tone(N(57), 0.5, { type: 'square', vol: 0.18, filter: 1600 });
    tone(N(58), 0.5, { type: 'square', vol: 0.18, filter: 1600, at: 0.18 });
    noise(0.6, { vol: 0.3, hp: 60, lp: 500 });
  },
  correct() { ensure(); [72, 76, 79, 84].forEach((m, i) => tone(N(m), 0.4, { type: 'triangle', vol: 0.16, at: i * 0.08 })); },
  wrong() { ensure(); tone(N(50), 0.45, { type: 'sawtooth', vol: 0.14, filter: 700, slide: 0.8 }); },
  reveal() {
    ensure();
    noise(1.2, { vol: 0.12, hp: 3000, lp: 12000 });
    [60, 67, 72, 76, 79].forEach((m, i) => tone(N(m), 1.4, { type: 'sine', vol: 0.09, at: i * 0.07, attack: 0.05 }));
  },
  flip() { ensure(); noise(0.12, { vol: 0.18, hp: 2000 }); tone(600, 0.08, { type: 'triangle', vol: 0.08, slide: 1.6 }); },
  fanfare() {
    ensure();
    [[60, 0], [64, 0.12], [67, 0.24], [72, 0.36], [67, 0.6], [72, 0.72]].forEach(([m, at]) => {
      tone(N(m), 0.5, { type: 'sawtooth', vol: 0.1, at, filter: 2600 });
      tone(N(m - 12), 0.5, { type: 'triangle', vol: 0.12, at });
    });
  },
  error() { ensure(); tone(220, 0.15, { type: 'square', vol: 0.08, filter: 1200 }); tone(180, 0.2, { type: 'square', vol: 0.08, filter: 1200, at: 0.1 }); },
  join() { ensure(); tone(N(79), 0.2, { vol: 0.1 }); tone(N(86), 0.25, { vol: 0.08, at: 0.08 }); },
};

// ───────── 배경음악: 단조 패드 + 저음 펄스 + 아르페지오 ─────────
const PROG = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]]; // Am F G E
export function setBgmMood(m) { bgmMood = m; }
function startBgm() {
  if (!ctx || bgmTimer) return;
  bgmNext = ctx.currentTime + 0.1;
  bgmTimer = setInterval(scheduleBgm, 120);
}
function scheduleBgm() {
  if (!ctx || !pref.bgm) return;
  const tense = bgmMood === 'tense';
  const beat = tense ? 0.32 : 0.5;
  while (bgmNext < ctx.currentTime + 0.6) {
    const t = bgmNext - ctx.currentTime;
    const bar = Math.floor(bgmStep / 8) % PROG.length;
    const chord = PROG[bar];
    const s = bgmStep % 8;
    if (s === 0) {
      for (const m of chord) tone(N(m - 12), beat * 8, { type: 'sine', vol: 0.05, at: t, attack: 0.8, bus: bgmBus });
      tone(N(chord[0] - 24), beat * 8, { type: 'triangle', vol: 0.07, at: t, attack: 0.4, bus: bgmBus, filter: 400 });
    }
    if (tense || s % 2 === 0) tone(N(chord[0] - 24), beat * 0.6, { type: 'sine', vol: tense ? 0.09 : 0.05, at: t, bus: bgmBus });
    if (s % 2 === 1 || tense) {
      const m = chord[(s * 3 + bar) % 3] + 12 + (s > 5 ? 12 : 0);
      tone(N(m), beat * 0.9, { type: 'triangle', vol: tense ? 0.025 : 0.03, at: t, bus: bgmBus, filter: 2200 });
    }
    bgmStep++;
    bgmNext += beat;
  }
}
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend(); else ctx.resume();
});
