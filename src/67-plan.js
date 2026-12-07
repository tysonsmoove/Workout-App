/* ---------- 67-plan.js: tomorrow, the week, shared plans, cheers, patterns, the Sunday note ---------- */
// Plans, cheers and notes never change points, goals or badges: nothing in 30-score.js reads them. A plan is one
// small document per person per day (profiles/<pid>/plans/<date>), a cheer is one document (cheers/<id>), and the
// coach note is one document per person per week (profiles/<pid>/notes/<monday>). All are written only on a tap.
const hourNow = () => Number(tzHour.format(new Date())) % 24;
const isEvening = () => hourNow() >= 17;
const DAYS_LONG = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
const listAnd = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

/* --- a plan for a day --- */
const PLAN_PROGRAM = [['lift', icon('lift'), 'Lift'], ['express', icon('express'), 'Express'], ['cardio', icon('cardio'), 'Cardio'], ['recovery', icon('recovery'), 'Recovery'], ['rest', icon('rest'), 'Rest'], ['long', icon('work'), 'Long work day']];
const PLAN_CHOICE = [['good', icon('cardio'), 'Cardio + machines'], ['low', icon('low'), 'Easy and short'], ['sore', icon('stretch'), 'Stretch + heat'], ['rest', icon('rest'), 'Rest'], ['long', icon('work'), 'Long day']];
const planChips = pid => P(pid).plan === 'program' ? PLAN_PROGRAM : PLAN_CHOICE;
const planOn = (pid, date) => { const p = state.data[pid].plans[date]; return p && planChips(pid).some(c => c[0] === p.plan) ? p : null; };
// A day's plan as the person sees it: the plan they saved, or else what this week's coach note put on that day (shown, not yet saved).
const notePlanOn = (pid, date) => { const n = noteOf(pid, weekStart(date)), c = n && n.plan ? n.plan[date] : null; return c ? { v: 1, date, plan: c, by: 'note', unsaved: true } : null; };
const planFor = (pid, date) => planOn(pid, date) || notePlanOn(pid, date);
const TOGETHER = ['hptrack', 'hppool', 'hpswim', 'hpcourt']; // a track walk, the pool, a court game: things two people can do at once
// what a chip can be made of: [activity key, label]
function planOpts(pid, chip) {
  const hp = atHealthplex(pid);
  if (P(pid).plan === 'program') return chip === 'cardio' ? cardioOptions(pid).concat(hp ? [['hpcourt', 'Court game']] : []) : chip === 'recovery' && hp ? [['hptrack', 'Track'], ['hppool', 'Therapy pool']] : [];
  return !hp ? [] : chip === 'good' ? [['hptrack', 'Track walk'], ['hpbike', 'Bike'], ['hpcourt', 'Court game']] : chip === 'low' ? [['hppool', 'Therapy pool'], ['hpbike', 'Bike'], ['hpswim', 'Lap swim']] : [];
}
const planAct = (pid, p) => { const o = planOpts(pid, p.plan); return o.some(x => x[0] === p.act) ? p.act : o.length ? o[0][0] : null; };
// Which lift a planned lift day would be: the rotation moves on once for every lift planned between tomorrow and that day.
function planLiftKind(pid, date) {
  const t = todayIso(), lift = d => { const p = planOn(pid, d); return !!p && (p.plan === 'lift' || p.plan === 'express'); }; let k = nextDayKey(date <= t ? date : addDays(t, 1), pid);
  if (date > t && lift(t) && !dayInfo(pid, t).logged && !isEvening()) k = nextAfter(k, pid); // today's own lift, still to come
  for (let d = addDays(t, 1); d < date; d = addDays(d, 1)) if (lift(d)) k = nextAfter(k, pid);
  return k;
}
const COURT = 'Pickleball, racquetball or tennis';
// a plan in words: what it is, and about how long
function planText(pid, p, date) {
  const act = planAct(pid, p), lab = (planOpts(pid, p.plan).find(x => x[0] === act) || [])[1] || '', court = act === 'hpcourt';
  if (P(pid).plan === 'program') { const day = DAYS[planLiftKind(pid, date)].name;
    return p.plan === 'lift' ? { title: day, time: 'about 45 min' } : p.plan === 'express' ? { title: 'Express ' + day, time: 'about 25 min' }
      : p.plan === 'cardio' ? { title: court ? COURT : lab || 'Easy cardio', time: court ? 'about 30 min' : '20 to 30 min' } : p.plan === 'recovery' ? { title: 'Recovery' + (lab ? ': ' + lab.toLowerCase() + ', stretch, heat' : ''), time: 'about 25 min' }
      : p.plan === 'rest' ? { title: 'Rest day', time: '' } : { title: 'Long work day', time: 'Express ' + day + ', about 25 min, or 20 easy minutes' }; }
  const hp = atHealthplex(pid); // away from the Healthplex there are no machines and no sauna to name
  return p.plan === 'good' ? (court ? { title: COURT, time: 'about 30 min' } : hp ? { title: (lab || 'Easy cardio') + ', then the machines', time: 'about 25 min' } : { title: 'An active day', time: 'anything on your list' }) : p.plan === 'low' ? { title: lab || 'Easy and short', time: 'about 15 min' }
    : p.plan === 'sore' ? { title: hp ? 'Stretch, then heat' : 'A gentle stretch', time: hp ? 'about 20 min' : 'about 10 min' } : p.plan === 'rest' ? { title: 'Rest day', time: '' } : { title: 'Long day', time: 'easy and short, about 15 min' };
}
const lower1 = s => /^[A-Z][a-z]/.test(s) && !/^(Full Body|Push|Pull|Legs|Express)/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
const WHEN = { am: 'morning', pm: 'evening' };
const whenOf = p => p && (p.when === 'am' || p.when === 'pm') ? p.when : '';
const together = (pid, date) => { const o = otherPid(pid), a = planOn(pid, date), b = planOn(o, date); return !!(a && b && a.with === o && b.with === pid && TOGETHER.includes(planAct(pid, a)) && planAct(pid, a) === planAct(o, b) && whenOf(a) === whenOf(b)); };
const planShort = (pid, p, date) => lower1(planText(pid, p, date).title) + (whenOf(p) ? ', ' + WHEN[whenOf(p)] : '');
// the plan a day starts from when nothing was chosen: the next lift, or the check-in's own suggestion
const planDefault = (pid, date) => ({ plan: P(pid).plan === 'program' ? 'lift' : checkinSuggest(pid, date).choice });
async function savePlan(pid, date, patch) { // patch: fields to set (null removes one); a null patch removes the plan
  const cur = planOn(pid, date);
  if (!patch) return cur ? write(PATH.plan(pid, date), null) : true;
  const doc = Object.assign({ v: 1, date }, cur, patch, { at: new Date().toISOString() });
  Object.keys(doc).forEach(k => { if (doc[k] == null || doc[k] === '') delete doc[k]; });
  return write(PATH.plan(pid, date), doc);
}
const planDateOk = date => validIso(date) && date >= todayIso() && date <= addDays(todayIso(), 14);
const planRedraw = sel => render(sel); // render() redraws an open plan sheet with the page
ACT['dayplan-set'] = async el => { const pid = me(), date = el.dataset.day, v = el.dataset.v, cur = planOn(pid, date); if (!planDateOk(date) || !planChips(pid).some(c => c[0] === v)) return;
  if (await savePlan(pid, date, cur && cur.plan === v ? null : { plan: v, act: null, with: null, by: null })) planRedraw('[data-a="dayplan-set"][data-day="' + date + '"][data-v="' + v + '"]'); }; // a second tap on the chosen chip takes the plan away
ACT['dayplan-act'] = async el => { const pid = me(), date = el.dataset.day, cur = planOn(pid, date), v = el.dataset.v; if (!cur || !planDateOk(date) || !planOpts(pid, cur.plan).some(o => o[0] === v)) return;
  if (await savePlan(pid, date, { act: v, with: null })) planRedraw('[data-a="dayplan-act"][data-day="' + date + '"][data-v="' + v + '"]'); };
ACT['dayplan-when'] = async el => { const pid = me(), date = el.dataset.day, cur = planOn(pid, date), v = el.dataset.v; if (!cur || !planDateOk(date) || (v !== 'am' && v !== 'pm')) return;
  if (await savePlan(pid, date, { when: cur.when === v ? null : v })) planRedraw('[data-a="dayplan-when"][data-day="' + date + '"][data-v="' + v + '"]'); };
// Join: the same thing, at the same time, for you; both plans are tagged with the other person.
ACT['dayplan-join'] = async el => {
  const pid = me(), o = otherPid(pid), date = el.dataset.day, op = planOn(o, date); if (!op || !planDateOk(date)) return;
  const act = planAct(o, op); if (!TOGETHER.includes(act)) return;
  const program = P(pid).plan === 'program', chip = program ? (act === 'hppool' ? 'recovery' : 'cardio') : act === 'hptrack' || act === 'hpcourt' ? 'good' : 'low';
  if (!planOpts(pid, chip).some(x => x[0] === act)) { toast('That one needs the Healthplex as your gym.'); return; }
  if (!(await savePlan(pid, date, { plan: chip, act, when: whenOf(op) || null, with: o, by: null }))) return;
  const now = planOn(o, date); // their plan as it is now: it may have changed while yours was being saved
  if (!now || planAct(o, now) !== act || whenOf(now) !== whenOf(op)) { await savePlan(pid, date, { with: null }); planRedraw('#tmrOther'); toast(P(o).name + ' just changed that plan. Have another look.', 3400); return; }
  if (!(await write(PATH.plan(o, date), Object.assign({}, now, { act, with: pid })))) { await savePlan(pid, date, { with: null }); planRedraw('#tmrOther'); return; } // their plan keeps its own time stamp
  planRedraw('#tmrOther'); toast('Planned together with ' + P(o).name + '.');
};
// the chips for one day: what, made of what, and when
function planEditHTML(pid, date, inSheet) {
  const cur = planOn(pid, date), opts = cur ? planOpts(pid, cur.plan) : [], act = cur ? planAct(pid, cur) : null, at = 'data-day="' + date + '"';
  // on the page: one row that opens the plan sheet (Version 26: no wall of chips)
  if (!inSheet) { const tx = planText(pid, cur || planDefault(pid, date), date), c = cur ? planChips(pid).find(x => x[0] === cur.plan) : null;
    return '<button type="button" class="lrow planpick" data-a="dayplan-open" ' + at + ' id="planRow-' + date + '"><span class="lr-i" aria-hidden="true">' + (c ? c[1] : icon('plan')) + '</span><span class="lr-t">Plan: ' + esc(cur ? tx.title : 'Not planned') + '</span><span class="chev" aria-hidden="true"></span></button>'; }
  // in the sheet: a list with icons and a check on the current one, what it is made of, and Morning / Evening
  return '<div class="card list planlist" data-planchips="' + date + '" role="group" aria-label="Plan for ' + nice(date) + '">' + planChips(pid).map(c => { const on = !!(cur && cur.plan === c[0]);
      return '<button type="button" class="lrow' + (on ? ' on' : '') + '" data-a="dayplan-set" ' + at + ' data-v="' + c[0] + '" aria-pressed="' + on + '"><span class="lr-i" aria-hidden="true">' + c[1] + '</span><span class="lr-t">' + c[2] + '</span>' + (on ? '<span class="lr-ok" aria-hidden="true">' + icon('check') + '</span>' : '') + '</button>'; }).join('') + '</div>' +
    (opts.length ? '<div class="eyebrow">Made of</div><div class="' + (opts.length > 4 ? 'card list' : 'seg') + ' planopts" data-planopts="' + date + '" role="group" aria-label="Made of">' + opts.map(o => '<button type="button" data-a="dayplan-act" ' + at + ' data-v="' + o[0] + '" class="' + (opts.length > 4 ? 'lrow ' : '') + (act === o[0] ? 'on' : '') + '" aria-pressed="' + (act === o[0]) + '">' + (opts.length > 4 ? '<span class="lr-t">' + o[1] + '</span>' + (act === o[0] ? '<span class="lr-ok" aria-hidden="true">' + icon('check') + '</span>' : '') : o[1]) + '</button>').join('') + '</div>' : '') +
    (cur && cur.plan !== 'rest' ? '<div class="seg planwhen" data-planwhen="' + date + '" role="group" aria-label="When">' + Object.keys(WHEN).map(w => '<button type="button" data-a="dayplan-when" ' + at + ' data-v="' + w + '" class="' + (whenOf(cur) === w ? 'on' : '') + '" aria-pressed="' + (whenOf(cur) === w) + '">' + (w === 'am' ? 'Morning' : 'Evening') + '</button>').join('') + '</div>' : '');
}
// the other person's plan for that day, in one line, with Join where it is something two can do
function otherPlanHTML(pid, date, id) {
  const o = otherPid(pid), op = planOn(o, date); if (!op) return '';
  const tog = together(pid, date), can = !tog && TOGETHER.includes(planAct(o, op)) && atHealthplex(pid);
  return '<div class="row between tmr-other" id="' + id + '"><span><b>' + esc(P(o).name) + ':</b> ' + esc(planShort(o, op, date)) + (tog ? ' <span class="chip good" data-together>together</span>' : '') + '</span>' +
    (can ? '<button type="button" class="small" id="' + id + 'Join" data-a="dayplan-join" data-day="' + date + '">Join</button>' : '') + '</div>';
}
function morningLine(pid, date, p) {
  const wk = isWeekend(date), hp = atHealthplex(pid), program = P(pid).plan === 'program', rest = !!(p && p.plan === 'rest'), bits = [];
  if (whenOf(p) === 'pm') { if (hp) bits.push('Healthplex open until ' + (wk ? '8' : '10') + ' p.m.'); }
  else { if (hp && !rest) bits.push('Healthplex opens ' + (wk ? '7:00' : '5:15')); if (program) bits.push('up at ' + (wk || rest ? '6:30' : '6:00')); }
  if (program) bits.push('lights out by ' + clockShort(lightsOut(pid)) + ' for ' + goalText(pid));
  return bits.join(' · ');
}

/* --- the night-before checklist: the list is on the profile, the ticks stay on this phone for one day --- */
const NIGHT_DEFAULT = { program: ['Gym bag packed', 'Lock for the locker', 'Shoes', 'Water bottle', 'Pre-workout', 'Fitness+ warm-up picked', 'Lights out by 10:30'], choice: ['Gym bag', 'Lock', 'Water bottle', 'Shoes'] };
const nightClean = a => (Array.isArray(a) ? a : []).map(x => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, 40)).filter((x, i, all) => x && all.indexOf(x) === i).slice(0, 12);
const nightList = pid => { const l = nightClean(P(pid).night); return l.length ? l : NIGHT_DEFAULT[P(pid).plan === 'program' ? 'program' : 'choice']; };
const nightTicks = pid => { const x = lsGet('ml.night', {})[pid]; return x && x.d === todayIso() && Array.isArray(x.on) ? x.on : []; };
function nightHTML(pid) {
  const on = nightTicks(pid), list = nightList(pid);
  return '<div class="stack night" id="night"><div class="row between"><span class="eyebrow">Tonight</span><button type="button" class="quiet" id="nightEdit" data-a="night-edit">Edit list</button></div><div class="nlist" id="nightList">' +
    list.map(x => '<button type="button" class="ntick' + (on.includes(x) ? ' on' : '') + '" data-a="night-tick" data-k="' + esc(x) + '" role="checkbox" aria-checked="' + on.includes(x) + '"><span class="nbox" aria-hidden="true">' + (on.includes(x) ? '✓' : '') + '</span><span>' + esc(x) + '</span></button>').join('') + '</div>' +
    (atHealthplex(pid) ? '<p class="tiny muted" id="nightTowels">Towels are provided at the Healthplex.</p>' : '') + '</div>';
}
ACT['night-tick'] = el => { const pid = me(), all = lsGet('ml.night', {}), on = nightTicks(pid).slice(), k = el.dataset.k, i = on.indexOf(k);
  if (i >= 0) on.splice(i, 1); else on.push(k); all[pid] = { d: todayIso(), on }; lsSet('ml.night', all);
  render(); const b = Array.from(document.querySelectorAll('[data-a="night-tick"]')).find(x => x.dataset.k === k); if (b) b.focus({ preventScroll: true }); };
OV.night = { html: o => '<div class="ov" role="dialog" aria-modal="true" aria-label="Night-before list">' + ovHead('Night-before list', 'One thing per line. Ticks start fresh every day') +
  '<textarea id="nightText" data-ovf="text" rows="9" aria-label="The list, one thing per line">' + esc(o.text) + '</textarea>' +
  '<div class="row"><button type="button" class="primary" id="nightSave" data-a="night-save">Save List</button><button type="button" class="small" id="nightReset" data-a="night-reset">Use the starting list</button></div></div>' };
ACT['night-edit'] = () => openOv({ type: 'night', text: nightList(me()).join('\n') });
ACT['night-save'] = async () => { const o = state.ov; if (!o || o.type !== 'night') return; const list = nightClean(String(o.text || '').split('\n'));
  if (!list.length) { toast('Write at least one thing, or use the starting list.'); return; }
  if (await saveProfile(me(), { night: list })) { closeOv(); render('#nightEdit'); toast('List saved.'); } };
ACT['night-reset'] = async () => { if (await saveProfile(me(), { night: null })) { closeOv(); render('#nightEdit'); toast('Back to the starting list.'); } };

/* --- the Tomorrow section of the Today card: open after 5 p.m., one line before --- */
function tomorrowHTML(pid) {
  const d = addDays(todayIso(), 1), saved = planOn(pid, d), p = planFor(pid, d), eff = p || planDefault(pid, d), tx = planText(pid, eff, d), line = tx.title + (tx.time ? ' · ' + tx.time : ''), m = morningLine(pid, d, p);
  const body = '<p id="tmrPlan"><b>' + esc(line) + '</b> <span class="chip' + (p ? ' accent' : '') + '" id="tmrState">' + (saved ? (together(pid, d) ? 'planned together' : 'planned') : p ? 'from your coach note' : 'not planned yet') + '</span></p>' +
    (m ? '<p class="tiny muted" id="tmrMorning">' + esc(m) + '</p>' : '') + planEditHTML(pid, d) + otherPlanHTML(pid, d, 'tmrOther') + nightHTML(pid);
  return isEvening() ? '<div class="stack tmr" id="tomorrow" data-open="1"><div class="eyebrow" id="tmrHead">Tomorrow · ' + nice(d) + '</div>' + body + '</div>'
    : '<details class="plain tmr" id="tomorrow" data-dk="tomorrow"><summary><span id="tmrLine">Tomorrow · ' + esc(line) + '</span></summary><div class="stack" style="margin-top:8px">' + body + '</div></details>';
}
// The check-in's starting choice: the plan made for this day, or the usual suggestion. A long day never starts on a full lift.
function ciFrom(pid, date) {
  const base = sleepNudge(pid, date, checkinSuggest(pid, date)), p = planFor(pid, date); if (!p) return base;
  const program = P(pid).plan === 'program', tx = planText(pid, p, date), act = planAct(pid, p);
  let choice = program ? { lift: 'strong', express: 'short', cardio: 'tired', recovery: 'sore', rest: 'rest' }[p.plan] : p.plan, why = tx.title + (tx.time ? ', ' + tx.time : '') + '.';
  if (p.plan === 'long') {
    choice = base.choice === 'sore' ? 'sore' : program ? (base.choice === 'tired' ? 'tired' : 'short') : 'low';
    why = program ? (choice === 'short' ? 'Long work day: Express, about 25 min.' : 'Long work day: keep it short and easy.') : 'Long day: keep it easy and short.';
  } else if (act === 'hpcourt') why = COURT + (together(pid, date) ? ' together' : '') + '. Log it under "Class or game".';
  else if (together(pid, date)) why = tx.title + ' with ' + P(otherPid(pid)).name + '.';
  const at = typeof p.at === 'string' ? new Date(p.at) : null, night = !!at && !isNaN(at) && tzFmt.format(at) < date;
  if (sleepNudge(pid, date, { choice, why }).choice !== choice) return sleepNudge(pid, date, { choice, why }); // a short night outranks last night's plan for the full lift
  return { choice, why, tag: p.unsaved ? 'Coach note' : night ? 'Planned last night' : 'Planned', planned: true, opt: act };
}

/* --- this week: seven days, and what is left of the goal --- */
function weekMath(pid) {
  const t = todayIso(), ws = weekStart(t), f = weekFacts(pid, ws), sc = scoreFacts(f), program = f.plan === 'program';
  const liftLeft = program ? Math.max(0, f.liftGoal - sc.lifts) : 0, activeLeft = Math.max(0, f.goal - sc.active), extra = Math.max(0, activeLeft - liftLeft);
  const left = f.days.filter(d => d.date >= t), canActive = left.filter(d => !d.active).length, canLift = left.filter(d => !d.lift).length, cant = activeLeft > canActive || liftLeft > canLift;
  const open = left.filter(d => !dayInfo(pid, d.date).logged && !planOn(pid, d.date) && !(typeof dayWorkout === 'function' && dayWorkout(pid, d.date))).map(d => d.date), n = (k, w) => k + ' ' + w + (k === 1 ? '' : 's');
  const need = listAnd([liftLeft ? n(liftLeft, 'lift') : '', extra ? n(extra, 'active day') : ''].filter(Boolean));
  let text;
  if (!activeLeft && !liftLeft) text = 'This week\'s goal is met: ' + n(sc.active, 'active day') + (program ? ' and ' + n(sc.lifts, 'lift') : '') + '.';
  else if (cant) text = 'This week\'s goal can\'t be reached any more: ' + need + ' to go, ' + n(Math.max(canActive, 0), 'day') + ' left. ' + teamPointer(coach(pid));
  else text = need + ' to go · ' + (open.length ? listAnd(open.map(d => DOW[dow(d)])) + (open.length === 1 ? ' is' : ' are') + ' open' : 'every day left has a plan');
  return { text, cant, met: !activeLeft && !liftLeft, liftLeft, activeLeft, extra, open, goal: f.goal, liftGoal: program ? f.liftGoal : 0, active: sc.active, lifts: sc.lifts };
}
function weekStripHTML(pid) {
  const t = todayIso(), ws = weekStart(t), m = weekMath(pid);
  let h = '<section class="card stack" id="weekPlan"><div class="row between"><h3>This week</h3><span class="tiny muted">plans never change points</span></div><p id="weekMath"' + (m.cant ? ' class="banner"' : '') + '>' + esc(m.text) + '</p><div class="wkstrip" id="weekStrip">';
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i), di = dayInfo(pid, d), p = planOn(pid, d), past = d < t, st = di.logged ? 'done' : p && !past ? 'planned' : 'open';
    const label = st === 'done' ? dayWhat(pid, d) : st === 'planned' ? planShort(pid, p, d) : past ? 'Nothing' : 'Open', ic = st === 'done' ? (di.rest ? icon('rest') : icon('check')) : st === 'planned' ? (planChips(pid).find(c => c[0] === p.plan) || [])[1] : past ? '–' : '○';
    h += '<button type="button" class="wkday ' + st + (d === t ? ' today' : '') + '" data-a="dayplan-open" data-day="' + d + '" data-st="' + st + '"' + (past || st === 'done' ? ' disabled' : '') + ' aria-label="' + nice(d) + ': ' + (st === 'done' ? 'done, ' : st === 'planned' ? 'planned, ' : '') + esc(label) + (together(pid, d) ? ', together' : '') + '">' +
      '<span class="wd">' + DOW[dow(d)] + '</span><span class="wi" aria-hidden="true">' + ic + '</span><span class="wl">' + esc(label) + '</span></button>';
  }
  return h + '</div><p class="tiny muted">Tap today or a day ahead to plan it. Done days show what was logged.</p></section>';
}
OV.plan = { html: o => { const pid = me(), d = o.date, p = planOn(pid, d), tx = planText(pid, p || planDefault(pid, d), d);
  return '<div class="ov" role="dialog" aria-modal="true" aria-label="Plan for ' + nice(d) + '" id="planSheet">' + ovHead('Plan for ' + (d === todayIso() ? 'today' : nice(d)), 'A plan never changes points') +
    '<p id="planNow"><b>' + esc(tx.title + (tx.time ? ' · ' + tx.time : '')) + '</b> <span class="chip' + (p ? ' accent' : '') + '">' + (p ? 'planned' : 'not planned yet') + '</span></p>' + planEditHTML(pid, d, true) + otherPlanHTML(pid, d, 'planOther') +
    '<div class="row"><button type="button" class="primary" data-a="ov-close">Done</button></div></div>'; } };
ACT['dayplan-open'] = el => { if (planDateOk(el.dataset.day)) openOv({ type: 'plan', date: el.dataset.day }); };

/* --- cheers --- */
const cheerId = (from, date, item) => (from + '_' + date + '_' + item).replace(/[^A-Za-z0-9_\-.~:@+]/g, '-').slice(0, 120);
// what a person logged on a day, as things that can be cheered
function dayItems(pid, date) {
  const rec = state.data[pid].sessions[date]; if (!rec) return [];
  const n = normalize(rec), out = [];
  if (n.kind === 'strength') out.push({ id: 'prog', icon: icon('lift'), name: n.day ? DAYS[n.day].name : 'Lift', what: (n.day ? DAYS[n.day].name + ' ' : '') + 'lift', sum: liftRowSum(n) });
  else if (n.kind === 'cardio') out.push({ id: 'prog', icon: icon('cardio'), name: 'Treadmill', what: 'treadmill workout', sum: n.tm.minutes + ' min' });
  n.acts.forEach(a => out.push({ id: a.id, icon: actIcon(a), name: actName(a), what: actName(a).toLowerCase(), sum: a.min + ' min' + (a.mv === false ? ' · recovery' : '') }));
  return out;
}
ACT.cheer = async el => {
  const from = me(), to = otherPid(from), date = el.dataset.day, item = el.dataset.item, id = cheerId(from, date, item), sel = '[data-a="cheer"][data-item="' + (window.CSS && CSS.escape ? CSS.escape(item) : String(item).replace(/["\\]/g, '')) + '"]';
  if (state.cheers[id]) { if (await write('cheers/' + id, null)) { render(sel); toast('Cheer taken back.'); } return; }
  const it = dayItems(to, date).find(x => x.id === item); if (!it || !validIso(date)) return;
  if (await write('cheers/' + id, { v: 1, from, to, date, item, what: it.what, at: new Date().toISOString() })) { render(sel); toast('Cheer sent to ' + P(to).name + '.'); }
};
// "Jacquie today": what the other person logged today, each with a cheer button
function otherTodayHTML(pid, id) {
  const o = otherPid(pid), t = todayIso(), items = dayItems(o, t);
  return '<section class="card stack othertoday" id="' + id + '"><div class="eyebrow">' + esc(P(o).name) + ' today</div>' + (items.length ? items.map(it => { const on = !!state.cheers[cheerId(pid, t, it.id)];
    return '<div class="row between orow" data-oitem="' + esc(it.id) + '"><span><span aria-hidden="true">' + it.icon + '</span> <b>' + esc(it.name) + '</b> <span class="tiny muted">' + esc(it.sum) + '</span></span><button type="button" class="small cheerbtn' + (on ? ' on' : '') + '" data-a="cheer" data-day="' + t + '" data-item="' + esc(it.id) + '" aria-pressed="' + on + '">' + (on ? '👏 Cheered · take back' : '👏 Cheer') + '</button></div>'; }).join('')
    : '<p class="tiny muted" data-none>Nothing logged yet today.</p>') + '</section>';
}
// Cheers for me that this phone has not shown before. They stay on screen for this visit, then they are gone.
const cheerVisit = {};
function cheerNews(pid) {
  const seen = lsGet('ml.cheersSeen', {})[pid] || [], from = addDays(todayIso(), -2);
  return Object.keys(state.cheers).map(id => Object.assign({ id }, state.cheers[id])).filter(c => c.to === pid && c.from === otherPid(pid) && validIso(c.date) && c.date >= from && (cheerVisit[pid + c.id] || !seen.includes(c.id))).sort((a, b) => String(a.at || '') < String(b.at || '') ? -1 : 1);
}
function cheerLinesHTML(pid) {
  if (!state.pid) return ''; // nobody chosen on this phone yet: nothing to show, nothing to remember
  const all = cheerNews(pid), news = all.slice(-3); if (!all.length) return '';
  all.forEach(c => { cheerVisit[pid + c.id] = 1; });
  setTimeout(() => { const mem = lsGet('ml.cheersSeen', {}), seen = mem[pid] || [], add = all.map(c => c.id).filter(id => !seen.includes(id)); if (add.length) { mem[pid] = seen.concat(add).slice(-200); lsSet('ml.cheersSeen', mem); } }, 0); // remembered on this phone only
  return '<div class="cheernews" id="cheerNews">' + news.map(c => '<p class="cheerline" data-cheer="' + esc(c.id) + '"><span aria-hidden="true">👏</span> ' + esc(P(c.from).name) + ' cheered your ' + esc(c.what || 'workout') + (c.date !== todayIso() ? ' <span class="muted">· ' + nice(c.date) + '</span>' : '') + '</p>').join('') + '</div>';
}

/* --- your patterns: read from your own logs, shown only when there is enough of them --- */
const MAIN_LIFTS = ['squat', 'dbbench', 'latpull', 'dbrdl', 'inclinedb', 'seatedrow', 'chestpress', 'legpress', 'shoulderpress', 'dbshoulder'];
function patternsFor(pid) {
  return cached('pat:' + pid, () => {
    const t = todayIso(), cur = weekStart(t), recs = recordsOf(pid).filter(r => r.n.kind !== 'empty'), out = [];
    if (!recs.length || toUTC(t) - toUTC(recs[0].date) < 28 * 86400000) return out; // under 4 weeks of history: nothing
    const first = recs[0].date === weekStart(recs[0].date) ? recs[0].date : addDays(weekStart(recs[0].date), 7), weeks = [];
    for (let i = 8; i >= 1; i--) { const ws = addDays(cur, -7 * i); if (ws >= first) weeks.push(ws); } // whole weeks only, the last 8 at most
    if (weeks.length < 4) return out;
    const cnt = [0, 0, 0, 0, 0, 0, 0]; weeks.forEach(ws => { for (let i = 0; i < 7; i++) if (dayInfo(pid, addDays(ws, i)).active) cnt[i]++; });
    const mx = Math.max.apply(null, cnt), mn = Math.min.apply(null, cnt);
    if (mx > mn && mx >= 2) out.push({ id: 'days', text: 'Most reliable day: ' + DAYS_LONG[cnt.indexOf(mx)] + ', ' + mx + ' of the last ' + weeks.length + ' weeks. Least: ' + DAYS_LONG[cnt.lastIndexOf(mn)] + ', ' + mn + ' of ' + weeks.length + '.', most: cnt.indexOf(mx), least: cnt.lastIndexOf(mn), counts: cnt, weeks: weeks.length });
    const picks = recs.filter(r => r.date >= weeks[0] && r.date < cur && CHECKIN_WORDS[r.rec.checkin] && r.rec.checkin !== 'extra'), by = {}, byDay = {};
    picks.forEach(r => { const c = r.rec.checkin, k = c + ':' + ((dow(r.date) + 6) % 7); by[c] = (by[c] || 0) + 1; byDay[k] = (byDay[k] || 0) + 1; });
    const rank = (o, skip) => Object.keys(o).filter(k => !skip || !skip(k)).sort((a, b) => o[b] - o[a] || (a < b ? -1 : 1))[0], top = rank(by);
    if (picks.length >= 4 && top) {
      const pair = rank(byDay, k => k.split(':')[0] === top || byDay[k] < 3); // a pick that owns one weekday says more than the overall favourite
      if (pair) out.push({ id: 'pick', text: 'You pick "' + ciLabel(pid, pair.split(':')[0]) + '" most on ' + DAYS_LONG[Number(pair.split(':')[1])] + ': ' + byDay[pair] + ' of the last ' + weeks.length + '.', pick: pair.split(':')[0], day: Number(pair.split(':')[1]), n: byDay[pair] });
      else out.push({ id: 'pick', text: 'Your usual check-in: "' + ciLabel(pid, top) + '", ' + by[top] + ' of ' + picks.length + '.', pick: top, n: by[top], of: picks.length });
    }
    const since = addDays(t, -42);
    for (const k of MAIN_LIFTS) { // one main lift over the last six weeks, deload sessions left out
      const s = recs.filter(r => r.date >= since && !r.rec.deload && r.n.ex[k] && r.n.ex[k].w != null); if (s.length < 3 || toUTC(s[s.length - 1].date) - toUTC(s[0].date) < 21 * 86400000) continue;
      const a = s[0].n.ex[k].w, b = s[s.length - 1].n.ex[k].w, unit = ' lb' + (EX[k].per ? ' per hand' : '');
      out.push({ id: 'lift', text: EX[k].name + ': ' + (a === b ? 'steady at ' + b + unit : a + ' → ' + b + unit) + ' since ' + shortDate(s[0].date) + '.', k, from: a, to: b, since: s[0].date }); break;
    }
    const last4 = weeks.slice(-4); let logged = 0, inRange = 0;
    last4.forEach(ws => weekFacts(pid, ws).days.forEach(d => { if ((foodDay(pid, d.date).items || []).length) logged++; if (d.prot >= 1) inRange++; }));
    if (logged >= 4) out.push({ id: 'protein', text: 'Protein in range ' + (Math.round(inRange / 4 * 10) / 10) + ' days a week on average, over the last 4 weeks.', avg: Math.round(inRange / 4 * 10) / 10, days: inRange });
    return out.slice(0, 4);
  });
}
function patternsHTML(pid) {
  const p = patternsFor(pid).concat(sleepPatterns(pid)); if (!p.length) return '';
  return '<section class="card stack" id="patterns"><div class="row between"><h3>Your patterns</h3><span class="tiny muted">from your own logs</span></div><ul class="rules" id="patternList">' + p.map(x => '<li data-pat="' + x.id + '">' + esc(x.text) + '</li>').join('') + '</ul></section>';
}

/* --- the Sunday coach note: written once a week by Claude from this person's own facts, on a tap --- */
// The week the note is about: from Sunday 5 p.m. the week that starts tomorrow, and all of Monday that same week.
function noteWeek() { const t = todayIso(), d = dow(t); return d === 0 ? (hourNow() >= 17 ? addDays(t, 1) : null) : d === 1 ? t : null; }
const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
function noteFacts(pid, mon) {
  const prev = addDays(mon, -7), f = weekFacts(pid, prev), sc = scoreFacts(f), program = P(pid).plan === 'program', g = mon > weekStart(todayIso()) ? liveGoals(pid) : weekGoals(pid, mon), picks = {};
  recordsOf(pid).filter(r => r.date >= prev && r.date < mon && CHECKIN_WORDS[r.rec.checkin]).forEach(r => { const l = ciLabel(pid, r.rec.checkin); picks[l] = (picks[l] || 0) + 1; });
  const days = DAY_KEYS.map((k, i) => { const d = addDays(mon, i), p = planOn(pid, d); return { key: k, date: d, plan: p ? p.plan : null, logged: dayInfo(pid, d).logged }; });
  return { name: P(pid).name, program, hp: atHealthplex(pid), prev, mon, last: { active: sc.active, goal: f.goal, lifts: sc.lifts, liftGoal: f.liftGoal, minutes: sc.minutes, protein: f.days.filter(d => d.prot >= 1).length, picks },
    next: { goal: g.goal, liftGoal: program ? g.liftGoal : 0, minMin: g.minMin, days }, chips: planChips(pid).map(c => c[0]) };
}
function notePrompt(pid, mon) {
  const x = noteFacts(pid, mon), n = (k, w) => k + ' ' + w + (k === 1 ? '' : 's'), picks = Object.keys(x.last.picks).map(l => l + ' ' + x.last.picks[l]).join(', ');
  const planned = x.next.days.filter(d => d.plan).map(d => d.key + ': ' + d.plan), open = x.next.days.filter(d => !d.plan && !d.logged).map(d => d.key);
  return 'Write a short coach note for one person\'s fitness log. Reply with JSON only.\n' +
    'Person: ' + x.name + '. Plan: ' + (x.program ? 'a lifting program, Full Body A and B, with a treadmill warm-up' : 'pick-your-own gentle activities') + '.' + (x.hp ? ' Gym: the Indianapolis Healthplex, which opens at 5:15 a.m. on weekdays and 7 a.m. on weekends.' : '') + (x.program ? ' Work starts at 9 a.m.' : '') + '\n' +
    'Last week (' + nice(x.prev) + ' to ' + nice(addDays(x.prev, 6)) + '): ' + n(x.last.active, 'active day') + ' against a goal of ' + x.last.goal + (x.program ? '; ' + n(x.last.lifts, 'lift day') + ' against a goal of ' + x.last.liftGoal : '') + '; ' + x.last.minutes + ' active minutes; protein in range on ' + n(x.last.protein, 'day') + '.' + (picks ? ' Check-in picks: ' + picks + '.' : ' No check-in picks.') + '\n' +
    'The week ahead (starts ' + nice(x.mon) + '): the goal is ' + n(x.next.goal, 'active day') + (x.program ? ' with ' + n(x.next.liftGoal, 'lift day') : '') + '. A day counts at ' + x.next.minMin + ' minutes.\n' +
    'Days already planned: ' + (planned.join(', ') || 'none') + '. Open days: ' + (open.join(', ') || 'none') + '.' + (x.next.days.some(d => d.plan === 'long') ? ' "long" marks a long work day.' : '') + '\n' +
    'Return exactly this shape: {"well": "", "fix": "", "ahead": "", "plan": {"mon": "", "tue": "", "wed": "", "thu": "", "fri": "", "sat": "", "sun": ""}}\n' +
    '- "well": one thing that went well last week. "fix": one thing to fix. "ahead": one sentence on the week ahead. Each under 140 characters.\n' +
    '- Plain, friendly words. No hype, no exclamation marks, no emoji. Use the name ' + x.name + ' once, in one line only.' + (x.hp ? ' Mention the Healthplex' + (x.program ? ' or the 9 a.m. work start' : '') + ' only where it helps.' : '') + '\n' +
    '- "plan": for every day one of ' + x.chips.filter(c => c !== 'long').map(c => '"' + c + '"').join(', ') + (x.program ? ' (lift is the full lift, express a 25-minute lift, cardio 20 to 30 easy minutes, recovery a walk, a stretch and the sauna)' : ' (good is easy cardio then the machines, low is easy and short, sore is a stretch then heat)') + '. Keep the days already planned as they are, "long" included.' + (x.program ? ' Do not put lifts on back-to-back days when it can be avoided.' : '') + ' Reach the weekly goal.\n' +
    '- Use only the facts above.';
}
const noteLine = v => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 220) : '';
// The name at most once in a note: the first use stays, later ones are taken out ("Tyson, sleep earlier" becomes "Sleep earlier").
function noteOneName(lines, name) {
  if (!name) return lines; const q = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), has = new RegExp('\\b' + q + '\\b', 'i'); let used = false;
  return lines.map(l => { let out = '', rest = String(l);
    for (;;) { const m = has.exec(rest); if (!m) { out += rest; break; }
      if (!used) { used = true; out += rest.slice(0, m.index + m[0].length); rest = rest.slice(m.index + m[0].length); continue; }
      let before = rest.slice(0, m.index), after = rest.slice(m.index + m[0].length);
      if (/^\s*[,:]\s*/.test(after) && !before.trim()) after = after.replace(/^\s*[,:]\s*/, ''); else if (/,\s*$/.test(before)) before = before.replace(/,\s*$/, ''); else after = after.replace(/^\s*,\s*/, ' ');
      out += before; rest = after; }
    out = out.replace(/\s{2,}/g, ' ').replace(/\s+([.,!?])/g, '$1').trim(); return out ? out.charAt(0).toUpperCase() + out.slice(1) : out; });
}
function noteFrom(pid, mon, data) { // what came back, checked: three lines and a chip for each day, or null
  if (!data || typeof data !== 'object') return null;
  const raw = [noteLine(data.well), noteLine(data.fix), noteLine(data.ahead)]; if (!raw[0] || !raw[1] || !raw[2]) return null;
  const once = noteOneName(raw, P(pid).name), well = once[0], fix = once[1], ahead = once[2]; if (!well || !fix || !ahead) return null;
  const chips = planChips(pid).map(c => c[0]), plan = {};
  DAY_KEYS.forEach((k, i) => { const v = data.plan && typeof data.plan[k] === 'string' ? data.plan[k].trim().toLowerCase() : ''; if (chips.includes(v)) plan[addDays(mon, i)] = v; });
  return { v: 1, ws: mon, well, fix, ahead, plan, at: new Date().toISOString() };
}
const noteOf = (pid, mon) => { const n = state.data[pid].notes[mon]; if (!n || typeof n.well !== 'string' || typeof n.fix !== 'string' || typeof n.ahead !== 'string') return null;
  const plan = {}; Object.keys(n.plan && typeof n.plan === 'object' ? n.plan : {}).forEach(d => { if (validIso(d) && typeof n.plan[d] === 'string' && planChips(pid).some(c => c[0] === n.plan[d])) plan[d] = n.plan[d]; });
  const once = noteOneName([n.well, n.fix, n.ahead], P(pid).name); // notes written before this rule are shown by it too
  return Object.assign({}, n, { well: once[0] || n.well, fix: once[1] || n.fix, ahead: once[2] || n.ahead, plan }); };
// the days of the note's plan that are still open: not planned by the person, not logged, not in the past
const noteOpen = (pid, n) => Object.keys(n.plan || {}).filter(d => validIso(d) && d >= todayIso() && !planOn(pid, d) && !dayInfo(pid, d).logged && planChips(pid).some(c => c[0] === n.plan[d]) && n.plan[d] !== 'long').sort();
function coachNoteHTML(pid) {
  const mon = noteWeek(); if (!mon) return '';
  const n = noteOf(pid, mon);
  if (!n) { if (!caps.sample) return ''; // nobody to write it: no card
    return '<div class="stack cnote" id="coachNote" data-ws="' + mon + '"><div class="eyebrow">Coach note · week of ' + shortDate(mon) + '</div><p class="tiny muted">Three short lines on last week and a plan for the days ahead, written once from your own log.</p>' +
      (state.noteErr && state.noteErr.pid === pid ? '<p class="banner" id="noteErr">' + esc(state.noteErr.msg) + '</p>' : '') +
      '<div class="row"><button type="button" class="second" id="noteWrite" data-a="note-write"' + (state.noteBusy ? ' disabled' : '') + '>' + (state.noteBusy ? 'Writing…' : 'Write my note') + '</button></div></div>'; }
  const open = noteOpen(pid, n), chip = c => (planChips(pid).find(x => x[0] === c) || [])[2] || c;
  return '<div class="stack cnote" id="coachNote" data-ws="' + mon + '"><div class="eyebrow">Coach note · week of ' + shortDate(mon) + '</div><ul class="cnlines" id="noteLines"><li data-k="well">' + esc(n.well) + '</li><li data-k="fix">' + esc(n.fix) + '</li><li data-k="ahead">' + esc(n.ahead) + '</li></ul>' +
    (Object.keys(n.plan || {}).length ? '<p class="tiny muted" id="notePlan">' + Object.keys(n.plan).sort().map(d => DOW[dow(d)] + ' ' + esc(chip(n.plan[d]).toLowerCase())).join(' · ') + '</p>' +
      (open.length ? '<div class="row"><button type="button" class="second" id="noteUse" data-a="note-use">Use this plan</button><span class="tiny muted">Fills ' + open.length + ' open day' + (open.length === 1 ? '' : 's') + '. Days you planned stay as they are.</span></div>' : '<p class="tiny muted" id="noteFilled">Every day has a plan or a log.</p>') : '') + '</div>';
}
ACT['note-write'] = async () => {
  const pid = me(), mon = noteWeek(); if (!mon || noteOf(pid, mon) || state.noteBusy) return;
  if (!state.ready) { toast('Still loading your log. Try again in a moment.', 3200); return; }
  const kept = state.noteKept && state.noteKept.pid === pid && state.noteKept.mon === mon ? state.noteKept.doc : null; // written already, but the save did not go through
  if (kept) { if (await write(PATH.note(pid, mon), kept)) { state.noteKept = null; render('#noteUse'); } return; }
  state.noteBusy = true; state.noteErr = null; render('#noteWrite');
  const r = await askJson(notePrompt(pid, mon)); state.noteBusy = false;
  const doc = r.ok && !noteOf(pid, mon) ? noteFrom(pid, mon, r.data) : null;
  if (doc) state.noteKept = { pid, mon, doc };
  if (!doc) { state.noteErr = { pid, msg: !r.ok && r.why === 'busy' ? 'The note couldn\'t be written right now. Try again in a little while.' : 'The note couldn\'t be written.' }; if (!caps.sample) toast('The note couldn\'t be written here.', 3200); render('#noteWrite'); return; }
  if (await write(PATH.note(pid, mon), doc)) { state.noteKept = null; render('#noteUse'); } else render();
};
ACT['note-use'] = async () => {
  const pid = me(), mon = noteWeek(), n = mon && noteOf(pid, mon); if (!n) return;
  const open = noteOpen(pid, n); let done = 0;
  for (const d of open) { if (planOn(pid, d)) continue; if (await savePlan(pid, d, { plan: n.plan[d], by: 'coach' })) done++; else break; } // a day planned in the meantime is left alone
  render('#noteUse'); toast(done ? done + ' open day' + (done === 1 ? '' : 's') + ' planned. Your own plans were left as they are.' : 'Nothing was changed.', 3400);
};
// The Tomorrow section opens at 5 p.m. and the note card comes and goes with the clock: look once a minute.
let planClock = '';
setInterval(() => { const k = (isEvening() ? 'e' : hourNow() < 12 ? 'm' : 'd') + (noteWeek() || ''); if (planClock && k !== planClock && state.ready) render(); planClock = k; }, 60000);

/* --- today's plan on the Today card: one row until the day is logged or the plan is waved off --- */
const PLAN_WORD = { lift: 'Lift', express: 'Express lift', cardio: 'Cardio', recovery: 'Recovery', rest: 'Rest day', long: 'Long work day', good: 'Cardio + machines', low: 'Easy and short', sore: 'Stretch + heat' };
const planSkipped = (pid, date) => lsGet('ml.planskip', {})[pid] === date; // "Not today" is remembered on this phone, for the day
function planRowHTML(pid, date) {
  const p = planFor(pid, date); if (!p || planSkipped(pid, date)) return '';
  const tx = planText(pid, p, date), f = ciFrom(pid, date), rest = f.choice === 'rest';
  return '<div class="planrow stack" id="planRow"><div class="trow going"><span class="tr-i" aria-hidden="true">' + icon('plan') + '</span><span class="tr-t"><b id="planRowTitle">Planned · ' + esc(PLAN_WORD[p.plan] || 'Plan') + '</b><span class="tiny muted" id="planRowSub">' + esc(tx.title + (tx.time ? ' · ' + tx.time : '')) + (p.unsaved ? ' · from your coach note' : '') + '</span></span></div>' +
    (rest ? '<p class="tiny muted" id="planRestNote">Nothing to log. A day with nothing logged is a rest day on its own.</p>' : '') + planActs41(pid, date, 'planLog', rest) + '</div>';
}
// Version 41: one way to start. The big button starts the day's session live (the same list the preview shows);
// a small text button under it logs it after the fact; "Not today" waves the plan off. A rest day logs an activity.
function planMain41(pid, date) {
  const f = ciFrom(pid, date); if (f.choice === 'rest') return { label: 'Log activity', a: 'add-open' };
  return { label: ciStartLabel41(ciPreview(pid, date, f.choice, f.opt)), a: 'plan-start' };
}
function planActs41(pid, date, logId, rest) {
  const m = planMain41(pid, date), lg = !rest && m.a === 'plan-start';
  return '<div class="stack planacts41"><button type="button" class="primary" id="planStart" data-a="' + m.a + '">' + esc(m.label) + '</button><div class="row planacts">' +
    (lg ? '<button type="button" class="quiet" id="' + logId + '" data-a="plan-log">Already done? Log it</button>' : '') + '<button type="button" class="quiet" id="planSkip" data-a="plan-skip">Not today</button></div></div>';
}
const planPick = () => { const pid = me(), date = todayIso(), f = ciFrom(pid, date); state.selDate = date; state.ci = { pid, date, choice: f.choice, opt: f.opt || null }; }; // the same choice the check-in would open on
ACT['plan-start'] = el => { planPick(); ACT['ci-start'](el); };
ACT['plan-log'] = () => { planPick(); ACT['ci-log'](); };
ACT['plan-rest'] = () => { planPick(); return ACT['ci-rest'](); };
ACT['plan-skip'] = () => { const m = lsGet('ml.planskip', {}); m[me()] = todayIso(); lsSet('ml.planskip', m); render('#addBtn'); toast('Skipped for today. The plan itself is unchanged.', 2600); };
