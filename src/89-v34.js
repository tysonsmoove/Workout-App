/* ---------- Version 34: saved workouts stay saved, the Dec 1 restore ---------- */
// A saved workout's minutes, sets and list change only when that day is edited and saved by a tap. Going live on a day
// that already has a lift saved asks first: add to that workout, or start a new one. Either way the saved minutes are
// kept and the session's minutes are added to them; nothing is re-timed to the live clock.

/* --- going live on a day that already has a lift saved --- */
const savedSets = n => sum(n.keys, k => n.ex[k].reps.filter(r => r != null).length);
const savedLiftMin = (rec, n) => (isNum(rec.liveMin) ? Math.max(0, rec.liveMin - (rec.liveTm && n.tm ? n.tm.minutes : 0)) : savedSets(n) * 3); // what the day already counts for the lift
const _wmOpen34 = wmOpen;
wmOpen = function (plan, fromEl, resume, opts) {
  if (!wm && plan && plan.kind === 'lift' && !resume && !(opts && opts.asked)) {
    const date = state.selDate, rec = state.sessions[date], n = rec ? normalize(rec) : null, d = state.drafts[date];
    if (n && n.kind === 'strength' && n.keys.length && !(d && (d.wm || d.addTo || d.liveAdd))) { openOv({ type: 'livesaved', date, plan }); return; }
  }
  return _wmOpen34(plan, fromEl, resume, opts);
};
OV.livesaved = {
  html: o => {
    const rec = state.sessions[o.date], n = rec ? normalize(rec) : null; if (!n) return '';
    const name = n.day ? DAYS[n.day].name : 'Lift', sets = savedSets(n), min = savedLiftMin(rec, n);
    return '<div class="ov" role="dialog" aria-modal="true" aria-label="Workout already saved">' + ovHead(icon('lift') + ' ' + esc(name) + ' is saved', rel(o.date)) +
      '<p id="liveSavedLine">' + esc(nice(o.date)) + ' already has ' + esc(name) + ' saved: ' + sets + ' set' + (sets === 1 ? '' : 's') + ' · ' + min + ' min. Add to this day\'s workout, or start a new one?</p>' +
      '<p class="tiny muted">Either way, what is saved stays as it is. The new minutes are added on when you finish.</p>' +
      '<div class="stack"><button type="button" class="primary" id="liveAddTo" data-a="live-addto">Add to this day\'s workout</button><button type="button" class="second" id="liveNew" data-a="live-new">Start a new one</button><button type="button" class="quiet" data-a="ov-close">Cancel</button></div></div>';
  }
};
ACT['live-addto'] = el => {
  const o = state.ov; if (!o || o.type !== 'livesaved') return;
  const date = o.date, rec = state.sessions[date], n = rec ? normalize(rec) : null; if (!n || n.kind !== 'strength') { closeOv(); return; }
  const d = draft(date); d.liveAdd = { base: savedLiftMin(rec, n), at: rec.updatedAt || rec.savedAt || '' }; d.kindSel = n.day || d.kindSel; persistDrafts();
  const plan = Object.assign({}, o.plan, n.day ? { day: n.day, title: DAYS[n.day].name } : null);
  state.ov = null; state.ovQ = []; renderOv(); wmOpen(plan, el, false, { asked: true });
};
ACT['live-new'] = el => {
  const o = state.ov; if (!o || o.type !== 'livesaved') return;
  const date = o.date, rec = state.sessions[date], n = rec ? normalize(rec) : null; if (!n || n.kind !== 'strength') { closeOv(); return; }
  const cur = state.drafts[date];
  if (cur && draftDiffers(cur, rec)) { closeOv(); toast('This day has unsaved changes. Save or discard them first.', 3600); return; }
  const kind = DAYS[o.plan.day] && o.plan.day !== n.day ? o.plan.day : nextAfter(n.day || nextDayKey(date));
  const d = emptyDraft(); d.addTo = { day: n.day, base: savedLiftMin(rec, n), at: rec.updatedAt || rec.savedAt || '' }; d.seed = { tm: '', title: '', at: d.addTo.at }; d.kindSel = kind;
  state.drafts[date] = d; persistDrafts();
  state.ov = null; state.ovQ = []; renderOv();
  wmOpen(Object.assign({}, o.plan, { day: kind, title: DAYS[kind].name }), el, false, { asked: true });
};

/* --- the save: the saved minutes are never replaced by the live clock --- */
function mergeSets(a, b) { // b's sets after a's, each set with its own weight
  if (!a) return JSON.parse(JSON.stringify(b)); if (!b) return JSON.parse(JSON.stringify(a));
  const sets = e => (e.reps || []).map((r, i) => ({ r, w: e.ws && isNum(e.ws[i]) ? e.ws[i] : e.w })).filter(x => x.r != null);
  const all = sets(a).concat(sets(b)), out = { reps: all.map(x => x.r) };
  if (a.w == null && b.w == null) return out;
  const ws = all.map(x => (isNum(x.w) ? x.w : null)), real = ws.filter(isNum);
  out.w = real.length ? Math.max.apply(null, real) : (isNum(a.w) ? a.w : b.w);
  if (ws.some(x => x != null && x !== out.w)) out.ws = ws;
  if (a.eq || b.eq) out.eq = b.eq || a.eq;
  return out;
}
const _parseDraft34 = parseDraft;
parseDraft = function (date, m) {
  const ex0 = state.sessions[date], r = _parseDraft34(date, m), doc = r.doc;
  const n0 = ex0 ? normalize(ex0) : null;
  if (!n0 || n0.kind !== 'strength' || !m) return r;
  if (m.addTo && r.kind === 'strength') { // a new workout on a day with one saved: merged into it, the day keeps its own name
    const ex = JSON.parse(JSON.stringify(ex0.ex || {}));
    Object.keys(doc.ex).forEach(k => { ex[k] = mergeSets(ex[k], doc.ex[k]); });
    const pl = (ex0.planned || n0.keys).slice(), pb = (ex0.plannedBase || pl).slice();
    (doc.planned || []).forEach((k, i) => { if (!pl.includes(k)) { pl.push(k); pb.push((doc.plannedBase || [])[i] || k); } });
    const newMin = isNum(doc.liveMin) ? Math.max(0, doc.liveMin - (doc.liveTm && doc.treadmill ? doc.treadmill.minutes : 0)) : 0;
    const tm = ex0.treadmill ? Object.assign({}, ex0.treadmill) : null, tmNew = doc.treadmill && doc.treadmill.minutes > 0 ? doc.treadmill.minutes : 0;
    if (tm && tmNew) tm.minutes = (tm.minutes || 0) + tmNew;
    const out = Object.assign({}, ex0, { ex, planned: pl, plannedBase: pb, swaps: Object.assign({}, doc.swaps, ex0.swaps), updatedAt: doc.updatedAt, progAt: doc.progAt, liveMin: m.addTo.base + newMin });
    if (tm) out.treadmill = tm; else if (doc.treadmill) out.treadmill = doc.treadmill;
    delete out.liveTm; delete out.rebuild;
    ['rest', 'taken', 'rate'].forEach(f => { if (doc[f] || ex0[f]) out[f] = Object.assign({}, ex0[f], doc[f]); });
    if (doc.acts) out.acts = doc.acts;
    const notes = [String(ex0.notes || '').trim(), String(doc.notes || '').trim()].filter(Boolean); out.notes = notes.filter((x, i) => notes.indexOf(x) === i).join(' · ');
    const main = Object.keys(ex).filter(k => EX[k] && !EX[k].bw).length;
    out.qualifies = ex0.qualifyOverride == null ? (ex0.qualifies || main >= QUALIFY_MIN) : !!ex0.qualifyOverride;
    out.complete = !!(ex0.complete || doc.complete);
    return Object.assign({}, r, { doc: out, mainLogged: main, auto: main >= QUALIFY_MIN });
  }
  if (r.kind === 'strength' && m.live && isNum(m.live.min) && (m.fromRecord || m.liveAdd)) {
    // going live on a saved day adds the session's minutes; it never replaces them with the live clock
    if (m.liveAdd && isNum(m.liveAdd.base)) { doc.liveMin = m.liveAdd.base + Math.max(0, Math.round(m.live.min)); delete doc.liveTm; }
    else if (isNum(ex0.liveMin)) { doc.liveMin = ex0.liveMin; if (ex0.liveTm) doc.liveTm = true; else delete doc.liveTm; }
    else { delete doc.liveMin; delete doc.liveTm; }
  }
  return r;
};

/* --- Dec 1: the extra leg-raise set and the 1-minute time, put back on Tyson's tap only --- */
// The record was overwritten by a live session opened on the saved day: one tap logged a second leg-raise set and
// Finish saved the live clock (1 min). The card shows only while the record still looks exactly like that.
const DEC1 = '2026-12-01';
function dec1Broken() {
  if (me() !== 'tyson') return null;
  const rec = state.data.tyson.sessions[DEC1];
  if (!rec || rec.kind !== 'strength' || rec.liveMin !== 1 || !rec.ex || !rec.ex.legraise || JSON.stringify(rec.ex.legraise.reps) !== '[10,10]') return null;
  return rec;
}
function dec1Fixed(rec) { const d = JSON.parse(JSON.stringify(rec)); d.ex.legraise.reps = [10]; d.liveMin = 37; delete d.liveTm; return d; }
// the week's Move minutes and score with the day as it is, and as it would be: read only, nothing is written
function weekWith(pid, date, doc) {
  const s = state.data[pid].sessions, was = s[date], ws = weekStart(date);
  s[date] = doc; bump(); const f = weekScore(pid, ws); s[date] = was; bump();
  return { minutes: f.minutes, score: f.total };
}
const dayLine34 = rec => { const n = normalize(rec); return savedSets(n) + ' sets · ' + savedLiftMin(rec, n) + ' min · ' + commas(volumeOf(rec.ex).total) + ' lb'; };
function dec1CardHTML(pid, date) {
  if (date !== DEC1 || pid !== 'tyson') return '';
  const done = state.dec1Done;
  if (done) return '<div class="banner good" id="dec1Done"><b>Dec 1 restored</b><span class="tiny">' + esc(done.line) + '</span><span class="tiny">This week: Move ' + done.before.minutes + ' → ' + done.after.minutes + ' min · score ' + done.before.score + ' → ' + done.after.score + '.</span></div>';
  const rec = dec1Broken(); if (!rec) return '';
  const fix = dec1Fixed(rec), b = weekWith(pid, date, rec), a = weekWith(pid, date, fix);
  return '<div class="banner" id="dec1Card"><b>Restore Dec 1</b><span class="tiny">A live session opened on this saved day added a second leg-raise set and saved 1 minute.</span>' +
    '<span class="tiny" id="dec1Before">Now: ' + esc(dayLine34(rec)) + '</span><span class="tiny" id="dec1After">Restored: ' + esc(dayLine34(fix)) + '</span>' +
    '<span class="tiny" id="dec1Week">This week: Move ' + b.minutes + ' → ' + a.minutes + ' min · score ' + b.score + ' → ' + a.score + '.</span>' +
    '<div class="row"><button type="button" class="small primary" id="dec1Restore" data-a="dec1-restore">Restore Dec 1</button></div></div>';
}
ACT['dec1-restore'] = async () => {
  const rec = dec1Broken(); if (!rec || state.selDate !== DEC1) return;
  const fix = dec1Fixed(rec), now = new Date().toISOString(), b = weekWith('tyson', DEC1, rec);
  fix.updatedAt = now; fix.progAt = now;
  const line = dayLine34(rec) + ' → ' + dayLine34(fix);
  const ok = await saveRecord(DEC1, fix); if (!ok) return;
  if (state.sessions[DEC1] && state.sessions[DEC1].liveMin === 37) state.dec1Done = { line, before: b, after: weekWith('tyson', DEC1, state.sessions[DEC1]) };
  settle(); render(); toast('Dec 1 restored: 14 sets, 37 min.', 3200);
};
const _todayHTML34 = todayHTML;
todayHTML = function () {
  const h = _todayHTML34(), c = dec1CardHTML(me(), state.selDate); if (!c) return h;
  return h.replace(/<button type="button" class="[^"]*addbtn"/, x => c + x); // the card sits just above Add
};

/* ---------- Version 34: the coach and the live workout ---------- */
// "Never use" (the Default swaps setting) holds for every list the app builds, rebuilt lists and planned workouts
// included. A rebuilt list never has two exercises for one small muscle (biceps, triceps, side or rear delts) unless
// asked. A workout the coach planned for a day is that day's workout when it comes, on every screen. Swaps reach any
// exercise in the live list, coach-added ones too, and "this one" is always the exercise on screen.
const SMALL_MV = ['curl', 'tri', 'side', 'rear'];
const neverMap = () => state.settings.swaps || {};
const neverTo = k => { const s = neverMap(); let x = k, n = 0; while (s[x] && EX[s[x]] && s[x] !== x && n++ < 4) x = s[x]; return x; };
const loggedIn = (m, k) => !!(m && m.ex && m.ex[k] && m.ex[k].reps.some(r => r !== '' && r != null));
// a list as the app will use it: never-use exercises swapped for what replaced them (or left out when that one is
// already there), and one exercise per small muscle. Exercises with sets logged always stay.
function fixKeys(keys, m, double, day, date) {
  const out = [];
  (keys || []).forEach(k => { if (!EX[k]) return; const x = loggedIn(m, k) ? k : neverTo(k); if (!out.includes(x)) out.push(x); });
  if (double) return out;
  const tpl = dayTpl(day, date), seen = {}; // the program's own day keeps its pairs (Pull has Hammer curl and DB curl)
  out.filter(k => loggedIn(m, k) || tpl.includes(k)).forEach(k => { const mv = MOVE_OF[k]; if (SMALL_MV.includes(mv)) seen[mv] = 1; });
  return out.filter(k => { const mv = MOVE_OF[k]; if (loggedIn(m, k) || tpl.includes(k) || !SMALL_MV.includes(mv)) return true; if (seen[mv]) return false; seen[mv] = 1; return true; });
}
function dayTpl(day, date) { if (!day || !DAYS[day] || !date) return []; const ph = phaseOf(date), base = DAYS[day].phases[ph] || []; return base.concat(planSlots(day, ph, state.settings.swaps || {}).map(p => p.key)); }
// a workout the coach planned for a day (plan_workout for a later day): that day's list when it comes
function planWorkoutFor(pid, date, kind, m) {
  if (pid !== me() || P(pid).plan !== 'program' || !DAYS[kind] || (m && (m.rebuild || liveListOf(m)))) return null;
  const rec = state.sessions[date], n = rec ? normalize(rec) : null; if (n && n.kind === 'strength') return null;
  const p = typeof planOn === 'function' ? planOn(pid, date) : null; if (!p || !['lift', 'express', 'long'].includes(p.plan) || !Array.isArray(p.workout) || p.choice === 'ask' || p.choice === 'keep') return null; // version 41: waiting on Switch or Keep
  const keys = p.workout.map(x => x && x.key).concat(Array.isArray(p.add) ? p.add : []).filter((k, i, a) => EX[k] && a.indexOf(k) === i); if (!keys.length || kind !== nextDayKey(date)) return null; // a body part moved here from another day (`add`, version 30) follows the list
  const grp = ks => groupWords(ks.map(primaryMus).filter(Boolean)), have = grp(keys), miss = grp(DAYS[kind].phases[phaseOf(date)] || []).filter(g => !have.includes(g) && g !== 'core');
  return { keys, title: String(p.title || '').trim() || DAYS[kind].name + (miss.length ? ' · no ' + listAnd(miss) : ''), why: 'The workout the coach planned for ' + dayLong30(date) + '.' };
}
const _plannedFor34 = plannedFor;
plannedFor = function (date, kind, m, all) {
  const pw = planWorkoutFor(me(), date, kind, m);
  const slots = _plannedFor34(date, kind, pw ? Object.assign({}, m, { rebuild: { kind, keep: [], keys: pw.keys, label: pw.title, by: 'plan' } }) : m, all);
  if (date < todayIso() || P(me()).plan !== 'program' || !(pw || (m && m.rebuild)) || liveListOf(m)) return slots; // the program's own days already apply the swaps (keeping a lift whose swap collides); a live list is edited on its own (version 33)
  const out = [];
  slots.forEach(p => { // never-use: the exercise that replaced it, or nothing when that one is already in the list
    if (loggedIn(m, p.key) || (m.swaps && m.swaps[p.base] === p.key && p.key !== p.base)) { out.push(p); return; }
    const to = neverTo(p.key); if (to === p.key) { out.push(p); return; }
    if (slots.some(x => x !== p && x.key === to) || out.some(x => x.key === to)) return;
    out.push(Object.assign({}, p, { key: to }));
  });
  return out;
};
const _dayWorkout34 = dayWorkout;
dayWorkout = function (pid, date) {
  const w = _dayWorkout34(pid, date); if (w || pid !== me() || P(pid).plan !== 'program') return w;
  const m = model(date), kind = nextDayKey(date), pw = planWorkoutFor(pid, date, kind, m); if (!pw) return null;
  const keys = plannedFor(date, kind, Object.assign({}, m, { kindSel: kind }), true).map(p => p.key);
  return { kind, title: pw.title, keys, min: estMin30(keys, date), why: date === todayIso() && (planOn(pid, date) || {}).by === 'coach' ? 'The coach\'s plan for today.' : pw.why, coach: (planOn(pid, date) || {}).by === 'coach' }; // version 41: the coach's plan, said the same way everywhere
};
// every rebuilt list and planned workout the coach saves goes through fixKeys first, so the Done card shows the list
// that is saved
let v34Double = false;
const v34Fixed = new WeakSet(); // lists already fixed when the coach saved them (they are applied when the message ends)
const _autoPush34 = autoPush;
autoPush = function (cards, lines) {
  (lines || []).forEach(l => {
    const m = l.date ? model(l.date) : null;
    if (l.t === 'rebuild' && Array.isArray(l.keys)) { l.keys = fixKeys(l.keys, m, v34Double, l.day, l.date); v34Fixed.add(l.keys); if (v34Double) l.double = true; if (l.workout) l.workout = l.workout.filter(x => l.keys.includes(x.key)); }
    if (l.t === 'plan' && Array.isArray(l.workout)) { const ks = fixKeys(l.workout.map(x => x.key), null, v34Double); l.workout = ks.map(k => l.workout.find(x => x.key === k) || Object.assign({}, l.workout.find(x => neverTo(x.key) === k), { key: k })).filter(x => x && x.key); }
  });
  return _autoPush34(cards, lines);
};
const _dayRebuild34 = dayRebuild;
dayRebuild = function (date, day, keys, workout, meta) { return _dayRebuild34(date, day, keys && v34Fixed.has(keys) ? keys : fixKeys(keys, model(date), !!(meta && meta.double) || v34Double, day, date), workout, meta); };

/* --- alternatives for an exercise: same muscle, not already in the list, fitting what the coach knows --- */
function memLikes(pid) {
  const t = memNotes(pid).map(n => n.text).join(' ').toLowerCase();
  return { back: /back[- ]?support|back pad|no back|supported/.test(t), machine: /machine/.test(t), cable: /cable/.test(t) };
}
function swapAlternatives(pid, slots, s, inList) {
  const p = s.key, mus = primaryMus(p), L = memLikes(pid), here = k => slots.some(x => x.key === k);
  const done = k => recordsOf(pid).filter(r => r.n.ex[k]).length;
  return Object.keys(EX).filter(k => k !== p && !EX[k].bw === !EX[p].bw && (primaryMus(k) === mus || alts(p).includes(k) || alts(s.base).includes(k)) && (inList || !here(k)) && !coachOut(pid, k) && neverTo(k) === k)
    .map(k => ({ k, sc: (L.back && EX[k].back ? 40 : 0) + (L.machine && eqOf(k) === 'machine' ? 12 : 0) + (L.cable && eqOf(k) === 'cable' ? 6 : 0) + (MOVE_OF[k] === MOVE_OF[p] ? 10 : 0) + Math.min(20, done(k)) + (here(k) ? -100 : 0) }))
    .sort((a, b) => b.sc - a.sc).map(x => x.k);
}
const CUR_WORDS = /^(current|this|this one|the one i'?m on|the one i am on|the current one|this exercise|it|now)$/i;
const liveFor = pid => (wm && wm.plan.kind === 'lift' && wm.pid === pid ? wm : null);
const _chatTools34 = chatTools;
chatTools = function (who, cards) {
  const list = _chatTools34(who, cards); if (who === 'team' || who !== me() || P(who).plan !== 'program') return list;
  const mine = () => { if (me() !== who || lockShowing()) throw new Error('This profile is not open now. Nothing can be changed.'); };
  const exKey = x => (EX[x] ? x : Object.keys(EX).find(k => EX[k].name.toLowerCase() === String(x || '').toLowerCase().trim()) || null);
  const names = ks => ks.map(k => EX[k].name + ' (' + k + ')').join(', ');
  return list.map(t => {
    if (t.name === 'change_today') return Object.assign({}, t, {
      inputSchema: Object.assign({}, t.inputSchema, { properties: Object.assign({}, t.inputSchema.properties, { allow_double: { type: 'boolean', description: 'Only when they ask for two exercises for the same small muscle (two curls, two triceps moves).' } }) }),
      execute: async i => { v34Double = !!(i && i.allow_double); try { return await t.execute(i); } finally { v34Double = false; } } });
    if (t.name !== 'swap_exercise') return t;
    return {
      name: 'swap_exercise',
      description: 'Swap one exercise for another that works the same muscle, at once, with Undo on the Done card. from: an exercise in today\'s list (coach-added ones too) or "current" for the exercise on screen in the live workout ("this one", "the one I\'m on"). to: optional; left out, the best option that fits their notes is picked. when: today (today\'s workout, a live one too), or always (never again: every future workout uses the other one, and it leaves today\'s list if not started). If to is already in the list or not an exercise in the app, the error lists the options.',
      inputSchema: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' }, when: { type: 'string', enum: ['today', 'always'] } }, required: [] },
      execute: async i => {
        mine(); i = i || {};
        const lv = liveFor(who), date = lv ? lv.date : todayIso(), m = model(date), kind = kindFor(date, m);
        const slots = DAYS[kind] ? plannedFor(date, kind, m, true) : [], cur = lv ? liveCurKey() : null;
        const fromW = String(i.from || '').trim(), a = !fromW || CUR_WORDS.test(fromW) ? cur : exKey(fromW);
        if (!a) throw new Error(!fromW || CUR_WORDS.test(fromW) ? 'No live workout is on an exercise right now, so "this one" is unclear. Ask which exercise.' : '"' + fromW + '" is not an exercise in the app. Today: ' + names(slots.map(x => x.key)) + '.');
        const s = slots.find(x => x.key === a) || slots.find(x => x.base === a) || null;
        let b = i.to ? exKey(i.to) : null;
        if (i.when === 'always') {
          const opts = swapAlternatives(who, slots, s || { key: a, base: a }, true);
          if (i.to && !b) throw new Error('"' + i.to + '" is not an exercise in the app. Options for ' + EX[a].name + ': ' + names(opts.slice(0, 4)) + '.');
          if (!b) b = opts.find(k => !slots.some(x => x.key === k)) || opts[0] || null;
          if (!b || a === b) throw new Error('No other exercise works the same muscle as ' + EX[a].name + '. Name one.');
          if (primaryMus(a) !== primaryMus(b) && !alts(a).includes(b)) throw new Error(EX[b].name + ' does not work the same muscle as ' + EX[a].name + '.');
          return autoPush(cards, [{ t: 'swap', always: true, from: a, to: b, base: s ? s.base : null, date }]);
        }
        if (!s) throw new Error(EX[a].name + ' is not in ' + (lv ? 'the live workout' : 'today\'s workout') + '. It has: ' + names(slots.map(x => x.key)) + '.');
        const opts = swapAlternatives(who, slots, s, false);
        if (i.to && !b) throw new Error('"' + i.to + '" is not an exercise in the app. Same-muscle options not in the list: ' + (names(opts.slice(0, 4)) || 'none') + '.');
        if (!b) b = opts[0] || null;
        if (!b) throw new Error('Every other exercise for that muscle is already in the list or left out. Ask what they want instead.');
        if (b === s.key) throw new Error(EX[b].name + ' is the one already there. Options: ' + names(opts.slice(0, 4)) + '.');
        if (slots.some(x => x !== s && x.key === b)) throw new Error(EX[b].name + ' is already in the list. Pick one that is not: ' + (names(opts.slice(0, 4)) || 'none') + '.');
        if (neverTo(b) !== b) throw new Error('They said never ' + EX[b].name + '. Options: ' + names(opts.slice(0, 4)) + '.');
        if (primaryMus(s.key) !== primaryMus(b) && !alts(s.key).includes(b) && !alts(s.base).includes(b)) throw new Error(EX[b].name + ' does not work the same muscle as ' + EX[s.key].name + '. Options: ' + names(opts.slice(0, 4)) + '.');
        return autoPush(cards, [{ t: 'swap', from: s.key, to: b, base: s.base, date }]);
      }
    };
  });
};
// What the coach sees of a workout in progress: always, whatever day it is for, with the exercise on screen by key
// and set, and what it could be swapped for.
const _liveContext34 = liveContext;
liveContext = function (pid) {
  const lv = liveFor(pid); if (!lv) return wm && wm.pid === pid ? _liveContext34(pid) : '';
  const sl = wmSlots(), m = wmM(), cur = sl[wm.i];
  const done = sl.filter(p => setsLogged(m, p.key)).map(p => EX[p.key].name + ' ' + m.ex[p.key].reps.filter(x => x !== '' && x != null).length + ' set(s) logged');
  const left = sl.filter(p => wmSets(p).next >= 0 && p !== cur).map(p => EX[p.key].name);
  let h = 'WORKOUT IN PROGRESS (' + (wm.mini ? 'minimized' : 'open on screen') + '): ' + (wm.plan.title || 'Lift') + ' (' + (DAYS[wmKind()] ? DAYS[wmKind()].name : '') + ' day)' + (wm.date !== todayIso() ? ', for ' + nice(wm.date) : '') + '. ';
  if (cur) { const x = wmSets(cur), opts = swapAlternatives(pid, sl, cur, false).slice(0, 4);
    h += 'Current exercise: ' + EX[cur.key].name + (setsLogged(m, cur.key) ? ' (started)' : ' (not started)') + ' [key ' + cur.key + ', ' + (x.next >= 0 ? 'set ' + (x.next + 1) + ' of ' + x.n + ' next' : 'all ' + x.n + ' sets done') + ']. ' +
      '"This one", "this exercise", "the one I\'m on" and "it" mean ' + EX[cur.key].name + ' (from "current"). Never guess another. Same-muscle options not in the list: ' + (opts.map(k => EX[k].name + ' (' + k + ')').join(', ') || 'none') + '. ';
  } else h += 'On the warm-up: no exercise is current yet, so ask which one they mean. ';
  return h + 'In the list: ' + sl.map(p => EX[p.key].name + ' (' + p.key + ')').join(', ') + '. Sets logged: ' + (done.join('; ') || 'none yet') + '. Exercises left: ' + (left.join(', ') || 'none') + '. A change to today\'s workout (change_today, plan_workout for today, swap_exercise) reaches this workout at once; sets already logged stay.';
};
const _chatPrompt34 = chatPrompt;
chatPrompt = function (who, msgs) {
  const p = _chatPrompt34(who, msgs); if (who === 'team' || who !== me() || P(who).plan !== 'program') return p;
  return p + '\nTHE ONE I\'M ON: "this one", "this exercise", "the one I\'m on" mean the current exercise of the WORKOUT IN PROGRESS. Use swap_exercise with from "current". Never guess. With no workout in progress, ask which one.' +
    '\nNOT COMFORTABLE OR UNSURE HOW: offer two or three real options for the same muscle that fit what you know about them (back-supported, machines, cables), by name, and swap at once with swap_exercise (Undo is on the card). Their "Default swaps" (never use) always hold: never put one of those back.' +
    '\nNO DOUBLES: a rebuilt list has one exercise per small muscle (biceps, triceps, side delts, rear delts) unless they ask for two (then change_today with allow_double).';
};
// The coach card and tips: the next lift is the one actually planned, never the template
const _coachNext34 = coachNext;
coachNext = function (pid, date) {
  const out = _coachNext34(pid, date); if (P(pid).plan !== 'program' || pid !== me() || !Array.isArray(out) || !out.length) return out;
  const lifted = recordsOf(pid).some(r => r.date === date && r.n.qualifies), from = lifted ? addDays(date, 1) : date;
  for (let i = 0; i < 7; i++) {
    const d = addDays(from, i), w = d === todayIso() || i === 0 ? dayWorkout(pid, d) : null, p = typeof planOn === 'function' ? planOn(pid, d) : null;
    const pw = w || (p && (Array.isArray(p.workout) || planNoWords(pid, d).length) ? dayWorkout(pid, d) : null); // version 35: a day that leaves a body part out has its own list too
    if (pw) {
      const list = pw.keys.map(k => { const rx = coachRx(pid, k, d); return { key: k, name: EX[k].name, sets: rx.sets, why: [] }; });
      if (list.length) list[0].why = [pw.title + (d === todayIso() ? ' is today\'s workout.' : ' is planned for ' + dayLong30(d) + '.')];
      return [Object.assign({}, out[0], { kind: pw.kind, name: pw.title, list, date: d, planned: true })].concat(out.slice(1));
    }
    if (p && ['lift', 'express', 'long'].includes(p.plan)) break; // the next planned lift has no list of its own: the program's day it is
    if (dayInfo(pid, d).lift) break;
  }
  return out;
};

/* ---------- Version 34: the coach notices gaps ---------- */
// After any log, the day is checked: a usual meal with nothing logged by the next meal's time gets one question, once
// per meal per day. The morning hello asks about yesterday's gaps the same way. What was asked is kept on this phone
// only (localStorage), so nothing is written to the log for it.
const GAP_MEALS = [['b', 'breakfast', 11 * 60 + 30], ['l', 'lunch', 17 * 60 + 30], ['d', 'dinner', 21 * 60]];
const GAP_KEY = 'ml.gaps';
const gapNow = () => { const p = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: false }).formatToParts(new Date()), g = t => Number((p.find(x => x.type === t) || {}).value || 0); return (g('hour') % 24) * 60 + g('minute'); };
const gapAsked = (pid, date, k) => !!(((lsGet(GAP_KEY, {})[pid] || {})[date] || {})[k]);
function gapMark(pid, date, ks) {
  const all = lsGet(GAP_KEY, {}), mine = all[pid] = all[pid] || {}, cut = addDays(todayIso(), -14);
  Object.keys(mine).forEach(d => { if (d < cut) delete mine[d]; });
  const day = mine[date] = mine[date] || {}; ks.forEach(k => { day[k] = 1; }); lsSet(GAP_KEY, all);
}
// a meal is usual when it was logged on at least 2 of the 14 days before
const mealUsual = (pid, meal, date) => { let n = 0; for (let i = 1; i <= 14; i++) if (mealItems(pid, addDays(date, -i), meal).length) n++; return n >= 2; };
const waterUsual = (pid, date) => { let n = 0; for (let i = 1; i <= 14; i++) if ((dayTotals(pid, addDays(date, -i)).water || 0) > 0) n++; return n >= 2; };
function gapMissing(pid, date, upTo) { // the usual meals with nothing logged whose time has passed
  return GAP_MEALS.filter(x => upTo >= x[2] && !mealItems(pid, date, x[0]).length && mealUsual(pid, x[0], date));
}
function gapCheck() {
  const pid = me(); if (!pid || !state.ready || lockShowing() || wm || state.ov) return;
  const t = todayIso(), miss = gapMissing(pid, t, gapNow()).filter(x => !gapAsked(pid, t, x[0]));
  if (!miss.length) return;
  const x = miss[0], word = x[1]; gapMark(pid, t, [x[0]]); state.gapMeal = x;
  toastAction('No ' + word + ' logged. Did you eat? Tell me what and I\'ll add it.', 'Tell Coach', 'gap-tell', 9000);
}
let gapT = 0;
const _put34 = put;
put = async function (path, doc) {
  const r = await _put34(path, doc), pid = me();
  if (pid && (path === PATH.food(pid, todayIso()) || path === PATH.session(pid, todayIso()) || path === PATH.health(pid, todayIso()))) { clearTimeout(gapT); gapT = setTimeout(gapCheck, 2500); }
  return r;
};
ACT['gap-tell'] = () => {
  const x = state.gapMeal; state.gapMeal = null; location.hash = 'coach'; if (state.tab === 'coach') route();
  setTimeout(() => { const el = $('#chatText'); if (el && x && !el.value) { el.value = 'For ' + x[1] + ' I had '; el.focus(); } }, 120);
};
// yesterday's gaps, for the morning hello: asked about once, never assumed
function yesterdayGaps(pid) {
  const y = addDays(todayIso(), -1), tot = dayTotals(pid, y), rec = state.data[pid].sessions[y], any = tot.count > 0 || (tot.water || 0) > 0 || dayInfo(pid, y).logged || !!(rec && normalize(rec).kind !== 'empty');
  if (!any) return gapAsked(pid, y, 'all') ? null : { y, keys: ['all'], text: 'Nothing was logged yesterday: a rest day, or did some of it not make it in? Tell me and I\'ll add it.' };
  const meals = tot.count ? gapMissing(pid, y, 24 * 60).filter(x => !gapAsked(pid, y, x[0])) : [];
  const water = !(tot.water > 0) && waterUsual(pid, y) && !gapAsked(pid, y, 'w');
  const parts = meals.map(x => x[1]).concat(water ? ['water'] : []); if (!parts.length) return null;
  return { y, keys: meals.map(x => x[0]).concat(water ? ['w'] : []), text: 'I don\'t see ' + listAnd(parts) + ' logged yesterday: did you have ' + (parts.length > 1 ? 'them' : 'it') + '? Tell me and I\'ll add ' + (parts.length > 1 ? 'them' : 'it') + '.' };
}

/* ---------- Version 34: coach style, per person ---------- */
const COACH_STYLES = { tough: 'Tough love', balanced: 'Balanced', gentle: 'Gentle' };
const styleOf = pid => { const s = (P(pid) || {}).coachStyle; return COACH_STYLES[s] ? s : pid === 'tyson' ? 'tough' : 'gentle'; }; // nothing is saved until they pick one
const STYLE_RULES = {
  tough: 'COACH STYLE: Tough love. Be direct and a little roast-y: call out skipped days and low effort ("You\'ve been on your butt three days. Lift tomorrow morning, no excuses."). Set the plan instead of only offering it: use plan_day or plan_workout (saved with Undo) and tell them; they can always say no.',
  balanced: 'COACH STYLE: Balanced. Straight talk with warmth: say what was missed, suggest the next step, and let them choose.',
  gentle: 'COACH STYLE: Gentle. Encourage and celebrate small wins. Offer options; never push or set plans for them unless asked.'
};
const STYLE_ALWAYS = 'IN EVERY STYLE: never comment on weight or body size. Soreness: offer lighter options and modified work. Pain or injury: never push; ease off, and suggest seeing a doctor or physical therapist if it lasts. In the first weeks back after a break, be more understanding. No swearing unless they swear first.';
const _chatPromptStyle34 = chatPrompt;
chatPrompt = function (who, msgs) {
  const p = _chatPromptStyle34(who, msgs); if (who === 'team') return p;
  return p + '\n' + STYLE_RULES[styleOf(who)] + '\n' + STYLE_ALWAYS;
};
const _chatContext34 = chatContext;
chatContext = function (who) { const c = _chatContext34(who); return who === 'team' ? c : c + '\nCoach style ' + P(who).name + ' picked (Me > Coach): ' + COACH_STYLES[styleOf(who)] + '.'; };
// days in a row with nothing active before today (for the tough-love nudge)
const idleRun = pid => { let n = 0; for (let i = 1; i <= 7; i++) { if (dayInfo(pid, addDays(todayIso(), -i)).active) break; n++; } return n; };
const _helloText34 = helloText;
helloText = function (pid) {
  let h = _helloText34(pid); const st = styleOf(pid), idle = idleRun(pid), back = recordsOf(pid).length > 0;
  const n = x => x.split(/(?<=[.?!]) /).length, fits = x => n(h + ' ' + x) <= 6; // the hello stays short: six sentences at most
  const g = yesterdayGaps(pid); if (g && fits(g.text)) { gapMark(pid, g.y, g.keys); h += ' ' + g.text; } // asked once; never again for the same gap
  const line = st === 'tough' && idle >= 3 && back && !dayInfo(pid, todayIso()).active ? 'You\'ve been on your butt ' + (idle >= 7 ? 'a week' : idle + ' days') + ': today you move, no excuses.'
    : st === 'gentle' && dayInfo(pid, addDays(todayIso(), -1)).active ? 'Yesterday counted: that\'s a win.' : '';
  if (line && fits(line)) h += ' ' + line;
  return h;
};
// Me > Coach: the style, one tap. Saved on the profile only when picked.
const _coachTipsHTML34 = coachTipsHTML;
coachTipsHTML = function (pid) {
  const cur = styleOf(pid);
  return '<section class="card stack" id="coachStyleCard"><div class="row between"><h3>Coach</h3><span class="tiny muted">' + COACH_STYLES[cur] + '</span></div><div class="eyebrow">Coach style</div>' +
    '<div class="seg" id="coachStyleSeg">' + Object.keys(COACH_STYLES).map(k => '<button type="button" data-a="coach-style" data-v="' + k + '" class="' + (cur === k ? 'on' : '') + '" aria-pressed="' + (cur === k) + '">' + COACH_STYLES[k] + '</button>').join('') + '</div>' +
    '<p class="tiny muted" id="coachStyleNote">' + (cur === 'tough' ? 'Direct, calls out skipped days, and sets the plan for you (with Undo).' : cur === 'gentle' ? 'Encouraging. Celebrates small wins and offers instead of pushing.' : 'Straight talk with warmth. Suggests, you choose.') + ' Never comments on weight or body size.</p></section>' + _coachTipsHTML34(pid);
};
ACT['coach-style'] = async el => { const v = el.dataset.v; if (!COACH_STYLES[v] || styleOf(me()) === v && P(me()).coachStyle === v) return; if (await saveProfile(me(), { coachStyle: v })) { render('[data-a="coach-style"][data-v="' + v + '"]'); toast('Coach style: ' + COACH_STYLES[v] + '.'); } };

/* ---------- Version 34: a past day opens on its recap ---------- */
// Big numbers, one row of stats, and a coach bubble. The comment is rule-based and instant; "Coach's take" asks the
// coach only on a tap and keeps the answer with the day. Edit opens the editor as before.
state.recapEdit = state.recapEdit || {};
function dayPoints(pid, date) {
  const D = state.data[pid], ws = weekStart(date), all = weekScore(pid, ws), s = D.sessions[date], f = D.food[date];
  delete D.sessions[date]; delete D.food[date]; bump(); const wo = weekScore(pid, ws);
  if (s) D.sessions[date] = s; if (f) D.food[date] = f; bump();
  const r = x => Math.round(x * 10) / 10;
  return { move: r(all.move - wo.move), fuel: r(all.fuel - wo.fuel), water: r(all.water - wo.water) };
}
function dayPRs(pid, date, n) {
  const before = recordsOf(pid).filter(r => r.date < date);
  return n.keys.filter(k => EX[k] && !EX[k].bw && isNum(n.ex[k].w)).map(k => { const prev = before.filter(r => r.n.ex[k] && isNum(r.n.ex[k].w)).map(r => r.n.ex[k].w); if (!prev.length) return null; const best = EX[k].inc < 0 ? Math.min.apply(null, prev) : Math.max.apply(null, prev); return (EX[k].inc < 0 ? n.ex[k].w < best : n.ex[k].w > best) ? { k, w: n.ex[k].w, was: best } : null; }).filter(Boolean);
}
function recapFacts(pid, date) {
  const rec = state.data[pid].sessions[date], n = rec ? normalize(rec) : null, di = dayInfo(pid, date), tot = dayTotals(pid, date), g = weekGoals(pid, weekStart(date));
  const sets = n ? savedSets(n) : 0, vol = n && n.kind === 'strength' ? volumeOf(rec.ex).total : 0, prs = n && n.kind === 'strength' ? dayPRs(pid, date, n) : [];
  const title = !n ? 'Food and water' : n.kind === 'strength' ? (n.day ? DAYS[n.day].name : 'Lift') : n.kind === 'cardio' ? 'Treadmill' : n.acts.length ? n.acts.map(actName).slice(0, 2).join(' + ') : n.kind === 'rest' ? 'Rest day' : 'Logged';
  return { rec, n, di, tot, g, sets, vol, prs, title, min: di.minutes, sleep: sleepOn(pid, date), pts: dayPoints(pid, date), fuel: fuelParts(pid, date) };
}
function recapComment(pid, f) {
  const st = styleOf(pid), pr = f.prs[0], lift = f.n && f.n.kind === 'strength';
  const kcalOk = f.tot.count && f.tot.kcal >= f.g.lo && f.tot.kcal <= f.g.hi, protOk = f.g.protein > 0 && f.tot.n[1] >= f.g.protein * 0.9;
  if (pr) return st === 'tough' ? 'New best on ' + EX[pr.k].name + ': ' + pr.w + ' lb. Good. Now beat it.' : st === 'gentle' ? 'A new best on ' + EX[pr.k].name + ' (' + pr.w + ' lb). That\'s real progress.' : 'New best on ' + EX[pr.k].name + ' at ' + pr.w + ' lb.';
  if (lift && f.n.qualifies) return st === 'tough' ? 'Lift counted: ' + f.sets + ' sets in ' + f.min + ' min. That\'s the standard. Keep it.' : st === 'gentle' ? 'You showed up and lifted: ' + f.sets + ' sets. Nice work.' : 'A counted lift day: ' + f.sets + ' sets in ' + f.min + ' min.';
  if (lift) return st === 'tough' ? 'Partial lift. Finish the list next time.' : st === 'gentle' ? 'Some lifting is better than none. It all adds up.' : 'A partial lift: not counted yet.';
  if (f.di.active) return st === 'tough' ? f.min + ' min of moving. Fine. Make the next one a lift.' : st === 'gentle' ? f.min + ' minutes of moving. Every bit counts.' : 'An active day: ' + f.min + ' min.';
  if (f.tot.count) return kcalOk && protOk ? (st === 'tough' ? 'Food on target. No workout, though.' : 'Food right on target. Well done.') : st === 'tough' ? 'Food logged, but off target. Tighten it up.' : 'Food logged. That\'s the habit that matters.';
  return 'A quiet day.';
}
function recapHTML(pid, date) {
  const f = recapFacts(pid, date), take = state.data[pid].recaps[date], wait = state.recapAsk === date;
  const big = (id, v, l) => '<div class="rbig" id="' + id + '"><b class="num">' + v + '</b><span class="tiny muted">' + l + '</span></div>';
  const lift = f.n && f.n.kind === 'strength';
  let h = '<div class="recaphead"><div class="eyebrow">Recap</div><h3 id="recapTitle">' + esc(f.title) + '</h3></div>';
  h += '<div class="rbigs" id="recapBig">' + (lift ? big('recapSets', f.sets, 'sets') : '') + big('recapMin', f.min, 'min') + (lift ? big('recapVol', commas(f.vol), 'lb volume') : big('recapKcal', commas(Math.round(f.tot.kcal || 0)), 'calories')) + '</div>';
  if (f.prs.length) h += '<p class="tiny" id="recapPRs"><b>PR</b> ' + f.prs.map(x => esc(EX[x.k].name) + ' ' + x.w + ' lb (was ' + x.was + ')').join(' · ') + '</p>';
  const stat = (id, l, v) => '<span class="rstat" id="' + id + '"><span class="tiny muted">' + l + '</span><b>' + v + '</b></span>';
  h += '<div class="rstats" id="recapStats">' + stat('recapMove', 'Move', '+' + f.pts.move) + stat('recapFuel', 'Fuel', '+' + f.pts.fuel) +
    stat('recapFood', 'Food', f.tot.count ? commas(Math.round(f.tot.kcal)) + ' / ' + commas(f.g.kcal) : '—') + stat('recapProt', 'Protein', f.tot.count ? Math.round(f.tot.n[1] || 0) + ' / ' + f.g.protein + ' g' : '—') +
    stat('recapWater', 'Water', (f.tot.water || 0) + ' / ' + f.g.waterOz + ' oz') + stat('recapSleep', 'Sleep', f.sleep ? hmText(f.sleep.mins) : '—') + '</div>';
  h += '<div class="cmsg coach recapmsg" id="recapComment"><span class="tiny muted">Coach</span><p>' + esc(recapComment(pid, f)) + '</p>' + (take && take.text ? '<p id="recapTake">' + esc(take.text) + '</p>' : '') + '</div>';
  h += dec1CardHTML(pid, date) + draftNoteHTML(pid, date);
  h += '<div class="row"><button type="button" class="primary" id="recapEdit" data-a="recap-edit">Edit</button>' + (take && take.text ? '' : '<button type="button" class="second" id="recapTakeBtn" data-a="recap-take"' + (wait ? ' disabled' : '') + '>' + (wait ? 'Asking…' : 'Coach\'s take') + '</button>') + '</div>';
  return h;
}
const recapOn = (pid, date) => { if (date >= todayIso() || state.recapEdit[date]) return false; const rec = state.data[pid].sessions[date], n = rec ? normalize(rec) : null; return !!(n && (n.program || n.acts.length)) || dayTotals(pid, date).count > 0; };
const _todayHTMLRecap34 = todayHTML;
todayHTML = function () {
  const h = _todayHTMLRecap34(), pid = me(), date = state.selDate; if (!recapOn(pid, date)) return h;
  const i = h.indexOf('<div class="daybody stack">'); if (i < 0) return h;
  return h.slice(0, i) + '<div class="daybody stack dayrecap" id="recap">' + recapHTML(pid, date) + '</div></section>';
};
ACT['recap-edit'] = () => { state.recapEdit[state.selDate] = true; render(); };
ACT['recap-take'] = async () => {
  const pid = me(), date = state.selDate; if (state.recapAsk || !recapOn(pid, date)) return;
  if (!caps.sample) { toast('The coach isn\'t available right now.', 3000); return; }
  const f = recapFacts(pid, date);
  const facts = { day: nice(date), title: f.title, minutes: f.min, sets: f.sets, volume_lb: f.vol, prs: f.prs.map(x => EX[x.k].name + ' ' + x.w + ' lb'), lifts: f.n ? f.n.keys.map(k => EX[k].name + ' ' + (f.n.ex[k].w != null ? f.n.ex[k].w + ' lb × ' : '') + f.n.ex[k].reps.filter(r => r != null).join('/')) : [],
    activities: f.n ? f.n.acts.map(a => actName(a) + ' ' + a.min + ' min') : [], calories: Math.round(f.tot.kcal || 0), calorie_target: f.g.kcal, protein_g: Math.round(f.tot.n[1] || 0), protein_target: f.g.protein, water_oz: f.tot.water || 0, water_target: f.g.waterOz, sleep: f.sleep ? hmText(f.sleep.mins) : null, move_points: f.pts.move, fuel_points: f.pts.fuel };
  const prompt = 'You are Coach in the Morning Laps fitness app. Write a short take (2 or 3 sentences, under 60 words) on this past day for ' + P(pid).name + '. ' + STYLE_RULES[styleOf(pid)] + ' ' + STYLE_ALWAYS + ' Use only these facts: ' + JSON.stringify(facts) + '. Reply as JSON: {"take": "..."}';
  state.recapAsk = date; render();
  const r = await askJson(prompt); state.recapAsk = null;
  const text = r.ok && r.data && typeof r.data.take === 'string' ? r.data.take.trim().slice(0, 600) : '';
  if (!text) { render(); toast('The coach couldn\'t answer just now. Try again later.', 3200); return; }
  await write(PATH.recap(pid, date), { v: 1, date, text, at: new Date().toISOString() }); render();
};
