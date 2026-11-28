// 소스 열람 억제: 우클릭·개발자 도구 단축키·드래그 차단, 개발자 도구 감지 시 화면 가림
export function protect() {
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); return false; };
  document.addEventListener('contextmenu', stop, { capture: true });
  document.addEventListener('dragstart', (e) => { if (!(e.target instanceof HTMLInputElement)) stop(e); }, { capture: true });
  document.addEventListener('selectstart', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement)) stop(e);
  }, { capture: true });
  document.addEventListener('keydown', (e) => {
    const k = (e.key || '').toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    if (k === 'f12' ||
      (ctrl && e.shiftKey && ['i', 'j', 'c', 'k', 'e', 'm'].includes(k)) ||
      (ctrl && e.altKey && ['i', 'j', 'c', 'u'].includes(k)) ||
      (ctrl && ['u', 's', 'p'].includes(k))) {
      stop(e);
    }
  }, { capture: true });

  // 데스크톱에서만 창 크기 차이로 도킹된 개발자 도구 감지
  if (matchMedia('(pointer: fine)').matches) {
    let shown = false;
    const veil = document.createElement('div');
    veil.className = 'dev-veil';
    veil.innerHTML = '<div><b>개발자 도구가 감지되었어요</b><p>공정한 게임을 위해 개발자 도구를 닫으면 다시 이용할 수 있어요.</p></div>';
    const check = () => {
      const w = window.outerWidth - window.innerWidth > 220;
      const h = window.outerHeight - window.innerHeight > 260;
      const open = (w || h) && window.outerWidth > 0 && !document.fullscreenElement;
      if (open !== shown) {
        shown = open;
        if (open) document.body.appendChild(veil); else veil.remove();
      }
    };
    setInterval(check, 1200);
    // 디버거 트랩: 개발자 도구가 열려 있을 때만 실행을 멈춤
    setInterval(() => { (function () { return false; }).constructor('debugger')(); }, 2500);
  }
}
