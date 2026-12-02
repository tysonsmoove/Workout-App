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
const autoWhy = l => (l.t === 'del' ? 'it deletes something' : l.date < addDays(todayIso(), -1) ? 'it changes a day more than one day back' : '');
const autoText = l => (l.t === 'swap' ? EX[l.to].name + ' instead of ' + EX[l.from].name + ', today' : l.t === 'plan' && l.workout ? 'Workout on ' + shortD(l.date) + ': ' + l.workout.map(x => EX[x.key].name).join(', ') : (l.date !== todayIso() ? l.date + ': ' : '') + logLineText(l)) + (logNumText(l) ? ' (' + logNumText(l) + ')' : '') + (l.src === 'Estimate' ? ' est.' : '');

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
  const lines = []; for (const e of list) (await logLinesOf(pid, e || {}, cache)).forEach(l => lines.push(l));
  const bad = lines.map(logCheck).find(Boolean); if (bad) throw new Error(bad + ' Ask them one short question instead of guessing.');
  if (lines.filter(l => l.t === 'del').length > LOG_MAX_DEL) throw new Error('At most ' + LOG_MAX_DEL + ' deletes at once.');
  return autoPush(cards, lines);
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
    if (t.name === 'propose_workout') return { name: 'plan_workout', description: 'Set a workout as their plan for a day (today or later): exercises with sets, reps and weight in lb (weight null for bodyweight). Saved as part of their message, with Undo on the Done card.', inputSchema: t.inputSchema,
      execute: i => { mine(); const d = vDate(i.date); if (!d || d < todayIso()) throw new Error('Use today or a later date.'); const w = (Array.isArray(i.exercises) ? i.exercises : []).slice(0, 10).map(x => ({ key: exKey(x.exercise), sets: clamp(Math.round(Number(x.sets) || 3), 1, 6), reps: clamp(Math.round(Number(x.reps) || 10), 1, 30), w: isNum(Number(x.weight)) && x.weight != null ? Math.max(0, Number(x.weight)) : null })).filter(x => x.key);
        if (!w.length) throw new Error('Name the exercises from the list.'); return autoPush(cards, [{ t: 'plan', plan: 'lift', workout: w, title: String(i.title || '').slice(0, 40), date: d }]); } };
    if (t.name === 'propose_swap') return { name: 'swap_exercise', description: 'Swap a planned exercise for another that works the same muscles. when: today (done at once, in a workout in progress too, with Undo), or always (every future workout: a setting, so a card asks them to Apply).', inputSchema: t.inputSchema,
      execute: async i => {
        mine(); if (i.when === 'always') return t.execute(i); // a setting: the card with Apply, as before
        const a = exKey(i.from), b = exKey(i.to); if (!a || !b || a === b) throw new Error('Use two different exercises from the list.');
        const ok = alts(a).includes(b) || (MOVE_MUS[MOVE_OF[a]] || [])[0] === (MOVE_MUS[MOVE_OF[b]] || [])[0]; if (!ok) throw new Error(EX[b].name + ' does not work the same muscles as ' + EX[a].name + '.');
        const s = swapSlot(todayIso(), a); if (!s) throw new Error(EX[a].name + ' is not in today\'s workout.');
        return autoPush(cards, [{ t: 'swap', from: a, to: b, base: s.base, date: todayIso() }]);
      } };
    return t;
  });
};
const _chatPromptV28 = chatPrompt;
chatPrompt = function (who, msgs) {
  let p = _chatPromptV28(who, msgs); if (who === 'team') return p;
  p = p.replace('then call propose_log ONCE with every entry', 'then call log_it ONCE with every entry')
    .replace(/Then say in a sentence what the card holds and that nothing is saved until they tap Log it\./, 'It is saved as part of their message: say what you logged, with the numbers. If an amount or food is unclear, ask one short question instead of guessing. When find_food has nothing, use an estimate entry and say it is an estimate. Deletes, days more than one day back and more than 10 changes are asked about on a card: tell them to tap Log it.')
    .replace('LOG ENTRIES (for propose_log)', 'LOG ENTRIES (for log_it)');
  return p + '\nYou act for them in this chat: plan_day, plan_workout and swap_exercise (today) are saved at once, like log_it, and every change shows on a Done card with Undo. Only their own log, never ' + P(otherPid(who)).name + '\'s.';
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
// what Undo needs, item by item, read right after saving
function autoUndoData(pid, lines, snap, beforeModels) {
  const items = [], dates = Array.from(new Set(lines.map(l => l.date)));
  dates.forEach(date => {
    const fp = PATH.food(pid, date);
    if (fp in snap.docs) {
      const b = snap.docs[fp] || { items: [], water: 0 }, a = getDoc(fp) || { items: [], water: 0 }, bi = {};
      (b.items || []).forEach(x => { bi[x.id] = x; });
      const fresh = !snap.docs[fp] || undefined; // the day had no food doc: Undo removes it again if it is left empty
      (a.items || []).forEach(x => { if (!bi[x.id]) items.push({ k: 'food', date, id: x.id, label: x.name, after: autoSig(x), fresh }); else if (canon(bi[x.id]) !== canon(x)) items.push({ k: 'food', date, id: x.id, label: x.name, before: bi[x.id], after: autoSig(x) }); });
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
  (snap.swaps || []).forEach(s => items.push({ k: 'swap', date: s.date, label: EX[s.to].name + ' swap', before: s.before, after: autoSig(swapSnap(model(s.date))), to: s.to, i: s.i }));
  return { items };
}
// the card's lines: food by meal ("Logged breakfast: 2 Egg, 1 Toast · 290 cal, 18 g protein"), everything else one each
function autoRows(lines, undo) {
  const rows = [], t = todayIso(), foodIds = {}, actIds = {};
  undo.items.forEach(it => { if (it.k === 'food' && !it.before) (foodIds[it.date] = foodIds[it.date] || []).push(it.id); if (it.k === 'act' && !it.before) (actIds[it.date] = actIds[it.date] || []).push(it.id); });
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
    else if (l.t === 'plan') { r.text = 'Planned ' + rel(l.date) + ': ' + (l.workout ? (l.title || 'Workout') + ' (' + l.workout.map(x => EX[x.key].name + ' ' + x.sets + '×' + x.reps + (x.w != null ? ' @ ' + x.w : '')).join(', ') + ')' : (PLAN_WORD[l.plan] || l.plan) + (l.when ? ', ' + WHEN[l.when] : '')); r.edit = 'plan'; r.day = ''; }
    else if (l.t === 'swap') { r.text = 'Swapped ' + EX[l.from].name + ' for ' + EX[l.to].name + ', today'; r.edit = 'lift'; }
    else return;
    rows.push(r);
  });
  return rows.map(r => {
    if (!r.parts) return { day: r.day, date: r.date, text: r.text, num: r.num || '', edit: r.edit || '', id: r.id || null, ids: r.ids || null };
    const tt = logTotals(r.lines);
    return { day: r.day, date: r.date, text: r.text + r.parts.join(', '), num: commas(Math.round(tt.kcal)) + ' cal, ' + fmtQty(Math.round(tt.p * 10) / 10) + ' g protein', est: r.est, edit: 'food', ids: r.ids };
  });
}
// held lines: the Version 26 card (Log it) for the log, Apply cards for a workout plan or a swap
function autoHeldCards(pid, held) {
  const out = [], logLines = held.filter(l => l.t !== 'swap' && !(l.t === 'plan' && l.workout));
  if (logLines.length) out.push({ id: uid(), kind: 'log', pid, lines: logLines, title: logTitle(logLines) });
  held.filter(l => l.t === 'plan' && l.workout).forEach(l => out.push({ id: uid(), kind: 'workout', pid, date: l.date, workout: l.workout, title: (l.title || 'Workout') + ' on ' + shortD(l.date) }));
  held.filter(l => l.t === 'swap').forEach(l => out.push({ id: uid(), kind: 'swap', pid, from: l.from, to: l.to, when: 'today', date: l.date, title: EX[l.to].name + ' instead of ' + EX[l.from].name + ', today' }));
  return out;
}
async function autoCommit(pid, cards) {
  const A = cards.auto; delete cards.auto; if (!A) return null;
  autoHeldCards(pid, A.held).forEach(c => cards.push(c));
  if (!A.lines.length) return null;
  if (pid !== me() || lockShowing()) return { failed: true, msg: 'Nothing was saved: the profile was switched before the reply came back.' };
  const L = A.lines.filter(l => l.t !== 'swap' && !(l.t === 'plan' && l.workout)), W = A.lines.filter(l => l.t === 'plan' && l.workout), S = A.lines.filter(l => l.t === 'swap');
  const before = scoreSnapshot(), snap = { docs: {}, drafts: {}, live: false, swaps: [] }, beforeModels = {};
  Array.from(new Set(A.lines.filter(l => l.t === 'lift' || l.t === 'ledit').map(l => l.date))).forEach(d => { beforeModels[d] = logClone(model(d)); });
  let ok = true;
  try {
    if (L.length) ok = await logApply(pid, L, snap);
    for (const l of W) { if (!ok) break; const p = PATH.plan(pid, l.date); if (!(p in snap.docs)) snap.docs[p] = logClone(getDoc(p)); ok = await savePlan(pid, l.date, { plan: 'lift', workout: l.workout, when: null, act: null, with: null, by: 'coach' }); }
    for (const l of S) {
      if (!ok) break; if (!(l.date in snap.drafts)) snap.drafts[l.date] = logClone(state.drafts[l.date] || null);
      const i0 = wm ? wm.i : null, b = daySwap(l.date, l.base, l.to); if (!b) { ok = false; snap.msg = EX[l.from].name + ' is no longer in today\'s workout.'; break; }
      snap.swaps.push({ date: l.date, before: b, to: l.to, i: i0 }); if (liveOn(pid, l.date)) { snap.live = true; liveFollow(l.to); }
    }
  } catch (e) { ok = false; }
  if (!ok) { await logRevert(pid, snap, false); render(); return { failed: true, msg: (snap.msg ? snap.msg + ' ' : '') + 'I couldn\'t save that, so nothing changed. Try again in a moment.' }; }
  if (snap.live && wm) { wmLoadEx(); if (wm.mini) wmPillDraw(); else wmDraw(); }
  const undo = autoUndoData(pid, A.lines, snap, beforeModels), now = new Date().toISOString();
  const card = { id: uid(), kind: 'done', pid, rows: autoRows(A.lines, undo), undo, appliedAt: now, title: 'Done: ' + A.lines.map(autoText).slice(0, 4).join('; ') + (A.lines.length > 4 ? ' and ' + (A.lines.length - 4) + ' more' : '') };
  cards.push(card);
  render();
  const gained = celebrate('', { before });
  return { card, gained, logged: A.lines.some(l => l.t !== 'plan' && l.t !== 'swap') };
}
// after the reply is drawn: the toast, with Undo for the card just made
function autoToast(who, mid, ci, r) {
  if (!r || !r.card) return;
  state.autoLast = { who, mid, ci, at: Date.now() };
  toastAction((r.logged ? 'Logged' : 'Done') + (r.gained > 0 ? ' · +' + r.gained + ' pts' : ''), 'Undo', 'auto-undo-last', 8000);
}

/* --- the Done card --- */
const autoToday = c => !!(c && c.appliedAt && tzFmt.format(new Date(c.appliedAt)) === todayIso());
function autoCardHTML(who, m, c, ci) {
  const at = 'data-m="' + esc(m.id) + '" data-c="' + ci + '"', ask = !c.undone && state.autoAsk && state.autoAsk.mid === m.id && state.autoAsk.ci === ci ? state.autoAsk : null, live = !c.undone;
  let h = '<div class="ccard logcard donecard' + (c.undone ? ' undone' : '') + '" data-kind="done" id="done-' + esc(m.id) + '-' + ci + '"><div class="lchead"><b>Done</b>' + (c.undone ? '<span class="chip">Undone</span>' : '<span class="chip good">Saved</span>') + '</div><ul class="lclist">' +
    (c.rows || []).map((r, ri) => '<li class="lcline" data-r="' + ri + '"><span class="lctext">' + (r.day ? '<span class="chip">' + esc(rel(r.day)) + '</span> ' : '') + esc(r.text) + (r.est ? ' <span class="chip est">est.</span>' : '') + (r.num ? ' <span class="lcnum num muted">· ' + esc(r.num) + '</span>' : '') + '</span>' +
      (live && r.edit ? '<span class="lcbtns"><button type="button" class="small" data-a="auto-edit" ' + at + ' data-r="' + ri + '">Edit</button></span>' : '') + '</li>').join('') + '</ul>';
  if (c.undone) return h + (c.kept && c.kept.length ? '<p class="tiny muted">Kept as you changed them: ' + esc(c.kept.join(', ')) + '.</p>' : '') + '</div>';
  if (ask) return h + '<p class="banner warn" id="autoAsk">Changed since: ' + esc(ask.labels.join(', ')) + '. Undo ' + (ask.labels.length === 1 ? 'it' : 'them') + ' too?</p><div class="row"><button type="button" class="small danger" data-a="auto-undo" data-yes="all" ' + at + '>Undo all</button><button type="button" class="small" data-a="auto-undo" data-yes="keep" ' + at + '>Keep ' + (ask.labels.length === 1 ? 'that one' : 'those') + '</button><button type="button" class="small" data-a="auto-cancel" ' + at + '>Cancel</button></div></div>';
  return h + (autoToday(c) ? '<div class="row"><button type="button" class="small" data-a="auto-undo" ' + at + '>Undo</button></div>' : '') + '</div>';
}
const _logCardHTMLV26 = logCardHTML;
logCardHTML = function (who, m, c, ci) { return c && c.kind === 'done' ? autoCardHTML(who, m, c, ci) : _logCardHTMLV26(who, m, c, ci); };
const autoCtx = (mid, ci) => { const pid = me(), path = chatPath(pid, mid), cur = getDoc(path), c = cur && Array.isArray(cur.cards) ? cur.cards[ci] : null; return c && c.kind === 'done' && c.pid === pid ? { pid, path, cur, c } : null; };
// is the entry still as the coach left it? (one that is gone has nothing to undo)
function autoState(pid, it) {
  if (it.k === 'food') { const x = ((getDoc(PATH.food(pid, it.date)) || {}).items || []).find(y => y.id === it.id); return !x ? 'gone' : autoSig(x) === it.after ? 'same' : 'changed'; }
  if (it.k === 'water') { const w = (getDoc(PATH.food(pid, it.date)) || {}).water || 0; return w === it.after ? 'same' : 'changed'; }
  if (it.k === 'act') { const x = ((getDoc(PATH.session(pid, it.date)) || {}).acts || []).find(y => y && y.id === it.id); return !x ? 'gone' : autoSig(x) === it.after ? 'same' : 'changed'; }
  if (it.k === 'lift') return autoSig(model(it.date).ex[it.key] || null) === it.after ? 'same' : 'changed';
  if (it.k === 'doc') return autoSig(getDoc(it.path)) === it.after ? 'same' : 'changed';
  if (it.k === 'weigh') return P(pid).weighIns[it.date] === it.after ? 'same' : 'changed';
  if (it.k === 'swap') return autoSig(swapSnap(model(it.date))) === it.after ? 'same' : 'changed';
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
        F.forEach(it => { if (it.k === 'water') water = Math.max(0, Math.round((water - it.delta) * 10) / 10); else if (it.before) list = list.map(x => (x.id === it.id ? it.before : x)); else list = list.filter(x => x.id !== it.id); });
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
