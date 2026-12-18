/* ---------- Version 26: coach tips that pop up while you train and log ---------- */
// Rule-based only: no Claude call, instant and offline. Showing a tip writes nothing to the database.
// A tip lands in the coach chat only when it is tapped; its buttons write only when tapped.
// Privacy: a tip only uses this person's own data, plus the weekly points both people already see on Compete.
const TIP_LEVELS = { off: 'Off', some: 'Some', more: 'More' };
const tipsLevel = pid => { const v = (state.data[pid || me()].profile || {}).tips; return TIP_LEVELS[v] ? v : 'some'; };
const TIP_MS = 6000, TIP_WORKOUT_MAX = 5, TIP_DAY_MAX = 3;
const tip = { q: [], cur: null, hideT: 0, holdT: 0, swiped: 0, shown: [] };
// the per-day count lives on this phone only (never in the database)
const tipDayKey = pid => 'ml.tipday';
function tipDayCount(pid) { const m = lsGet(tipDayKey(pid), {}), r = m[pid]; return r && r.d === todayIso() ? r.n : 0; }
function tipDayBump(pid) { const m = lsGet(tipDayKey(pid), {}); m[pid] = { d: todayIso(), n: tipDayCount(pid) + 1 }; lsSet(tipDayKey(pid), m); }
// held while something else needs the screen: a sheet, the number pad, the passcode screen, the start lights, the keyboard, the New PR badge
const tipWarm = () => !!(wm && !wm.mini && wm.plan.kind === 'lift' && wm.view === 'main' && wm.i < 0); // version 29: the warm-up screen
const tipHeld = () => !!(tipWarm() || state.ov || document.querySelector('.fxo.prfx') || state.guide || (wm && (wm.pad || wm.view === 'start')) || lockShowing() || document.documentElement.classList.contains('kbd') || (typeof lockNeeded === 'function' && me() && lockNeeded(me())));
// t: { text, lvl: 'some'|'more', live: true when part of a live workout, ex: exercise key or null, acts: [{ label, run }], fin: the finish tip }
function tipPush(t) {
  const pid = me(); if (!pid || !t || !t.text) return false;
  const lvl = tipsLevel(pid); if (lvl === 'off' || (lvl === 'some' && t.lvl === 'more')) return false;
  if (t.live) {
    if (!wm || tipWarm()) return false; // version 29: no tips during the warm-up
    const w = wm.tips = wm.tips || { n: 0, ex: {} };
    if (t.ex && w.ex[t.ex]) return false; // one per exercise
    if (w.n >= (t.fin ? TIP_WORKOUT_MAX : TIP_WORKOUT_MAX - 1)) return false; // five per workout, one kept back for the finish
    w.n++; if (t.ex) w.ex[t.ex] = 1;
  } else {
    if (tipDayCount(pid) + tip.q.filter(x => !x.live).length + (tip.cur && !tip.cur.live ? 1 : 0) >= TIP_DAY_MAX) return false; // three a day outside workouts
  }
  t.pid = pid; t.at = Date.now(); t.id = uid();
  if (t.live) tip.q = tip.q.filter(x => !x.live); // a newer workout tip replaces one still waiting
  tip.q.push(t); tip.q = tip.q.slice(-3);
  tipPump(); return true;
}
function tipPump() {
  clearTimeout(tip.holdT);
  if (tip.cur || !tip.q.length) return;
  tip.q = tip.q.filter(x => Date.now() - x.at < 90000 && x.pid === me() && (!x.live || wm)); // stale tips are dropped, not shown late
  if (!tip.q.length) return;
  if (tipHeld()) { tip.holdT = setTimeout(tipPump, 700); return; }
  const t = tip.q.shift(); tip.cur = t; if (!t.live) tipDayBump(t.pid);
  tip.shown.push({ text: t.text, live: !!t.live, lvl: t.lvl || 'some', ex: t.ex || null, at: new Date().toISOString() }); tip.shown = tip.shown.slice(-20);
  tipDraw();
}
// under the title bar: the live top bar in live mode, the glass navbar elsewhere
// the live top bar is measured by layout, not on screen, so a zoom still running does not move the bubble (#wm sits at the top of the screen)
// Version 42: in live mode, under the rest pill too while it shows (it sticks to the top of the lift screen), so −15, +15 and × stay tappable
function tipTop() {
  const wt = wm && !wm.mini ? $('#wm .wm-top') : null, chip = wt && $('#wmRestChip');
  const top = wt ? wt.offsetTop + wt.offsetHeight + (chip ? 4 + chip.offsetHeight : 0) : ($('.navbar') ? Math.max(0, $('.navbar').getBoundingClientRect().bottom) : 0);
  return Math.round(Math.max(top, 0) + 6);
}
function tipDraw() {
  let el = $('#tipb');
  const t = tip.cur;
  if (!t) { if (el) { el.hidden = true; el.innerHTML = ''; } return; }
  if (!el) { el = document.createElement('div'); el.id = 'tipb'; el.className = 'tipb'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); tipTouch(el); }
  el.innerHTML = '<button type="button" class="tip-main" id="tipMain" data-a="tip-open" aria-label="Coach tip: ' + esc(t.text) + '. Tap to open the chat."><span class="tip-ic" aria-hidden="true">' + icon('whistle') + '</span><span class="tip-t" id="tipText">' + esc(t.text) + '</span></button>' +
    (t.acts && t.acts.length ? '<div class="tip-acts">' + t.acts.map((a, i) => '<button type="button" class="small' + (i === 0 && a.label !== 'Not now' ? ' tint' : ' quiet') + '" data-a="tip-act" data-i="' + i + '">' + esc(a.label) + '</button>').join('') + '</div>' : '');
  el.style.top = tipTop() + 'px';
  el.classList.toggle('live', !!(wm && !wm.mini));
  el.hidden = false; el.style.transform = ''; el.style.opacity = '';
  el.classList.remove('in'); void el.offsetWidth; if (motionOf() !== 'off') el.classList.add('in');
  clearTimeout(tip.hideT); tip.hideT = setTimeout(() => tipHide(), TIP_MS + (t.acts && t.acts.length ? 2000 : 0));
}
function tipHide() {
  clearTimeout(tip.hideT); tip.cur = null; const el = $('#tipb');
  if (el) { el.hidden = true; el.innerHTML = ''; el.classList.remove('in'); }
  setTimeout(tipPump, 400);
}
// a tip already showing goes the moment a sheet, the guide, the number pad, the keyboard or the passcode screen comes up: it never sits on top of one
if (window.MutationObserver) {
  const tipWatch = new MutationObserver(() => { if (!tip.cur) return; if (tipHeld()) tipHide(); else { const el = $('#tipb'), t = tipTop() + 'px'; if (el && !el.hidden && el.style.top !== t) el.style.top = t; } }); // Version 42: and it moves under the rest pill when the pill comes or goes
  ['ov', 'gd', 'wm'].forEach(id => { const el = document.getElementById(id); if (el) tipWatch.observe(el, { childList: true, subtree: id === 'wm', attributes: true, attributeFilter: ['hidden', 'class'] }); });
  tipWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  tipWatch.observe(document.body, { childList: true }); // the passcode screen is added to the body
}
// swipe it away: sideways or up
function tipTouch(el) {
  let s = null;
  el.addEventListener('touchstart', e => { const p = e.touches[0]; s = { x: p.clientX, y: p.clientY, dx: 0, dy: 0 }; }, { passive: true });
  el.addEventListener('touchmove', e => { if (!s) return; const p = e.touches[0]; s.dx = p.clientX - s.x; s.dy = p.clientY - s.y; if (Math.abs(s.dx) > 8 || s.dy < -8) { el.style.transform = Math.abs(s.dx) > Math.abs(s.dy) ? 'translateX(' + s.dx + 'px)' : 'translateY(' + Math.min(0, s.dy) + 'px)'; el.style.opacity = String(Math.max(0.2, 1 - (Math.abs(s.dx) + Math.max(0, -s.dy)) / 240)); } }, { passive: true });
  const end = () => { if (!s) return; const gone = Math.abs(s.dx) > 70 || s.dy < -36; if (gone) { tip.swiped = Date.now(); tipHide(); } else { el.style.transform = ''; el.style.opacity = ''; } s = null; };
  el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
}
ACT['tip-x'] = () => tipHide();
// tap: the tip goes into the coach chat (the only write a tip ever makes), and the chat opens with it quoted
ACT['tip-open'] = async () => {
  const t = tip.cur; if (!t || Date.now() - tip.swiped < 500) return;
  const pid = me(); tipHide(); if (t.pid !== pid) return;
  state.chatQuote = { who: pid, text: t.text };
  await write(chatPath(pid, uid()), { v: 1, role: 'coach', tip: true, text: t.text.slice(0, 400), at: new Date().toISOString() });
  ACT['chat-open']({ dataset: { who: 'me' } });
};
ACT['tip-act'] = async el => {
  const t = tip.cur, a = t && t.acts && t.acts[Number(el.dataset.i)]; if (!a) return;
  tipHide(); if (a.run) await a.run();
};
const notNow = { label: 'Not now' };

/* --- Me > Coach > Coach tips --- */
function coachTipsHTML(pid) {
  const cur = tipsLevel(pid);
  return '<section class="card stack" id="coachTipsCard"><h3>Coach</h3><div class="eyebrow">Coach tips</div><div class="seg" role="group" aria-label="Coach tips" id="tipsSeg">' +
    Object.keys(TIP_LEVELS).map(k => '<button type="button" data-a="tips-set" data-v="' + k + '" class="' + (cur === k ? 'on' : '') + '" aria-pressed="' + (cur === k) + '">' + TIP_LEVELS[k] + '</button>').join('') + '</div>' +
    '<p class="tiny muted" id="tipsLine">' + (cur === 'off' ? 'No pop-ups. The Coach tab is still there.' : cur === 'more' ? 'Tips after sets, at the end of rest, at halfway, and when you log.' : 'A few tips: the start, new records, a taken machine, the finish, and when you log.') + ' Never more than 5 in a workout or 3 a day otherwise.</p></section>';
}
ACT['tips-set'] = async el => {
  const v = TIP_LEVELS[el.dataset.v] ? el.dataset.v : 'some'; if (v === tipsLevel(me())) return;
  if (!(await saveProfile(me(), { tips: v }))) return;
  if (v === 'off') { tip.q = []; if (tip.cur) tipHide(); }
  render('[data-a="tips-set"][data-v="' + v + '"]'); toast('Coach tips: ' + TIP_LEVELS[v] + '.');
};

/* --- live workout tips --- */
const tipW = key => EX[key] && !EX[key].bw ? (EX[key].per ? ' each hand' : '') : '';
function tipBest(pid, key, date) { // the best before today: heaviest weight (lightest assistance), or most reps for bodyweight
  let best = null;
  recordsOf(pid).forEach(r => { if (r.date >= date) return; const e = r.n.ex[key]; if (!e) return;
    if (EX[key].bw) { const m = Math.max.apply(null, (e.reps || []).filter(isNum).concat([0])); if (m > 0 && (best == null || m > best)) best = m; }
    else if (isNum(e.w) && (best == null || (EX[key].inc < 0 ? e.w < best : e.w > best))) best = e.w; });
  return best;
}
// the first lift and its target, once the workout is on screen: after the start lights (Full) or right away (Subtle, Off).
// Never when coming back to a workout already going.
function tipFirstUp() {
  if (!wm || wm.view !== 'main' || wm.plan.kind !== 'lift' || wm.tipFirst || wm.i < 0) return; wm.tipFirst = 1; // version 29: not on the warm-up; on the first exercise's screen
  const p = wmSlots()[wm.i]; if (!p) return; const sp = specFor(p.key, wm.date), sg = suggest(p.key, wm.date);
  tipPush({ live: true, lvl: 'some', text: 'First up: ' + EX[p.key].name + ', ' + (sg.deload ? 2 : sp.sets) + ' × ' + repsOf41(sp) + (EX[p.key].bw ? ' bodyweight' : ' at ' + sg.w + ' lb' + tipW(p.key)) + '.' });
}
const _wmGo = wmGo;
wmGo = function () { const was = wm && wm.view; _wmGo(); if (was === 'start') tipFirstUp(); };
const _wmOpen = wmOpen;
wmOpen = function (plan, fromEl, resume, opts) { const had = !!wm; _wmOpen(plan, fromEl, resume, opts); if (!had && wm && resume) wm.tipFirst = 1; if (!had && wm && !resume) { const w = wm; setTimeout(() => { if (wm === w) tipFirstUp(); }, 400); } }; // after the zoom in, so the bubble is placed under the settled top bar
const _wmLog = ACT['wm-log'];
ACT['wm-log'] = el => {
  const slots = wmSlots(), p = slots[wm.i]; if (!p) return _wmLog(el);
  const s = wmSets(p), editing = wm.edit != null, i = editing ? wm.edit : s.next, w = wm.w, r = wm.r, before = wmLiftFrac(), pid = wm.pid, date = wm.date, key = p.key;
  _wmLog(el);
  if (editing || i < 0 || !wm) return;
  const ex = EX[key], sp = specFor(key, date), after = wmSets(p), more = after.next >= 0, best = tipBest(pid, key, date);
  if (best != null && (ex.bw ? r > best : (ex.inc < 0 ? w < best : w > best)) && !(wm.tips && wm.tips.pr && wm.tips.pr[key])) {
    (wm.tips = wm.tips || { n: 0, ex: {} }).pr = Object.assign({}, wm.tips.pr, { [key]: 1 });
    if (tipPush({ live: true, lvl: 'some', ex: key, text: 'New best on ' + ex.name + ': ' + (ex.bw ? r + ' reps' : w + ' lb' + tipW(key)) + '. Previous best ' + (ex.bw ? best + ' reps' : best + ' lb') + '.' })) return;
  }
  const prev = i > 0 ? after.reps[i - 1] : null;
  if (more && !ex.bw && r >= sp.hi) {
    const step = Math.abs(ex.inc) || 5, up = ex.inc < 0 ? -step : step;
    if (tipPush({ live: true, lvl: 'more', ex: key, text: r + ' reps hit the top of ' + repsOf41(sp) + '. ' + (ex.inc < 0 ? step + ' lb less assistance' : '+' + step + ' lb') + ' next set?',
      acts: [{ label: 'Apply', run: () => { if (!wm) return; const nw = Math.max(0, Math.round((w + up) * 100) / 100); wm.bump = { key, w: nw }; wm.w = nw; wmPatch('wmW', wm.w); toast('Next set: ' + nw + ' lb.'); } }, notNow] })) return;
  }
  if (more && prev != null && r <= prev - 3) {
    if (tipPush({ live: true, lvl: 'more', ex: key, text: 'Reps dropped from ' + prev + ' to ' + r + '. Take the full rest, or go a little lighter on the next set.' })) return;
  }
  const now = wmLiftFrac(); if (before < 0.5 && now >= 0.5 && now < 1) {
    let left = 0; wmSlots().forEach(x => { const y = wmSets(x); left += y.n - y.done; });
    tipPush({ live: true, lvl: 'more', text: 'Halfway. ' + left + ' set' + (left === 1 ? '' : 's') + ' to go.' });
  }
};
// an applied "+5 lb next set" holds through the rest, which reloads the steppers
const _wmLoadEx = wmLoadEx;
wmLoadEx = function () { _wmLoadEx(); const b = wm && wm.bump, p = b && wmSlots()[wm.i]; if (p && p.key === b.key && wmSets(p).next >= 0 && wm.edit == null) wm.w = b.w; };
const _wmRestEnd = wmRestEnd;
wmRestEnd = function (timeUp) {
  _wmRestEnd(timeUp);
  if (!timeUp || !wm || wm.view !== 'main' || wm.plan.kind !== 'lift') return;
  const p = wmSlots()[wm.i]; if (!p) return; const s = wmSets(p); if (s.next < 0) return; const sp = specFor(p.key, wm.date);
  tipPush({ live: true, lvl: 'more', ex: p.key, text: 'Rest done. Set ' + (s.next + 1) + ' of ' + EX[p.key].name + ': ' + (EX[p.key].bw ? '' : wm.w + ' lb × ') + repsOf41(sp) + '.' });
};
const _wmTaken = ACT['wm-taken'];
ACT['wm-taken'] = el => {
  _wmTaken(el); if (!wm) return; const p = wmSlots()[wm.i]; if (!p || p.key !== el.dataset.k) return;
  const o = coachSwaps(wm.pid, wmSlots(), p)[0]; if (!o) return;
  tipPush({ live: true, lvl: 'some', ex: 'taken:' + p.key, text: 'Best swap for ' + EX[p.key].name + ': ' + EX[o.key].name + (EX[o.key].bw ? ', bodyweight.' : o.w != null ? ', ' + o.w + ' lb last time.' : '.'),
    acts: [{ label: 'Do it', run: () => { if (wm && wmSlots()[wm.i] && wmSlots()[wm.i].base === p.base) ACT['wm-takeswap']({ dataset: { base: p.base, to: o.key } }); } }, notNow] });
};
const _wmFinish = ACT['wm-finish'];
ACT['wm-finish'] = () => {
  _wmFinish(); if (!wm || wm.view !== 'finish' || wm.plan.kind !== 'lift') return;
  const s = wmLiftSummary(); if (!s.sets) return;
  const nx = coachNext(wm.pid, addDays(wm.date, 1))[0], next = nx && nx.name ? ' Next: ' + nx.name + '.' : '';
  tipPush({ live: true, fin: true, lvl: 'some', text: s.sets + ' set' + (s.sets === 1 ? '' : 's') + ' in ' + s.minutes + ' min' + (s.ups.length ? ', ' + s.ups.length + ' lift' + (s.ups.length === 1 ? '' : 's') + ' up from last time' : '') + '.' + next });
};

/* --- logging tips --- */
function tipFood(date) {
  if (date !== todayIso()) return;
  const pid = me(), g = weekGoals(pid, weekStart(date)), got = Math.round(dayTotals(pid, date).n[1] || 0);
  if (!(g.protein > 0)) return;
  const left = Math.ceil(g.protein - got);
  if (left <= 0) { tipPush({ lvl: 'some', text: 'Protein goal hit for today: ' + got + ' of ' + g.protein + ' g.' }); return; }
  if (left < 8) return;
  const today = new Set((foodDay(pid, date).items || []).map(it => it && it.name));
  const usual = savedMeals(pid).map(m => ({ name: m.name, p: Math.round(sum(m.items, it => it && it.n && isNum(it.n[1]) ? it.n[1] : 0)) })).filter(m => m.p >= 15 && m.p <= left + 15)[0];
  const recent = recentFoods(pid).filter(it => it.n && isNum(it.n[1]) && it.n[1] >= 15 && !today.has(it.name)).sort((a, b) => b.n[1] - a.n[1])[0];
  const idea = usual ? usual.name + ' (' + usual.p + ' g)' : recent ? recent.name + ' (' + Math.round(recent.n[1]) + ' g)' : '';
  tipPush({ lvl: 'some', text: left + ' g protein left today.' + (idea ? ' Idea: ' + idea + '.' : '') });
}
const _addFoodItem = addFoodItem;
addFoodItem = async function (date, item) { const ok = await _addFoodItem(date, item); if (ok !== false) tipFood(date); return ok; };
const _addFoodItems = addFoodItems;
addFoodItems = async function (date, items) { const ok = await _addFoodItems(date, items); if (ok !== false) tipFood(date); return ok; };
const _addWater = addWater;
addWater = async function (date, oz) {
  const pid = me(), b = date === todayIso() ? waterFrac(pid, date) : null, ok = await _addWater(date, oz);
  if (ok === false || b == null || !(oz > 0)) return ok;
  const a = waterFrac(pid, date), g = weekGoals(pid, weekStart(date)).waterOz;
  if (b < 1 && a >= 1) tipPush({ lvl: 'some', text: 'Water goal done: ' + g + ' oz today.' });
  else if (b < 0.5 && a >= 0.5) tipPush({ lvl: 'more', text: 'Halfway on water. ' + Math.max(0, Math.round(g * (1 - a))) + ' oz to go.' });
  return ok;
};
const _logActivity = logActivity;
logActivity = async function (date, entry, felt) {
  const pid = me(), cur = getDoc(PATH.session(pid, date)), isNew = !(cur && Array.isArray(cur.acts) && cur.acts.some(x => x && x.id === entry.id));
  const ok = await _logActivity(date, entry, felt);
  if (ok === false || !isNew || weekStart(date) !== weekStart(todayIso())) return ok;
  const ws = weekStart(date), s = weekScore(pid, ws), g = weekGoals(pid, ws);
  tipPush({ lvl: 'some', text: 'That counts: ' + s.active + ' of ' + g.goal + ' active days this week' + (s.active >= g.goal ? '. Move is full.' : '.') });
  return ok;
};
const _sleepSave = ACT['sleep-save'];
ACT['sleep-save'] = async el => {
  const pid = me(), date = el.dataset.day, f = validIso(date) ? sleepForm(pid, date) : null, mins = f ? sleepSpan(f.bed, f.wake) : 0;
  await _sleepSave(el);
  const s = sleepOn(pid, date); if (date !== todayIso() || !s || !(s.mins < 360) || s.mins !== mins || dayInfo(pid, date).logged) return;
  const light = P(pid).plan === 'program' ? 'express' : 'low';
  tipPush({ lvl: 'some', text: 'Short night (' + sleepText(s) + '). Make today lighter: ' + PLAN_WORD[light] + '?',
    acts: [{ label: 'Apply', run: async () => { if (await savePlan(pid, todayIso(), { plan: light, by: 'coach' })) { render(); toast('Today: ' + PLAN_WORD[light] + '.'); } } }, notNow] });
};
// the other person logged today: only the shared weekly points, never their food, sleep or weight
const tipSeen = {};
function tipSnap(colPath) {
  const pid = me(); if (!pid) return; const o = otherPid(pid); if (colPath !== PATH.sessions(o)) return;
  const t = todayIso(), d = state.data[o].sessions[t], sig = d ? String(d.updatedAt || d.savedAt || 'x') : '';
  if (!(o in tipSeen) || !state.ready) { tipSeen[o] = sig; return; }
  if (sig === tipSeen[o]) return; tipSeen[o] = sig; if (!d) return;
  const ws = weekStart(t), a = weekScore(pid, ws).total, b = weekScore(o, ws).total;
  tipPush({ lvl: 'some', text: P(o).name + ' just logged today. This week: you ' + a + ', ' + P(o).name + ' ' + b + '.' });
}

// Version 29: the start tip waits for the first exercise's screen (after the warm-up is logged or skipped)
const _wmDrawV29 = wmDraw;
wmDraw = function () { _wmDrawV29.apply(this, arguments); if (wm && !wm.tipFirst && !wm.mini && wm.plan.kind === 'lift' && wm.view === 'main' && wm.i >= 0) { const w = wm; setTimeout(() => { if (wm === w) tipFirstUp(); }, 250); } };
