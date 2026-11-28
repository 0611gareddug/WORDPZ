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
    const col = it.s >= 95 ? '#d2493d' : it.near ? '#6a8fd1' : it.s >= 80 ? '#d8b45a' : '#8a6d33';
    const fill = it.s >= 95 ? '#3a120e' : it.near ? '#141d30' : '#1c160d';
    links += `<line class="lk" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" style="stroke:${col};opacity:${(0.25 + it.s / 200).toFixed(2)}"/>`;
    nodes += `<g class="nd" style="animation-delay:${(0.3 + i * 0.07).toFixed(2)}s">
      <polygon points="${hex(x, y, size)}" fill="${fill}" stroke="${col}" stroke-width="2"/>
      <text x="${x.toFixed(1)}" y="${(y - 2).toFixed(1)}" text-anchor="middle" font-size="${it.w.length > 3 ? 12 : 14}">${esc(it.w)}</text>
      <text x="${x.toFixed(1)}" y="${(y + 14).toFixed(1)}" text-anchor="middle" font-size="10" style="fill:${col};font-family:Cinzel,serif">${fmtScore(it.s)}%</text>
    </g>`;
  });
  return `<svg class="wordmap" viewBox="0 0 ${W} ${H}" role="img" aria-label="히든 워드 관계도">
    <defs><radialGradient id="wmg"><stop offset="0" stop-color="#4a3a17"/><stop offset="1" stop-color="#1a140a"/></radialGradient></defs>
    <ellipse cx="${cx}" cy="${cy}" rx="${rMax * 1.12}" ry="${rMax * 0.86}" fill="none" stroke="rgba(216,180,90,.12)" stroke-dasharray="3 6"/>
    <ellipse cx="${cx}" cy="${cy}" rx="${rMin * 1.12}" ry="${rMin * 0.86}" fill="none" stroke="rgba(216,180,90,.12)" stroke-dasharray="3 6"/>
    ${links}
    <g class="nd"><polygon points="${hex(cx, cy, 62)}" fill="url(#wmg)" stroke="#f3dc9a" stroke-width="3"/>
    <text x="${cx}" y="${cy + 8}" text-anchor="middle" font-size="${center.length > 3 ? 20 : 26}" style="fill:#f3dc9a">${esc(center)}</text></g>
    ${nodes}
  </svg>`;
}
