/* ---------- Version 25: talk to the coach (text only) ---------- */
// Each person has their own chat (profiles/<pid>/chat/<id>, shown only to that person, like sleep), and the two of us
// share a Team chat (teamchat/<id>). Every message to the coach is one fresh call to Claude through the page's sample
// capability, so each call carries what the coach needs: who is asking, their goals and targets, what the coach has
// learned, the last four weeks, today's and tomorrow's plan, this week's score for both, Healthplex facts, and the
// recent messages (older ones as the coach's own running summary). A person's sleep, weight and food never go into the
// other person's chat; the Team chat gets shared stats only. The coach can look things up and make proposals; a
// proposal is a card with Apply, and nothing is written until it is tapped.
const HEALTHPLEX_FACTS = [
  'Indianapolis Healthplex, 3660 Guion Rd. Hours (its own site, Dec 2026): Monday to Friday 5:15 a.m. to 10 p.m.; Saturday and Sunday 7 a.m. to 8 p.m.; holidays shorter.',
  'Indoor track: 1/8 mile, so 8 laps make a mile.',
  'Lap pool: 6 lanes, 25 yards, about 80°F. Therapy pool: warm, about 90°F, for gentle walking.',
  'Sauna, steam room and whirlpool: recovery, 10 to 15 minutes, water after, skip after alcohol. They log as recovery, not active minutes.',
  'Machines, cable stations, dumbbells, benches, a squat rack and barbells; treadmills, bikes, ellipticals, stair steppers, rowing machines.',
  'Group classes (BodyPump, indoor cycling, HIIT, Zumba, yoga, Pilates, aquatic fitness; Pilates Reformer has an extra fee): always optional, never needed for a goal, some cost extra.'
].join('\n');
const CHAT_CHIPS = { me: ['What should I do today?', 'A machine is taken', 'I\'m sore', 'Make tomorrow easier', 'How am I doing this month?'], 
  // Version 44: during a lift the chips are about the lift on screen ("this one" is that lift to the coach)
  liveNew: ['What weight should I start at?', 'How do I do this one?', 'Swap this one', 'My lower back is tight'], liveOn: ['What weight next?', 'That felt too hard', 'That felt too easy', 'Swap this one', 'My lower back is tight'],
  liveDone: ['What\'s next?', 'That felt too hard', 'Should I do one more set?', 'My lower back is tight'], liveWarm: ['What\'s my first lift?', 'How long should I warm up?', 'Make it shorter today', 'I\'m sore'],
  team: ['Plan a partner day at the Healthplex', 'How are we doing this week?', 'Something easy we can do together'] };
const chatMsgs = who => { const m = who === 'team' ? state.teamchat : state.data[who].chat; return Object.keys(m).map(id => Object.assign({ id }, m[id])).filter(x => x && typeof x.text === 'string' && x.at).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : 1)); };
// Version 28: the chat starts fresh every day at midnight, Indianapolis time. Older messages stay in the data, untouched,
// and are simply not shown; the coach still gets a short look back (see chatPrompt).
const msgDay = m => { const d = new Date(m.at); return isFinite(d) ? tzFmt.format(d) : ''; };
const chatToday = who => { const t = todayIso(); return chatMsgs(who).filter(m => msgDay(m) === t); };
const chatPath = (who, id) => (who === 'team' ? 'teamchat/' + id : PATH.chat(who, id));
const shortD = d => DOW[dow(d)] + ' ' + MON[Number(d.slice(5, 7)) - 1] + ' ' + Number(d.slice(8));
// a lift's sets, short: "145 × 10/8/6", or each set with its own weight when they differ (version 44): "115×10, 135×8, 145×6"
function setsShort(k, e) {
  const on = e.reps.map((r, i) => (setDone(r) ? { r, w: EX[k].bw ? null : setW(e, i) } : null)).filter(Boolean), each = EX[k].per ? ' each' : '';
  if (on.every(x => x.w === on[0].w)) return (on.length && on[0].w != null ? on[0].w + each + ' × ' : '') + on.map(x => x.r).join('/');
  return on.map(x => x.w + '×' + x.r).join(', ') + ' lb' + each;
}
// one line for a day of workouts: what was done, with the numbers
function dayLine(pid, r) {
  const n = r.n, bits = [];
  if (n.kind === 'strength') bits.push((n.day ? DAYS[n.day].name : 'Lift') + ': ' + n.keys.map(k => EX[k].name + ' ' + setsShort(k, n.ex[k])).join('; ') + ' (' + n.liftMin + ' min' + (n.liftLive ? ', live clock' : ', estimated') + ')');
  if (n.tm && n.tm.minutes > 0) bits.push('Treadmill ' + n.tm.minutes + ' min' + (n.tmApart || n.kind === 'cardio' ? ' (on its own)' : ' (warm-up)'));
  n.acts.forEach(a => bits.push(actName(a) + ' ' + a.min + ' min' + (a.mv === false ? ' (recovery)' : '') + (a.hurt ? ' (pain noted)' : '')));
  if (n.kind === 'rest') bits.push('Rest day');
  if (r.rec.checkin && CHECKIN_WORDS[r.rec.checkin]) bits.push('checked in: ' + CHECKIN_WORDS[r.rec.checkin]);
  if (r.rec.taken && r.rec.taken.length) bits.push('taken: ' + r.rec.taken.map(t => EX[t.ex] ? EX[t.ex].name : t.ex).join(', '));
  if (r.rec.rate) bits.push('ratings: ' + Object.keys(r.rec.rate).filter(k => EX[k]).map(k => EX[k].name + ' ' + [r.rec.rate[k].f, r.rec.rate[k].t === 1 ? 'thumbs up' : r.rec.rate[k].t === -1 ? 'thumbs down' : ''].filter(Boolean).join(' ')).join(', '));
  return shortD(r.date) + ' — ' + bits.join(' · ');
}
const chatPlanText = (pid, d) => { const p = planFor(pid, d); return p ? (PLAN_WORD[p.plan] || p.plan) + (p.when ? ' (' + p.when + ')' : '') + (p.workout ? ': ' + p.workout.map(x => (EX[x.key] ? EX[x.key].name : x.key) + ' ' + x.sets + '×' + x.reps + (x.w != null ? ' @ ' + x.w : '')).join(', ') : '') + (p.unsaved ? ' (from the coach note, not saved)' : '') : 'nothing planned'; };
// version 43: Move and Bonus out of the week's own maximums (77 and 23 from scoring 3); a week scored before that names
// the rest of its points "earlier rules", as the screens do
function scoreLine(pid) { const ws = weekStart(todayIso()), s = weekScore(pid, ws), g = weekGoals(pid, ws); return P(pid).name + ': ' + s.total + ' points this week (Move ' + Math.round(s.move) + '/' + s.moveMax + ', Bonus ' + Math.round(s.bonus) + '/' + s.bonusMax + (s.earlier ? ', earlier rules ' + s.earlier : '') + '); ' + s.active + ' of ' + g.goal + ' active days' + (P(pid).plan === 'program' ? ', ' + s.lifts + ' of ' + g.liftGoal + ' lift days' : '') + '.'; }
// Version 28: the week as the app shows it, word for word. The coach is told to use these exactly as they are.
function weekNumLines(pid) {
  const ws = weekStart(todayIso()), s = weekScore(pid, ws), g = weekGoals(pid, ws), nm = P(pid).name;
  return [nm + ' lift days this week: ' + s.lifts + ' of ' + g.liftGoal + (P(pid).plan === 'program' ? '' : ' (not on the lifting program)') + '.',
    nm + ' active days this week: ' + s.active + ' of ' + g.goal + '.',
    nm + ' score this week: ' + s.total + ' points.'];
}
// today's log, as the app has it: workouts (version 43: the app tracks workouts only)
function todayItemLines(pid) {
  const t = todayIso(), out = [], r = recordsOf(pid).find(x => x.date === t);
  if (r && (r.n.program || r.n.acts.length || r.n.kind === 'rest')) out.push(dayLine(pid, r).replace(/^[^—]*— /, ''));
  // Version 44: a lift running now is not "nothing logged yet"
  if (wm && wm.pid === pid && wm.date === t && !wm.saved) out.push((out.length ? '' : 'nothing saved yet, but ') + 'a workout is running right now' + (wm.plan.kind === 'lift' && wmLiftAny() ? ' with sets logged in it' : ''));
  return out.length ? out : ['nothing logged yet'];
}
function exactBlock(who) {
  const pids = who === 'team' ? PIDS : [who, otherPid(who)], lines = ['THE APP\'S NUMBERS (exactly what the app shows right now):'];
  pids.forEach(p => { if (who !== 'team' && p !== who) { lines.push(P(p).name + ' score this week: ' + weekScore(p, weekStart(todayIso())).total + ' points.'); return; } weekNumLines(p).forEach(l => lines.push(l)); });
  pids.forEach(p => { if (who !== 'team' && p !== who) return; lines.push(P(p).name + ' logged today: ' + todayItemLines(p).join('; ') + '.'); });
  return lines.join('\n');
}
// what the coach has learned about a person, as short lines
function knowsLines(pid) {
  const L = coachLearn(pid), out = [];
  if (P(pid).plan === 'program') {
    const eq = Object.keys(MOVES).map(m => { const c = coachEq(pid, m); return c ? MOVES[m] + ': ' + EQ_NAME[c.eq] + (c.fixed ? ' (their own correction)' : '') : null; }).filter(Boolean); if (eq.length) out.push('Equipment picked: ' + eq.join('; ') + '.');
    const rots = coachRotations(pid); if (rots.length) out.push('Rotation due: ' + rots.map(rotationWhy).join(' ') + ' (offered on the Coach card).');
    const d = swapDir(pid); if (d) out.push('Swaps go ' + (d.to === 'machine' ? 'from free weights to machines' : 'from machines to free weights') + ' (' + d.n + ' of ' + d.of + ').');
    const tr = Object.keys(L.trend).map(k => EX[k].name + ' ' + L.trend[k].now + ' lb est. 1-rep max' + (L.trend[k].stall ? ' (flat)' : '')); if (tr.length) out.push('Strength: ' + tr.join('; ') + '.');
    const pat = Object.keys(L.pattern).filter(k => L.pattern[k].p !== 'straight'); if (pat.length) out.push('Set patterns: ' + pat.map(k => EX[k].name + ' ' + PATTERN_WORD[L.pattern[k].p]).join('; ') + '.');
    out.push('Weekly hard sets (4-week average vs target): ' + Object.keys(MUS_TARGET).map(m => MUS_NAME[m] + ' ' + (L.mus[m] || 0) + '/' + MUS_TARGET[m]).join(', ') + '.');
    if (L.weak.length) out.push('Weak spots: ' + L.weak.map(m => MUS_NAME[m]).join(', ') + '.');
    if (L.busy.length) out.push('Busy machines: ' + L.busy.map(b => EX[b.key].name + ' around ' + hourWord(b.hour)).join('; ') + '.');
    const o = Object.keys(L.out); if (o.length) out.push('Left out for now (two thumbs down): ' + o.map(k => EX[k].name).join(', ') + '.');
  } else {
    const by = L.actsBy, ks = Object.keys(by).sort((a, b) => by[b].n - by[a].n).slice(0, 6);
    if (ks.length) out.push('What she does: ' + ks.map(k => by[k].name + ' ' + by[k].n + '× (usually ' + Math.round(by[k].min / by[k].n) + ' min)').join('; ') + '.');
  }
  Object.keys(L.byCheckin || {}).forEach(c => { const x = L.byCheckin[c], ks = Object.keys(x).sort((a, b) => x[b] - x[a]).slice(0, 2); if (ks.length && CHECKIN_WORDS[c]) out.push('On "' + CHECKIN_WORDS[c] + '" days: ' + ks.map(k => (ACTS[k] ? ACTS[k].name : k)).join(', ') + '.'); });
  return out;
}
// Everything one call needs. who: a pid (their own chat) or 'team'. Nothing private of the other person is ever in it.
function chatContext(who) {
  const t = todayIso(), tm = addDays(t, 1), lines = ['Today is ' + shortD(t) + ' (' + t + '), Indianapolis time.'];
  if (who === 'team') {
    lines.push('This is the Team chat of ' + PIDS.map(p => P(p).name).join(' and ') + '. Both read it. Use shared stats only: workouts, plans and scores. Never mention anyone\'s sleep, weight or food.');
    PIDS.forEach(p => { lines.push(scoreLine(p)); lines.push(P(p).name + ' today: ' + chatPlanText(p, t) + '. Tomorrow: ' + chatPlanText(p, tm) + '.'); lines.push(P(p).name + ' trains ' + (P(p).plan === 'program' ? 'on a lifting program (' + DAYS[nextDayKey(t, p)].name + ' is next)' : 'pick-your-own: suggest, never decide for her') + (atHealthplex(p) ? ', at the Healthplex' : '') + '.'); });
  } else {
    const o = otherPid(who), ws = weekStart(t), g = weekGoals(who, ws), prog = P(who).plan === 'program';
    lines.push('You are talking with ' + P(who).name + (prog ? ', who follows a lifting program (' + (splitOf(who) === 'full' ? 'Full Body A/B' : 'Push/Pull/Legs') + '; ' + DAYS[nextDayKey(t, who)].name + ' is next)' : ', who picks her own activities: suggest options and let her choose') + (atHealthplex(who) ? '. Gym: the Healthplex' : '') + '.');
    lines.push('Goals this week: ' + g.goal + ' active days of ' + g.minMin + '+ minutes' + (prog ? ', ' + g.liftGoal + ' lift days' : '') + '.'); // version 43: workout goals only
    lines.push(scoreLine(who)); lines.push(P(o).name + ' (the other person, shared score only): ' + weekScore(o, ws).total + ' points this week.');
    lines.push('Today: ' + chatPlanText(who, t) + '. Tomorrow: ' + chatPlanText(who, tm) + '.');
    if (prog) { const nx = coachNext(who, t); nx.forEach(w => lines.push('Coach\'s next ' + w.name + ': ' + w.list.map(x => x.name + ' ' + x.sets.map(s => (s.w != null ? s.w + '×' : '') + s.r).join('/')).join('; ') + '.')); }
    knowsLines(who).forEach(l => lines.push(l));
    const recs = recordsOf(who).filter(r => r.date >= addDays(t, -28) && r.date <= t && (r.n.program || r.n.acts.length || r.n.kind === 'rest'));
    lines.push('Last 4 weeks (' + recs.length + ' days logged):'); recs.forEach(r => lines.push('- ' + dayLine(who, r)));
    if (!recs.length) lines.push('- nothing logged yet');
  }
  lines.push('Healthplex facts:\n' + HEALTHPLEX_FACTS);
  return lines.join('\n');
}
const COACH_STYLE = 'Your name is Coach: you are the Morning Laps coach, in a fitness app for Tyson and Jacquie. Do not bring up Claude or Anthropic, and do not bring up being an AI unless they ask. If someone sincerely asks whether you are a person, say you are the app\'s AI coach. Never claim to be human. ' +
  'Use THE APP\'S NUMBERS exactly as written: they are what the app shows. Never say anything is syncing or updating, and never make up a reason for a difference; if they think a number is wrong, say what the app shows and point them to their log. Write like a real coach texting: short, specific, warm, and use their actual numbers. Ask at most one question at a time. Respect Jacquie\'s pick-your-own style: offer options, never orders. For pain or an injury, never diagnose: suggest easing off or skipping what hurts, and seeing a doctor or physical therapist if it keeps up. Classes are always optional and some cost extra. The app tracks workouts only now. If they tell you what they ate or drank, or ask you to log food or water, say once, briefly and kindly, that the app only tracks workouts now, log nothing, and carry on with the workout side. Never invent numbers: use the facts below or the lookup tools. To change anything (a plan, a swap, a workout), use a proposal tool: the person sees a card and taps Apply; you never write anything yourself. Do not repeat a proposal\'s details at length in the text. Plain text, no markdown headings, at most about 120 words. After the reply, on its own last line, write "MEMORY: " and one or two sentences summing up this whole conversation so far for your future self.';
// Version 44 (V43-L6): messages whose photo did not get through (kept on this phone): the coach is told it never
// saw it (it was told a photo had come, and described one)
const NOPHOTO_KEY = 'ml.nophoto';
const chatNoPhoto = (who, m) => { const x = lsGet(NOPHOTO_KEY, {}); return !!(m && m.id && x[who] && x[who].includes(m.id)); };
function chatPhotoLost(who, msgs) { const m = msgs.filter(x => x.role === 'me' && x.photo).slice(-1)[0]; if (!m) return; const x = lsGet(NOPHOTO_KEY, {}); x[who] = (x[who] || []).filter(id => id !== m.id).concat([m.id]).slice(-20); lsSet(NOPHOTO_KEY, x); }
function chatPhotoCame(who, msgs) { const m = msgs.filter(x => x.role === 'me' && x.photo).slice(-1)[0], x = lsGet(NOPHOTO_KEY, {}); if (m && x[who] && x[who].includes(m.id)) { x[who] = x[who].filter(id => id !== m.id); lsSet(NOPHOTO_KEY, x); } }
function chatPrompt(who, msgs) {
  const t = todayIso(), today = msgs.filter(m => msgDay(m) === t), tail = today.slice(-30), skipped = today.length - tail.length;
  const before = msgs.filter(m => msgDay(m) && msgDay(m) < t), lastDay = before.length ? msgDay(before[before.length - 1]) : null, prev = lastDay ? before.filter(m => msgDay(m) === lastDay).slice(-10) : [];
  const since = Date.parse(addDays(t, -7) + 'T00:00:00Z'), applied = [];
  msgs.forEach(m => (m.cards || []).forEach(c => { const at = Date.parse(c.appliedAt || ''); if (c.applied && !c.undone && at >= since) applied.push(tzFmt.format(new Date(at)) + ': ' + (c.title || c.kind)); }));
  const mem = before.slice().reverse().find(m => m.role === 'coach' && m.memory);
  const by = m => (m.role === 'coach' ? 'Coach' : who === 'team' ? (P(m.by) ? P(m.by).name : 'Someone') : P(who).name);
  const line = m => by(m) + ': ' + m.text + (m.photo ? (chatNoPhoto(who, m) ? ' [tried to send a photo with this message, but it could not be sent: you never saw it. Say so, and never describe or guess what was in it]' : ' [sent a photo with this message; the photo is not kept]') : '') + (m.cut ? ' [this reply was cut short]' : '') +
    (m.cards && m.cards.length ? ' [proposed: ' + m.cards.map(c => c.title + (c.undone ? ' (undone: not saved any more)' : c.applied ? ' (applied)' : '')).join('; ') + ']' : ''); // Version 44: a change they undid is not "applied" (V44-9); a photo that never arrived (V43-L6)
  return COACH_STYLE + '\n\n--- FACTS ---\n' + chatNowLine() + '\n' + exactBlock(who) + '\n' + chatContext(who) + (who === 'team' ? '' : memNotesBlock(who)) +
    '\n\n--- EARLIER (the chat starts fresh each day; this is only for context) ---\n' + (mem ? 'Your summary from before: ' + mem.memory + '\n' : '') +
    (prev.length ? 'Last messages on ' + shortD(lastDay) + ':\n' + prev.map(line).join('\n') + '\n' : 'No earlier messages.\n') +
    (applied.length ? 'Applied in the last 7 days: ' + applied.join('; ') + '\n' : '') +
    '\n--- TODAY ---\n' + (skipped > 0 ? '(' + skipped + ' earlier messages today, not shown)\n' : '') + tail.map(line).join('\n') + '\n\nReply as the coach to the last message' + (who === 'team' ? ' (both of them read it)' : '') + '.';
}
/* --- what the coach can look up, and propose --- */
const vDate = d => (validIso(d) ? d : null);
const planKeys = pid => planChips(pid).map(c => c[0]);
function chatTools(who, cards) {
  const me0 = who === 'team' ? null : who, card = c => { c.id = uid(); cards.push(c); return { ok: true, shown: 'A card with Apply is shown to them. Nothing changes until they tap it.' }; };
  const exKey = x => (EX[x] ? x : Object.keys(EX).find(k => EX[k].name.toLowerCase() === String(x || '').toLowerCase()) || null);
  const tools = [];
  if (me0) {
    tools.push({ name: 'get_workouts', description: 'This person\'s logged workouts between two dates (YYYY-MM-DD, at most 31 days).', inputSchema: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' } }, required: ['from', 'to'] },
      execute: i => { const a = vDate(i.from), b = vDate(i.to); if (!a || !b || b < a) throw new Error('Use two dates, YYYY-MM-DD, from before to.'); const recs = recordsOf(me0).filter(r => r.date >= a && r.date <= b && r.date >= addDays(b, -31)); return { days: recs.map(r => dayLine(me0, r)) }; } });
    tools.push({ name: 'get_exercise', description: 'This person\'s history of one exercise: date, weight and reps of each session. Give its key or name.', inputSchema: { type: 'object', properties: { exercise: { type: 'string' } }, required: ['exercise'] },
      execute: i => { const k = exKey(i.exercise); if (!k) return { error: 'Unknown exercise. Known: ' + Object.keys(EX).map(x => EX[x].name).join(', ') }; return { exercise: EX[k].name, sessions: recordsOf(me0).filter(r => r.n.ex[k]).slice(-12).map(r => ({ date: r.date, w: r.n.ex[k].w, reps: r.n.ex[k].reps.filter(x => x != null), ws: r.n.ex[k].ws || undefined })) }; } });
    tools.push({ name: 'get_plan', description: 'This person\'s plan for one day.', inputSchema: { type: 'object', properties: { date: { type: 'string' } }, required: ['date'] },
      execute: i => { const d = vDate(i.date); if (!d) throw new Error('Use a date, YYYY-MM-DD.'); return { date: d, plan: chatPlanText(me0, d) }; } });
    tools.push({ name: 'propose_plan', description: 'Propose this person\'s plan for a day. plan is one of: ' + planKeys(me0).join(', ') + '. when: am or pm (optional).', inputSchema: { type: 'object', properties: { date: { type: 'string' }, plan: { type: 'string' }, when: { type: 'string' } }, required: ['date', 'plan'] },
      execute: i => { const d = vDate(i.date); if (!d || d < todayIso()) throw new Error('Use today or a later date, YYYY-MM-DD.'); if (!planKeys(me0).includes(i.plan)) throw new Error('plan must be one of ' + planKeys(me0).join(', ')); return card({ kind: 'plan', pid: me0, date: d, plan: i.plan, when: i.when === 'am' || i.when === 'pm' ? i.when : null, title: (PLAN_WORD[i.plan] || i.plan) + ' on ' + shortD(d) + (i.when === 'am' ? ', morning' : i.when === 'pm' ? ', evening' : '') }); } });
    if (P(me0).plan === 'program') {
      tools.push({ name: 'propose_swap', description: 'Propose swapping a planned exercise for another (same muscles). when: today, or always (every future workout).', inputSchema: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' }, when: { type: 'string' } }, required: ['from', 'to'] },
        execute: i => { const a = exKey(i.from), b = exKey(i.to); if (!a || !b || a === b) throw new Error('Use two different exercises from the list.'); const ok = alts(a).includes(b) || (MOVE_MUS[MOVE_OF[a]] || [])[0] === (MOVE_MUS[MOVE_OF[b]] || [])[0]; if (!ok) throw new Error(EX[b].name + ' does not work the same muscles as ' + EX[a].name + '.'); const w = i.when === 'always' ? 'always' : 'today'; return card({ kind: 'swap', pid: me0, from: a, to: b, when: w, date: todayIso(), title: EX[b].name + ' instead of ' + EX[a].name + (w === 'always' ? ', from now on' : ', today') }); } });
      tools.push({ name: 'propose_workout', description: 'Propose a workout for a day: a list of exercises with sets, reps and weight in lb (weight null for bodyweight). It is saved as that day\'s plan.', inputSchema: { type: 'object', properties: { date: { type: 'string' }, title: { type: 'string' }, exercises: { type: 'array', items: { type: 'object', properties: { exercise: { type: 'string' }, sets: { type: 'number' }, reps: { type: 'number' }, weight: { type: 'number' } }, required: ['exercise', 'sets', 'reps'] } } }, required: ['date', 'exercises'] },
        execute: i => { const d = vDate(i.date); if (!d || d < todayIso()) throw new Error('Use today or a later date.'); const list = (Array.isArray(i.exercises) ? i.exercises : []).slice(0, 10).map(x => ({ key: exKey(x.exercise), sets: clamp(Math.round(Number(x.sets) || 3), 1, 6), reps: clamp(Math.round(Number(x.reps) || 10), 1, 30), w: isNum(Number(x.weight)) && x.weight != null ? Math.max(0, Number(x.weight)) : null })).filter(x => x.key);
          if (!list.length) throw new Error('Name the exercises from the list.'); return card({ kind: 'workout', pid: me0, date: d, workout: list, title: (String(i.title || '').slice(0, 40) || 'Workout') + ' on ' + shortD(d) + ': ' + list.map(x => EX[x.key].name + ' ' + x.sets + '×' + x.reps + (x.w != null ? ' @ ' + x.w : '')).join(', ') }); } });
    }
  } else {
    tools.push({ name: 'get_week_stats', description: 'This week\'s shared stats for both: points, active days, lift days.', inputSchema: { type: 'object', properties: {} }, execute: () => ({ lines: PIDS.map(scoreLine) }) });
    tools.push({ name: 'get_plans', description: 'Both people\'s plans for one day.', inputSchema: { type: 'object', properties: { date: { type: 'string' } }, required: ['date'] },
      execute: i => { const d = vDate(i.date); if (!d) throw new Error('Use a date, YYYY-MM-DD.'); return { plans: PIDS.map(p => P(p).name + ': ' + chatPlanText(p, d)) }; } });
    tools.push({ name: 'propose_together', description: 'Propose a plan for both on one day (a partner day). plan for each person must be one of their plan words: ' + PIDS.map(p => P(p).name + ': ' + planKeys(p).join('/')).join('; ') + '.', inputSchema: { type: 'object', properties: { date: { type: 'string' }, plans: { type: 'object', description: 'pid -> plan word, pids: ' + PIDS.join(', ') }, when: { type: 'string' }, note: { type: 'string' } }, required: ['date', 'plans'] },
      execute: i => { const d = vDate(i.date); if (!d || d < todayIso()) throw new Error('Use today or a later date.'); const plans = {}; PIDS.forEach(p => { const v = i.plans && i.plans[p]; if (planKeys(p).includes(v)) plans[p] = v; }); if (Object.keys(plans).length < 2) throw new Error('Give a plan word for each: ' + PIDS.join(', '));
        return card({ kind: 'together', date: d, plans, when: i.when === 'am' || i.when === 'pm' ? i.when : null, note: String(i.note || '').slice(0, 80), title: 'Partner day ' + shortD(d) + ': ' + PIDS.map(p => P(p).name + ' ' + (PLAN_WORD[plans[p]] || plans[p])).join(', ') + (i.note ? ' · ' + String(i.note).slice(0, 80) : '') }); } });
  }
  return tools;
}
/* --- sending --- */
// Version 31: one photo can go with a message in your own chat (version 43: a machine, never a meal). It is held on this
// phone only until Send, goes with that one call, and is never saved.
let chatPhoto = null; // { who, blob }
const chatPhotoOk = who => who !== 'team' && who === me() && !!caps.sample && !!caps.images;
const chatPhotoBtn = who => (chatPhotoOk(who) ? fileButton('chatphoto', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>', false, 'small camb', 'chatPhoto').replace('aria-label="', 'aria-label="Add a photo') : '');
const chatPhotoChip = who => (chatPhoto && chatPhoto.who === who ? '<div class="row chatphoto" id="chatPhotoChip"><span class="chip accent">Photo added</span><button type="button" class="quiet small" data-a="chat-photo-x">Remove</button><span class="tiny muted">Sent with your next message, then not kept.</span></div>' : '');
FILES.chatphoto = async file => {
  const who = (chatCtx() || {}).who; if (!who || !chatPhotoOk(who)) return;
  let blob = null; try { blob = await shrinkPhoto(file); } catch (e) { blob = null; }
  if (!blob) { toast('That photo could not be opened. Try another.'); return; }
  chatPhoto = { who, blob }; if (chatSheetOpen()) renderOv(); else render();
};
ACT['chat-photo-x'] = () => { chatPhoto = null; if (chatSheetOpen()) renderOv(); else render(); };
const chatBusy = {}; // who -> true while a reply is on its way
// Version 26: the chat lives on the Coach tab, and in a sheet over live mode. Whichever is showing is "the chat view".
const chatSheetOpen = () => !!(state.ov && state.ov.type === 'chat');
function chatCtx() {
  if (chatSheetOpen()) { const o = state.ov; return { who: o.who, sheet: true, text: () => o.text || '', clear: () => { o.text = ''; const t = $('#chatText'); if (t) { t.value = ''; chatGrow(t); } } }; }
  if (state.tab === 'coach') return { who: coachWho(), sheet: false, text: () => (state.forms.chat || {}).text || '', clear: () => { if (state.forms.chat) state.forms.chat.text = ''; const t = $('#chatText'); if (t) { t.value = ''; chatGrow(t); } } };
  return null;
}
const chatShowing = who => { const c = chatCtx(); return !!(c && c.who === who); };
// redraw whichever chat view is showing; the tab's thread is patched in place, so the keyboard stays up while a reply lands
function chatRedraw() {
  if (chatSheetOpen()) { renderOv(); return; }
  if (state.tab === 'coach' && $('#coachChat') && !wmFull()) coachChatPatch();
}
/* --- Version 27: the call itself --- */
// The page's tools must fit the sample contract (name, a description of at most 1 KB, an object schema of at most 4 KB,
// no more tools than the view allows): one tool over a limit makes the whole call fail before anything is sent. So each
// tool is checked here and one that does not fit is left out (and named under the reply), never sent.
const TOOL_LIM = { desc: 1024, schema: 4096 }, CHAT_RETRY_MS = 3000;
const utf8Len = x => new TextEncoder().encode(String(x)).length;
function toolsCheck(list, max) {
  const ok = [], dropped = [], seen = new Set();
  (list || []).forEach(t => {
    const nm = t && typeof t.name === 'string' ? t.name : '', sc = t && t.inputSchema;
    const why = !/^[A-Za-z0-9_-]{1,128}$/.test(nm) ? 'a name the service does not accept' : seen.has(nm) ? 'a repeated name'
      : !t.description || utf8Len(t.description) > TOOL_LIM.desc ? 'a description over 1 KB'
      : sc && (sc.type !== 'object' || utf8Len(JSON.stringify(sc)) > TOOL_LIM.schema) ? 'an input schema over 4 KB or not an object'
      : typeof t.execute !== 'function' ? 'nothing to run' : '';
    if (why) dropped.push({ name: nm || '?', why }); else { seen.add(nm); ok.push(t); }
  });
  if (max > 0 && ok.length > max) ok.splice(max).forEach(t => dropped.push({ name: t.name, why: 'over the limit of ' + max + ' tools' }));
  return { ok, dropped };
}
// A tool that breaks (a bug, not a "no such exercise" answer, which is thrown as a plain Error on purpose) is noted, so it
// shows under the reply instead of going by silently. Claude still gets the error and carries on.
function toolsWatch(list, errs) {
  return list.map(t => Object.assign({}, t, { execute: async (i, ctx) => {
    try { return await t.execute(i, ctx); } catch (e) { if (!(e && e.constructor === Error)) errs.push(t.name + ': ' + ((e && e.name) || 'Error') + ': ' + String((e && e.message) || e).slice(0, 120)); throw e; }
  } }));
}
const CHAT_WHY = { rate_limited: 'too many requests right now, or this Claude account\'s usage is used up for now (rate limited)', upstream_error: 'the connection dropped or the service timed out', invalid_request: 'the app sent a request the service refused', transform_error: 'the app sent a request the service refused', prompt_too_large: 'the conversation was too long to send', refused: 'the coach declined this message', empty_completion: 'the coach sent back nothing', session_expired: 'you need to sign in again', tools_unavailable: 'this view can\'t run the coach\'s lookups', queue_overflow: 'too many requests at once', cancelled: 'it was stopped' };
const CHAT_KEEP_PHOTO = ['rate_limited', 'upstream_error', 'queue_overflow', 'session_expired', 'tools_unavailable', 'cancelled']; // V43-21: failures a photo cannot cause
function chatWhy(e, retried) {
  const code = (e && e.code) || 'unknown';
  let t = (CHAT_WHY[code] || 'an unexpected error') + ' (' + code + ')';
  if ((code === 'invalid_request' || code === 'transform_error' || !CHAT_WHY[code]) && e && e.message) t += ': ' + String(e.message).slice(0, 160);
  return t + (retried ? '. Tried again once.' : '.');
}
const nowFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const chatNowLine = () => { const d = new Date(); return 'Right now it is ' + nowFmt.format(d) + ', ' + tzTime.format(d) + ' in Indianapolis (Eastern time).'; };
// Version 44: the model and effort the coach answers with (Tyson asked for them). It counts toward the usage of whoever is
// asking; where that model cannot be used, the call runs on the default one instead, with no error.
const COACH_MODEL = { model: 'claude-opus-5-6', modelTier: 'default', effort: 'medium' };
async function chatAsk(who) {
  if (chatBusy[who]) return;
  if (!caps.sample) { state.chatNote = 'off'; chatRedraw(); return; }
  const photo = chatPhoto && chatPhoto.who === who && who !== 'team' ? chatPhoto.blob : null; if (photo) chatPhoto = null; // version 31: a photo goes with this one call, then it is gone
  // Version 43 (V43-20): taken before the first redraw, so its "Photo added" chip goes as the coach starts on it (it stayed
  // until the reply landed); and only this chat's photo, so a Team message no longer drops one waiting for the Me chat
  const atEnd = chatNearEnd(); chatBusy[who] = true; state.chatNote = ''; state.chatWhy = ''; state.chatToolNote = null; state.chatDraft = ''; chatRedraw(); if (atEnd) chatScroll();
  // Version 45 (CS3): the page follows the answer unless the person scrolled up from where the question left it. The page
  // also gets taller by itself ("Coach is typing", a long answer coming in): that alone is not scrolling up, but it was
  // taken for it, most of all in WebKit, and the answer landed out of sight
  const y0 = atEnd ? window.scrollY : null, follow = () => chatNearEnd() || (y0 != null && window.scrollY > y0 - 160);
  const msgs = chatMsgs(who); let cards = [], text = '', cut = false, retried = false, errs = [], dropped = [];
  if (photo) chatPhotoCame(who, msgs); // Version 44: this call has the photo
  logDayNow = who === 'team' ? null : chatDayOf((msgs.filter(m => m.role === 'me').slice(-1)[0] || {}).text || ''); // version 41: the day this message is about
  for (;;) {
    cards = []; errs = []; if (photo) cards.photo = photo;
    try {
      let max = 0; try { const l = caps.sample.limits ? await caps.sample.limits() : null; max = l && l.tools ? Number(l.tools.maxCount) || 0 : 0; } catch (e) { max = 0; }
      const chk = toolsCheck(chatTools(who, cards), max); dropped = chk.dropped;
      const r = await caps.sample(chatPrompt(who, msgs), { ...COACH_MODEL, tools: toolsWatch(chk.ok, errs), cache: false, ...(photo ? { images: [photo] } : {}), onText: p => { state.chatLive = { who, text: String(p.text || '').replace(/\n?MEMORY:[\s\S]*$/, '') }; const el = $('#chatLive'); if (el) el.textContent = state.chatLive.text; } });
      text = String((r && r.text) || ''); cut = !!(r && r.truncated); break;
    } catch (e) {
      const code = e && e.code;
      // a dropped connection, a timeout or an overloaded service: once, three seconds later, never again
      if (code === 'upstream_error' && !retried) {
        retried = true; state.chatLive = { who, text: 'The connection dropped. Trying again…' }; chatRedraw();
        await new Promise(res => setTimeout(res, CHAT_RETRY_MS)); state.chatLive = null; continue;
      }
      chatBusy[who] = false; state.chatLive = null;
      if (photo) chatPhotoLost(who, msgs); // Version 44 (V43-L6): until a call that has it goes through
      if (photo && !chatPhoto && CHAT_KEEP_PHOTO.includes(code)) chatPhoto = { who, blob: photo }; // Version 43 (V43-21): a photo whose call failed for a reason it cannot cause (busy, a dropped connection, signed out...) waits again, chip and all, for Ask again or the next message (it was lost, and Ask again told the coach about a photo it never got); after a failure the photo itself may cause, it is not sent again
      if (SAMPLE_GONE.includes(code)) { caps.sample = null; caps.images = null; state.chatNote = 'off'; capsChanged(); }
      else { state.chatNote = code === 'rate_limited' ? 'busy' : 'failed'; state.chatWhy = chatWhy(e, retried); }
      const end = follow(); chatRedraw(); if (end) chatScroll(); return; // the person taps Ask again for anything else
    }
  }
  const late = who !== 'team' && who !== me() && !!(cards.auto || (cards.mem && cards.mem.ops.length)); // Version 44 (V44-8): the profile was switched while the coach was answering: nothing is saved, and the reply says so (it still said "Logged")
  const memOps = cards.mem && cards.mem.ops.length && who !== 'team' && who === me() ? await memCommit(who, cards.mem) : []; // version 28: saved as part of the send, while "Coach is typing" still shows
  const auto = cards.auto && who !== 'team' && who === me() ? await autoCommit(who, cards) : (delete cards.auto, null); // version 29: the coach's changes, saved as part of the send too
  if (cards.catchup && who !== 'team' && who === me()) await memCaughtSave(who); // version 29: the one-time memory catch-up is done with this send
  chatBusy[who] = false; state.chatLive = null;
  if (memOps === null) errs.push('remember: the memory notes could not be saved');
  const notes = dropped.map(d => 'left out ' + d.name + ' (' + d.why + ')').concat(errs.map(x => 'a lookup broke: ' + x));
  if (notes.length) state.chatToolNote = { who, text: notes.join('; ') };
  const m = /\n?MEMORY:\s*([\s\S]*)$/.exec(text), memory = m ? m[1].trim().slice(0, 600) : '', reply = ((m ? text.slice(0, m.index) : text).trim().slice(0, 3000) || (cards.length ? 'Here is what I suggest.' : '…')) + (auto && auto.failed ? '\n\n' + auto.msg : late ? '\n\nNothing was saved: the profile was switched before the reply came back.' : '');
  const id = uid(), doc = { v: 1, role: 'coach', text: reply, at: new Date().toISOString() }; if (cut) doc.cut = true; if (memory) doc.memory = memory; if (cards.length) doc.cards = cards.map(c => Object.assign({}, c, { applied: c.kind === 'done' })); if (memOps && memOps.length) doc.mem = { ops: memOps };
  if (who !== 'team' && state.pushNow && state.pushNow[who]) doc.push = state.pushNow[who]; // version 35: the day's one push was used here
  if (cards.offer) doc.offer = cards.offer; // version 35: a move the coach asked about, done only on a yes
  const near = follow(); // version 28: scrolled up to read, the page stays put and the jump button gets a dot
  const saved = write(chatPath(who, id), doc); // on this phone at once (the typing line gives way to the reply); the save finishes behind it
  if (!chatShowing(who)) { state.coachDot = true; tabbarChrome(); } // a reply to something asked, while looking elsewhere
  chatRedraw(); if (near) chatScroll(); else { state.chatJumpDot = true; chatJumpShow(); }
  if (auto && auto.card) autoToast(who, id, cards.indexOf(auto.card), auto);
  await saved;
}
ACT['chat-send'] = async el => {
  const c = chatCtx(); if (!c) return; const who = c.who, withPhoto = !!(chatPhoto && chatPhoto.who === who && who !== 'team'), text = String(el.dataset.text || c.text() || '').trim().slice(0, 1000) || (withPhoto ? 'Photo' : '');
  if (!text) { toast('Type a message first.'); return; } if (chatBusy[who]) return;
  if (!caps.sample) { state.chatNote = 'off'; chatRedraw(); return; }
  const doc = { v: 1, role: 'me', text, at: new Date().toISOString() }; if (who === 'team') doc.by = me(); if (withPhoto) doc.photo = true;
  if (state.chatQuote && state.chatQuote.who === who) { doc.quote = state.chatQuote.text.slice(0, 300); state.chatQuote = null; }
  c.clear(); if (!(await write(chatPath(who, uid()), doc))) return;
  chatRedraw(); chatScroll(); await chatAsk(who);
};
ACT['chat-again'] = () => { const c = chatCtx(); if (c) chatAsk(c.who); };
/* --- Apply: the only thing in the chat that changes a plan, a swap or a workout --- */
ACT['chat-apply'] = async el => {
  const cx = chatCtx(), who = cx && cx.who, mid = el.dataset.m, ci = Number(el.dataset.c), path = chatPath(who, mid), cur = getDoc(path), c = cur && cur.cards && cur.cards[ci]; if (!c || c.applied) return;
  if (who !== 'team' && c.pid !== me()) return;
  let ok = true;
  if (c.kind === 'plan') ok = await savePlan(c.pid, c.date, { plan: c.plan, when: c.when || null, by: 'coach' });
  else if (c.kind === 'workout') ok = await savePlan(c.pid, c.date, { plan: 'lift', workout: c.workout, by: 'coach' });
  else if (c.kind === 'together') { for (const p of PIDS) { if (ok) ok = await savePlan(p, c.date, { plan: c.plans[p], when: c.when || null, by: 'coach', with: otherPid(p) }); } }
  else if (c.kind === 'swap') {
    if (c.when === 'always') ok = await saveSettings({ swaps: Object.assign({}, state.settings.swaps, { [c.from]: c.to }) });
    else { const d = draft(c.date), slots = DAYS[kindFor(c.date, d)] ? plannedFor(c.date, kindFor(c.date, d), d) : [], p = slots.find(x => x.key === c.from || x.base === c.from); if (!p) { toast(EX[c.from].name + ' is not in today\'s workout.'); return; } d.swaps[p.base] = c.to; d.recovered = false; persistDrafts(); }
  }
  if (ok === false) return;
  const cards = cur.cards.map((x, i) => (i === ci ? Object.assign({}, x, { applied: true, appliedAt: new Date().toISOString(), appliedBy: me() }) : x));
  if (!(await write(path, Object.assign({}, cur, { cards })))) return;
  render(); chatRedraw(); toast('Applied: ' + c.title.slice(0, 80) + '.', 3200);
};
/* --- the chat sheet --- */
function chatScroll() {
  if (chatSheetOpen()) { const l = $('#ov #chatList'); if (l) l.scrollTop = l.scrollHeight; return; }
  if (state.tab !== 'coach' || !$('#coachChat')) return;
  barHush(); window.scrollTo(0, document.documentElement.scrollHeight);
  // Version 45 (CS3): with the keyboard up there is room for a line or two: the newest message has it, before the note under the chat
  const m = (dock.lift || document.documentElement.classList.contains('kbd')) && $('#chatList') && $('#chatList').lastElementChild, pin = $('#coachPin'), box = $('#composer'); if (!m || !pin || !box) return;
  const r = m.getBoundingClientRect(), up = Math.min(pin.getBoundingClientRect().bottom + 8 - r.top, box.getBoundingClientRect().top - 8 - r.bottom); if (up > 0) window.scrollBy(0, -up);
}
// version 45: over a live lift, the exercise the questions are about, and where the person is in it
function chatNowHTML() {
  const p = wm && wm.plan.kind === 'lift' && wm.i >= 0 ? wmSlots()[wm.i] : null; if (!p) return '';
  const s = wmSets(p), i = s.reps.reduce((a, r, x) => (r != null ? x : a), -1), w = i >= 0 && !EX[p.key].bw ? setW(wmM().ex[p.key], i) : null;
  return '<div class="chatnow" id="chatNow">' + fgThumb(p.key, 1.3) + '<div><b>' + esc(EX[p.key].name) + '</b><span class="num">' + (i < 0 ? 'Set 1 of ' + s.n + ' next' : 'Set ' + (i + 1) + ' of ' + s.n + ' done, ' + (w == null ? '' : w + ' lb × ') + s.reps[i] + (w == null ? ' reps' : '')) + '</span></div></div>';
}
OV.chat = { // the chat as a sheet: opened over live mode, so the workout stays where it is
  html: o => {
    const who = o.who, busy = !!chatBusy[who];
    let h = '<div class="ov tall chatsheet" role="dialog" aria-modal="true" aria-label="' + (who === 'team' ? 'Team chat' : 'Coach chat') + '" id="chatSheet">' + ovHead(who === 'team' ? 'Team chat' : 'Coach', who === 'team' ? 'You both read this one' : 'Just you and the coach');
    h += who === 'team' ? '' : chatNowHTML();
    if (chatOff()) return h + chatOffHTML() + '<div class="row"><button type="button" class="small tint" data-a="ov-close">Close</button></div></div>';
    h += '<div class="chatlist" id="chatList" data-scroll aria-live="polite">' + chatListInner(who) + '</div>';
    return h + chatChipsHTML(who) + chatPhotoChip(who) + '<div class="chatin">' + chatPhotoBtn(who) + '<textarea id="chatText" class="plaintext" data-ovf="text" rows="1" maxlength="1000" placeholder="Message the coach" aria-label="Message">' + esc(o.text || '') + '</textarea>' +
      '<button type="button" class="sendbtn" id="chatSend" data-a="chat-send" data-keepfocus aria-label="Send"' + (busy ? ' disabled' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></div>' +
      '<p class="tiny muted">' + chatPrivacyLine(who) + '</p></div>';
  },
  after: () => chatScroll()
};
// From live mode the chat opens as a sheet over the workout. Anywhere else it is the Coach tab.
ACT['chat-open'] = el => {
  const who = el.dataset.who === 'team' ? 'team' : me(); state.chatNote = state.chatNote === 'off' ? 'off' : '';
  if (wmFull()) { openOv({ type: 'chat', who, text: '' }); return; }
  state.coachSeg = who === 'team' ? 'team' : 'me'; if (state.ov) closeOv(); location.hash = 'coach';
};
