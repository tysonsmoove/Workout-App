/* ---------- Version 37: live workout buttons keep working after leaving the app, and a way out if anything breaks ---------- */
// What happened (Dec 3): in live mode, after ten minutes in another app, only ✕ in the top bar answered. Nothing in the
// screen's body did (the warm-up stepper, Log Warm-Up, Skip, then Leave and Back on "End early?").
// 1. Coming back redraws the live screen, so a scroll area iOS left stuck is replaced with a fresh one.
// 2. A tap inside live mode that iOS turns into no click still runs its button: if no click comes 350 ms after the finger
//    lifts (and it did not move), the button is clicked for it. A real click in that time cancels this, so nothing runs twice.
// 3. A button whose action throws no longer leaves a dead screen: in live mode a banner shows the error and a
//    "Close live workout" button that closes live mode no matter what, keeping the draft and every logged set.
// 4. Any other error shows a banner ("Something broke: ...") that can be dismissed.
// 5. A saved live workout that fails to open (on a reload, or Resume) opens the normal app with "Your workout is saved. Tap to resume".
const v37 = { rescued: 0, pend: null, errs: [] };
const errText = err => String((err && (err.message || err.reason)) || err || 'Unknown error').slice(0, 200);
const errIgnore = msg => /ResizeObserver loop|^Script error\.?$/i.test(String(msg || ''));
// the dismissible banner, for errors outside live mode (and on top of everything but the passcode screen)
function errBanner(msg, opts) {
  let el = document.getElementById('errBar');
  if (!el) { el = document.createElement('div'); el.id = 'errBar'; el.className = 'errbar'; el.setAttribute('role', 'alert'); document.body.appendChild(el); }
  const resume = opts && opts.resume;
  el.innerHTML = '<span class="errbar-t" id="errBarText">' + esc(msg) + '</span>' +
    (resume ? '<button type="button" class="small tint" id="errBarResume" data-a="err-resume" data-date="' + esc(resume) + '">Resume</button>' : '') +
    '<button type="button" class="small quiet" id="errBarX" data-a="err-x" aria-label="Dismiss">✕</button>';
  el.dataset.kind = resume ? 'resume' : 'err';
  el.hidden = false;
}
const errBarHide = () => { const el = document.getElementById('errBar'); if (el) { el.hidden = true; el.innerHTML = ''; } };
ACT['err-x'] = () => errBarHide();
ACT['err-resume'] = el => {
  const date = el && el.dataset ? el.dataset.date : todayIso(); errBarHide();
  if (wm) { if (wm.mini) ACT['wm-max'](); return; }
  state.selDate = date || todayIso();
  ACT['wm-resume'](null);
};
// Live mode is closed whatever state it is in. Nothing here needs the screen to draw, and wmKeep is not needed:
// the draft (warm-up minutes, the frozen list, every logged set) is already in state.drafts and saved on this phone.
function wmBail() {
  const w = wm; if (!w) { wmEl.hidden = true; wmEl.innerHTML = ''; document.body.style.overflow = ''; return null; }
  const date = w.date;
  try {
    if (w.plan && w.plan.kind === 'lift') { const d = state.drafts[date]; if (d && d.wm) { try { d.wm.ms = w.ms + (Date.now() - w.started); } catch (e) { /* keep the old time */ } d.wm.live = false; d.wm.rest = null; } }
    else if (Array.isArray(w.st)) { w.st.forEach(s => { if (s && s.on) s.on = false; }); try { wmStore(); } catch (e) { /* the stages stay as last saved */ } }
  } catch (e) { /* the draft stays as it was */ }
  try { persistDrafts(); } catch (e) { /* already on this phone */ }
  try { clearInterval(w.tick); clearTimeout(w.go); } catch (e) { /* gone */ }
  try { if (w.lock) w.lock.release(); } catch (e) { /* gone */ }
  try { if (w.fs && (document.fullscreenElement || document.webkitFullscreenElement)) { const x = document.exitFullscreen || document.webkitExitFullscreen; if (x) { const pr = x.call(document); if (pr && pr.catch) pr.catch(() => {}); } } } catch (e) { /* not in full screen */ }
  wm = null; wmEl.hidden = true; wmEl.innerHTML = ''; wmEl.classList.remove('zoom'); document.body.style.overflow = '';
  const f = document.getElementById('wmFail'); if (f) f.remove();
  try { wmPillDraw(); } catch (e) { /* no pill */ }
  try { render(); } catch (e) { console.error(e); }
  return date;
}
ACT['wm-bail'] = () => { const date = wmBail(); if (date && wmDraftOn(date)) errBanner('Your workout is saved. Tap to resume.', { resume: date }); };
ACT['wm-failx'] = () => { const f = document.getElementById('wmFail'); if (f) f.remove(); };
// the banner inside live mode: the error, and the way out
function wmFailShow(msg) {
  let el = document.getElementById('wmFail');
  if (!el) { el = document.createElement('div'); el.id = 'wmFail'; el.className = 'wmfail'; el.setAttribute('role', 'alert'); }
  el.innerHTML = '<p><b>Something broke in the live workout.</b> Everything you logged is saved.</p><p class="tiny" id="wmFailText">' + esc(msg) + '</p>' +
    '<div class="row"><button type="button" class="primary" id="wmFailClose" data-a="wm-bail">Close live workout</button><button type="button" class="wm-btn" id="wmFailX" data-a="wm-failx">Keep trying</button></div>';
  (wmEl.hidden ? document.body : wmEl).appendChild(el);
}
// every action goes through here when it throws (90-main.js)
function actFail(a, err) {
  console.error(err);
  const msg = errText(err); v37.errs.push({ a, msg });
  if (wm && (!wm.mini || String(a).startsWith('wm-'))) { wmFailShow(msg); return; }
  if (!errIgnore(msg)) errBanner('Something broke: ' + msg);
}
window.addEventListener('error', e => {
  const msg = errText(e && (e.error || e.message)); if (errIgnore(e && e.message) || errIgnore(msg)) return;
  v37.errs.push({ a: 'window', msg });
  if (wm && !wm.mini && !wmEl.hidden) wmFailShow(msg); else errBanner('Something broke: ' + msg);
});
window.addEventListener('unhandledrejection', e => {
  const msg = errText(e && e.reason); if (errIgnore(msg)) return;
  v37.errs.push({ a: 'promise', msg });
  if (wm && !wm.mini && !wmEl.hidden) wmFailShow(msg); else errBanner('Something broke: ' + msg);
});
// a saved live workout that fails to open: the normal app, and a way back in
const _v37wmOpen = wmOpen;
wmOpen = function (plan, fromEl, resume, opts) {
  try { return _v37wmOpen.apply(this, arguments); }
  catch (err) {
    console.error(err); v37.errs.push({ a: 'open', msg: errText(err) });
    const date = wmBail() || state.selDate;
    if (date && wmDraftOn(date)) errBanner('Your workout is saved. Tap to resume.', { resume: date });
    else errBanner('Something broke: ' + errText(err));
  }
};
const _v37max = ACT['wm-max'];
ACT['wm-max'] = function () {
  try { return _v37max.apply(this, arguments); }
  catch (err) {
    console.error(err); v37.errs.push({ a: 'wm-max', msg: errText(err) });
    const date = wmBail(); if (date && wmDraftOn(date)) errBanner('Your workout is saved. Tap to resume.', { resume: date }); else errBanner('Something broke: ' + errText(err));
  }
};
// 1. back from another app: the live screen is drawn again (only while it is on screen, and not mid-start or at the finish)
function wmWakeRedraw() {
  if (!wm || wm.mini || wmEl.hidden || document.visibilityState === 'hidden') return;
  if (wm.view !== 'main' && wm.view !== 'quit' && wm.view !== 'rest') return;
  try { wmDraw(); } catch (err) { actFail('wake', err); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') wmWakeRedraw(); });
window.addEventListener('pageshow', wmWakeRedraw);
// 2. a tap with no click
wmEl.addEventListener('touchstart', e => {
  if (e.touches.length !== 1) { v37.t = null; return; }
  const el = e.target && e.target.closest && e.target.closest('[data-a]'), p = e.touches[0];
  v37.t = el && wmEl.contains(el) ? { el, x: p.clientX, y: p.clientY, at: Date.now(), moved: false } : null;
}, { passive: true, capture: true });
wmEl.addEventListener('touchmove', e => {
  const g = v37.t, p = e.touches[0]; if (!g || !p) return;
  if (Math.abs(p.clientX - g.x) > 10 || Math.abs(p.clientY - g.y) > 10) g.moved = true;
}, { passive: true, capture: true });
wmEl.addEventListener('touchcancel', () => { v37.t = null; }, { passive: true, capture: true });
wmEl.addEventListener('touchend', e => {
  const g = v37.t; v37.t = null; if (!g || g.moved || e.touches.length || Date.now() - g.at > 800) return;
  const tok = {}; v37.pend = tok;
  setTimeout(() => {
    if (v37.pend !== tok) return; v37.pend = null;
    const el = g.el; if (!wm || !el.isConnected || el.disabled || !wmEl.contains(el)) return;
    v37.rescued++; el.click();
  }, 350);
}, { passive: true, capture: true });
document.addEventListener('click', () => { v37.pend = null; }, true); // the click came: nothing to do
// for the tests only: make the list of exercises throw, as a broken draft would
const _v37slots = wmSlots;
wmSlots = () => { if (v37.slotsThrow) throw new Error(v37.slotsThrow); return _v37slots(); };
