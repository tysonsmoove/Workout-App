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
const dock = { io: null, ioBottom: NaN, lift: 0, klift: 0, down: false, pend: false, tap: false, upAt: 0, tapOpen: false, chatEnd: false, t: [] };
// Version 27: a text field with focus means the keyboard is up, whatever the viewport says. In the Claude app the whole
// frame shrinks for the keyboard (the visual viewport never looks shorter than the frame), so measuring alone missed it
// and the bar sat between the text box and the keyboard. Now focus alone hides the bar, and the bar's own lift (--lift)
// is left as it was while typing: only what must ride on the keyboard's edge (the composer, a sheet, live mode, a
// toast) follows it, through --klift. Pickers (date, time, a select) bring no keyboard and leave the bar alone.
const KBD_TYPES = ['', 'text', 'search', 'email', 'url', 'tel', 'password', 'number'];
const isField = el => !!(el && el.matches && (el.matches('textarea, [contenteditable=""], [contenteditable="true"]') || (el.tagName === 'INPUT' && KBD_TYPES.includes(String(el.getAttribute('type') || '').toLowerCase()))));
const dockField = () => isField(document.activeElement);
function dockNow() {
  const vv = window.visualViewport, lift = dockOffset({ innerHeight: window.innerHeight, vvTop: vv ? vv.offsetTop : NaN, vvHeight: vv ? vv.height : NaN, ioBottom: dock.ioBottom }), root = document.documentElement, typing = !!(dockField() || ((dock.down || dock.tap) && root.classList.contains('kbd'))); // held while a finger is down
  // Version 45 (CS3): the keyboard goes, the bar and the suggestions come back and the page gets taller: a chat that was
  // at its end stays there (measured before anything changes, scrolled once everything has). Behind an open sheet (a note
  // being written in "What the coach knows") the page keeps still: measured as the keyboard comes, back at its end when the sheet goes.
  const kbd = root.classList.contains('kbd'), moves = lift !== dock.lift, turn = state.ov ? !kbd && (typing || moves) : !typing && (kbd || moves);
  const chatEnd = !!$('#coachChat') && !chatSheetOpen() && (dock.chatEnd || (turn && chatNearEnd()));
  dock.chatEnd = chatEnd && (!!state.ov || typing);
  root.classList.toggle('kbd', typing);
  if (typing) { if (lift !== dock.klift) { dock.klift = lift; root.style.setProperty('--klift', lift + 'px'); } return; } // the bar's math waits
  if (dock.klift) { dock.klift = 0; root.style.setProperty('--klift', '0px'); }
  if (lift !== dock.lift) { dock.lift = lift; root.style.setProperty('--lift', lift + 'px'); }
  if (chatEnd && !state.ov) chatScroll();
}
// While the keyboard comes up (it takes a moment, and the frame may shrink as it does), the chat keeps its newest message
// just above the text box.
function dockChatKeep() {
  const a = document.activeElement; if (!a || a.id !== 'chatText') return;
  dock.chatEnd = false; // the chat follows its own text box from here
  [0, 120, 320, 650].forEach(ms => setTimeout(() => { if (document.activeElement === a) chatScroll(); }, ms));
}
// The sentinel is asked again: an IntersectionObserver only speaks when a threshold is crossed.
function dockLook() {
  dockReask(true);
  dockNow();
}
// Version 43: the sentinel asked again, and the bar too unless its own observer is the one asking (that would never stop
// while it is clipped); each answers with a fresh entry
function dockReask(bar) {
  const s = document.getElementById('dockSentinel'), nav = bar && document.getElementById('tabs');
  if (dock.io && s) { dock.io.unobserve(s); dock.io.observe(s); }
  if (dock.barIo && nav) { dock.barIo.unobserve(nav); dock.barIo.observe(nav); }
}
// Version 43: the bar is meant to be on screen: at the bottom, no keyboard, not stepped aside for a sheet or live mode
function dockBarShown() {
  const nav = document.getElementById('tabs'), root = document.documentElement; if (!nav) return false;
  const cs = getComputedStyle(nav), r = nav.getBoundingClientRect();
  return !root.classList.contains('tabtop') && !root.classList.contains('kbd') && cs.display !== 'none' && cs.visibility !== 'hidden' && r.height > 0;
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
    // Version 43: the bar itself is watched too. A host can move a frame that is taller than the screen without the
    // sentinel's share on screen crossing a threshold (it slides, the share stays the same) and without any event in the
    // frame, so the sentinel said nothing and the bar stayed where the old measure put it, below (or above) the screen.
    // The bar is small, so any clipping of it crosses one of its thresholds at once, and the sentinel is asked again.
    const bar = document.getElementById('tabs');
    if (bar) { dock.barIo = new IntersectionObserver(es => { const e = es[es.length - 1]; if (e && e.intersectionRatio < 0.99 && dockBarShown()) { dockReask(false); dockNow(); } }, { threshold: [0, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99, 1] }); dock.barIo.observe(bar); }
  }
  ['scroll', 'resize', 'orientationchange', 'pageshow'].forEach(ev => window.addEventListener(ev, dockLook, { passive: true }));
  if (window.visualViewport) ['resize', 'scroll'].forEach(ev => window.visualViewport.addEventListener(ev, dockLook, { passive: true }));
  document.addEventListener('focusin', () => { dockLook(); dockChatKeep(); });
  // Focus moving straight from one text field to the next leaves the keyboard up: the bar stays hidden (no flash), and
  // focusin on the new field looks again. A tap on a button while typing blurs the field on the way down: the layout
  // waits for the finger to lift (and the tap to land), so the button is still under it when the click is decided.
  const blurDone = () => { dockLook(); dockSettle(); };
  document.addEventListener('pointerdown', () => { dock.down = true; }, true);
  const up = e => { if (e && e.type === 'pointerup' && e.pointerType !== 'mouse') { dock.upAt = Date.now(); dock.tapOpen = true; } /* a finger or a pen; its click is still to come */ if (!dock.down) return; dock.down = false; if (dock.pend) { dock.pend = false; setTimeout(blurDone, 0); } }; // after the click lands
  document.addEventListener('pointerup', up, true); document.addEventListener('pointercancel', up, true);
  // Version 43 (V43-13): a finger's tap sends its mouse events after the finger lifts (pointerup, then mousedown, where the
  // field lets go, mouseup, click), so the hold above never saw it: the layout changed between mousedown and the click,
  // and in Top mode the coach's pin moved out from under the finger. A field let go of just after a finger lifted waits
  // for that tap's click (or 400 ms, if none comes) the same way.
  // Version 43 (V43-15): only while that tap's click is still to come. A field let go of after the click (Send clears and
  // redraws the text box as its click runs) is not waiting for anything: held, the bar came back 400 ms later, after the
  // chat had scrolled to its end, so a coach's reply that landed next was not near the end and did not scroll into view.
  document.addEventListener('click', () => { dock.tapOpen = false; }, true);
  const tapDone = () => { if (!dock.tap) return; dock.tap = false; document.removeEventListener('click', tapDone, true); setTimeout(blurDone, 0); };
  document.addEventListener('focusout', e => {
    if (isField(e.relatedTarget)) return;
    if (dock.down && isField(e.target)) dock.pend = true;
    else if (isField(e.target) && dock.tapOpen && Date.now() - (dock.upAt || 0) < 600) { if (!dock.tap) { dock.tap = true; document.addEventListener('click', tapDone, true); setTimeout(tapDone, 400); } }
    else blurDone();
  });
  window.addEventListener('resize', dockChatKeep, { passive: true });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', dockChatKeep, { passive: true });
  // a sheet opening or closing: the two overlay roots and live mode change their hidden attribute
  if (window.MutationObserver) ['ov', 'gd', 'wm'].forEach(id => { const el = document.getElementById(id); if (el) new MutationObserver(() => { dockLook(); setTimeout(dockLook, 300); }).observe(el, { attributes: true, attributeFilter: ['hidden'] }); });
  // Version 32: coming back from another app. In the iPhone Claude app that fires visibilitychange (and window focus),
  // not pageshow, and the sentinel's observer says nothing while the page is hidden, so the bar kept the lift it had
  // before and sat below the screen. Coming back now measures again at once, and once a second for five seconds.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') dockWake(); });
  window.addEventListener('focus', dockWake);
  dock.guard = setInterval(dockGuard, 250);
  dockNow(); dockSettle();
}
function dockWake() {
  dockLook(); dockSettle(); clearInterval(dock.wake); let n = 0;
  dock.wake = setInterval(() => { dockLook(); if (++n >= 5) { clearInterval(dock.wake); dock.wake = 0; } }, 1000);
}
// The bottom of what can be seen right now: the frame, the visual viewport and the sentinel, whichever is highest.
function dockSeen() {
  const vv = window.visualViewport, h = window.innerHeight, seen = [h];
  if (vv && vv.height > 0 && isFinite(vv.offsetTop)) seen.push(Number(vv.offsetTop) + Number(vv.height));
  if (dock.ioBottom > 0) seen.push(dock.ioBottom);
  return Math.round(Math.min.apply(null, seen));
}
// The safety net: if the bar's bottom edge has sat below the visible bottom for more than a second, whatever the reason
// (an event that never came, a lift left over from before), the lift is worked out again from scratch and the sentinel
// is asked again. The bar is never left there. It also keeps the "Bar check" line in Me up to date.
// Version 43: every tick also asks the sentinel again (an observer asked again always answers with a fresh entry), so a
// measure the frame was never told is out of date lasts at most one tick: the guard used to check the bar against the
// same old measure that had put it there, and found nothing wrong.
function dockGuard() {
  if (document.visibilityState === 'hidden') { dock.over = 0; return; }
  dockReask(true);
  const nav = document.getElementById('tabs'), seen = dockSeen(), line = document.getElementById('barCheck');
  if (line) { const t = 'Bar check: frame ' + window.innerHeight + ', visible ' + seen + ', lift ' + dock.lift + (dock.fixes ? ', fixed ' + dock.fixes + (dock.fixes === 1 ? ' time' : ' times') : ''); if (line.textContent !== t) line.textContent = t; }
  const r = nav && nav.getBoundingClientRect();
  if (!dockBarShown() || r.bottom <= seen + 1) { dock.over = 0; return; } // a clip no lift can cure (the host cuts the frame at the side) is left alone
  if (!dock.over) { dock.over = Date.now(); return; }
  if (Date.now() - dock.over < 1000) return;
  dock.over = 0; dock.fixes = (dock.fixes || 0) + 1;
  dock.lift = NaN; dock.ioBottom = NaN; // forget what was measured before; the sentinel answers again as soon as it is re-observed
  dockLook();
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
    '<p class="tiny muted">If the bar at the bottom is ever cut off or hard to reach, Top puts it under the title. Saved on this phone only. The coach can move it too.</p>' +
    '<p class="tiny muted" id="barCheck">Bar check: frame ' + window.innerHeight + ', visible ' + dockSeen() + ', lift ' + dock.lift + '</p></section>';
}
ACT.tabpos = el => { const v = el.dataset.v === 'top' ? 'top' : 'bottom'; lsSet('ml.tabpos', v); tabPosApply(); render('[data-a="tabpos"][data-v="' + v + '"]'); dockLook(); };
