/* ---------- Version 29: the coach does it for you, with Undo ---------- */
// In a person's own chat the coach logs food, water, activities, lifts and sleep, sets plans and swaps exercises (in a
// workout in progress too) as part of their send: no Apply or Log it tap. The changes are saved after the reply comes
// back and before it is drawn, while "Coach is typing" still shows, so a reply that never arrives changes nothing.
// The reply carries a Done card: every change with its numbers, Edit on each line, and one Undo for the whole card that
// works for the rest of the day. Undo reads each entry as it is now (never a copy kept from before) and takes back only
// those changes; an entry that was changed since is asked about first.
// It still asks first, with the Version 26 card and its button: to delete anything, to change a day more than one day
// back, and for more than 10 changes from one message. An unclear amount or food gets one short question instead.
// Never the partner's data, never from the Team chat, never passcodes, sharing or settings (a swap "from now on"
// changes a setting, so it stays a card with Apply). Pop-up tips are separate and still need a tap.
const AUTO_MAX = 10;
const autoHash = s => { let x = 5381; s = String(s); for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return (x >>> 0).toString(36); };
const autoSig = v => autoHash(canon(v));
const autoSt = cards => cards.auto || (cards.auto = { lines: [], held: [], over: false });
const autoWhy = l => (l.t === 'del' ? 'it deletes something' : l.date < addDays(todayIso(), -1) || (l.t === 'fmove' && l.from < addDays(todayIso(), -1)) ? 'it changes a day more than one day back' : l.late ? 'it is just after midnight and they named no day, so it goes on ' + dayFull(l.date) + ' unless they switch the day' : '');
const autoText = l => (l.t === 'move' ? 'Moved ' + l.word + ' to ' + dayLong30(l.date) + ': ' + l.keys.map(k => EX[k].name).join(', ') : l.t === 'rebuild' ? 'Today\'s workout: ' + rebuildTitle(l) : l.t === 'swap' ? EX[l.to].name + ' instead of ' + EX[l.from].name + (l.always ? ', from now on' : ', today') : l.t === 'plan' && l.workout ? 'Workout on ' + shortD(l.date) + ': ' + l.workout.map(x => EX[x.key].name).join(', ') : (l.date !== todayIso() ? l.date + ': ' : '') + logLineText(l)) + (logNumText(l) ? ' (' + logNumText(l) + ')' : '') + (l.src === 'Estimate' ? ' est.' : '');

// The tools hand lines here. They are saved later, as part of the send; this only sorts them.
function autoPush(cards, lines) {
  const A = autoSt(cards), go = lines.filter(l => !autoWhy(l)), hold = lines.filter(l => autoWhy(l));
  if (!A.over && A.lines.length + A.held.length + lines.length > AUTO_MAX) { A.over = true; A.held = A.held.concat(A.lines); A.lines = []; }
  if (A.over) { A.held = A.held.concat(lines); return { ok: true, saved: [], asking_first: lines.map(autoText), note: 'More than ' + AUTO_MAX + ' changes from one message, so nothing is saved: a card lists them and asks first. Tell them to check it and tap Log it.' }; }
  A.lines = A.lines.concat(go); A.held = A.held.concat(hold);
  const r = { ok: true, saved: go.map(autoText) };
  if (go.length) r.note = 'Saved as part of their message (a Done card under your reply lists them with Undo). Tell them what you did, with the numbers.';
  if (hold.length) { r.asking_first = hold.map(autoText); r.why = hold.map(autoWhy).filter((x, i, a) => a.indexOf(x) === i).join('; '); r.note = (r.note ? r.note + ' ' : '') + 'Not saved yet: a card asks them first, because ' + r.why + '. Tell them to tap Log it if it looks right.'; }
  return r;
}
async function autoEntries(pid, cards, i, cache) {
  if (me() !== pid || lockShowing()) throw new Error('This profile is not open now. Nothing can be logged.');
  const list = Array.isArray(i.entries) ? i.entries.slice(0, 40) : []; if (!list.length) throw new Error('Give at least one entry.');
  for (const e of list) { const ty = lower(e && e.type); if (ty === 'food' && !(num(e.qty) > 0)) throw new Error('How much of "' + String(e.ref || 'that food') + '" is unclear. Log nothing yet: ask them one short question (how many or how much).'); }
  let lines = []; for (const e of list) (await logLinesFilled(pid, e || {}, cache)).forEach(l => lines.push(l));
  const bad = lines.map(logCheck).find(Boolean); if (bad) throw new Error(bad + ' Ask them one short question instead of guessing.');
  if (lines.filter(l => l.t === 'del').length > LOG_MAX_DEL) throw new Error('At most ' + LOG_MAX_DEL + ' deletes at once.');
  // version 41: one version of a food on the card (the other is a Switch on its line), and the day said back
  const A = autoSt(cards), said = (logDayNow && logDayNow.text) || '', d1 = logDedupe(lines, A.lines, said), d2 = logDedupe(d1.lines, A.held, said); lines = d2.lines;
  const r = lines.length ? autoPush(cards, lines) : { ok: true, saved: [] }, notes = d1.notes.concat(d2.notes), days = Array.from(new Set(A.lines.concat(A.held).filter(l => LOG_DAY_T.includes(l.t)).map(l => l.date))).sort();
  if (days.length) { r.day = days.map(dayFull).join(' and '); r.note = (r.note ? r.note + ' ' : '') + 'Name the day in your reply: ' + r.day + '.'; }
  const late = A.lines.concat(A.held).find(l => l.late); if (late) r.note += ' It is just after midnight and they named no day, so the card puts it on ' + dayFull(late.date) + ': say so, and that they can switch the day on the card.';
  if (notes.length) { r.same_food = notes; r.note = (r.note ? r.note + ' ' : '') + notes.join(' '); }
  return r;
}

/* --- the tools: same lookups as before; the ones that changed things now do it --- */
const _logToolsV26 = logTools;
logTools = function (pid, cards) {
  const cache = {};
  return _logToolsV26(pid, cards).map(t => (t.name !== 'propose_log' ? t : {
    name: 'log_it',
    description: 'Log or change entries in their own log. Saved as part of their message, no tap needed; your reply gets a Done card with the numbers and Undo. Put every entry from their message in one call; each follows LOG ENTRIES in the instructions. Deletes, days more than one day back, and more than 10 changes are not saved: a card asks them first. Every food needs qty: if the amount is unclear, ask instead of calling this.',
    inputSchema: t.inputSchema,
    execute: i => autoEntries(pid, cards, i || {}, cache)
  }));
};
const _chatToolsV28 = chatTools;
chatTools = function (who, cards) {
  const list = _chatToolsV28(who, cards); if (who === 'team' || who !== me()) return list; // the Team chat keeps its cards with Apply
  const mine = () => { if (me() !== who || lockShowing()) throw new Error('This profile is not open now. Nothing can be changed.'); };
  const exKey = x => (EX[x] ? x : Object.keys(EX).find(k => EX[k].name.toLowerCase() === String(x || '').toLowerCase()) || null);
  return list.map(t => {
    if (t.name === 'propose_plan') return { name: 'plan_day', description: 'Set their plan for a day (today or later). Saved as part of their message, with Undo on the Done card. plan is one of: ' + planKeys(who).join(', ') + '. when: am or pm (optional).', inputSchema: t.inputSchema,
      execute: i => { mine(); const d = vDate(i.date); if (!d || d < todayIso()) throw new Error('Use today or a later date, YYYY-MM-DD.'); if (!planKeys(who).includes(i.plan)) throw new Error('plan must be one of ' + planKeys(who).join(', ')); return autoPush(cards, [{ t: 'plan', plan: i.plan, when: i.when === 'am' || i.when === 'pm' ? i.when : null, date: d }]); } };
    if (t.name === 'propose_workout' && P(who).plan === 'program') return { name: 'plan_workout', description: 'Set a workout as their plan for a day (today or later): title (what you call it), exercises with sets, reps and weight in lb (weight null for bodyweight), and cardio when a cardio part comes first (name, minutes). For today it replaces today\'s workout at once, a workout in progress too. If sets are already logged today they are never changed: the plan is saved and they pick Switch or Keep on the card and on Train; say so. Saved as part of their message, with Undo on the Done card.', inputSchema: wkSchema41(t.inputSchema),
      execute: i => { mine(); const d = vDate(i.date); if (!d || d < todayIso()) throw new Error('Use today or a later date.'); const w = (Array.isArray(i.exercises) ? i.exercises : []).slice(0, 10).map(x => ({ key: exKey(x.exercise), sets: clamp(Math.round(Number(x.sets) || 3), 1, 6), reps: clamp(Math.round(Number(x.reps) || 10), 1, 30), w: isNum(Number(x.weight)) && x.weight != null ? Math.max(0, Number(x.weight)) : null })).filter(x => x.key);
        if (!w.length) throw new Error('Name the exercises from the list.');
        const title = String(i.title || '').trim().slice(0, 40), pre = preOf41(i.cardio); // version 41: the title and a cardio part first are saved with the plan
        if (d === todayIso() && loggedToday41(d)) { const r = autoPush(cards, [Object.assign({ t: 'plan', plan: 'lift', workout: w, title, date: d, ask: true }, pre ? { pre } : null)]); r.note = (r.note ? r.note + ' ' : '') + 'Sets are already logged today, so they stay as they are. The plan is saved: they choose "Switch to the coach\'s plan (keeps your logged sets)" or "Keep what I started" on the card or on Train. Tell them that.'; return r; }
        if (d === todayIso()) return autoPush(cards, [Object.assign({ t: 'rebuild', date: d, day: null, keys: w.map(x => x.key), workout: w, title: title || 'Workout', label: title || COACH_WK41 }, pre ? { pre } : null)]);
        return autoPush(cards, [Object.assign({ t: 'plan', plan: 'lift', workout: w, title, date: d }, pre ? { pre } : null)]); } };
    if (t.name === 'propose_workout') return { name: 'plan_workout', description: 'Set a workout as their plan for a day (today or later): exercises with sets, reps and weight in lb (weight null for bodyweight). Saved as part of their message, with Undo on the Done card.', inputSchema: t.inputSchema,
      execute: i => { mine(); const d = vDate(i.date); if (!d || d < todayIso()) throw new Error('Use today or a later date.'); const w = (Array.isArray(i.exercises) ? i.exercises : []).slice(0, 10).map(x => ({ key: exKey(x.exercise), sets: clamp(Math.round(Number(x.sets) || 3), 1, 6), reps: clamp(Math.round(Number(x.reps) || 10), 1, 30), w: isNum(Number(x.weight)) && x.weight != null ? Math.max(0, Number(x.weight)) : null })).filter(x => x.key);
        if (!w.length) throw new Error('Name the exercises from the list.'); return autoPush(cards, [{ t: 'plan', plan: 'lift', workout: w, title: String(i.title || '').slice(0, 40), date: d }]); } };
    if (t.name === 'propose_swap') return { name: 'swap_exercise', description: 'Swap a planned exercise for another that works the same muscles, at once, with Undo. when: today (today\'s workout, a workout in progress too), or always (they never want it: it leaves today\'s workout if not started yet, nothing else in it changes, and every future workout uses the other one). to is optional with always (the best match is picked).', inputSchema: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' }, when: { type: 'string', enum: ['today', 'always'] } }, required: ['from'] },
      execute: async i => {
        mine();
        if (i.when === 'always') { // Version 33: "never use this": done at once, today (if not started) and from now on
          const a = exKey(i.from); if (!a) throw new Error('Name the exercise from the list.');
          const t0 = todayIso(), m0 = model(t0), k0 = kindFor(t0, m0), slots = DAYS[k0] ? plannedFor(t0, k0, m0, true) : [], s0 = slots.find(x => x.key === a) || slots.find(x => x.base === a) || null;
          let b = i.to ? exKey(i.to) : null;
          if (i.to && !b) throw new Error('Name the other exercise from the list.');
          if (!b) b = (s0 ? coachSwaps(who, slots, s0).map(o => o.key) : []).concat(alts(a)).find(k => k !== a && EX[k] && !coachOut(who, k) && !slots.some(x => x.key === k)) || null;
          if (!b || a === b) throw new Error('No other exercise works the same muscles as ' + EX[a].name + '. Name one.');
          const ok = alts(a).includes(b) || (MOVE_MUS[MOVE_OF[a]] || [])[0] === (MOVE_MUS[MOVE_OF[b]] || [])[0]; if (!ok) throw new Error(EX[b].name + ' does not work the same muscles as ' + EX[a].name + '.');
          return autoPush(cards, [{ t: 'swap', always: true, from: a, to: b, base: s0 ? s0.base : null, date: t0 }]);
        }
        const a = exKey(i.from), b = exKey(i.to); if (!a || !b || a === b) throw new Error('Use two different exercises from the list.');
        const ok = alts(a).includes(b) || (MOVE_MUS[MOVE_OF[a]] || [])[0] === (MOVE_MUS[MOVE_OF[b]] || [])[0]; if (!ok) throw new Error(EX[b].name + ' does not work the same muscles as ' + EX[a].name + '.');
        const s = swapSlot(todayIso(), a); if (!s) throw new Error(EX[a].name + ' is not in today\'s workout.');
        return autoPush(cards, [{ t: 'swap', from: a, to: b, base: s.base, date: todayIso() }]);
      } };
    return t;
  }).concat(P(who).plan === 'program' ? [{
    name: 'change_today',
    description: 'Change today\'s lift workout at once, a workout in progress too (open or minimized): day switches today to that session (push, pull, legs, fba, fbb); exercises (names from the list) set a custom one. Sets already logged stay; exercises not started are replaced. When they don\'t want something today ("not feeling legs"), call it right away with drop. Undo is on the Done card.',
    inputSchema: { type: 'object', properties: { drop: { type: 'array', items: { type: 'string' }, maxItems: 6, description: 'What they don\'t want today: body parts (legs, chest, back, shoulders, arms, core) or exercise names. The app rebuilds today from this week\'s sets and moves a body part to a later day.' }, day: { type: 'string', enum: Object.keys(DAYS) }, exercises: { type: 'array', items: { type: 'string' }, maxItems: 10 }, why: { type: 'string' } } },
    execute: i => {
      mine();
      if (Array.isArray(i.drop) && i.drop.length && !DAYS[i.day] && !(Array.isArray(i.exercises) && i.exercises.length)) {
        // Version 33: only exercises named (no body part): they come out of today's list, if not started, and nothing else changes
        const D = dropParse(i.drop), t0 = todayIso(), m0 = model(t0), k0 = kindFor(t0, m0);
        if (D.keys.length && !D.mus.length && DAYS[k0]) {
          const cur = plannedFor(t0, k0, m0, true).map(p => p.key), out = cur.filter(k => D.keys.includes(k) && !setsLogged(m0, k));
          if (!out.length) throw new Error(D.keys.map(k => EX[k].name).join(', ') + (D.keys.some(k => cur.includes(k)) ? ' already has sets logged; it stays.' : ' is not in today\'s workout.') + ' Today: ' + cur.map(k => EX[k].name).join(', '));
          const lab = (m0.rebuild && m0.rebuild.label) || (wm && liveOn(who, t0) ? wm.plan.title : '') || DAYS[k0].name;
          return autoPush(cards, [{ t: 'rebuild', date: t0, day: null, keys: cur.filter(k => !out.includes(k)), title: lab, label: lab, why: 'No ' + listAnd(out.map(k => EX[k].name.toLowerCase())) + ' today.' }]);
        }
        // Version 30: rebuilt from the week, not just cut down
        const x = smartToday(me(), todayIso(), i.drop); if (!x) throw new Error('Name a body part (legs, chest, back, shoulders, arms, core) or an exercise from the list.');
        return Object.assign(autoPush(cards, [{ t: 'rebuild', date: todayIso(), day: x.kind, keys: x.keys, title: x.label, label: x.label, why: x.why, move: x.move }]), { why_line: x.why, minutes: { before: x.min0, now: x.min1 } });
      }
      const day = DAYS[i.day] ? i.day : null, keys = (Array.isArray(i.exercises) ? i.exercises : []).slice(0, 10).map(exKey).filter(Boolean);
      if (!day && !keys.length) throw new Error('Give day or exercises.');
      if (!day && !DAYS[kindFor(todayIso(), model(todayIso()))]) throw new Error('Today is not a lift day: give day.');
      const list = keys.length ? keys : DAYS[day].phases[phaseOf(todayIso())];
      return autoPush(cards, [{ t: 'rebuild', date: todayIso(), day, keys: list, title: day ? DAYS[day].name : 'Workout' }]);
    }
  }] : []);
};
const _chatPromptV28 = chatPrompt;
chatPrompt = function (who, msgs) {
  let p = _chatPromptV28(who, msgs); if (who === 'team') return p;
  p = p.replace('then call propose_log ONCE with every entry', 'then call log_it ONCE with every entry')
    .replace(/Then say in a sentence what the card holds and that nothing is saved until they tap Log it\./, 'It is saved as part of their message: say what you logged, with the numbers. If an amount or food is unclear, ask one short question instead of guessing. When find_food has nothing, use an estimate entry and say it is an estimate. Deletes, days more than one day back and more than 10 changes are asked about on a card: tell them to tap Log it.')
    .replace('LOG ENTRIES (for propose_log)', 'LOG ENTRIES (for log_it)');
  return p + '\nYou act for them in this chat: plan_day, plan_workout and swap_exercise (today) are saved at once, like log_it, and every change shows on a Done card with Undo. Only their own log, never ' + P(otherPid(who)).name + '\'s.' +
    (P(who).plan === 'program' ? '\nTODAY\'S WORKOUT: when they say they don\'t want something today ("not feeling legs", "no legs today"), call change_today right away with a session without it. Never only say it. A workout in progress follows at once.' +
      '\nNEVER AGAIN ("never give me this", "I hate this one", "don\'t show it again"): call swap_exercise with when always (to optional). It is done at once: it leaves today\'s workout if not started yet, nothing else in today\'s workout changes, and every future workout uses the other one. Don\'t rebuild today with change_today for it. Each change stacks on today\'s workout as it is now.' : '');
};

/* --- saving, as part of the send --- */
function liftPersist(pid, date, d) { // the day's lifts saved the way Log it saves them (live: the draft the workout reads)
  d.recovered = false; d.updatedAt = Date.now();
  if (liveOn(pid, date)) { persistDrafts(); return Promise.resolve(true); }
  return (async () => {
    const spath = PATH.session(pid, date), r = parseDraft(date, d);
    if (r.kind === 'none') { const cur = getDoc(spath); if (cur && ((cur.acts || []).some(a => a && !isHk(a)) || (cur.treadmill && cur.treadmill.minutes > 0))) return true; if (!(await write(spath, null))) return false; delete state.drafts[date]; persistDrafts(); return true; }
    if (r.errors.length) return false;
    r.doc.coachEx = d.coachEx; await saveRecord(date, r.doc); return !(state.status[date] && state.status[date].s === 'failed');
  })();
}
/* --- Version 29: the coach changes today's workout, and a workout in progress follows at once --- */
// What the change touches in the day's draft (and the live title), for Undo: put back exactly.
const REBUILD_F = ['kindSel', 'rebuild', 'order', 'park', 'swaps', 'split', 'cut', 'eqs', 'addon', 'addonWhy', 'ex', 'wlist']; // version 33: wlist, the stored list and the exercise on screen
const rebuildSnap = d => { const o = {}; REBUILD_F.forEach(k => { o[k] = d[k] === undefined ? undefined : logClone(d[k]); }); o.wmTitle = d.wm ? d.wm.title : undefined; return o; };
const rebuildSig = date => { const m = model(date), o = rebuildSnap(m); delete o.ex; if (o.wlist) o.wlist = { kind: o.wlist.kind, list: o.wlist.list }; return autoSig(o); }; // moving on in the workout is not a change
const swapSig = date => { const o = swapSnap(model(date)); if (o.wlist) o.wlist = { kind: o.wlist.kind, list: o.wlist.list }; return autoSig(o); }; // version 33: the exercise on screen is not part of it
const rebuildTitle = l => (l.label || (DAYS[l.day] ? DAYS[l.day].name : l.title || 'Workout')) + ' (' + l.keys.map(k => EX[k].name).join(', ') + ')';
const setsLogged = (m, k) => !!(m.ex[k] && m.ex[k].reps.some(r => r !== '' && r != null));
/* --- Version 41: the coach's planned workout keeps its name, its sets, reps and weights, and a cardio part first --- */
const COACH_WK41 = 'The coach\'s workout'; // the name when the coach gave none
const wkSchema41 = sc => { const o = JSON.parse(JSON.stringify(sc || { type: 'object', properties: {} })); o.properties = Object.assign({}, o.properties, { cardio: { type: 'object', properties: { name: { type: 'string' }, minutes: { type: 'number' } } } }); return o; };
const preOf41 = c => { const m = c && Math.round(Number(c.minutes)); return m > 0 ? { name: clipWords(String(c.name || '').trim() || 'Treadmill run', 40), min: clamp(m, 1, 180) } : null; };
const preText41 = pre => pre.name + ' · ' + pre.min + ' min';
const loggedToday41 = date => { const m = model(date); return Object.keys(m.ex || {}).some(k => EX[k] && setsLogged(m, k)); };
// what a coach plan line saves with the plan: its name, the cardio part and, when sets were logged first, the choice
// after the save: does Train show the coach's workout for today (its name, every exercise, the sets planned)?
function planCheck41(pid, lines) {
  const out = [];
  lines.filter(l => l.t === 'rebuild' && Array.isArray(l.workout) && l.date === todayIso()).forEach(l => {
    const w = dayWorkout(pid, l.date); if (!w) { out.push('Train does not show this workout yet'); return; }
    if (l.label && w.title !== l.label) out.push('Train shows it as ' + w.title);
    const gone = l.workout.filter(x => !w.keys.includes(x.key)); if (gone.length) out.push(gone.map(x => EX[x.key].name).join(', ') + ' is not in today\'s list');
    const off = l.workout.filter(x => w.keys.includes(x.key) && isNum(x.sets) && (specFor(x.key, l.date) || {}).sets !== x.sets); if (off.length) out.push(off.map(x => EX[x.key].name).join(', ') + ' does not show ' + off[0].sets + ' sets');
  });
  return out;
}
const planMeta41 = l => ({ title: (l.t === 'rebuild' ? (l.label !== COACH_WK41 ? l.label : '') : l.title) || null, pre: l.pre || null, choice: l.ask ? 'ask' : null });
// Sets already logged stay; exercises not started are replaced by the new ones. Returns the draft as it was, or null.
function dayRebuild(date, day, keys, workout, meta) {
  const m0 = model(date), k0 = kindFor(date, m0), kind = DAYS[day] ? day : k0; if (!DAYS[kind]) return null;
  const keep = (DAYS[k0] ? plannedFor(date, k0, m0, true) : []).map(p => p.key).filter(k => setsLogged(m0, k));
  Object.keys(m0.ex || {}).forEach(k => { if (EX[k] && setsLogged(m0, k) && !keep.includes(k)) keep.push(k); });
  const list = (keys && keys.length ? keys : DAYS[kind].phases[phaseOf(date)]).filter((k, i, a) => EX[k] && !keep.includes(k) && a.indexOf(k) === i);
  const d = draft(date), before = rebuildSnap(d);
  d.kindSel = kind; d.rebuild = Object.assign({ kind, keep, keys: list, at: new Date().toISOString(), by: 'coach' }, meta && meta.label ? { label: String(meta.label).slice(0, 60) } : null, meta && meta.why ? { why: String(meta.why).slice(0, 220) } : null,
    Array.isArray(workout) && workout.length ? { rx: workout.filter(x => x && EX[x.key]).map(x => ({ key: x.key, sets: isNum(x.sets) ? x.sets : null, reps: isNum(x.reps) ? x.reps : null, w: isNum(x.w) ? x.w : null })) } : null); d.order = keep.concat(list); d.park = []; // version 41: each exercise's sets, reps and weight (rx)
  // Version 33: a live lift's stored list becomes exactly this: what has sets, then the new exercises (on top of the
  // list as the last change left it). A swap made after sets were logged is part of what is kept, so it is not added again.
  const given = (keys || []).filter((k, i, a) => EX[k] && a.indexOf(k) === i), seq = keep.filter(k => !given.includes(k)).concat(given.filter(k => keep.includes(k) || list.includes(k))); // the order given, with anything logged it left out first
  if (liveListOf(d)) { d.order = seq.length ? seq : keep.concat(list); d.wlist = { kind, list: d.order.map(k => ({ base: k, key: k })), cur: d.wlist.cur }; d.split = (Array.isArray(d.split) ? d.split : []).filter(x => x && keep.includes(x.key)); keep.concat(list).forEach(k => { if (d.swaps && d.swaps[k] != null && d.swaps[k] !== k) delete d.swaps[k]; }); }
  (workout || []).forEach(x => { if (x.w != null && list.includes(x.key) && !setsLogged(d, x.key)) d.ex[x.key] = { w: String(x.w), reps: [] }; });
  if (d.wm && (DAYS[day] || (meta && meta.label))) d.wm.title = meta && meta.label ? String(meta.label).slice(0, 60) : DAYS[kind].name;
  d.recovered = false; d.updatedAt = Date.now(); persistDrafts();
  return before;
}
// The live screen follows: the current exercise stays if it has sets; otherwise it moves to the first one with sets to do.
function liveRebuildFollow(curKey) {
  if (!wm || wm.plan.kind !== 'lift') return;
  const kind = wmKind(), d = state.drafts[wm.date]; if (DAYS[kind]) { wm.plan.day = kind; if (d && d.wm && d.wm.title) wm.plan.title = d.wm.title; }
  // Version 33: the same exercise and set stay on screen when the exercise is still in the list (by key, not by
  // index); when it was taken out, the next one not yet started. wmSeat does both.
  wm.takenOpen = false; wm.nfOpen = false; wm.swap = false; wm.edit = null; wm.err = '';
  if (!(wm.view === 'rest' && wm.rest) && wm.view !== 'finish' && wm.view !== 'start') wm.view = 'main';
  wmLoadEx(); if (wm.rest) restStore(); if (wm.mini) { wmPillDraw(); render(); } else wmDraw();
}
const liveCurKey = () => (wm && wm.plan.kind === 'lift' && wm.i >= 0 ? (wmSlots()[wm.i] || {}).key || null : null);
// What the coach sees of a workout in progress (open or minimized)
function liveContext(pid) {
  if (!wm || wm.pid !== pid || wm.date !== todayIso()) return '';
  if (wm.plan.kind !== 'lift') return 'WORKOUT IN PROGRESS (' + (wm.mini ? 'minimized' : 'open') + '): ' + (wm.plan.title || 'workout') + '.';
  const sl = wmSlots(), m = wmM(), cur = sl[wm.i];
  const done = sl.filter(p => setsLogged(m, p.key)).map(p => EX[p.key].name + ' ' + m.ex[p.key].reps.filter(x => x !== '' && x != null).length + ' set(s) logged');
  const left = sl.filter(p => wmSets(p).next >= 0 && p !== cur).map(p => EX[p.key].name);
  return 'WORKOUT IN PROGRESS (' + (wm.mini ? 'minimized' : 'open on screen') + '): ' + (wm.plan.title || 'Lift') + ' (' + (DAYS[wmKind()] ? DAYS[wmKind()].name : '') + ' day). ' +
    (cur ? 'Current exercise: ' + EX[cur.key].name + (setsLogged(m, cur.key) ? ' (started)' : ' (not started)') + '. ' : 'On the warm-up. ') +
    'Sets logged: ' + (done.join('; ') || 'none yet') + '. Exercises left: ' + (left.join(', ') || 'none') + '. A change to today\'s workout (change_today, plan_workout for today, swap_exercise) reaches this workout at once; sets already logged stay.';
}

// what Undo needs, item by item, read right after saving
function autoUndoData(pid, lines, snap, beforeModels) {
  const items = [], dates = Array.from(new Set(lines.map(l => l.date).concat(lines.filter(l => l.t === 'fmove').map(l => l.from))));
  dates.forEach(date => {
    const fp = PATH.food(pid, date);
    if (fp in snap.docs) {
      const b = snap.docs[fp] || { items: [], water: 0 }, a = getDoc(fp) || { items: [], water: 0 }, bi = {};
      (b.items || []).forEach(x => { bi[x.id] = x; });
      const fresh = !snap.docs[fp] || undefined; // the day had no food doc: Undo removes it again if it is left empty
      (a.items || []).forEach(x => { if (!bi[x.id]) items.push({ k: 'food', date, id: x.id, label: x.name, after: autoSig(x), fresh }); else if (canon(bi[x.id]) !== canon(x)) items.push({ k: 'food', date, id: x.id, label: x.name, before: bi[x.id], after: autoSig(x) }); });
      const ai = {}; (a.items || []).forEach(x => { ai[x.id] = true; }); (b.items || []).forEach((x, idx) => { if (!ai[x.id]) items.push({ k: 'food', date, id: x.id, label: x.name, gone: x, idx }); }); // version 41: taken off this day (a move): Undo puts it back where it was
      const dw = Math.round(((a.water || 0) - (b.water || 0)) * 10) / 10; if (dw) items.push({ k: 'water', date, delta: dw, label: 'water', after: a.water || 0, fresh });
    }
    const sp = PATH.session(pid, date);
    if (sp in snap.docs) {
      const ba = {}; ((snap.docs[sp] || {}).acts || []).forEach(x => { if (x) ba[x.id] = x; });
      ((getDoc(sp) || {}).acts || []).forEach(x => { if (!x || isHk(x)) return; if (!ba[x.id]) items.push({ k: 'act', date, id: x.id, label: x.name, after: autoSig(x) }); else if (canon(ba[x.id]) !== canon(x)) items.push({ k: 'act', date, id: x.id, label: x.name, before: ba[x.id], after: autoSig(x) }); });
    }
    const keys = Array.from(new Set(lines.filter(l => l.date === date && (l.t === 'lift' || l.t === 'ledit')).map(l => l.ex)));
    if (keys.length) {
      const b = beforeModels[date] || null, m = model(date);
      keys.forEach(key => items.push({ k: 'lift', date, key, label: EX[key].name, live: !!snap.live, before: { ex: b && b.ex && b.ex[key] ? logClone(b.ex[key]) : null, swaps: b ? logClone(b.swaps || {}) : {}, split: b && Array.isArray(b.split) ? b.split.some(x => x.key === key) : false, extra: b && b.extra ? b.extra[key] : undefined, cut: b && b.cut ? b.cut[key] : undefined, coachEx: b && Array.isArray(b.coachEx) ? b.coachEx.includes(key) : false }, swapsAfter: logClone(m.swaps || {}), after: autoSig(m.ex[key] || null) }));
    }
    [['sleep', PATH.sleep(pid, date)], ['plan', PATH.plan(pid, date)]].forEach(([w, p]) => { if (p in snap.docs) items.push({ k: 'doc', what: w, date, path: p, label: w, before: snap.docs[p], after: autoSig(getDoc(p)) }); });
    if (snap.weigh && date in snap.weigh) items.push({ k: 'weigh', date, label: 'weigh-in', before: snap.weigh[date], after: P(pid).weighIns[date] });
  });
  (snap.moved || []).forEach(x => items.push({ k: 'doc', what: 'plan', date: x.date, path: x.path, label: dayLong30(x.date) + '\'s plan', before: snap.docs[x.path], after: autoSig(getDoc(x.path)) }));
  (snap.rebuilds || []).forEach(x => items.push({ k: 'rebuild', date: x.date, label: 'today\'s workout', before: x.before, after: rebuildSig(x.date), i: x.i, title: x.title, day: x.day }));
  if (snap.settings) items.push({ k: 'settings', date: todayIso(), label: 'swap setting', before: snap.settings, after: autoSig(state.settings.swaps || {}) }); // version 33: "never use this"
  (snap.swaps || []).forEach(s => items.push({ k: 'swap', date: s.date, label: EX[s.to].name + ' swap', before: s.before, after: swapSig(s.date), to: s.to, i: s.i }));
  return { items };
}
// the card's lines: food by meal ("Logged breakfast: 2 Egg, 1 Toast · 290 cal, 18 g protein"), everything else one each
function autoRows(lines, undo) {
  const rows = [], t = todayIso(), foodIds = {}, actIds = {};
  undo.items.forEach(it => { if (it.k === 'food' && !it.before && !it.gone) (foodIds[it.date] = foodIds[it.date] || []).push(it.id); if (it.k === 'act' && !it.before) (actIds[it.date] = actIds[it.date] || []).push(it.id); });
  const groups = {};
  lines.forEach(l => {
    const day = l.date !== t ? l.date : '';
    if (l.t === 'food') {
      const g = l.date + '|' + l.meal, id = (foodIds[l.date] || []).shift();
      if (!groups[g]) { groups[g] = { day, date: l.date, text: 'Logged ' + MEAL_NAME[l.meal].toLowerCase() + ': ', parts: [], lines: [], ids: [], est: false }; rows.push(groups[g]); }
      groups[g].parts.push(fmtQty(l.qty) + ' ' + l.name); groups[g].lines.push(l); if (id) groups[g].ids.push(id); if (l.src === 'Estimate') groups[g].est = true;
      return;
    }
    const r = { day, date: l.date };
    if (l.t === 'water') { r.text = 'Logged water: ' + fmtQty(l.oz) + ' oz'; r.edit = 'fuel'; }
    else if (l.t === 'wset') { r.text = 'Set water for the day: ' + fmtQty(l.oz) + ' oz'; r.edit = 'fuel'; }
    else if (l.t === 'act') { r.text = 'Logged ' + l.name + ': ' + l.min + ' min' + (l.mi ? ', ' + fmtQty(l.mi) + ' mi' : ''); r.edit = 'act'; r.id = (actIds[l.date] || []).shift(); }
    else if (l.t === 'aedit') { r.text = 'Changed ' + l.name + ' to ' + l.min + ' min' + (l.mi ? ', ' + fmtQty(l.mi) + ' mi' : ''); r.edit = 'act'; r.id = l.id; }
    else if (l.t === 'lift' || l.t === 'ledit') { r.text = (l.t === 'lift' ? 'Logged ' : 'Changed ') + EX[l.ex].name + ': ' + liftSetsText(l.ex, l.sets); r.num = l.sets.length + ' set' + (l.sets.length === 1 ? '' : 's'); r.edit = 'lift'; }
    else if (l.t === 'sleep') { r.text = 'Logged sleep: ' + hm12(l.bed) + ' to ' + hm12(l.wake); r.num = hmText(sleepSpan(l.bed, l.wake)); r.edit = 'sleep'; }
    else if (l.t === 'weigh') { r.text = 'Logged weigh-in: ' + fmtQty(l.lb) + ' lb'; r.edit = 'me'; }
    else if (l.t === 'fedit') { r.text = 'Changed ' + l.name + ' to ' + fmtQty(l.qty) + ' × ' + l.unit + ', ' + MEAL_NAME[l.meal].toLowerCase(); r.edit = 'food'; r.ids = [l.id]; }
    else if (l.t === 'plan') { r.text = 'Planned ' + rel(l.date) + ': ' + (l.pre ? preText41(l.pre) + ', then ' : '') + (l.workout ? (l.title || 'Workout') + ' (' + l.workout.map(x => EX[x.key].name + ' ' + x.sets + '×' + x.reps + (x.w != null ? ' @ ' + x.w : '')).join(', ') + ')' : (PLAN_WORD[l.plan] || l.plan) + (l.when ? ', ' + WHEN[l.when] : '')) + (l.ask ? '. Sets you logged today stay as they are: switch or keep below' : ''); r.edit = 'plan'; r.day = ''; }
    else if (l.t === 'move') { r.text = autoText(l); r.edit = 'plan'; r.day = ''; }
    else if (l.t === 'fmove') { // version 41: one row per move, every food in it
      const g = 'mv|' + l.from + '|' + l.date;
      if (!groups[g]) { groups[g] = { day: '', date: l.date, move: true, text: 'Moved to ' + dayFull(l.date) + ' from ' + nice(l.from) + ': ', parts: [], lines: [], ids: [], est: false }; rows.push(groups[g]); }
      groups[g].parts.push(fmtQty(l.qty) + ' ' + l.name); groups[g].lines.push(l); return;
    }
    else if (l.t === 'swap') { r.text = 'Swapped ' + EX[l.from].name + ' for ' + EX[l.to].name + (l.always ? ', from now on' + (l.today ? ' (today too)' : '') : ', today'); r.edit = 'lift'; }
    else if (l.t === 'rebuild') { r.text = 'Changed today\'s workout: ' + (l.pre ? preText41(l.pre) + ', then ' : '') + rebuildTitle(l) + (l.why ? '. ' + l.why : ''); r.edit = 'lift';
      if (l.move) { rows.push(r); rows.push({ day: '', date: l.move.date, text: 'Moved ' + l.move.word + ' to ' + dayLong30(l.move.date) + ': ' + l.move.keys.map(k => EX[k].name).join(', '), edit: 'plan' }); return; } }
    else return;
    rows.push(r);
  });
  return rows.map(r => {
    if (!r.parts) return { day: r.day, date: r.date, text: r.text, num: r.num || '', edit: r.edit || '', id: r.id || null, ids: r.ids || null };
    const tt = logTotals(r.lines);
    if (r.move) return { day: '', date: r.date, text: r.text + r.parts.join(', '), num: commas(Math.round(tt.kcal)) + ' cal', edit: 'fuel', ids: null };
    return { day: r.day, date: r.date, text: r.text + r.parts.join(', '), num: commas(Math.round(tt.kcal)) + ' cal, ' + fmtQty(Math.round(tt.p * 10) / 10) + ' g protein', est: r.est, edit: 'food', ids: r.ids };
  });
}
// held lines: the Version 26 card (Log it) for the log, Apply cards for a workout plan or a swap
function autoHeldCards(pid, held) {
  const out = [], logLines = held.filter(l => l.t !== 'swap' && l.t !== 'rebuild' && !(l.t === 'plan' && l.workout));
  if (logLines.length) out.push({ id: uid(), kind: 'log', pid, lines: logLines, title: logTitle(logLines) });
  held.filter(l => l.t === 'plan' && l.workout).forEach(l => out.push({ id: uid(), kind: 'workout', pid, date: l.date, workout: l.workout, title: (l.title || 'Workout') + ' on ' + shortD(l.date) }));
  held.filter(l => l.t === 'rebuild').forEach(l => out.push({ id: uid(), kind: 'workout', rebuild: true, pid, date: l.date, day: l.day, keys: l.keys, workout: l.workout || l.keys.map(k => ({ key: k, sets: EX[k].sets, reps: EX[k].hi, w: null })), title: 'Today\'s workout: ' + rebuildTitle(l) }));
  held.filter(l => l.t === 'swap').forEach(l => out.push({ id: uid(), kind: 'swap', pid, from: l.from, to: l.to, when: l.always ? 'always' : 'today', date: l.date, title: EX[l.to].name + ' instead of ' + EX[l.from].name + (l.always ? ', from now on' : ', today') }));
  return out;
}
async function autoCommit(pid, cards) {
  const A = cards.auto; delete cards.auto; if (!A) return null;
  autoHeldCards(pid, A.held).forEach(c => cards.push(c));
  if (!A.lines.length) return null;
  if (pid !== me() || lockShowing()) return { failed: true, msg: 'Nothing was saved: the profile was switched before the reply came back.' };
  const NO = l => (Array.isArray(l.no) ? { no: l.no } : {}), M = A.lines.filter(l => l.t === 'move'); // version 35: a day's left-out body parts, and a move asked about first
  const L = A.lines.filter(l => l.t !== 'swap' && l.t !== 'rebuild' && l.t !== 'move' && !(l.t === 'plan' && l.workout)), W = A.lines.filter(l => l.t === 'plan' && l.workout), S = A.lines.filter(l => l.t === 'swap'), R = A.lines.filter(l => l.t === 'rebuild');
  const before = scoreSnapshot(), snap = { docs: {}, drafts: {}, live: false, swaps: [], rebuilds: [] }, beforeModels = {};
  Array.from(new Set(A.lines.filter(l => l.t === 'lift' || l.t === 'ledit').map(l => l.date))).forEach(d => { beforeModels[d] = logClone(model(d)); });
  let ok = true;
  try {
    if (L.length) ok = await logApply(pid, L, snap);
    for (const l of W) { if (!ok) break; const p = PATH.plan(pid, l.date); if (!(p in snap.docs)) snap.docs[p] = logClone(getDoc(p)); ok = await savePlan(pid, l.date, Object.assign({ plan: 'lift', workout: l.workout, when: null, act: null, with: null, by: 'coach' }, planMeta41(l), NO(l))); }
    for (const l of S) {
      if (!ok) break; if (!(l.date in snap.drafts)) snap.drafts[l.date] = logClone(state.drafts[l.date] || null);
      if (l.always) { // Version 33: the setting for every future workout, then today's list only if it is there and not started
        if (!snap.settings) snap.settings = logClone(state.settings.swaps || {});
        ok = await saveSettings({ swaps: Object.assign({}, state.settings.swaps, { [l.from]: l.to }) }); if (!ok) break;
        const p = swapSlot(l.date, l.from); l.today = !!(p && !setsLogged(model(l.date), p.key) && !plannedFor(l.date, kindFor(l.date, model(l.date)), model(l.date), true).some(x => x.key === l.to));
        if (!l.today) continue; l.base = p.base;
      }
      const i0 = wm ? wm.i : null, b = daySwap(l.date, l.base, l.to); if (!b) { ok = false; snap.msg = EX[l.from].name + ' is no longer in today\'s workout.'; break; }
      snap.swaps.push({ date: l.date, before: b, to: l.to, i: i0 }); if (liveOn(pid, l.date)) { snap.live = true; liveFollow(l.to); }
    }
    for (const l of R) {
      if (!ok) break; if (!(l.date in snap.drafts)) snap.drafts[l.date] = logClone(state.drafts[l.date] || null);
      if (l.workout) { const p = PATH.plan(pid, l.date); if (!(p in snap.docs)) snap.docs[p] = logClone(getDoc(p)); ok = await savePlan(pid, l.date, Object.assign({ plan: 'lift', workout: l.workout, when: null, act: null, with: null, by: 'coach' }, planMeta41(l), NO(l))); if (!ok) break; }
      else if (Array.isArray(l.no) && l.no.length) { const p = PATH.plan(pid, l.date), c = planOn(pid, l.date); if (!(p in snap.docs)) snap.docs[p] = logClone(getDoc(p)); ok = await savePlan(pid, l.date, { plan: c && ['lift', 'express', 'long'].includes(c.plan) ? c.plan : 'lift', no: Array.from(new Set(((c && c.no) || []).concat(l.no))) }); if (!ok) break; } // version 35: "no legs today" is kept on the day
      const live = liveOn(pid, l.date), i0 = live ? wm.i : null, cur = live ? liveCurKey() : null, title0 = live ? wm.plan.title : null, day0 = live ? wm.plan.day : null;
      const b = dayRebuild(l.date, l.day, l.keys, l.workout, { label: l.label, why: l.why }); if (!b) { ok = false; snap.msg = 'Today is not a lift day, so name the session (day).'; break; }
      if (l.move && planDateOk(l.move.date)) { // Version 30: the dropped body part goes onto a later day's plan
        const mp = PATH.plan(pid, l.move.date), cur = planOn(pid, l.move.date); if (!(mp in snap.docs)) snap.docs[mp] = logClone(getDoc(mp));
        const add = ((cur && Array.isArray(cur.add)) ? cur.add : []).concat(l.move.keys).filter((k, i, a) => EX[k] && a.indexOf(k) === i);
        ok = await savePlan(pid, l.move.date, { plan: cur && ['lift', 'express', 'long'].includes(cur.plan) ? cur.plan : 'lift', add, addWord: l.move.word, addFrom: l.date, by: 'coach' }); if (!ok) break;
        (snap.moved = snap.moved || []).push({ date: l.move.date, path: mp });
      }
      snap.rebuilds.push({ date: l.date, before: b, i: i0, title: title0, day: day0 }); if (live) { snap.live = true; liveRebuildFollow(cur); }
    }
    for (const l of M) { // version 35: a body part moved only after a yes
      if (!ok) break; const mp = PATH.plan(pid, l.date), cur = planOn(pid, l.date); if (!(mp in snap.docs)) snap.docs[mp] = logClone(getDoc(mp));
      const add = ((cur && Array.isArray(cur.add)) ? cur.add : []).concat(l.keys).filter((k, i, a) => EX[k] && a.indexOf(k) === i);
      ok = await savePlan(pid, l.date, { plan: cur && ['lift', 'express', 'long'].includes(cur.plan) ? cur.plan : 'lift', add, addWord: l.word, addFrom: l.from, by: 'coach' }); if (!ok) break;
      (snap.moved = snap.moved || []).push({ date: l.date, path: mp });
    }
  } catch (e) { ok = false; }
  if (!ok) { if (snap.settings) await saveSettings({ swaps: snap.settings }); await logRevert(pid, snap, false); if (snap.live && wm) { const r0 = snap.rebuilds[0]; if (r0) { if (isNum(r0.i)) wm.i = r0.i; if (r0.title) wm.plan.title = r0.title; if (r0.day) wm.plan.day = r0.day; } wmLoadEx(); if (wm.mini) wmPillDraw(); else wmDraw(); } render(); return { failed: true, msg: (snap.msg ? snap.msg + ' ' : '') + 'I couldn\'t save that, so nothing changed. Try again in a moment.' }; }
  if (snap.live && wm) { wmLoadEx(); if (wm.mini) wmPillDraw(); else wmDraw(); }
  const undo = autoUndoData(pid, A.lines, snap, beforeModels), now = new Date().toISOString();
  const card = { id: uid(), kind: 'done', pid, rows: autoRows(A.lines, undo), undo, appliedAt: now, title: 'Done: ' + A.lines.map(autoText).slice(0, 4).join('; ') + (A.lines.length > 4 ? ' and ' + (A.lines.length - 4) + ' more' : '') };
  const days = Array.from(new Set(A.lines.filter(l => LOG_DAY_T.includes(l.t)).map(l => l.date))).sort(); if (days.length) card.days = days; // version 41: the day it went on, as its own line
  const alts = A.lines.filter(l => l.t === 'food' && l.alt && l.sid).map(l => ({ date: l.date, id: l.sid, cur: logLean(l), alt: logLean(l.alt) })); if (alts.length) card.alts = alts;
  const miss = planCheck41(pid, A.lines); if (miss.length) card.miss = miss; // version 41: what Train does not show, said on the card instead of "Done"
  const ask = A.lines.find(l => l.t === 'plan' && l.ask && l.date === todayIso()); if (ask) card.choice = { date: ask.date };
  cards.push(card);
  render();
  const gained = celebrate('', { before });
  return { card, gained, logged: A.lines.some(l => l.t !== 'plan' && l.t !== 'swap' && l.t !== 'rebuild'), live: !!(snap.live && wm && (S.length || R.length)) };
}
// after the reply is drawn: the toast, with Undo for the card just made
function autoToast(who, mid, ci, r) {
  if (!r || !r.card) return;
  state.autoLast = { who, mid, ci, at: Date.now() };
  toastAction((r.live ? 'Coach updated your workout' : r.logged ? 'Logged' : 'Done') + (r.gained > 0 ? ' · +' + r.gained + ' pts' : ''), 'Undo', 'auto-undo-last', 8000);
}

/* --- the Done card --- */
const autoToday = c => !!(c && c.appliedAt && tzFmt.format(new Date(c.appliedAt)) === todayIso());
function autoCardHTML(who, m, c, ci) {
  const at = 'data-m="' + esc(m.id) + '" data-c="' + ci + '"', ask = !c.undone && state.autoAsk && state.autoAsk.mid === m.id && state.autoAsk.ci === ci ? state.autoAsk : null, live = !c.undone;
  let h = '<div class="ccard logcard donecard' + (c.undone ? ' undone' : '') + '" data-kind="done" id="done-' + esc(m.id) + '-' + ci + '"><div class="lchead"><b>Done</b>' + (c.undone ? '<span class="chip">Undone</span>' : '<span class="chip good">Saved</span>') + '</div><ul class="lclist">' +
    (c.rows || []).map((r, ri) => '<li class="lcline" data-r="' + ri + '"><span class="lctext">' + (r.day ? '<span class="chip">' + esc(rel(r.day)) + '</span> ' : '') + esc(r.text) + (r.est ? ' <span class="chip est">est.</span>' : '') + (r.num ? ' <span class="lcnum num muted">· ' + esc(r.num) + '</span>' : '') + '</span>' +
      (live && r.edit ? '<span class="lcbtns"><button type="button" class="small" data-a="auto-edit" ' + at + ' data-r="' + ri + '">Edit</button></span>' : '') +
      (live ? (c.alts || []).map((a, ai) => (r.ids && r.ids.includes(a.id) ? '<div class="lcalt"><button type="button" class="small" data-a="auto-alt" ' + at + ' data-i="' + ai + '">' + esc(altText(a.alt)) + '</button></div>' : '')).join('') : '') + '</li>').join('') + '</ul>';
  if (c.miss && c.miss.length) h = h.replace('<b>Done</b>', '<b>Not all applied</b>').replace('<ul class="lclist">', '<p class="banner warn lcmiss" id="lcMiss">Didn\'t apply: ' + esc(c.miss.join('; ')) + '.</p><ul class="lclist">'); // version 41
  if (live && c.choice) { const p = planOn(c.pid, c.choice.date), st = p && p.choice; h = h.replace(/<\/ul>$/, '</ul>' + (st === 'ask' && c.choice.date === todayIso() ? '<div class="stack lcchoice"><button type="button" class="small on" data-a="plan-switch" data-day="' + esc(c.choice.date) + '">Switch to the coach\'s plan (keeps your logged sets)</button><button type="button" class="quiet" data-a="plan-keep" data-day="' + esc(c.choice.date) + '">Keep what I started</button></div>' : st === 'switch' ? '<p class="tiny muted lcchoice">Switched to the coach\'s plan. Your logged sets stayed.</p>' : st === 'keep' ? '<p class="tiny muted lcchoice">Kept what you started.</p>' : '')); }
  if (c.days && c.days.length) h = h.replace('<ul class="lclist">', '<div class="lcday" data-days="' + esc(c.days.join(' ')) + '"><p class="lcdayline"><b class="lcdaytext">' + esc(c.days.map(dayFull).join(' and ')) + '</b></p></div><ul class="lclist">'); // version 41
  if (c.undone) return h + (c.kept && c.kept.length ? '<p class="tiny muted">Kept as you changed them: ' + esc(c.kept.join(', ')) + '.</p>' : '') + '</div>';
  if (ask) return h + '<p class="banner warn" id="autoAsk">Changed since: ' + esc(ask.labels.join(', ')) + '. Undo ' + (ask.labels.length === 1 ? 'it' : 'them') + ' too?</p><div class="row"><button type="button" class="small danger" data-a="auto-undo" data-yes="all" ' + at + '>Undo all</button><button type="button" class="small" data-a="auto-undo" data-yes="keep" ' + at + '>Keep ' + (ask.labels.length === 1 ? 'that one' : 'those') + '</button><button type="button" class="small" data-a="auto-cancel" ' + at + '>Cancel</button></div></div>';
  return h + (autoToday(c) ? '<div class="row"><button type="button" class="small" data-a="auto-undo" ' + at + '>Undo</button></div>' : '') + '</div>';
}
const _logCardHTMLV26 = logCardHTML;
logCardHTML = function (who, m, c, ci) { return c && c.kind === 'done' ? autoCardHTML(who, m, c, ci) : _logCardHTMLV26(who, m, c, ci); };
const autoCtx = (mid, ci) => { const pid = me(), path = chatPath(pid, mid), cur = getDoc(path), c = cur && Array.isArray(cur.cards) ? cur.cards[ci] : null; return c && c.kind === 'done' && c.pid === pid ? { pid, path, cur, c } : null; };
// is the entry still as the coach left it? (one that is gone has nothing to undo)
function autoState(pid, it) {
  if (it.k === 'food' && it.gone) return ((getDoc(PATH.food(pid, it.date)) || {}).items || []).some(y => y.id === it.id) ? 'changed' : 'same'; // version 41: taken off by a move, still off
  if (it.k === 'food') { const x = ((getDoc(PATH.food(pid, it.date)) || {}).items || []).find(y => y.id === it.id); return !x ? 'gone' : autoSig(x) === it.after ? 'same' : 'changed'; }
  if (it.k === 'water') { const w = (getDoc(PATH.food(pid, it.date)) || {}).water || 0; return w === it.after ? 'same' : 'changed'; }
  if (it.k === 'act') { const x = ((getDoc(PATH.session(pid, it.date)) || {}).acts || []).find(y => y && y.id === it.id); return !x ? 'gone' : autoSig(x) === it.after ? 'same' : 'changed'; }
  if (it.k === 'lift') return autoSig(model(it.date).ex[it.key] || null) === it.after ? 'same' : 'changed';
  if (it.k === 'doc') return autoSig(getDoc(it.path)) === it.after ? 'same' : 'changed';
  if (it.k === 'weigh') return P(pid).weighIns[it.date] === it.after ? 'same' : 'changed';
  if (it.k === 'swap') return swapSig(it.date) === it.after ? 'same' : 'changed';
  if (it.k === 'rebuild') return rebuildSig(it.date) === it.after ? 'same' : 'changed';
  if (it.k === 'settings') return autoSig(state.settings.swaps || {}) === it.after ? 'same' : 'changed';
  return 'gone';
}
async function autoRevert(pid, items) {
  const now = new Date().toISOString(), byDate = {};
  items.forEach(it => { (byDate[it.date] = byDate[it.date] || []).push(it); });
  for (const date of Object.keys(byDate)) {
    const I = byDate[date], F = I.filter(it => it.k === 'food' || it.k === 'water');
    if (F.length) {
      const path = PATH.food(pid, date), cur = getDoc(path); // read now: what is there this moment
      if (cur) {
        let list = (cur.items || []).slice(), water = cur.water || 0;
        F.forEach(it => { if (it.k === 'water') water = Math.max(0, Math.round((water - it.delta) * 10) / 10); else if (it.gone) { if (!list.some(x => x.id === it.id)) list.splice(Math.min(isNum(it.idx) ? it.idx : list.length, list.length), 0, logClone(it.gone)); } else if (it.before) list = list.map(x => (x.id === it.id ? it.before : x)); else list = list.filter(x => x.id !== it.id); });
        const empty = !list.length && !water && F.every(it => it.fresh) && Object.keys(cur).every(k => ['v', 'date', 'items', 'water', 'updatedAt'].includes(k));
        if (!(await write(path, empty ? null : Object.assign({}, cur, { items: list, water, updatedAt: now })))) return false;
      }
    }
    for (const it of I.filter(x => x.k === 'act')) { if (!(await (it.before ? logActivity(date, it.before) : removeActivity(date, it.id)))) return false; }
    const LI = I.filter(x => x.k === 'lift');
    if (LI.length) {
      const d = draft(date);
      LI.forEach(it => {
        const b = it.before; if (b.ex) d.ex[it.key] = logClone(b.ex); else delete d.ex[it.key];
        Object.keys(it.swapsAfter || {}).forEach(base => { if ((d.swaps || {})[base] === it.swapsAfter[base] && (b.swaps || {})[base] !== it.swapsAfter[base]) { if (b.swaps[base] === undefined) delete d.swaps[base]; else d.swaps[base] = b.swaps[base]; } });
        if (!b.split && Array.isArray(d.split)) d.split = d.split.filter(x => x.key !== it.key);
        d.extra = Object.assign({}, d.extra); if (b.extra === undefined) delete d.extra[it.key]; else d.extra[it.key] = b.extra;
        if (b.cut !== undefined) d.cut = Object.assign({}, d.cut, { [it.key]: b.cut });
        if (!b.coachEx && Array.isArray(d.coachEx)) d.coachEx = d.coachEx.filter(k => k !== it.key);
      });
      if (!(await liftPersist(pid, date, d))) return false;
      if (wm && wm.date === date) { wmLoadEx(); if (wm.mini) wmPillDraw(); else wmDraw(); }
    }
    for (const it of I.filter(x => x.k === 'doc')) { if (!(await write(it.path, it.before ? logClone(it.before) : null))) return false; }
    const WI = I.filter(x => x.k === 'weigh');
    if (WI.length) {
      const prof = logClone(state.data[pid].profile || {}); prof.weighIns = Object.assign({}, prof.weighIns); prof.weighBy = Object.assign({}, prof.weighBy);
      WI.forEach(it => { const b = it.before; if (b.w === undefined) delete prof.weighIns[date]; else prof.weighIns[date] = b.w; if (b.by === undefined) delete prof.weighBy[date]; else prof.weighBy[date] = b.by; if (date === todayIso() && b.lb !== undefined) prof.body = Object.assign({}, prof.body, { weightLb: b.lb }); });
      prof.updatedAt = now; if (!(await write(PATH.profile(pid), prof))) return false;
    }
    for (const it of I.filter(x => x.k === 'settings')) { if (!(await saveSettings({ swaps: logClone(it.before) }))) return false; }
    for (const it of I.filter(x => x.k === 'rebuild').reverse()) { // the workout as it was, exactly: the draft's fields and the live screen
      const d = draft(date); REBUILD_F.forEach(k => { if (it.before[k] === undefined) delete d[k]; else d[k] = logClone(it.before[k]); }); if (!d.swaps) d.swaps = {}; if (!d.ex) d.ex = {};
      if (d.wm && it.before.wmTitle !== undefined) d.wm.title = it.before.wmTitle; d.recovered = false; d.updatedAt = Date.now(); persistDrafts();
      if (wm && wm.date === date && wm.plan.kind === 'lift') { if (isNum(it.i)) wm.i = it.i; if (it.title) wm.plan.title = it.title; if (it.day) wm.plan.day = it.day; wm.takenOpen = false; wm.nfOpen = false; wm.swap = false; if (wm.rest) { wm.rest.to = wm.i; restStore(); } wmLoadEx(); if (wm.mini) { wmPillDraw(); render(); } else wmDraw(); }
    }
    for (const it of I.filter(x => x.k === 'swap')) {
      const d = draft(date); Object.keys(it.before || {}).forEach(k => { if (it.before[k] === undefined) delete d[k]; else d[k] = logClone(it.before[k]); }); if (!d.swaps) d.swaps = {}; d.recovered = false; d.updatedAt = Date.now(); persistDrafts();
      if (wm && wm.date === date && wm.plan.kind === 'lift') { if (isNum(it.i)) wm.i = it.i; wm.takenOpen = false; wm.nfOpen = false; wm.swap = false; if (wm.rest) { wm.rest.to = wm.i; restStore(); } wmLoadEx(); if (wm.mini) wmPillDraw(); else wmDraw(); }
    }
  }
  return true;
}
async function autoUndo(mid, ci, how) {
  const x = autoCtx(mid, ci); if (!x || x.c.undone || !autoToday(x.c) || lockShowing() || chatBusy[x.pid]) return;
  const all = (x.c.undo && x.c.undo.items) || [], st = all.map(it => autoState(x.pid, it)), changed = all.filter((it, i) => st[i] === 'changed');
  if (changed.length && !how) { state.autoAsk = { mid, ci, labels: changed.map(it => it.label).filter((v, i, a) => a.indexOf(v) === i) }; chatRedraw(); return; }
  state.autoAsk = null;
  const todo = all.filter((it, i) => st[i] === 'same' || (st[i] === 'changed' && how === 'all')), kept = how === 'keep' ? changed.map(it => it.label) : [];
  const t = $('#toast'); if (t) { t.hidden = true; t.classList.remove('act'); }
  if (!(await autoRevert(x.pid, todo))) { render(); chatRedraw(); toast('Couldn\'t undo all of it. Check your log.', 3600); return; }
  const cur = getDoc(x.path) || x.cur;
  await write(x.path, Object.assign({}, cur, { cards: cur.cards.map((c, i) => (i === ci ? Object.assign({}, c, { undone: true, undoneAt: new Date().toISOString() }, kept.length ? { kept } : {}) : c)) }));
  if (state.autoLast && state.autoLast.mid === mid) state.autoLast = null;
  settle(); render(); chatRedraw(); toast(kept.length ? 'Undone, except what you changed.' : 'Undone.', 3200);
}
ACT['auto-undo'] = el => autoUndo(el.dataset.m, Number(el.dataset.c), el.dataset.yes || '');
ACT['auto-cancel'] = () => { state.autoAsk = null; chatRedraw(); };
ACT['auto-alt'] = async el => { // Version 41: Switch to the other version of a food the coach logged: it takes the saved one's place
  const mid = el.dataset.m, ci = Number(el.dataset.c), x = autoCtx(mid, ci), i = Number(el.dataset.i), a = x && x.c.alts && x.c.alts[i]; if (!a || x.c.undone || chatBusy[x.pid]) return;
  const path = PATH.food(x.pid, a.date), cur = getDoc(path), items = cur && Array.isArray(cur.items) ? cur.items.slice() : [], k = items.findIndex(it => it.id === a.id);
  if (k < 0) { toast('That food was changed or removed since, so there is nothing to switch.', 3200); return; }
  const line = Object.assign({}, a.alt, { meal: items[k].meal, date: a.date }), it = logItem(line, k); items[k] = it;
  if (!(await write(path, Object.assign({}, cur, { items, updatedAt: new Date().toISOString() })))) return;
  const c = x.c, alts = c.alts.map((y, j) => (j === i ? { date: a.date, id: it.id, cur: logLean(line), alt: a.cur } : y));
  const day = getDoc(path) || { items: [] }, rows = (c.rows || []).map(r => {
    if (!r.ids || !r.ids.includes(a.id)) return r; const ids = r.ids.map(id => (id === a.id ? it.id : id)), its = ids.map(id => (day.items || []).find(y => y.id === id)).filter(Boolean);
    const kc = its.reduce((n, y) => n + (y.n && isNum(y.n[0]) ? y.n[0] : 0), 0), pr = its.reduce((n, y) => n + (y.n && isNum(y.n[1]) ? y.n[1] : 0), 0);
    return Object.assign({}, r, { ids, text: r.text.replace(/:.*$/, ': ') + its.map(y => fmtQty(y.qty) + ' ' + y.name).join(', '), num: commas(Math.round(kc)) + ' cal, ' + fmtQty(Math.round(pr * 10) / 10) + ' g protein', est: its.some(y => y.src === 'Estimate') });
  });
  const undo = Object.assign({}, c.undo, { items: (c.undo.items || []).map(u => (u.k === 'food' && u.id === a.id && u.date === a.date ? Object.assign({}, u, { id: it.id, label: it.name, after: autoSig(it) }) : u)) });
  const doc = getDoc(x.path) || x.cur; await write(x.path, Object.assign({}, doc, { cards: doc.cards.map((y, j) => (j === ci ? Object.assign({}, y, { alts, rows, undo }) : y)) }));
  settle(); render(); chatRedraw(); toast('Switched to ' + it.name + '.', 2600);
};
ACT['auto-undo-last'] = () => { const u = state.autoLast; if (!u || u.who !== me()) return; autoUndo(u.mid, u.ci, ''); if (state.autoAsk && !chatShowing(u.who)) { state.coachSeg = 'me'; location.hash = 'coach'; } };
// Edit on a line opens the app's own editor for that entry, on its day
ACT['auto-edit'] = el => {
  const x = autoCtx(el.dataset.m, Number(el.dataset.c)), r = x && x.c.rows && x.c.rows[Number(el.dataset.r)]; if (!r || x.c.undone) return;
  const date = r.date; state.selDate = date;
  const fake = o => ({ dataset: o, closest: () => null });
  if (r.edit === 'food' && r.ids && r.ids.length === 1 && (foodDay(x.pid, date).items || []).some(it => it.id === r.ids[0])) { if (chatSheetOpen()) closeOv(); ACT['food-item'](fake({ id: r.ids[0] })); return; }
  if (r.edit === 'act' && r.id && ACT['act-edit']) { if (chatSheetOpen()) closeOv(); ACT['act-edit'](fake({ id: r.id })); return; }
  if (r.edit === 'sleep') { if (chatSheetOpen()) closeOv(); ACT['sleep-open'](fake({ day: date })); return; }
  if (r.edit === 'plan') { if (chatSheetOpen()) closeOv(); openOv({ type: 'plan', date }); return; }
  if (r.edit === 'lift') { if (liveOn(x.pid, date)) { if (chatSheetOpen()) closeOv(); if (wm.mini && ACT['wm-max']) ACT['wm-max'](fake({})); return; } if (chatSheetOpen()) closeOv(); openLift(); return; }
  if (state.ov) closeOv();
  location.hash = r.edit === 'me' ? 'me' : 'fuel';
};

// Apply on a card for today's workout (one held back, more than 10 changes): today's workout and a workout in progress follow at once
const _chatApplyV29 = ACT['chat-apply'];
ACT['chat-apply'] = async el => {
  const cx = chatCtx(), who = cx && cx.who, mid = el.dataset.m, ci = Number(el.dataset.c), path = chatPath(who, mid), cur = getDoc(path), c = cur && cur.cards && cur.cards[ci], t = todayIso();
  if (!c || c.applied || c.kind !== 'workout' || c.date !== t || who === 'team' || c.pid !== me() || lockShowing() || P(c.pid).plan !== 'program') return _chatApplyV29(el);
  if (!(await savePlan(c.pid, t, { plan: 'lift', workout: c.workout, when: null, act: null, with: null, by: 'coach' }))) return;
  const live = liveOn(c.pid, t), k0 = live ? liveCurKey() : null;
  if (!dayRebuild(t, c.day || null, (c.keys || c.workout.map(x => x.key)).filter(k => EX[k]), c.workout)) { toast('Today is not a lift day.'); return; }
  await write(path, Object.assign({}, cur, { cards: cur.cards.map((x, i) => (i === ci ? Object.assign({}, x, { applied: true, appliedAt: new Date().toISOString(), appliedBy: me() }) : x)) }));
  if (live) liveRebuildFollow(k0);
  render(); chatRedraw(); toast(live ? 'Coach updated your workout.' : 'Applied.', 2600);
};
