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
  'Machines, cable stations, dumbbells, benches, a squat rack and barbells; treadmills, bikes, ellipticals, rowing machines.',
  'Group classes (BodyPump, indoor cycling, HIIT, Zumba, yoga, Pilates, aquatic fitness; Pilates Reformer has an extra fee): always optional, never needed for a goal, some cost extra.'
].join('\n');
const CHAT_CHIPS = { me: ['What should I do today?', 'A machine is taken', 'I\'m sore', 'Make tomorrow easier', 'How am I doing this month?'], team: ['Plan a partner day at the Healthplex', 'How are we doing this week?', 'Something easy we can do together'] };
const chatMsgs = who => { const m = who === 'team' ? state.teamchat : state.data[who].chat; return Object.keys(m).map(id => Object.assign({ id }, m[id])).filter(x => x && typeof x.text === 'string' && x.at).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : 1)); };
const chatPath = (who, id) => (who === 'team' ? 'teamchat/' + id : PATH.chat(who, id));
const shortD = d => DOW[dow(d)] + ' ' + MON[Number(d.slice(5, 7)) - 1] + ' ' + Number(d.slice(8));
// one line for a day of workouts: what was done, with the numbers
function dayLine(pid, r) {
  const n = r.n, bits = [];
  if (n.kind === 'strength') bits.push((n.day ? DAYS[n.day].name : 'Lift') + ': ' + n.keys.map(k => EX[k].name + ' ' + (n.ex[k].w != null ? n.ex[k].w + (EX[k].per ? ' each' : '') + ' × ' : '') + n.ex[k].reps.filter(x => x != null).join('/')).join('; ') + ' (' + n.liftMin + ' min' + (n.liftLive ? ', live clock' : ', estimated') + ')');
  if (n.tm && n.tm.minutes > 0) bits.push('Treadmill ' + n.tm.minutes + ' min' + (n.tmApart || n.kind === 'cardio' ? ' (on its own)' : ' (warm-up)'));
  n.acts.forEach(a => bits.push(actName(a) + ' ' + a.min + ' min' + (a.mv === false ? ' (recovery)' : '') + (a.hurt ? ' (pain noted)' : '')));
  if (n.kind === 'rest') bits.push('Rest day');
  if (r.rec.checkin && CHECKIN_WORDS[r.rec.checkin]) bits.push('checked in: ' + CHECKIN_WORDS[r.rec.checkin]);
  if (r.rec.taken && r.rec.taken.length) bits.push('taken: ' + r.rec.taken.map(t => EX[t.ex] ? EX[t.ex].name : t.ex).join(', '));
  if (r.rec.rate) bits.push('ratings: ' + Object.keys(r.rec.rate).filter(k => EX[k]).map(k => EX[k].name + ' ' + [r.rec.rate[k].f, r.rec.rate[k].t === 1 ? 'thumbs up' : r.rec.rate[k].t === -1 ? 'thumbs down' : ''].filter(Boolean).join(' ')).join(', '));
  return shortD(r.date) + ' — ' + bits.join(' · ');
}
const chatPlanText = (pid, d) => { const p = planFor(pid, d); return p ? (PLAN_WORD[p.plan] || p.plan) + (p.when ? ' (' + p.when + ')' : '') + (p.workout ? ': ' + p.workout.map(x => (EX[x.key] ? EX[x.key].name : x.key) + ' ' + x.sets + '×' + x.reps + (x.w != null ? ' @ ' + x.w : '')).join(', ') : '') + (p.unsaved ? ' (from the coach note, not saved)' : '') : 'nothing planned'; };
function scoreLine(pid) { const ws = weekStart(todayIso()), s = weekScore(pid, ws), g = weekGoals(pid, ws); return P(pid).name + ': ' + s.total + ' points this week (Move ' + Math.round(s.move) + '/50, Fuel ' + Math.round(s.fuel) + '/20, Water ' + Math.round(s.water) + '/15, Bonus ' + Math.round(s.bonus) + '/15); ' + s.active + ' of ' + g.goal + ' active days' + (P(pid).plan === 'program' ? ', ' + s.lifts + ' of ' + g.liftGoal + ' lift days' : '') + '.'; }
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
    lines.push('Goals this week: ' + g.goal + ' active days of ' + g.minMin + '+ minutes' + (prog ? ', ' + g.liftGoal + ' lift days' : '') + '; ' + commas(g.kcal) + ' calories (in range ' + commas(g.lo) + ' to ' + commas(g.hi) + '), ' + g.protein + ' g protein, ' + g.waterOz + ' oz water.');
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
const COACH_STYLE = 'You are the coach in Morning Laps, a fitness app for Tyson and Jacquie. Write like a real coach texting: short, specific, warm, and use their actual numbers. Ask at most one question at a time. Respect Jacquie\'s pick-your-own style: offer options, never orders. For pain or an injury, never diagnose: suggest easing off or skipping what hurts, and seeing a doctor or physical therapist if it keeps up. Classes are always optional and some cost extra. Never invent numbers: use the facts below or the lookup tools. To change anything (a plan, a swap, a workout), use a proposal tool: the person sees a card and taps Apply; you never write anything yourself. Do not repeat a proposal\'s details at length in the text. Plain text, no markdown headings, at most about 120 words. After the reply, on its own last line, write "MEMORY: " and one or two sentences summing up this whole conversation so far for your future self.';
function chatPrompt(who, msgs) {
  const tail = msgs.slice(-20), older = msgs.slice(0, -20), mem = msgs.slice().reverse().find(m => m.role === 'coach' && m.memory);
  const by = m => (m.role === 'coach' ? 'Coach' : who === 'team' ? (P(m.by) ? P(m.by).name : 'Someone') : P(who).name);
  return COACH_STYLE + '\n\n--- FACTS ---\n' + chatContext(who) + '\n\n--- CONVERSATION ---\n' + (older.length && mem ? 'Earlier (your summary): ' + mem.memory + '\n' : older.length ? 'Earlier: ' + older.length + ' messages, not shown.\n' : '') +
    tail.map(m => by(m) + ': ' + m.text + (m.cards && m.cards.length ? ' [proposed: ' + m.cards.map(c => c.title + (c.applied ? ' (applied)' : '')).join('; ') + ']' : '')).join('\n') + '\n\nReply as the coach to the last message' + (who === 'team' ? ' (both of them read it)' : '') + '.';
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
    tools.push({ name: 'get_food', description: 'This person\'s own food log for one day: totals and item names.', inputSchema: { type: 'object', properties: { date: { type: 'string' } }, required: ['date'] },
      execute: i => { const d = vDate(i.date); if (!d) throw new Error('Use a date, YYYY-MM-DD.'); const t = dayTotals(me0, d), day = foodDay(me0, d); return { calories: t.kcal, protein_g: Math.round(t.n[1]), water_oz: Math.round(t.water), items: (day.items || []).map(x => x.name).slice(0, 30) }; } });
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
const chatBusy = {}; // who -> true while a reply is on its way
async function chatAsk(who) {
  if (chatBusy[who]) return;
  if (!caps.sample) { state.chatNote = 'off'; renderOv(); return; }
  chatBusy[who] = true; state.chatNote = ''; state.chatDraft = ''; renderOv();
  const cards = [], msgs = chatMsgs(who); let text = '';
  try {
    const r = await caps.sample(chatPrompt(who, msgs), { tools: chatTools(who, cards), cache: false, onText: p => { state.chatLive = { who, text: String(p.text || '').replace(/\n?MEMORY:[\s\S]*$/, '') }; const el = $('#chatLive'); if (el) el.textContent = state.chatLive.text; } });
    text = String((r && r.text) || '');
  } catch (e) {
    chatBusy[who] = false; state.chatLive = null; const code = e && e.code;
    if (SAMPLE_GONE.includes(code)) { caps.sample = null; caps.images = null; state.chatNote = 'off'; capsChanged(); }
    else state.chatNote = code === 'rate_limited' ? 'busy' : 'failed';
    renderOv(); return; // never retried here: the person taps again
  }
  chatBusy[who] = false; state.chatLive = null;
  const m = /\n?MEMORY:\s*([\s\S]*)$/.exec(text), memory = m ? m[1].trim().slice(0, 600) : '', reply = (m ? text.slice(0, m.index) : text).trim().slice(0, 3000) || (cards.length ? 'Here is what I suggest.' : '…');
  const id = uid(), doc = { v: 1, role: 'coach', text: reply, at: new Date().toISOString() }; if (memory) doc.memory = memory; if (cards.length) doc.cards = cards.map(c => Object.assign({}, c, { applied: false }));
  await write(chatPath(who, id), doc); renderOv(); chatScroll();
}
ACT['chat-send'] = async el => {
  const o = state.ov; if (!o || o.type !== 'chat') return; const who = o.who, text = String(el.dataset.text || o.text || '').trim().slice(0, 1000);
  if (!text) { toast('Type a message first.'); return; } if (chatBusy[who]) return;
  if (!caps.sample) { state.chatNote = 'off'; renderOv(); return; }
  const doc = { v: 1, role: 'me', text, at: new Date().toISOString() }; if (who === 'team') doc.by = me();
  o.text = ''; if (!(await write(chatPath(who, uid()), doc))) return;
  renderOv(); chatScroll(); await chatAsk(who);
};
ACT['chat-again'] = () => { const o = state.ov; if (o && o.type === 'chat') chatAsk(o.who); };
/* --- Apply: the only thing in the chat that changes a plan, a swap or a workout --- */
ACT['chat-apply'] = async el => {
  const o = state.ov, who = o && o.who, mid = el.dataset.m, ci = Number(el.dataset.c), path = chatPath(who, mid), cur = getDoc(path), c = cur && cur.cards && cur.cards[ci]; if (!c || c.applied) return;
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
  render(); renderOv(); toast('Applied: ' + c.title.slice(0, 80) + '.', 3200);
};
/* --- the chat sheet --- */
function chatScroll() { const l = $('#chatList'); if (l) l.scrollTop = l.scrollHeight; }
const msgHTML = (who, m) => {
  const name = m.role === 'coach' ? 'Coach' : who === 'team' ? (P(m.by) ? P(m.by).name : '') : '';
  return '<div class="cmsg ' + (m.role === 'coach' ? 'coach' : 'mine') + '" data-id="' + esc(m.id) + '">' + (name ? '<span class="cwho tiny">' + esc(name) + '</span>' : '') + '<p>' + esc(m.text).replace(/\n/g, '<br>') + '</p>' +
    (m.cards || []).map((c, i) => '<div class="ccard' + (c.applied ? ' done' : '') + '" data-kind="' + esc(c.kind) + '"><span>' + esc(c.title) + '</span>' + (c.applied ? '<span class="chip good">Applied</span>' : '<button type="button" class="small" data-a="chat-apply" data-m="' + esc(m.id) + '" data-c="' + i + '">Apply</button>') + '</div>').join('') + '</div>';
};
OV.chat = {
  html: o => {
    const who = o.who, msgs = chatMsgs(who), busy = !!chatBusy[who], off = !caps.sample || state.chatNote === 'off';
    let h = '<div class="ov tall chatsheet" role="dialog" aria-modal="true" aria-label="' + (who === 'team' ? 'Team chat' : 'Coach chat') + '" id="chatSheet">' + ovHead(who === 'team' ? 'Team chat' : 'Coach', who === 'team' ? 'You both read this one' : 'Just you and the coach');
    h += '<div class="chatlist" id="chatList" aria-live="polite">' + (msgs.length ? msgs.map(m => msgHTML(who, m)).join('') : '<p class="muted tiny" id="chatEmpty">' + (who === 'team' ? 'Plan things together here: a partner day at the Healthplex, a walk, an easy week.' : 'Ask anything about your training. The coach knows your log, plans and scores.') + '</p>') +
      (busy ? '<div class="cmsg coach typing" id="chatTyping"><p id="chatLive">' + esc(state.chatLive && state.chatLive.who === who ? state.chatLive.text : '') + '</p><span class="tiny muted">Coach is typing…</span></div>' : '') + '</div>';
    if (off) return h + '<p class="banner" id="chatOff">The coach can\'t answer here: Claude isn\'t available to this page, or permission was declined. Everything else works as usual.</p><div class="row"><button type="button" class="small" data-a="ov-close">Close</button></div></div>';
    if (state.chatNote === 'busy') h += '<p class="banner" id="chatBusyNote">Try again in a minute.<button type="button" class="quiet" data-a="chat-again">Ask again</button></p>';
    else if (state.chatNote === 'failed') h += '<p class="banner" id="chatFail">The coach couldn\'t answer that time.<button type="button" class="quiet" data-a="chat-again">Ask again</button></p>';
    h += '<div class="chips" id="chatChips">' + CHAT_CHIPS[who === 'team' ? 'team' : 'me'].map(t => '<button type="button" data-a="chat-send" data-text="' + esc(t) + '"' + (busy ? ' disabled' : '') + '>' + esc(t) + '</button>').join('') + '</div>' +
      '<div class="chatin"><textarea id="chatText" class="plaintext" data-ovf="text" rows="2" maxlength="1000" placeholder="Message the coach" aria-label="Message">' + esc(o.text || '') + '</textarea><button type="button" class="primary" id="chatSend" data-a="chat-send"' + (busy ? ' disabled' : '') + '>Send</button></div>' +
      '<p class="tiny muted">' + (who === 'team' ? 'Shared stats only: no sleep, weight or food.' : 'Your chat is yours: it isn\'t shown to ' + esc(P(otherPid(me())).name) + '.') + ' Suggestions change nothing until you tap Apply.</p></div>';
    return h;
  },
  after: () => chatScroll()
};
ACT['chat-open'] = el => { const who = el.dataset.who === 'team' ? 'team' : me(); state.chatNote = ''; if (wm && !wm.mini) ACT['wm-mini'](); openOv({ type: 'chat', who, text: '' }); };
