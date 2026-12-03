/* ---------- Version 24: a coach that knows each of us, from what is already logged ---------- */
// Everything here is worked out in memory from each person's own history (Tyson: sessions/<date>; Jacquie:
// profiles/jacquie/sessions/<date>) whenever it is needed, so it knows a person on day one. Nothing is written on open
// and no old session is rewritten. Old sessions that do not say which equipment was used get it from the exercise
// (dumbbell bench = dumbbells); old sessions with one weight per exercise are straight sets. Corrections made on
// "What the coach knows" are saved on the person's profile (coachFix) and always win over what was learned.
const EQ_NAME = { machine: 'Machines', dumbbell: 'Dumbbells', cable: 'Cables', barbell: 'Barbell', body: 'Bodyweight' };
const EQ_OF = { chestpress: 'machine', dbbench: 'dumbbell', shoulderpress: 'machine', dbshoulder: 'dumbbell', pushdown: 'cable', dbtri: 'dumbbell', inclinedb: 'dumbbell', pecdeck: 'machine',
  latraise: 'dumbbell', cablelat: 'cable', latpull: 'machine', assistpull: 'machine', seatedrow: 'cable', dbrow: 'dumbbell', dbcurl: 'dumbbell', cablecurl: 'cable', hammer: 'dumbbell',
  facepull: 'cable', reardelt: 'dumbbell', legpress: 'machine', goblet: 'dumbbell', legext: 'machine', splitsquat: 'dumbbell', legcurl: 'machine', dbrdl: 'dumbbell', calf: 'machine',
  squat: 'barbell', lunge: 'dumbbell', bbrdl: 'barbell', hipthrust: 'dumbbell', crunch: 'body', legraise: 'body', benchtuck: 'body', machinecurl: 'machine', inclinecurl: 'dumbbell' };
const eqOf = key => EQ_OF[key] || 'machine';
// movements: exercises that do the same job, so one can stand in for another
const MOVES = { press: 'Chest press', fly: 'Chest fly', ohp: 'Shoulder press', side: 'Side raise', tri: 'Triceps', vpull: 'Pulldown', row: 'Row', curl: 'Biceps curl', rear: 'Rear delts',
  squat: 'Squat or leg press', quad: 'Leg extension', single: 'Single-leg', hinge: 'Hinge', hamcurl: 'Leg curl', calf: 'Calves', core: 'Core' };
const MOVE_OF = { chestpress: 'press', dbbench: 'press', inclinedb: 'press', pecdeck: 'fly', shoulderpress: 'ohp', dbshoulder: 'ohp', latraise: 'side', cablelat: 'side', pushdown: 'tri', dbtri: 'tri',
  latpull: 'vpull', assistpull: 'vpull', seatedrow: 'row', dbrow: 'row', dbcurl: 'curl', cablecurl: 'curl', hammer: 'curl', facepull: 'rear', reardelt: 'rear', squat: 'squat', legpress: 'squat', goblet: 'squat',
  legext: 'quad', splitsquat: 'single', lunge: 'single', dbrdl: 'hinge', bbrdl: 'hinge', hipthrust: 'hinge', legcurl: 'hamcurl', calf: 'calf', crunch: 'core', legraise: 'core', benchtuck: 'core', machinecurl: 'curl', inclinecurl: 'curl' };
// muscles each movement trains: the first one counts a full hard set, the others half a set
const MOVE_MUS = { press: ['chest', 'triceps', 'shoulders'], fly: ['chest'], ohp: ['shoulders', 'triceps'], side: ['shoulders'], tri: ['triceps'], vpull: ['back', 'biceps'], row: ['back', 'biceps'], curl: ['biceps'],
  rear: ['shoulders', 'back'], squat: ['quads', 'glutes'], quad: ['quads'], single: ['quads', 'glutes'], hinge: ['hamstrings', 'glutes'], hamcurl: ['hamstrings'], calf: ['calves'], core: ['core'] };
// weekly hard-set targets: modest, for two or three lift days a week
const MUS_TARGET = { chest: 6, back: 8, shoulders: 6, biceps: 4, triceps: 4, quads: 6, hamstrings: 4, glutes: 4, calves: 3, core: 4 };
const MUS_NAME = { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves', core: 'Core' };
const PUSH_M = ['chest', 'shoulders', 'triceps'], PULL_M = ['back', 'biceps'], LOWER_M = ['quads', 'hamstrings', 'glutes', 'calves'];
// the smallest step each kind of equipment allows: 5 lb dumbbells, 5 lb on a barbell, one plate on a stack
const coachInc = (key, inc) => { const e = eqOf(key); if (inc < 0) return inc; return e === 'dumbbell' || e === 'barbell' ? 5 : inc; };
const e1rm = (w, r) => (isNum(w) && isNum(r) && r > 0 ? w * (1 + r / 30) : 0); // Epley, from one set
const hourOf = iso => { try { return Number(tzHour.format(new Date(iso))) % 24; } catch (e) { return null; } };
const fixOf = pid => { const f = P(pid).coachFix; return f && typeof f === 'object' ? f : {}; };
// The set pattern of one session of one exercise, from the weight of each set.
function setPattern(ws) {
  const w = (ws || []).filter(isNum); if (w.length < 2 || w.every(x => x === w[0])) return 'straight';
  const up = w.every((x, i) => i === 0 || x >= w[i - 1]), down = w.every((x, i) => i === 0 || x <= w[i - 1]);
  if (up) return 'ramp';
  if (down) return w.slice(1).every(x => x === w[1]) ? 'top' : 'drop';
  return 'straight';
}
const PATTERN_WORD = { straight: 'straight sets', ramp: 'ramping up', top: 'a top set, then lighter sets', drop: 'drop sets' };

/* --- what the coach learns --- */
function coachLearn(pid) {
  return cached('coach:' + pid, () => {
    const recs = recordsOf(pid), fix = fixOf(pid), t = todayIso(), from28 = addDays(t, -28);
    const out = { pid, lifts: 0, acts: 0, eq: {}, away: {}, pattern: {}, trend: {}, mus: {}, weak: [], balance: null, reps: { above: 0, inrange: 0, below: 0 }, skips: {}, swaps: {}, len: null,
      days: [0, 0, 0, 0, 0, 0, 0], hours: {}, onTired: {}, onShort: {}, byCheckin: {}, busy: [], rate: {}, out: {}, easy: {}, actsBy: {}, fix };
    const lens = [], patterns = {}, e1 = {}, takenAt = {};
    recs.forEach(r => {
      const n = r.n, rec = r.rec, ex = n.ex, keys = n.keys;
      if (n.kind === 'strength') {
        out.lifts++; out.days[dow(r.date)]++;
        const h = hourOf(rec.savedAt || rec.updatedAt); if (h != null) out.hours[h] = (out.hours[h] || 0) + 1;
        lens.push(n.liftMin);
        if (rec.checkin === 'tired' || rec.checkin === 'short') { const bag = rec.checkin === 'tired' ? out.onTired : out.onShort; bag[n.day || 'lift'] = (bag[n.day || 'lift'] || 0) + 1; }
        keys.forEach(k => {
          const e = ex[k], mv = MOVE_OF[k], eq = (rec.ex[k] && rec.ex[k].eq) || eqOf(k), sp = EX[k];
          if (mv) { out.eq[mv] = out.eq[mv] || {}; out.eq[mv][eq] = (out.eq[mv][eq] || 0) + 1; }
          const ws = e.reps.map((x, i) => (x == null ? null : e.ws && isNum(e.ws[i]) ? e.ws[i] : e.w));
          (patterns[k] = patterns[k] || []).push(setPattern(ws));
          e.reps.forEach(x => { if (x == null || !sp) return; if (x > sp.hi) out.reps.above++; else if (x < sp.lo) out.reps.below++; else out.reps.inrange++; });
          if (!sp.bw && sp.inc > 0) { const best = Math.max.apply(null, e.reps.map((x, i) => e1rm(ws[i], x)).concat([0])); if (best > 0) (e1[k] = e1[k] || []).push({ date: r.date, v: Math.round(best) }); }
          if (r.date >= from28) (MOVE_MUS[mv] || []).forEach((m, i) => { out.mus[m] = (out.mus[m] || 0) + e.reps.filter(x => x != null).length * (i === 0 ? 1 : 0.5); });
        });
        (n.planned || []).forEach(k => { if (!ex[k]) out.skips[k] = (out.skips[k] || 0) + 1; });
        Object.keys(n.swaps || {}).forEach(b => { const to = n.swaps[b]; out.swaps[b + '>' + to] = (out.swaps[b + '>' + to] || 0) + 1; const mv = MOVE_OF[b]; if (mv) { out.away[mv] = out.away[mv] || {}; out.away[mv][eqOf(b)] = (out.away[mv][eqOf(b)] || 0) + 1; } });
      }
      if (rec.checkin) { const b = out.byCheckin[rec.checkin] = out.byCheckin[rec.checkin] || {}; if (n.kind === 'strength') b.lift = (b.lift || 0) + 1; if (n.tm && n.tm.minutes > 0) b.treadmill = (b.treadmill || 0) + 1; n.acts.forEach(a => { if (a && a.a) b[a.a] = (b[a.a] || 0) + 1; }); }
      n.acts.forEach(a => { if (!a || !a.a) return; out.acts++; const x = out.actsBy[a.a] = out.actsBy[a.a] || { n: 0, min: 0, good: 0, hurt: 0, last: '', name: actName(a), days: [0, 0, 0, 0, 0, 0, 0], hours: {} };
        x.n++; x.min += a.min; if (a.feel === 'good' || a.feel === 'great') x.good++; if (a.hurt) x.hurt++; if (r.date > x.last) x.last = r.date; x.days[dow(r.date)]++; const h = hourOf(a.at); if (h != null) x.hours[h] = (x.hours[h] || 0) + 1; });
      (Array.isArray(rec.taken) ? rec.taken : []).forEach(x => { if (!x || !EX[x.ex]) return; const h = hourOf(x.at); if (h == null) return; (takenAt[x.ex] = takenAt[x.ex] || []).push(h); });
      const rate = rec.rate && typeof rec.rate === 'object' ? rec.rate : {};
      Object.keys(rate).forEach(k => { const v = rate[k] || {}; if (!EX[k]) return; const o = out.rate[k] = out.rate[k] || { down: [], up: 0, last: null };
        if (v.t === -1) o.down.push(r.date); if (v.t === 1) o.up++; if (v.f) o.last = { f: v.f, date: r.date }; });
    });
    // weekly sets, as a 4-week average, against each muscle's target; the furthest under are the weak spots
    Object.keys(MUS_TARGET).forEach(m => { out.mus[m] = Math.round(((out.mus[m] || 0) / 4) * 10) / 10; });
    if (out.lifts >= 2) out.weak = Object.keys(MUS_TARGET).filter(m => out.mus[m] < MUS_TARGET[m] * 0.75).sort((a, b) => out.mus[a] / MUS_TARGET[a] - out.mus[b] / MUS_TARGET[b]).slice(0, 3);
    const s = arr => sum(arr, m => out.mus[m] || 0);
    if (out.lifts) out.balance = { push: s(PUSH_M), pull: s(PULL_M), upper: s(PUSH_M.concat(PULL_M)), lower: s(LOWER_M) };
    Object.keys(patterns).forEach(k => { const last = patterns[k].slice(-4), c = {}; last.forEach(p => { c[p] = (c[p] || 0) + 1; }); const p = Object.keys(c).sort((a, b) => c[b] - c[a])[0]; out.pattern[k] = { p, n: c[p], of: last.length }; });
    Object.keys(e1).forEach(k => { const pts = e1[k], last = pts[pts.length - 1], back = pts.filter(x => x.date <= addDays(last.date, -21)).pop() || pts[0], l3 = pts.slice(-3);
      out.trend[k] = { pts: pts.slice(-12), now: last.v, pct: back && back.v ? Math.round((last.v - back.v) / back.v * 100) : 0, stall: l3.length === 3 && l3[2].v <= l3[0].v }; });
    if (lens.length) out.len = Math.round(sum(lens.slice(-6), x => x) / Math.min(6, lens.length));
    // machines found taken two or more times around the same time of day (within an hour)
    Object.keys(takenAt).forEach(k => { const hs = takenAt[k]; hs.forEach(h => { const n = hs.filter(x => Math.abs(x - h) <= 1).length; if (n >= 2 && !out.busy.some(b => b.key === k && Math.abs(b.hour - h) <= 1)) out.busy.push({ key: k, hour: h, n }); }); });
    Object.keys(fix.busy || {}).forEach(k => { if (fix.busy[k] === false) out.busy = out.busy.filter(b => b.key !== k); });
    // two thumbs-down: left out for four weeks from the second; "too easy" last time: up a step next time
    Object.keys(out.rate).forEach(k => { const o = out.rate[k]; if (o.down.length >= 2) { const until = addDays(o.down[o.down.length - 1], 28); if (until > t) out.out[k] = until; } if (o.last && o.last.f === 'easy') out.easy[k] = o.last.date; });
    return out;
  });
}
// the equipment a person picks for a movement: a correction wins; otherwise the kind picked in most sessions
function coachEq(pid, mv) {
  const L = coachLearn(pid), f = L.fix.eq && L.fix.eq[mv]; if (f && EQ_NAME[f]) return { eq: f, fixed: true, n: 0, of: 0 };
  const c = L.eq[mv]; if (!c) return null; const tot = sum(Object.keys(c), k => c[k]), best = Object.keys(c).sort((a, b) => c[b] - c[a])[0];
  return tot >= 2 && c[best] / tot >= 0.6 ? { eq: best, fixed: false, n: c[best], of: tot } : null;
}
const coachOut = (pid, key) => { const u = coachLearn(pid).out[key]; return u && u > todayIso() ? u : null; };
// The exercise the coach puts in a slot: the planned one, unless the person prefers other equipment for that movement
// (and the day's plan has an alternate on it), or has thumbed the planned one down twice.
const COACH_WHY = {}; // why the coach put an exercise in a slot: pid:base -> text, set by coachPick
const FREE = ['dumbbell', 'barbell'];
// the way the person's swaps go, over every swap logged: free weights to machines (or back)
function swapDir(pid) {
  return cached('swapdir:' + pid, () => {
    let toM = 0, toF = 0; recordsOf(pid).forEach(r => Object.keys(r.n.swaps || {}).forEach(b => { const to = r.n.swaps[b]; if (!EX[to] || !EX[b]) return; if (FREE.includes(eqOf(b)) && !FREE.includes(eqOf(to)) && eqOf(to) !== 'body') toM++; else if (!FREE.includes(eqOf(b)) && FREE.includes(eqOf(to))) toF++; }));
    const of = toM + toF; return of >= 2 && Math.max(toM, toF) / of >= 2 / 3 ? { to: toM >= toF ? 'machine' : 'free', n: Math.max(toM, toF), of } : null;
  });
}
// which exercise has filled a slot lately, and since when (the run of sessions with the same exercise in it)
function slotRun(pid, base) {
  const recs = recordsOf(pid).filter(r => r.n.kind === 'strength' && Array.isArray(r.n.plannedBase) && r.n.plannedBase.includes(base) && Array.isArray(r.n.planned));
  if (!recs.length) return null;
  const keyAt = r => r.n.planned[r.n.plannedBase.indexOf(base)] || base, last = recs[recs.length - 1], key = keyAt(last); let first = last.date;
  for (let i = recs.length - 2; i >= 0; i--) { if (keyAt(recs[i]) !== key) break; first = recs[i].date; }
  const used = {}; recs.forEach(r => { used[keyAt(r)] = r.date; });
  return { key, first, last: last.date, used };
}
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
function coachPick(pid, base, taken, date) {
  const mv = MOVE_OF[base], pref = mv && coachEq(pid, mv), free = k => k === base || !taken || !taken[k], cands = [base].concat(alts(base)).filter(free); /* the slot's own exercise is never "taken" by itself */
  const ok = k => !coachOut(pid, k) && free(k), why = t => { COACH_WHY[pid + ':' + base] = t; }, t = date || todayIso();
  delete COACH_WHY[pid + ':' + base];
  // 1. a correction on "What the coach knows" wins
  if (pref && pref.fixed && eqOf(base) !== pref.eq) { const k = cands.find(x => eqOf(x) === pref.eq && MOVE_OF[x] === mv && ok(x)); if (k) { why('You said you prefer ' + EQ_NAME[pref.eq].toLowerCase() + ' for ' + MOVES[mv].toLowerCase() + '.'); return k; } }
  // 2. thumbed down twice: something else for four weeks
  if (!ok(base) && coachOut(pid, base)) { const k = cands.find(x => x !== base && ok(x)); if (k) { why(EX[base].name + ' is left out until ' + nice(coachOut(pid, base)) + ' (two thumbs down).'); return k; } }
  // 4. what the person swapped this slot to the last time it came up
  const last = recordsOf(pid).filter(r => r.n.kind === 'strength' && r.n.swaps && r.n.swaps[base]).pop(), was = last && last.n.swaps[base];
  if (!(pref && pref.fixed) && was && EX[was] && was !== base && ok(was)) { why(EX[was].name + ' in place of ' + EX[base].name + ': you swapped to it last time.'); return was; }
  // 5. the equipment the person picks for this movement (where they have swapped away from the planned kind before)
  const away = (coachLearn(pid).away[mv] || {})[eqOf(base)] || 0;
  if (pref && eqOf(base) !== pref.eq && away >= 1) { const k = cands.find(x => eqOf(x) === pref.eq && MOVE_OF[x] === mv && ok(x)); if (k) { why('You pick ' + EQ_NAME[pref.eq].toLowerCase() + ' for ' + MOVES[mv].toLowerCase() + '.'); return k; } }
  // 6. a movement not done yet: the way most of the person's swaps went
  const dir = swapDir(pid), doneMv = recordsOf(pid).some(r => r.n.keys.some(k => MOVE_OF[k] === mv));
  if (dir && !doneMv && !(pref && pref.fixed)) {
    const want = dir.to === 'machine' ? (k => !FREE.includes(eqOf(k)) && eqOf(k) !== 'body') : (k => FREE.includes(eqOf(k)));
    if (!want(base)) { const k = cands.filter(x => want(x) && ok(x)).sort((a, b) => (eqOf(b) === 'machine') - (eqOf(a) === 'machine'))[0];
      if (k) { why('You swapped ' + (dir.to === 'machine' ? 'free weights for machines' : 'machines for free weights') + ' ' + dir.n + ' of ' + dir.of + ' times, so ' + EX[k].name.toLowerCase() + ' here too.'); return k; } }
  }
  if (!ok(base)) { const k = cands.find(x => x !== base && ok(x)); if (k) return k; }
  return null;
}
const coachWhyOf = (pid, base) => COACH_WHY[pid + ':' + base] || '';
// Accessories rotate every 4 to 6 weeks; main lifts stay. When an accessory has filled its slot for 5 weeks or more,
// the coach offers the next one on the Coach card (one tap sets it for future workouts, like any default swap) and
// names it in its prescriptions. "Not now" waits until the slot has run another 4 weeks.
function coachRotations(pid, date) {
  if (P(pid).plan !== 'program') return [];
  const t = date || todayIso(), seen = state.data[pid].settings.rotateSeen || {}, out = [], done = {};
  Object.keys(DAYS).forEach(day => Object.keys(DAYS[day].phases).forEach(ph => DAYS[day].phases[ph].forEach(base => {
    if (done[base] || BIG.includes(base) || CORE.includes(base) || EX[base].bw) return; done[base] = 1;
    const run = slotRun(pid, base); if (!run || daysBetween(run.first, t) < 35) return;
    if (seen[base] && daysBetween(seen[base], t) < 28) return;
    const pref = coachEq(pid, MOVE_OF[base]), fresh = [base].concat(alts(base), alts(run.key)).filter((k, i, a) => a.indexOf(k) === i && k !== run.key && EX[k] && !coachOut(pid, k) && !EX[k].bw && (!run.used[k] || daysBetween(run.used[k], t) > 42));
    const to = fresh.find(k => pref && eqOf(k) === pref.eq) || fresh[0]; if (!to) return;
    out.push({ base, from: run.key, to, weeks: Math.round(daysBetween(run.first, t) / 7) });
  })));
  return out;
}
const rotationWhy = r => r.weeks + ' weeks of ' + EX[r.from].name + ': time to rotate to ' + EX[r.to].name + ' for the next block (accessories rotate every 4 to 6 weeks).';
ACT['rotate-yes'] = async el => { const pid = me(), r = coachRotations(pid).find(x => x.base === el.dataset.base); if (!r) return; await saveSettings({ swaps: Object.assign({}, state.settings.swaps, { [r.base]: r.to }), rotateSeen: Object.assign({}, state.settings.rotateSeen, { [r.base]: todayIso() }) }); toast(EX[r.to].name + ' from now on, in place of ' + EX[r.from].name + '.', 3200); };
ACT['rotate-no'] = async el => { await saveSettings({ rotateSeen: Object.assign({}, state.settings.rotateSeen, { [el.dataset.base]: todayIso() }) }); };
// Weak spots: once there are two lift sessions to judge, one extra exercise for the muscle furthest under its weekly sets
function coachAddon(pid, slots) {
  const L = coachLearn(pid); if (L.lifts < 2 || !L.weak.length) return null;
  const have = slots.map(p => p.key), hit = m => slots.some(p => (MOVE_MUS[MOVE_OF[p.key]] || [])[0] === m);
  for (const m of L.weak) {
    if (hit(m)) continue;
    const opts = Object.keys(EX).filter(k => !EX[k].bw && (MOVE_MUS[MOVE_OF[k]] || [])[0] === m && !have.includes(k) && !coachOut(pid, k));
    const dir = swapDir(pid), pref = k => (dir && dir.to === 'machine' ? !FREE.includes(eqOf(k)) : FREE.includes(eqOf(k))) ? 1 : 0;
    const k = opts.sort((a, b) => pref(b) - pref(a) || recordsOf(pid).filter(r => r.n.ex[b]).length - recordsOf(pid).filter(r => r.n.ex[a]).length)[0];
    if (k) return { key: k, why: MUS_NAME[m] + ' is under its weekly sets (' + L.mus[m] + ' of ' + MUS_TARGET[m] + '), so one extra: ' + EX[k].name + '.' };
  }
  return null;
}
// what a person does on days they checked in a certain way ("tired", "short on time", "low energy")
function coachCheckinOpt(pid, choice, keys) {
  const c = (coachLearn(pid).byCheckin || {})[choice]; if (!c) return null;
  const ks = Object.keys(c).filter(k => !keys || keys.includes(k)).sort((a, b) => c[b] - c[a]); return ks.length ? { key: ks[0], n: c[ks[0]] } : null;
}
// a Healthplex class, as an option only (some cost extra): one done before, else a gentle one
function coachClass(pid) {
  if (!atHealthplex(pid)) return null;
  const by = coachLearn(pid).actsBy, cls = Object.keys(ACTS).filter(k => ACTS[k].cls && safeAct(pid, k));
  const done = cls.filter(k => by[k]).sort((a, b) => by[b].n - by[a].n)[0];
  const k = done || cls.filter(k => !ACTS[k].fee).sort((a, b) => ACTS[a].impact - ACTS[b].impact)[0]; if (!k) return null;
  return { key: k, name: ACTS[k].name, tag: ACTS[k].fee ? FEE_TAG : CLASS_TAG, why: done ? 'You have done it ' + by[k].n + ' time' + (by[k].n === 1 ? '' : 's') + '.' : 'Optional. Never needed for a goal.' };
}
// Swap choices for a slot when a machine is taken or a lift does not feel right: same movement or same muscles,
// Healthplex equipment; ones done before first, then the preferred equipment, then the rest.
function coachSwaps(pid, slots, p) {
  const busy = {}; slots.forEach(x => { if (x.base !== p.base) { busy[x.base] = 1; busy[x.key] = 1; } });
  const mus = (MOVE_MUS[MOVE_OF[p.key]] || [])[0], pool = Object.keys(EX).filter(k => k !== p.key && !busy[k] && !EX[k].bw === !EX[p.key].bw && (alts(p.base).includes(k) || alts(p.key).includes(k) || k === p.base || (MOVE_MUS[MOVE_OF[k]] || [])[0] === mus));
  const done = k => recordsOf(pid).filter(r => r.n.ex[k]).length, pref = coachEq(pid, MOVE_OF[p.key]);
  const score = k => (done(k) ? 100 + Math.min(50, done(k)) : 0) + (pref && eqOf(k) === pref.eq ? 20 : 0) + (MOVE_OF[k] === MOVE_OF[p.key] ? 10 : 0) - (coachOut(pid, k) ? 1000 : 0);
  return pool.filter(k => !coachOut(pid, k)).sort((a, b) => score(b) - score(a)).slice(0, 3).map(k => { const l = recordsOf(pid).filter(r => r.n.ex[k]).pop();
    return { key: k, w: EX[k].bw ? null : l && isNum(l.n.ex[k].w) ? l.n.ex[k].w : null, done: done(k) }; });
}
const busyNow = (pid, hour) => coachLearn(pid).busy.filter(b => Math.abs(b.hour - hour) <= 1);
const hourWord = h => (h % 12 || 12) + (h < 12 ? ' am' : ' pm');
// What the coach prescribes for one exercise on a day: the weight of each set, in the person's own set pattern, and why.
const uniqWhy = a => a.filter((x, i) => x && a.indexOf(x) === i); // the pick reason and the preference line can say the same thing once
function coachRx(pid, key, date, at) { // at: { kind, base } when prescribing a day other than the one the date holds
  const sl = at && at.kind && slotOf(at.kind, at.base), L = coachLearn(pid), ex = EX[key], sp = sl ? Object.assign({}, ex, { sets: sl.sets }, key === at.base ? { lo: sl.lo, hi: sl.hi } : null) : specFor(key, date) || ex, sg = suggest(key, date, sl ? sp : undefined), why = [], n = sg.deload ? 2 : sp.sets;
  const pw = at && at.base && at.base !== key ? coachWhyOf(pid, at.base) : ''; if (pw) why.push(pw);
  if (ex.bw) { why.push(sg.why); return { key, sets: Array.from({ length: n }, () => ({ w: null, r: sg.reps || sp.lo })), pattern: 'straight', why: uniqWhy(why) }; }
  let w = sg.w; const hist = recordsOf(pid).filter(r => r.date < date && r.n.ex[key] && !r.rec.deload).slice(-2).map(r => r.n.ex[key]);
  const inc = coachInc(key, ex.inc), lastAt = hist.length ? hist[hist.length - 1] : null;
  if (hist.length === 2 && hist.every(e => e.w === hist[0].w && e.reps.filter(x => x != null).length >= sp.sets && e.reps.filter(x => x != null).every(x => x >= sp.hi)) && w > hist[0].w)
    why.push(hist[0].reps.filter(x => x != null).length + ' × ' + sp.hi + ' at ' + hist[0].w + ' the last two times, so ' + w + ' today.');
  else if (L.easy[key] && lastAt && w === lastAt.w && !sg.deload) { w = Math.max(0, w + inc); why.push('You said too easy last time, so up ' + Math.abs(inc) + ' lb to ' + w + '.'); }
  else why.push(sg.why);
  const pat = L.fix.pattern && L.fix.pattern[key] ? L.fix.pattern[key] : L.pattern[key] && L.pattern[key].n >= 2 ? L.pattern[key].p : 'straight', st = Math.abs(inc) || 5;
  const ladder = pat === 'ramp' ? Array.from({ length: n }, (x, i) => w - (n - 1 - i) * st) : pat === 'top' ? Array.from({ length: n }, (x, i) => (i === 0 ? w : w - st)) : pat === 'drop' ? Array.from({ length: n }, (x, i) => w - i * st) : Array.from({ length: n }, () => w);
  if (pat !== 'straight') why.push(pat === 'ramp' ? 'You usually ramp up, so ' + n + ' climbing sets.' : pat === 'top' ? 'You usually do a top set, then lighter sets.' : 'You usually drop the weight each set.');
  const mv = MOVE_OF[key], pref = mv && coachEq(pid, mv);
  if (pref && pref.eq === eqOf(key)) why.push(pref.fixed ? 'You said you prefer ' + EQ_NAME[pref.eq].toLowerCase() + ' for ' + MOVES[mv].toLowerCase() + '.' : 'You pick ' + EQ_NAME[pref.eq].toLowerCase() + ' for ' + MOVES[mv].toLowerCase() + ' (' + pref.n + ' of ' + pref.of + ' times).');
  const tr = L.trend[key]; if (tr && tr.stall) why.push('Estimated strength has been flat for three sessions.');
  return { key, sets: ladder.map(x => ({ w: Math.max(0, Math.round(x * 10) / 10), r: sg.chase || sp.hi })), pattern: pat, why: uniqWhy(why), w }; // after a missed set the target is the rep count being chased
}
// The order of a live session: a machine that is usually busy at this hour goes first (get it before the rush), then
// exercises for a weak spot; everything else keeps the plan's order.
function coachOrder(pid, slots, hour) {
  const L = coachLearn(pid), bz = busyNow(pid, hour).map(b => b.key), weak = L.weak;
  const rank = p => (bz.includes(p.key) ? 0 : weak.includes((MOVE_MUS[MOVE_OF[p.key]] || [])[0]) && !EX[p.key].bw ? 1 : 2);
  return slots.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i).map(x => x.p.base);
}
// The day's slots as the coach would plan them (no draft involved): used for "next two workouts".
function coachSlots(pid, date, kind) {
  const bases = DAYS[kind].phases[phaseFor(date, pid)] || [], sw = state.data[pid].settings.swaps || {}, slots = [], taken = {};
  bases.forEach(b => { taken[b] = 1; });
  bases.forEach(b => { const saved = sw[b] && EX[sw[b]] ? sw[b] : null, c = saved ? null : coachPick(pid, b, taken, date), key = saved || c || b; if (c) taken[c] = 1; slots.push({ base: b, key, coach: !!c }); });
  return slots;
}
// the next two lift workouts, prescribed
function coachNext(pid, date) {
  if (P(pid).plan !== 'program') return coachActsNext(pid, date);
  const from = recordsOf(pid).some(r => r.date === date && r.n.qualifies) ? addDays(date, 1) : date; // today's lift is done: the next one
  const k1 = nextDayKey(from, pid), k2 = nextAfter(k1, pid), L = coachLearn(pid);
  return [k1, k2].map((kind, j) => {
    const slots = coachSlots(pid, from, kind), order = coachOrder(pid, slots, L.hours && Object.keys(L.hours).length ? Number(Object.keys(L.hours).sort((a, b) => L.hours[b] - L.hours[a])[0]) : 18);
    const list = order.map(b => slots.find(s => s.base === b)).map(s => { const rx = coachRx(pid, s.key, from, { kind, base: s.base });
      const why = rx.why.slice(); if (s.coach && !why.length) why.unshift(EX[s.key].name + ' in place of ' + EX[s.base].name + '.');
      const rot = coachRotations(pid, from).find(r => r.base === s.base && r.from === s.key); if (rot) why.push(rotationWhy(rot) + ' Tap Rotate on the Coach card.');
      const mus = (MOVE_MUS[MOVE_OF[s.key]] || [])[0]; if (L.weak.includes(mus) && !EX[s.key].bw) why.push(MUS_NAME[mus] + ' is under its weekly sets (' + L.mus[mus] + ' of ' + MUS_TARGET[mus] + '), so it comes early.');
      return { key: s.key, name: EX[s.key].name, sets: rx.sets, why }; });
    const ad = coachAddon(pid, slots); if (ad) { const rx = coachRx(pid, ad.key, from); list.push({ key: ad.key, name: EX[ad.key].name, sets: rx.sets.slice(0, 2), why: [ad.why].concat(rx.why.slice(0, 1)), addon: true }); }
    const cl = coachClass(pid);
    return { kind, name: DAYS[kind].name, n: j + 1, list, optional: j === 0 && cl ? cl : null };
  });
}
// Pick-your-own (Jacquie): what she does, how long, and when; the coach suggests, she still chooses.
function coachActsNext(pid, date) {
  const L = coachLearn(pid), by = L.actsBy, keys = Object.keys(by).filter(k => ACTS[k] && ACTS[k].mv !== false && !by[k].hurt).sort((a, b) => by[b].n - by[a].n);
  const heat = Object.keys(by).filter(k => HEAT_KEYS.includes(k)).sort((a, b) => by[b].n - by[a].n)[0];
  const pickFor = (skip, day) => keys.find(k => !skip.includes(k) && by[k].last < addDays(date, -1)) || keys.find(k => !skip.includes(k)) || null;
  const a = pickFor([], 0), b = pickFor(a ? [a] : [], 1), mk = (k, j) => {
    if (!k) return { n: j + 1, name: 'Your pick', list: [], why: ['Not enough logged yet to suggest one.'] };
    const x = by[k], min = Math.round(x.min / x.n), why = [x.name + ': ' + x.n + ' time' + (x.n === 1 ? '' : 's') + ', usually ' + min + ' min.'];
    if (x.good) why.push('Felt good ' + x.good + ' of ' + x.n + ' times.');
    const d = x.days.indexOf(Math.max.apply(null, x.days)); if (x.n >= 3) why.push('Mostly on ' + DOW[d] + 's.');
    if (j === 1 && heat) why.push('Then ' + by[heat].name.toLowerCase() + ', as you like to (' + by[heat].n + ' times).');
    return { n: j + 1, name: x.name, key: k, min, list: [], why, optional: j === 0 ? coachClass(pid) : null };
  };
  return [mk(a, 0), mk(b, 1)];
}

/* --- "What the coach knows", from the Coach card --- */
function coachSpark(pts) {
  if (!pts || pts.length < 2) return '';
  const lo = Math.min.apply(null, pts.map(p => p.v)), hi = Math.max.apply(null, pts.map(p => p.v)), W = 120, H = 28, sx = i => (i / (pts.length - 1)) * W, sy = v => H - 3 - (hi === lo ? 0.5 : (v - lo) / (hi - lo)) * (H - 6);
  return '<svg class="cspark" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><path d="' + pts.map((p, i) => (i ? 'L' : 'M') + sx(i).toFixed(1) + ' ' + sy(p.v).toFixed(1)).join(' ') + '"/></svg>';
}
OV.coachknow = {
  push: true,
  html: o => {
    const pid = me(), L = coachLearn(pid), prog = P(pid).plan === 'program', fix = L.fix;
    let h = '<div class="ov tall" role="dialog" aria-modal="true" aria-label="What the coach knows" id="coachKnow">' + ovHead('What the coach knows', 'From ' + (prog ? L.lifts + ' lift session' + (L.lifts === 1 ? '' : 's') : L.acts + ' logged activit' + (L.acts === 1 ? 'y' : 'ies')) + ' · tap to correct');
    if (prog) {
      const upcoming = {}; coachNext(pid, todayIso()).forEach(w => w.list.forEach(x => { upcoming[MOVE_OF[x.key]] = 1; })); // movements in the next workouts too, so a preference can be set before the first time
      const mvs = Object.keys(MOVES).filter(m => L.eq[m] || (fix.eq && fix.eq[m]) || upcoming[m]);
      h += '<div class="eyebrow">Equipment you pick</div><div class="stack" id="ckEq">' + (mvs.length ? mvs.map(m => { const c = coachEq(pid, m), cur = c ? c.eq : null, opts = Array.from(new Set(Object.keys(MOVE_OF).filter(k => MOVE_OF[k] === m).map(eqOf)));
        return '<div class="ckrow"><span><b>' + MOVES[m] + '</b><span class="tiny muted">' + (c ? (c.fixed ? 'Your correction' : c.n + ' of ' + c.of + ' sessions') : 'No clear pick yet') + '</span></span>' +
          (opts.length > 1 ? '<div class="seg" role="group" aria-label="' + MOVES[m] + '">' + opts.map(e => '<button type="button" data-a="ck-eq" data-m="' + m + '" data-v="' + e + '" class="' + (cur === e ? 'on' : '') + '" aria-pressed="' + (cur === e) + '">' + EQ_NAME[e] + '</button>').join('') + '</div>' : '<span class="tiny">' + EQ_NAME[opts[0]] + '</span>') + '</div>'; }).join('') : '<p class="muted">Nothing logged yet.</p>') + '</div>';
      const tk = Object.keys(L.trend).sort((a, b) => L.trend[b].pts.length - L.trend[a].pts.length).slice(0, 6);
      h += '<div class="eyebrow">Main lifts · estimated strength</div><div class="stack" id="ckTrend">' + (tk.length ? tk.map(k => { const tr = L.trend[k];
        return '<div class="ckrow"><span><b>' + esc(EX[k].name) + '</b><span class="tiny muted">' + tr.now + ' lb est. 1-rep max' + (tr.pts.length > 1 ? ' · ' + (tr.pct >= 0 ? '+' : '') + tr.pct + '% over 3 weeks' : '') + (tr.stall ? ' · flat lately' : '') + (L.pattern[k] ? ' · ' + PATTERN_WORD[(fix.pattern && fix.pattern[k]) || L.pattern[k].p] : '') + '</span></span>' + coachSpark(tr.pts) + '</div>'; }).join('') : '<p class="muted">No weighted sets yet.</p>') + '</div>';
      h += '<div class="eyebrow">Weekly hard sets per muscle · 4-week average</div><div class="ckmus" id="ckMus">' + Object.keys(MUS_TARGET).map(m => { const v = L.mus[m] || 0, t = MUS_TARGET[m];
        return '<div class="ckm' + (L.weak.includes(m) ? ' weak' : '') + '"><span>' + MUS_NAME[m] + '</span><div class="bar"><i style="width:' + Math.round(clamp(v / t, 0, 1) * 100) + '%"></i></div><span class="num tiny">' + v + ' / ' + t + '</span></div>'; }).join('') + '</div>';
      if (L.balance) h += '<p class="tiny muted" id="ckBal">Push ' + L.balance.push + ' · pull ' + L.balance.pull + ' sets a week; upper ' + L.balance.upper + ' · lower ' + L.balance.lower + '.</p>';
      h += '<div class="eyebrow">Weak spots</div><p id="ckWeak">' + (L.weak.length ? L.weak.map(m => MUS_NAME[m]).join(', ') + '. Exercises for ' + (L.weak.length > 1 ? 'these' : 'it') + ' move earlier in a session.' : 'None right now.') + '</p>';
      h += '<div class="eyebrow">Busy machines</div><div class="stack" id="ckBusy">' + (L.busy.length ? L.busy.map(b => '<div class="ckrow"><span><b>' + esc(EX[b.key].name) + '</b><span class="tiny muted">Taken ' + b.n + ' times around ' + hourWord(b.hour) + '</span></span><button type="button" class="small" data-a="ck-busy" data-k="' + b.key + '">Not true</button></div>').join('') : '<p class="muted">None found taken twice yet. Tap Taken in live mode when one is.</p>') + '</div>';
      const out = Object.keys(L.out); if (out.length) h += '<div class="eyebrow">Left out for now</div><p id="ckOut">' + out.map(k => esc(EX[k].name) + ' until ' + nice(L.out[k])).join(' · ') + '</p>';
      h += '<p class="tiny muted">Sets: ' + L.reps.inrange + ' in range, ' + L.reps.above + ' above, ' + L.reps.below + ' below.' + (L.len ? ' Lifting takes about ' + L.len + ' min.' : '') + '</p>';
    } else {
      const by = L.actsBy, ks = Object.keys(by).sort((a, b) => by[b].n - by[a].n).slice(0, 8);
      h += '<div class="eyebrow">What you do</div><div class="stack" id="ckActs">' + (ks.length ? ks.map(k => '<div class="ckrow"><span><b>' + esc(by[k].name) + '</b><span class="tiny muted">' + by[k].n + ' time' + (by[k].n === 1 ? '' : 's') + ' · usually ' + Math.round(by[k].min / by[k].n) + ' min' + (by[k].good ? ' · felt good ' + by[k].good + '×' : '') + '</span></span></div>').join('') : '<p class="muted">Nothing logged yet.</p>') + '</div>';
    }
    const nx = coachNext(pid, todayIso());
    h += '<div class="eyebrow">Next two workouts</div><div class="stack" id="ckNext">' + nx.map(w => '<div class="cknext"><b>' + w.n + '. ' + esc(w.name) + '</b>' + (w.optional ? '<p class="tiny" data-optional="' + w.optional.key + '">Optional: ' + esc(w.optional.name) + ' · ' + esc(w.optional.tag) + '</p>' : '') + (w.list.length ? '<ul>' + w.list.map(x => '<li' + (x.addon ? ' class="addon"' : '') + '><b>' + (x.addon ? 'Extra: ' : '') + esc(x.name) + '</b> ' + esc(x.sets.map(s => (s.w != null ? s.w + '×' : '') + s.r).join(' · ')) + '<span class="tiny muted">' + esc(x.why.join(' ')) + '</span></li>').join('') + '</ul>' : '<p class="tiny muted">' + esc((w.why || []).join(' ')) + '</p>') + '</div>').join('') + '</div>';
    return h + '<p class="tiny muted">Worked out from your own log each time you open this. Corrections are saved on your profile and win over what was learned.</p><div class="row"><button type="button" class="small" data-a="ov-close">Close</button></div></div>';
  }
};
ACT['coach-know'] = () => openOv({ type: 'coachknow' });
const coachFixSave = async patch => { const pid = me(), cur = fixOf(pid), next = Object.assign({}, cur); Object.keys(patch).forEach(k => { next[k] = Object.assign({}, cur[k], patch[k]); }); if (JSON.stringify(next) === JSON.stringify(cur)) return; /* the choice already stands: nothing to write */ if (await saveProfile(pid, { coachFix: next })) renderOv(); };
ACT['ck-eq'] = el => coachFixSave({ eq: { [el.dataset.m]: el.dataset.v } });
ACT['ck-busy'] = el => coachFixSave({ busy: { [el.dataset.k]: false } });
