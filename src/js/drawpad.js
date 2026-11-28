// 프로필 도트 그리기 (16×16)
// 그림 데이터: 256글자 문자열, '0'=빈칸, '1'~'g'=팔레트 1~16번
import { modal } from './ui.js';
import { sfx } from './audio.js';

export const SIZE = 16;
export const PALETTE = [
  '#1a1c2c', '#f4f4f4', '#94b0c2', '#566c86', '#b13e53', '#ef7d57', '#ffcd75', '#f5c7a0',
  '#a0663c', '#a7f070', '#38b764', '#257179', '#73eff7', '#41a6f6', '#3b5dc9', '#5d275d',
];
const CODES = '0123456789abcdefg';
export const EMPTY = '0'.repeat(SIZE * SIZE);
export const validDraw = (d) => typeof d === 'string' && d.length === SIZE * SIZE && /^[0-9a-g]+$/.test(d) && /[1-9a-g]/.test(d);

// 그림 → 이미지 주소 (같은 그림은 한 번만 그림)
const urlCache = new Map();
export function drawURL(d) {
  if (!validDraw(d)) return '';
  if (urlCache.has(d)) return urlCache.get(d);
  const c = document.createElement('canvas');
  c.width = SIZE; c.height = SIZE;
  const g = c.getContext('2d');
  for (let i = 0; i < SIZE * SIZE; i++) {
    const k = CODES.indexOf(d[i]);
    if (k > 0) { g.fillStyle = PALETTE[k - 1]; g.fillRect(i % SIZE, (i / SIZE) | 0, 1, 1); }
  }
  const u = c.toDataURL('image/png');
  if (urlCache.size > 60) urlCache.clear();
  urlCache.set(d, u);
  return u;
}

/** 그림판 열기. onSave(문자열 또는 null=그림 삭제) */
export function openDrawPad(initial, onSave) {
  let cells = (validDraw(initial) ? initial : EMPTY).split('').map((ch) => CODES.indexOf(ch));
  let color = 1, tool = 'pen';
  const undo = [], redo = [];
  const snap = () => { undo.push(cells.slice()); if (undo.length > 60) undo.shift(); redo.length = 0; };

  const m = modal(`
    <h3 class="sec-title">프로필 그리기</h3>
    <div class="dp-wrap">
      <div class="dp-grid" style="--n:${SIZE}">${Array.from({ length: SIZE * SIZE }, (_, i) => `<i data-c="${i}"></i>`).join('')}</div>
      <div class="dp-side">
        <div class="dp-preview"><img alt="미리보기"></div>
        <div class="label center">미리보기</div>
      </div>
    </div>
    <div class="dp-tools">
      <button data-tool="pen" class="on" title="펜">✏️<span>펜</span></button>
      <button data-tool="erase" title="지우개">🧽<span>지우개</span></button>
      <button data-tool="fill" title="채우기">🪣<span>채우기</span></button>
      <button data-do="undo" title="되돌리기">↶<span>되돌리기</span></button>
      <button data-do="redo" title="다시하기">↷<span>다시하기</span></button>
      <button data-do="clear" title="전체 지우기">🗑<span>전체</span></button>
    </div>
    <div class="dp-pal">${PALETTE.map((c, i) => `<button data-col="${i + 1}" style="background:${c}" class="${i === 0 ? 'on' : ''}" aria-label="색 ${i + 1}"></button>`).join('')}</div>
    <div class="row" style="margin-top:14px">
      <button class="btn dark grow" data-do="remove">이모지 쓰기</button>
      <button class="btn grow" data-do="save">저장</button>
    </div>`, { cls: 'dp-modal' });
  const root = m.el;
  const grid = root.querySelector('.dp-grid');
  const cellEls = [...grid.children];
  const img = root.querySelector('.dp-preview img');
  const str = () => cells.map((k) => CODES[k]).join('');
  function paint() {
    cellEls.forEach((el, i) => { el.style.background = cells[i] ? PALETTE[cells[i] - 1] : ''; });
    img.src = drawURL(str()) || '';
  }
  function fill(i, to) {
    const from = cells[i];
    if (from === to) return;
    const st = [i];
    while (st.length) {
      const j = st.pop();
      if (cells[j] !== from) continue;
      cells[j] = to;
      const x = j % SIZE, y = (j / SIZE) | 0;
      if (x > 0) st.push(j - 1); if (x < SIZE - 1) st.push(j + 1);
      if (y > 0) st.push(j - SIZE); if (y < SIZE - 1) st.push(j + SIZE);
    }
  }
  let drawing = false;
  const apply = (i) => {
    if (i < 0 || Number.isNaN(i)) return;
    const v = tool === 'erase' ? 0 : color;
    if (cells[i] === v) return;
    cells[i] = v;
    cellEls[i].style.background = v ? PALETTE[v - 1] : '';
  };
  const cellAt = (e) => {
    const r = grid.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * SIZE);
    const y = Math.floor(((e.clientY - r.top) / r.height) * SIZE);
    return x < 0 || y < 0 || x >= SIZE || y >= SIZE ? -1 : y * SIZE + x;
  };
  grid.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const i = cellAt(e);
    if (i < 0) return;
    snap();
    if (tool === 'fill') { fill(i, color); paint(); sfx.click(); return; }
    drawing = true;
    grid.setPointerCapture(e.pointerId);
    apply(i);
  });
  grid.addEventListener('pointermove', (e) => { if (drawing) apply(cellAt(e)); });
  const end = () => { if (drawing) { drawing = false; img.src = drawURL(str()) || ''; } };
  grid.addEventListener('pointerup', end);
  grid.addEventListener('pointercancel', end);

  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tool]');
    if (t) { tool = t.dataset.tool; root.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('on', b === t)); sfx.click(); }
    const c = e.target.closest('[data-col]');
    if (c) {
      color = +c.dataset.col;
      if (tool === 'erase') { tool = 'pen'; root.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === 'pen')); }
      root.querySelectorAll('[data-col]').forEach((b) => b.classList.toggle('on', b === c));
      sfx.click();
    }
    const d = e.target.closest('[data-do]');
    if (!d) return;
    const k = d.dataset.do;
    if (k === 'undo' && undo.length) { redo.push(cells.slice()); cells = undo.pop(); paint(); }
    if (k === 'redo' && redo.length) { undo.push(cells.slice()); cells = redo.pop(); paint(); }
    if (k === 'clear') { snap(); cells = cells.map(() => 0); paint(); }
    if (k === 'remove') { onSave(null); m.close(); }
    if (k === 'save') {
      const s = str();
      if (!validDraw(s)) { onSave(null); m.close(); return; }
      onSave(s); sfx.submit(); m.close();
    }
  });
  paint();
}
