/* ---------- Version 30: one workout everywhere, and smart replacements from the week ---------- */
// When the coach changes today's workout, every screen reads the same thing: dayWorkout(pid, date). It comes from the
// day's draft (the V29 `rebuild`, kept with the record when saved), so the Train Today card, the Plan sheet, the This
// week strip, the Coach Today bar and panel, the check-in, the live workout, tips and the coach's context agree.
// Nothing here writes: the change itself is saved by change_today, as part of the person's message, with Undo.

const exKey30 = x => (EX[x] ? x : Object.keys(EX).find(k => EX[k].name.toLowerCase() === String(x || '').toLowerCase().trim()) || null);
const MUS_GROUP = { chest: 'chest', back: 'back', shoulders: 'shoulders', biceps: 'arms', triceps: 'arms', quads: 'legs', hamstrings: 'legs', glutes: 'legs', calves: 'legs', core: 'core' };
// words a person uses for a body part, and the muscles they mean
const DROP_WORDS = { legs: LOWER_M, leg: LOWER_M, lower: LOWER_M, 'lower body': LOWER_M, quads: ['quads'], hamstrings: ['hamstrings'], glutes: ['glutes'], calves: ['calves'], chest: ['chest'], back: ['back'],
  shoulders: ['shoulders'], arms: ['biceps', 'triceps'], biceps: ['biceps'], triceps: ['triceps'], core: ['core'], abs: ['core'], push: PUSH_M, pull: PULL_M, upper: PUSH_M.concat(PULL_M), 'upper body': PUSH_M.concat(PULL_M) };
const primaryMus = k => (MOVE_MUS[MOVE_OF[k]] || [])[0] || null;
const setsOf30 = (k, date) => { try { const s = specFor(k, date); if (s && isNum(s.sets)) return s.sets; } catch (e) { /* an exercise outside the day's slots */ } return (EX[k] && EX[k].sets) || 3; };
// about how long a list of lifts takes: a 5-minute warm-up and about two and a half minutes a set
const estMin30 = (keys, date) => Math.round((5 + sum(keys, k => setsOf30(k, date)) * 2.5) / 5) * 5;
const dayLong30 = d => DAYS_LONG[(dow(d) + 6) % 7].replace(/s$/, '');
const groupWords = ms => ms.map(m => MUS_GROUP[m] || m).filter((v, i, a) => a.indexOf(v) === i);

// what a drop means: muscles (a body part) and exercises; and the words for the name ("no legs")
function dropParse(list) {
  const mus = [], keys = [], words = [];
  (Array.isArray(list) ? list : [list]).slice(0, 6).forEach(x => {
    const w = String(x || '').toLowerCase().replace(/^no\s+/, '').trim(); if (!w) return;
    if (DROP_WORDS[w]) { DROP_WORDS[w].forEach(m => { if (!mus.includes(m)) mus.push(m); }); words.push(w === 'leg' || w === 'lower' || w === 'lower body' ? 'legs' : w === 'abs' ? 'core' : w); return; }
    const k = exKey30(x); if (k) { keys.push(k); words.push(EX[k].name.toLowerCase()); }
  });
  return { mus, keys, words: words.filter((v, i, a) => a.indexOf(v) === i) };
}
// this week's hard sets per muscle before a day (the first muscle of a movement a full set, the others half)
function weekSets30(pid, date) {
  const out = {}, ws = weekStart(date);
  recordsOf(pid).forEach(r => { if (r.date < ws || r.date >= date || r.n.kind !== 'strength') return;
    r.n.keys.forEach(k => { const n = r.n.ex[k].reps.filter(x => x != null).length; (MOVE_MUS[MOVE_OF[k]] || []).forEach((m, i) => { out[m] = (out[m] || 0) + n * (i === 0 ? 1 : 0.5); }); }); });
  return out;
}
// yesterday's lifts: the muscles trained (the last 48 hours, for a morning lifter) and the movements done
function yesterday30(pid, date) {
  const y = addDays(date, -1), r = recordsOf(pid).find(x => x.date === y), mus = [], moves = [];
  if (r && r.n.kind === 'strength') r.n.keys.forEach(k => { if (!r.n.ex[k].reps.some(x => x != null)) return; const m = primaryMus(k), mv = MOVE_OF[k]; if (m && !mus.includes(m)) mus.push(m); if (mv && !moves.includes(mv)) moves.push(mv); });
  // the last 48 hours: yesterday and the day before
  const y2 = addDays(date, -2), r2 = recordsOf(pid).find(x => x.date === y2), mus48 = mus.slice();
  if (r2 && r2.n.kind === 'strength') r2.n.keys.forEach(k => { if (!r2.n.ex[k].reps.some(x => x != null)) return; const m = primaryMus(k); if (m && !mus48.includes(m)) mus48.push(m); });
  return { mus, moves, mus48 };
}
// the exercise for a movement this person would pick: their equipment for it, else the way their swaps go, else the program's own
function pickFor30(pid, mv, avoid) {
  const sw = state.settings.swaps || {}, rot = rotation(), inProg = k => rot.some(d => Object.values(DAYS[d].phases).some(p => p.includes(k)));
  const keys = Object.keys(EX).filter(k => MOVE_OF[k] === mv && !avoid.includes(k) && !coachOut(pid, k)).map(k => (sw[k] && EX[sw[k]] && MOVE_OF[sw[k]] === mv ? sw[k] : k)).filter((k, i, a) => a.indexOf(k) === i && !avoid.includes(k));
  if (!keys.length) return null;
  const pref = coachEq(pid, mv), dir = swapDir(pid);
  const score = k => (pref && eqOf(k) === pref.eq ? 4 : 0) + (dir && (dir.to === 'machine' ? !FREE.includes(eqOf(k)) && eqOf(k) !== 'body' : FREE.includes(eqOf(k))) ? 2 : 0) + (inProg(k) ? 1 : 0);
  return keys.slice().sort((a, b) => score(b) - score(a))[0];
}
// Today's workout rebuilt without what they dropped: filled from this week's data, not just cut down.
// Returns { kind, keys, label, why, move, min0, min1, added, removed } or null.
function smartToday(pid, date, drop) {
  const m = model(date), k0 = kindFor(date, m), kind = DAYS[k0] ? k0 : liftKindFor(date); if (!DAYS[kind]) return null;
  const mm = Object.assign({}, m, { kindSel: kind }), base = plannedFor(date, kind, mm, true).map(p => p.key);
  const D = dropParse(drop); if (!D.mus.length && !D.keys.length) return null;
  const logged = k => !!(m.ex[k] && m.ex[k].reps.some(r => r !== '' && r != null));
  const dropped = k => D.keys.includes(k) || D.mus.includes(primaryMus(k));
  const Y = yesterday30(pid, date), wk = weekSets30(pid, date);
  const out = base.filter(k => dropped(k) && !logged(k)), yRep = base.filter(k => !dropped(k) && !logged(k) && Y.moves.includes(MOVE_OF[k])), keep = base.filter(k => !out.includes(k) && !yRep.includes(k));
  const need = sum(out.concat(yRep), k => setsOf30(k, date)), have = keep.map(k => MOVE_OF[k]), added = [];
  // Tiers, best first: a muscle under its weekly target and not trained in the last 48 hours; any muscle not trained in
  // the last 48 hours; a second exercise for one of those muscles; anything but yesterday's muscles and movements; and
  // only when nothing else fits, anything that was not dropped.
  const fresh = mv => { const mu = MOVE_MUS[mv][0]; return !Y.mus48.includes(mu) && !Y.moves.includes(mv); };
  const tiers = [
    { ok: mv => fresh(mv) && (wk[MOVE_MUS[mv][0]] || 0) < MUS_TARGET[MOVE_MUS[mv][0]] },
    { ok: fresh },
    { ok: fresh, again: true },
    { ok: mv => !Y.mus.includes(MOVE_MUS[mv][0]) && !Y.moves.includes(mv) },
    { ok: () => true, again: true }];
  const deficit = mv => { const mu = MOVE_MUS[mv][0]; return ((wk[mu] || 0) - MUS_TARGET[mu]) / MUS_TARGET[mu]; };
  let got = 0;
  for (const t of tiers) {
    if (got >= need - 1) break;
    const mvs = Object.keys(MOVE_MUS).filter(mv => (t.again || (!have.includes(mv) && !added.some(k => MOVE_OF[k] === mv))) && !D.mus.includes(MOVE_MUS[mv][0]) && t.ok(mv)).sort((a, b) => deficit(a) - deficit(b));
    for (const mv of mvs) { if (got >= need - 1) break; const k = pickFor30(pid, mv, keep.concat(added, D.keys, out, yRep)); if (!k) continue; added.push(k); got += setsOf30(k, date); }
  }
  const keys = keep.concat(added), dw = D.words, name = DAYS[kind].name + ' · no ' + listAnd(dw);
  // the dropped body part goes to the best later day this week: two days on if it can, a lift day or an open one, never a rest day
  let move = null;
  const movable = out.filter(k => D.mus.includes(primaryMus(k)));
  if (D.mus.length && movable.length) {
    const sun = addDays(weekStart(date), 6), days = []; for (let d = addDays(date, 1); d <= sun; d = addDays(d, 1)) days.push(d);
    const fit = d => { const p = planOn(pid, d); return !D.mus.some(mu => planNoMus(pid, d).includes(mu)) && !dayInfo(pid, d).logged && !(p && ['rest', 'recovery', 'cardio'].includes(p.plan)) && planDateOk(d); };
    const rank = d => { const p = planOn(pid, d); return (d >= addDays(date, 2) ? 2 : 0) + (p && (p.plan === 'lift' || p.plan === 'long' || p.plan === 'express') ? 1 : !p ? 1 : 0); };
    const best = days.filter(fit).sort((a, b) => rank(b) - rank(a) || (a < b ? -1 : 1))[0];
    if (best) move = { date: best, keys: movable, word: groupWords(D.mus.filter(mu => movable.some(k => primaryMus(k) === mu))).join(' and ') || listAnd(dw) };
  }
  const gw = groupWords(added.map(primaryMus).filter(Boolean)), yw = groupWords(yRep.map(primaryMus).filter(Boolean));
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const why = 'No ' + listAnd(dw) + ' today: ' + (gw.length ? listAnd(gw.slice(0, 3)) + ' instead' : 'a shorter session') + (yw.length ? ', since ' + listAnd(yw) + (yw.length > 1 ? ' were' : ' was') + ' yesterday' : '') + '.' +
    (move ? ' ' + cap(move.word) + ' moved to ' + dayLong30(move.date) + '.' : D.mus.length && movable.length ? ' ' + cap(listAnd(dw)) + ' can wait for next week.' : '');
  return { kind, keys, label: name, why, move, min0: estMin30(base, date), min1: estMin30(keys.length ? keys : base, date), added, removed: out.concat(yRep) };
}

/* --- one workout everywhere: what today's changed workout is, for every screen --- */
function dayWorkout(pid, date) {
  if (pid !== me() || P(pid).plan !== 'program') return null;
  const rec = state.sessions[date], m = model(date), rb = m.rebuild || (rec && rec.rebuild) || null; if (!rb || !DAYS[rb.kind] || !Array.isArray(rb.keys)) return null;
  const mm = Object.assign({}, m, { kindSel: rb.kind }), keys = plannedFor(date, rb.kind, mm, true).map(p => p.key);
  const cp = rbPlan41(pid, date, rb); // version 41: a workout the coach planned keeps its own name, and says it is the coach's plan
  return Object.assign({ kind: rb.kind, title: rb.label || (cp && String(cp.title || '').trim()) || (cp || rb.rx ? 'The coach\'s workout' : DAYS[rb.kind].name), keys, min: estMin30(keys, date), why: rb.why || (cp || rb.rx ? 'The coach\'s plan for today.' : '') }, cp || rb.rx ? { coach: true } : null);
}
// version 41: the coach's planned workout a rebuild of the day was made from (the plan_workout tool saves both), or null
function rbPlan41(pid, date, rb) {
  const p = state.data[pid] && state.data[pid].plans[date]; if (!rb || !p || p.by !== 'coach' || !Array.isArray(p.workout) || p.choice === 'ask' || p.choice === 'keep') return null;
  const ks = p.workout.map(x => x && x.key); return Array.isArray(rb.keys) && rb.keys.length && rb.keys.every(k => ks.includes(k)) ? p : null;
}
// its sets, reps and weights: kept on the rebuild (version 41), or the plan's own for a rebuild saved before
function rbWorkout41(pid, date, rb) { if (Array.isArray(rb.rx)) return rb.rx; const p = rbPlan41(pid, date, rb); return p ? p.workout : null; }
// a later day that the coach moved something to ("Legs moved to Saturday")
const movedTo = (pid, date) => { const p = planOn(pid, date); return p && Array.isArray(p.add) && p.add.some(k => EX[k]) ? p : null; };

const _planTextV30 = planText;
planText = function (pid, p, date) {
  const tx = _planTextV30(pid, p, date); if (P(pid).plan !== 'program' || !p || !['lift', 'express', 'long'].includes(p.plan)) return tx;
  const w = dayWorkout(pid, date); if (w) return { title: w.title, time: 'about ' + w.min + ' min' };
  const mv = movedTo(pid, date); if (mv) return { title: tx.title + ' + ' + (mv.addWord || 'extra'), time: tx.time };
  return tx;
};
// the check-in and the Coach Today bar start from the changed workout
const _ciFromV30 = ciFrom;
ciFrom = function (pid, date) {
  const f = _ciFromV30(pid, date), w = dayWorkout(pid, date); if (!w || f.choice === 'strong' || f.choice === 'short') return f;
  return Object.assign({}, f, { choice: 'strong', why: w.title + ', about ' + w.min + ' min.', tag: 'Coach', planned: true });
};
const _ciPreviewV30 = ciPreview;
ciPreview = function (pid, date, choice, opt) {
  const pv = _ciPreviewV30(pid, date, choice, opt), w = (choice === 'strong' || choice === 'short') ? dayWorkout(pid, date) : null; if (!w) return pv;
  const moves = w.keys.slice(0, 3).map(k => { const sp = specFor(k, date), sg = suggest(k, date); return EX[k].name + ' · ' + sp.sets + ' × ' + repsOf41(sp) + (sg.w != null ? ' · ' + sg.w + ' lb' : ''); });
  return Object.assign({}, pv, { title: w.title, time: 'about ' + w.min + ' min', moves, more: w.keys.length > 3 ? '+ ' + (w.keys.length - 3) + ' more: ' + w.keys.slice(3).map(k => EX[k].name).join(', ') : '', why30: w.why });
};
// the Coach tab's Today panel lists the changed workout itself
const _coachTodayHTMLV30 = coachTodayHTML;
coachTodayHTML = function (pid) {
  const t = todayIso(), w = dayWorkout(pid, t); if (!w || dayInfo(pid, t).logged) return _coachTodayHTMLV30(pid);
  return '<section class="card stack" id="coachToday"><div class="row between"><h3>Today</h3><span class="tiny muted">' + esc(nice(t)) + '</span></div>' +
    '<p class="tiny"><b id="coachTodayTitle">' + esc(w.title) + '</b> <span class="muted">· about ' + w.min + ' min</span></p><ul class="cnlines tiny" id="coachTodayList">' + w.keys.map(k => '<li>' + esc(EX[k].name) + '</li>').join('') + '</ul>' +
    (w.why ? '<p class="tiny muted" id="coachTodayWhy">' + esc(w.why) + '</p>' : '') + '<button type="button" class="primary" id="coachStart" data-a="plan-start">Start Workout</button></section>';
};
// Train's Today card: a changed workout shows as today's plan even when no plan was saved
const _planRowHTMLV30 = planRowHTML;
planRowHTML = function (pid, date) {
  const w = dayWorkout(pid, date); if (!w || planSkipped(pid, date)) return _planRowHTMLV30(pid, date);
  return '<div class="planrow stack" id="planRow"><div class="trow going"><span class="tr-i" aria-hidden="true">' + icon('plan') + '</span><span class="tr-t"><b id="planRowTitle">Today · ' + esc(w.title) + '</b><span class="tiny muted" id="planRowSub">about ' + w.min + ' min · ' + esc(w.keys.map(k => EX[k].name).join(', ')) + '</span></span></div>' +
    (w.why ? '<p class="tiny muted" id="planRowWhy">' + esc(w.why) + '</p>' : '') + planActs41(pid, date, 'planLogIt') + '</div>';
};
// the Plan sheet: the changed workout, its exercises and why
const _planOvV30 = OV.plan.html;
OV.plan.html = o => { let h = _planOvV30(o); const w = dayWorkout(me(), o.date); if (!w) return h;
  const add = '<p class="tiny muted" id="planNowList">' + esc(w.keys.map(k => EX[k].name).join(', ')) + '</p>' + (w.why ? '<p class="tiny muted" id="planNowWhy">' + esc(w.why) + '</p>' : '');
  return h.replace(/(<p id="planNow">[\s\S]*?<\/p>)/, '$1' + add).replace(/<span class="chip">not planned yet<\/span>/, '<span class="chip accent">changed by the coach</span>'); };
// the This week strip (Train and the Program tab): today's cell names the changed workout
const _weekStripHTMLV30 = weekStripHTML;
weekStripHTML = function (pid) {
  let h = _weekStripHTMLV30(pid); const t = todayIso(), w = dayWorkout(pid, t); if (!w || dayInfo(pid, t).logged) return h;
  const re = new RegExp('(<button type="button" class="wkday )(open|planned)( today" data-a="dayplan-open" data-day="' + t + '" data-st=")(open|planned)("[\\s\\S]*?<span class="wl">)[\\s\\S]*?(</span></button>)');
  return h.replace(re, (all, a, b, c, d, e, f) => a + 'planned' + c + 'planned' + e.replace(/<span class="wi" aria-hidden="true">[\s\S]*?<\/span>/, '<span class="wi" aria-hidden="true">' + icon('lift') + '</span>') + esc(w.title) + f);
};
// the live workout's name follows the change too (a workout started before the change keeps its sets)
const _liveRebuildFollowV30 = liveRebuildFollow;
liveRebuildFollow = function (curKey) { _liveRebuildFollowV30(curKey); if (!wm) return; const w = dayWorkout(wm.pid, wm.date); if (w && wm.plan.title !== w.title) { wm.plan.title = w.title; if (wm.mini) wmPillDraw(); else wmDraw(); } };

/* --- what the coach knows each screen shows, read from the same functions the screens use --- */
function screensNow(pid) {
  if (P(pid).plan !== 'program') return '';
  const t = todayIso(), di = dayInfo(pid, t), w = dayWorkout(pid, t), p = planFor(pid, t), tx = planText(pid, p || planDefault(pid, t), t), pin = coachPinText(pid), f = ciFrom(pid, t), pv = ciPreview(pid, t, f.choice, f.opt);
  const lines = ['SCREENS NOW (what each one shows; all read the same workout):'];
  lines.push('- Train Today card: ' + (di.logged ? 'logged: ' + dayLineText(pid, t) : w ? 'Today · ' + w.title + ' (about ' + w.min + ' min)' : p ? 'Planned · ' + (PLAN_WORD[p.plan] || p.plan) + ': ' + tx.title : 'check-in suggests ' + (pv.title || 'a pick')));
  lines.push('- Plan sheet: ' + tx.title + (tx.time ? ' · ' + tx.time : '') + (w ? ' (changed by the coach)' : p ? ' (planned)' : ' (not planned yet)'));
  lines.push('- This week strip (Train and Program): today = ' + (di.logged ? 'done' : w ? w.title : p ? planShort(pid, p, t) : 'Open'));
  lines.push('- Coach Today bar: ' + pin.text);
  if (w) lines.push('- Exercises (live workout, lift sheet, tips): ' + w.keys.map(k => EX[k].name).join(', ') + (w.why ? '. Why: ' + w.why : ''));
  if (wm && wm.pid === pid && wm.date === t) lines.push('- Live workout: ' + (wm.plan.title || 'workout') + (wm.mini ? ' (minimized)' : ' (open)'));
  const sun = addDays(weekStart(t), 6); for (let d = addDays(t, 1); d <= sun; d = addDays(d, 1)) { const mv = movedTo(pid, d); if (mv) lines.push('- ' + dayLong30(d) + ': ' + planText(pid, mv, d).title + ' (moved there: ' + mv.add.filter(k => EX[k]).map(k => EX[k].name).join(', ') + ')'); }
  lines.push('You can change any of these with your tools; never say you can\'t change something from here. Settings, passcodes and sharing are theirs: say what to tap (Me > Workout, Me > Passcode, the Program tab\'s Default swaps).');
  return lines.join('\n');
}
const _chatPromptV30 = chatPrompt;
chatPrompt = function (who, msgs) {
  const p = _chatPromptV30(who, msgs); if (who === 'team' || who !== me()) return p;
  const s = screensNow(who);
  return s ? p + '\n\n' + s + '\nDROPPING SOMETHING TODAY ("no legs today", "skip chest"): call change_today with drop (body parts or exercise names). The app rebuilds today from this week\'s sets, keeps the length and moves the body part to a later day; repeat its why_line.' : p;
};
