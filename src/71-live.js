/* ---------- Version 24: rest lengths, haptics, "Next up", minimize, the number pad, Taken, Not feeling this ---------- */
// Workout settings live on each person's profile under `workout` (Me > Workout). Nothing here writes unless tapped.
const WK_DEF = { haptics: true, auto: true, after: 'rest', small: 60, core: 30, restView: 'full' }; // version 45: rest fills the screen, after an exercise's last set too, unless restView is 'pill' (the small pill on the exercise screen, version 42's default)
const wkSet = pid => Object.assign({}, WK_DEF, P(pid || me()).workout || {});
// big lifts: squat, bench, press, row, deadlift, pulldown (and the leg press, the machine squat)
const BIG = ['squat', 'legpress', 'chestpress', 'dbbench', 'inclinedb', 'shoulderpress', 'dbshoulder', 'latpull', 'assistpull', 'seatedrow', 'dbrow', 'bbrdl', 'dbrdl'];
const restCat = key => (CORE.includes(key) || (EX[key] && EX[key].bw) ? 'core' : BIG.includes(key) ? 'big' : 'small');
const REST_CAT = { big: 'Big lifts', small: 'Machines and smaller lifts', core: 'Core and stretches' };
function restLen(key, pid) {
  const w = wkSet(pid), own = w.restEx && isNum(w.restEx[key]) ? w.restEx[key] : null; if (own) return own;
  const c = restCat(key); if (c === 'big') return isNum(w.big) ? w.big : restSeconds(); // the Program tab's old setting, until one is chosen here
  return isNum(w[c]) ? w[c] : WK_DEF[c];
}
// One short tap, only where it helps: 10 seconds left, and 0. Off in Me > Workout turns every one off.
function buzz(why) {
  (window.__buzz = window.__buzz || []).push(why);
  if (!wkSet().haptics) return;
  try { if (navigator.vibrate) navigator.vibrate(35); } catch (e) { /* not supported (iPhone browsers have no vibration) */ }
}
const blurField = () => { const a = document.activeElement; if (a && a.matches && a.matches('input, textarea, select') && a.blur) a.blur(); };
// a countdown that runs on a start time and a length, so locking the phone or leaving the app never skews it
function restMarks(r) {
  const left = r.end - Date.now();
  if (left <= 10000 && left > 0 && !r.at10 && r.total > 12) { r.at10 = true; buzz('10s'); }
  if (left <= 0 && !r.over) { r.over = true; if (!r.skipped) buzz('0'); return true; }
  return false;
}
const restStore = () => { if (!wm || wm.plan.kind !== 'lift') return; const d = state.drafts[wm.date]; if (!d || !d.wm) return; d.wm.rest = wm.rest ? { end: wm.rest.end, total: wm.rest.total, key: wm.rest.key, to: wm.rest.to, toKey: wm.rest.toKey || null, chip: !!wm.rest.chip } : null; if (wm.bump) d.wm.bump = wm.bump; else delete d.wm.bump; d.wm.ms = wmElapsed(); d.wm.at = Date.now(); d.wm.live = true; persistDrafts(); };
function restBegin(key, to, chip) {
  const sec = restLen(key, wm.pid);
  const nx = wmSlots()[to]; wm.rest = { end: Date.now() + sec * 1000, total: sec, key, to, toKey: nx ? nx.key : null, over: false, at10: false, chip: !!chip }; // version 33: what comes next, by key
  wm.restDone = null; restStore();
}
// -15 / +15: the length used is kept with the session (rest), so the coach can see a habit forming
function restNudge(d) {
  const r = wm.rest; if (!r) return;
  const left = Math.max(0, r.end - Date.now()); if (d < 0 && left <= 15000) { r.end = Date.now(); } else r.end = Math.max(r.end, Date.now()) + d * 1000;
  r.total = clamp(r.total + d, 15, 600); r.over = false; r.at10 = r.end - Date.now() <= 10000;
  const dr = draft(wm.date); dr.rest = Object.assign({}, dr.rest, { [r.key]: r.total }); persistDrafts(); restStore();
}
// Three sessions in a row with the same changed rest for one exercise: ask once.
function restAsk(pid, key, date) {
  const w = wkSet(pid); if ((w.asked || {})[key] || (w.restEx || {})[key]) return null;
  const used = recordsOf(pid).filter(r => r.date < date && r.n.ex[key]).slice(-3).map(r => (r.rec.rest && isNum(r.rec.rest[key]) ? r.rec.rest[key] : null));
  if (used.length < 3 || used.some(x => x == null) || !used.every(x => x === used[0])) return null;
  const now = restLen(key, pid); return used[0] !== now ? used[0] : null;
}
ACT['rest-adopt'] = async el => { const pid = me(), w = wkSet(pid), k = el.dataset.k, v = Number(el.dataset.v), yes = el.dataset.yes === '1';
  const next = Object.assign({}, P(pid).workout || {}, { asked: Object.assign({}, w.asked, { [k]: 1 }) }); if (yes) next.restEx = Object.assign({}, w.restEx, { [k]: v });
  if (await saveProfile(pid, { workout: next })) { if (wm) wmDraw(); toast(yes ? 'Rest for ' + EX[k].name.toLowerCase() + ' is ' + restWord(v) + ' from now on.' : 'Kept as it is.'); } };
const restWord = s => (s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : s + ' s');

/* --- the plates: what goes on each side of a 45 lb bar (version 45) --- */
const BAR_LB = 45, PLATES = [45, 25, 10, 5, 2.5], PLATE_H = { 45: 26, 25: 21, 10: 16, 5: 12, 2.5: 9 };
function platesOf(w) { // { side: the plates on each side, left: pounds a side that no plate makes }
  let left = Math.round((w - BAR_LB) / 2 * 100) / 100; const side = []; if (left < 0) return null;
  PLATES.forEach(p => { while (left >= p - 0.001) { side.push(p); left = Math.round((left - p) * 100) / 100; } }); return { side, left };
}
function platesInner(w) {
  const p = platesOf(Number(w) || 0); let x = 26;
  const text = !p ? 'Lighter than the ' + BAR_LB + ' lb bar' : (p.side.length ? p.side.join(' + ') + ' on each side' : 'Just the ' + BAR_LB + ' lb bar') + (p.left ? ', ' + p.left * 2 + ' lb short' : '');
  const pic = (p ? p.side.slice(0, 7) : []).map(k => { const r = '<rect class="pl" x="' + x + '" y="' + (14 - PLATE_H[k] / 2) + '" width="' + (k > 20 ? 7 : 5) + '" height="' + PLATE_H[k] + '" rx="1.5"/>'; x += k > 20 ? 8.5 : 6.5; return r; }).join('');
  return '<svg width="76" height="28" viewBox="0 0 76 28" aria-hidden="true"><rect x="0" y="12.5" width="76" height="3" rx="1.5"/><rect x="20" y="9" width="3" height="10"/>' + pic + '</svg><span>' + text + '</span>';
}
const platesHTML = (key, w) => (eqOf(key) === 'barbell' && w != null ? '<div class="wm-plates" id="wmPlates">' + platesInner(w) + '</div>' : '');
const platesSync = key => { const el = $('#wmPlates'); if (el) el.innerHTML = eqOf(key) === 'barbell' ? platesInner(wm.w) : ''; };

/* --- how a set felt: Easy, Right or Hard, asked while resting (version 45) --- */
// Kept with the workout as `setRate` (exercise -> set index -> 'easy' | 'right' | 'hard'). The exercise's own rating on
// the finish screen, which moves the next session's weight, starts from the answer for its last set.
const FELT = { easy: 'Easy', right: 'Right', hard: 'Hard' };
const feltOf = key => { const r = wmM().setRate; return (r && r[key]) || {}; };
function feltSet(key, i, f) {
  const d = draft(wm.date), all = Object.assign({}, d.setRate), cur = Object.assign({}, all[key]); if (f) cur[i] = f; else delete cur[i];
  if (Object.keys(cur).length) all[key] = cur; else delete all[key]; if (Object.keys(all).length) d.setRate = all; else delete d.setRate; persistDrafts();
}
const feltWords = key => { const f = feltOf(key), s = wmSets({ key }), w = Object.keys(f).filter(i => s.reps[i] != null).map(i => 'set ' + (Number(i) + 1) + ' ' + f[i]); return w.length ? '; they said ' + w.join(', ') : ''; }; // for the coach
function rateFill() {
  if (!wm || wm.plan.kind !== 'lift') return; const d = state.drafts[wm.date]; if (!d || !d.ex || (!d.setRate && !wm.rateAuto)) return; const own = wm.rateOwn || {}, auto = wm.rateAuto = wm.rateAuto || {}; let ch = false;
  Object.keys(d.ex).forEach(k => { const cur = (d.rate || {})[k] || {}; if (own[k] || (cur.f && auto[k] !== cur.f)) return; // chosen on the finish screen: kept
    const at = d.ex[k].reps.reduce((a, r, x) => (setDone(r) ? x : a), -1), f = at < 0 ? null : ((d.setRate || {})[k] || {})[at] || null; if ((cur.f || null) === f) return;
    const v = Object.assign({}, cur); if (f) { v.f = f; auto[k] = f; } else { delete v.f; delete auto[k]; }
    d.rate = Object.assign({}, d.rate); if (Object.keys(v).length) d.rate[k] = v; else delete d.rate[k]; if (!Object.keys(d.rate).length) delete d.rate; ch = true; });
  if (ch) persistDrafts();
}
// the set just done, which this rest follows: the last logged set of the exercise that started it
function restSet() { const p = wmSlots().find(x => x.key === wm.rest.key); if (!p) return null; const s = wmSets(p), i = wm.restOf && wm.restOf.key === p.key && s.reps[wm.restOf.i] != null ? wm.restOf.i : s.reps.reduce((a, r, x) => (r != null ? x : a), -1); return i < 0 ? null : { p, s, i, r: s.reps[i], w: EX[p.key].bw ? null : setW(wmM().ex[p.key], i) }; }
// One step up after an easy set (or one that reached the top of its reps), one down after a hard one: offered, never done
// alone. It holds for the next set only (wm.bump, see wmSetW), and Undo takes it back.
function restBump(o) {
  const nx = wmSlots()[wm.rest.to]; if (!o || !nx || nx.key !== o.p.key || o.w == null) return null; const s = wmSets(nx), i = s.next; if (i < 0) return null;
  const on = wm.bump && wm.bump.key === nx.key && wm.bump.i === i && wm.bump.from != null ? wm.bump : null, f = feltOf(nx.key)[o.i], ex = EX[nx.key], inc = coachInc(nx.key, ex.inc), dir = f === 'hard' ? -1 : f === 'easy' || (!f && o.r >= specFor(nx.key, wm.date).hi) ? 1 : 0;
  if (on) return { on: true, i, key: nx.key, d: Math.round((on.w - on.from) * 100) / 100 }; if (!dir) return null;
  const from = wmSetW(nx, i), to = Math.max(0, Math.round((from + dir * inc) * 100) / 100); return to === from ? null : { on: false, i, key: nx.key, from, to, d: Math.round((to - from) * 100) / 100 };
}
const lbStep = d => (d > 0 ? '+' : '−') + Math.abs(d) + ' lb';
ACT['wm-felt'] = el => { if (!wm || !wm.rest) return; const o = restSet(); if (!o) return; const was = feltOf(o.p.key)[o.i];
  if (wm.bump && wm.bump.from != null) wm.bump = null; // another answer takes back the step the last one added
  feltSet(o.p.key, o.i, was === el.dataset.f ? null : el.dataset.f); restStore(); wmDrawKeep(); };
ACT['wm-bump'] = () => { if (!wm || !wm.rest) return; const b = restBump(restSet()); if (!b) return; wm.bump = b.on ? null : { key: b.key, i: b.i, w: b.to, from: b.from }; restStore(); wmDrawKeep(); };

/* --- the rest screen (version 45): a lap of the oval, how the set felt, and what is next --- */
// It fills the screen in its own dark colors. At 10 seconds it turns yellow, at zero green, and it waits there: the set
// starts with one tap, whenever the person is ready.
const OVAL = 'M170 178H248a70 70 0 0 0 70 -70V92a70 70 0 0 0 -70 -70H92a70 70 0 0 0 -70 70v16a70 70 0 0 0 70 70z';
function nextUpHTML(p, same, o) {
  const s = wmSets(p), sg = suggest(p.key, wm.date), sp = specFor(p.key, wm.date), ex = EX[p.key], i = s.next < 0 ? 0 : s.next, set = coachRx(wm.pid, p.key, wm.date).sets, rx = set[i] || set[set.length - 1] || { r: sp.hi };
  const w = ex.bw ? '' : wmSetW(p, i) + ' lb' + (ex.per ? ' each' : '') + ' × ', reps = same ? (i > 0 && s.reps[i - 1] != null ? s.reps[i - 1] : rx.r) : repsOf41(sp), b = same ? restBump(o) : null, f = o && feltOf(o.p.key)[o.i], G = GUIDE[p.key];
  const note = !same ? (sg.deload ? 2 : sp.sets) + ' × ' + reps + (ex.bw ? '' : ', ' + wmSetW(p, i) + ' lb' + (ex.per ? ' each' : '')) : b && b.on ? lbStep(b.d) + (f === 'hard' ? ', keep the reps' : f === 'easy' ? ', that was easy' : '') : b && !f ? 'Top of your ' + repsOf41(sp) + ' reps' : '';
  return '<div class="wm-nextup" id="wmNextUp">' + (G || fgDef(p.key) ? fgThumb(p.key, 1.35) : '') + '<div><span>' + (same ? 'Next, set ' + (i + 1) + ' of ' + s.n : 'Next ' + (eqOf(p.key) === 'machine' ? 'machine' : 'lift')) + '</span><b' + (same ? ' class="num"' : '') + '>' + (same ? w + reps + (ex.bw ? ' reps' : '') : esc(ex.name)) + '</b>' + (note ? '<span class="num">' + note + '</span>' : '') + '</div>' +
    (!same ? '<button type="button" class="wm-btn sm" id="wmNextTaken" data-a="wm-taken" data-k="' + p.key + '">Taken?</button>' : b ? '<button type="button" class="wm-btn sm" id="wmBump" data-a="wm-bump"' + (b.on ? ' aria-label="Undo the weight change"' : '') + '>' + (b.on ? 'Undo' : lbStep(b.d)) + '</button>' : '') + '</div>';
}
function liveRestHTML() {
  const slots = wmSlots(), p = slots[wm.rest.to], o = restSet(), same = !!(p && o && p.key === o.p.key), ask = restAsk(wm.pid, wm.rest.key, wm.date), f = o ? feltOf(o.p.key)[o.i] : null, who = P(wm.pid), n = p ? wmSets(p) : null;
  const chk = [0, 1, 2].map(x => [0, 1, 2, 3].map(y => '<rect x="' + (164 + x * 4) + '" y="' + (166 + y * 6) + '" width="4" height="6" fill="' + ((x + y) % 2 ? '#e9d9c4' : '#a8442f') + '"/>').join('')).join('');
  return wmLiftTop() + '<div class="wm-body wm-restv"><div class="wm-resthead"><b id="wmRestWord">Rest</b>' + (o ? '<span class="num" id="wmRestSet">Set ' + (o.i + 1) + ' logged: ' + (o.w == null ? '' : o.w + ' lb × ') + o.r + (o.w == null ? ' reps' : '') + '</span>' : '') + '</div>' +
    '<div class="wm-oval" id="wmRing" role="timer"><svg viewBox="0 0 340 200" aria-hidden="true" fill="none"><path class="ob" d="' + OVAL + '"/><path class="of" id="wmRingFg" d="' + OVAL + '" pathLength="1" stroke-dasharray="0 2"/>' + chk + '<g id="wmLapCar"><circle r="14"/><text y="6" text-anchor="middle">' + esc(who.avatar || who.name.slice(0, 1).toUpperCase()) + '</text></g></svg><div><b class="num" id="wmRestTime"></b><span id="wmRestOf"></span></div></div>' +
    (o ? '<div class="wm-felt" id="wmFelt"><div><b>How was that set?</b><button type="button" class="wm-btn sm" id="wmAsk" data-a="chat-open" data-who="me">Ask the coach</button></div><div class="wm-feltrow" role="group" aria-label="How was that set?">' + Object.keys(FELT).map(k => '<button type="button" class="wm-btn" data-a="wm-felt" data-f="' + k + '" aria-pressed="' + (f === k) + '">' + FELT[k] + '</button>').join('') + '</div></div>' : '') +
    (p ? nextUpHTML(p, same, o) : '') +
    (ask ? '<div class="banner" id="restAsk"><span>Make ' + restWord(ask) + ' your rest for ' + esc(EX[wm.rest.key].name.toLowerCase()) + '? You set it that way the last three times.</span><div class="row"><button type="button" class="small" data-a="rest-adopt" data-k="' + wm.rest.key + '" data-v="' + ask + '" data-yes="1">Yes</button><button type="button" class="quiet" data-a="rest-adopt" data-k="' + wm.rest.key + '" data-v="' + ask + '" data-yes="0">No</button></div></div>' : '') +
    '</div><div class="wm-nav rest"><button type="button" class="wm-btn" id="wmRestLess" data-a="wm-restless" aria-label="15 seconds less">−15</button><button type="button" class="wm-btn" id="wmRestAdd" data-a="wm-restadd" aria-label="15 seconds more">+15</button><button type="button" class="wm-btn on" id="wmRestSkip" data-a="wm-restskip">' + (same ? 'Start Set ' + ((n.next < 0 ? 0 : n.next) + 1) : 'Next Lift') + '</button></div>';
}
// the clock, the car and the colors: painted by the timer, never a redraw
function restPaint() {
  const r = wm && wm.rest, box = $('#wmRing'), lap = $('#wmRingFg'); if (!r || !box || !lap) return;
  const ms = r.end - Date.now(), left = Math.max(0, Math.ceil(ms / 1000)), f = clamp(1 - ms / 1000 / r.total, 0, 1), start = ($('#wmRestSkip') || {}).textContent || 'Next Lift';
  wmEl.dataset.rest = left > 10 ? '' : left ? 'soon' : 'go';
  lap.setAttribute('stroke-dasharray', f.toFixed(4) + ' 2');
  try { const q = lap.getPointAtLength(lap.getTotalLength() * f); $('#wmLapCar').setAttribute('transform', 'translate(' + q.x.toFixed(1) + ' ' + q.y.toFixed(1) + ')'); } catch (e) { /* not laid out yet */ }
  wmPatch('wmRestTime', left ? wmTime(left * 1000) : 'GO'); wmPatch('wmRestWord', left > 10 ? 'Rest' : left ? 'Get set' : 'Green flag');
  wmPatch('wmRestOf', left ? 'of ' + wmTime(r.total * 1000) : (start === 'Next Lift' ? 'Next lift' : start.replace('Start ', '')) + ' is up' + (ms < -5000 ? ' · ' + wmTime(-ms) + ' over' : ''));
}
// the small countdown on an exercise screen: after an exercise's last set, or once a rest has run out
function restChipHTML() {
  const r = wm.rest;
  if (r && r.chip) return '<div class="wm-chip" id="wmRestChip" role="timer"><span>Rest <b class="num" id="wmChipTime">' + wmTime(r.end - Date.now() + 999) + '</b></span><button type="button" class="wm-btn sm" data-a="wm-restless">−15</button><button type="button" class="wm-btn sm" data-a="wm-restadd">+15</button><button type="button" class="wm-btn sm" data-a="wm-restskip" aria-label="Dismiss rest">×</button></div>';
  if (wm.restDone && Date.now() - wm.restDone < 5000) return '<div class="wm-chip done go" id="wmRestChip"><span><b class="gochip">Go</b> Rest done <b class="num" id="wmChipTime">' + wmTime(Date.now() - wm.restDone) + '</b> ago</span></div>'; // Version 26: a green Go at zero
  if (wm.restDone && Date.now() - wm.restDone < 15 * 60000) return '<div class="wm-chip done" id="wmRestChip"><span>Rest done <b class="num" id="wmChipTime">' + wmTime(Date.now() - wm.restDone) + '</b> ago</span></div>';
  return '';
}
ACT['wm-restless'] = () => { restNudge(-15); wmRestTick(); if (wm && wm.view === 'main') wmDrawKeep(); };

/* --- minimize: a glass pill above the tab bar; the app works underneath --- */
const wmFull = () => !!(wm && !wm.mini);
const wmPillEl = $('#wmPill');
function wmPillDraw() {
  if (!wmPillEl) return;
  if (!wm || !wm.mini) { wmPillEl.hidden = true; return; }
  let t = wm.plan.title || 'Workout', sub = wmTime(wmElapsed());
  if (wm.plan.kind === 'lift') { wmSeat(); const p = wmSlots()[wm.i]; if (p) { const s = wmSets(p); t = EX[p.key].name; sub = s.next < 0 ? 'All sets logged' : 'Set ' + (s.next + 1) + ' of ' + s.n; } else if (wm.i < 0) t = 'Warm-up'; }
  const r = wm.rest; if (r && !r.over) sub += ' · rest ' + wmTime(r.end - Date.now() + 999); else if (r || wm.restDone) sub += ' · rest done';
  wmPillEl.hidden = false; wmPillEl.innerHTML = '<span class="wp-dot" aria-hidden="true"></span><span class="wp-t"><b>' + esc(t) + '</b><span class="num">' + esc(sub) + '</span></span><span class="wp-up" aria-hidden="true">⌃</span>';
  wmPillEl.setAttribute('aria-label', 'Live workout: ' + t + ', ' + sub + '. Tap to go back to full screen');
}
ACT['wm-mini'] = () => { if (!wm) return; wm.mini = true; const nv = $('#tabs'); if (nv) nv.classList.remove('mini'); /* version 33: the page comes back with the bar and the pill at full size */ restStore(); wmEl.hidden = true; document.body.style.overflow = ''; if (wm.stale || true) render(); wmPillDraw(); dockLook(); };
ACT['wm-max'] = () => { if (!wm) return; if (state.ov) closeOv(); wm.mini = false; wmEl.hidden = false; document.body.style.overflow = 'hidden'; wmPillDraw(); wmDraw(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) restStore(); else if (wm) { wmTick(); if (wm.mini) wmPillDraw(); } });

/* --- the number pad: weight and reps without the iPhone keyboard --- */
function padHTML() {
  const p = wm.pad, keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', p.f === 'w' ? '.' : '', '0', '⌫'];
  return '<div class="wm-pad" id="wmPad" role="dialog" aria-label="' + (p.f === 'w' ? 'Weight' : 'Reps') + '"><div class="wm-padsheet"><span class="grab" aria-hidden="true"></span><div class="eyebrow">' + (p.f === 'w' ? 'Weight, lb' : 'Reps') + '</div><b class="num" id="wmPadVal">' + esc(p.v || '0') + '</b>' +
    '<div class="wm-keys">' + keys.map(k => (k ? '<button type="button" class="wm-btn" data-a="wm-padkey" data-k="' + k + '"' + (k === '⌫' ? ' aria-label="Delete"' : '') + '>' + k + '</button>' : '<span></span>')).join('') + '</div>' +
    '<div class="row"><button type="button" class="wm-btn" data-a="wm-padx">Cancel</button><button type="button" class="primary" id="wmPadOk" data-a="wm-padok">Done</button></div></div></div>';
}
ACT['wm-pad'] = el => { blurField(); wm.pad = { f: el.dataset.f, v: '' }; wmDrawKeep(); };
ACT['wm-padkey'] = el => { const p = wm.pad; if (!p) return; const k = el.dataset.k; if (k === '⌫') p.v = p.v.slice(0, -1); else if (k === '.') { if (!p.v.includes('.')) p.v = (p.v || '0') + '.'; } else if (p.v.length < 6) p.v = p.v === '0' ? k : p.v + k; wmPatch('wmPadVal', p.v || '0'); };
ACT['wm-padx'] = () => { wm.pad = null; wmDrawKeep(); };
ACT['wm-padok'] = () => { const p = wm.pad; if (!p) return; const v = Number(p.v); if (p.v !== '' && isFinite(v)) { if (p.f === 'w') wm.w = clamp(Math.round(v * 10) / 10, 0, 2000); else wm.r = clamp(Math.round(v), 0, 100); } wm.pad = null; wmDrawKeep(); };

/* --- Change (version 45): one button for a swap, a taken machine, something that hurts, or a machine this gym lacks --- */
// `wm.swap` opens it. `wm.takenOpen` is the same sheet from "Taken?" and "Still taken": a swap from there also notes the
// machine as busy at this hour. `wm.nfOpen` is its second page, "Something hurts or feels off".
function changeHTML(p) {
  const key = p.key, slots = wmSlots(), tk = !!wm.takenOpen, best = coachSwaps(wm.pid, slots, p).map(o => o.key), all = best.concat(swapOptions(slots, p).filter(k => !best.includes(k))), more = wm.swapAll ? all : all.slice(0, 3);
  const lastW = k => { const l = lastLog(k, wm.date), w = l && !EX[k].bw ? topW(k, l) : null; return EX[k].bw ? 'bodyweight' : w != null ? w + ' lb' + (EX[k].per ? ' each' : '') + ' last time' : 'new for you'; };
  const pick = (a, k) => '<button type="button" class="wm-opt" data-a="' + a + '" data-base="' + p.base + '" data-to="' + k + '">' + fgThumb(k) + '<b>' + esc(EX[k].name) + '</b><span>' + (k === p.base ? 'the planned one' : lastW(k)) + '</span></button>', grid = (a, list) => '<div class="wm-opts" id="wmSwaps">' + list.map(k => pick(a, k)).join('') + '</div>';
  const row = (id, a, extra, t, sub) => '<button type="button" class="wm-row" id="' + id + '" data-a="' + a + '"' + extra + '><b>' + t + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</button>';
  if (wm.nfOpen) { const any = wmLiftAny(), kind = wmKind(), other = rotation(wm.pid).filter(k => k !== kind), ez = GUIDE[key] && GUIDE[key].easier && GUIDE[key].easier.k, soft = k => (k === ez ? 0 : eqOf(k) === 'machine' ? 1 : eqOf(k) === 'cable' ? 2 : 3), gentle = best.concat(ez && all.includes(ez) && !best.includes(ez) ? [ez] : []).sort((a, b) => soft(a) - soft(b)).slice(0, 3);
    return wmSheetHTML('wmChangeSheet', 'Something feels off', '<p class="muted">Stop if it is a sharp pain. ' + (gentle.length ? 'You can swap to one of these, the gentlest first.' : 'Nothing else here works the same muscles.') + '</p>' + (gentle.length ? grid('wm-nfswap', gentle) : '') +
      '<div class="wm-rows">' + row('wmTellCoach', 'chat-open', ' data-who="me"', 'Tell the coach what hurts', 'It remembers, and plans around it') + '</div>' +
      '<div class="eyebrow">A different session today</div>' + (any ? '<p class="tiny muted">Sets are logged already: finish or save those first.</p>' : '<div class="wm-rows">' + other.map(k => row('wmDay-' + k, 'wm-nfday', ' data-k="' + k + '"', esc(DAYS[k].name) + ' instead', '')).join('') +
        row('wmNfShort', 'wm-nfplan', ' data-c="short"', 'Express: three lifts', '') + row('wmNfTired', 'wm-nfplan', ' data-c="tired"', 'Cardio: track or pool', '') + row('wmNfSore', 'wm-nfplan', ' data-c="sore"', 'Recovery: stretch and heat', '') + '</div>') + '<button type="button" class="wm-btn sm" id="wmNfBack" data-a="wm-nfx">‹ Back</button>'); }
  const stand = key === p.base ? defaultSwapOption(p.base) : null, nx = slots.find(x => x.key !== key && wmSets(x).next >= 0);
  return wmSheetHTML('wmChangeSheet', tk ? EX[key].name + ' is taken' : 'Change this lift', (all.length ? grid(tk ? 'wm-takeswap' : 'wm-swapto', more) + (all.length > more.length ? '<button type="button" class="wm-btn sm" id="wmSwapMore" data-a="wm-swapall">' + (all.length - more.length) + ' more</button>' : '') : '<p class="muted">Nothing else here works the same muscles.</p>') +
    '<div class="wm-rows">' + (nx ? row('wmComeBack', 'wm-comeback', ' data-k="' + key + '"', tk ? 'Come back to it' : 'The machine is taken', 'Do the next lift now, come back to this one') : '') + row('wmNotFeel', 'wm-notfeel', '', 'Something hurts or feels off', 'A gentler move for the same muscles, or another session') +
    (stand ? row('wmNotGym', 'wm-notgym', '', 'My gym doesn\'t have it', esc(EX[stand].name) + ' takes its place in every future workout') : '') + (nx ? row('wmSkipIt', 'wm-parkskip', ' data-k="' + key + '"', 'Skip it today', '') : '') + '</div>');
}
ACT['wm-swapall'] = () => { wm.swapAll = true; wmDrawKeep(); };
const takenNote = key => { const d = draft(wm.date); d.taken = (d.taken || []).concat([{ ex: key, at: new Date().toISOString() }]); d.recovered = false; persistDrafts(); };
ACT['wm-taken'] = el => { const k = el.dataset.k, slots = wmSlots(), i = slots.findIndex(x => x.key === k); if (i < 0) return; if (wm.view === 'rest') { wm.rest.chip = true; wm.view = 'main'; } wm.i = i; wmLoadEx(); wm.takenOpen = true; wmDraw(); };
ACT['wm-takeswap'] = el => { const p = wmSlots()[wm.i]; if (!p) return; takenNote(p.key); const d = draft(wm.date); d.swaps[el.dataset.base] = el.dataset.to; d.eqs = Object.assign({}, d.eqs, { [el.dataset.to]: eqOf(el.dataset.to) }); persistDrafts(); wm.takenOpen = false; wmLoadEx(); wmDraw(); };
ACT['wm-comeback'] = el => { const k = el.dataset.k; takenNote(k); const d = draft(wm.date); d.park = (d.park || []).filter(x => x !== k).concat([k]); persistDrafts(); wm.takenOpen = false; if (wm.cur === k) { const nx = wmSlots().find(x => x.key !== k && wmSets(x).next >= 0); if (nx) wmGoKey(nx.key); } wmLoadEx(); wmDraw(); }; // version 33: on to the next exercise, by key
// a parked machine waiting while the next exercise is about to start
function parkedWaiting() { const d = state.drafts[wm.date], park = (d && d.park) || []; return wmSlots().find(p => park.includes(p.key) && wmSets(p).next >= 0 && p !== wmSlots()[wm.i]) || null; }
const parkAskHTML = p => '<div class="banner accent" id="wmParkAsk"><span><b>' + esc(EX[p.key].name) + ' open now?</b></span><div class="row"><button type="button" class="small" data-a="wm-parknow" data-k="' + p.key + '">Do it now</button><button type="button" class="small" data-a="wm-parkstill" data-k="' + p.key + '">Still taken</button></div></div>';
ACT['wm-parknow'] = el => { const d = draft(wm.date); d.park = (d.park || []).filter(x => x !== el.dataset.k); persistDrafts(); const i = wmSlots().findIndex(x => x.key === el.dataset.k); if (i >= 0) wm.i = i; wm.parkAsk = false; wmLoadEx(); wmDraw(); };
ACT['wm-parkstill'] = el => { wm.parkAsk = false; const i = wmSlots().findIndex(x => x.key === el.dataset.k); if (i >= 0) { wm.i = i; wmLoadEx(); wm.takenOpen = true; } wmDraw(); };
ACT['wm-parkskip'] = el => { const k = el.dataset.k, d = draft(wm.date); d.park = (d.park || []).filter(x => x !== k); persistDrafts(); wm.takenOpen = false; const s = wmSlots(), at = s.findIndex(x => x.key === k), open = x => x.key !== k && wmSets(x).next >= 0; let nx = s.findIndex((x, i) => i > at && open(x)); if (nx < 0) nx = s.findIndex(open); if (nx >= 0) wm.i = nx; wmLoadEx(); wmDraw(); };
// the live order: the coach's order chosen when the session started (busy machines first, weak spots early), then
// whatever was parked with "Come back to it" moves after everything else
function liveOrder(slots) {
  const d = state.drafts[wm.date], lv = liveListOf(d), order = lv ? lv.list.map(x => x.base) : (d && d.order) || [], park = (d && d.park) || []; // version 33: a live lift keeps its stored order
  const at = p => { const i = order.indexOf(p.after || p.base); return (i < 0 ? 99 : i) + (p.after ? 0.5 : 0); }; // version 26: a swapped-in exercise follows the one it replaced
  return slots.map((p, i) => ({ p, i })).sort((a, b) => (a.p.addon ? 1 : 0) - (b.p.addon ? 1 : 0) || (park.includes(a.p.key) ? 1 : 0) - (park.includes(b.p.key) ? 1 : 0) || at(a.p) - at(b.p) || a.i - b.i).map(x => x.p); /* the coach's extra exercise always comes last */
}

/* --- something feels off: another session for today, or another exercise --- */
ACT['wm-notfeel'] = () => { wm.nfOpen = true; wmDrawKeep(); };
ACT['wm-nfx'] = () => { wm.nfOpen = false; wm.swap = true; wmDrawKeep(); };
ACT['wm-nfswap'] = el => { const d = draft(wm.date); d.swaps[el.dataset.base] = el.dataset.to; d.eqs = Object.assign({}, d.eqs, { [el.dataset.to]: eqOf(el.dataset.to) }); persistDrafts(); wm.nfOpen = false; wmLoadEx(); wmDraw(); };
function nfSwitch(plan) { const date = wm.date; wmDropDraft(); wmClose(); state.selDate = date; wmOpen(plan, null); }
ACT['wm-nfday'] = el => { const k = el.dataset.k; if (!DAYS[k] || wmLiftAny()) return; nfSwitch({ kind: 'lift', title: DAYS[k].name, felt: null, day: k, express: false }); };
ACT['wm-nfplan'] = el => { if (wmLiftAny()) return; const c = el.dataset.c, pv = ciPreview(wm.pid, wm.date, c); if (!pv) return; nfSwitch(pv.lift ? { kind: 'lift', title: pv.title, felt: c, day: pv.lift.kind, express: pv.lift.express } : pv.plan); };

/* --- after the workout: an optional rating per exercise --- */
function rateHTML() { // version 45: each lift with its picture, its sets and what went up; before saving, with its rating
  const m = wmM(), rec = wm.saved && state.sessions[wm.date], ex = rec ? normalize(rec).ex : m.ex, keys = Object.keys(ex).filter(k => EX[k] && ex[k].reps.some(r => r !== '' && r != null)), rate = m.rate || {};
  if (!keys.length) return '';
  const up = k => { if (EX[k].bw) return ''; const last = lastLog(k, wm.date), top = topW(k, ex[k]), was = last && topW(k, last), d = top != null && was != null ? Math.round((top - was) * 100) / 100 : 0; return d && (EX[k].inc < 0 ? d < 0 : d > 0) ? (d > 0 ? 'Up ' + d + ' lb' : -d + ' lb less help') + ' from last time' : ''; };
  return '<div class="wm-rate" id="wmRate">' + keys.map(k => { const v = rate[k] || {}, e = ex[k];
    return '<div class="wm-raterow" data-k="' + k + '">' + fgThumb(k) + '<div><b>' + esc(EX[k].name) + '</b><p class="num">' + e.reps.map((r, i) => (r === '' || r == null ? null : EX[k].bw ? r + ' reps' : setW(e, i) + ' × ' + r)).filter(Boolean).join(', ') + '</p>' + (up(k) ? '<p class="wm-up">' + up(k) + '</p>' : '') + '</div>' +
      (wm.saved ? '' : '<div class="wm-ratectl"><div class="seg" role="group" aria-label="How was ' + esc(EX[k].name) + '?">' + [['easy', 'Too easy'], ['right', 'Right'], ['hard', 'Too hard']].map(f => '<button type="button" data-a="wm-rate" data-k="' + k + '" data-f="' + f[0] + '" class="' + (v.f === f[0] ? 'on' : '') + '" aria-pressed="' + (v.f === f[0]) + '">' + f[1] + '</button>').join('') + '</div>' +
      '<button type="button" class="wm-btn sm' + (v.t === 1 ? ' on' : '') + '" data-a="wm-thumb" data-k="' + k + '" data-t="1" aria-pressed="' + (v.t === 1) + '" aria-label="Thumbs up">' + icon('thumbup') + '</button><button type="button" class="wm-btn sm' + (v.t === -1 ? ' on' : '') + '" data-a="wm-thumb" data-k="' + k + '" data-t="-1" aria-pressed="' + (v.t === -1) + '" aria-label="Thumbs down">' + icon('thumbdown') + '</button></div>') + '</div>'; }).join('') + '</div>';
}
const rateSet = (k, patch) => { const d = draft(wm.date); d.rate = Object.assign({}, d.rate); const cur = Object.assign({}, d.rate[k]); Object.keys(patch).forEach(x => { if (cur[x] === patch[x]) delete cur[x]; else cur[x] = patch[x]; }); if (Object.keys(cur).length) d.rate[k] = cur; else delete d.rate[k]; if (!Object.keys(d.rate).length) delete d.rate; persistDrafts(); };
// Version 39: a rating changes only its own row, in place. Redrawing the whole finish screen moved the list (and a tap
// that then landed on another row's selected option cleared that one). Nothing is focused, so nothing scrolls into view.
function rateRowSync(k) {
  const row = Array.from(wmEl.querySelectorAll('.wm-raterow')).find(r => r.dataset.k === k);
  if (!row) { wmDraw(); return; }
  const v = (wmM().rate || {})[k] || {};
  row.querySelectorAll('[data-a="wm-rate"]').forEach(b => { const on = v.f === b.dataset.f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  row.querySelectorAll('[data-a="wm-thumb"]').forEach(b => { const on = v.t === Number(b.dataset.t); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
}
ACT['wm-rate'] = el => { wm.rateOwn = Object.assign({}, wm.rateOwn, { [el.dataset.k]: 1 }); rateSet(el.dataset.k, { f: el.dataset.f }); rateRowSync(el.dataset.k); };
ACT['wm-thumb'] = el => { rateSet(el.dataset.k, { t: Number(el.dataset.t) }); rateRowSync(el.dataset.k); };

/* --- Me > Workout --- */
function workoutCardHTML(pid) {
  const w = wkSet(pid), seg = (a, v, opts) => '<div class="seg" role="group">' + opts.map(o => '<button type="button" data-a="wk-set" data-k="' + a + '" data-v="' + o[0] + '" class="' + (String(v) === String(o[0]) ? 'on' : '') + '" aria-pressed="' + (String(v) === String(o[0])) + '">' + o[1] + '</button>').join('') + '</div>';
  const row = c => { const v = c === 'big' ? (isNum(w.big) ? w.big : restSeconds()) : w[c];
    return '<div class="wkrow" data-cat="' + c + '"><span><b>' + REST_CAT[c] + '</b><span class="tiny muted">' + (c === 'big' ? 'squat, bench, press, row, deadlift, pulldown' : c === 'small' ? 'machines, cables, arms, shoulders' : 'crunches, leg raises, stretches') + '</span></span><div class="stepper sm"><button type="button" data-a="wk-rest" data-c="' + c + '" data-d="-15" aria-label="15 seconds less">−</button><b class="num" id="wkRest-' + c + '">' + restWord(v) + '</b><button type="button" data-a="wk-rest" data-c="' + c + '" data-d="15" aria-label="15 seconds more">+</button></div></div>'; };
  const own = Object.keys(w.restEx || {}).filter(k => EX[k]);
  return '<section class="card stack" id="workoutCard"><h3>Workout</h3><div class="eyebrow">Rest timer</div>' +
    '<div class="wkrow" id="wkRestView"><span><b>Rest timer</b><span class="tiny muted">' + (w.restView === 'full' ? 'Fills the screen, with the next set on it.' : 'A small pill on the exercise screen, with the next set ready.') + '</span></span>' + seg('restView', w.restView === 'full' ? 'full' : 'pill', [['full', 'Full screen'], ['pill', 'Small pill']]) + '</div>' +
    ['big', 'small', 'core'].map(row).join('') +
    (own.length ? '<p class="tiny muted" id="wkOwn">Own rest: ' + own.map(k => esc(EX[k].name) + ' ' + restWord(w.restEx[k])).join(' · ') + ' <button type="button" class="quiet" data-a="wk-ownclear">Clear</button></p>' : '') +
    '<div class="wkrow"><span><b>Start rest automatically after a set</b></span>' + seg('auto', w.auto ? 1 : 0, [[1, 'On'], [0, 'Off']]) + '</div>' +
    (w.restView === 'full' ? '<div class="wkrow"><span><b>After an exercise\'s last set</b></span>' + seg('after', w.after, [['rest', 'Full rest screen'], ['next', 'Go to next exercise']]) + '</div>' : '') + // version 42: with the small pill, the next exercise always comes up with the pill running
    '<div class="wkrow"><span><b>Haptics</b><span class="tiny muted">One short tap at 10 seconds left and at 0. iPhone browsers have no vibration.</span></span>' + seg('haptics', w.haptics ? 1 : 0, [[1, 'On'], [0, 'Off']]) + '</div></section>';
}
async function wkSave(patch) { const pid = me(), next = Object.assign({}, P(pid).workout || {}, patch); if (await saveProfile(pid, { workout: next })) render(); }
ACT['wk-set'] = el => { const k = el.dataset.k, v = el.dataset.v; wkSave({ [k]: k === 'after' || k === 'restView' ? v : v === '1' }); };
ACT['wk-rest'] = el => { const c = el.dataset.c, w = wkSet(), cur = c === 'big' ? (isNum(w.big) ? w.big : restSeconds()) : w[c]; wkSave({ [c]: clamp(cur + Number(el.dataset.d), 30, 180) }); };
ACT['wk-ownclear'] = () => wkSave({ restEx: {} });
// after a reload: a live lift that was running today comes back minimized, clock and rest timer where they were
function liveComeBack() {
  if (!state.pid || wm || state.ov || P(me()).plan !== 'program') return;
  // Version 44: a lift started before midnight and still going a few hours later is the day before's, and comes back too
  const t = todayIso(), late = addDays(t, -1), on = x => { const d = state.drafts[x]; return !!(d && d.wm && d.wm.live && wmDraftOn(x)); };
  const date = on(t) ? t : on(late) && Date.now() - (state.drafts[late].wm.at || 0) < 4 * 3600000 ? late : null; if (!date) return;
  const d = state.drafts[date]; state.selDate = date; wmOpen({ kind: 'lift', title: d.wm.title || 'Lift', felt: d.checkin || null, day: kindFor(date, d), express: d.checkin === 'short' }, null, true, { mini: true });
  state.selDate = t;
}
