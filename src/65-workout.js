/* ---------- Workout mode: a full-screen, guided session ---------- */
// Its own element (#wm) outside #main. While it is open, render() leaves the page behind alone, and everything here
// draws straight into #wm. It adds no data shape: lifts go into the same draft the lifting log uses and are saved by
// the same save(); cardio, guided and recovery sessions are logged with the same logActivity() as the activity menu.
const wmEl = $('#wm');
let wm = null;            // the open session, or null
const WM_KEY = 'ml.wm';   // a timed session in progress on this phone (laps, timers), so leaving keeps it
const ACT_FIG = { hptrack: 'walk', hprun: 'walk', walkpark: 'walk', walktread: 'treadmill', treadmill: 'treadmill', bike: 'bike', recbike: 'bike', hpbike: 'bike', hpcycle: 'bike', stairstep: 'stair', stairs: 'stair' }; // version 45
const CIRCUIT = ['Leg press', 'Seated row', 'Chest press', 'Lat pulldown'];
const stageFor = (k, min) => ({ type: (ACTS[k] && ACTS[k].wm) || 'timer', act: k, name: ACTS[k] ? ACTS[k].name : 'Cardio', min: min || (ACTS[k] ? ACTS[k].min : 15) });
const stagePlan = (title, felt, stages) => ({ kind: 'stages', title, felt, stages });
const wmDraftOn = date => { const d = state.drafts[date]; return !!(d && d.wm && draftHasContent(d)); };
function wmResumable(pid, date) {
  if (pid === me() && wmDraftOn(date)) return { kind: 'lift', title: state.drafts[date].wm.title || 'Lift' };
  const s = lsGet(WM_KEY, null);
  return s && s.pid === pid && s.date === date && s.plan && Array.isArray(s.plan.stages) && Array.isArray(s.st) ? { kind: 'stages', title: s.plan.title || 'Workout' } : null;
}
const wmTime = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const wmElapsed = () => wm.ms + (Date.now() - wm.started);

/* --- opening and closing --- */
function wmOpen(plan, fromEl, resume, opts) {
  if (wm) { if (wm.mini) { ACT['wm-max'](); toast('Finish or end this workout first.'); } return; }
  const held = state.ov ? state.ovQ.slice() : []; // a badge or a week's result waiting behind the sheet: shown when the session closes
  if (state.guide) { state.guide = null; renderGuide(); }
  if (state.ov) { state.ov = null; state.ovQ = []; renderOv(); }
  delete figSt.wm; delete wmEl.dataset.scr;
  wm = { pid: me(), date: state.selDate, plan, held, view: 'start', before: scoreSnapshot(), started: Date.now(), ms: 0, stale: false, i: -1, edit: null, quit: 0 };
  if (plan.kind === 'lift') wmLiftInit(resume); else wmStagesInit(resume);
  if (motionOf() !== 'full' || resume) wm.view = 'main'; // the start lights belong to Full animations, and never play when coming back
  if (fromEl && fromEl.getBoundingClientRect) { const r = fromEl.getBoundingClientRect(); wmEl.style.transformOrigin = Math.round(r.left + r.width / 2) + 'px ' + Math.round(r.top + r.height / 2) + 'px'; }
  wmEl.hidden = false; wmEl.classList.remove('zoom'); void wmEl.offsetWidth; wmEl.classList.add('zoom'); // the tapped card zooms into the session
  document.body.style.overflow = 'hidden'; state.ci = null; state.wmOpens = (state.wmOpens || 0) + 1;
  // Full screen and a screen that stays awake, where the browser allows them from this tap. A refusal is ignored.
  try { const el = document.documentElement, f = el.requestFullscreen || el.webkitRequestFullscreen; if (f) { const pr = f.call(el); wm.fs = true; if (pr && pr.catch) pr.catch(() => { if (wm) wm.fs = false; }); } } catch (e) { /* not allowed here */ }
  try { if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then(l => { if (wm) wm.lock = l; else l.release(); }).catch(() => {}); } catch (e) { /* not allowed here */ }
  wmDraw();
  wm.tick = setInterval(wmTick, 250);
  if (wm.view === 'start') wm.go = setTimeout(wmGo, 2500);
  if (opts && opts.mini) { wm.mini = true; wmEl.hidden = true; document.body.style.overflow = ''; wmPillDraw(); }
}
function wmGo() { if (!wm || wm.view !== 'start') return; clearTimeout(wm.go); wm.view = 'main'; wm.started = Date.now(); wmDraw(); }
ACT['wm-go'] = () => wmGo(); // a tap skips the start sequence
function wmClose() {
  if (!wm) return;
  clearInterval(wm.tick); clearTimeout(wm.go);
  try { if (wm.lock) wm.lock.release(); } catch (e) { /* already gone */ }
  try { if (wm.fs && (document.fullscreenElement || document.webkitFullscreenElement)) { const x = document.exitFullscreen || document.webkitExitFullscreen; if (x) { const pr = x.call(document); if (pr && pr.catch) pr.catch(() => {}); } } } catch (e) { /* not in full screen */ }
  const held = wm.held || [];
  wm = null; wmEl.hidden = true; wmEl.innerHTML = ''; wmEl.classList.remove('zoom'); document.body.style.overflow = '';
  wmPillDraw(); render();
  held.forEach(o => queueOv(o));
}
// Leaving keeps everything: the lift draft is already saved as typed; a timed session is paused and remembered.
function wmKeep() {
  if (!wm) return;
  if (wm.plan.kind === 'lift') { const d = state.drafts[wm.date]; if (d && d.wm) { d.wm.ms = wmElapsed(); d.wm.live = false; d.wm.rest = null; persistDrafts(); } }
  else { wm.st.forEach((s, i) => { if (s.on) { s.ms = wmStageMs(i); s.on = false; } }); wmStore(); }
}
ACT['wm-resume'] = el => {
  if (wm && wm.mini) { ACT['wm-max'](); return; }
  const r = wmResumable(me(), state.selDate); if (!r) { render(); return; }
  if (r.kind === 'lift') { const d = state.drafts[state.selDate]; wmOpen({ kind: 'lift', title: d.wm.title || 'Lift', felt: d.checkin || null, day: kindFor(state.selDate, d), express: d.checkin === 'short' }, el, true); }
  else { const s = lsGet(WM_KEY, null); wmOpen(s.plan, el, true); }
};
ACT['wm-lift'] = el => { // from the lifting log: this day's lift, guided
  const date = state.selDate, m = model(date), kind = kindFor(date, m); if (!DAYS[kind]) return;
  if (wmDraftOn(date)) { ACT['wm-resume'](el); return; }
  wmOpen({ kind: 'lift', title: DAYS[kind].name, felt: m.checkin || null, day: kind, express: m.checkin === 'short' }, el);
};

/* --- the top strip: one lap per exercise or stage (version 45: each fills as its own sets are done), then the flag --- */
function wmTopHTML(laps, cur, frac, fills, name) { // name: the workout's, under the strip (a lift's own name has the big line)
  const n = Math.max(1, laps), f = fills || Array.from({ length: n }, (x, i) => clamp(clamp(frac, 0, 1) * n - i, 0, 1));
  return '<div class="wm-top"><button type="button" class="wm-x" data-a="wm-quit" aria-label="End early">✕</button><button type="button" class="wm-x wm-min" id="wmMin" data-a="wm-mini" aria-label="Minimize: keep the workout running and use the app">⌄</button>' +
    '<div class="wm-mid"><div class="wm-strip" id="wmStrip" role="img" aria-label="Lap ' + Math.min(n, cur + 1) + ' of ' + n + '">' + f.map((x, i) => '<i class="wm-lap' + (i === cur && frac < 1 ? ' now' : '') + '" style="--f:' + x.toFixed(3) + '"></i>').join('') + '<span class="wm-end" aria-hidden="true"></span></div>' + (name ? '<div class="wm-wk" id="wmWk">' + esc(name) + '</div>' : '') + '</div>' +
    '<span class="wm-clock num" id="wmClock">' + wmTime(wmElapsed()) + '</span></div>';
}
// a lift's laps: the warm-up, then every exercise by its own sets
const wmLiftTop = () => { const sl = wmSlots(), m = wmM(), warm = wm.i >= 0 || Number(m.tm.minutes) > 0 || wmLiftAny() ? 1 : 0; return wmTopHTML(sl.length + 1, wm.i + 1, 0, [warm].concat(sl.map(p => { const x = wmSets(p); return x.n ? x.done / x.n : 0; })), wm.i >= 0 ? wmDayName(wmKind()) : ''); };
const wmFlag = (cls, checkered) => '<svg class="wm-flag ' + cls + '" viewBox="0 0 120 100" aria-hidden="true"><defs><pattern id="wmChk" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#fff"/><rect width="10" height="10" fill="#15181C"/><rect x="10" y="10" width="10" height="10" fill="#15181C"/></pattern></defs>' +
  '<line x1="14" y1="6" x2="14" y2="96" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><g class="wm-wave"><path d="M16 10 C40 0 60 22 84 12 S112 8 112 14 V60 C100 52 84 66 60 56 S34 50 16 58 Z" fill="' + (checkered ? 'url(#wmChk)' : '#1E9E5A') + '" stroke="currentColor" stroke-width="2"/></g></svg>';
function wmDraw() {
  const keep = !!(wm && wm.keep); if (wm) wm.keep = false; // Version 42: wmDrawKeep's ask is for this draw only, whatever happens below
  if (wm && wm.plan.kind === 'lift' && wm.view !== 'start') wmSeat(); // version 33: the same exercise, whatever changed
  if (!wm) return;
  // (Version 42: a resumed rest screen is named as the rest screen it is, so the lift screen after it is drawn new)
  if (wm.resumeRest && wm.rest && wm.view === 'main') { wm.resumeRest = false; wm.view = 'rest'; }
  wmEl.dataset.view = wm.view; wmEl.dataset.kind = wm.plan.kind; delete wmEl.dataset.rest;
  // every exercise or stage screen keeps its own place; the start, quit and finish screens have none
  wm.tops = wm.tops || {}; const body0 = wmEl.querySelector('.wm-body'); if (body0 && wmEl.dataset.scr) wm.tops[wmEl.dataset.scr] = body0.scrollTop;
  if (wm.view === 'start' || wm.view === 'quit' || wm.view === 'finish') delete wmEl.dataset.scr;
  if (wm.view === 'start') { wmEl.innerHTML = '<button type="button" class="wm-start" id="wmStartSeq" data-a="wm-go" aria-label="Skip the start"><span class="wm-lights" aria-hidden="true"><i></i><i></i><i></i></span>' + wmFlag('green', false) + '<b class="wm-gotext">GO</b><span class="tiny">' + esc(wm.plan.title) + ' · tap to skip</span></button>'; return; }
  if (wm.view === 'quit') { wmEl.innerHTML = wmQuitHTML(); return; }
  if (wm.view === 'finish') { wmEl.innerHTML = '<div class="wm-stripe" id="wmStripe" aria-hidden="true"></div>' + (wm.plan.kind === 'lift' ? wmLiftFinishHTML() : wmStagesFinishHTML()); wmCountUp(); return; }
  const scr = wm.view + ':' + wm.plan.kind + ':' + (wm.plan.kind === 'lift' ? wm.i + ':' + ((wmSlots()[wm.i] || {}).key || '') : wm.si);
  const html = (wm.plan.kind === 'lift' ? (wm.view === 'rest' && wm.rest ? wmRestHTML() : wmLiftHTML()) : wmStageHTML()) + wmHowSheetHTML() + (wm.pad ? padHTML() : '');
  // Version 42: Log Set and the small pill's rest (it runs out, −15, Skip) ask for the same lift screen to be changed in
  // place (wm.keep): only what changed is changed, and the screen stays where it is (the pill sticks to the top, so it
  // stays in view). Log Set, the set circles and the steppers stay the same buttons, so a tap that lands while the screen
  // is drawn again is never lost; and when the pill comes in above them (or goes, or changes size) the screen scrolls by
  // as much, so Log Set stays under the finger instead of moving down, out from under it or behind the buttons at the
  // bottom. Every other draw (another exercise, another view, coming back from another app) is drawn new, as before.
  // Version 45: the same for a sheet that opens, changes or closes over the screen (whatever asked for the draw, an open
  // sheet stays where it was scrolled), and for the answers on the rest screen.
  const same = (keep || !!wmEl.querySelector('.wm-sheet')) && wmEl.dataset.scr === scr;
  if (same) wmKeepLog(() => wmMorph(wmEl, html));
  else wmEl.innerHTML = html;
  wmEl.dataset.scr = scr; const b2 = wmEl.querySelector('.wm-body'), top = wm.view !== 'main' ? wm.tops[scr] || 0 : 0; if (b2 && top && !same) b2.scrollTop = top;
  const sheet = wmEl.querySelector(':scope > .wm-sheet'); Array.from(wmEl.children).forEach(c => { c.inert = !!sheet && c !== sheet; }); // version 45: while a sheet is open, nothing behind it can be tapped or read out
  if (wm.view === 'rest') restPaint();
  figKick();
}
// Version 42: the same lift screen changed in place, not drawn new (Log Set, and the small pill's rest)
function wmDrawKeep() { if (wm) wm.keep = true; wmDraw(); }
// Version 42: runs change() and keeps Log Set where it was on the screen: when something above it came, went or changed
// size (the rest pill, the green Go, "Rest done … ago"), the lift screen scrolls by as much.
function wmKeepLog(change) {
  const at = () => { const l = wmEl && wmEl.querySelector('#wmLog'); return l ? l.getBoundingClientRect().top : null; }, y0 = at();
  change();
  const y1 = at(), b = wmEl && wmEl.querySelector('.wm-body'); if (!b || y0 == null || y1 == null || y1 === y0) return;
  b.scrollTop += y1 - y0; const up = y0 - at();
  if (up > 0.5) b.style.paddingTop = (parseFloat(getComputedStyle(b).paddingTop) || 0) + up + 'px'; // version 45: a screen with nothing to scroll keeps the place open instead, until it is drawn again
}
// Version 42: puts html into el by changing only what differs. Elements with an id are matched by id, the others by
// place and tag; attributes and text are updated in place, so an element that is still there stays the same element.
function wmMorph(el, html) { const t = document.createElement('template'); t.innerHTML = html; wmMorphKids(el, t.content); }
function wmMorphKids(from, to) {
  const ids = new Set(); for (let c = to.firstElementChild; c; c = c.nextElementSibling) if (c.id) ids.add(c.id);
  let fc = from.firstChild;
  for (let tc = to.firstChild; tc;) {
    const next = tc.nextSibling;
    // gone from the new screen, or a "could not be shown" line a photo's failed load added (the photo is drawn new below)
    while (fc && fc.nodeType === 1 && ((fc.id && !ids.has(fc.id)) || fc.classList.contains('gphotomiss'))) { const n = fc.nextSibling; fc.remove(); fc = n; }
    let m = null;
    if (tc.nodeType === 1 && tc.id) { for (let x = fc; x; x = x.nextSibling) if (x.nodeType === 1 && x.id === tc.id) { if (x.nodeName === tc.nodeName) m = x; break; } }
    else if (fc && fc.nodeType === tc.nodeType && fc.nodeName === tc.nodeName && !(fc.nodeType === 1 && fc.id)) m = fc;
    // a photo hidden because it did not load is drawn new, as before: it tries again, and says so again if it fails
    if (m && m.nodeName === 'IMG' && m.hidden && !tc.hasAttribute('hidden')) { if (m === fc) fc = fc.nextSibling; m.remove(); m = null; }
    if (m) { if (m === fc) fc = fc.nextSibling; else from.insertBefore(m, fc); wmMorphNode(m, tc); }
    else from.insertBefore(tc, fc); // new on this screen
    tc = next;
  }
  while (fc) { const n = fc.nextSibling; fc.remove(); fc = n; }
}
function wmMorphNode(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  Array.from(a.attributes).forEach(x => { if (!b.hasAttribute(x.name)) a.removeAttribute(x.name); });
  Array.from(b.attributes).forEach(x => { if (a.getAttribute(x.name) !== x.value) a.setAttribute(x.name, x.value); });
  if (a.nodeName === 'INPUT') { if (a.value !== b.value) a.value = b.value; if (a.checked !== b.checked) a.checked = b.checked; }
  wmMorphKids(a, b);
}
// A sheet over the live screen (version 45): "How to", and Change. × or a tap outside closes it; the screen under it stays put.
const wmSheetHTML = (id, title, body) => '<div class="wm-sheet" id="' + id + '"><div class="wm-sheetin" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="wm-sheethead"><h2>' + esc(title) + '</h2><button type="button" class="wm-x" id="' + id + 'X" data-a="wm-sheetx" aria-label="Close">✕</button></div>' + body + '</div></div>';
ACT['wm-sheetx'] = () => { if (!wm) return; wm.howKey = null; wm.swap = false; wm.takenOpen = false; wm.nfOpen = false; wmDrawKeep(); };
wmEl.addEventListener('click', e => { if (e.target.classList.contains('wm-sheet')) ACT['wm-sheetx'](); });
const wmHowBtn = key => '<button type="button" class="wm-btn sm wm-howbtn" id="wmHowBtn" data-a="wm-howto" data-k="' + key + '" aria-haspopup="dialog">How to</button>';
// the sheet itself: the figure with its controls, then the whole how-to card. Only for the move on screen.
function wmHowSheetHTML() {
  const k = wm.howKey; if (!k || !GUIDE[k] || wm.view !== 'main') return '';
  if (wm.plan.kind === 'lift') { const p = wmSlots()[wm.i]; if (!p || p.key !== k) return ''; }
  else { const g = wm.plan.stages[wm.si], at = g.type === 'stretch' ? stretchAt(g, wmStagePos(wm.si)) : null; if (!(g.type === 'circuit' ? GD_STATIONS.includes(k) : at && at.x && at.x.g === k)) return ''; }
  return wmSheetHTML('wmHowSheet', gdName(k), figHTML(k, 'wmhow', gdName(k)) + '<div class="wm-howcard" id="wmHow">' + guideCardHTML(k, { pid: wm.pid, from: 'live', swap: wm.plan.kind === 'lift' ? swapOptions(wmSlots(), wmSlots()[wm.i]) : [] }) + '</div>');
}
ACT['wm-howto'] = el => { delete figSt.wmhow; wm.howKey = el.dataset.k; wmDrawKeep(); };
// Finish numbers count up once, in Subtle only (Full has its flag and burst; Off shows them still).
function wmCountUp() {
  if (!wm || wm.counted || motionOf() !== 'subtle') return;
  wm.counted = true;
  const els = Array.from(wmEl.querySelectorAll('[data-count]')), t0 = Date.now(), ms = 600;
  const step = () => { const k = Math.min(1, (Date.now() - t0) / ms), e = 1 - Math.pow(1 - k, 3); els.forEach(el => { if (el.isConnected) el.textContent = commas(Math.round(Number(el.dataset.count) * e)); }); if (k >= 1) clearInterval(id); };
  els.forEach(el => { el.textContent = '0'; }); const id = setInterval(step, 30);
}
const wmNum = (v, unit) => '<span data-count="' + v + '">' + commas(v) + '</span>' + (unit || '');
function wmTick() {
  if (!wm || wm.view === 'start') return;
  const c = $('#wmClock'); if (c) c.textContent = wmTime(wmElapsed());
  if (wm.plan.kind === 'lift') { if (wm.rest || wm.restDone) wmRestTick(); } else if (wm.view === 'main') wmStageTick();
  if (wm && wm.mini) wmPillDraw();
}

/* --- ending early --- */
function wmQuitHTML() {
  const lift = wm.plan.kind === 'lift', any = lift ? wmLiftAny() : wmStageAny();
  return '<div class="wm-body wm-center"><h2>End early?</h2><p class="muted">' + (any ? 'What you logged so far can be saved, kept for later, or thrown away.' : 'Nothing is logged yet.') + '</p>' + (wm.err ? '<p class="banner bad" id="wmErr">' + esc(wm.err) + '</p>' : '') +
    '<div class="stack" style="width:100%">' + (any ? '<button type="button" class="primary" id="wmQuitSave" data-a="' + (lift ? 'wm-save' : 'wm-stagelog') + '">Save What\'s Logged</button>' : '') +
    '<button type="button" class="wm-btn" id="wmQuitKeep" data-a="wm-leave">' + (any ? 'Keep it and leave' : 'Leave') + '</button>' +
    (any ? '<button type="button" class="wm-btn danger" id="wmQuitDrop" data-a="wm-drop">' + (wm.quit === 2 ? 'Tap again to discard everything' : 'Discard…') + '</button>' : '') +
    '<button type="button" class="wm-btn" id="wmQuitBack" data-a="wm-unquit">Back to the workout</button></div></div>';
}
ACT['wm-quit'] = () => { if (!wm) return; if (wm.view === 'start') { wmGo(); } wm.back = wm.view === 'quit' ? wm.back : wm.view; wm.view = 'quit'; wm.quit = 1; wm.err = ''; wmDraw(); };
ACT['wm-unquit'] = () => { wm.view = wm.back && wm.back !== 'quit' ? wm.back : 'main'; wm.quit = 0; wmDraw(); };
ACT['wm-leave'] = () => { wmKeep(); if (wm.plan.kind === 'lift' && !wmLiftAny()) wmDropDraft(); if (wm.plan.kind !== 'lift' && !wmStageAny()) lsSet(WM_KEY, null); wmClose(); };
function wmDropDraft() { const d = state.drafts[wm.date]; if (!d) return; delete state.drafts[wm.date]; delete state.formError[wm.date]; persistDrafts(); }
ACT['wm-drop'] = () => { // discard needs a second tap
  if (wm.quit !== 2) { wm.quit = 2; wmDraw(); return; }
  if (wm.plan.kind === 'lift') wmDropDraft(); else lsSet(WM_KEY, null);
  wmClose(); toast('Discarded. Nothing was saved.');
};

/* --- lifts: one exercise at a time --- */
function wmLiftInit(resume) {
  const d = draft(wm.date), p = wm.plan;
  const rec0 = state.sessions[wm.date], n0 = rec0 ? normalize(rec0) : null; wm.tmBefore = n0 && n0.tm && n0.tm.minutes > 0 && !rec0.liveTm && (n0.kind === 'cardio' || n0.tm.solo || n0.tmApart) ? n0.tm.minutes : 0; // a run logged before Start stays its own entry
  if (wm.tmBefore) d.tm.solo = true;
  if (!resume) { const nm0 = dayWorkout(wm.pid, wm.date); // Version 44: a workout the coach planned keeps its name while it runs
    if (DAYS[p.day]) d.kindSel = p.day; /* the day is this lift, whatever else is saved on it meanwhile (a run from the other phone) */ if (p.felt) d.checkin = p.felt; d.wm = { at: Date.now(), ms: 0, title: p.title, live: true }; if (nm0 && nm0.kind === kindFor(wm.date, d) && nm0.title !== DAYS[nm0.kind].name) d.wm.name = nm0.title; d.recovered = false;
    const k0 = kindFor(wm.date, d), pre = DAYS[k0] && typeof pvStartFix === 'function' ? pvStartFix(wm.date) : null; // version 35: the list the preview shows, in its order
    if (pre) { d.order = pre.order; if (pre.addon) { d.addon = pre.addon.key; d.addonWhy = pre.addon.why; } else { delete d.addon; delete d.addonWhy; } }
    else if (DAYS[k0]) { const sl0 = plannedFor(wm.date, k0, d), ad = d.checkin === 'short' ? null : coachAddon(wm.pid, sl0); if (ad) { d.addon = ad.key; d.addonWhy = ad.why; } d.order = coachOrder(wm.pid, plannedFor(wm.date, k0, d), Number(tzHour.format(new Date())) % 24); } state.pvFix = null; persistDrafts(); }
  else { wm.ms = (d.wm && d.wm.ms) || 0; if (d.wm && d.wm.live && d.wm.at) wm.ms += clamp(Date.now() - d.wm.at, 0, 3 * 3600000); // still running while away
    const r0 = d.wm && d.wm.rest; if (r0 && isNum(r0.end) && EX[r0.key]) { wm.rest = { end: r0.end, total: r0.total, key: r0.key, to: r0.to, toKey: r0.toKey || null, over: false, at10: r0.end - Date.now() <= 10000, chip: !!r0.chip || wkSet(wm.pid).restView !== 'full' }; if (!wm.rest.chip) wm.resumeRest = true; } const b0 = d.wm && d.wm.bump; if (b0 && EX[b0.key] && isNum(b0.w)) wm.bump = { key: b0.key, i: b0.i, w: b0.w, from: b0.from }; } // version 42: back as the small pill unless the setting is Full screen
  wm.name = (d.wm && d.wm.name) || ''; liveFreeze(wm.date);
  const slots = wmSlots(), firstOpen = slots.findIndex(s => wmSets(s).next >= 0), touched = d.tm.minutes !== '' || wmLiftAny(), lv = liveListOf(d), back = lv && lv.cur ? slots.findIndex(s => s.key === lv.cur) : -1;
  wm.i = back >= 0 ? back : touched ? (firstOpen < 0 ? slots.length - 1 : firstOpen) : -1; // a fresh session opens on the warm-up; a reload comes back to the same exercise
  wm.iSeen = wm.i; wm.seen = slots.map(x => x.key);
  const add0 = d.liveAdd || d.addTo; wm.base = add0 && isNum(add0.base) ? add0.base : 0; // Version 44: minutes this day already has saved for its lift
  wm.warm = d.tm.minutes !== '' ? Number(d.tm.minutes) || 0 : DAYS[wmKind()].full ? 5 : TREAD_MIN[phaseOf(wm.date)];
  wmLoadEx();
}
// Version 33: the list is stored once, when the lift starts (or on the first resume of a lift started before this version)
function liveFreeze(date) {
  const d = state.drafts[date]; if (!d || !d.wm || liveListOf(d)) return;
  const kind = kindFor(date, d); if (!DAYS[kind]) return;
  const slots = liveOrder(plannedFor(date, kind, d));
  d.wlist = { kind, list: slots.map(p => Object.assign({ base: p.base, key: p.key }, p.addon ? { addon: true } : null)), cur: null };
  d.recovered = false; persistDrafts();
}
// Version 44: the name of the workout on screen: the coach's change to today, else the plan's own name, else the program's day
function wmDayName(kind) { const w = dayWorkout(wm.pid, wm.date); return w && w.kind === kind ? w.title : wm.name && wmKind() === kind ? wm.name : DAYS[kind].name; }
const setsLoggedIn = (m, k) => !!(m && m.ex && m.ex[k] && m.ex[k].reps.some(r => r !== '' && r != null));
const wmM = () => state.drafts[wm.date] || model(wm.date);
const wmKind = () => kindFor(wm.date, wmM());
let wmSlots = () => { const k = wmKind(); return DAYS[k] ? liveOrder(plannedFor(wm.date, k, wmM())) : []; };
function wmSets(p) { // the sets of one slot: how many, which are logged, which is next
  const m = wmM(), n = setCount(p.key, m, wm.date), e = m.ex[p.key] || { w: '', reps: [] }, reps = [];
  for (let i = 0; i < n; i++) reps.push(e.reps[i] == null || e.reps[i] === '' ? null : Number(e.reps[i]));
  return { n, w: e.w, reps, next: reps.indexOf(null), done: reps.filter(r => r != null).length };
}
const wmLiftAny = () => { const m = wmM(); return m.tm.minutes !== '' && Number(m.tm.minutes) > 0 || Object.keys(m.ex).some(k => m.ex[k].reps.some(r => r !== '' && r != null)); };
function wmLiftFrac() { const s = wmSlots(); let done = 0, all = 0; s.forEach(p => { const x = wmSets(p); done += x.done; all += x.n; }); return all ? done / all : 0; }
// Version 33: the position is the exercise on screen, by key, never an index into a list that may have changed.
// A tap that moves (Next, Back, a set's rest, Taken) changes wm.i: that becomes the exercise. Anything else that
// changes the list keeps the same exercise; when that exercise left the list, the next one not yet started.
function wmSeat() {
  if (!wm || wm.plan.kind !== 'lift') return;
  const s = wmSlots(), keys = s.map(p => p.key), d = state.drafts[wm.date], lv = liveListOf(d);
  let cur = lv ? lv.cur : wm.cur;
  if (wm.i !== wm.iSeen) cur = wm.i >= 0 && s[wm.i] ? s[wm.i].key : null; // moved by a tap
  else if (wm.i >= 0 && cur) {
    let i = keys.indexOf(cur);
    if (i < 0 && wm.curBase) i = s.findIndex(p => p.base === wm.curBase); // the same slot, swapped: the new exercise
    if (i < 0) i = wmNextOpen(s, cur);
    wm.i = i; cur = s[i] ? s[i].key : null;
  } else if (wm.i >= 0 && s[wm.i]) cur = s[wm.i].key;
  if (wm.i >= s.length) { wm.i = s.length - 1; cur = s[wm.i] ? s[wm.i].key : null; }
  if (wm.i < 0) cur = null;
  wm.iSeen = wm.i; wm.seen = keys; wm.cur = cur; wm.curBase = wm.i >= 0 && s[wm.i] ? s[wm.i].base : null;
  if (wm.rest && wm.rest.toKey) { let t = keys.indexOf(wm.rest.toKey); if (t < 0) { t = wmNextOpen(s, wm.rest.toKey); wm.rest.toKey = s[t] ? s[t].key : null; } wm.rest.to = t; }
  if (lv && lv.cur !== cur) { lv.cur = cur; persistDrafts(); }
}
// the exercise that takes the place of one taken out of the list: the next one after it not yet started
function wmNextOpen(s, gone) {
  const old = wm.seen || [], at = old.indexOf(gone), later = at < 0 ? [] : old.slice(at + 1);
  let i = s.findIndex(p => later.includes(p.key) && wmSets(p).done === 0); if (i < 0) i = s.findIndex(p => wmSets(p).done === 0);
  if (i < 0) i = s.findIndex(p => wmSets(p).next >= 0); return i < 0 ? s.length - 1 : i;
}
// go to an exercise on purpose (a swap of the one on screen, a parked machine now open)
function wmGoKey(key) { const i = wmSlots().findIndex(p => p.key === key); if (i < 0) return false; wm.i = i; wm.iSeen = -2; return true; }
// Version 44: the weight set i of an exercise starts at. A set with its own weight keeps it. Someone who climbs (or
// drops) set by set gets that shape, moved by what the set before was really done at today; a lift that climbed last
// time climbs from the same first set. Otherwise: the weight just used, then the coach's.
function wmSetW(p, i) {
  const s = wmSets(p), e = wmM().ex[p.key] || { w: '', reps: [] }, own = Array.isArray(e.ws) ? e.ws[i] : null; if (own !== '' && own != null && isFinite(Number(own))) return Number(own);
  if (wm.bump && wm.bump.key === p.key && wm.bump.i === i) return wm.bump.w; // "+5 lb next set", applied from a tip
  const rx = coachRx(wm.pid, p.key, wm.date), sg = suggest(p.key, wm.date), was = sg.last && !sg.deload && !sg.reset && !(coachLearn(wm.pid).fix.pattern || {})[p.key] ? sg.last.reps.map((r, k) => (r == null ? null : setW(sg.last, k))).filter(isNum) : [];
  const lad = rx.pattern !== 'straight' ? rx.sets.map(x => x.w) : setPattern(was) === 'ramp' ? was.map(x => x + sg.w - sg.last.w) : null, at = k => lad[Math.min(k, lad.length - 1)];
  const before = i > 0 && s.reps[i - 1] != null ? setW(e, i - 1) : null;
  if (lad) return Math.max(0, Math.round((at(i) + (before != null ? before - at(i - 1) : 0)) * 10) / 10);
  return before != null ? before : s.w !== '' && isFinite(Number(s.w)) ? Number(s.w) : (rx.sets[i] || rx.sets[rx.sets.length - 1] || { w: sg.w }).w;
}
function wmLoadEx() { // the steppers start from the suggestion and from last time
  wmSeat();
  const all = wmSlots(); if (wm.i >= all.length) wm.i = all.length - 1; // a lift past the first three leaves a short session when its only set is removed
  const p = all[wm.i]; wm.edit = null; wm.swap = false; wm.swapAll = false; wm.takenOpen = false; wm.nfOpen = false; wm.photoOpen = null; if (!p) return;
  const ex = EX[p.key], sg = suggest(p.key, wm.date), s = wmSets(p), i = s.next < 0 ? s.n - 1 : s.next, sp = specFor(p.key, wm.date);
  wm.w = ex.bw ? null : wmSetW(p, i);
  const prev = i > 0 && s.reps[i - 1] != null ? s.reps[i - 1] : null, last = sg.last && sg.last.reps[i] != null ? sg.last.reps[i] : null;
  wm.r = prev != null ? prev : ex.bw && sg.reps ? sg.reps : last != null ? clamp(last, sp.lo, sp.hi + 5) : ex.bw ? sp.lo : (coachRx(wm.pid, p.key, wm.date).sets[0] || { r: sp.hi }).r; // Version 44: a first time starts at the reps the plan asks for
}
function wmLiftHTML() {
  const slots = wmSlots(), kind = wmKind(), day = DAYS[kind], n = slots.length;
  const dayName = wmDayName(kind); // Version 30: the coach's changed workout keeps its name
  if (wm.i >= n) wm.i = n - 1;
  let h = wmLiftTop();
  if (wm.i < 0 && wm.tmBefore > 0) { // a run is already logged today: it stays its own entry, and counts as the warm-up
    return h + '<div class="wm-body"><div class="eyebrow">Warm-up · ' + esc(dayName) + '</div><h2 id="wmName">Warm-up done</h2><p class="wm-target" id="wmRunKept">Your ' + wm.tmBefore + '-minute run is logged on its own. It stays that way.</p>' +
      '<button type="button" class="primary wm-log" id="wmWarmSkip" data-a="wm-next">Start Lifting</button></div>';
  }
  if (wm.i < 0) { // the warm-up lap
    const full = day.full;
    return h + '<div class="wm-body wm-liftv"><div class="wm-demo" id="wmDemo">' + figStageHTML(full ? 'walk' : 'treadmill', 'wm', full ? 'Walking' : 'Treadmill') + '</div><div class="wm-lift"><div class="eyebrow">Warm-up · ' + esc(dayName) + '</div><h2 id="wmName">' + (full ? 'Warm-up' : 'Treadmill · Fitness+') + '</h2>' +
      '<p class="wm-target">' + (full ? 'Track, treadmill or bike. <b>5–10 easy minutes</b>, enough to feel warm.' : 'Pick a Fitness+ workout. <b>Target ' + TREAD_MIN[phaseOf(wm.date)] + ' min</b>.') + '</p>' +
      '<div class="wm-steps one"><div class="wm-step"><div><button type="button" data-a="wm-warm" data-d="-1" aria-label="1 minute less">−</button><b class="num" id="wmWarm">' + wm.warm + '</b><button type="button" data-a="wm-warm" data-d="1" aria-label="1 minute more">+</button></div><span class="wm-unit">minutes</span></div></div>' +
      '<button type="button" class="primary wm-log" id="wmWarmLog" data-a="wm-warmlog">Log Warm-Up</button></div></div>' +
      '<div class="wm-nav"><button type="button" class="wm-btn" data-a="wm-next">Skip warm-up</button></div>';
  }
  const p = slots[wm.i], key = p.key, ex = EX[key], sp = specFor(key, wm.date), sg = suggest(key, wm.date), s = wmSets(p), e = wmM().ex[key];
  const editing = wm.edit != null, idx = editing ? wm.edit : s.next, done = s.next < 0 && !editing, pk = wm.parkAsk ? parkedWaiting() : null, felt = feltOf(key), last = i => sg.last && sg.last.reps[i] != null ? (ex.bw ? '' : setW(sg.last, i) + ' × ') + sg.last.reps[i] : null;
  const why = s.done || editing ? '' : (p.addon && wmM().addonWhy ? [wmM().addonWhy] : []).concat(coachRx(wm.pid, key, wm.date, { base: p.base }).why).slice(0, 2).map(x => x.replace(/^First time\. (?=\S)/, '')).join(' '); // version 45: the line above it says "First time." already
  h += '<div class="wm-body wm-liftv">' + restChipHTML() + '<div class="wm-demo" id="wmDemo">' + figStageHTML(key, 'wm', ex.name, wmHowBtn(key) + (GUIDE[key] ? livePhotoHTML(key, wm.pid) : '')) + '</div><div class="wm-lift">' + (pk ? parkAskHTML(pk) : '') +
    (wm.i === 0 && !wmLiftAny() ? busyNow(wm.pid, Number(tzHour.format(new Date())) % 24).filter(b => b.key === key).map(b => '<p class="banner" id="wmBusy">' + esc(EX[b.key].name) + ' is usually busy around ' + hourWord(b.hour) + ', so it is first today.</p>').join('') : '') +
    '<div class="wm-head"><div><h2 id="wmName">' + esc(ex.name) + (sp.optional ? ' <span class="chip">if there\'s time</span>' : '') + (key !== p.base ? ' <span class="chip">swapped</span>' : '') + '</h2>' +
    '<p class="wm-target" id="wmTarget"><b>' + (sg.deload ? 2 : sp.sets) + ' × ' + repsOf41(sp) + '</b>' + (ex.bw ? ' · bodyweight' : ' · ' + sg.w + ' lb' + (ex.per ? ' each hand' : '')) + (sg.deload ? ' · deload' : sg.reset ? ' · reset' : '') + '</p>' +
    '<p class="tiny muted" id="wmLast">' + (sg.last ? 'Last · ' + nice(sg.last.date) + ': ' + esc(fmtSets(key, sg.last)) : 'First time.') + '</p></div>' +
    '<button type="button" class="wm-btn" id="wmChange" data-a="wm-swap" aria-haspopup="dialog">Change</button></div>' + mySetLine(wm.pid, key) +
    (!ex.bw && !sg.last && (key !== p.base || p.split) && s.done === 0 ? '<p class="banner" id="wmPickW">Pick a starting weight: set it below before your first set.</p>' : '') +
    (why ? '<p class="wm-why" id="wmWhy">' + icon('whistle') + '<span>' + esc(why) + '</span></p>' : '') +
    '<div class="wm-pips" id="wmPips" role="group" aria-label="Sets" style="--n:' + Math.min(4, s.n) + '">' + s.reps.map((r, i) => '<button type="button" class="wm-pip' + (r != null ? ' on' : '') + (wm.justSet === p.key + ':' + i ? ' new' : '') + (wm.edit === i ? ' edit' : '') + (i === s.next && !editing ? ' next' : '') + '" data-a="wm-pip" data-i="' + i + '"' + (r == null ? ' disabled' : '') +
      ' aria-label="Set ' + (i + 1) + (r != null ? ': ' + (ex.bw ? '' : setW(e, i) + ' lb, ') + r + ' reps, tap to change' : ', not logged' + (last(i) ? ', last time ' + last(i) : '')) + '"><b class="num">' + (r != null ? (ex.bw ? r + ' reps' : setW(e, i) + ' × ' + r) : 'Set ' + (i + 1)) + '</b><span>' + (r != null ? 'Set ' + (i + 1) + (felt[i] ? ', ' + FELT[felt[i]].toLowerCase() : '') : last(i) ? 'last ' + last(i) : repsOf41(sp) + ' reps') + '</span></button>').join('') + '</div>';
  if (wm.err) h += '<p class="banner bad" id="wmErr">' + esc(wm.err) + '</p>';
  const nx = done ? slots.slice(wm.i + 1).concat(slots.slice(0, wm.i)).find(x => wmSets(x).next >= 0) : null;
  if (done) h += '<p class="wm-done" id="wmDone">All ' + s.n + ' sets logged. Tap a set to change it.</p><button type="button" class="primary wm-log" id="wmOn" data-a="' + (nx ? 'wm-goto" data-k="' + nx.key : 'wm-finish') + '">' + (nx ? 'Next: ' + esc(EX[nx.key].name) : 'Finish Workout') + '</button>';
  else h += '<div class="wm-steps' + (ex.bw ? ' one' : '') + '">' + (ex.bw ? '' : '<div class="wm-step"><div><button type="button" data-a="wm-w" data-d="-1" aria-label="Less weight">−</button><button type="button" class="wm-val num" id="wmW" data-a="wm-pad" data-f="w" aria-label="Weight ' + wm.w + ', tap to type">' + wm.w + '</button><button type="button" data-a="wm-w" data-d="1" aria-label="More weight">+</button></div><span class="wm-unit">lb' + (ex.per ? ' each' : '') + '</span></div>') +
    '<div class="wm-step"><div><button type="button" data-a="wm-r" data-d="-1" aria-label="One rep fewer">−</button><button type="button" class="wm-val num" id="wmR" data-a="wm-pad" data-f="r" aria-label="Reps ' + wm.r + ', tap to type">' + wm.r + '</button><button type="button" data-a="wm-r" data-d="1" aria-label="One rep more">+</button></div><span class="wm-unit">reps</span></div></div>' + platesHTML(key, wm.w) +
    '<button type="button" class="primary wm-log" id="wmLog" data-a="wm-log">' + (editing ? 'Update Set ' + (idx + 1) : 'Log Set ' + (idx + 1)) + '</button>' +
    (editing ? '<div class="row"><button type="button" class="wm-btn sm danger" id="wmDel" data-a="wm-del">Delete set ' + (idx + 1) + '</button><button type="button" class="wm-btn sm" data-a="wm-editx">Cancel</button></div>' : '');
  h += '</div></div><div class="wm-nav quiet"><button type="button" class="wm-btn" data-a="wm-prev">‹ ' + (wm.i === 0 ? 'Warm-up' : 'Back') + '</button><button type="button" class="wm-btn hot" id="wmAsk" data-a="chat-open" data-who="me">Ask the coach</button>' +
    (wm.i < n - 1 ? '<button type="button" class="wm-btn" id="wmNext" data-a="wm-next">Next lift ›</button>' : '') + '<button type="button" class="wm-btn" id="wmFinish" data-a="wm-finish">Finish</button></div>';
  if (wm.swap || wm.takenOpen || wm.nfOpen) h += changeHTML(p);
  if (wm.photoOpen === key) h += livePhotoFullHTML(key, wm.pid); // version 42: the photo full screen, × to close
  return h;
}
const wmPatch = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
ACT['wm-warm'] = el => { wm.warm = clamp(wm.warm + Number(el.dataset.d), 0, 60); wmPatch('wmWarm', wm.warm); };
ACT['wm-warmlog'] = () => { const d = draft(wm.date); d.tm.minutes = String(wm.warm); d.liveTm = true; d.recovered = false; persistDrafts(); wm.i = 0; wmLoadEx(); wmDraw(); };
ACT['wm-w'] = el => { const p = wmSlots()[wm.i], step = Math.abs(EX[p.key].inc) || 5; wm.w = Math.max(0, Math.round((wm.w + Number(el.dataset.d) * step) * 100) / 100); wmPatch('wmW', wm.w); platesSync(p.key); };
ACT['wm-r'] = el => { wm.r = clamp(wm.r + Number(el.dataset.d), 0, 100); wmPatch('wmR', wm.r); };
ACT['wm-pip'] = el => { const p = wmSlots()[wm.i], s = wmSets(p), i = Number(el.dataset.i); if (s.reps[i] == null) return; wm.edit = i; wm.r = s.reps[i]; const w = EX[p.key].bw ? null : setW(wmM().ex[p.key], i); if (w != null) wm.w = w; /* Version 44: that set's own weight */ wm.err = ''; wmDraw(); };
ACT['wm-editx'] = () => { wmLoadEx(); wmDraw(); };
function wmWrite(i, value) { // one set into the draft, exactly as typing it into the lifting log would
  const p = wmSlots()[wm.i], key = p.key, d = draft(wm.date); d.ex[key] = d.ex[key] || { w: '', reps: [] };
  const e = d.ex[key]; while (e.reps.length <= i) e.reps.push('');
  if (!EX[key].bw) { // Version 44: every logged set keeps its own weight, and the lift's is that of the set just logged; after a delete, that of the last set left
    e.ws = e.reps.map((r, k) => (setDone(r) && k !== i ? String(setW(e, k) == null ? '' : setW(e, k)) : '')); e.reps[i] = value; if (value !== '') e.ws[i] = String(wm.w);
    const k = value !== '' ? i : e.reps.reduce((a, r, x) => (setDone(r) ? x : a), -1); e.w = k < 0 ? '' : e.ws[k];
  } else e.reps[i] = value;
  d.eqs = Object.assign({}, d.eqs, { [key]: eqOf(key) });
  d.recovered = false; delete state.formError[wm.date]; persistDrafts();
}
ACT['wm-log'] = el => {
  const slots = wmSlots(), p = slots[wm.i], s = wmSets(p), editing = wm.edit != null, i = editing ? wm.edit : s.next; if (i < 0) return;
  wmWrite(i, String(wm.r)); wm.err = ''; state.wmLogs = (state.wmLogs || 0) + 1; wm.justSet = p.key + ':' + i; wm.restOf = { key: p.key, reps: wmSets(p).reps, i };
  const r = el.getBoundingClientRect(); burst({ count: 16, x: (r.left + r.width / 2) / window.innerWidth, y: r.top / window.innerHeight }); // a small burst, in this person's style
  if (editing) { wmLoadEx(); wmDrawKeep(); return; }
  const after = wmSets(p), last = after.next < 0, nextSlot = last ? slots.slice(wm.i + 1).find(x => wmSets(x).next >= 0) : null;
  blurField(); wm.restDone = null;
  if (last && !nextSlot) { wm.rest = null; restStore(); wmLoadEx(); wmDrawKeep(); return; } // the last set of the last lift: no rest, straight to Finish
  const w = wkSet(wm.pid), to = last ? slots.indexOf(nextSlot) : wm.i;
  if (last && parkedWaiting()) wm.parkAsk = true;
  if (!w.auto) { wm.rest = null; wm.restKey = p.key; if (last) { wm.i = to; wmLoadEx(); } wmDrawKeep(); return; }
  // version 42: the small pill by default: stay on the exercise screen (or move to the next lift) with the next set ready
  if (w.restView !== 'full' || (last && w.after !== 'rest')) { restBegin(p.key, to, true); wm.i = to; wmLoadEx(); wmDrawKeep(); return; }
  restBegin(p.key, to, false); wm.view = 'rest'; wmDraw();
};
ACT['wm-del'] = () => { if (wm.edit == null) return; const p = wmSlots()[wm.i]; if (p) feltSet(p.key, wm.edit, null); wmWrite(wm.edit, ''); wmLoadEx(); wmDraw(); };
ACT['wm-swap'] = () => { wm.swap = true; wm.takenOpen = false; wm.nfOpen = false; wmDrawKeep(); }; // version 45: Change, the one button for a swap, a taken machine, something that hurts, or a machine this gym lacks
ACT['wm-goto'] = el => { wmGoKey(el.dataset.k); wm.err = ''; wmLoadEx(); wmDraw(); };
ACT['wm-swapto'] = el => { const d = draft(wm.date); d.swaps[el.dataset.base] = el.dataset.to; d.recovered = false; persistDrafts(); wmLoadEx(); wmDraw(); };
ACT['wm-notgym'] = async () => { const p = wmSlots()[wm.i]; if (!p) return; if (await notAtMyGym(p.base)) { wmLoadEx(); wmDraw(); } };
ACT['wm-prev'] = () => { if (wm.i >= 0) { wm.i--; wm.err = ''; wmLoadEx(); wmDraw(); } };
ACT['wm-next'] = () => { const n = wmSlots().length; if (wm.i < n - 1) { wm.i++; wm.err = ''; wmLoadEx(); wmDraw(); } };
function wmRestHTML() { return liveRestHTML(); }
function wmRestTick() {
  const r = wm.rest; if (!r) { if (wm.restDone) { // version 42: the green Go turns into "Rest done … ago" after 5 s, and goes after 15 min, without a redraw
    const c = $('#wmRestChip'), age = Date.now() - wm.restDone, want = age < 5000 ? 'go' : age < 15 * 60000 ? 'done' : '';
    if (c && (want === '' || (want === 'done' && c.classList.contains('go')))) wmKeepLog(() => { if (want) c.outerHTML = restChipHTML(); else c.remove(); }); else wmPatch('wmChipTime', wmTime(age)); } return; } // Log Set stays put when the chip changes size or goes
  const up = restMarks(r); wmPatch('wmChipTime', wmTime(r.end - Date.now() + 999)); restPaint();
  if (up && r.chip) wmRestEnd(true); // the pill turns into the green Go; the full screen waits on green until the set is started (version 45)
}
function wmRestEnd(timeUp) {
  if (!wm || !wm.rest) return;
  const r = wm.rest; wm.rest = null; wm.restDone = timeUp ? r.end : null; wm.justSet = null; wm.restOf = null; restStore();
  if (wm.view === 'rest') { if (!(r.toKey && wmGoKey(r.toKey))) wm.i = r.to; wm.view = 'main'; wmLoadEx(); }
  if (!wm.mini) wmDrawKeep(); else wmPillDraw();
}
ACT['wm-restadd'] = () => { restNudge(15); wmRestTick(); };
ACT['wm-restskip'] = () => { if (wm.rest) { wm.rest.skipped = true; wmRestEnd(false); } };
// the finish: a checkered flag, what was done, then the same save as the Save button
function wmLiftSummary() {
  const r = parseDraft(wm.date, wmM()), doc = r.doc, ex = doc.ex || {}, keys = Object.keys(ex); let sets = 0; const ups = [];
  keys.forEach(k => { const last = lastLog(k, wm.date); sets += ex[k].reps.filter(x => x != null).length;
    if (!EX[k].bw) { const top = topW(k, ex[k]), was = last && topW(k, last); if (top != null && was != null && (EX[k].inc < 0 ? top < was : top > was)) ups.push(EX[k].name + ' ' + was + ' → ' + top + ' lb'); } }); // Version 44: the heaviest set with reps (the least help on an assisted lift)
  return { r, sets, base: wm.base || 0, lb: volumeOf(ex).total, vol: volumeOf(ex), ups, lifts: keys.length, minutes: isNum(wm.finMin) ? wm.finMin : Math.round(wmElapsed() / 60000), warm: doc.treadmill ? doc.treadmill.minutes : 0, counts: r.kind === 'strength' && !!doc.qualifies, kind: r.kind, day: doc.day };
}
function wmPointsHTML() {
  const pid = wm.pid, o = otherPid(pid), b = wm.before, a = wm.after, lead = b[pid] <= b[o] && a[pid] > a[o], gain = a[pid] - b[pid];
  return '<div class="wm-sum" id="wmPoints"><div><span class="muted">This week\'s points</span><b class="num">' + b[pid] + ' → ' + a[pid] + (gain > 0 ? ' <span class="chip good">+' + gain + '</span>' : '') + '</b></div>' +
    (lead ? '<div id="wmLead"><span>🏁 You took the lead</span><b class="num">' + a[pid] + '–' + a[o] + '</b></div>' : '<div><span class="muted">' + esc(P(o).name) + '</span><b class="num">' + a[o] + '</b></div>') + '</div>';
}
const wmHeatAsk = () => atHealthplex(wm.pid) && wm.date === todayIso() && !heatDone(wm.pid, wm.date) ? '<button type="button" class="chipbtn" id="wmHeat" data-a="wm-heat">' + icon('sauna') + ' Sauna, steam or whirlpool after?</button>' : '';
function wmLiftFinishHTML() {
  const s = wm.sum || wmLiftSummary(), slots = wmSlots().length || 1;
  let h = wmTopHTML(slots + 1, slots, 1) + '<div class="wm-body wm-finv"><div class="wm-fintitle"><h2 id="wmFinishTitle">' + (wm.saved ? 'Saved' : 'Finish line') + '</h2>' + (motionOf() === 'full' ? wmFlag('chk', true) : '') + '</div>' +
    '<div class="wm-stats" id="wmSummary"><div><b class="num" id="wmFinMin">' + (wm.saved ? wmNum(s.base + s.minutes) : s.minutes) + '</b><span>min</span></div><div><b class="num">' + wmNum(s.sets) + '</b><span>' + (s.sets === 1 ? 'set' : 'sets') + '</span></div>' +
    '<button type="button" id="wmVolBtn" data-a="wm-vol" aria-expanded="' + !!wm.volOpen + '" aria-label="Total volume, weight times reps: ' + commas(s.lb) + ' lb"><b class="num">' + wmNum(s.lb) + '</b><span>lb moved ›</span></button></div>' + (wm.volOpen ? wmVolHTML(s) : '') +
    // Version 44: added to a workout already saved that day, the sets are the whole day's: the minutes say which part they are
    (wm.saved ? '' : '<div class="wm-minrow"><span class="muted" id="wmMinLabel">' + (!s.base ? 'Minutes from the live clock' : 'New minutes, ' + s.base + ' already saved') + '</span><button type="button" class="wm-btn sm" data-a="wm-fmin" data-d="-1" aria-label="One minute less">−</button><button type="button" class="wm-btn sm" data-a="wm-fmin" data-d="1" aria-label="One minute more">+</button></div>') +
    '<p class="wm-counts" id="wmCounts">' + (s.kind === 'strength' ? (s.counts ? 'Counts as a lift day' : 'Not a lift day yet') + ' · ' + esc(wmDayName(s.day)) : s.kind === 'cardio' ? 'Warm-up only' : 'Nothing logged') + '</p>';
  if (wm.err) h += '<p class="banner bad" id="wmErr">' + esc(wm.err) + '</p>';
  if (wm.saved) h += wmPointsHTML() + wmHeatAsk();
  h += rateHTML();
  return h + '</div><div class="wm-nav fin">' + (wm.saved ? '<button type="button" class="primary wm-log" id="wmDoneBtn" data-a="wm-done">Done</button>' : '<button type="button" class="wm-btn" data-a="wm-unfinish">Back to the lifts</button><button type="button" class="primary wm-log" id="wmSave" data-a="wm-save">Save Workout</button>') + '</div>';
}
const wmVolHTML = s => '<div class="wm-vol" id="wmVol">' + s.vol.lines.map(l => '<div><span>' + esc(l.name) + '</span><span class="num tiny">' + esc(l.text) + '</span></div>').join('') + (s.vol.lines.some(l => EX[l.key].per) ? '<p class="tiny muted">Dumbbells logged "each hand" count both dumbbells.</p>' : '') + '</div>';
// version 39: the breakdown opens and closes in place; the rest of the finish screen (and where it is scrolled) stays as it is
ACT['wm-vol'] = () => {
  wm.volOpen = !wm.volOpen; if (wm.sum) wm.sum = wmLiftSummary();
  const btn = $('#wmVolBtn'), box = $('#wmSummary'); if (!btn || !box) { wmDraw(); return; }
  const old = $('#wmVol'); if (old) old.remove();
  if (wm.volOpen) box.insertAdjacentHTML('afterend', wmVolHTML(wm.sum || wmLiftSummary()));
  btn.setAttribute('aria-expanded', String(!!wm.volOpen));
};
ACT['wm-fmin'] = el => { wm.finMin = clamp((isNum(wm.finMin) ? wm.finMin : 0) + Number(el.dataset.d), 1, 300); wmPatch('wmFinMin', wm.finMin); };
ACT['wm-finish'] = () => { blurField(); rateFill(); wm.restHeld = wm.rest || null; if (wm.rest) { wm.rest = null; restStore(); } wm.finMin = Math.max(1, Math.round(wmElapsed() / 60000)); wm.view = 'finish'; wm.err = ''; wm.sum = null; wm.counted = false; wmDraw(); burst({ kind: 'flags', count: 40, y: 0.4 }); }; // the burst is Full only
ACT['wm-unfinish'] = () => { // going back drops what was typed on the finish screen: the next Finish starts from the clock again
  wm.view = 'main'; wm.err = ''; wm.fin = null; wm.finMin = null;
  const r = wm.restHeld; wm.restHeld = null; if (r) { if (r.end > Date.now()) { wm.rest = Object.assign(r, { chip: true }); restStore(); } else if (r.chip) wm.restDone = r.end; } // Version 44: the rest timer ran on meanwhile
  wmDraw();
};
ACT['wm-save'] = async () => { // the same save as the Save button: same rules, same celebration, same lift-day credit
  if (wm.view === 'quit') rateFill();
  const s = wmLiftSummary(); if (s.r.errors.length) { wm.err = s.r.errors[0]; wmDraw(); return; }
  if (state.selDate !== wm.date) state.selDate = wm.date;
  state.stripWs = null; // the week strip shows the week of the day just saved
  const d = state.drafts[wm.date]; if (d) { delete d.wm; d.live = { min: s.minutes, tm: !!d.liveTm }; } // the record is the lifting log's own; "in progress" ends here
  const ok = await save();
  if (!wm) return;
  if (!ok) { wm.err = 'Not saved. Your sets are kept on this phone: try again.'; const d2 = state.drafts[wm.date]; if (d2) { d2.wm = { at: Date.now(), ms: wmElapsed(), title: wm.plan.title }; if (wm.name) d2.wm.name = wm.name; persistDrafts(); } wm.view = 'finish'; wmDraw(); return; }
  wm.sum = s; wm.saved = true; wm.after = scoreSnapshot(); wm.view = 'finish'; wm.err = ''; wmDraw();
};
ACT['wm-done'] = () => wmClose();
ACT['wm-heat'] = () => { wmClose(); ACT['heat-open'](); };

/* --- timed sessions: cardio, guided, recovery --- */
function wmStagesInit(resume) {
  const s = resume ? lsGet(WM_KEY, null) : null;
  if (s && Array.isArray(s.st)) { wm.plan = s.plan; wm.st = s.st; wm.si = clamp(s.si || 0, 0, s.plan.stages.length - 1); wm.ms = s.ms || 0; }
  else { wm.st = wm.plan.stages.map(x => ({ ms: 0, on: false, at: 0, laps: 0, sets: {}, iv: false, min: x.min, room: HEAT_KEYS.includes(x.act) ? x.act : 'hpsauna', done: false })); wm.si = 0; }
}
const wmStore = () => { if (wm && wm.plan.kind !== 'lift') lsSet(WM_KEY, { pid: wm.pid, date: wm.date, plan: wm.plan, st: wm.st, si: wm.si, ms: wmElapsed() }); };
const wmStageMs = i => { const s = wm.st[i]; return s.ms + (s.on ? Date.now() - s.at : 0); }; // time spent
const wmStagePos = i => wmStageMs(i) + (wm.st[i].skip || 0); // Version 44: where a stretch is in its list: the time spent plus what "Next stretch" passed over, which never counts as minutes
const wmStageAny = () => wm.st.some((s, i) => wmStageMs(i) >= 1000 || s.laps > 0 || Object.keys(s.sets).length);
const stretchPlan = stage => { const out = []; for (let r = 0; r < (stage.rounds || 1); r++) STRETCHES.forEach(x => out.push(x)); return out; };
function stretchAt(stage, ms) { // which stretch the clock is in, and how long is left of it
  const list = stretchPlan(stage); let t = 0;
  for (let i = 0; i < list.length; i++) { const len = list[i].sec * 1000; if (ms < t + len) return { i, n: list.length, x: list[i], left: t + len - ms, start: t, len }; t += len; }
  return { i: list.length, n: list.length, x: null, left: 0, start: t, len: 0 };
}
function wmStageHTML() {
  const st = wm.plan.stages, i = wm.si, g = st[i], s = wm.st[i], ms = wmStageMs(i), a = ACTS[g.act], n = st.length;
  let h = wmTopHTML(n, i, (i + clamp(wmStagePos(i) / (g.min * 60000), 0, 1)) / n) + '<div class="wm-body wm-center"><div class="eyebrow">' + (n > 1 ? 'Part ' + (i + 1) + ' of ' + n + ' · ' : '') + esc(wm.plan.title) + '</div><h2 id="wmName">' + esc(g.name) + '</h2>';
  const big = '<div class="wm-bigtime num" id="wmStageTime">' + wmTime(ms) + '</div>', toggle = '<button type="button" class="wm-btn' + (s.on ? '' : ' on') + '" id="wmToggle" data-a="wm-toggle">' + (s.on ? 'Pause' : ms > 0 ? 'Resume' : 'Start timer') + '</button>';
  // version 45: a moving picture for the machines and the track
  if (g.type === 'laps' || g.type === 'timer') { const f = ACT_FIG[g.act]; if (f) h = h.replace('<div class="wm-body wm-center">', '<div class="wm-body wm-center wm-hasdemo"><div class="wm-demo" id="wmDemo">' + figStageHTML(f, 'wm', g.name) + '</div>'); }
  if (g.type === 'laps') {
    const run = g.act === 'hprun';
    h += '<p class="wm-target">8 laps = 1 mile' + (run ? ' · run 1 lap, walk 1 lap' : '') + '</p>' + big +
      '<div class="wm-stat" id="wmLapStats"><div><b class="num" id="wmLaps">' + s.laps + '</b><span>laps</span></div><div><b class="num" id="wmMiles">' + (s.laps / TRACK_LAPS).toFixed(s.laps % 4 === 0 ? 1 : 2) + '</b><span>miles</span></div><div><b class="num" id="wmPace">' + wmPace(s.laps, ms) + '</b><span>min / mile</span></div></div>' +
      '<button type="button" class="primary wm-tap" id="wmLap" data-a="wm-lap">' + (run ? (s.laps % 2 === 0 ? 'Run' : 'Walk') + ' Lap Done' : 'Lap Done') + '</button>' +
      '<div class="row" style="justify-content:center">' + toggle + '<button type="button" class="wm-btn" id="wmLapUndo" data-a="wm-lapundo"' + (s.laps ? '' : ' disabled') + '>−1 lap</button></div>';
  } else if (g.type === 'lengths') {
    h += '<p class="wm-target">One length is ' + POOL_YARDS + ' yards. Rest at the wall whenever you like.</p>' + big +
      '<div class="wm-stat"><div><b class="num" id="wmLaps">' + s.laps + '</b><span>lengths</span></div><div><b class="num" id="wmMiles">' + s.laps * POOL_YARDS + '</b><span>yards</span></div></div>' +
      '<button type="button" class="primary wm-tap" id="wmLap" data-a="wm-lap">Length Done</button><div class="row" style="justify-content:center">' + toggle + '<button type="button" class="wm-btn" id="wmLapUndo" data-a="wm-lapundo"' + (s.laps ? '' : ' disabled') + '>−1 length</button></div>';
  } else if (g.type === 'circuit') {
    const gk = clamp(Number(s.gk) || 0, 0, CIRCUIT.length - 1), gkey = GD_STATIONS[gk];
    h = h.replace('<div class="wm-body wm-center">', '<div class="wm-body wm-center wm-hasdemo"><div class="wm-demo" id="wmDemo" data-station="' + gk + '">' + figStageHTML(gkey, 'wm', CIRCUIT[gk], wmHowBtn(gkey)) + '</div>');
    h += '<p class="wm-target">One or two easy sets of 10 to 12 on each machine. Tap a machine after each set.</p>' + big + '<div class="wm-stations" id="wmStations">' +
      CIRCUIT.map((name, k) => '<div class="wm-strow' + (k === gk ? ' cur' : '') + '"><button type="button" class="wm-btn" data-a="wm-station" data-k="' + k + '"><span>' + name + mySetLine(wm.pid, GD_STATIONS[k]) + '</span><b class="num">' + (s.sets[k] || 0) + ' set' + ((s.sets[k] || 0) === 1 ? '' : 's') + '</b></button>' +
        '<button type="button" class="wm-btn sm" data-a="wm-sthow" data-k="' + k + '" aria-haspopup="dialog" aria-label="How to use the ' + name.toLowerCase() + ' machine">How to</button></div>').join('') + '</div><div class="row" style="justify-content:center">' + toggle + '</div>';
  } else if (g.type === 'stretch') {
    const at = stretchAt(g, wmStagePos(i));
    if (at.x) h = h.replace('<div class="wm-body wm-center">', '<div class="wm-body wm-center wm-hasdemo"><div class="wm-demo" id="wmDemo">' + figStageHTML(at.x.g, 'wm', at.x.name, wmHowBtn(at.x.g)) + '</div>');
    h += at.x ? '<p class="wm-target" id="wmStretchN">Stretch ' + (at.i + 1) + ' of ' + at.n + '</p><div class="wm-bigtime num" id="wmStageTime">' + wmTime(at.left + 999) + '</div><h3 id="wmStretchName">' + esc(at.x.name) + '</h3><p class="wm-cue" id="wmStretchCue">' + esc(at.x.cue) + '</p>' +
      '<div class="row" style="justify-content:center">' + toggle + '<button type="button" class="wm-btn" id="wmStretchNext" data-a="wm-stretchnext">Next stretch ›</button></div>'
      : '<p class="wm-done" id="wmStretchDone">Stretching done. Nice and loose.</p>';
  } else if (g.type === 'heat') {
    const left = s.min * 60000 - ms, over = left <= 0 && ms > 0;
    h += '<div class="seg" id="wmRooms" aria-label="Which room">' + HEAT_KEYS.map(k => '<button type="button" data-a="wm-room" data-k="' + k + '" class="' + (s.room === k ? 'on' : '') + '" aria-pressed="' + (s.room === k) + '">' + ACTS[k].name + '</button>').join('') + '</div>' +
      '<div class="wm-bigtime num" id="wmStageTime">' + wmTime(Math.max(0, left) + (over ? 0 : 999)) + '</div>' +
      (over ? '<p class="wm-done" id="wmHeatOver">Time. Step out, cool down and drink water.</p>' // version 43: the water button is gone, the advice stays
        : '<div class="row" style="justify-content:center"><button type="button" class="wm-btn" data-a="wm-heatmin" data-d="-5"' + (s.min <= 5 ? ' disabled' : '') + '>−5 min</button>' + toggle + '<button type="button" class="wm-btn" data-a="wm-heatmin" data-d="5"' + (s.min >= 20 ? ' disabled' : '') + '>+5 min</button></div>') +
      '<p class="tiny muted" id="wmHeatNote">' + HEAT_NOTE + '</p>';
  } else {
    h += '<p class="wm-target">' + (a ? esc(a.desc) : 'Pick a Fitness+ workout and keep the pace easy.') + '</p>' + big + '<p class="wm-cue" id="wmSeg">' + wmSegText(s, ms, g) + '</p>' +
      '<div class="row" style="justify-content:center">' + toggle + '<button type="button" class="wm-btn' + (s.iv ? ' on' : '') + '" id="wmIv" data-a="wm-iv" aria-pressed="' + !!s.iv + '">Intervals: 1 min hard, 2 easy</button></div>';
  }
  if (a && a.cls) h += '<p class="tiny muted" id="wmClsTag">' + classTag(a) + '</p>';
  h += '</div><div class="wm-nav">' + (i > 0 ? '<button type="button" class="wm-btn" data-a="wm-sprev">‹ Back</button>' : '') +
    (i < n - 1 ? '<button type="button" class="wm-btn on" id="wmNext" data-a="wm-snext">Next: ' + esc(st[i + 1].name) + ' ›</button>' : '') + '<button type="button" class="wm-btn' + (i === n - 1 ? ' on' : '') + '" id="wmFinish" data-a="wm-sfinish">Finish</button></div>';
  return h;
}
const wmPace = (laps, ms) => laps > 0 && ms >= 1000 ? wmTime(ms / (laps / TRACK_LAPS)) : '–';
const wmSegText = (s, ms, g) => s.iv ? (ms % 180000 < 60000 ? 'Hard · ' + wmTime(60000 - ms % 180000 + 999) + ' left' : 'Easy · ' + wmTime(180000 - ms % 180000 + 999) + ' left') : 'Target ' + g.min + ' min · any pace you can talk through';
function wmStageTick() {
  const i = wm.si, g = wm.plan.stages[i], s = wm.st[i], ms = wmStageMs(i); if (!s.on) return;
  const lap = $('#wmStrip') && $('#wmStrip').children[i]; if (lap) lap.style.setProperty('--f', clamp(wmStagePos(i) / (g.min * 60000), 0, 1).toFixed(3));
  if (g.type === 'stretch') { const at = stretchAt(g, wmStagePos(i)); if (!at.x || String(at.i + 1) !== ((($('#wmStretchN') || {}).textContent || '').split(' ')[1] || '')) { if (!at.x) { s.ms = ms; s.on = false; wmStore(); } wmDraw(); return; } wmPatch('wmStageTime', wmTime(at.left + 999)); return; }
  if (g.type === 'heat') { const left = s.min * 60000 - ms; if (left <= 0) { s.ms = s.min * 60000; s.on = false; try { buzz('heat'); } catch (e) { /* not supported */ } wmStore(); wmDraw(); return; } wmPatch('wmStageTime', wmTime(left + 999)); return; }
  wmPatch('wmStageTime', wmTime(ms));
  if (g.type === 'laps') wmPatch('wmPace', wmPace(s.laps, ms)); else if (g.type === 'timer') wmPatch('wmSeg', wmSegText(s, ms, g));
}
function wmRun(on) { const s = wm.st[wm.si]; if (on === s.on) return; if (on) { s.on = true; s.at = Date.now(); } else { s.ms = wmStageMs(wm.si); s.on = false; } }
ACT['wm-toggle'] = () => { const s = wm.st[wm.si]; wmRun(!s.on); wmStore(); wmDraw(); };
ACT['wm-lap'] = () => { const s = wm.st[wm.si]; s.laps++; wmRun(true); wmStore(); state.wmLogs = (state.wmLogs || 0) + 1; wmDraw(); }; // the first lap starts the clock
ACT['wm-lapundo'] = () => { const s = wm.st[wm.si]; if (s.laps > 0) { s.laps--; wmStore(); wmDraw(); } };
ACT['wm-station'] = el => { const s = wm.st[wm.si], k = el.dataset.k; s.sets[k] = (s.sets[k] || 0) + 1; s.gk = Number(k); wmRun(true); wmStore(); wmDraw(); };
ACT['wm-sthow'] = el => { const s = wm.st[wm.si], k = Number(el.dataset.k); s.gk = k; wmStore(); ACT['wm-howto']({ dataset: { k: GD_STATIONS[k] } }); }; // the picture switches to that machine and its card opens over the list
ACT['wm-iv'] = () => { const s = wm.st[wm.si]; s.iv = !s.iv; wmStore(); wmDraw(); };
ACT['wm-stretchnext'] = () => { const g = wm.plan.stages[wm.si], s = wm.st[wm.si], at = stretchAt(g, wmStagePos(wm.si)); if (!at.x) return; s.skip = (s.skip || 0) + at.left; wmStore(); wmDraw(); };
ACT['wm-room'] = el => { wm.st[wm.si].room = el.dataset.k; wmStore(); wmDraw(); };
ACT['wm-heatmin'] = el => { const s = wm.st[wm.si]; s.min = clamp(s.min + Number(el.dataset.d), 5, 20); wmStore(); wmDraw(); };
ACT['wm-sprev'] = () => { if (wm.si > 0) { wmRun(false); wm.si--; wmStore(); wmDraw(); } };
ACT['wm-snext'] = () => { if (wm.si < wm.plan.stages.length - 1) { wmRun(false); wm.si++; wmStore(); wmDraw(); } };
// What the session logs: every moving part as ONE activity (minutes, with laps, miles or station sets in its note),
// and a recovery room, if it was used, as its own recovery entry that does not count toward active minutes.
const wmMeasured = i => { const s = wm.st[i], ms = wmStageMs(i); return Math.max(ms >= 20000 || s.laps > 0 || Object.keys(s.sets).length ? 1 : 0, Math.round(ms / 60000)); };
const wmInt = (v, max) => { const n = Math.round(Number(v)); return isFinite(n) && n > 0 ? Math.min(max, n) : 0; };
function wmStageOutcome() {
  const parts = [], notes = []; let min = 0, heat = null, first = null;
  wm.plan.stages.forEach((g, i) => { const f = wm.fin && wm.fin[i], s = f ? Object.assign({}, wm.st[i], { laps: wmInt(f.laps, 400) }) : wm.st[i], m = f ? wmInt(f.min, 300) : wmMeasured(i); // typed on the finish screen, or what the clock measured
    if (g.type === 'heat') { if (m > 0) heat = { k: s.room, min: Math.min(20, m) }; return; }
    if (!m) return; first = first || g; min += m; parts.push(g.name);
    notes.push(g.name + ' ' + m + ' min' + (g.type === 'laps' && s.laps ? ', ' + s.laps + ' lap' + (s.laps === 1 ? '' : 's') + ' (' + milesText(s.laps) + ')' : g.type === 'lengths' && s.laps ? ', ' + s.laps + ' length' + (s.laps === 1 ? '' : 's') + ' (' + s.laps * POOL_YARDS + ' yd)' : '') +
      (g.type === 'circuit' && Object.keys(s.sets).length ? ': ' + CIRCUIT.map((nm, k) => s.sets[k] ? nm.toLowerCase() + ' ' + s.sets[k] : '').filter(Boolean).join(', ') : '') + (s.iv ? ', intervals' : '')); });
  return { min, heat, first, name: parts.join(' + '), note: notes.length === 1 && parts.length === 1 ? notes[0].replace(parts[0] + ' ', '').replace(/^\d+ min[,:]? ?/, '') : notes.join(' · ') };
}
const wmStageSumHTML = o => '<div><span class="muted" id="wmSumName">' + esc(o.name || 'Movement') + '</span><b class="num" id="wmSumMin">' + wmNum(o.min, ' min') + '</b></div>' + (o.note ? '<div class="wide"><span class="muted" id="wmSumNote">' + esc(o.note) + '</span></div>' : '') +
  (o.heat ? '<div><span class="muted">' + ACTS[o.heat.k].name + ' · recovery</span><b class="num" id="wmSumHeat">' + o.heat.min + ' min</b></div>' : '');
function wmStagesFinishHTML() {
  const o = wm.out || wmStageOutcome(), n = wm.plan.stages.length;
  let h = wmTopHTML(n, n - 1, 1) + '<div class="wm-body wm-finv"><div class="wm-fintitle"><h2 id="wmFinishTitle">' + (wm.saved ? 'Logged' : 'Finish line') + '</h2>' + (motionOf() === 'full' ? wmFlag('chk', true) : '') + '</div>';
  // before logging, every part can be corrected: the timer may have been paused, or never started
  if (!wm.saved && wm.fin) h += '<div class="wm-fin" id="wmFin">' + wm.plan.stages.map((g, i) => { const f = wm.fin[i], unit = g.type === 'laps' ? 'Laps' : g.type === 'lengths' ? 'Lengths' : '';
    return '<div class="wm-finrow" data-fin="' + i + '"><b>' + esc(g.type === 'heat' ? ACTS[wm.st[i].room].name : g.name) + '</b><label class="f">Minutes<input type="number" inputmode="numeric" pattern="[0-9]*" min="0" max="' + (g.type === 'heat' ? 20 : 300) + '" data-wmf="min" data-i="' + i + '" value="' + esc(f.min) + '"></label>' +
      (unit ? '<label class="f">' + unit + '<input type="number" inputmode="numeric" pattern="[0-9]*" min="0" max="400" data-wmf="laps" data-i="' + i + '" value="' + esc(f.laps) + '"></label>' : '<span></span>') + '</div>'; }).join('') +
    '<p class="tiny muted">Fix anything the timer missed before you log it.</p></div>';
  h += '<div class="wm-sum" id="wmSummary">' + wmStageSumHTML(o) + '</div>';
  if (wm.err) h += '<p class="banner bad" id="wmErr">' + esc(wm.err) + '</p>';
  if (wm.saved) h += wmPointsHTML() + (o.heat ? '' : wmHeatAsk()) + '</div><div class="wm-nav fin"><button type="button" class="primary wm-log" id="wmDoneBtn" data-a="wm-done">Done</button>';
  else h += '</div><div class="wm-nav fin"><button type="button" class="wm-btn" data-a="wm-unfinish">Back</button><button type="button" class="primary wm-log" id="wmSave" data-a="wm-stagelog"' + (o.min || o.heat ? '' : ' disabled') + '>Log ' + (o.min ? o.min + ' min' : o.heat ? ACTS[o.heat.k].name.toLowerCase() : 'it') + '</button>';
  return h + '</div>';
}
ACT['wm-sfinish'] = () => {
  wmRun(false); wmStore(); wm.out = null; wm.counted = false;
  wm.fin = wm.plan.stages.map((g, i) => ({ min: String(g.type === 'heat' ? Math.min(20, wmMeasured(i)) : wmMeasured(i)), laps: g.type === 'laps' || g.type === 'lengths' ? String(wm.st[i].laps) : '' }));
  wm.view = 'finish'; wm.err = ''; wmDraw(); burst({ kind: 'flags', count: 40, y: 0.4 }); // the burst is Full only
};
// typing on the finish screen changes what will be logged; the button and the summary follow without a redraw
wmEl.addEventListener('input', e => {
  const el = e.target; if (!wm || !wm.fin || !el.dataset || !el.dataset.wmf || !wm.fin[el.dataset.i]) return;
  wm.fin[el.dataset.i][el.dataset.wmf] = el.value; wm.counted = true;
  const o = wmStageOutcome(), b = $('#wmSave'), sm = $('#wmSummary');
  if (b) { b.textContent = 'Log ' + (o.min ? o.min + ' min' : o.heat ? ACTS[o.heat.k].name.toLowerCase() : 'it'); b.disabled = !(o.min || o.heat); }
  if (sm) sm.innerHTML = wmStageSumHTML(o); // the whole summary: a note or a recovery row can appear or go as the fields change
});
ACT['wm-stagelog'] = async () => { // the same logging as the activity menu, or the lifting log's treadmill entry
  wm.st.forEach((s, i) => { if (s.on) { s.ms = wmStageMs(i); s.on = false; } });
  const o = wmStageOutcome(), felt = wm.plan.felt || null, now = new Date().toISOString(); if (!o.min && !o.heat) { wm.err = 'Nothing to log yet.'; wm.view = 'finish'; wmDraw(); return; }
  let ok = true;
  if (o.min && o.first.act === 'treadmill') { // the lifting log's own treadmill day
    if (state.selDate !== wm.date) state.selDate = wm.date;
    treadmillDraft(wm.date, o.min, felt); ok = await save();
  } else if (o.min) {
    const a = ACTS[o.first.act] || ACTS.other, before = scoreSnapshot();
    ok = await logActivity(wm.date, { id: uid(), a: ACTS[o.first.act] ? o.first.act : 'other', name: o.name, min: o.min, feel: null, hurt: false, note: o.note.slice(0, 200), mv: a.mv !== false, at: now }, felt);
    if (ok) celebrate(o.min + ' min logged.', { before, force: dayInfo(wm.pid, wm.date).active });
  }
  if (ok && o.heat) ok = await logActivity(wm.date, { id: uid(), a: o.heat.k, name: ACTS[o.heat.k].name, min: o.heat.min, feel: null, hurt: false, note: '', mv: false, at: now }, felt);
  if (!wm) return;
  if (!ok) { wm.err = 'Not logged. Try again.'; wm.view = 'finish'; wmDraw(); return; }
  lsSet(WM_KEY, null); wm.out = o; wm.saved = true; wm.after = scoreSnapshot(); wm.view = 'finish'; wm.err = ''; wmDraw();
};
