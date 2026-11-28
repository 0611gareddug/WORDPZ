// 한국어 명사 사전 + 유사도 채점 엔진
// - 의미 벡터(256차원, int8): 의미적 거리·문맥적 공생
// - 관계 보정표: 부분↔전체, 상위↔하위, 재료, 장소, 용도 관계
import { norm, randInt } from './util.js';

const DIM = 256;
const DATA_VER = 'v4';
const BASE = 'data/';

let words = null;     // string[]
let index = null;     // Map<string, number>
let vec = null;       // Int8Array N*DIM
let inv = null;       // Float32Array 1/norm
let rel = null;       // Set<number>
let common = null;    // Uint8Array: 2=아주 흔한 일상어, 1=흔한 말, 0=드문 말
let hub = null;
let homo = null;
let homoRaw = null;      // Map<단어 번호, [{v: Float32Array(뜻 벡터), h: 쏠림, a: Set(대표 단어)}]> 동음이의어       // Float32Array: 각 단어의 이웃 밀집도 (쏠림 보정용)
const HUB_LAMBDA = 0.5;
let tiers = null;     // {easy:number[], normal:number[], hard:number[]}
let loading = null;

async function fetchCached(name, onProg) {
  const url = `${BASE}${name}?${DATA_VER}`;
  let cache = null;
  try { cache = await caches.open('hw-data-' + DATA_VER); } catch { /* 캐시 불가 */ }
  if (cache) {
    const hit = await cache.match(url);
    if (hit) return hit.arrayBuffer();
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error('데이터를 불러오지 못했습니다: ' + name);
  const total = +res.headers.get('content-length') || 0;
  let buf;
  if (res.body && onProg) {
    const reader = res.body.getReader();
    const chunks = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value); got += value.length;
      onProg(got, total);
    }
    const out = new Uint8Array(got);
    let o = 0;
    for (const c of chunks) { out.set(c, o); o += c.length; }
    buf = out.buffer;
  } else buf = await res.arrayBuffer();
  if (cache) { try { await cache.put(url, new Response(buf.slice(0))); } catch { /* noop */ } }
  return buf;
}

async function gunzip(buf) {
  const ds = new DecompressionStream('gzip');
  const stream = new Blob([buf]).stream().pipeThrough(ds);
  return new Response(stream).arrayBuffer();
}

/** 사전 로드 (진행률 콜백: 0~1) */
export function loadDict(onProgress = () => {}) {
  if (loading) return loading;
  loading = (async () => {
    const parts = { w: 0, v: 0 };
    const report = () => onProgress(Math.min(1, parts.w * 0.06 + parts.v * 0.94));
    const wordsBuf = fetchCached('words.txt', (g, t) => { parts.w = t ? g / t : 0.5; report(); });
    let vecBuf;
    if (typeof DecompressionStream !== 'undefined') {
      vecBuf = fetchCached('vec.bin.gz', (g, t) => { parts.v = t ? g / t : 0.5; report(); }).then(gunzip);
    } else {
      vecBuf = fetchCached('vec.bin', (g, t) => { parts.v = t ? g / t : 0.5; report(); });
    }
    const [wb, vb, rb, tb, hb, cb, hm] = await Promise.all([
      wordsBuf, vecBuf, fetchCached('rel.bin'), fetchCached('tiers.json'), fetchCached('hub.bin'), fetchCached('common.bin'), fetchCached('homonyms.json'),
    ]);
    common = new Uint8Array(cb);
    homoRaw = JSON.parse(new TextDecoder().decode(hm));
    words = new TextDecoder().decode(wb).split('\n');
    index = new Map(words.map((w, i) => [w, i]));
    vec = new Int8Array(vb);
    const N = words.length;
    inv = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      let s = 0;
      const o = i * DIM;
      for (let d = 0; d < DIM; d++) { const x = vec[o + d]; s += x * x; }
      inv[i] = 1 / Math.sqrt(s || 1);
    }
    const r16 = new Uint16Array(rb);
    rel = new Set();
    for (let i = 0; i < r16.length; i += 2) rel.add(r16[i] * 65536 + r16[i + 1]);
    tiers = JSON.parse(new TextDecoder().decode(tb));
    const h16 = new Uint16Array(hb);
    hub = new Float32Array(h16.length);
    for (let i = 0; i < h16.length; i++) hub[i] = h16[i] / 65535;
    homo = new Map();
    for (const [k, senses] of Object.entries(homoRaw)) {
      homo.set(+k, senses.map((s) => {
        const v = new Float32Array(DIM);
        for (const a of s.a) { const o = a * DIM, n = inv[a]; for (let d = 0; d < DIM; d++) v[d] += vec[o + d] * n; }
        let l = 0; for (let d = 0; d < DIM; d++) l += v[d] * v[d];
        l = 1 / Math.sqrt(l || 1); for (let d = 0; d < DIM; d++) v[d] *= l;
        return { v, h: s.h, a: new Set(s.a) };
      }));
    }
    onProgress(1);
    return true;
  })();
  loading.catch(() => { loading = null; });
  return loading;
}

export const dictReady = () => !!words;
export const hasWord = (w) => !!index && index.has(norm(w));
export const wordCount = () => (words ? words.length : 0);

// 순위 → 점수 곡선 (ln(rank) 구간 선형 보간)
// 점수 곡선: 표준점수(z) → 퍼센트. z는 "이 히든 워드 기준으로 평균보다 얼마나 더 가까운가"
//  z≤0 무관(2~8%) · z≈3 약한 관련(~38%) · z≈5 관련(~72%) · z≈7 매우 가까움(~89%)
const ZK = [[-6, 0.2], [-4, 0.8], [-2, 2.6], [0, 8], [2, 22], [3, 38], [4, 57], [5, 72], [6, 82], [7, 89], [8, 93], [10, 96.6], [13, 98.6]];
function zScore(z) {
  if (z <= ZK[0][0]) return ZK[0][1];
  for (let k = 1; k < ZK.length; k++) {
    if (z <= ZK[k][0]) {
      const [x0, y0] = ZK[k - 1]; const [x1, y1] = ZK[k];
      return y0 + ((y1 - y0) * (z - x0)) / (x1 - x0);
    }
  }
  return 98.6;
}
// 가장 가까운 3개는 95% 이상(STOP), 10위까지는 90% 이상 (AI 근접 단어 공개용)
// 순위 보조 곡선: 관련 단어가 30%대로 뚝 떨어지는 절벽을 완만하게 (사전 전체 순위 기준)
const RK = [[1, 99], [10, 88], [30, 80], [100, 70], [300, 57], [1000, 42], [3000, 28], [10000, 14], [38000, 3]].map(([r, v]) => [Math.log(r), v]);
function rankSoft(r) {
  const x = Math.log(Math.max(1, r));
  for (let k = 1; k < RK.length; k++) if (x <= RK[k][0]) { const [x0, y0] = RK[k - 1]; const [x1, y1] = RK[k]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); }
  return 2;
}
const RANK_FLOOR = [0, 97.6, 96.6, 95.6, 94.4, 93.4, 92.6, 91.8, 91.1, 90.5, 90.0, 89.5, 89.0];

/*! javascript-obfuscator:disable */
function simAll(h) {
  const N = words.length;
  const out = new Float32Array(N);
  const ho = h * DIM;
  const hv = new Int32Array(DIM);
  for (let d = 0; d < DIM; d++) hv[d] = vec[ho + d];
  const hn = inv[h];
  for (let i = 0; i < N; i++) {
    const o = i * DIM;
    let s = 0;
    for (let d = 0; d < DIM; d += 4) {
      s += hv[d] * vec[o + d] + hv[d + 1] * vec[o + d + 1] + hv[d + 2] * vec[o + d + 2] + hv[d + 3] * vec[o + d + 3];
    }
    out[i] = s * hn * inv[i];
  }
  return out;
}
/** 실수 벡터(정규화됨)와 전체 단어의 코사인 */
function simVec(v) {
  const N = words.length;
  const out = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const o = i * DIM;
    let s = 0;
    for (let d = 0; d < DIM; d += 4) {
      s += v[d] * vec[o + d] + v[d + 1] * vec[o + d + 1] + v[d + 2] * vec[o + d + 2] + v[d + 3] * vec[o + d + 3];
    }
    out[i] = s * inv[i];
  }
  return out;
}
function dotRow(v, i) {
  const o = i * DIM; let s = 0;
  for (let d = 0; d < DIM; d++) s += v[d] * vec[o + d];
  return s * inv[i];
}
function dotVV(a, b) { let s = 0; for (let d = 0; d < DIM; d++) s += a[d] * b[d]; return s; }
/*! javascript-obfuscator:enable */

const prepCache = new Map();

/** 히든 워드 기준 전체 사전 순위표 준비 */
export function prepare(hidden) {
  const h = norm(hidden);
  if (prepCache.has(h)) return prepCache.get(h);
  const hi = index.get(h);
  if (hi === undefined) return null;
  const N = words.length;
  const allowed = new Uint8Array(N);
  let cnt = 0;
  for (let i = 0; i < N; i++) {
    if (i === hi || words[i].includes(h)) continue; // 히든 워드를 포함한 단어는 힌트 불가
    allowed[i] = 1; cnt++;
  }
  // 히든 워드의 뜻들: 기본 뜻 + (동음이의어라면) 다른 뜻들
  const hSenses = homo.get(hi) || [];
  const views = [{ sims: simAll(hi), base: null }];
  for (const sn of hSenses) views.push({ sims: simVec(sn.v), base: sn });
  const Z = new Float32Array(N).fill(-99);
  for (const vw of views) {
    // 쏠림 보정(CSLS) 후 표준점수
    let sum = 0, sq = 0;
    const adj = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = vw.sims[i] - HUB_LAMBDA * hub[i];
      adj[i] = a;
      if (allowed[i]) { sum += a; sq += a * a; }
    }
    const mu = sum / cnt;
    const sd = Math.sqrt(Math.max(1e-9, sq / cnt - mu * mu));
    for (let i = 0; i < N; i++) {
      if (!allowed[i]) continue;
      const z = (adj[i] - mu) / sd;
      if (z > Z[i]) Z[i] = z;
    }
    // 힌트 쪽 동음이의어: 힌트 단어의 다른 뜻으로도 비교
    const hv = vw.base ? vw.base.v : null;
    for (const [w, senses] of homo) {
      if (!allowed[w]) continue;
      for (const sn of senses) {
        const c = hv ? dotVV(hv, sn.v) : dotRow(sn.v, hi);
        const z = (c - HUB_LAMBDA * sn.h - mu) / sd;
        if (z > Z[w]) Z[w] = z;
      }
    }
  }
  // 뜻을 정의하는 대표 단어는 확실히 가깝게 (예: 히든 '눈' ↔ '겨울', 히든 '겨울' ↔ 힌트 '눈')
  const ANCHOR_Z = 6.8;
  for (const sn of hSenses) for (const a of sn.a) if (allowed[a] && Z[a] < ANCHOR_Z) Z[a] = ANCHOR_Z;
  for (const [w, senses] of homo) {
    if (!allowed[w]) continue;
    for (const sn of senses) if (sn.a.has(hi) && Z[w] < ANCHOR_Z) Z[w] = ANCHOR_Z;
  }
  const order = [];
  for (let i = 0; i < N; i++) if (allowed[i]) order.push(i);
  order.sort((a, b) => Z[b] - Z[a]);
  const rank = new Int32Array(N).fill(0);
  for (let k = 0; k < order.length; k++) rank[order[k]] = k + 1;
  const p = { h, hi, sims: views[0].sims, Z, order, rank };
  if (prepCache.size > 6) prepCache.clear();
  prepCache.set(h, p);
  return p;
}

const relKey = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a);

function scoreIdx(p, i) {
  const r = p.rank[i];
  if (!r) return 0;
  let s = Math.max(zScore(p.Z[i]), rankSoft(r) * 0.95);
  if (r < RANK_FLOOR.length) s = Math.max(s, RANK_FLOOR[r]);
  if (rel.has(relKey(p.hi, i))) {
    // 관계적 구조 보정: 부분↔전체·상하위 관계면 최소 70~85%
    const floor = Math.min(85, 62 + 40 * Math.max(0, p.sims[i] - 0.3));
    if (s < floor) s = floor + (s / 100) * 1.5;
  }
  return Math.round(Math.min(99.9, Math.max(0, s)) * 10) / 10;
}

/** 유사도 점수 0.0~99.9 */
export function score(hidden, hint) {
  const p = prepare(hidden);
  if (!p) return 0;
  const i = index.get(norm(hint));
  if (i === undefined) return 0;
  return scoreIdx(p, i);
}

/**
 * 힌트 검증. 통과하면 null, 아니면 이유 문자열
 */
export function checkHint(hidden, hint, used) {
  const w = norm(hint);
  const h = norm(hidden);
  if (!w) return '힌트를 입력해 주세요.';
  if (!/^[가-힣]+$/.test(w)) return '한글 명사만 입력할 수 있어요.';
  if (!index.has(w)) return '사전에 없는 단어예요. 다른 명사를 입력해 주세요.';
  if (w === h) return '히든 워드 그 자체는 힌트로 쓸 수 없어요.';
  if (w.includes(h)) return '히든 워드가 포함된 단어는 쓸 수 없어요.';
  if (used.has(w)) return '이미 사용한 힌트예요.';
  return null;
}

/** 95% 미만 중 가장 비슷한 단어 (사용된 단어 제외) */
export function nearest(hidden, used) {
  const p = prepare(hidden);
  if (!p) return null;
  // 시간 초과·힌트 소진 시 AI가 공개하는 단어: 반드시 90% 이상 95% 미만
  // 1) 자주 쓰는 단어 → 2) 그 구간의 아무 단어 → 3) 구간에 없으면 95% 미만 중 최고점
  let best = null, anyIn = null;
  for (const i of p.order) {
    const w = words[i];
    if (used.has(w) || w.length < 2) continue;
    const s = scoreIdx(p, i);
    if (s >= 95) continue;
    if (s < 90) { if (!best) best = { w, s }; break; }
    if (common[i] >= 1) return { w, s };
    if (!anyIn) anyIn = { w, s };
  }
  return anyIn || best;
}

/** 봉투 생성: 난이도 티어에서 서로 너무 비슷하지 않은 명사 5개 */
export function makeEnvelope(tier = 'normal') {
  const pool = tiers[tier] || tiers.normal;
  const picked = [];
  let guard = 0;
  while (picked.length < 5 && guard++ < 500) {
    const i = pool[randInt(pool.length)];
    const w = words[i];
    if (picked.some((j) => words[j].includes(w) || w.includes(words[j]))) continue;
    if (picked.some((j) => cos(i, j) > 0.58)) continue;
    picked.push(i);
  }
  return picked.map((i) => words[i]);
}

function cos(a, b) {
  let s = 0;
  const oa = a * DIM, ob = b * DIM;
  for (let d = 0; d < DIM; d++) s += vec[oa + d] * vec[ob + d];
  return s * inv[a] * inv[b];
}

/** 자동완성용: 접두어로 시작하는 단어 (최대 n개) */
export function suggest(prefix, n = 6) {
  const p = norm(prefix);
  if (!p || !words) return [];
  const out = [];
  for (const w of words) {
    if (w.startsWith(p)) { out.push(w); if (out.length >= n) break; }
  }
  return out;
}

/** 히든 워드와 가장 가까운 단어 n개 (튜토리얼·테스트용) */
export function topWords(hidden, n = 5) {
  const p = prepare(hidden);
  return p ? p.order.slice(0, n).map((i) => words[i]) : [];
}

// ───────── AI 플레이어용 보조 함수 ─────────
export const wordIndex = (w) => (index ? index.get(norm(w)) : undefined);
export const wordAt = (i) => words[i];
/** 쏠림 보정된 유사도 (a 기준 b) */
export const adjSim = (a, b) => cos(a, b) - HUB_LAMBDA * hub[b];
/** 단어 i와 가장 가까운 단어 k개 (보정 유사도 기준) */
export function neighborIdx(i, k = 50) {
  const s = simAll(i);
  const out = [];
  for (let j = 0; j < s.length; j++) if (j !== i) out.push([j, s[j] - HUB_LAMBDA * hub[j]]);
  out.sort((x, y) => y[1] - x[1]);
  return out.slice(0, k).map((x) => x[0]);
}
/** 봉투 난이도별 후보 단어 */
export const tierPool = (diff) => (tiers[diff] || tiers.normal).slice();
/** 히든 워드 기준 순위 구간 [lo, hi)의 단어 (점수 포함) */
export function bandWords(hidden, lo, hi) {
  const p = prepare(hidden);
  if (!p) return [];
  return p.order.slice(lo, hi).map((i) => ({ w: words[i], i, s: scoreIdx(p, i) }));
}
const BOT_BAN = /섹스|강간|성폭|매춘|포르노|음란|성기|창녀|자살|병신|지랄|새끼|씨발|좆|보지|자지|오줌|똥|시체|시신|살인|마약|변태|정액|자위|년놈|미친/;
/** 자주 쓰는 단어(사전 앞쪽 maxIdx개) 사이에서의 순위 구간 [lo, hi) — AI 힌트용 */
export function bandCommon(hidden, lo, hi, minLevel = 2) {
  const p = prepare(hidden);
  if (!p) return [];
  const out = [];
  let pos = 0;
  for (const i of p.order) {
    if (common[i] < minLevel || words[i].length < 2 || BOT_BAN.test(words[i])) continue;
    if (pos >= lo && pos < hi) out.push({ w: words[i], i, s: scoreIdx(p, i) });
    pos++;
    if (pos >= hi) break;
  }
  return out;
}
