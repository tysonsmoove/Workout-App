/* ---------- Version 35: tough love only when it's earned ---------- */
// Tough love has a default voice (direct, friendly, short, a little funny). The push comes out only on a trigger, never
// on routine logging, a question, soreness, pain, a bad night or a day the work got done, and at most once a day.
// The app decides, not only the coach's instructions: each message gets a verdict (pushNow), the prompt says it, and a
// reply that was allowed a push is saved with `push`, so the day's second trigger gets none (the hello counts too).
const PUSH_ASK = /\b(roast me|get on me|push me|be (tough|hard|harsh|mean|strict) (on|with) me|kick my (butt|ass|rear)|yell at me|light a fire|hold me accountable|don'?t go easy|no mercy|tough love me)\b/i;
const PUSH_HURT = /\b(sore|soreness|pain|painful|hurts?|hurting|hurt my|injur\w*|tweak\w*|strain\w*|sprain\w*|pulled (a|my)|aches?|aching|achy|cramp\w*)\b/i;
const PUSH_SLEEP = /\b(slept (bad|badly|poorly|terribl\w*|awful\w*|like crap)|bad (night|sleep)|rough night|(didn'?t|did not|couldn'?t|could not|barely|can'?t) sleep|no sleep|insomnia|up all night|(only|just) (\d|two|three|four|five) hours?( of sleep)?)\b/i;
const PUSH_EXCUSE = /\b(don'?t feel like|not feeling it|too tired|too busy|no time|can'?t be bothered|skip(ping)?\b|lazy|not going|won'?t make it|blow(ing)? (it )?off|bail(ing)?|maybe tomorrow|next week|not today|nah)\b/i;
const PUSH_DONE = /\b((did|finished|crushed|completed|smashed|knocked out|got in|got through|hit) (my |the |a |an |today'?s )?(workout|lift|lifts|session|walk|run|cardio|leg day|gym|swim|laps)|worked out|went to the gym|lifted today)\b/i;
const PUSH_LOG = /\b(i (had|ate|drank|grabbed|got)|for (breakfast|lunch|dinner|a snack|dessert)|log(ged)?\b|oz of water|cups? of|calories|protein shake|weighed)\b/i;
const PUSH_QUESTION = /\?\s*$|^\s*(how|what|why|when|where|which|who)\b/i;
const GO_PLANS = ['lift', 'express', 'long', 'cardio'];
const isActive = (pid, d) => dayInfo(pid, d).active;
// a day's check-in, saved or (for this phone's profile) in the draft
const checkinOn = (pid, d) => { const r = state.data[pid].sessions[d]; if (r && r.checkin) return r.checkin; if (pid === me() && d === todayIso()) { try { return model(d).checkin || null; } catch (e) { return null; } } return null; };
// last night's sleep, felt rough or short
const badNight = pid => { const s = sleepOn(pid, todayIso()); return !!(s && (s.feel === 'rough' || s.mins < 330)); };
// days in a row before today with no activity, from the start date; a planned rest or recovery day ends the run (that was the plan)
function idleDays(pid) {
  let n = 0; const start = startDate(pid);
  for (let i = 1; i <= 14; i++) { const d = addDays(todayIso(), -i); if (d < start || isActive(pid, d)) break; const p = planFor(pid, d); if (p && ['rest', 'recovery'].includes(p.plan)) break; n++; }
  return n;
}
// a planned workout yesterday (or the day before) that didn't happen
function missedPlan(pid) {
  for (let i = 1; i <= 2; i++) { const d = addDays(todayIso(), -i); if (d < startDate(pid) || d < weekStart(todayIso()) && i > 1) break; const p = planFor(pid, d); if (p && GO_PLANS.includes(p.plan) && !isActive(pid, d)) return d; }
  return null;
}
// days this week before today with food logged and protein under goal
const proteinMisses = pid => { const ws = weekStart(todayIso()); let n = 0; for (let d = ws; d < todayIso(); d = addDays(d, 1)) if (dayTotals(pid, d).count > 0 && fuelParts(pid, d).prot !== 1) n++; return n; };
const goDay = pid => { const p = planFor(pid, todayIso()); return !!(p ? GO_PLANS.includes(p.plan) : P(pid).plan === 'program' && DAYS[nextDayKey(todayIso())]); };
// a push already used today: a saved reply that was allowed one, or the hello shown with one
const pushedToday = pid => chatToday(pid).some(m => m.role === 'coach' && m.push) || !!(state.hello && state.hello[pid] && state.hello[pid].day === todayIso() && state.hello[pid].push);
// the verdict for one message (text) or for the hello (text null): { push: trigger or null, mode, why }
function pushVerdict(pid, text) {
  const t = String(text || ''), ask = PUSH_ASK.test(t), hurt = PUSH_HURT.test(t) || checkinOn(pid, todayIso()) === 'sore', sleep = PUSH_SLEEP.test(t) || badNight(pid);
  const done = isActive(pid, todayIso()) || PUSH_DONE.test(t);
  if (hurt) return { push: null, mode: 'care', why: 'they are sore or hurt' };
  if (sleep) return { push: null, mode: 'care', why: 'a bad night\'s sleep' };
  if (done && !ask) return { push: null, mode: 'celebrate', why: 'they did the work today' };
  const question = text != null && PUSH_QUESTION.test(t), log = text != null && PUSH_LOG.test(t), excuse = text != null && PUSH_EXCUSE.test(t);
  if (!ask && question) return { push: null, mode: 'normal', why: 'a question' };
  if (!ask && log && !excuse) return { push: null, mode: 'normal', why: 'routine logging' };
  const trig = ask ? 'asked' : excuse && goDay(pid) ? 'excuse' : missedPlan(pid) ? 'missed' : idleDays(pid) >= 2 ? 'idle' : proteinMisses(pid) >= 3 ? 'protein' : null;
  if (!trig) return { push: null, mode: 'normal', why: 'nothing calls for it' };
  if (pushedToday(pid)) return { push: null, mode: 'normal', why: 'already pushed once today', trig };
  return { push: trig, mode: 'push', why: { asked: 'they asked to be pushed', excuse: 'an excuse on a day the plan says go', missed: 'a planned workout was missed', idle: idleDays(pid) + ' days in a row with no activity', protein: 'protein missed ' + proteinMisses(pid) + ' days this week' }[trig] };
}
STYLE_RULES.tough = 'COACH STYLE: Tough love, earned. Default voice: a direct, friendly coach: short, confident, a little funny. Set the plan instead of only offering it: use plan_day or plan_workout (saved with Undo) and tell them; they can always say no. The push (a roast-style line) comes out ONLY when the TOUGH LOVE NOW line says yes, at most one such line, and the rest of the reply stays normal. Never tough on routine logging, questions, soreness, pain, a bad night\'s sleep, or a day they did the work (then celebrate).';
const PUSH_SAY = {
  push: v => 'TOUGH LOVE NOW: yes (' + v.why + '). One short roast-style line, a little funny, never about weight or body; then a normal, helpful reply.',
  care: v => 'TOUGH LOVE NOW: no (' + v.why + '). Be understanding: lighter options, rest is fine, no calling out.',
  celebrate: v => 'TOUGH LOVE NOW: no (' + v.why + '). Celebrate it: name what they did. No calling out.',
  normal: v => 'TOUGH LOVE NOW: no (' + v.why + '). Default voice only: no roast lines, no calling out.'
};
state.pushNow = {};
const _chatPrompt35 = chatPrompt;
chatPrompt = function (who, msgs) {
  const p = _chatPrompt35(who, msgs); if (who === 'team' || styleOf(who) !== 'tough') { if (state.pushNow) state.pushNow[who] = null; return p; }
  const last = (msgs || []).filter(m => m.role === 'me').slice(-1)[0], v = pushVerdict(who, last ? last.text : '');
  state.pushNow[who] = v.push; // saved with the reply (`push`), so the day's next trigger gets none
  return p + '\n' + PUSH_SAY[v.mode](v);
};
let helloPush = null;
// the hello: the push line only on a trigger, once a day, never on a sore day or after a bad night
helloText = function (pid) {
  let h = _helloText34(pid); const st = styleOf(pid);
  const n = x => x.split(/(?<=[.?!]) /).length, fits = x => n(h + ' ' + x) <= 6;
  const g = yesterdayGaps(pid); if (g && fits(g.text)) { gapMark(pid, g.y, g.keys); h += ' ' + g.text; }
  helloPush = null; let line = '';
  if (st === 'tough') {
    const v = pushVerdict(pid, null), idle = idleDays(pid);
    if (v.mode === 'celebrate') line = 'Today counted already. That\'s how it\'s done.';
    else if (v.push === 'missed') line = 'Yesterday\'s workout didn\'t happen. Today it does.';
    else if (v.push === 'idle') line = 'You\'ve been on your butt ' + (idle >= 7 ? 'a week' : idle + ' days') + ': today you move, no excuses.';
    else if (v.push === 'protein') line = 'Protein\'s been short ' + proteinMisses(pid) + ' days this week. Let\'s fix that today.';
    if (line && v.push && fits(line)) helloPush = v.push;
  } else if (st === 'gentle' && dayInfo(pid, addDays(todayIso(), -1)).active) line = 'Yesterday counted: that\'s a win.';
  if (line && fits(line)) h += ' ' + line;
  return h;
};
const _helloFor35 = helloFor;
helloFor = function (who) {
  const had = state.hello && state.hello[who] && state.hello[who].day === todayIso(), h = _helloFor35(who);
  if (h && !had) h.push = helloPush || null; // shown with a push: that is the day's one
  return h;
};

/* ---------- Version 35: a body part left out of a day wins ---------- */
// A day's plan can carry `no` (body-part words: legs, chest, back, shoulders, arms, core...). Every list for that day
// leaves those muscles out, a move never lands there, and a save strips them from anything moved there (`add`).
const noWordsOf = list => dropParse(Array.isArray(list) ? list : [list]).words.filter(w => DROP_WORDS[w]);
const planNoWords = (pid, date) => { const p = state.data[pid] && state.data[pid].plans[date]; return p && Array.isArray(p.no) ? noWordsOf(p.no) : []; };
const planNoMus = (pid, date) => dropParse(planNoWords(pid, date)).mus;
const noOut = (pid, date, keys) => { const mus = planNoMus(pid, date); return mus.length ? (keys || []).filter(k => !mus.includes(primaryMus(k))) : (keys || []); };
const noTitle = t => { const m = /\bno ([a-z][a-z ,&/]*?)(?=[),.;:(·\-]|$)/i.exec(String(t || '')); return m ? noWordsOf(m[1].split(/,|\band\b|&|\//).map(s => s.trim().toLowerCase()).filter(Boolean)) : []; };
const _savePlan35 = savePlan;
savePlan = async function (pid, date, patch) {
  if (!patch) return _savePlan35(pid, date, patch);
  if ('no' in patch) patch = Object.assign({}, patch, { no: Array.isArray(patch.no) && noWordsOf(patch.no).length ? noWordsOf(patch.no) : null });
  const cur = state.data[pid].plans[date], no = 'no' in patch ? patch.no : cur && cur.no, mus = dropParse(Array.isArray(no) ? no : []).mus;
  const add = 'add' in patch ? patch.add : cur && cur.add;
  if (mus.length && Array.isArray(add)) { const keep = add.filter(k => !mus.includes(primaryMus(k))); if (keep.length !== add.length) patch = Object.assign({}, patch, keep.length ? { add: keep } : { add: null, addWord: null, addFrom: null }); }
  return _savePlan35(pid, date, patch);
};
// the lists for a day (card, preview, live start, coach context) leave out what the day excludes; sets already logged stay
const _plannedFor35 = plannedFor;
plannedFor = function (date, kind, m, all) {
  const slots = _plannedFor35(date, kind, m, all), mus = planNoMus(me(), date); if (!mus.length || liveListOf(m)) return slots;
  const logged = k => !!(m && m.ex && m.ex[k] && m.ex[k].reps.some(r => r !== '' && r != null));
  return slots.filter(p => logged(p.key) || !mus.includes(primaryMus(p.key)));
};
const _planWorkoutFor35 = planWorkoutFor;
planWorkoutFor = function (pid, date, kind, m) {
  const w = _planWorkoutFor35(pid, date, kind, m); if (!w) return w; const keys = noOut(pid, date, w.keys); if (keys.length === w.keys.length) return w;
  const no = planNoWords(pid, date); return Object.assign({}, w, { keys, title: /\bno\b/.test(w.title) ? w.title : w.title + ' · no ' + listAnd(no) });
};
const _planText35 = planText;
planText = function (pid, p, date) {
  const tx = _planText35(pid, p, date), no = date ? planNoWords(pid, date) : []; if (!no.length || !p || !['lift', 'express', 'long'].includes(p.plan) || /\bno\b/.test(tx.title)) return tx;
  return Object.assign({}, tx, { title: tx.title.replace(/ \+ [a-z ]+$/, '') + ' · no ' + listAnd(no) });
};
const _chatContext35 = chatContext;
chatContext = function (who) {
  const c = _chatContext35(who); if (who === 'team') return c; const t = todayIso(), out = [];
  for (let d = t; d <= addDays(t, 13); d = addDays(d, 1)) { const no = planNoWords(who, d); if (no.length) out.push(dayLong30(d) + ' ' + shortD(d) + ': no ' + listAnd(no)); }
  return out.length ? c + '\nLeft out by their request (never put these back or move them there without asking): ' + out.join('; ') + '.' : c;
};

// The coach's tools: "no legs" is kept on the day; a body part dropped for soreness is never moved on the coach's own:
// it asks once ("Want legs on Saturday instead?") and moves it only on a yes (move_body_part checks for one).
const MOVE_YES = /\b(yes|yeah|yep|yup|sure|ok|okay|do it|sounds good|go ahead|let'?s do (it|that)|please do|works for me|that works|perfect)\b/i;
const lastMine = who => chatMsgs(who).filter(m => m.role === 'me').slice(-1)[0] || null;
// the move the coach offered in its last reply before their latest message
function moveOffer(who) {
  const ms = chatMsgs(who); let i = ms.length - 1; while (i >= 0 && ms[i].role !== 'me') i--; if (i < 0) return null;
  for (let j = i - 1; j >= 0; j--) if (ms[j].role === 'coach') return ms[j].offer && ms[j].offer.date >= todayIso() ? ms[j].offer : null;
  return null;
}
const _chatTools35 = chatTools;
chatTools = function (who, cards) {
  const list = _chatTools35(who, cards); if (who === 'team' || who !== me()) return list;
  const lastLine = (ts, d) => autoSt(cards).lines.filter(l => ts.includes(l.t) && (!d || l.date === d)).slice(-1)[0] || null;
  const out = list.map(t => {
    if (t.name === 'change_today') return Object.assign({}, t, {
      description: t.description + ' A body part dropped is kept off today ("no legs"). When it is dropped because they are sore or hurt, pass sore: true: nothing is moved; ask once whether they want it on the day offered (ask_move), and call move_body_part only after they say yes.',
      inputSchema: Object.assign({}, t.inputSchema, { properties: Object.assign({}, t.inputSchema.properties, { sore: { type: 'boolean', description: 'They are sore or hurt.' } }) }),
      execute: async i => {
        const r = await t.execute(i), words = Array.isArray(i.drop) ? noWordsOf(i.drop) : [], l = lastLine(['rebuild'], todayIso()); if (!l || !words.length) return r;
        l.no = words;
        const sore = i.sore === true || PUSH_HURT.test((lastMine(who) || {}).text || '') || checkinOn(who, todayIso()) === 'sore';
        if (sore && l.move) {
          const mv = l.move; l.move = null; l.why = String(l.why || '').replace(/\s*[A-Z][a-z ]* moved to [A-Za-z]+\.$/, '') + ' ' + mv.word.charAt(0).toUpperCase() + mv.word.slice(1) + ' are off until they feel better.';
          cards.offer = { word: mv.word, keys: mv.keys, date: mv.date, from: todayIso() };
          return Object.assign({}, r, { saved: autoSt(cards).lines.map(autoText), why_line: l.why, moved: 'nothing', ask_move: 'Want ' + mv.word + ' on ' + dayLong30(mv.date) + ' instead?', note: (r.note || '') + ' Nothing was moved. Ask them once, in these words: "Want ' + mv.word + ' on ' + dayLong30(mv.date) + ' instead?" Call move_body_part only if they say yes.' });
        }
        // dropped again while sore (already off today): the same offer as before, asked once more
        const prev = sore && !l.move ? chatToday(who).filter(m => m.role === 'coach' && m.offer && m.offer.from === todayIso() && m.offer.date > todayIso() && words.some(w => m.offer.word.includes(w) || w.includes(m.offer.word))).slice(-1)[0] : null;
        if (prev) { cards.offer = prev.offer; const q = 'Want ' + prev.offer.word + ' on ' + dayLong30(prev.offer.date) + ' instead?'; return Object.assign({}, r, { moved: 'nothing', ask_move: q, note: (r.note || '') + ' Nothing was moved. Ask them once, in these words: "' + q + '" Call move_body_part only if they say yes.' }); }
        return r;
      } });
    if (t.name === 'plan_workout' || t.name === 'plan_day') return Object.assign({}, t, {
      description: t.description + ' exclude: body parts they don\'t want that day (legs, chest, back, shoulders, arms, core), kept on the day; [] clears it. A day\'s left-out body parts always win.',
      inputSchema: Object.assign({}, t.inputSchema, { properties: Object.assign({}, t.inputSchema.properties, { exclude: { type: 'array', items: { type: 'string' }, maxItems: 6 } }) }),
      execute: async i => {
        const d = vDate(i.date), given = Array.isArray(i.exclude), words = given ? noWordsOf(i.exclude) : t.name === 'plan_workout' ? noTitle(i.title) : [];
        const eff = given ? words : Array.from(new Set((d ? planNoWords(who, d) : []).concat(words))), mus = dropParse(eff).mus;
        if (t.name === 'plan_workout' && mus.length) {
          const ex = (Array.isArray(i.exercises) ? i.exercises : []).map(x => exKey30(x && x.exercise)).filter(k => k && mus.includes(primaryMus(k)));
          if (ex.length) throw new Error(shortD(d) + ' has no ' + listAnd(eff) + ' (they asked). Leave out ' + ex.map(k => EX[k].name).join(', ') + ', or pass exclude: [] if they now want them.');
        }
        const r = await t.execute(i), l = d && (given || words.length) ? lastLine(['plan', 'rebuild'], d) : null; if (l) l.no = given ? words : eff;
        return r;
      } });
    return t;
  });
  if (P(who).plan === 'program') out.push({
    name: 'move_body_part',
    description: 'Move a body part they dropped (sore) to a later day this week, ONLY after they said yes to your offer ("Want legs on Saturday instead?"). date is optional (the offered day); a day that leaves that body part out is refused.',
    inputSchema: { type: 'object', properties: { date: { type: 'string', description: 'YYYY-MM-DD, if they picked another day' } } },
    execute: i => {
      mine35(who); const o = moveOffer(who), said = (lastMine(who) || {}).text || '';
      if (!o) throw new Error('There is no move to make: nothing was offered. Ask them first.');
      if (!MOVE_YES.test(said) && !i.date) throw new Error('They have not said yes. Ask once: "Want ' + o.word + ' on ' + dayLong30(o.date) + ' instead?"');
      const d = i.date ? vDate(i.date) : o.date; if (!d || d <= todayIso() || !planDateOk(d)) throw new Error('Use a later day in the next two weeks, YYYY-MM-DD.');
      const mus = planNoMus(who, d); if (o.keys.some(k => mus.includes(primaryMus(k)))) throw new Error(shortD(d) + ' leaves ' + listAnd(planNoWords(who, d)) + ' out (they asked). Pick another day.');
      return autoPush(cards, [{ t: 'move', date: d, keys: o.keys, word: o.word, from: o.from }]);
    } });
  return out;
};
const mine35 = who => { if (me() !== who || lockShowing()) throw new Error('This profile is not open now. Nothing can be changed.'); };
V31_ORDER.splice(V31_ORDER.indexOf('change_today') + 1, 0, 'move_body_part'); // kept with the other workout tools when the list is cut
// a lift day that leaves a body part out has its own list (the program's day without it), on every screen
const _dayWorkout35 = dayWorkout;
dayWorkout = function (pid, date) {
  const w = _dayWorkout35(pid, date), no = planNoWords(pid, date); if (w || !no.length || pid !== me() || P(pid).plan !== 'program') return w;
  const p = planOn(pid, date); if (p && !['lift', 'express', 'long'].includes(p.plan)) return null;
  const rec = state.sessions[date]; if (rec && normalize(rec).kind === 'strength') return null;
  const m = model(date), kind = nextDayKey(date), keys = plannedFor(date, kind, Object.assign({}, m, { kindSel: kind }), true).map(x => x.key); if (!keys.length) return null;
  return { kind, title: DAYS[kind].name + ' · no ' + listAnd(no), keys, min: estMin30(keys, date), why: 'No ' + listAnd(no) + ' on ' + dayLong30(date) + ', as asked.' };
};

/* ---------- Version 35: the workout preview, before starting ---------- */
// One function builds a day's lift list the way Start builds it (the program day, a rebuild or a planned workout, the
// coach's extra exercise, the coach's order), so the preview, live mode and what Finish saves are the same list.
// Edits save to that day's plan as its own workout (`workout: [{key, sets, reps, w}]`; null means "the usual") with
// Undo; Start pins the order shown. Opening the preview writes nothing.
const LIFTP = ['lift', 'express', 'long'];
function pvOrdered(slots, order, park) {
  const at = p => { const i = order.indexOf(p.after || p.base); return (i < 0 ? 99 : i) + (p.after ? 0.5 : 0); };
  return slots.map((p, i) => ({ p, i })).sort((a, b) => (a.p.addon ? 1 : 0) - (b.p.addon ? 1 : 0) || (park.includes(a.p.key) ? 1 : 0) - (park.includes(b.p.key) ? 1 : 0) || at(a.p) - at(b.p) || a.i - b.i).map(x => x.p);
}
// fresh: the list a new live start builds (Start calls this after the draft has the check-in and the day)
function pvPlan(date, fresh) {
  const pid = me(); if (!state.data[pid] || P(pid).plan !== 'program' || !validIso(date)) return null;
  const d = state.drafts[date], m = d || model(date), kind = kindFor(date, m); if (!DAYS[kind]) return null;
  const rec = state.sessions[date], own = !!(rec && normalize(rec).kind === 'strength'), lv = liveListOf(d);
  if (!fresh && (lv || own || (d && d.wm))) {
    const order = lv ? lv.list.map(x => x.base) : (d && d.order) || [];
    return { date, kind, slots: pvOrdered(plannedFor(date, kind, m), order, (d && d.park) || []), locked: lv || (d && d.wm) ? 'live' : 'saved' };
  }
  const ck = m.checkin || (!fresh && date === todayIso() ? (ciFrom(pid, date) || {}).choice : null) || null; // a start uses the check-in it was given; the preview, the one Start would use
  const base = Object.assign({}, m, { addon: null, addonWhy: null, kindSel: kind }, ck ? { checkin: ck } : null);
  const slots = plannedFor(date, kind, base), pw = planWorkoutFor(pid, date, kind, base), rb = !!(base.rebuild && base.rebuild.kind === kind);
  let ad = pw || rb || ck === 'short' ? null : coachAddon(pid, slots);
  if (ad && (slots.some(p => p.key === ad.key || p.base === ad.key) || planNoMus(pid, date).includes(primaryMus(ad.key)))) ad = null;
  const order = pw || rb ? slots.map(p => p.base) : coachOrder(pid, slots, hourNow()), list = pvOrdered(slots, order, []); // a planned or rebuilt list keeps its own order (the Today card's)
  if (ad) list.push({ base: ad.key, key: ad.key, addon: true });
  return { date, kind, slots: list, order, addon: ad, pw: !!pw, express: ck === 'short' && !pw && !rb };
}
// a fresh live start uses the order and the extra exercise the preview showed (called from wmLiftInit)
function pvStartFix(date) {
  const v = pvPlan(date, true); if (!v) return null; const f = state.pvFix;
  if (f && f.date === date && f.order.slice().sort().join() === v.order.slice().sort().join()) return { order: f.order, addon: f.addon && v.addon && f.addon.key === v.addon.key ? f.addon : v.addon };
  return { order: v.order, addon: v.addon };
}
// a day with a lift to preview: today's lift (not done yet) or a lift planned in the next two weeks
function pvDayOk(pid, date) {
  if (pid !== me() || P(pid).plan !== 'program' || !validIso(date) || date < todayIso() || date > addDays(todayIso(), 14)) return false;
  const d = state.drafts[date]; if (date === todayIso() && d && (d.wm || liveListOf(d))) return true;
  if (dayInfo(pid, date).logged) return false;
  const p = planOn(pid, date); if (p) return LIFTP.includes(p.plan) && !!pvPlan(date);
  if (date !== todayIso() || planSkipped(pid, date)) return false;
  return !!dayWorkout(pid, date) || ['strong', 'short'].includes(ciFrom(pid, date).choice) && !!pvPlan(date);
}
// the next lifts ahead, for the Program tab's "Next up"
function pvNextDays(pid, n) { const out = []; for (let i = 0; i <= 14 && out.length < n; i++) { const d = addDays(todayIso(), i); if (pvDayOk(pid, d)) out.push(d); } return out; }

// what the day's plan says for one exercise (a preview edit or the coach's planned workout); a coach rebuild of today wins
// version 41: a rebuild the coach made from a planned workout carries that workout's sets, reps and weights (rx), and
// one saved before version 41 takes them from the coach's plan it was made from
function pvEntry(date, key) {
  if (!date || !key || !state.data) return null; const pid = me(); if (!state.data[pid] || P(pid).plan !== 'program') return null;
  const has = e => !!(e && (isNum(e.sets) || isNum(e.reps) || isNum(e.w)));
  const p = state.data[pid].plans[date], d = state.drafts[date];
  const rec = state.sessions[date]; if (rec && !(d && d.wm) && normalize(rec).kind === 'strength') return null;
  if (d && d.rebuild) { const rx = rbWorkout41(pid, date, d.rebuild), e = rx && rx.find(x => x && x.key === key); return has(e) ? e : null; }
  if (!p || !Array.isArray(p.workout) || !LIFTP.includes(p.plan) || p.choice) return null; // a plan waiting on Switch or Keep (sets were logged first) is not today's list
  const e = p.workout.find(x => x && x.key === key); return has(e) ? e : null;
}
const _specFor35 = specFor;
specFor = function (key, date) {
  const sp = _specFor35(key, date), e = pvEntry(date, key); if (!e || !sp) return sp;
  return Object.assign({}, sp, isNum(e.sets) ? { sets: e.sets } : null, isNum(e.reps) ? { lo: e.reps, hi: e.reps } : null);
};
const _suggest35 = suggest;
suggest = function (key, date, spec) {
  const sg = _suggest35(key, date, spec), e = spec ? null : pvEntry(date, key); if (!e || !sg) return sg;
  return Object.assign({}, sg, isNum(e.w) && !EX[key].bw ? { w: e.w } : null, isNum(e.sets) ? { sets: e.sets, deload: false } : null);
};
const _coachRx35 = coachRx;
coachRx = function (pid, key, date, at) {
  const rx = _coachRx35(pid, key, date, at), e = at && at.kind ? null : pvEntry(date, key); if (!e || !rx) return rx;
  const n = isNum(e.sets) ? e.sets : rx.sets.length, w = isNum(e.w) && !EX[key].bw ? e.w : null, r = isNum(e.reps) ? e.reps : null;
  const sets = Array.from({ length: n }, (x, i) => { const s = rx.sets[i] || rx.sets[rx.sets.length - 1] || { w: rx.w, r: r || EX[key].hi }; return { w: w != null ? w : s.w, r: r != null ? r : s.r }; });
  return Object.assign({}, rx, { sets, pattern: w != null ? 'straight' : rx.pattern, w: w != null ? w : rx.w, why: ['Your plan for ' + (date === todayIso() ? 'today' : dayLong30(date)) + ': ' + pvRxText(key, n, r, w != null ? w : rx.w) + '.'].concat(rx.why.filter(x => !/^You usually (ramp|do a top|drop)/.test(x))).slice(0, 3) });
};
const pvRxText = (key, n, reps, w) => n + ' × ' + reps + (EX[key].bw ? '' : ' @ ' + fmtW(key, w));
// one row as the preview shows it, from the same functions live mode reads
function pvRow(date, p) {
  const key = p.key, ex = EX[key], m = state.drafts[date] || model(date), sp = specFor(key, date), sg = suggest(key, date), n = setCount(key, m, date);
  const reps = sp.lo === sp.hi ? String(sp.lo) : sp.lo + '–' + sp.hi, w = ex.bw ? null : sg.w;
  const why = (p.addon && (m.addonWhy || (pvCur && pvCur.addon && pvCur.addon.why))) || (coachRx(me(), key, date, { base: p.base }).why || [])[0] || '';
  return { key, base: p.base, addon: !!p.addon, n, reps, w, rx: n + ' × ' + reps + (ex.bw ? ' · bodyweight' : ' @ ' + fmtW(key, w)), equip: ex.equip, why };
}
let pvCur = null; // the list on screen, so an edit changes exactly what was shown
let pvDrawn = ''; // Version 42: the preview sheet as last drawn, so a redraw that would draw the same sheet is skipped
function pvTitle(date, v) { const w = dayWorkout(me(), date); return w && w.kind === v.kind ? w.title : (v.express ? 'Express ' : '') + DAYS[v.kind].name + (planNoWords(me(), date).length && !/\bno\b/.test(DAYS[v.kind].name) ? ' · no ' + listAnd(planNoWords(me(), date)) : ''); }
OV.pv = {
  html: o => {
    const date = o.date, v = pvPlan(date); pvCur = v;
    if (!v) return pvDrawn = '<div class="ov" role="dialog" aria-modal="true" aria-label="Workout preview" id="pvSheet">' + ovHead('Workout', rel(date)) + '<p id="pvNone">No lift on this day.</p><div class="row"><button type="button" class="primary" data-a="ov-close">Done</button></div></div>';
    const rows = v.slots.filter(p => EX[p.key]).map(p => pvRow(date, p)), keys = rows.map(r => r.key), today = date === todayIso(), edit = !v.locked && pvDayOk(me(), date), open = state.pvEdit && state.pvEdit.date === date ? state.pvEdit.i : -1;
    const warm = DAYS[v.kind].full ? '5–10 easy minutes on the track, treadmill or bike, enough to feel warm.' : 'Treadmill · Fitness+, ' + TREAD_MIN[phaseOf(date)] + ' min.';
    let h = '<div class="ov tall" role="dialog" aria-modal="true" aria-label="Workout preview" id="pvSheet">' + ovHead(esc(pvTitle(date, v)), (today ? 'Today' : esc(dayLong30(date) + ' · ' + nice(date))) + ' · about ' + estMin30(keys, date) + ' min') + '<div class="pvbody" data-scroll>';
    h += '<p class="pvwarm" id="pvWarm"><b>Warm-up</b> · ' + esc(warm) + '</p>';
    if (v.locked) h += '<p class="tiny muted" id="pvLocked">' + (v.locked === 'live' ? 'This workout is in progress: change it in the live workout.' : 'This workout is saved.') + '</p>';
    h += '<ol class="pvlist" id="pvList">' + rows.map((r, i) => {
      const opts = edit && open === i ? swapOptions(v.slots, v.slots[i]).filter(k => EX[k] && neverTo(k) === k && !planNoMus(me(), date).includes(primaryMus(k)) && !keys.includes(k)).slice(0, 6) : [];
      return '<li class="pvrow' + (open === i ? ' open' : '') + '" data-key="' + r.key + '" data-i="' + i + '">' +
        '<div class="pvline">' + (edit ? '<span class="pvgrip" data-pvdrag="' + i + '" data-nodrag aria-hidden="true">' + '<i></i><i></i><i></i></span>' : '') +
        '<button type="button" class="pvmain" data-a="guide-open" data-k="' + r.key + '" data-from="pv"><b class="pvname">' + esc(EX[r.key].name) + (r.addon ? ' <span class="chip">extra</span>' : '') + '</b><span class="pvrx num">' + esc(r.rx) + '</span><span class="tiny muted pveq">' + esc(r.equip) + '</span>' + (r.why ? '<span class="tiny pvwhy">' + esc(r.why) + '</span>' : '') + '</button>' +
        (edit ? '<button type="button" class="pvmore" data-a="pv-edit" data-i="' + i + '" aria-expanded="' + (open === i) + '" aria-label="Change ' + esc(EX[r.key].name) + '">Edit</button>' : '') + '</div>' +
        (edit && open === i ? '<div class="pvedit" id="pvEdit">' +
          '<div class="pvsteps">' + [['sets', 'Sets', r.n], ['reps', 'Reps', r.reps]].concat(EX[r.key].bw ? [] : [['w', EX[r.key].per ? 'Lb each' : 'Lb', r.w]]).map(f => '<div class="pvstep"><span class="eyebrow">' + f[1] + '</span><div><button type="button" data-a="pv-step" data-i="' + i + '" data-f="' + f[0] + '" data-d="-1" aria-label="' + f[1] + ' down">−</button><b class="num" id="pv_' + f[0] + '">' + esc(String(f[2])) + '</b><button type="button" data-a="pv-step" data-i="' + i + '" data-f="' + f[0] + '" data-d="1" aria-label="' + f[1] + ' up">+</button></div></div>').join('') + '</div>' +
          '<div class="row pvmoves"><button type="button" class="small" data-a="pv-move" data-i="' + i + '" data-d="-1"' + (i === 0 ? ' disabled' : '') + '>Move up</button><button type="button" class="small" data-a="pv-move" data-i="' + i + '" data-d="1"' + (i === rows.length - 1 ? ' disabled' : '') + '>Move down</button><button type="button" class="small danger" id="pvRemove" data-a="pv-remove" data-i="' + i + '"' + (rows.length < 2 ? ' disabled' : '') + '>Remove</button></div>' +
          (opts.length ? '<div class="eyebrow">Swap for</div><div class="pvswaps" id="pvSwaps">' + opts.map(k => '<button type="button" class="wm-btn" data-a="pv-swap" data-i="' + i + '" data-to="' + k + '"><span>' + esc(EX[k].name) + '</span><span class="tiny muted">' + esc(EX[k].equip) + '</span></button>').join('') + '</div>' : '<p class="tiny muted">No other exercise for this muscle here.</p>') +
          '</div>' : '') + '</li>';
    }).join('') + '</ol>';
    if (edit) h += '<p class="tiny muted" id="pvNote">Tap an exercise for how to do it. Changes save to ' + (today ? 'today\'s' : 'this day\'s') + ' plan right away, with Undo.</p>';
    h += (today && edit ? '<button type="button" class="quiet pvlogit" id="pvLogIt" data-a="pv-log">Log it instead</button>' : '') + '</div><div class="row pvacts">' + (edit ? '<button type="button" class="second" id="pvAsk" data-a="pv-ask">Ask the coach</button>' : '') + '<button type="button" class="second" id="pvPlan" data-a="pv-plan">' + (today ? 'Change today\'s plan' : 'Plan for this day') + '</button>' +
      (today && edit ? '<button type="button" class="primary" id="pvStart" data-a="pv-start">Start Workout</button>' : today && v.locked === 'live' ? '<button type="button" class="primary" id="pvStart" data-a="pv-start">Back to the workout</button>' : '<button type="button" class="primary" data-a="ov-close">Done</button>') + '</div></div>';
    return pvDrawn = h;
  },
  after: () => pvDragWire()
};
ACT['pv-open'] = el => { const d = el.dataset.day || todayIso(); if (!pvDayOk(me(), d)) { if (el.dataset.alt && ACT[el.dataset.alt]) ACT[el.dataset.alt](el); return; } state.pvEdit = null; state.pvFix = null; openOv({ type: 'pv', date: d }); };
ACT['pv-edit'] = el => { const o = state.ov; if (!o || o.type !== 'pv') return; const i = Number(el.dataset.i); state.pvEdit = state.pvEdit && state.pvEdit.i === i ? null : { date: o.date, i }; renderOv(); };
ACT['pv-plan'] = () => { const o = state.ov; if (!o || o.type !== 'pv') return; openOv({ type: 'plan', date: o.date }); }; // the plan sheet in its place
// the shown list as the day's own workout, then one change, saved with Undo
function pvRows() { const o = state.ov, date = o.date, p = planOn(me(), date), had = p && Array.isArray(p.workout) && !(state.drafts[date] && state.drafts[date].rebuild) ? p.workout : [];
  return pvCur.slots.filter(s => EX[s.key]).map(s => { const e = had.find(x => x && x.key === s.key) || {}; return { key: s.key, sets: isNum(e.sets) ? e.sets : null, reps: isNum(e.reps) ? e.reps : null, w: isNum(e.w) ? e.w : null }; }); }
async function pvSave(rows, label) {
  const o = state.ov; if (!o || o.type !== 'pv' || !pvCur || pvCur.locked) return false; const pid = me(), date = o.date; if (!pvDayOk(pid, date)) return false;
  const path = PATH.plan(pid, date), before = logClone(getDoc(path)), d = state.drafts[date], rb = d && d.rebuild ? logClone(d.rebuild) : null, cur = planOn(pid, date);
  const ok = await savePlan(pid, date, { plan: cur && LIFTP.includes(cur.plan) ? cur.plan : 'lift', workout: rows, add: null, addWord: null, addFrom: null, by: null });
  if (!ok) return false;
  if (d && d.rebuild) { delete d.rebuild; persistDrafts(); } // the list shown, as edited, replaces the coach's rebuild of today (Undo brings it back)
  state.pvUndo = { date, path, before, after: canon(getDoc(path)), rb };
  render(); renderOv(); toastAction(label, 'Undo', 'pv-undo'); return true;
}
ACT['pv-undo'] = async () => {
  const u = state.pvUndo; if (!u) return; if (canon(getDoc(u.path)) !== u.after) { toast('Can\'t undo, it changed on the other phone.', 3800); return; }
  state.pvUndo = null; if (!(await write(u.path, u.before))) return;
  if (u.rb) { draft(u.date).rebuild = u.rb; persistDrafts(); }
  render(); if (state.ov) renderOv(); toast('Put back.');
};
ACT['pv-remove'] = async el => { const i = Number(el.dataset.i), rows = pvRows(); if (!rows[i] || rows.length < 2) return; const k = rows[i].key; rows.splice(i, 1); state.pvEdit = null; await pvSave(rows, EX[k].name + ' removed'); };
ACT['pv-move'] = async el => { const i = Number(el.dataset.i), j = i + Number(el.dataset.d); await pvMove(i, j); };
async function pvMove(i, j) { const rows = pvRows(); if (!rows[i] || j < 0 || j >= rows.length || i === j) return; const [r] = rows.splice(i, 1); rows.splice(j, 0, r); if (state.pvEdit) state.pvEdit = { date: state.ov.date, i: j }; await pvSave(rows, EX[r.key].name + ' moved to ' + (j + 1) + ' of ' + rows.length); }
ACT['pv-swap'] = async el => { const i = Number(el.dataset.i), to = el.dataset.to, rows = pvRows(); if (!rows[i] || !EX[to] || rows.some(r => r.key === to)) return; const from = rows[i].key; rows[i] = { key: to, sets: rows[i].sets, reps: null, w: null }; await pvSave(rows, EX[to].name + ' instead of ' + EX[from].name); };
ACT['pv-step'] = async el => {
  const i = Number(el.dataset.i), f = el.dataset.f, dd = Number(el.dataset.d), rows = pvRows(), r = rows[i], o = state.ov; if (!r || !pvCur) return;
  const shown = pvRow(o.date, pvCur.slots[i]), ex = EX[r.key];
  if (f === 'sets') r.sets = clamp(shown.n + dd, 1, MAX_SETS);
  else if (f === 'reps') { const sp = specFor(r.key, o.date); r.reps = clamp((dd > 0 ? sp.hi : sp.lo) + (sp.lo === sp.hi ? dd : 0), 1, 30); }
  else if (f === 'w' && !ex.bw) r.w = Math.max(0, Math.round(((isNum(shown.w) ? shown.w : ex.start || 0) + dd * (Math.abs(ex.inc) || 5)) * 10) / 10);
  else return;
  await pvSave(rows, EX[r.key].name + ': ' + pvRxText(r.key, f === 'sets' ? r.sets : shown.n, f === 'reps' ? r.reps : shown.reps, f === 'w' ? r.w : shown.w));
};
ACT['pv-start'] = el => {
  const o = state.ov; if (!o || o.type !== 'pv' || o.date !== todayIso()) return;
  if (wm || (pvCur && pvCur.locked === 'live')) { closeOv(); if (wm && wm.mini && ACT['wm-max']) ACT['wm-max'](el); else if (!wm) { state.selDate = o.date; ACT['plan-start'](el); } return; }
  const v = pvCur; if (!v) return; state.pvFix = { date: o.date, order: v.order.slice(), addon: v.addon || null };
  const ck = (state.drafts[o.date] && state.drafts[o.date].checkin) || ciFrom(me(), o.date).choice, felt = v.express ? 'short' : ['strong', 'short'].includes(ck) ? ck : 'strong';
  state.selDate = o.date; closeOv();
  wmOpen({ kind: 'lift', title: pvTitle(o.date, v), felt, day: v.kind, express: v.express }, el); // version 41: the coach's name for it, like the preview
};
// version 41: "Log it instead": the lift sheet, the way Train's "Already done? Log it" opens it
ACT['pv-log'] = () => { const o = state.ov; if (!o || o.type !== 'pv' || o.date !== todayIso()) return; closeOv(); state.selDate = o.date; ACT['plan-log'](); };
// Ask the coach: the chat sheet over the preview, with this workout in the coach's context; closing it goes back to the preview
ACT['pv-ask'] = () => { const o = state.ov; if (!o || o.type !== 'pv') return; state.pvCtx = o.date; state.ovQ.unshift({ type: 'pv', date: o.date }); openOv({ type: 'chat', who: me(), text: '' }); };
const _chatPrompt35b = chatPrompt;
chatPrompt = function (who, msgs) {
  const p = _chatPrompt35b(who, msgs), d = state.pvCtx; if (who === 'team' || !d || !(state.ov && state.ov.type === 'chat') || !state.ovQ.some(x => x.type === 'pv' && x.date === d)) return p;
  const v = pvPlan(d); if (!v) return p;
  return p + '\nWORKOUT PREVIEW OPEN (' + (d === todayIso() ? 'today' : dayLong30(d) + ' ' + d) + ', not started): ' + pvTitle(d, v) + ': ' + v.slots.filter(s => EX[s.key]).map(s => { const r = pvRow(d, s); return EX[s.key].name + ' ' + r.rx; }).join('; ') + '. Changes to it: ' + (d === todayIso() ? 'change_today or swap_exercise (today).' : 'plan_workout with date ' + d + '.') + ' They show in the preview at once.';
};
// drag to reorder (the grip at the left of each row); the Move up / Move down buttons do the same
function pvDragWire() { // version 36: the grip drags its row only; the other rows make room, and the sheet scrolls itself near its edges
  const list = document.getElementById('pvList'); if (!list) return;
  list.querySelectorAll('[data-pvdrag]').forEach(g => {
    g.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // the page never scrolls under a drag
    g.onpointerdown = e => {
      if (e.button > 0) return;
      const row = g.closest('.pvrow'), rows = Array.from(list.children), from = rows.indexOf(row); if (from < 0) return;
      const sheet = list.closest('.ov'), body = list.closest('.pvbody'), sc = body && body.scrollHeight > body.clientHeight + 1 ? body : sheet;
      const gap = parseFloat(getComputedStyle(list).rowGap) || 0, step = row.offsetHeight + gap, mids = rows.map(r => r.offsetTop + r.offsetHeight / 2), mid0 = mids[from];
      const y0 = e.clientY, s0 = sc.scrollTop, still = reducedMotion(); let to = from, y = e.clientY, raf = 0, done = false;
      e.preventDefault(); try { g.setPointerCapture(e.pointerId); } catch (x) { /* not capturable */ }
      row.classList.add('drag'); list.classList.add('dragging'); if (still) list.classList.add('still');
      const place = () => {
        const dy = y - y0 + (sc.scrollTop - s0), c = mid0 + dy; row.style.transform = 'translateY(' + dy + 'px)';
        to = from; rows.forEach((r, k) => { if (k > from && c > mids[k]) to = Math.max(to, k); if (k < from && c < mids[k]) to = Math.min(to, k); });
        rows.forEach((r, k) => { if (k === from) return; const sh = from < to && k > from && k <= to ? -step : to < from && k >= to && k < from ? step : 0; r.style.transform = sh ? 'translateY(' + sh + 'px)' : ''; });
      };
      const tick = () => { // near the top or bottom edge of the sheet's scrolling part, scroll it, faster the closer to the edge
        raf = 0; if (done) return; const b = sc.getBoundingClientRect(), top = Math.max(b.top, 0), bot = Math.min(b.bottom, innerHeight), E = 60;
        const v = y < top + E ? -Math.ceil((top + E - y) / 5) : y > bot - E ? Math.ceil((y - (bot - E)) / 5) : 0;
        if (v) { const before = sc.scrollTop; sc.scrollTop = before + Math.max(-16, Math.min(16, v)); if (sc.scrollTop !== before) place(); }
        raf = requestAnimationFrame(tick);
      };
      place(); raf = requestAnimationFrame(tick);
      g.onpointermove = ev => { y = ev.clientY; place(); };
      g.onpointerup = g.onpointercancel = () => {
        done = true; if (raf) cancelAnimationFrame(raf); g.onpointermove = g.onpointerup = g.onpointercancel = null;
        if (to !== from) { list.classList.add('still'); const t = rows[to]; row.style.transform = 'translateY(' + ((to > from ? t.offsetTop + t.offsetHeight - row.offsetHeight : t.offsetTop) - row.offsetTop) + 'px)'; pvMove(from, to).then(() => { if (document.contains(list)) { rows.forEach(r => { r.style.transform = ''; }); row.classList.remove('drag'); list.classList.remove('dragging', 'still'); } }); return; } // it drops into the gap, then the list is drawn in its new order
        row.classList.remove('drag'); rows.forEach(r => { r.style.transform = ''; }); list.classList.remove('dragging'); setTimeout(() => list.classList.remove('still'), 160);
      };
    };
  });
}
// where the preview opens: the Train "Today" card, the Coach tab's Today bar, the week strip and the Program tab's Next up
const _planRowHTML35 = planRowHTML;
planRowHTML = function (pid, date) {
  const h = _planRowHTML35(pid, date); if (!h || !pvDayOk(pid, date)) return h;
  return h.replace(/<div class="trow going">([\s\S]*?<\/span><\/span>)<\/div>/, '<button type="button" class="trow going pvtap" id="planRowOpen" data-a="pv-open" data-day="' + date + '" aria-label="See the workout">$1<span class="chev" aria-hidden="true"></span></button>');
};
const _coachPinHTML35 = coachPinHTML;
coachPinHTML = function (pid) {
  const h = _coachPinHTML35(pid), t = todayIso(); if (!pvDayOk(pid, t)) return h;
  return h.replace(/<button type="button" class="cpin-t" id="coachPinBtn" data-a="coach-pin" (aria-expanded="(?:true|false)") aria-controls="coachToday">([\s\S]*?)<span class="chev" aria-hidden="true"><\/span><\/button>/, (all, ex, inner) =>
    '<button type="button" class="cpin-t" id="coachPinOpen" data-a="pv-open" data-day="' + t + '" aria-label="See today\'s workout">' + inner + '</button><button type="button" class="cpin-x" id="coachPinBtn" data-a="coach-pin" ' + ex + ' aria-controls="coachToday" aria-label="More about today"><span class="chev" aria-hidden="true"></span></button>');
};
const _dayplanOpen35 = ACT['dayplan-open'];
ACT['dayplan-open'] = el => { const d = el.dataset.day; if (el.classList && el.classList.contains('wkday') && pvDayOk(me(), d)) { state.pvEdit = null; state.pvFix = null; openOv({ type: 'pv', date: d }); return; } return _dayplanOpen35(el); };

/* ---------- Version 35: the Program tab's screens ---------- */
// Each row opens its own screen (a drill-in page with Back); the split opens a sheet. The content is the same as when
// it was on the page, with the same ids, and the controls in it work the same way.
const PG = {
  guide: { title: 'Exercise guide', html: () => guideLibHTML() },
  gym: { title: 'Your gym', html: () => gymCardHTML() },
  morning: { title: 'Morning plan', html: () => renderMorning(phaseFor(todayIso()), kindFor(todayIso(), model(todayIso())) === 'rest' ? 'rest' : liftKindFor(todayIso())).replace(/^<details class="card plain" data-dk="morning"/, '<details open class="card plain" data-dk="morning"') },
  how: { title: 'How it works', html: () => pgHowHTML() },
  days: { title: 'Program days', html: () => pgDaysHTML() },
  swaps: { title: 'Default swaps', html: () => pgSwapsHTML() },
  goals: { title: 'Goals and rest timer', html: () => pgGoalsHTML() }
};
OV.pg = {
  push: true,
  html: o => { const s = PG[o.k] || PG.how; return '<div class="ov tall" role="dialog" aria-modal="true" aria-label="' + esc(s.title) + '" id="pgSheet" data-pg="' + (PG[o.k] ? o.k : 'how') + '">' + ovHead(esc(s.title)) + '<div class="pgbody stack" data-scroll>' + s.html() + '</div></div>'; },
  after: () => pgWire()
};
OV.pgsplit = { html: () => '<div class="ov" role="dialog" aria-modal="true" aria-label="Split" id="pgSplitSheet">' + ovHead('Split', 'Changes the next lift, never your history') + pgSplitHTML().replace(/<div class="row between"><h3>Split<\/h3>[\s\S]*?<\/div>/, '') + '<div class="row"><button type="button" class="primary" data-a="ov-close">Done</button></div></div>' };
ACT['pg-open'] = el => { if (PG[el.dataset.k]) openOv({ type: 'pg', k: el.dataset.k }); };
ACT['pg-split'] = () => openOv({ type: 'pgsplit' });
// the screens' own controls: the weekly goal box and the default-swap buttons (bound on the page before)
function pgWire() {
  const root = document.getElementById('ov'), goal = root && root.querySelector('#goalIn');
  if (goal) goal.addEventListener('change', e => { const v = Math.max(3, Math.min(7, Number(e.target.value) || GOAL)); saveSettings({ goal: v }).then(() => { settle(); render(); }); });
  if (root) root.querySelectorAll('[data-gswap]').forEach(b => b.addEventListener('click', () => { const sw = Object.assign({}, state.settings.swaps || {}); if (b.dataset.to === b.dataset.gswap) delete sw[b.dataset.gswap]; else sw[b.dataset.gswap] = b.dataset.to; saveSettings({ swaps: sw }); }));
}
// a screen open over the page shows what the page shows: it is redrawn with it (the search box keeps its text and focus)
const _render35 = render;
render = function (focusSel) {
  _render35(focusSel);
  const o = state.ov; if (!o || !['pg', 'pgsplit', 'pv'].includes(o.type) || (typeof wmFull === 'function' && wmFull())) return;
  if (o.type !== 'pv' && state.tab !== 'program') { state.ovQ = state.ovQ.filter(x => !['pg', 'pgsplit'].includes(x.type)); closeOv(); return; } // another tab: the Program tab's screens close
  const a = document.activeElement; if (a && a.id === 'glQ') return; // typing in the guide's search: it filters in place
  // Version 42: the preview sheet is drawn again only when what it shows changed. Every save, on this phone or the other,
  // redraws the page; after a fresh start the app locks past weeks one at a time, and each lock redrew the open sheet
  // (about once a second), so a tap on Start Workout could land on a button that had just been replaced.
  if (o.type === 'pv' && $('#pvSheet')) { const was = pvDrawn; if (OV.pv.html(o) === was) return; }
  renderOv();
};
