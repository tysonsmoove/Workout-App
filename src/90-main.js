/* ---------- Page chrome and the render loop ---------- */
const main = $('#main'), ovRoot = $('#ov');
let typing = false, pendingRender = false;
// a text field in the page, or in the lift sheet (the one sheet that is redrawn with the page)
const isTextField = el => !!(el && el.matches && el.matches('input[type=number], input[type=text], input[type=search], textarea') && (main.contains(el) || (liftOpen() && ovRoot.contains(el))));
function stripHTML() {
  const pid = me(), t = todayIso(), ws = weekStart(t), g = weekGoals(pid, ws), sc = weekScore(pid, ws), o = otherPid(pid), os = weekScore(o, ws);
  const pips = (n, of, cls) => '<span class="pips">' + Array.from({ length: of }, (_, i) => '<span class="pip ' + cls + (i < n ? ' on' : '') + '"></span>').join('') + '</span>';
  let h;
  // the strip counts the same days against the same locked goals as the score, so the two always agree
  if (g.plan === 'program') { const w = weekStats(t); h = '<span>Activity <b id="actCount">' + w.activity + '/' + w.goal + '</b>' + pips(w.activity, w.goal, '') + '</span><span>Lifts <b id="liftCount">' + w.lifts + '/' + w.liftGoal + '</b>' + pips(w.lifts, w.liftGoal, 'lift') + '</span>'; }
  else h = '<span>Active days <b id="actCount">' + sc.active + '/' + g.goal + '</b>' + pips(sc.active, g.goal, '') + '</span><span>Minutes <b id="minCount">' + sc.minutes + '</b></span>';
  return h + '<a href="#compete" aria-label="Weekly score">Score <b id="myScore">' + sc.total + '</b> · ' + esc(P(o).name) + ' <b id="theirScore">' + os.total + '</b></a>';
}
// each tab has a large title at the top of the page that shrinks into the bar above it once it scrolls away
const TAB_TITLE = { train: 'Train', fuel: 'Fuel', coach: 'Coach', compete: 'Compete', me: 'Me' };
const largeTitle = tab => '<div class="ltitle" id="largeTitle"><h1 id="pageTitle">' + TAB_TITLE[topTab(tab)] + '</h1></div>' +
  (tab === 'train' || tab === 'program' || tab === 'history' || tab === 'compete' ? '<div class="strip" id="strip">' + stripHTML() + '</div>' : '');
function navScrolled() { const nb = $('#navbar'); if (nb) nb.classList.toggle('scrolled', window.scrollY > 34); }
window.addEventListener('scroll', navScrolled, { passive: true });
function renderChrome() {
  const pid = me(), p = P(pid), t = todayIso();
  $('#todayLine').textContent = nice(t) + (p.place ? ' · ' + p.place : '');
  $('#whoBtn').innerHTML = avatarHTML(pid) + '<span class="sr">' + esc(p.name) + '</span>';
  const st = $('#strip'); if (st) st.innerHTML = stripHTML();
  $('#navTitle').textContent = TAB_TITLE[topTab(state.tab)] || '';
  const kb = $('#coachKnowBtn'); if (kb) kb.hidden = !(state.tab === 'coach' && state.coachSeg !== 'team' && !!state.pid); // version 28: "What the coach knows" sits in the title bar
  tabbarChrome();
}
function banners() {
  let html = lockResetBanner(me());
  if (state.storage === 'local') html += '<div class="banner">Saving in this browser only. Nothing here syncs to your account until you open the page signed in.</div>';
  if (state.cantWrite) html += '<div class="banner bad">This account can view the shared log but not save to it. Ask the owner to invite you as an Editor from the Share menu.</div>';
  if (state.storage === 'nodb') html += '<div class="banner bad">Your account log can\'t be reached right now, so nothing can be saved. Lifting inputs stay on this phone as drafts. Reload the page to try again.</div>';
  if (state.stale) html += '<div class="banner">Still loading your log. What you see may be out of date.</div>';
  if (state.localOnly && state.localOnly.length) html += '<div class="banner"><span>' + state.localOnly.length + ' entr' + (state.localOnly.length === 1 ? 'y' : 'ies') + ' saved in this browser ' + (state.localOnly.length === 1 ? 'is' : 'are') + ' not in your account.</span><div class="row"><button type="button" class="small" id="importBtn">Import to account</button><button type="button" class="small" id="importDismiss">Not now</button></div></div>';
  if (state.importNote) html += '<div class="banner good"><span>' + esc(state.importNote) + '</span><div class="row"><button type="button" class="small" id="importOk">OK</button></div></div>';
  return html;
}
// Open <details> are remembered across a redraw of the same tab, so a save from the other phone does not fold them shut.
const detKey = d => d.dataset.dk || (d.dataset.hdate ? 'h:' + d.dataset.hdate : '');
let drawnTab = null;
// placeholders: only while an account log is loading, and for 1.2 s at most; after that the page shows what it has
// (with "Loading your log" where saving waits), so typing early still works the way it always has
const skelUntil = Date.now() + 1200; let skelT = 0;
const skelOn = () => !!state.pid && !state.ready && state.storage !== 'local' && state.storage !== 'nodb' && Date.now() < skelUntil;
const skelHTML = tab => '<div class="skel" aria-hidden="true">' + (tab === 'train' || tab === 'compete' ? '<i class="s"></i>' : '') + (tab === 'train' ? '<i class="t" style="width:100%;height:36px"></i>' : '') + (tab === 'coach' ? '<i class="t" style="width:100%;height:34px"></i>' : '') + '<i class="c"></i><i class="c2"></i><i class="c2"></i></div><p class="sr">Loading</p>';
function newDay() { if (state.ready) openWeek(false); } // a new day can start a new week, bring last week's result, and close an older week
function render(focusSel) {
  if (wmFull()) { wm.stale = true; return; } // workout mode covers the page (minimized, the app works as usual): nothing behind it is redrawn until it closes
  if (typing) { pendingRender = true; return; }
  // Version 41: the Add sheet's switch (Log it / Start live) saves the profile, and that save would redraw the whole page
  // under the open sheet, the week strip with it. The page under it waits until the sheet closes (renderOv draws it then).
  if (state.ov && state.ov.type === 'add' && state.ov.hold41) { pendingRender = true; return; }
  pendingRender = false;
  document.documentElement.classList.toggle('nopid', !state.pid); // nothing is drawn for a profile nobody has chosen yet
  if (rollDay()) setTimeout(newDay, 0);
  renderChrome();
  if (lockGate()) return; // Version 26: a profile with a passcode shows nothing until the right code (or a remembered phone)
  const tab = state.tab, plan = P(me()).plan;
  // Version 26: while the account log is still arriving (the first moments only), placeholder shapes at the real size
  if (skelOn()) { main.innerHTML = largeTitle(tab) + skelHTML(tab); drawnTab = null; main.dataset.tab = topTab(tab); clearTimeout(skelT); skelT = setTimeout(() => { if (!state.ready) render(); }, Math.max(50, skelUntil - Date.now())); navScrolled(); return; }
  let html = largeTitle(tab) + banners();
  if (tab === 'train' || tab === 'program' || tab === 'history') html += subnav();
  html += tab === 'train' ? (plan === 'program' ? renderTrain() : renderMove())
    : tab === 'program' ? (plan === 'program' ? renderProgram() : renderPlanChoice())
    : tab === 'history' ? renderHistory() : tab === 'fuel' ? renderFuel() : tab === 'coach' ? renderCoach() : tab === 'compete' ? renderCompete() : renderMe();
  const y = window.scrollY, open = {};
  if (drawnTab === tab) main.querySelectorAll('details[open]').forEach(d => { const k = detKey(d); if (k) open[k] = true; });
  main.innerHTML = html; drawnTab = tab; main.dataset.tab = topTab(tab);
  main.querySelectorAll('details').forEach(d => { if (open[detKey(d)]) d.open = true; });
  bind(main);
  navAfterRender(); // the week strip goes back to the week it was showing
  if (liftOpen() || (state.ov && (state.ov.type === 'plan' || state.ov.type === 'month'))) renderOv(); // the lift sheet and the plan sheet show what the page under them shows: they are redrawn with it
  if (focusSel) { const el = $(focusSel); if (el) el.focus({ preventScroll: true }); }
  if (Math.abs(window.scrollY - y) > 2) { barHush(); window.scrollTo(0, y); } // a redraw keeps the place without shrinking the tab bar
  if (state.scrollTo) { const el = document.getElementById(state.scrollTo); state.scrollTo = null; if (el) { barHush(); el.scrollIntoView({ block: 'start' }); } }
  navScrolled(); if (tab === 'coach') coachAfter(); if (typeof motionAfter === 'function') motionAfter(tab);
}

/* ---------- Live (no re-render) updates while typing in the lifting log ---------- */
function refreshLive(date) {
  const m = model(date);
  const sl = $('#statusLine'); if (sl) sl.textContent = statusText(date);
  const sb = $('#savebar'); if (sb) { const tmp = document.createElement('div'); tmp.innerHTML = renderSaveBar(date, m, state.sessions[date]); sb.replaceWith(tmp.firstElementChild); bindSaveBar(); }
  document.querySelectorAll('.ex[data-ex]').forEach(el => {
    const key = el.dataset.ex; const ex = EX[key]; const e = m.ex[key] || { w: '', reps: [] };
    const nSets = el.querySelectorAll('[data-field="rep"]').length || setCount(key, m, date);
    const sm = exSummary(key, e, nSets);
    const prog = el.querySelector('[data-prog]');
    const sgx = suggest(key, date), qf = quickFills(key, e, nSets, sgx);
    if (prog) { prog.hidden = !sm.loggedN; prog.innerHTML = exProgHTML(key, sm, nSets, qf); const cb = prog.querySelector('[data-collapse]'); if (cb) cb.addEventListener('click', onCollapse); const rb = prog.querySelector('[data-repeat]'); if (rb) rb.addEventListener('click', () => fillSets(key, 'repeat')); }
    const use = el.querySelector('[data-usew]'); if (use) use.hidden = useWHidden(ex, e, sgx);
    const sb2 = el.querySelector('[data-same]'); if (sb2) sb2.hidden = !qf.same;
    const cs = el.querySelector('[data-sum]'); if (cs) cs.innerHTML = sm.line ? '<b>' + esc(sm.line) + '</b> · ' + sm.loggedN + '/' + nSets + ' logged' : 'Nothing logged';
  });
  document.querySelectorAll('.datebar [data-date]').forEach(b => { const dot = b.querySelector('.dot'); if (dot) dot.className = 'dot ' + dayDot(me(), b.dataset.date, b.closest('.datebar').dataset.mode); });
  const ca = $('#countAs'); if (ca && m.countAs == null) { const r = parseDraft(date, m); ca.checked = r.kind === 'strength' ? r.auto : false; }
}

/* ---------- Events ---------- */
function onLogInput(e) {
  const el = e.target; const f = el.dataset.field; if (!f) return;
  const date = state.selDate; const d = draft(date);
  if (f === 'tmMin') d.tm.minutes = el.value;
  else if (f === 'tmTitle') d.tm.title = el.value;
  else if (f === 'notes') d.notes = el.value;
  else if (f === 'w' || f === 'rep') {
    const key = el.dataset.ex; d.ex[key] = d.ex[key] || { w: '', reps: [] };
    if (f === 'w') d.ex[key].w = el.value;
    else { const i = Number(el.dataset.i); while (d.ex[key].reps.length <= i) d.ex[key].reps.push(''); d.ex[key].reps[i] = el.value; }
  }
  d.recovered = false; delete state.formError[date]; persistDrafts(); refreshLive(date);
}
// a set logged for today starts the rest timer: on change (leaving the field), never on each keystroke
function onLogChange(e) {
  const el = e.target; if (!el.dataset || el.dataset.field !== 'rep' || el.value === '' || state.selDate !== todayIso() || !EX[el.dataset.ex]) return;
  // The bar takes room at the foot of the sheet, which moves what is under a finger. A field is usually left by a tap on
  // something else, so the bar waits until that tap has landed.
  const key = el.dataset.ex, date = state.selDate;
  if (!wkSet().auto) { setTimeout(() => { if (document.activeElement === el) el.blur(); }, 260); return; }
  setTimeout(() => { if (liftOpen() && state.selDate === date && date === todayIso()) { restStart(restLen(key), EX[key].name); if (document.activeElement === el) el.blur(); /* the set is saved: let go of its field (iOS offers Undo Typing while one holds typed text) */ } }, 260);
}
[main, ovRoot].forEach(r => { r.addEventListener('input', onLogInput); r.addEventListener('change', onLogChange); });
// One-tap fills for an exercise. Both write only into fields that are still empty, in the draft and on screen, without a re-render.
function fillSets(key, how) {
  const date = state.selDate, d = draft(date), ex = EX[key], sg = suggest(key, date), e = d.ex[key] = d.ex[key] || { w: '', reps: [] };
  const n = document.querySelectorAll('[data-field="rep"][data-ex="' + key + '"]').length || setCount(key, d, date);
  while (e.reps.length < n) e.reps.push('');
  const set = (i, v) => { if (e.reps[i] !== '' && e.reps[i] != null) return; e.reps[i] = String(v); const inp = document.getElementById('r-' + key + '-' + i); if (inp) inp.value = String(v); };
  if (how === 'same' && sg.last) {
    for (let i = 0; i < n; i++) if (sg.last.reps[i] != null) set(i, sg.last.reps[i]);
    if (!ex.bw && e.w === '' && sg.w != null) { e.w = String(sg.w); const w = document.getElementById('w-' + key); if (w) w.value = e.w; }
  }
  if (how === 'repeat' && e.reps[0] !== '' && e.reps[0] != null) for (let i = 1; i < n; i++) set(i, e.reps[0]);
  d.recovered = false; delete state.formError[date]; persistDrafts(); refreshLive(date);
}
// half-filled forms (targets, name, stakes) live in state.forms so a re-render never drops what was typed
function onFormInput(e) { const el = e.target; if (!el.dataset || !el.dataset.form) return; (state.forms[el.dataset.form] = state.forms[el.dataset.form] || {})[el.dataset.k] = el.value; }
document.addEventListener('input', onFormInput);
document.addEventListener('change', onFormInput);
// while a text field in the page has focus, re-renders wait (so the keyboard and caret stay put)
[main, ovRoot].forEach(r => {
  r.addEventListener('focusin', e => { if (isTextField(e.target)) typing = true; });
  r.addEventListener('focusout', e => {
    if (!isTextField(e.target) || isTextField(e.relatedTarget)) return;
    typing = false;
    // a waiting re-render runs after the tap that took focus away has finished, so it cannot swallow that tap
    if (pendingRender) setTimeout(() => { if (pendingRender && !typing) render(); }, 300);
  });
});
// one click handler for every data-a action, in the page and in overlays
// Actions that save one thing per tap. A second tap while the first is still saving is dropped, so a slow
// connection cannot log the same food or activity twice. Water is left out on purpose: tapping it twice means two glasses.
const ONE_AT_A_TIME = ['rotate-yes', 'rotate-no', 'chat-send', 'chat-apply', 'swap-undo', 'log-go', 'log-undo', 'chat-again', 'rest-adopt', 'wk-set', 'wk-rest', 'wk-ownclear', 'ck-eq', 'ck-busy', 'usual-log', 'usual-one', 'order-del', 'food-item', 'food-again-open', 'plan-rest', 'rest-add', 'rb-add', 'rest-fav', 'usual-save', 'rest-edit-save', 'rest-fix-clear', 'rest-litem-del', 'rest-new-save', 'restadd-save', 'sleep-save', 'sleep-del', 'sleepgoal', 'dayplan-set', 'dayplan-act', 'dayplan-when', 'dayplan-join', 'cheer', 'note-write', 'note-use', 'night-save', 'night-reset', 'guide-set-save', 'guide-photo-del', 'act-log', 'act-del', 'rest', 'food-save', 'food-again', 'food-del', 'quick-save', 'custom-save', 'custom-del', 'hk-import', 'hk-off', 'body-save', 'weigh-save', 'name-save', 'gym-save', 'stakes-save', 'cd-save', 'cd-clear', 'meal-copy', 'meal-save', 'meal-add', 'meal-rename', 'meal-del', 'iou-toggle', 'undo', 'scan-digits', 'scan-link-pick', 'describe-go', 'describe-log', 'backup-all', 'backup-workouts', 'backup-food', 'backup-copy', 'wm-save', 'wm-stagelog', 'wm-water', 'wm-notgym', 'water-bottle', 'ci-rest', 'gym-hp', 'split-set', 'lift-goal', 'mode-set', 'motion-set', 'cilog-save', 'add-rest', 'rem-save', 'nudge-yes', 'nudge-no', 'stall-reset', 'stall-swap', 'deload-take'];
const busy = {};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const a = el.dataset.a, fn = ACT[a]; if (!fn) return;
  if (el.tagName === 'A') e.preventDefault();
  if ((main.contains(el) || ovRoot.contains(el)) && !el.closest('#rest')) typing = false; // the rest bar's buttons leave the field being typed in alone
  // version 37: an action that throws (or whose promise fails) shows what broke, and in live mode a way out (89-v37.js)
  if (!ONE_AT_A_TIME.includes(a)) { let r; try { r = fn(el, e); } catch (err) { actFail(a, err); return; } if (r && typeof r.then === 'function') r.then(null, err => actFail(a, err)); return; }
  if (busy[a]) return;
  busy[a] = true;
  const free = () => { busy[a] = false; };
  let r; try { r = fn(el, e); } catch (err) { free(); actFail(a, err); return; }
  Promise.resolve(r).then(free, err => { free(); actFail(a, err); });
});
// overlay fields write straight into the overlay's state
function onOvInput(e) {
  const el = e.target, o = state.ov; if (!o || !el.dataset) return;
  if (o.type === 'describe' && el.dataset.di != null) { const it = (o.items || [])[Number(el.dataset.di)]; if (it) { it[el.dataset.dk] = el.value; refreshDescribe(); } return; } // one row of the estimate
  if (o.type === 'restadd' && el.dataset.ri != null) { const it = (o.items || [])[Number(el.dataset.ri)]; if (it) it[el.dataset.rk] = el.value; return; } // one row of the menu being kept
  if (!el.dataset.ovf) return;
  const key = el.dataset.ovf, typed = e.type === 'input';
  o[key] = el.value;
  // Lists are only redrawn while typing. A field also fires "change" when it loses focus, which happens in the
  // middle of a tap on a result; redrawing then would replace the thing being tapped and swallow the tap.
  if (o.type === 'food' && key === 'q') { if (typed) { clearTimeout(foodT); foodT = setTimeout(fillFoodResults, 90); } }
  else if (o.type === 'health') { if (typed) refreshHealthPreview(); }
  else if (o.type === 'rests' && key === 'q') { if (typed) fillRests(); }
  else if (o.type === 'rest' && key === 'mq') { if (typed) fillMenu(); }
  else if (o.type === 'sleep' && (key === 'bed' || key === 'wake')) sleepTyped(key, el.value);
  else if (o.type === 'restitem') { if (key === 'vi' || key === 'milk') renderOv(); else if (key !== 'usualName') refreshRestItem(); }
  else if (o.type === 'restadd' && key === 'to') renderOv();
  else if (o.type === 'fooditem') refreshFoodItem(); // patches the label and button text in place
  else if (o.type === 'cilog') refreshCilog(); // labels follow the typing
  else if (o.type === 'more' && key === 'q') { if (typed) refreshMore(); }
  else if (o.type === 'act' && key === 'laps') { const l = $('#lapMiles'); if (l) l.textContent = lapLine(el.value); }
  else if (o.type === 'act' && key === 'min') { const b = $('#actLog'), min = Math.round(Number(el.value)), t = (o.id ? 'Update ' : 'Log ') + (min > 0 ? min + ' min' : ''); if (b) { b.disabled = !(min > 0); if (b.textContent !== t) b.textContent = t; } } // version 42: the same text is left alone (see refreshCilog)
}
ovRoot.addEventListener('input', onOvInput);
ovRoot.addEventListener('change', onOvInput);
ovRoot.addEventListener('click', e => { if (e.target === ovRoot && state.ov) { const def = OV[state.ov.type]; if (!(def.locked && def.locked(state.ov))) closeOv(); } });
document.addEventListener('change', e => { if (e.target.id === 'skinColor') { saveProfile(me(), { skin: { custom: e.target.value } }).then(() => { applySkin(); render(); }); } });
document.addEventListener('input', e => { // live preview while dragging in the color picker
  if (e.target.id !== 'skinColor') return;
  const v = skinVars({ custom: e.target.value }), st = document.documentElement.style;
  st.setProperty('--ah', v.ah); st.setProperty('--as', v.as + '%'); st.setProperty('--al', v.al + '%'); st.setProperty('--ald', v.ald + '%'); st.setProperty('--nh', v.nh); st.setProperty('--ns', v.ns + '%');
  if (v.ink) st.setProperty('--aink', v.ink); else st.removeProperty('--aink');
});
// exercise menus: close on outside tap or Escape; arrow keys move between items
document.addEventListener('click', e => { if (state.menu && !e.target.closest('.menu') && !e.target.closest('.menubtn')) { const k = state.menu.key; state.menu = null; render('[data-menu="' + k + '"]'); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && state.ov && !(state.menu && liftOpen())) { const def = OV[state.ov.type]; if (!(def.locked && def.locked(state.ov))) { closeOv(); e.preventDefault(); } return; } // in the lift sheet, Escape closes an open exercise menu first
  if (!state.menu) return;
  const items = Array.from(document.querySelectorAll('.menu [role="menuitem"]:not(:disabled)'));
  if (e.key === 'Escape') { const k = state.menu.key; state.menu = null; render('[data-menu="' + k + '"]'); e.preventDefault(); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const i = items.indexOf(document.activeElement); const n = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length; if (items[n]) items[n].focus(); e.preventDefault(); }
});
function onCollapse(ev) { const key = ev.currentTarget.dataset.collapse; const d = draft(state.selDate); d.closed[key] = true; persistDrafts(); render('[data-menu="' + key + '"]'); }
function menuAction(act, b) {
  const key = b.dataset.key; const date = state.selDate;
  if (act === 'howto') { state.menu = null; render(); guideOpen(key, { from: 'lift', base: b.dataset.base || key, sel: '[data-a="guide-open"][data-base="' + (b.dataset.base || key) + '"]' }); return; }
  if (act === 'swap') { state.menu = { key, view: 'swap' }; render('.menu [role="menuitem"]'); return; }
  if (act === 'back') { state.menu = { key, view: 'main' }; render('.menu [role="menuitem"]'); return; }
  if (act === 'swapto') { const d = draft(date); d.swaps[b.dataset.base] = b.dataset.to; d.recovered = false; state.menu = null; persistDrafts(); render('[data-menu="' + b.dataset.to + '"]'); return; }
  if (act === 'notgym') { state.menu = null; notAtMyGym(b.dataset.base); return; }
  if (act === 'hold') { const mx = Object.assign({}, state.settings.maxed || {}); if (mx[key]) delete mx[key]; else mx[key] = true; state.menu = null; saveSettings({ maxed: mx }); const btn = document.querySelector('[data-menu="' + key + '"]'); if (btn) btn.focus({ preventScroll: true }); return; }
  if (act === 'addset') { const d = draft(date); const cur = document.querySelectorAll('[data-field="rep"][data-ex="' + key + '"]').length; d.extra[key] = Math.min(MAX_SETS, cur + 1); state.menu = null; persistDrafts(); render(); const inp = document.getElementById('r-' + key + '-' + (d.extra[key] - 1)); if (inp) inp.focus({ preventScroll: true }); return; }
  if (act === 'details') { state.details[key] = !state.details[key]; state.menu = null; render('[data-menu="' + key + '"]'); return; }
  if (act === 'collapse') { const d = draft(date); d.closed[key] = true; state.menu = null; persistDrafts(); render('[data-menu="' + key + '"]'); return; }
  if (act === 'expand') { const d = draft(date); delete d.closed[key]; state.menu = null; persistDrafts(); render('[data-menu="' + key + '"]'); return; }
}
function pickDay(v, slide) { // from the week strip, the month view, the Today pill or a swipe
  const sheet = !!(state.ov && state.ov.type === 'month'), was = state.selDate;
  if (!validIso(v) || v > dayMax()) return;
  if (v !== was) state.daySlide = slide || (v < was ? 'l' : 'r');
  state.selDate = v; state.stripWs = null; state.confirmRemove = null; state.menu = null; state.ci = null; persistDrafts();
  if (sheet) closeOv();
  render(sheet ? '#monthBtn' : undefined);
}
function bind(root) {
  const all = sel => root.querySelectorAll(sel), one = sel => root.querySelector(sel);
  all('[data-date]').forEach(b => b.addEventListener('click', () => pickDay(b.dataset.date)));
  all('#kindSeg [data-kind]').forEach(b => b.addEventListener('click', () => { const d = draft(state.selDate); d.kindSel = b.dataset.kind; d.recovered = false; state.menu = null; persistDrafts(); render(); }));
  all('[data-menu]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const key = b.dataset.menu; if (state.menu && state.menu.key === key) { state.menu = null; render('[data-menu="' + key + '"]'); } else { state.menu = { key, view: 'main' }; render('.menu [role="menuitem"]'); } }));
  all('.menu [data-act]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); menuAction(b.dataset.act, b); }));
  all('[data-gswap]').forEach(b => b.addEventListener('click', () => { const sw = Object.assign({}, state.settings.swaps || {}); if (b.dataset.to === b.dataset.gswap) delete sw[b.dataset.gswap]; else sw[b.dataset.gswap] = b.dataset.to; saveSettings({ swaps: sw }); }));
  all('[data-usew]').forEach(b => b.addEventListener('click', () => { const key = b.dataset.usew; const d = draft(state.selDate); d.ex[key] = d.ex[key] || { w: '', reps: [] }; d.ex[key].w = b.dataset.val; const inp = document.getElementById('w-' + key); if (inp) inp.value = b.dataset.val; d.recovered = false; persistDrafts(); refreshLive(state.selDate); const first = document.getElementById('r-' + key + '-0'); if (first && first.value === '') first.focus({ preventScroll: true }); }));
  all('[data-same]').forEach(b => b.addEventListener('click', () => fillSets(b.dataset.same, 'same')));
  all('[data-repeat]').forEach(b => b.addEventListener('click', () => fillSets(b.dataset.repeat, 'repeat')));
  all('[data-collapse]').forEach(b => b.addEventListener('click', onCollapse));
  all('[data-expand]').forEach(b => b.addEventListener('click', () => { const key = b.dataset.expand; const d = draft(state.selDate); delete d.closed[key]; persistDrafts(); render('[data-menu="' + key + '"]'); }));
  // History's Edit: the day's lift, treadmill or rest entry opens in the lift sheet
  all('[data-edit]').forEach(b => b.addEventListener('click', () => { state.selDate = b.dataset.edit; state.confirmRemove = null; state.afterRoute = 'lift'; persistDrafts(); location.hash = 'train'; if (state.tab === 'train') route(); }));
  all('[data-remove]').forEach(b => b.addEventListener('click', () => { const d = b.dataset.remove; if (state.confirmRemove === d) removeRecord(d); else { state.confirmRemove = d; render(); const det = document.querySelector('details[data-hdate="' + d + '"]'); if (det) det.open = true; } }));
  if (root !== main && !liftOpen()) return; // what follows belongs to the page and to the lift sheet
  bindSaveBar();
  const goal = one('#goalIn'); if (goal) goal.addEventListener('change', e => { const v = Math.max(3, Math.min(7, Number(e.target.value) || GOAL)); typing = false; saveSettings({ goal: v }).then(settle); });
  const form = one('#logForm'); if (form) form.addEventListener('submit', e => { e.preventDefault(); save(); });
  const ca = one('#countAs'); if (ca) ca.addEventListener('change', () => { const d = draft(state.selDate); d.countAs = ca.checked; persistDrafts(); refreshLive(state.selDate); });
  const dd = one('#discardDraft'); if (dd) dd.addEventListener('click', () => { delete state.drafts[state.selDate]; delete state.formError[state.selDate]; persistDrafts(); render(); toast('Draft discarded'); });
  const eh = one('#exHist'); if (eh) eh.addEventListener('change', e => { state.exHist = e.target.value; render(); });
  const ib = one('#importBtn'); if (ib) ib.addEventListener('click', importLocal);
  const idm = one('#importDismiss'); if (idm) idm.addEventListener('click', () => { state.localOnly = null; render(); });
  const iok = one('#importOk'); if (iok) iok.addEventListener('click', () => { state.importNote = null; render(); });
}
function bindSaveBar() {
  const sb = $('#saveBtn'); if (sb) sb.addEventListener('click', save);
  const del = $('#delBtn'); if (del) del.addEventListener('click', () => { const d = state.selDate; if (state.confirmRemove === d) { if (liftOpen()) closeOv(); removeRecord(d); } else { state.confirmRemove = d; refreshLive(d); } });
}
function save() {
  const date = state.selDate;
  if (date > todayIso()) { toast('Future dates can\'t be saved as activity.'); return; }
  const m = model(date); const r = parseDraft(date, m);
  if (r.errors.length) {
    state.formError[date] = r.errors[0]; refreshLive(date); toast(r.errors[0], 3200);
    const k = Object.keys(EX).find(k => r.errors[0].startsWith(EX[k].name)); const inp = k ? document.getElementById('w-' + k) : null; if (inp) inp.focus(); return;
  }
  delete state.formError[date]; state.menu = null;
  if (document.activeElement && ovRoot.contains(document.activeElement) && document.activeElement.blur) document.activeElement.blur(); // a field that kept the cursor would hold back the redraw after a failed save
  typing = false;
  const note = saveNote(date, m), before = scoreSnapshot();
  // a weight above last time's is a milestone (assisted pull-up: less assistance)
  const up = r.kind === 'strength' && Object.keys(r.doc.ex).some(k => { const l = lastLog(k, date), w = r.doc.ex[k].w; return !EX[k].bw && l && l.w != null && isNum(w) && (EX[k].inc < 0 ? w < l.w : w > l.w); });
  const done = saveRecord(date, r.doc).then(ok => {
    if (ok === false) return false; // nothing was attempted: the log is not loaded yet
    const st = state.status[date];
    if (st && st.s === 'failed') { toast('Save failed. Your inputs are kept; tap Retry.', 3200); return false; }
    const msg = r.kind === 'cardio' && r.fromLift ? r.doc.treadmill.minutes + ' treadmill minutes saved. No lifting sets recorded; ' + DAYS[nextDayKey(date)].name + ' remains next.'
      : r.kind === 'strength' ? (note ? note.text : DAYS[r.doc.day].name + ' day saved · counts as lift day · next: ' + DAYS[nextAfter(r.doc.day)].name)
      : r.kind === 'rest' ? 'Rest day saved.' : 'Treadmill saved.';
    markRow(date, 'prog');
    if (liftOpen()) closeOv(); else render(); // a saved lift never stays open as a form: its sheet closes, and the timer with it
    if (up) milestone();
    celebrate(msg + (st && st.s === 'synced' ? ' Synced.' : st && st.s === 'local' ? ' Saved in this browser.' : ''), { ms: 3800, before });
    return true;
  });
  if (state.ready && !state.settings.startDate) saveSettings({ startDate: date < todayIso() ? date : todayIso() });
  return done; // resolves true once the day is saved (workout mode waits on it)
}

/* ---------- Routing and boot ---------- */
const TABS = ['train', 'program', 'history', 'fuel', 'coach', 'compete', 'me'];
function route() {
  const h = (location.hash || '#train').slice(1), tab = TABS.includes(h) ? h : 'train', changed = tab !== state.tab;
  if (changed && state.tab) tabScroll[state.tab] = window.scrollY;
  state.tab = tab; state.confirmRemove = null; state.menu = null; typing = false;
  const jump = state.scrollTo, then = state.afterRoute; state.afterRoute = null;
  if (changed && state.guide) guideClose(); // a guide belongs to the screen it was opened from
  if (changed && liftOpen()) closeOv(); // the lift sheet belongs to Train
  render();
  if (changed) { const nv = $('#tabs'); if (nv) nv.classList.remove('mini'); } // version 33: another tab opens with the bar at full size
  if (changed && !jump) { barHush(); if (tab === 'coach') chatScroll(); else window.scrollTo(0, tabScroll[tab] || 0); } // version 28: the chat opens at its newest message
  if (changed && drawnTab && motionOf() !== 'off') { main.classList.remove('tabfade'); void main.offsetWidth; main.classList.add('tabfade'); } // a quick cross-fade, nothing slides
  if (then === 'lift' && tab === 'train' && P(me()).plan === 'program' && lifted(state.sessions[state.selDate])) openLift();
  if (then === 'add' && tab === 'train' && !isFuture(state.selDate)) openOv({ type: 'add', date: state.selDate }); // version 34: History's Add a workout
}
window.MorningLaps = { v37, v38, v40, chatDayOf, textDays, clipWords, prepParse, prepReconcile, prepShelf, prepPast, prepLeft, prepMatch, deepWritable, draftsThaw, dbCopy, wmBail, pushVerdict, closeOv, pvPlan, pvDayOk, pvNextDays, idleDays, planNoWords, noOut, savePlan: (...a) => savePlan(...a), moveOffer, planOn, autoRestDates, draftDiffers, fixKeys, swapAlternatives, planWorkoutFor, styleOf, recapFacts, yesterdayGaps, dec1Broken, statsFor, badgesFor, coachNext, useWHidden, parseDraft, seedFromRecord, put, coachLineText, chatPrompt, chatContext, ciFrom, painNotes, v31DayTotals, v31Weeks, savedMeals, cheerId, primaryMus, moveOf: k => MOVE_OF[k], smartToday, dayWorkout, screensNow, movedTo, weekSets30, isRemembered, acctRemMap, render, draft, liveContext, helloText, nutritionLines, autoState, memCaught, chatToday, msgDay, exactBlock, weekNumLines, memNotes, memCap, memNotesBlock, memTool, coachPinText, chatNearEnd, toolsCheck, chatNowLine, wmSlots: () => (wm ? wmSlots() : []), daySwap, swapSlot, swapCut, logDate, logEarliest, logGetDay, logFindFood, weekScore, dayTotals, caps, openOv, fxLog, fxMem, tip, tipPush, tipsLevel, tipHeld, tipBest, hintLeaks, lockNeeded, coachRotations, chatContext, chatPrompt, chatTools, chatMsgs, chatBusy, coachAddon, coachCheckinOpt, coachClass, coachWhyOf, swapDir, slotRun, restAsk, coachInc, _applyRemote: (path, doc) => { applyDoc(path, doc); render(); }, volumeOf, coachLearn, coachRx, coachNext, coachPick, coachSwaps, coachOrder, coachEq, setPattern, restLen, restCat, wkSet, eqOf, liveOrder, weekStart, custSum, ingLevels, ingAt, usdaSmall, milkSwap, buildCalc, fitLine, orderOv, chainNamed, chainsFor, weekLabel, planFor, noteOneName, dockOffset, dock, tabPos, restDb, loadRests, searchRest, chainOf, chainPick, buildSum, restN, restAll, restRecent, localRest, SNAP_PROMPT, MENU_PROMPT, sleepOn, sleepGoal, sleepPatterns, sleepNudge, hmText, dayDot, stripWeeks, tabOn, gxWorst, gxHsl, GLASS, dayMin, dayMax, state, P, weekScore, coach, goalsFor, badgesFor, searchFoods, loadFoods, dayTotals, compWeeks, parseHealthPaste, foodCount: () => foodDb.list ? foodDb.list.length : 0,
  EX, DAYS, normalize, dayInfo, weekFacts, scoreFacts, weekGoals, liveGoals, fuelParts, plannedFor, planSlots, swapOptions, defaultSwapOption, alts, teamStats, stakesFor, phaseFor, restT,
  caps, normBarcode, backupDocs, workoutsCsv, foodCsv, canon,
  ACTS, specFor, splitOf, rotation, nextDayKey, deloadWeeks, checkinSuggest, ciPreview, atHealthplex, lapMiles, wmState: () => wm, wmResumable, motionOf, milestone, modeOf, plannedFor, liftOpen, openLift, todayRows, FIG, FIG_ALIAS, GUIDE, fgSVG, fgDef, fgViewOf, fgKeyPos, fgAt, fgSolve, fgFrontSolve, figSt, quickActs, addCardioOptions, planOn, planText, planShort, planChips, planOpts, planAct, weekMath, ciFrom, patternsFor, noteWeek, noteFacts, notePrompt, noteOf, cheerId, dayItems, together, hourNow, nightList, PATH, STRETCHES, CIRCUIT, GD_STATIONS, MM_NAME, gdName, gdKind, gearOf, guideOpen, guideClose, guideGroups, guideCardHTML, mmHTML, figHTML,
  suggest, stallFor, deloadOn, deloadState, completedWeeks, easier, weekRecap, lastWeek, ious, goalNudge, painNotes, painFlag, actList, surpriseActivity, savedMeals, mealItems };
(function boot() {
  const saved = lsGet('ml.me', null);
  state.pid = PIDS.includes(saved) ? saved : null;
  applySkin(); glassCheck(); tabPosApply(); dockStart();
  if (window.matchMedia) { const mq = matchMedia('(prefers-reduced-transparency: reduce)'); if (mq.addEventListener) mq.addEventListener('change', glassCheck); }
  window.addEventListener('hashchange', route);
  // a phone left open overnight: when it comes back to the front on a new day, move "today" forward
  const wake = () => { if (document.visibilityState === 'hidden') { flushAccount(); return; } if (!rollDay()) return; render(); newDay(); };
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('pagehide', () => { wmKeep(); flushAccount(); }); // a workout in progress is remembered before the page goes
  window.addEventListener('pageshow', wake);
  window.addEventListener('focus', wake);
  route();
  loadCaps(); // asking Claude and saving files light up when the viewer offers them; nothing waits for that
  connect(); // with no profile on this device, connect asks who is logging once the account has had its say
})();
