// 히든 워드 관계도 (SVG): 가운데 히든 워드, 점수가 높을수록 가까이
import { esc, fmtScore } from './util.js';

const hex = (cx, cy, r) => {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
};

export function wordMap(center, items) {
  const W = 640, H = 520, cx = W / 2, cy = H / 2;
  const list = items.filter((x) => x.w).slice(0, 24);
  const n = list.length;
  const rMin = 118, rMax = 236;
  let links = '', nodes = '';
  list.forEach((it, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(n, 1) + (i % 2 ? 0.12 : -0.12);
    const rr = rMin + ((100 - it.s) / 100) * (rMax - rMin);
    const x = cx + Math.cos(a) * rr * 1.12, y = cy + Math.sin(a) * rr * 0.86;
    const size = 26 + (it.s / 100) * 16;
    const col = it.s >= 95 ? '#f0526a' : it.near ? '#60a5fa' : it.s >= 90 ? '#f472b6' : it.s >= 70 ? '#fb923c' : it.s >= 40 ? '#34d399' : '#9d97b2';
    const fill = it.s >= 95 ? '#ffe1e6' : it.near ? '#dbeafe' : it.s >= 90 ? '#fce7f3' : it.s >= 70 ? '#ffedd5' : it.s >= 40 ? '#d1fae5' : '#f3f0fa';
    links += `<line class="lk" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" style="stroke:${col};opacity:${(0.25 + it.s / 200).toFixed(2)}"/>`;
    nodes += `<g class="nd" style="animation-delay:${(0.3 + i * 0.07).toFixed(2)}s">
      <polygon points="${hex(x, y, size)}" fill="${fill}" stroke="${col}" stroke-width="3" stroke-linejoin="round"/>
      <text x="${x.toFixed(1)}" y="${(y - 2).toFixed(1)}" text-anchor="middle" font-size="${it.w.length > 3 ? 13 : 15}" style="fill:#2a2340;font-weight:900">${esc(it.w)}</text>
      <text x="${x.toFixed(1)}" y="${(y + 14).toFixed(1)}" text-anchor="middle" font-size="10" style="fill:${col};font-weight:900">${fmtScore(it.s)}%</text>
    </g>`;
  });
  return `<svg class="wordmap" viewBox="0 0 ${W} ${H}" role="img" aria-label="히든 워드 관계도">
    
    <ellipse cx="${cx}" cy="${cy}" rx="${rMax * 1.12}" ry="${rMax * 0.86}" fill="none" stroke="#d9cdf2" stroke-width="2" stroke-dasharray="4 8"/>
    <ellipse cx="${cx}" cy="${cy}" rx="${rMin * 1.12}" ry="${rMin * 0.86}" fill="none" stroke="#d9cdf2" stroke-width="2" stroke-dasharray="4 8"/>
    ${links}
    <g class="nd"><polygon points="${hex(cx, cy, 64)}" fill="#8b7cf6" stroke="#6a57e8" stroke-width="4" stroke-linejoin="round"/>
    <text x="${cx}" y="${cy + 8}" text-anchor="middle" font-size="${center.length > 3 ? 21 : 27}" style="fill:#fff;font-weight:900">${esc(center)}</text></g>
    ${nodes}
  </svg>`;
}
