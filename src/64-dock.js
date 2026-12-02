/* ---------- Version 22: keeping the tab bar on the part of the screen that can be seen ---------- */
// The page can be drawn in a frame that is taller than what the phone shows (the host app's own header pushes the
// frame down), and on iOS a closed keyboard can leave the visual viewport shifted. Either way "the bottom of the
// frame" is below the screen, and a bar fixed there cannot be tapped. So the visible bottom is measured two ways,
// and everything docked to the bottom (the bar, the Today pill, toasts, sheets, live mode) is lifted by the difference.
// How far the bottom of the frame is below the last visible pixel. Pure, so it can be tested with plain numbers:
//   innerHeight: the frame's own height; vvTop + vvHeight: the visual viewport's bottom edge;
//   ioBottom: the bottom of the part of a full-frame sentinel that is really on screen (it sees through parent frames).
function dockOffset(m) {
  const h = Number(m && m.innerHeight); if (!(h > 0)) return 0;
  const seen = [];
  if (isFinite(m.vvTop) && isFinite(m.vvHeight) && m.vvHeight > 0) seen.push(Number(m.vvTop) + Number(m.vvHeight));
  if (isFinite(m.ioBottom) && m.ioBottom > 0) seen.push(Number(m.ioBottom));
  const bottom = seen.length ? Math.min.apply(null, seen) : h;
  return Math.max(0, Math.round(h - Math.min(bottom, h)));
}
const dock = { io: null, ioBottom: NaN, lift: 0, t: [] };
const dockField = () => { const a = document.activeElement; return !!(a && a.matches && a.matches('input:not([type=file]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]), textarea, select')); };
function dockNow() {
  const vv = window.visualViewport, lift = dockOffset({ innerHeight: window.innerHeight, vvTop: vv ? vv.offsetTop : NaN, vvHeight: vv ? vv.height : NaN, ioBottom: dock.ioBottom }), root = document.documentElement;
  // with the keyboard up the bar would ride on top of it, over what is being typed: it steps aside until the keyboard goes
  root.classList.toggle('kbd', lift > 120 && dockField());
  if (lift === dock.lift) return;
  dock.lift = lift; root.style.setProperty('--lift', lift + 'px');
}
// The sentinel is asked again: an IntersectionObserver only speaks when a threshold is crossed.
function dockLook() {
  const s = document.getElementById('dockSentinel');
  if (dock.io && s) { dock.io.unobserve(s); dock.io.observe(s); }
  dockNow();
}
// After the keyboard closes iOS can leave the visual viewport offset. A scroll to where the page already is makes it
// settle. Looked at a few times over two seconds, because the keyboard takes its time to leave.
function dockSettle() {
  dock.t.forEach(clearTimeout);
  dock.t = [60, 250, 500, 900, 1400, 2000].map(ms => setTimeout(() => {
    const vv = window.visualViewport;
    if (vv && vv.offsetTop > 0 && !dockField()) window.scrollTo(window.scrollX, window.scrollY);
    dockLook();
  }, ms));
}
function dockStart() {
  const s = document.getElementById('dockSentinel');
  if (s && window.IntersectionObserver) {
    const steps = []; for (let i = 0; i <= 100; i++) steps.push(i / 100);
    dock.io = new IntersectionObserver(es => { const e = es[es.length - 1]; dock.ioBottom = e && e.isIntersecting && e.intersectionRect.height > 0 ? e.intersectionRect.bottom : NaN; dockNow(); }, { threshold: steps });
    dock.io.observe(s);
  }
  ['scroll', 'resize', 'orientationchange', 'pageshow'].forEach(ev => window.addEventListener(ev, dockLook, { passive: true }));
  if (window.visualViewport) ['resize', 'scroll'].forEach(ev => window.visualViewport.addEventListener(ev, dockLook, { passive: true }));
  document.addEventListener('focusin', dockLook);
  document.addEventListener('focusout', () => { dockLook(); dockSettle(); });
  // a sheet opening or closing: the two overlay roots and live mode change their hidden attribute
  if (window.MutationObserver) ['ov', 'gd', 'wm'].forEach(id => { const el = document.getElementById(id); if (el) new MutationObserver(() => { dockLook(); setTimeout(dockLook, 300); }).observe(el, { attributes: true, attributeFilter: ['hidden'] }); });
  dockNow(); dockSettle();
}
/* --- where the bar sits: at the bottom, or (a way out if the bottom ever misbehaves) under the header --- */
const tabPos = () => (lsGet('ml.tabpos', 'bottom') === 'top' ? 'top' : 'bottom'); // kept on this device only
function tabPosApply() {
  const top = tabPos() === 'top', nav = $('#tabs'), root = document.documentElement, head = document.querySelector('header.navbar'), toast = $('#toast');
  root.classList.toggle('tabtop', top);
  if (top && head && nav.previousElementSibling !== head) head.insertAdjacentElement('afterend', nav);
  if (!top && toast && nav.nextElementSibling !== toast) toast.insertAdjacentElement('beforebegin', nav);
  if (top) nav.classList.remove('mini');
}
function tabPosHTML() {
  const cur = tabPos();
  return '<section class="card stack" id="tabPosCard"><h3>Tab bar position</h3><div class="seg" role="group" aria-label="Tab bar position">' +
    [['bottom', 'Bottom (default)'], ['top', 'Top']].map(o => '<button type="button" data-a="tabpos" data-v="' + o[0] + '" class="' + (cur === o[0] ? 'on' : '') + '" aria-pressed="' + (cur === o[0]) + '">' + o[1] + '</button>').join('') + '</div>' +
    '<p class="tiny muted">If the bar at the bottom is ever cut off or hard to reach, Top puts it under the title. Saved on this phone only.</p></section>';
}
ACT.tabpos = el => { const v = el.dataset.v === 'top' ? 'top' : 'bottom'; lsSet('ml.tabpos', v); tabPosApply(); render('[data-a="tabpos"][data-v="' + v + '"]'); dockLook(); };
