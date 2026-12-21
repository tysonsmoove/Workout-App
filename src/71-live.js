/* ---------- Version 24: rest lengths, haptics, "Next up", minimize, the number pad, Taken, Not feeling this ---------- */
// Workout settings live on each person's profile under `workout` (Me > Workout). Nothing here writes unless tapped.
const WK_DEF = { haptics: true, auto: true, after: 'next', small: 60, core: 30, restView: 'pill' }; // version 42: rest is the small pill on the exercise screen unless restView is 'full'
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
const restStore = () => { if (!wm || wm.plan.kind !== 'lift') return; const d = state.drafts[wm.date]; if (!d || !d.wm) return; d.wm.rest = wm.rest ? { end: wm.rest.end, total: wm.rest.total, key: wm.rest.key, to: wm.rest.to, toKey: wm.rest.toKey || null, chip: !!wm.rest.chip } : null; d.wm.ms = wmElapsed(); d.wm.at = Date.now(); d.wm.live = true; persistDrafts(); };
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

/* --- the rest screen: "Next up" first, the timer smaller --- */
function nextUpHTML(p, same) {
  const s = wmSets(p), sg = suggest(p.key, wm.date), sp = specFor(p.key, wm.date), ex = EX[p.key], rx = coachRx(wm.pid, p.key, wm.date), i = s.next < 0 ? 0 : s.next, set = rx.sets[i] || rx.sets[rx.sets.length - 1] || { w: sg.w, r: sp.hi };
  const w = ex.bw ? '' : wmSetW(p, i) + ' lb' + (ex.per ? ' each' : ''), reps = same && i > 0 && s.reps[i - 1] != null ? s.reps[i - 1] : set.r;
  if (same) return '<div class="wm-nextup big" id="wmNextUp"><div class="eyebrow">Next up</div><b>Set ' + (i + 1) + ' of ' + s.n + ' · ' + esc(ex.name) + '</b><span class="num">' + (w ? w + ' × ' : '') + reps + '</span></div>';
  const G = GUIDE[p.key], how = G && G.steps && G.steps[0] ? G.steps[0] : '';
  return '<div class="wm-nextup big" id="wmNextUp"><div class="eyebrow">Next ' + (eqOf(p.key) === 'machine' ? 'machine' : 'exercise') + '</div><b>' + esc(ex.name) + '</b><span class="tiny muted">' + esc(ex.equip) + '</span>' +
    '<span class="num">' + (w ? w + ' × ' : '') + repsOf41(sp) + ' · ' + (sg.deload ? 2 : sp.sets) + ' sets</span>' + (how ? '<span class="tiny">' + esc(how) + '</span>' : '') +
    '<button type="button" class="wm-btn sm" id="wmNextTaken" data-a="wm-taken" data-k="' + p.key + '">Taken?</button></div>';
}
function liveRestHTML() {
  const slots = wmSlots(), p = slots[wm.rest.to], same = wm.rest.to === wm.i, C = 339.3, ask = restAsk(wm.pid, wm.rest.key, wm.date);
  return wmTopHTML(slots.length + 1, wm.i + 1, (1 + wmLiftFrac() * slots.length) / (slots.length + 1)) + '<div class="wm-body wm-center wm-restv">' + nextUpHTML(p, same) +
    (wm.restOf && motionOf() !== 'full' ? '<div class="wm-pips" id="wmRestPips" aria-hidden="true">' + wm.restOf.reps.map((r, i) => '<span class="wm-pip' + (r != null ? ' on' : '') + (i === wm.restOf.i ? ' new' : '') + '">' + (r != null ? r : i + 1) + '</span>').join('') + '</div>' : '') +
    '<div class="wm-restrow"><div class="wm-ring sm" id="wmRing"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="rbg" cx="60" cy="60" r="54"/><circle class="rfg" id="wmRingFg" cx="60" cy="60" r="54" stroke-dasharray="' + C + '" stroke-dashoffset="0"/></svg><b class="num" id="wmRestTime">' + wmTime(wm.rest.end - Date.now() + 999) + '</b></div>' +
    '<div class="row wm-restbtns"><button type="button" class="wm-btn sm" id="wmRestLess" data-a="wm-restless">−15</button><button type="button" class="wm-btn sm" id="wmRestAdd" data-a="wm-restadd">+15</button><button type="button" class="wm-btn sm" id="wmRestSkip" data-a="wm-restskip">Skip</button></div></div>' +
    (ask ? '<div class="banner" id="restAsk"><span>Make ' + restWord(ask) + ' your rest for ' + esc(EX[wm.rest.key].name.toLowerCase()) + '? You set it that way the last three times.</span><div class="row"><button type="button" class="small" data-a="rest-adopt" data-k="' + wm.rest.key + '" data-v="' + ask + '" data-yes="1">Yes</button><button type="button" class="quiet" data-a="rest-adopt" data-k="' + wm.rest.key + '" data-v="' + ask + '" data-yes="0">No</button></div></div>' : '') +
    '<button type="button" class="primary wm-log" id="wmStartNow" data-a="wm-restskip">Start Now</button></div>';
}
// the small countdown on an exercise screen: after an exercise's last set, or once a rest has run out
function restChipHTML() {
  const r = wm.rest;
  if (r && r.chip) return '<div class="wm-chip" id="wmRestChip" role="timer"><span>Rest <b class="num" id="wmChipTime">' + wmTime(r.end - Date.now() + 999) + '</b></span><button type="button" class="wm-btn sm" data-a="wm-restless">−15</button><button type="button" class="wm-btn sm" data-a="wm-restadd">+15</button><button type="button" class="wm-btn sm" data-a="wm-restskip" aria-label="Dismiss rest">×</button></div>';
  if (wm.restDone && Date.now() - wm.restDone < 5000) return '<div class="wm-chip done go" id="wmRestChip"><span><b class="gochip">Go</b> Rest done <b class="num" id="wmChipTime">' + wmTime(Date.now() - wm.restDone) + '</b> ago</span></div>'; // Version 26: a green Go at zero
  if (wm.restDone && Date.now() - wm.restDone < 15 * 60000) return '<div class="wm-chip done" id="wmRestChip"><span>Rest done <b class="num" id="wmChipTime">' + wmTime(Date.now() - wm.restDone) + '</b> ago</span></div>';
  return '';
}
ACT['wm-restless'] = () => { restNudge(-15); wmRestTick(); if (wm.view === 'main') wmDrawKeep(); };

/* --- minimize: a glass pill above the tab bar; the app works underneath --- */
const wmFull = () => !!(wm && !wm.mini);
const wmPillEl = $('#wmPill');
function wmPillDraw() {
  if (!wmPillEl) return;
  if (!wm || !wm.mini) { wmPillEl.hidden = true; return; }
  let t = wm.plan.title || 'Workout', sub = wmTime(wmElapsed());
  if (wm.plan.kind === 'lift') { wmSeat(); const p = wmSlots()[wm.i]; if (p) { const s = wmSets(p); t = EX[p.key].name; sub = s.next < 0 ? 'All sets logged' : 'Set ' + (s.next + 1) + ' of ' + s.n; } else if (wm.i < 0) t = 'Warm-up'; }
  const r = wm.rest; if (r && !r.over) sub += ' · rest ' + wmTime(r.end - Date.now() + 999); else if (wm.restDone) sub += ' · rest done';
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
ACT['wm-pad'] = el => { blurField(); wm.pad = { f: el.dataset.f, v: '' }; wmDraw(); };
ACT['wm-padkey'] = el => { const p = wm.pad; if (!p) return; const k = el.dataset.k; if (k === '⌫') p.v = p.v.slice(0, -1); else if (k === '.') { if (!p.v.includes('.')) p.v = (p.v || '0') + '.'; } else if (p.v.length < 6) p.v = p.v === '0' ? k : p.v + k; wmPatch('wmPadVal', p.v || '0'); };
ACT['wm-padx'] = () => { wm.pad = null; wmDraw(); };
ACT['wm-padok'] = () => { const p = wm.pad; if (!p) return; const v = Number(p.v); if (p.v !== '' && isFinite(v)) { if (p.f === 'w') wm.w = clamp(Math.round(v * 10) / 10, 0, 2000); else wm.r = clamp(Math.round(v), 0, 100); } wm.pad = null; wmDraw(); };

/* --- Taken: swap for now, or come back to it --- */
function takenHTML(p) {
  const opts = coachSwaps(wm.pid, wmSlots(), p);
  return '<div class="wm-taken" id="wmTakenBox"><b>' + esc(EX[p.key].name) + ' is taken</b>' +
    '<div class="eyebrow">Swap for now</div>' + (opts.length ? opts.map(o => '<button type="button" class="wm-btn" data-a="wm-takeswap" data-base="' + p.base + '" data-to="' + o.key + '"><span>' + esc(EX[o.key].name) + '</span><span class="tiny muted">' + (EX[o.key].bw ? 'bodyweight' : o.w != null ? o.w + ' lb' + (EX[o.key].per ? ' each' : '') + ' last time' : 'Pick a starting weight') + '</span></button>').join('') : '<p class="tiny muted">Nothing else here works the same muscles.</p>') +
    '<button type="button" class="wm-btn" id="wmComeBack" data-a="wm-comeback" data-k="' + p.key + '">Come back to it</button><button type="button" class="wm-btn sm" data-a="wm-takenx">Cancel</button></div>';
}
const takenNote = key => { const d = draft(wm.date); d.taken = (d.taken || []).concat([{ ex: key, at: new Date().toISOString() }]); d.recovered = false; persistDrafts(); };
ACT['wm-taken'] = el => { const k = el.dataset.k, slots = wmSlots(), i = slots.findIndex(x => x.key === k); if (i < 0) return; if (wm.view === 'rest') { wm.rest.chip = true; wm.view = 'main'; } wm.i = i; wmLoadEx(); wm.takenOpen = true; wmDraw(); };
ACT['wm-takenx'] = () => { wm.takenOpen = false; wmDraw(); };
ACT['wm-takeswap'] = el => { const p = wmSlots()[wm.i]; if (!p) return; takenNote(p.key); const d = draft(wm.date); d.swaps[el.dataset.base] = el.dataset.to; d.eqs = Object.assign({}, d.eqs, { [el.dataset.to]: eqOf(el.dataset.to) }); persistDrafts(); wm.takenOpen = false; wmLoadEx(); wmDraw(); };
ACT['wm-comeback'] = el => { const k = el.dataset.k; takenNote(k); const d = draft(wm.date); d.park = (d.park || []).filter(x => x !== k).concat([k]); persistDrafts(); wm.takenOpen = false; if (wm.cur === k) { const nx = wmSlots().find(x => x.key !== k && wmSets(x).next >= 0); if (nx) wmGoKey(nx.key); } wmLoadEx(); wmDraw(); }; // version 33: on to the next exercise, by key
// a parked machine waiting while the next exercise is about to start
function parkedWaiting() { const d = state.drafts[wm.date], park = (d && d.park) || []; return wmSlots().find(p => park.includes(p.key) && wmSets(p).next >= 0 && p !== wmSlots()[wm.i]) || null; }
const parkAskHTML = p => '<div class="banner accent" id="wmParkAsk"><span><b>' + esc(EX[p.key].name) + ' open now?</b></span><div class="row"><button type="button" class="small" data-a="wm-parknow" data-k="' + p.key + '">Do it now</button><button type="button" class="small" data-a="wm-parkstill" data-k="' + p.key + '">Still taken</button></div></div>';
ACT['wm-parknow'] = el => { const d = draft(wm.date); d.park = (d.park || []).filter(x => x !== el.dataset.k); persistDrafts(); const i = wmSlots().findIndex(x => x.key === el.dataset.k); if (i >= 0) wm.i = i; wm.parkAsk = false; wmLoadEx(); wmDraw(); };
ACT['wm-parkstill'] = el => { wm.parkAsk = false; const i = wmSlots().findIndex(x => x.key === el.dataset.k); if (i >= 0) { wm.i = i; wmLoadEx(); wm.takenOpen = true; wm.parkSkip = el.dataset.k; } wmDraw(); };
ACT['wm-parkskip'] = el => { const k = el.dataset.k, d = draft(wm.date); d.park = (d.park || []).filter(x => x !== k); persistDrafts(); wm.takenOpen = false; wm.parkSkip = null; const s = wmSlots(), nx = s.findIndex(x => x.key !== k && wmSets(x).next >= 0); if (nx >= 0) wm.i = nx; wmLoadEx(); wmDraw(); };
// the live order: the coach's order chosen when the session started (busy machines first, weak spots early), then
// whatever was parked with "Come back to it" moves after everything else
function liveOrder(slots) {
  const d = state.drafts[wm.date], lv = liveListOf(d), order = lv ? lv.list.map(x => x.base) : (d && d.order) || [], park = (d && d.park) || []; // version 33: a live lift keeps its stored order
  const at = p => { const i = order.indexOf(p.after || p.base); return (i < 0 ? 99 : i) + (p.after ? 0.5 : 0); }; // version 26: a swapped-in exercise follows the one it replaced
  return slots.map((p, i) => ({ p, i })).sort((a, b) => (a.p.addon ? 1 : 0) - (b.p.addon ? 1 : 0) || (park.includes(a.p.key) ? 1 : 0) - (park.includes(b.p.key) ? 1 : 0) || at(a.p) - at(b.p) || a.i - b.i).map(x => x.p); /* the coach's extra exercise always comes last */
}

/* --- Not feeling this: another session for today, or another exercise --- */
function notFeelingHTML(p) {
  const any = wmLiftAny(), kind = wmKind(), other = rotation(wm.pid).filter(k => k !== kind), sw = coachSwaps(wm.pid, wmSlots(), p);
  return '<div class="wm-taken" id="wmNotFeel"><b>Not feeling this?</b><div class="eyebrow">This exercise instead</div>' + (sw.length ? sw.map(o => '<button type="button" class="wm-btn" data-a="wm-nfswap" data-base="' + p.base + '" data-to="' + o.key + '"><span>' + esc(EX[o.key].name) + '</span><span class="tiny muted">' + esc(EX[o.key].equip) + '</span></button>').join('') : '<p class="tiny muted">No other exercise for these muscles here.</p>') +
    '<div class="eyebrow">A different session today</div>' + (any ? '<p class="tiny muted">Sets are logged already: finish or save those first.</p>' :
      other.map(k => '<button type="button" class="wm-btn" data-a="wm-nfday" data-k="' + k + '">' + esc(DAYS[k].name) + ' instead</button>').join('') +
      '<button type="button" class="wm-btn" data-a="wm-nfplan" data-c="short">Express: three lifts</button><button type="button" class="wm-btn" data-a="wm-nfplan" data-c="tired">Cardio: track or pool</button><button type="button" class="wm-btn" data-a="wm-nfplan" data-c="sore">Recovery: stretch and heat</button>') +
    '<button type="button" class="wm-btn sm" data-a="wm-nfx">Cancel</button></div>';
}
ACT['wm-notfeel'] = () => { wm.nfOpen = !wm.nfOpen; wm.takenOpen = false; wmDraw(); };
ACT['wm-nfx'] = () => { wm.nfOpen = false; wmDraw(); };
ACT['wm-nfswap'] = el => { const d = draft(wm.date); d.swaps[el.dataset.base] = el.dataset.to; d.eqs = Object.assign({}, d.eqs, { [el.dataset.to]: eqOf(el.dataset.to) }); persistDrafts(); wm.nfOpen = false; wmLoadEx(); wmDraw(); };
function nfSwitch(plan) { const date = wm.date; wmDropDraft(); wmClose(); state.selDate = date; wmOpen(plan, null); }
ACT['wm-nfday'] = el => { const k = el.dataset.k; if (!DAYS[k] || wmLiftAny()) return; nfSwitch({ kind: 'lift', title: DAYS[k].name, felt: null, day: k, express: false }); };
ACT['wm-nfplan'] = el => { if (wmLiftAny()) return; const c = el.dataset.c, pv = ciPreview(wm.pid, wm.date, c); if (!pv) return; nfSwitch(pv.lift ? { kind: 'lift', title: pv.title, felt: c, day: pv.lift.kind, express: pv.lift.express } : pv.plan); };

/* --- after the workout: an optional rating per exercise --- */
function rateHTML() {
  const m = wmM(), keys = Object.keys(m.ex).filter(k => m.ex[k].reps.some(r => r !== '' && r != null)), rate = m.rate || {};
  if (!keys.length) return '';
  return '<div class="wm-rate" id="wmRate"><div class="eyebrow">How was each one? (optional)</div>' + keys.map(k => { const v = rate[k] || {};
    return '<div class="wm-raterow" data-k="' + k + '"><b>' + esc(EX[k].name) + '</b><div class="seg" role="group" aria-label="' + esc(EX[k].name) + '">' + [['easy', 'Too easy'], ['right', 'Right'], ['hard', 'Too hard']].map(f => '<button type="button" data-a="wm-rate" data-k="' + k + '" data-f="' + f[0] + '" class="' + (v.f === f[0] ? 'on' : '') + '" aria-pressed="' + (v.f === f[0]) + '">' + f[1] + '</button>').join('') + '</div>' +
      '<div class="row"><button type="button" class="wm-btn sm' + (v.t === 1 ? ' on' : '') + '" data-a="wm-thumb" data-k="' + k + '" data-t="1" aria-pressed="' + (v.t === 1) + '" aria-label="Thumbs up">' + icon('thumbup') + '</button><button type="button" class="wm-btn sm' + (v.t === -1 ? ' on' : '') + '" data-a="wm-thumb" data-k="' + k + '" data-t="-1" aria-pressed="' + (v.t === -1) + '" aria-label="Thumbs down">' + icon('thumbdown') + '</button></div></div>'; }).join('') + '</div>';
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
ACT['wm-rate'] = el => { rateSet(el.dataset.k, { f: el.dataset.f }); rateRowSync(el.dataset.k); };
ACT['wm-thumb'] = el => { rateSet(el.dataset.k, { t: Number(el.dataset.t) }); rateRowSync(el.dataset.k); };

/* --- Me > Workout --- */
function workoutCardHTML(pid) {
  const w = wkSet(pid), seg = (a, v, opts) => '<div class="seg" role="group">' + opts.map(o => '<button type="button" data-a="wk-set" data-k="' + a + '" data-v="' + o[0] + '" class="' + (String(v) === String(o[0]) ? 'on' : '') + '" aria-pressed="' + (String(v) === String(o[0])) + '">' + o[1] + '</button>').join('') + '</div>';
  const row = c => { const v = c === 'big' ? (isNum(w.big) ? w.big : restSeconds()) : w[c];
    return '<div class="wkrow" data-cat="' + c + '"><span><b>' + REST_CAT[c] + '</b><span class="tiny muted">' + (c === 'big' ? 'squat, bench, press, row, deadlift, pulldown' : c === 'small' ? 'machines, cables, arms, shoulders' : 'crunches, leg raises, stretches') + '</span></span><div class="stepper sm"><button type="button" data-a="wk-rest" data-c="' + c + '" data-d="-15" aria-label="15 seconds less">−</button><b class="num" id="wkRest-' + c + '">' + restWord(v) + '</b><button type="button" data-a="wk-rest" data-c="' + c + '" data-d="15" aria-label="15 seconds more">+</button></div></div>'; };
  const own = Object.keys(w.restEx || {}).filter(k => EX[k]);
  return '<section class="card stack" id="workoutCard"><h3>Workout</h3><div class="eyebrow">Rest timer</div>' +
    '<div class="wkrow" id="wkRestView"><span><b>Rest timer</b><span class="tiny muted">' + (w.restView === 'full' ? 'The full rest screen after each set.' : 'A small pill on the exercise screen, with the next set ready.') + '</span></span>' + seg('restView', w.restView === 'full' ? 'full' : 'pill', [['pill', 'Small pill'], ['full', 'Full screen']]) + '</div>' + // version 42
    ['big', 'small', 'core'].map(row).join('') +
    (own.length ? '<p class="tiny muted" id="wkOwn">Own rest: ' + own.map(k => esc(EX[k].name) + ' ' + restWord(w.restEx[k])).join(' · ') + ' <button type="button" class="quiet" data-a="wk-ownclear">Clear</button></p>' : '') +
    '<div class="wkrow"><span><b>Start rest automatically after a set</b></span>' + seg('auto', w.auto ? 1 : 0, [[1, 'On'], [0, 'Off']]) + '</div>' +
    (w.restView === 'full' ? '<div class="wkrow"><span><b>After an exercise\'s last set</b></span>' + seg('after', w.after, [['next', 'Go to next exercise'], ['rest', 'Full rest screen']]) + '</div>' : '') + // version 42: with the small pill, the next exercise always comes up with the pill running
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
