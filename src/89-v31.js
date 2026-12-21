/* ---------- Version 31: the coach can do what the app can do ---------- */
// In a person's own chat the coach logs a check-in or a pain note, works the live workout (sets, skip, park, taken, add),
// sends a cheer, and offers buttons that open a screen. All of it is saved as part of the message, with the Version 29
// Done card and Undo, except settings (a card with Apply) and Start and Finish (a button they tap).
// Never the partner's data: cheers are the shared collection they already were, written the way the app's own screens
// write them; a person's profile, settings and plans are only ever their own.
// Version 43: the app tracks workouts only. Saving foods, meals, usuals and restaurants, label and plate photos, the
// day's food totals and food ideas are gone. Old cards for them show as plain text, with no button and no write.
const V31_LOOKUPS = ['get_workouts', 'get_exercise', 'get_plan'];
const V31_ORDER = ['log_it', 'get_day', 'look_up', 'plan_day', 'plan_workout', 'change_today', 'swap_exercise', 'live_workout', 'check_in', 'show_button', 'change_setting', 'send_cheer', 'remember'];
const V31_KINDS = ['open', 'setting', 'xheld', 'together'];
const CHEER_UNDO_MS = 10000;
const v31Mine = who => { if (me() !== who || lockShowing()) throw new Error('This profile is not open now. Nothing can be changed.'); };
const v31Name = s => String(s == null ? '' : s).trim().replace(/\s+/g, ' ');
const v31Num = (x, lo, hi) => { const n = num(x); return n != null && n >= lo && n <= hi ? Math.round(n * 10) / 10 : null; };

// the new kinds of change are lines that carry their own text (version 43: the "from your label" food line is gone)
const _logLineTextV31 = logLineText;
logLineText = function (l) {
  if (l && typeof l.t === 'string' && l.t.charAt(0) === 'x') return l.text || '';
  return _logLineTextV31(l);
};

/* --- lookups: one tool for the reading the coach does --- */
function v31Weeks(pid, n) {
  const t = todayIso(), recs = recordsOf(pid), out = [];
  for (let i = 0; i < n; i++) {
    const ws = addDays(weekStart(t), -7 * i), we = addDays(ws, 6), s = weekScore(pid, ws), g = weekGoals(pid, ws), days = [];
    for (let k = 0; k < 7; k++) { const d = addDays(ws, k); if (d <= t) days.push(d); }
    const prs = [];
    recs.filter(r => r.date >= ws && r.date <= we).forEach(r => Object.keys(r.n.ex || {}).forEach(k => {
      const w = r.n.ex[k].w; if (w == null || !EX[k] || EX[k].bw) return;
      const prior = recs.filter(x => x.date < r.date && x.n.ex && x.n.ex[k] && x.n.ex[k].w != null).map(x => x.n.ex[k].w);
      if (prior.length && (EX[k].inc < 0 ? w < Math.min.apply(null, prior) : w > Math.max.apply(null, prior))) prs.push(EX[k].name + ' ' + w + ' lb (' + r.date + ')');
    }));
    const sl = days.map(d => sleepOn(pid, d)).filter(x => x && isNum(x.hours));
    out.push({ week_of: ws, score: s.total, active_days: s.active + ' of ' + g.goal, lift_days: P(pid).plan === 'program' ? s.lifts + ' of ' + g.liftGoal : undefined, prs, avg_sleep_hours: sl.length ? Math.round(sum(sl, x => x.hours) / sl.length * 10) / 10 : null, sleep_nights_logged: sl.length });
  }
  return { weeks: out, note: 'Week 1 is this week so far. Use these numbers exactly.' };
}
function v31LookTool(who, old) {
  const run = (n, i) => { const t = old[n]; if (!t) throw new Error('Not available for this person.'); return t.execute(i); };
  return { name: 'look_up', description: 'Read their own data. what: workouts {from, to: YYYY-MM-DD, at most 31 days}; exercise {exercise: key or name}: each session\'s weight and reps; plan {date}; weeks {weeks: 1 to 8}: weekly review per week (score, active and lift days, PRs, average sleep), for "how did my week go".',
    inputSchema: { type: 'object', properties: { what: { type: 'string', enum: ['workouts', 'exercise', 'plan', 'weeks'] }, from: { type: 'string' }, to: { type: 'string' }, date: { type: 'string' }, exercise: { type: 'string' }, weeks: { type: 'number' } }, required: ['what'] },
    execute: i => {
      v31Mine(who); const w = lower(i.what);
      if (w === 'workouts') return run('get_workouts', i); if (w === 'exercise') return run('get_exercise', i); if (w === 'plan') return run('get_plan', i);
      if (w === 'weeks') return v31Weeks(who, clamp(Math.round(num(i.weeks) || 1), 1, 8));
      throw new Error('what must be workouts, exercise, plan or weeks.');
    } };
}

/* --- B6: check-ins and pain notes --- */
const v31CiKeys = pid => ciList(pid).map(c => c[0]);
const v31Pain = pid => (Array.isArray(P(pid).painNotes) ? P(pid).painNotes : []).filter(x => x && validIso(x.date) && x.date >= addDays(todayIso(), -PAIN_DAYS));
const v31CheckTool = (who, cards) => ({ name: 'check_in', description: 'Log how they feel today, or a pain note, as part of their message (Done card with Undo). feeling: today\'s check-in, one of ' + v31CiKeys(who).map(k => k + ' (' + CHECKIN_WORDS[k] + ')').join(', ') + '. "I\'m wiped" is ' + (P(who).plan === 'program' ? 'tired' : 'low') + '. It sets what the app suggests today, like tapping the check-in. pain: their words ("my knee hurts"), with area; it is saved as a pain note and in your memory notes. Never diagnose.',
  inputSchema: { type: 'object', properties: { feeling: { type: 'string', enum: v31CiKeys(who) }, pain: { type: 'string' }, area: { type: 'string', enum: Object.keys(AREAS) } } },
  execute: i => {
    v31Mine(who); const lines = [], t = todayIso();
    if (i.feeling != null) { if (!v31CiKeys(who).includes(i.feeling)) throw new Error('feeling must be one of ' + v31CiKeys(who).join(', ')); lines.push({ t: 'xci', choice: i.feeling, date: t, text: 'Check-in today: ' + CHECKIN_WORDS[i.feeling] }); }
    if (i.pain) { const tx = v31Name(i.pain).slice(0, 120), area = AREAS[i.area] ? i.area : null; const l = { t: 'xpain', note: tx, area, date: t, text: 'Pain note: ' + tx + (area ? ' (' + AREAS[area] + ')' : '') }; lines.push(l);
      try { const tool = memTool(who, cards), n = cards.mem.ops.length; tool.execute({ add: ['Pain noted ' + t + ': ' + tx] }); if (cards.mem.ops.length > n) l.mem = logClone(cards.mem.ops[n]); } catch (e) { /* the note still saves */ } } // Version 44 (V44-10): Undo on the card takes the memory note back too
    if (!lines.length) throw new Error('Give feeling or pain.');
    return autoPush(cards, lines);
  } });
// the check-in they gave the coach is today's suggestion (until they pick another on the card)
const _ciFromV31 = ciFrom;
ciFrom = function (pid, date) {
  const c = P(pid).coachCi;
  if (c && c.date === date && ciList(pid).some(x => x[0] === c.choice) && !(dayInfo(pid, date) || {}).logged) return { choice: c.choice, why: 'You told the coach: ' + CHECKIN_WORDS[c.choice] + '.', tag: 'You told the coach', planned: false };
  return _ciFromV31(pid, date);
};
const _painNotesV31 = painNotes;
painNotes = function (pid) {
  const b = _painNotesV31(pid), extra = v31Pain(pid); if (!extra.length) return b;
  const o = { list: b.list.slice(), byAct: Object.assign({}, b.byAct), byArea: Object.assign({}, b.byArea), from: b.from };
  extra.forEach(x => { o.list.push({ date: x.date, k: 'coach', name: 'Told the coach', note: x.text, areas: x.area ? [x.area] : [], at: String(x.at || '') }); if (x.area) o.byArea[x.area] = (o.byArea[x.area] || 0) + 1; });
  o.list.sort((x, y) => y.date.localeCompare(x.date) || y.at.localeCompare(x.at)); return o;
};

/* --- B7: the live workout, from the chat --- */
function v31Slot(key) { return wmSlots().find(p => p.key === key) || wmSlots().find(p => p.base === key) || null; }
const v31LiveTool = (who, cards) => ({ name: 'live_workout', description: 'Their lift workout in progress (open or minimized), changed at once with Undo on the Done card. action: sets {exercise, sets [{weight, reps}]} logs sets ("3 x 10 at 150 on leg press"); skip {exercise}: drop it today; park {exercise}: come back to it later; taken {exercise, to optional}: the machine is taken, swap it (best match when no to); add {exercise}; finish: a Finish button they tap (asks first; never finish yourself); start: a Start button they tap. Never start a workout yourself. With no workout running, every action but start says so: offer start.',
  inputSchema: { type: 'object', properties: { action: { type: 'string', enum: ['sets', 'skip', 'park', 'taken', 'add', 'finish', 'start'] }, exercise: { type: 'string' }, to: { type: 'string' }, sets: { type: 'array', items: { type: 'object', properties: { weight: { type: 'number' }, reps: { type: 'number' } } } } }, required: ['action'] },
  execute: i => {
    v31Mine(who); const a = lower(i.action), t = todayIso(), live = liveOn(who, t);
    if (a === 'start') { if (wm) throw new Error('A workout is already running. Nothing to start.'); return v31Card(cards, { kind: 'open', screen: 'start', title: 'Start today\'s workout', label: 'Start' }); }
    if (!live) throw new Error('No lift workout is running now. To start one, call live_workout with action start (a Start button they tap). To log sets after the fact, use log_it.');
    if (a === 'finish') return v31Card(cards, { kind: 'open', screen: 'finish', title: 'Finish and save this workout', label: 'Finish' });
    const key = logExKey(i.exercise); if (!key) throw new Error('Unknown exercise. Today: ' + wmSlots().map(p => EX[p.key].name).join(', '));
    if (a === 'sets') { // Version 44 (V44-1): checked the way log_it checks its sets, so one with no weight or no reps never lands in the workout
      const line = { t: 'lift', ex: key, sets: logSets(key, i.sets), date: t }, had = ((wmM().ex[key] || {}).reps || []).filter(r => r !== '' && r != null).length,
        bad = logCheck(line) || (line.sets.some(s => !(s.r > 0)) ? EX[key].name + ': each set needs at least 1 rep.' : '') || (had + line.sets.length > MAX_SETS ? EX[key].name + ': ' + had + ' of ' + MAX_SETS + ' sets are logged already, and ' + MAX_SETS + ' is the most the app keeps for one lift. Send only new sets.' : '');
      if (bad) throw new Error(bad + ' Ask them one short question instead of guessing.');
      return autoPush(cards, [line]);
    }
    const p = v31Slot(key);
    if (a === 'add') { if (p) throw new Error(EX[key].name + ' is already in today\'s workout.'); return autoPush(cards, [{ t: 'xlive', act: 'add', key, date: t, text: 'Added ' + EX[key].name + ' to today\'s workout' }]); }
    if (!p) throw new Error(EX[key].name + ' is not in today\'s workout. Today: ' + wmSlots().map(x => EX[x.key].name).join(', '));
    const m = wmM();
    if (a === 'skip') { if (setsLogged(m, p.key)) throw new Error(EX[p.key].name + ' already has sets logged; it stays as logged. Move on to the next exercise.'); return autoPush(cards, [{ t: 'xlive', act: 'skip', key: p.key, date: t, text: 'Skipped ' + EX[p.key].name + ' today' }]); }
    if (a === 'park') return autoPush(cards, [{ t: 'xlive', act: 'park', key: p.key, date: t, text: 'Coming back to ' + EX[p.key].name + ' later' }]);
    if (a === 'taken') {
      const to = i.to ? logExKey(i.to) : null, opts = coachSwaps(who, wmSlots(), p).map(o => o.key);
      if (i.to && (!to || !(opts.includes(to) || alts(p.key).includes(to)))) throw new Error((to ? EX[to].name : 'That') + ' is not a match here. Options: ' + opts.map(k => EX[k].name).join(', '));
      const pick = to || opts[0] || null;
      return autoPush(cards, [{ t: 'xlive', act: 'taken', key: p.key, base: p.base, to: pick, date: t, text: EX[p.key].name + ' taken: ' + (pick ? 'swapped to ' + EX[pick].name : 'coming back to it later') }]);
    }
    throw new Error('action must be sets, skip, park, taken, add, finish or start.');
  } });

/* --- B8: a cheer --- */
const v31CheerTool = (who, cards) => ({ name: 'send_cheer', description: 'Send ' + P(otherPid(who)).name + ' the app\'s cheer for something they logged today (or yesterday), as part of this message, with Undo for 10 seconds. item: what to cheer, in a few words (optional; the latest one when left out). A partner-day plan is not a cheer: that is the Team chat, where each of them taps Apply.',
  inputSchema: { type: 'object', properties: { item: { type: 'string' } } },
  execute: i => {
    v31Mine(who); const o = otherPid(who), t = todayIso(), y = addDays(t, -1), q = lower(i.item);
    let date = t, items = dayItems(o, t); if (!items.length) { date = y; items = dayItems(o, y); }
    if (!items.length) throw new Error(P(o).name + ' has nothing logged today or yesterday to cheer yet.');
    const it = (q && items.find(x => lower(x.name).includes(q) || lower(x.what).includes(q) || q.includes(lower(x.name)))) || items[items.length - 1];
    if (state.cheers[cheerId(who, date, it.id)]) return { ok: true, saved: [], note: 'Already cheered: ' + it.what + '.' };
    return autoPush(cards, [{ t: 'xcheer', item: it.id, what: it.what, on: date, date: t, text: 'Cheer sent to ' + P(o).name + ' for ' + it.what + (date === y ? ' (yesterday)' : '') }]);
  } });

/* --- B9: settings, on a card with Apply --- */
const V31_TAPS = { passcode: 'Me > Passcode', backup: 'Me > Backup', sharing: 'the page\'s Share menu (top right)', delete: 'the entry itself (swipe it or tap it, then Delete)', partner: 'their own phone, in their own Me tab' };
const v31Hm = v => { const m = /^(\d{1,2}):?(\d{2})\s*(am|pm)?$/i.exec(String(v || '').trim()); if (!m) return null; let h = Number(m[1]); const mi = Number(m[2]), ap = (m[3] || '').toLowerCase(); if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; return h < 24 && mi < 60 ? String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0') : null; };
const v31OnOff = v => { const s = lower(v); return ['on', 'true', 'yes', '1'].includes(s) ? true : ['off', 'false', 'no', '0'].includes(s) ? false : null; };
const V31_SET = { // label, who ('program' when it is only on the lifting program), parse -> value or throws, write (version 43: no calorie, protein or water settings)
  rest_big: ['Rest timer, big lifts', '', v => { const n = v31Num(v, 30, 180); if (n == null) throw new Error('Seconds, 30 to 180.'); return Math.round(n / 15) * 15; }, v => restWord(v), { p: 'workout', k: 'big' }],
  rest_small: ['Rest timer, machines and arms', '', v => { const n = v31Num(v, 30, 180); if (n == null) throw new Error('Seconds, 30 to 180.'); return Math.round(n / 15) * 15; }, v => restWord(v), { p: 'workout', k: 'small' }],
  rest_core: ['Rest timer, core and stretches', '', v => { const n = v31Num(v, 30, 180); if (n == null) throw new Error('Seconds, 30 to 180.'); return Math.round(n / 15) * 15; }, v => restWord(v), { p: 'workout', k: 'core' }],
  tips: ['Coach tips', '', v => { const s = lower(v); if (!TIP_LEVELS[s]) throw new Error('off, some or more.'); return s; }, v => TIP_LEVELS[v], { p: 'tips' }],
  animations: ['Animations', '', v => { const s = lower(v); if (!MOTIONS[s]) throw new Error('off, subtle or full.'); return s; }, v => MOTIONS[v], { p: 'motion' }],
  sound: ['Rest timer sound', '', v => { const b = v31OnOff(v); if (b == null) throw new Error('on or off.'); return b; }, v => (v ? 'On' : 'Off'), { p: 'workout', k: 'sound' }],
  haptics: ['Haptics', '', v => { const b = v31OnOff(v); if (b == null) throw new Error('on or off.'); return b; }, v => (v ? 'On' : 'Off'), { p: 'workout', k: 'haptics' }],
  move_goal: ['Weekly active-day goal', '', (v, pid) => { const n = v31Num(v, P(pid).plan === 'program' ? 3 : 1, 7); if (n == null) throw new Error(P(pid).plan === 'program' ? '3 to 7 days.' : '1 to 7 days.'); return Math.round(n); }, v => v + ' days', null],
  lift_goal: ['Weekly lift-day goal', 'program', v => { const n = Math.round(num(v)); if (n !== 2 && n !== 3) throw new Error('2 or 3.'); return n; }, v => v + ' lift days', { s: 'liftGoal' }],
  gym: ['Gym', '', v => { const s = v31Name(v).slice(0, 60); if (!s) throw new Error('Name the gym.'); return /healthplex/i.test(s) ? HEALTHPLEX : s; }, v => v, { p: 'place' }],
  sleep_goal: ['Sleep goal', '', v => { const n = v31Num(v, 4, 12); if (n == null) throw new Error('4 to 12 hours.'); return Math.round(n * 4) / 4; }, v => v + ' h', { p: 'sleepGoal' }],
  reminder_morning: ['Morning reminder time', '', v => { const h = v31Hm(v); if (!h) throw new Error('A time like 06:00 or 6:30 am.'); return h; }, v => hm12(v), { p: 'reminders', k: 'morning' }],
  split: ['Program split', 'program', v => { const s = lower(v); const k = /full/.test(s) ? 'full' : /push|ppl/.test(s) ? 'ppl' : null; if (!k) throw new Error('ppl (Push/Pull/Legs) or full (Full Body A/B).'); return k; }, v => (v === 'full' ? 'Full Body A/B' : 'Push/Pull/Legs'), { s: 'split' }],
  day_order: ['Program day order', 'program', (v, pid) => { const base = splitOf(pid) === 'full' ? FULL_ROTATION : ROTATION, arr = (Array.isArray(v) ? v : String(v || '').split(/[\s,>]+/)).map(x => lower(x)).map(x => base.find(k => k === x || lower(DAYS[k].name).startsWith(x))).filter(Boolean); if (arr.length !== base.length || new Set(arr).size !== base.length) throw new Error('All of: ' + base.join(', ') + ', in the order they want.'); return arr; }, v => v.map(k => DAYS[k].name).join(', then '), { s: 'order' }],
  deload: ['Deload week', 'program', v => { const s = lower(v); if (!['take', 'skip', 'off'].includes(s)) throw new Error('take, skip or off.'); return s; }, v => ({ take: 'take it this week', skip: 'skip it', off: 'end it' })[v], null],
  tab_bar: ['Tab bar position', '', v => { const s = lower(v); if (!['top', 'bottom'].includes(s)) throw new Error('top or bottom.'); return s; }, v => (v === 'top' ? 'Top, under the title' : 'Bottom'), { l: 'ml.tabpos' }], // Version 32: kept on the phone that taps Apply
  stall: ['Stalled lift', 'program', (v, pid, i) => { const s = lower(v), key = logExKey(i.exercise); if (!key) throw new Error('Give exercise.'); if (!['reset', 'swap', 'keep'].includes(s)) throw new Error('reset, swap or keep.'); if (!stallFor(key, todayIso())) throw new Error(EX[key].name + ' is not stalled right now.'); return { key, how: s }; }, v => EX[v.key].name + ': ' + ({ reset: 'reset the weight', swap: 'swap it for 4 weeks', keep: 'keep going' })[v.how], null]
};
const V31_NEVER = /pass ?code|pin\b|lock|shar|backup|export|delete all|erase|reset (all|everything)|partner|jacquie|tyson/i;
const v31SetTool = (who, cards) => ({ name: 'change_setting', description: 'Change one of their settings: a card with Apply; nothing changes until they tap it, and it has Undo. setting: ' + Object.keys(V31_SET).filter(k => !V31_SET[k][1] || P(who).plan === 'program').join(', ') + '. value: seconds for rest timers; off/some/more for tips; off/subtle/full for animations; on/off; days; a gym name; hours; HH:MM; ppl/full; the days in order; take/skip/off for deload; reset/swap/keep for stall (with exercise); top/bottom for tab_bar (when the bar is cut off or hard to reach). Never passcodes, sharing, backups, bulk deletes or ' + P(otherPid(who)).name + '\'s settings: for those give the taps instead.',
  inputSchema: { type: 'object', properties: { setting: { type: 'string', enum: Object.keys(V31_SET) }, value: { description: 'The new value' }, exercise: { type: 'string' } }, required: ['setting', 'value'] },
  execute: i => {
    v31Mine(who); const k = String(i.setting || ''), S = V31_SET[k];
    if (!S) throw new Error(V31_NEVER.test(k) ? 'Not something the coach changes. Give the taps: passcode ' + V31_TAPS.passcode + '; backup ' + V31_TAPS.backup + '; sharing ' + V31_TAPS.sharing + '.' : 'setting must be one of ' + Object.keys(V31_SET).join(', '));
    if (S[1] === 'program' && P(who).plan !== 'program') throw new Error('That is a lifting-program setting; ' + P(who).name + ' is not on the program.');
    const v = S[2](i.value, who, i);
    return v31Card(cards, { kind: 'setting', pid: who, key: k, value: v, title: S[0] + ': ' + S[3](v) });
  } });
// current value, for Undo (read when Apply is tapped)
function v31SetBefore(pid, k) {
  const W = V31_SET[k][4], prof = state.data[pid].profile || {}, st = state.data[pid].settings || {};
  if (k === 'move_goal') return P(pid).plan === 'program' ? { s: { goal: logClone(st.goal) } } : { p: { move: logClone(prof.move) } };
  if (k === 'deload' || k === 'stall') return { s: { deload: logClone(st.deload), deloadAsked: logClone(st.deloadAsked), resets: logClone(st.resets), swaps: logClone(st.swaps), swapBack: logClone(st.swapBack), stallSeen: logClone(st.stallSeen) } };
  if (W && W.l) return { l: { [W.l]: tabPos() } };
  if (W.s) return { s: { [W.s]: logClone(st[W.s]) } };
  return { p: { [W.p]: logClone(prof[W.p]) } };
}
async function v31SetApply(pid, k, v) {
  const W = V31_SET[k][4], t = todayIso();
  if (k === 'move_goal') { if (P(pid).plan === 'program') { await saveSettings({ goal: v }); return true; } return saveProfile(pid, { move: { goalDays: v } }); }
  if (k === 'deload') { const cw = deloadWeeks(t); await saveSettings(v === 'take' ? { deload: { ws: weekStart(t), cw }, deloadAsked: cw } : v === 'skip' ? { deloadAsked: cw } : { deload: null }); return true; }
  if (k === 'stall') {
    const st = stallFor(v.key, t); if (!st) { toast(EX[v.key].name + ' is not stalled now.'); return false; }
    if (v.how === 'keep') await saveSettings({ stallSeen: Object.assign({}, state.settings.stallSeen, { [v.key]: st.last }) });
    else if (v.how === 'reset') await saveSettings({ resets: Object.assign({}, state.settings.resets, { [v.key]: { w: st.to, from: st.w, at: t } }) });
    else { const m = model(t), p = plannedFor(t, kindFor(t, m), m).find(x => x.key === v.key), to = p && stallSwapTarget(p); if (!to) { toast('No swap for ' + EX[v.key].name + ' today.'); return false; } const sw = Object.assign({}, state.settings.swaps); if (to === p.base) delete sw[p.base]; else sw[p.base] = to; const back = Object.assign({}, state.settings.swapBack); back[p.base] = { from: v.key, to, since: t, until: addDays(t, 28) }; await saveSettings({ swaps: sw, swapBack: back, stallSeen: Object.assign({}, state.settings.stallSeen, { [v.key]: st.last }) }); }
    return true;
  }
  if (W.l) { lsSet(W.l, v); tabPosApply(); dockLook(); return true; }
  if (W.s) { await saveSettings({ [W.s]: v }); return true; }
  if (W.p === 'workout') return saveProfile(pid, { workout: Object.assign({}, P(pid).workout || {}, { [W.k]: v }) });
  if (W.k) return saveProfile(pid, { [W.p]: Object.assign({}, (state.data[pid].profile || {})[W.p], { [W.k]: v }) });
  return saveProfile(pid, { [W.p]: v });
}
async function v31SetRevert(pid, b) {
  if (b.l) { Object.keys(b.l).forEach(k => lsSet(k, b.l[k])); tabPosApply(); dockLook(); }
  if (b.s) await saveSettings(b.s);
  if (b.p) { const prof = logClone(state.data[pid].profile || {}); Object.keys(b.p).forEach(f => { if (b.p[f] === undefined || b.p[f] === null) delete prof[f]; else prof[f] = b.p[f]; }); prof.updatedAt = new Date().toISOString(); if (!(await write(PATH.profile(pid), prof))) return false; }
  return true;
}

/* --- B10: buttons that open a screen --- */
function v31Card(cards, c) { c.id = uid(); cards.push(c); return { ok: true, shown: 'A card with a ' + (c.label || 'button') + ' button is shown under your reply. Nothing happens until they tap it.' }; }
const V31_CARD_OF = { rest_big: 'workoutCard', rest_small: 'workoutCard', rest_core: 'workoutCard', sound: 'workoutCard', haptics: 'workoutCard', tips: 'coachTipsCard', animations: 'lookCard', gym: 'gymCard', sleep_goal: 'sleepCard', reminder_morning: 'remCard', move_goal: 'splitCard', lift_goal: 'splitCard', split: 'splitCard', day_order: 'splitCard', deload: 'splitCard', stall: 'splitCard', tab_bar: 'tabPosCard', passcode: 'lockCard', backup: 'backupCard' };
const V31_SCREENS = ['howto', 'history', 'knows', 'setting', 'start', 'finish']; // version 43: no restaurant menu or Fuel
const v31OpenOk = c => V31_SCREENS.includes(c.screen) && (c.screen !== 'setting' || !!V31_CARD_OF[c.arg]); // an old card for a screen that is gone is plain text
const v31ButtonTool = (who, cards) => ({ name: 'show_button', description: 'Put a button under your reply that opens a screen in the app; it opens only when tapped. screen: howto {exercise} (how to do an exercise: give a short answer too), history {date}, knows (What the coach knows), setting {setting: ' + Object.keys(V31_CARD_OF).join(', ') + '}, start (start today\'s workout; never start it yourself), finish (finish the workout in progress). Use it whenever a screen does the rest better than words.',
  inputSchema: { type: 'object', properties: { screen: { type: 'string', enum: V31_SCREENS }, exercise: { type: 'string' }, date: { type: 'string' }, setting: { type: 'string' } }, required: ['screen'] },
  execute: i => {
    v31Mine(who); const s = lower(i.screen);
    if (s === 'howto') { const k = logExKey(i.exercise) || Object.keys(GUIDE).find(g => lower((GUIDE[g] || {}).name) === lower(i.exercise)); if (!k || !GUIDE[k]) throw new Error('No how-to for that. Known: ' + Object.keys(EX).filter(x => GUIDE[x]).map(x => EX[x].name).join(', ')); return v31Card(cards, { kind: 'open', screen: 'howto', arg: k, label: 'Open how-to', title: 'How to do ' + (EX[k] ? EX[k].name : GUIDE[k].name) }); }
    if (s === 'history') { const d = logDate(i.date || 'today'); if (!d || d > todayIso()) throw new Error('Use a past date, YYYY-MM-DD, today, yesterday or a weekday name.'); return v31Card(cards, { kind: 'open', screen: s, arg: d, label: 'Open in History', title: 'History, ' + shortD(d) }); }
    if (s === 'knows') return v31Card(cards, { kind: 'open', screen: 'knows', label: 'Open', title: 'What the coach knows' });
    if (s === 'setting') { const k = String(i.setting || ''); if (!V31_CARD_OF[k]) throw new Error('setting must be one of ' + Object.keys(V31_CARD_OF).join(', ')); return v31Card(cards, { kind: 'open', screen: 'setting', arg: k, label: 'Open setting', title: (V31_SET[k] ? V31_SET[k][0] : k === 'passcode' ? 'Passcode' : 'Backup') }); }
    if (s === 'start') { if (wm) throw new Error('A workout is already running.'); return v31Card(cards, { kind: 'open', screen: 'start', label: 'Start', title: 'Start today\'s workout' }); }
    if (s === 'finish') { if (!wm || wm.pid !== who) throw new Error('No workout is running.'); return v31Card(cards, { kind: 'open', screen: 'finish', label: 'Finish', title: 'Finish and save this workout' }); }
    throw new Error('Unknown screen.');
  } });
function v31Open(c, el) {
  const fake = o => ({ dataset: o || {}, closest: () => null, getBoundingClientRect: () => (el && el.getBoundingClientRect ? el.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 }) });
  const off = () => { if (chatSheetOpen()) closeOv(); };
  const toCard = (hash, id) => { off(); if (state.ov) closeOv(); location.hash = hash; setTimeout(() => { const e = document.getElementById(id); if (e) { e.scrollIntoView({ block: 'start', behavior: 'smooth' }); e.classList.add('v31flash'); setTimeout(() => e.classList.remove('v31flash'), 1600); } }, 260); };
  if (c.screen === 'howto') { off(); guideOpen(c.arg); return; }
  if (c.screen === 'history') { off(); if (state.ov) closeOv(); location.hash = 'history'; setTimeout(() => { const d = document.querySelector('details.hi[data-hdate="' + c.arg + '"]'); if (d) { d.open = true; d.scrollIntoView({ block: 'center' }); } else toast('Nothing logged on ' + nice(c.arg) + '.'); }, 260); return; }
  if (c.screen === 'knows') { off(); openOv({ type: 'coachknow' }); return; }
  if (c.screen === 'setting') { const id = V31_CARD_OF[c.arg]; toCard(['splitCard', 'restCard'].includes(id) ? 'program' : 'me', id); return; }
  if (c.screen === 'start') { off(); if (wm) { if (wm.mini && ACT['wm-max']) ACT['wm-max'](fake()); return; } ACT['plan-start'](el || fake()); return; }
  if (c.screen === 'finish') { if (!wm) { toast('No workout is running.'); return; } off(); if (wm.mini) ACT['wm-max'](fake()); ACT['wm-finish'](fake()); }
}
ACT['v31-open'] = el => { const cx = chatCtx(), who = cx && cx.who, cur = who ? getDoc(chatPath(who, el.dataset.m)) : null, c = cur && cur.cards && cur.cards[Number(el.dataset.c)]; if (c && c.kind === 'open' && v31OpenOk(c)) v31Open(c, el); };

/* --- Apply on a settings card, with Undo --- */
let v31Busy = false;
ACT['v31-set'] = async el => {
  if (v31Busy) return; const cx = chatCtx(), who = cx && cx.who, mid = el.dataset.m, ci = Number(el.dataset.c), path = who ? chatPath(who, mid) : null, cur = path && getDoc(path), c = cur && cur.cards && cur.cards[ci];
  if (!c || c.kind !== 'setting' || !V31_SET[c.key] || c.applied || who === 'team' || c.pid !== me() || lockShowing()) return; // version 43: an old calorie, protein or water card is plain text
  v31Busy = true;
  try {
    const before = v31SetBefore(c.pid, c.key); if (!(await v31SetApply(c.pid, c.key, c.value))) return;
    if (c.key === 'animations') applySkin();
    await write(path, Object.assign({}, cur, { cards: cur.cards.map((x, i) => (i === ci ? Object.assign({}, x, { applied: true, appliedAt: new Date().toISOString(), appliedBy: me() }) : x)) }));
    state.v31SetUndo = { pid: c.pid, before, path, ci, at: Date.now() };
    settle(); render(); chatRedraw(); toastAction('Applied: ' + c.title.slice(0, 60), 'Undo', 'v31-set-undo', 10000);
  } finally { v31Busy = false; }
};
ACT['v31-set-undo'] = async () => {
  const u = state.v31SetUndo; state.v31SetUndo = null; if (!u || u.pid !== me() || Date.now() - u.at > 10500) return;
  const t = $('#toast'); if (t) { t.hidden = true; t.classList.remove('act'); }
  if (!(await v31SetRevert(u.pid, u.before))) { toast('Could not undo. Change it in its screen.'); return; }
  applySkin(); const cur = getDoc(u.path); if (cur && cur.cards) await write(u.path, Object.assign({}, cur, { cards: cur.cards.map((x, i) => { if (i !== u.ci) return x; const n = Object.assign({}, x, { applied: false, undone: true }); delete n.appliedAt; return n; }) }));
  settle(); render(); chatRedraw(); toast('Put back.');
};

/* --- saving the new kinds of change, as part of the send --- */
const v31Prof = (pid, field) => logClone((state.data[pid].profile || {})[field]);
async function v31Do(pid, l, out) { // one change; adds its Undo items and Done rows. false: it could not be saved. (version 43: no food saves)
  const now = new Date().toISOString(), t = todayIso();
  const pre = path => { if (!(path in out.pre)) out.pre[path] = logClone(getDoc(path)); };
  if (l.t === 'xci' || l.t === 'xpain') {
    const field = l.t === 'xci' ? 'coachCi' : 'painNotes'; if (!out.prof[field]) { out.prof[field] = { before: v31Prof(pid, field) }; }
    const val = l.t === 'xci' ? { date: l.date, choice: l.choice, at: now, by: 'coach' } : (Array.isArray(P(pid).painNotes) ? P(pid).painNotes : []).filter(x => x && x.date >= addDays(t, -90)).concat([{ date: l.date, text: l.note, area: l.area || null, at: now, by: 'coach' }]);
    if (!(await saveProfile(pid, { [field]: val }))) return false;
    if (l.mem) out.items.push({ k: 'mem', date: t, op: l.mem, label: 'memory note' });
    out.rows.push({ text: l.text, edit: l.t === 'xci' ? 'train' : 'pain' }); return true;
  }
  if (l.t === 'xcheer') {
    const o = otherPid(pid), id = cheerId(pid, l.on, l.item), path = 'cheers/' + id; if (state.cheers[id]) { out.rows.push({ text: 'Already cheered: ' + l.what }); return true; }
    pre(path); if (!(await write(path, { v: 1, from: pid, to: o, date: l.on, item: l.item, what: l.what, at: now }))) return false;
    out.items.push({ k: 'doc', what: 'cheer', date: t, path, label: 'cheer', before: null, after: autoSig(getDoc(path)), until: Date.now() + CHEER_UNDO_MS }); out.rows.push({ text: l.text }); out.cheer = true; return true;
  }
  if (l.t === 'xlive') {
    if (!liveOn(pid, l.date)) { out.msg = 'The workout was closed before the reply came back.'; return false; }
    const d = draft(l.date), i0 = wm.i;
    const added = l.act === 'skip' && ((Array.isArray(d.split) && d.split.some(x => x.key === l.key && !x.from)) || !!(liveListOf(d) && d.wlist.list.some(x => x.key === l.key && x.added))); // an exercise added today comes back out the way it went in
    if (l.act === 'skip' && !added) {
      const cur = liveCurKey(), keys = wmSlots().map(p => p.key).filter(k => k !== l.key), lab = (d.rebuild && d.rebuild.label) || wm.plan.title || '', title0 = wm.plan.title, day0 = wm.plan.day;
      const b = dayRebuild(l.date, null, keys, null, { label: lab, why: 'Skipped ' + EX[l.key].name + ' today.' }); if (!b) { out.msg = 'Today is not a lift day.'; return false; }
      out.items.push({ k: 'rebuild', date: l.date, label: 'today\'s workout', before: b, after: rebuildSig(l.date), i: i0, title: title0, day: day0 }); liveRebuildFollow(cur === l.key ? null : cur);
    } else {
      const before = swapSnap(d);
      if (added) { if (Array.isArray(d.split)) d.split = d.split.filter(x => x.key !== l.key); if (liveListOf(d)) d.wlist.list = d.wlist.list.filter(x => x.key !== l.key && x.base !== l.key); } // version 33: the screen moves on by key (wmSeat)
      else if (l.act === 'park') { d.park = (d.park || []).filter(x => x !== l.key).concat([l.key]); }
      else if (l.act === 'add') { if (wmSlots().some(p => p.key === l.key)) { out.rows.push({ text: EX[l.key].name + ' is already in today\'s workout' }); return true; } if (liveListOf(d)) d.wlist.list = d.wlist.list.concat([{ base: l.key, key: l.key, added: true }]); else d.split = (Array.isArray(d.split) ? d.split : []).filter(x => x.key !== l.key).concat([{ after: '', key: l.key, from: null }]); d.eqs = Object.assign({}, d.eqs, { [l.key]: eqOf(l.key) }); }
      else if (l.act === 'taken') {
        const p = v31Slot(l.key); if (!p) { out.msg = EX[l.key].name + ' is no longer in today\'s workout.'; return false; }
        const opts = coachSwaps(pid, wmSlots(), p).map(o => o.key), to = l.to && (opts.includes(l.to) || alts(p.key).includes(l.to)) ? l.to : opts[0] || null; // read now, not when it was asked
        takenNote(p.key);
        if (to) { if (!daySwap(l.date, p.base, to)) { out.msg = EX[to].name + ' could not go in for ' + EX[p.key].name + '.'; return false; } }
        else { const dd = draft(l.date); dd.park = (dd.park || []).filter(x => x !== p.key).concat([p.key]); }
        l.text = EX[p.key].name + ' taken: ' + (to ? 'swapped to ' + EX[to].name : 'coming back to it later');
      }
      const dd = draft(l.date); dd.recovered = false; dd.updatedAt = Date.now(); persistDrafts();
      out.items.push({ k: 'swap', date: l.date, label: l.act === 'add' ? EX[l.key].name : 'today\'s workout', before, after: swapSig(l.date), to: l.key, i: i0 });
      if (l.act === 'taken' && l.text.indexOf('swapped to') > 0) { const to2 = Object.keys(EX).find(k => l.text.endsWith(EX[k].name)); if (to2) liveFollow(to2); }
      else { if ((l.act === 'park' || l.act === 'taken') && wm.cur === l.key) { const nx = wmSlots().find(x => x.key !== l.key && wmSets(x).next >= 0); if (nx) wmGoKey(nx.key); } wmLoadEx(); if (wm.mini) wmPillDraw(); else wmDraw(); } // version 33: by key
    }
    out.rows.push({ text: l.text, edit: 'lift' }); out.live = true; return true;
  }
  return true;
}
async function v31Commit(pid, lines) {
  const out = { items: [], rows: [], pre: {}, prof: {}, live: false, cheer: false, msg: '' }; let ok = true;
  for (const l of lines) { try { if (!(await v31Do(pid, l, out))) { ok = false; break; } } catch (e) { ok = false; break; } }
  Object.keys(out.prof).forEach(f => out.items.push({ k: 'prof', date: todayIso(), field: f, label: f === 'coachCi' ? 'check-in' : 'pain note', before: out.prof[f].before, after: autoSig(v31Prof(pid, f)) }));
  if (!ok) { await autoRevert(pid, out.items); return { failed: true, msg: (out.msg ? out.msg + ' ' : '') + 'I couldn\'t save that, so nothing changed. Try again in a moment.' }; }
  return out;
}
// Undo knows the new kinds: a profile field, and a cheer only for its first 10 seconds
const _autoStateV31 = autoState;
autoState = function (pid, it) {
  if (it.k === 'prof') return autoSig(v31Prof(pid, it.field)) === it.after ? 'same' : 'changed';
  if (it.k === 'mem') { const n = memNotes(pid).find(x => x.id === it.op.id); return !n ? 'gone' : n.text === it.op.text ? 'same' : 'changed'; }
  if (it.k === 'doc' && it.until && Date.now() > it.until) return 'gone';
  if (it.k === 'doc' && isFoodPath(it.path)) return 'gone'; // version 43: an old food, meal or restaurant save is never undone (no write to food)
  return _autoStateV31(pid, it);
};
const _autoRevertV31 = autoRevert;
autoRevert = async function (pid, items) {
  const P31 = items.filter(it => it.k === 'prof'), M31 = items.filter(it => it.k === 'mem'), rest = items.filter(it => it.k !== 'prof' && it.k !== 'mem' && !(it.k === 'doc' && isFoodPath(it.path))); // version 43: never a food-family write
  if (M31.length && !(await saveProfile(pid, { coachMem: { v: 1, notes: memUndoList(memNotes(pid), M31.map(it => it.op)) } }))) return false; // Version 44 (V44-10)
  if (P31.length) { const prof = logClone(state.data[pid].profile || {}); P31.forEach(it => { if (it.before == null) delete prof[it.field]; else prof[it.field] = logClone(it.before); }); prof.updatedAt = new Date().toISOString(); if (!(await write(PATH.profile(pid), prof))) return false; }
  return _autoRevertV31(pid, rest);
};
const v31IsX = l => typeof l.t === 'string' && l.t.charAt(0) === 'x';
const _autoCommitV31 = autoCommit;
autoCommit = async function (pid, cards) {
  const A = cards.auto; if (!A) return _autoCommitV31(pid, cards);
  const X = A.lines.filter(v31IsX), XH = A.held.filter(v31IsX);
  A.lines = A.lines.filter(l => !v31IsX(l)); A.held = A.held.filter(l => !v31IsX(l));
  const r = await _autoCommitV31(pid, cards);
  if (XH.length) cards.push({ id: uid(), kind: 'xheld', pid, lines: XH, title: 'Asks first: ' + XH.map(l => l.text).join('; ') });
  if (r && r.failed) return r;
  let card = r && r.card, res = r;
  if (X.length) {
    if (pid !== me() || lockShowing()) return { failed: true, msg: 'Nothing was saved: the profile was switched before the reply came back.' };
    const before = card ? null : scoreSnapshot(), o = await v31Commit(pid, X);
    if (o.failed) { if (card) { await autoRevert(pid, card.undo.items); cards.splice(cards.indexOf(card), 1); } render(); return o; }
    const rows = o.rows.map(x => ({ day: '', date: todayIso(), text: x.text, num: '', edit: x.edit || '', est: !!x.est, label: !!x.label, id: null, ids: null }));
    if (card) { card.rows = card.rows.concat(rows); card.undo.items = card.undo.items.concat(o.items); card.title = card.title + '; ' + X.map(l => l.text).slice(0, 3).join('; '); res = Object.assign({}, r, { live: r.live || o.live, cheer: o.cheer }); }
    else { card = { id: uid(), kind: 'done', pid, rows, undo: { items: o.items }, appliedAt: new Date().toISOString(), title: 'Done: ' + X.map(l => l.text).slice(0, 4).join('; ') }; cards.push(card); render(); res = { card, gained: celebrate('', { before }), logged: false, live: o.live, cheer: o.cheer }; }
  }
  if (card && X.length) card.undo.items.forEach(it => { if (it.k === 'swap') it.after = swapSig(it.date); else if (it.k === 'rebuild') it.after = rebuildSig(it.date); else if (it.k === 'lift') it.after = autoSig(model(it.date).ex[it.key] || null); }); // Version 44 (V44-3): how the workout looks once every change is in, or Undo asked about changes nobody made
  return res;
};
const _autoToastV31 = autoToast;
autoToast = function (who, mid, ci, r) {
  if (!r || !r.card || !r.cheer) return _autoToastV31(who, mid, ci, r);
  state.autoLast = { who, mid, ci, at: Date.now() };
  toastAction('Cheer sent to ' + P(otherPid(who)).name + (r.logged ? ' · logged' : ''), 'Undo', 'auto-undo-last', CHEER_UNDO_MS);
};
// version 43: the Done card's "from your label" chip and the day's food totals under it are gone (old cards show neither)

/* --- Held: changes that ask first ---
   version 43: every held delete was a food or meal (save_food), and held saves were food: a card with any of them is
   plain text, and a food or meal document is never deleted or written from here. */
const v31FoodLine = l => l.t === 'xdel' || l.t === 'xsave' || l.t === 'xprep'; // version 43: Version 42's held meal prep line too
ACT['v31-held'] = async el => {
  if (v31Busy) return; const cx = chatCtx(), who = cx && cx.who, path = who ? chatPath(who, el.dataset.m) : null, cur = path && getDoc(path), ci = Number(el.dataset.c), c = cur && cur.cards && cur.cards[ci];
  if (!c || c.kind !== 'xheld' || c.applied || c.pid !== me() || lockShowing() || c.lines.some(v31FoodLine)) return;
  const mark = async (o) => write(path, Object.assign({}, cur, { cards: cur.cards.map((x, i) => (i === ci ? Object.assign({}, x, o) : x)) }));
  if (el.dataset.no) { await mark({ applied: true, kept: true, appliedAt: new Date().toISOString() }); chatRedraw(); return; }
  v31Busy = true;
  try {
    const o = await v31Commit(me(), c.lines); if (o.failed) { toast(o.msg, 3600); return; } // over 10 changes from one message: they were held, and are done now
    await mark({ applied: true, appliedAt: new Date().toISOString() }); render(); chatRedraw();
  } finally { v31Busy = false; }
};

/* --- the cards in a bubble --- */
function v31CardHTML(who, m, c, i) {
  const at = 'data-m="' + esc(m.id) + '" data-c="' + i + '"';
  if (c.kind === 'log' || c.kind === 'done') return logCardHTML(who, m, c, i);
  if (c.kind === 'open' && !v31OpenOk(c)) return '<div class="ccard opencard" data-kind="open" data-screen="' + esc(c.screen) + '"><span>' + esc(c.title) + '</span></div>'; // version 43: plain text
  if (c.kind === 'open') return '<div class="ccard opencard" data-kind="open" data-screen="' + esc(c.screen) + '"><span>' + esc(c.title) + '</span><button type="button" class="small tint" data-a="v31-open" ' + at + '>' + esc(c.label || 'Open') + '</button></div>';
  if (c.kind === 'setting') return '<div class="ccard setcard' + (c.applied ? ' done' : '') + '" data-kind="setting"><span>' + esc(c.title) + '</span>' + (c.applied ? '<span class="chip good">Applied</span>' : c.undone ? '<span class="chip">Undone</span>' : V31_SET[c.key] ? '<button type="button" class="small tint" data-a="v31-set" ' + at + '>Apply</button>' : '') + '</div>'; // version 43: no Apply on an old calorie, protein or water card
  if (c.kind === 'xheld') return '<div class="ccard heldcard' + (c.applied ? ' done' : '') + '" data-kind="xheld"><span>' + esc(c.lines.map(l => l.text).join('; ')) + '</span>' + (c.applied ? '<span class="chip' + (c.kept ? '' : ' good') + '">' + (c.kept ? 'Kept' : c.lines.some(l => l.t === 'xdel') ? 'Deleted' : 'Done') + '</span>' : c.lines.some(v31FoodLine) ? '' : '<span class="row"><button type="button" class="small tint" data-a="v31-held" ' + at + '>Do it</button><button type="button" class="small" data-a="v31-held" data-no="1" ' + at + '>Keep</button></span>') + '</div>'; // version 43: no buttons on an old food card
  if (c.kind === 'together') {
    const ok = Array.isArray(c.okBy) ? c.okBy : c.applied ? PIDS.slice() : [], mine = ok.includes(me()), all = PIDS.every(p => ok.includes(p));
    return '<div class="ccard togcard' + (all ? ' done' : '') + '" data-kind="together"><span>' + esc(c.title) + '</span><span class="tiny muted togstate">' + PIDS.map(p => esc(P(p).name) + (ok.includes(p) ? ' applied' : ' waiting')).join(' · ') + '</span>' +
      (all ? '<span class="chip good">Applied by both</span>' : mine ? '<span class="chip">You applied</span>' : '<button type="button" class="small tint" data-a="chat-apply" ' + at + '>Apply for me</button>') + '</div>';
  }
  return '<div class="ccard' + (c.applied ? ' done' : '') + '" data-kind="' + esc(c.kind) + '"><span>' + esc(c.title) + '</span>' + (c.applied ? '<span class="chip good">Applied</span>' : '<button type="button" class="small tint" data-a="chat-apply" ' + at + '>Apply</button>') + '</div>';
}
const _bubbleHTMLV31 = bubbleHTML;
bubbleHTML = function (who, m, label) {
  const cs = (m && m.cards) || [];
  if (!m || (!m.photo && !cs.some(c => V31_KINDS.includes(c.kind)))) return _bubbleHTMLV31(who, m, label);
  let h = _bubbleHTMLV31(who, Object.assign({}, m, { cards: [] }), label);
  if (m.photo) h = h.replace('<p class="ctext">', '<span class="chip photochip tiny">Photo sent · not kept</span><p class="ctext">');
  const at = h.indexOf('</div>'); return at < 0 ? h : h.slice(0, at) + cs.map((c, i) => v31CardHTML(who, m, c, i)).join('') + h.slice(at);
};
// Team chat: a partner day is applied by each of them, for their own plan only
const _chatApplyV31 = ACT['chat-apply'];
ACT['chat-apply'] = async el => {
  const cx = chatCtx(), who = cx && cx.who, mid = el.dataset.m, ci = Number(el.dataset.c), path = who ? chatPath(who, mid) : null, cur = path && getDoc(path), c = cur && cur.cards && cur.cards[ci];
  if (!c || c.kind !== 'together' || who !== 'team') return _chatApplyV31(el);
  const pid = me(), ok = Array.isArray(c.okBy) ? c.okBy.slice() : c.applied ? PIDS.slice() : []; if (ok.includes(pid) || lockShowing() || !c.plans || !c.plans[pid]) return;
  if (c.date < todayIso()) { toast('That day has passed.'); return; }
  if (!(await savePlan(pid, c.date, { plan: c.plans[pid], when: c.when || null, by: 'coach', with: otherPid(pid) }))) return;
  ok.push(pid); const all = PIDS.every(p => ok.includes(p));
  if (!(await write(path, Object.assign({}, cur, { cards: cur.cards.map((x, i) => (i === ci ? Object.assign({}, x, { okBy: ok, applied: all, appliedAt: new Date().toISOString(), appliedBy: pid }) : x)) })))) return;
  render(); chatRedraw(); toast('Applied for you: ' + (PLAN_WORD[c.plans[pid]] || c.plans[pid]) + ' on ' + shortD(c.date) + (all ? '.' : '. ' + P(otherPid(pid)).name + ' taps Apply for theirs.'), 3600);
};

/* --- the tool list: grouped, the most used first, every one checked for the 1 KB limit --- */
const _chatToolsV31 = chatTools;
chatTools = function (who, cards) {
  let list = _chatToolsV31(who, cards);
  if (who === 'team') return list.map(t => (t.name === 'propose_together' ? Object.assign({}, t, { description: t.description + ' Each of them taps Apply for their own plan; nothing changes for anyone until they do.' }) : t));
  if (who !== me() || lockShowing()) return list;
  const old = {}; list.forEach(t => { old[t.name] = t; });
  list = list.filter(t => !V31_LOOKUPS.includes(t.name)); // version 43: get_day and log_it carry no food totals or label notes
  list.push(v31LookTool(who, old), v31CheckTool(who, cards), v31CheerTool(who, cards), v31SetTool(who, cards), v31ButtonTool(who, cards));
  if (P(who).plan === 'program') list.push(v31LiveTool(who, cards));
  const rank = n => { const i = V31_ORDER.indexOf(n); return i < 0 ? 99 : i; };
  return list.sort((a, b) => rank(a.name) - rank(b.name));
};

/* --- what the coach is told it can do --- */
function v31PromptBlock(who) {
  const o = P(otherPid(who)).name, pain = v31Pain(who), prog = P(who).plan === 'program';
  return '\n\nWHAT YOU CAN DO (all in this chat, all theirs only; never say "I can\'t do that from here" when a tool below does it):\n' +
    '- Log activities, lifts, sleep, weigh-ins and plans: log_it.\n' +
    '- look_up: workouts, an exercise\'s history, a plan, and a weekly review (weeks 1 to 8: use for "how did my week go").\n' +
    '- check_in: "I\'m wiped" logs today\'s check-in (it drives today\'s suggestion); "my knee hurts" logs a pain note (it is also kept in memory). Never diagnose.\n' +
    (prog ? '- live_workout: in a workout in progress, log sets, skip, park, taken (swap), add, or a Finish button. "Start my workout": a Start button only; never start or finish a workout yourself.\n' : '- show_button start: a Start button for today; never start a workout yourself.\n') +
    '- send_cheer: the app\'s cheer for ' + o + ', Undo for 10 seconds. A partner day for both is planned in the Team chat, where each taps Apply.\n' +
    '- change_setting: rest timers, coach tips, animations, sound, haptics, weekly goals, gym, sleep goal, the morning reminder time' + (prog ? ', program split and day order, deload week, a stalled lift' : '') + '. It is a card with Apply.\n' +
    '- show_button: a button that opens a how-to, a day in History, What the coach knows, or a setting. "How do I do face pulls?": a short answer plus an Open how-to button.\n' +
    '- A photo may come with their message. A gym machine: say which exercise it is and add show_button howto. Food, a drink or a label: the app tracks workouts only now; say so once, briefly and kindly, and log nothing.\n' +
    'You never change passcodes, sharing, backups, bulk deletes, or ' + o + '\'s data or settings. When they ask, give the exact taps: passcode ' + V31_TAPS.passcode + '; backup ' + V31_TAPS.backup + '; sharing ' + V31_TAPS.sharing + '; deleting many entries ' + V31_TAPS.delete + '; ' + o + '\'s settings: ' + V31_TAPS.partner + '.' +
    (pain.length ? '\nPAIN NOTES they told you (last ' + PAIN_DAYS + ' days): ' + pain.map(x => x.date + ' ' + x.text + (x.area ? ' (' + AREAS[x.area] + ')' : '')).join('; ') + '.' : '') +
    (P(who).coachCi && P(who).coachCi.date === todayIso() ? '\nTODAY\'S CHECK-IN (told to you): ' + CHECKIN_WORDS[P(who).coachCi.choice] + '.' : '');
}
const _chatPromptV31p = chatPrompt;
chatPrompt = function (who, msgs) {
  let p = _chatPromptV31p(who, msgs); if (who === 'team' || who !== me()) return p;
  p = p.replace(' You cannot change passcodes, settings or sharing.', '')
    .replace('To change anything (a plan, a swap, a workout), use a proposal tool: the person sees a card and taps Apply; you never write anything yourself.', 'Changes go through your tools (see WHAT YOU CAN DO); settings are a card with Apply.'); // version 43: no label entries
  const i = p.indexOf('\n\n--- EARLIER'); const add = v31PromptBlock(who);
  return i < 0 ? p + add : p.slice(0, i) + add + p.slice(i);
};
