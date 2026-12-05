/* ---------- Version 31: the coach can do what the app can do ---------- */
// In a person's own chat the coach now saves foods, meals, usuals and local restaurant items, reads a photo sent with a
// message (a label, a plate, a menu, a machine), logs a check-in or a pain note, works the live workout (sets, skip,
// park, taken, add), sends a cheer, and offers buttons that open a screen. All of it is saved as part of the message,
// with the Version 29 Done card and Undo, except settings (a card with Apply) and Start and Finish (a button they tap).
// Numbers a person gives from a label are exact and shown "from your label"; only "Describe it" guesses are "est.".
// Never the partner's data: foods, restaurants and cheers are the shared collections they already were, written the way
// the app's own screens write them; a person's profile, settings and plans are only ever their own.
const V31_LOOKUPS = ['get_workouts', 'get_exercise', 'get_food', 'get_plan'];
const V31_ORDER = ['log_it', 'find_food', 'get_day', 'look_up', 'save_food', 'plan_day', 'plan_workout', 'change_today', 'swap_exercise', 'live_workout', 'check_in', 'show_button', 'change_setting', 'send_cheer', 'remember'];
const V31_KINDS = ['open', 'setting', 'xheld', 'together'];
const CHEER_UNDO_MS = 10000;
let v31Cur = null; // the cards of the call in progress (and the photo that came with it)
const v31Mine = who => { if (me() !== who || lockShowing()) throw new Error('This profile is not open now. Nothing can be changed.'); };
const v31Name = s => String(s == null ? '' : s).trim().replace(/\s+/g, ' ');
const v31Num = (x, lo, hi) => { const n = num(x); return n != null && n >= lo && n <= hi ? Math.round(n * 10) / 10 : null; };

/* --- A1: numbers from a label are exact --- */
function v31Given(e) { // the numbers they gave, checked; null when there are none
  const kcal = v31Num(e.calories, 0, 10000); if (kcal == null) return null;
  const g = k => v31Num(e[k], 0, 1000);
  return { kcal: Math.round(kcal), p: g('protein'), c: g('carbs'), f: g('fat'), fiber: g('fiber'), na: v31Num(e.sodium, 0, 100000) };
}
const v31N = v => { const n = NKEYS.map(() => null); n[NI.kcal] = Math.round(v.kcal); n[NI.protein] = v.p; n[NI.carbs] = v.c; n[NI.fat] = v.f; if (NI.fiber != null) n[NI.fiber] = v.fiber; if (NI.sodium != null) n[NI.sodium] = v.na; if (v.sugar != null && NI.sugar != null) n[NI.sugar] = v.sugar; if (v.sat != null && NI.satfat != null) n[NI.satfat] = v.sat; return n; };
async function v31LabelPhoto() { // the label in the photo that came with this message, read the way Fuel reads one
  const C = v31Cur; if (!C || !C.photo) throw new Error('No photo came with this message. Ask them to type the label numbers, or to send the photo again.');
  if (C.labelRead) return C.labelRead;
  const r = await askJson(LABEL_PROMPT, [C.photo]);
  if (!r.ok) throw new Error(r.why === 'busy' ? 'Reading the label is busy right now. Ask them to type the numbers.' : 'The label could not be read here. Ask them to type the numbers.');
  const v = labelValues(r.data); if (!v || v.kcal == null) throw new Error('The label is not clear (no calories read). Ask them to type the numbers or send a sharper photo. Never guess label numbers.');
  return (C.labelRead = v);
}
async function v31LabelLines(pid, e) {
  const date = logDateOrThrow(e.date), meal = logMeal(e.meal, date);
  let v = v31Given(e); if (!v && (e.from_photo || e.photo)) v = await v31LabelPhoto();
  if (!v) throw new Error('Give the label numbers (at least calories per serving), or from_photo: true with a label photo.');
  const name = clipWords(v31Name(e.name || v.name), NAME_MAX); if (!name) throw new Error('Name the food (what they call it).');
  return [{ t: 'food', calc: 'x', n0: v31N(v), q0: 1, g0: null, tpl: { label: true }, name, unit: clipWords(v31Name(e.serving || v.serving || '1 serving'), SERV_MAX), src: 'Label', qty: num(e.qty) > 0 ? num(e.qty) : 1, meal, date }];
}
async function v31PlateLines(e) { // "Describe it" with the photo of the plate: an estimate, tagged est.
  const C = v31Cur; if (!C || !C.photo) throw new Error('No photo came with this message.');
  const date = logDateOrThrow(e.date), meal = logMeal(e.meal, date), t = String(e.text || e.name || '').trim().slice(0, 600), key = 'plate|' + t;
  let rows = C[key];
  if (!rows) { const r = await askJson(describePrompt(t, true), [C.photo]); if (!r.ok) throw new Error('Estimates are not available right now. Ask what was on the plate.'); rows = C[key] = estimateItems(r.data, 10); if (!rows.length) throw new Error('No estimate from that photo. Ask what was on the plate.'); }
  return rows.map(x => { const n = NKEYS.map(() => null), g = v => (v === '' ? null : Number(v)); n[NI.kcal] = Math.round(Number(x.kcal)); n[NI.protein] = g(x.p); n[NI.carbs] = g(x.c); n[NI.fat] = g(x.f); return { t: 'food', calc: 'x', n0: n, q0: 1, g0: null, tpl: {}, name: x.name, unit: x.portion || 'estimate', src: 'Estimate', qty: 1, meal, date }; });
}
const _logLinesOfV31 = logLinesOf;
logLinesOf = async function (pid, e, cache) {
  const type = lower(e && e.type);
  if (type === 'label') return v31LabelLines(pid, e || {});
  if (type === 'estimate' && e && (e.photo || e.from_photo)) return v31PlateLines(e);
  return _logLinesOfV31(pid, e, cache);
};
const _logLineTextV31 = logLineText;
logLineText = function (l) {
  if (l && l.t === 'food' && l.src === 'Label') return _logLineTextV31(l) + ' · from your label';
  if (l && typeof l.t === 'string' && l.t.charAt(0) === 'x') return l.text || '';
  return _logLineTextV31(l);
};

/* --- A2: the day's real totals, with what this message is about to save --- */
function v31DayTotals(pid, date, cards) {
  const t = dayTotals(pid, date), n = t.n || [], g = weekGoals(pid, weekStart(date)), r1 = x => Math.round(x * 10) / 10;
  const o = { calories: Math.round(t.kcal || 0), protein_g: r1(n[NI.protein] || 0), carbs_g: r1(n[NI.carbs] || 0), fat_g: r1(n[NI.fat] || 0), water_oz: Math.round(t.water || 0) };
  let pend = 0;
  ((cards && cards.auto && cards.auto.lines) || []).filter(l => l.date === date).forEach(l => {
    if (l.t === 'food') { const x = logN(l); o.calories += Math.round(x[NI.kcal] || 0); o.protein_g = r1(o.protein_g + (x[NI.protein] || 0)); o.carbs_g = r1(o.carbs_g + (x[NI.carbs] || 0)); o.fat_g = r1(o.fat_g + (x[NI.fat] || 0)); pend++; }
    else if (l.t === 'water') { o.water_oz += l.oz; pend++; } else if (l.t === 'wset') { o.water_oz = l.oz; pend++; }
  });
  return { totals: o, includes_this_message: pend, targets: { calories: g.kcal, protein_g: g.protein, water_oz: g.waterOz }, remaining: { calories: g.kcal - o.calories, protein_g: r1(g.protein - o.protein_g), water_oz: Math.max(0, g.waterOz - o.water_oz) }, note: 'These are the app\'s totals for the day. Quote them exactly; never say "should show around".' };
}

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
    const protDays = days.filter(d => (((dayTotals(pid, d).n || [])[NI.protein]) || 0) >= g.protein).length;
    const sl = days.map(d => sleepOn(pid, d)).filter(x => x && isNum(x.hours));
    out.push({ week_of: ws, score: s.total, active_days: s.active + ' of ' + g.goal, lift_days: P(pid).plan === 'program' ? s.lifts + ' of ' + g.liftGoal : undefined, prs, protein_target_days: protDays + ' of ' + days.length + ' (target ' + g.protein + ' g)', avg_sleep_hours: sl.length ? Math.round(sum(sl, x => x.hours) / sl.length * 10) / 10 : null, sleep_nights_logged: sl.length });
  }
  return { weeks: out, note: 'Week 1 is this week so far. Use these numbers exactly.' };
}
function v31Ideas(pid, cards) {
  const day = v31DayTotals(pid, todayIso(), cards), left = day.remaining.calories, need = day.remaining.protein_g, out = [], seen = new Set();
  const add = (ref, kind, name, n) => { const k = isNum(n[NI.kcal]) ? Math.round(n[NI.kcal]) : null, p = isNum(n[NI.protein]) ? Math.round(n[NI.protein] * 10) / 10 : 0; if (k == null || seen.has(name.toLowerCase())) return; seen.add(name.toLowerCase()); out.push({ ref, kind, name, calories: k, protein_g: p }); };
  savedMeals(pid).forEach(m => { const n = NKEYS.map(() => 0); (m.items || []).forEach(it => (it.n || []).forEach((v, i) => { if (isNum(v)) n[i] += v; })); add('u:' + m.id, m.usual ? 'their usual' : 'their saved meal', m.name, n); });
  Object.keys(state.customFoods).filter(id => (state.customFoods[id] || {}).by === pid).forEach(id => { const f = customFood(id); if (f) add('c:' + id, 'their own food', f.name, f.perServing || []); });
  recentFoods(pid).forEach((it, k) => add('r:' + k, it.restName ? 'logged before (' + it.restName + ')' : 'logged before', it.name, it.n || []));
  const fit = out.filter(x => left <= 0 ? false : x.calories <= left).sort((a, b) => (b.protein_g / Math.max(50, b.calories)) - (a.protein_g / Math.max(50, a.calories)) || b.protein_g - a.protein_g).slice(0, 6);
  return { calories_left: left, protein_left_g: need, ideas: fit, note: fit.length ? 'Each fits today\'s calories left. Offer two or three; when they pick one ("I\'ll have that"), log it with log_it using its ref and qty 1.' : 'Nothing saved fits the calories left today. Suggest a plain high-protein option and estimate it only if they eat it.' };
}
function v31LookTool(who, cards, old) {
  const run = (n, i) => { const t = old[n]; if (!t) throw new Error('Not available for this person.'); return t.execute(i); };
  return { name: 'look_up', description: 'Read their own data. what: workouts {from, to: YYYY-MM-DD, at most 31 days}; exercise {exercise: key or name}: each session\'s weight and reps; food {date}: totals and items; plan {date}; weeks {weeks: 1 to 8}: weekly review per week (score, active and lift days, PRs, protein-target days, average sleep), for "how did my week go"; ideas: what to eat now from their usuals, saved meals, own foods and recent foods that fit today\'s calories left, sorted for protein, with refs for log_it.',
    inputSchema: { type: 'object', properties: { what: { type: 'string', enum: ['workouts', 'exercise', 'food', 'plan', 'weeks', 'ideas'] }, from: { type: 'string' }, to: { type: 'string' }, date: { type: 'string' }, exercise: { type: 'string' }, weeks: { type: 'number' } }, required: ['what'] },
    execute: i => {
      v31Mine(who); const w = lower(i.what);
      if (w === 'workouts') return run('get_workouts', i); if (w === 'exercise') return run('get_exercise', i); if (w === 'food') return run('get_food', i); if (w === 'plan') return run('get_plan', i);
      if (w === 'weeks') return v31Weeks(who, clamp(Math.round(num(i.weeks) || 1), 1, 8));
      if (w === 'ideas') return v31Ideas(who, cards);
      throw new Error('what must be workouts, exercise, food, plan, weeks or ideas.');
    } };
}

/* --- B1 to B4: My foods, saved meals, usuals, local restaurants --- */
const v31MyFoods = pid => Object.keys(state.customFoods).filter(id => (state.customFoods[id] || {}).by === pid);
function v31FindFood(pid, q) { const v = lower(q).replace(/^c:/, ''); return v31MyFoods(pid).find(id => id === v) || v31MyFoods(pid).find(id => lower(state.customFoods[id].name) === v) || v31MyFoods(pid).find(id => lower(state.customFoods[id].name).includes(v)) || null; }
function v31FindMeal(pid, q, usual) { const v = lower(q).replace(/^u:/, ''), L = savedMeals(pid).filter(m => !!m.usual === !!usual); return L.find(m => m.id === v) || L.find(m => lower(m.name) === v) || L.find(m => lower(m.name).includes(v)) || null; }
function v31FindRest(q) { const v = lower(q); if (!v) return null; const all = restAll(); return all.find(r => r.id === q) || all.find(r => lower(r.name) === v) || all.find(r => lower(r.name).includes(v) || v.includes(lower(r.name))) || null; }
const v31NumText = v => commas(Math.round(v.kcal)) + ' cal' + (v.p != null ? ', ' + fmtQty(v.p) + ' g protein' : '');
async function v31SaveFood(who, cards, i) {
  v31Mine(who);
  const kind = lower(i.kind), act = lower(i.action || 'add'), date = i.date ? logDateOrThrow(i.date) : todayIso(), push = l => autoPush(cards, [Object.assign({ date: todayIso() }, l)]);
  if (!['food', 'meal', 'usual', 'place'].includes(kind)) throw new Error('kind must be food, meal, usual or place.');
  if (act === 'delete') { // asks first: a card with Delete
    let text = '', l = null;
    if (kind === 'food') { const id = v31FindFood(who, i.id || i.name); if (!id) throw new Error('None of their own foods matches. Their foods: ' + v31MyFoods(who).map(x => state.customFoods[x].name).join(', ')); l = { what: 'food', id, path: 'foods/' + id }; text = 'Delete "' + state.customFoods[id].name + '" from My foods'; }
    else if (kind === 'meal' || kind === 'usual') { const m = v31FindMeal(who, i.id || i.name, kind === 'usual'); if (!m) throw new Error('No saved ' + kind + ' matches.'); l = { what: kind, id: m.id, path: PATH.meal(who, m.id) }; text = 'Delete the saved ' + (kind === 'usual' ? 'usual' : 'meal') + ' "' + m.name + '"'; }
    else throw new Error('A restaurant is deleted from its own screen (Fuel, Restaurants, the place, Edit). Offer show_button with screen menu.');
    const A = autoSt(cards); A.held.push(Object.assign({ t: 'xdel', text, date: todayIso() }, l));
    return { ok: true, saved: [], asking_first: [text], note: 'Not deleted yet: a card asks them first. Tell them to tap Delete if they are sure.' };
  }
  if (kind === 'food') {
    let v = v31Given(i); if (!v && (i.from_photo || i.photo)) v = await v31LabelPhoto();
    if (act === 'edit') {
      const id = v31FindFood(who, i.id || i.name); if (!id) throw new Error('None of their own foods matches.');
      const cur = state.customFoods[id], name = clipWords(v31Name(i.new_name || cur.name), NAME_MAX);
      return push({ t: 'xsave', what: 'food', mode: 'edit', id, name, serving: clipWords(v31Name(i.serving || cur.serving), SERV_MAX), n: v ? v31N(v) : null, text: 'Change My foods: ' + name + (v ? ' (' + v31NumText(v) + ')' : '') });
    }
    if (!v) throw new Error('Saving a food needs their numbers (calories at least, per serving), or from_photo: true with a label photo. Never make up label numbers; for a dish without numbers, ask for them.');
    const name = clipWords(v31Name(i.name || v.name), NAME_MAX); if (!name) throw new Error('Name the food.');
    const same = v31FindFood(who, name); if (same && lower(state.customFoods[same].name) === lower(name)) return push({ t: 'xsave', what: 'food', mode: 'edit', id: same, name, serving: clipWords(v31Name(i.serving || v.serving || state.customFoods[same].serving), SERV_MAX), n: v31N(v), text: 'Updated My foods: ' + name + ' (' + v31NumText(v) + ')' });
    return push({ t: 'xsave', what: 'food', mode: 'add', id: uid(), name, serving: clipWords(v31Name(i.serving || v.serving || '1 serving'), SERV_MAX), n: v31N(v), fromLabel: !!(i.from_photo || i.photo), text: 'Saved to My foods: ' + name + ' (' + v31NumText(v) + ')' });
  }
  if (kind === 'meal') {
    if (act === 'edit' && !i.meal) { const m = v31FindMeal(who, i.id || i.name, false); if (!m) throw new Error('No saved meal matches.'); const nn = clipWords(v31Name(i.new_name), NAME_MAX); if (!nn) throw new Error('Give new_name, or meal to save it again from a logged meal.'); return push({ t: 'xsave', what: 'meal', mode: 'rename', id: m.id, name: nn, text: 'Renamed saved meal to ' + nn }); }
    const name = clipWords(v31Name(i.name), NAME_MAX); if (!name) throw new Error('Name the meal (for example Morning Prep).');
    const meal = MEAL_WORD[lower(i.meal)]; if (!meal) throw new Error('Which meal to save: breakfast, lunch, dinner or snack (from the day\'s log).');
    const has = mealItems(who, date, meal).length + ((cards.auto && cards.auto.lines) || []).filter(l => l.t === 'food' && l.date === date && l.meal === meal).length;
    if (!has) throw new Error('Nothing is logged in ' + MEAL_NAME[meal].toLowerCase() + ' on ' + date + ' to save. Log it first (log_it), then save it.');
    const old = v31FindMeal(who, name, false);
    return push({ t: 'xsave', what: 'meal', mode: 'add', id: old && lower(old.name) === lower(name) ? old.id : uid(), name, from: { date, meal }, text: 'Saved ' + MEAL_NAME[meal].toLowerCase() + (date !== todayIso() ? ' of ' + date : '') + ' as "' + name + '"' });
  }
  if (kind === 'usual') {
    if (act === 'edit' && i.new_name) { const m = v31FindMeal(who, i.id || i.name, true); if (!m) throw new Error('No usual matches.'); const nn = clipWords(v31Name(i.new_name), NAME_MAX); return push({ t: 'xsave', what: 'meal', mode: 'rename', id: m.id, name: nn, text: 'Renamed usual to ' + nn }); }
    await loadRests();
    if (i.ref) { // one item, with its size and options: a usual of its own
      const ls = await logFoodLines(who, { ref: i.ref, size: i.size, mods: i.mods, milk: i.milk, qty: i.qty || 1, meal: 'l' }, date), l = ls[0]; if (!l || l.calc !== 'r') throw new Error('A usual needs a restaurant ref from find_food (m: or l:).');
      const it = logItem(l, 0); delete it.id; delete it.meal; delete it.by;
      const nm = clipWords(v31Name(i.name || ('My usual ' + (it.restName || '') + ' ' + it.name)), NAME_MAX);
      return push({ t: 'xsave', what: 'usual', mode: 'add', id: uid(), name: nm, rest: it.rest || String(i.ref).split(':')[1], item: it, text: 'Saved usual "' + nm + '": ' + it.name + ' (' + commas(Math.round(it.n[NI.kcal] || 0)) + ' cal)' });
    }
    const r = v31FindRest(i.restaurant); if (!r) throw new Error('Name the restaurant (from today\'s order), or give a ref from find_food with its size and options.');
    const has = orderToday(who, date, r.id).length + ((cards.auto && cards.auto.lines) || []).filter(l => l.t === 'food' && l.date === date && l.tpl && l.tpl.rest === r.id).length;
    if (!has) throw new Error('Nothing from ' + r.name + ' is logged on ' + date + '. Log the order first, or give a ref with its options.');
    return push({ t: 'xsave', what: 'usual', mode: 'order', rest: r.id, restName: r.name, from: { date }, text: 'Saved My usual at ' + r.name + ' (today\'s order, as customized)' });
  }
  // a local restaurant and its items
  await loadRests();
  const nm = v31Name(i.restaurant || i.name).slice(0, 50); if (!nm) throw new Error('Name the restaurant.');
  const hit = v31FindRest(nm); if (hit && hit.chain) throw new Error(hit.name + ' is already in the app with official numbers. Use find_food.');
  const list = (Array.isArray(i.items) ? i.items : []).slice(0, 12), items = [];
  for (const x of list) {
    const n = clipWords(v31Name(x && (x.name || x.n)), NAME_MAX); if (!n) continue;
    const v = v31Given(x || {});
    if (v) items.push({ n, serv: clipWords(v31Name(x.serving), SERV_MAX), k: v.kcal, p: v.p || 0, c: v.c || 0, f: v.f || 0, na: v.na, checked: true });
    else { const r = await askJson(describePrompt(n + (nm ? ' from ' + nm : ''), false)); const rows = r.ok ? estimateItems(r.data, 1) : []; if (!rows.length) throw new Error('No numbers for ' + n + ' and no estimate right now. Ask for its numbers.'); const e = rows[0]; items.push({ n, serv: e.portion || '', k: Number(e.kcal), p: Number(e.p) || 0, c: Number(e.c) || 0, f: Number(e.f) || 0, checked: false }); }
  }
  const rid = hit ? hit.id : 'r' + uid(), est = items.filter(x => !x.checked).length;
  return push({ t: 'xsave', what: 'place', rid, name: hit ? hit.name : nm, city: v31Name(i.city).slice(0, 40), items, text: (hit ? 'Added to ' + hit.name : 'Saved ' + nm) + (items.length ? ': ' + items.map(x => x.n + ' ' + commas(Math.round(x.k)) + ' cal' + (x.checked ? '' : ' est.')).join(', ') : '') + (est ? ' (est. = an estimate: no numbers given)' : '') });
}
const v31SaveTool = (who, cards) => ({ name: 'save_food', description: 'Save to their own lists, as part of their message (Done card with Undo). kind food: My foods (name, serving, calories, protein, carbs, fat, fiber, sodium per serving; from_photo for a label photo); do it when asked or when it is something they eat a lot. kind meal: save a logged meal (name, meal, date) as a saved meal. kind usual: My usual at a restaurant (ref from find_food with size, mods, milk; or restaurant for today\'s order). kind place: a local restaurant and items (restaurant, city, items [{name, serving, calories, protein, carbs, fat}]); items without numbers are estimated and tagged est. action add, edit (id or name; new_name or new numbers) or delete (asks first). After saving, find_food finds it by name.',
  inputSchema: { type: 'object', properties: { kind: { type: 'string', enum: ['food', 'meal', 'usual', 'place'] }, action: { type: 'string', enum: ['add', 'edit', 'delete'] }, name: { type: 'string' }, new_name: { type: 'string' }, id: { type: 'string' }, serving: { type: 'string' }, calories: { type: 'number' }, protein: { type: 'number' }, carbs: { type: 'number' }, fat: { type: 'number' }, fiber: { type: 'number' }, sodium: { type: 'number' }, from_photo: { type: 'boolean' }, meal: { type: 'string' }, date: { type: 'string' }, restaurant: { type: 'string' }, city: { type: 'string' }, ref: { type: 'string' }, size: { type: 'string' }, mods: { type: 'object' }, milk: { type: 'string' }, items: { type: 'array', items: { type: 'object' } } }, required: ['kind'] },
  execute: i => v31SaveFood(who, cards, i || {}) });

/* --- B6: check-ins and pain notes --- */
const v31CiKeys = pid => ciList(pid).map(c => c[0]);
const v31Pain = pid => (Array.isArray(P(pid).painNotes) ? P(pid).painNotes : []).filter(x => x && validIso(x.date) && x.date >= addDays(todayIso(), -PAIN_DAYS));
const v31CheckTool = (who, cards) => ({ name: 'check_in', description: 'Log how they feel today, or a pain note, as part of their message (Done card with Undo). feeling: today\'s check-in, one of ' + v31CiKeys(who).map(k => k + ' (' + CHECKIN_WORDS[k] + ')').join(', ') + '. "I\'m wiped" is ' + (P(who).plan === 'program' ? 'tired' : 'low') + '. It sets what the app suggests today, like tapping the check-in. pain: their words ("my knee hurts"), with area; it is saved as a pain note and in your memory notes. Never diagnose.',
  inputSchema: { type: 'object', properties: { feeling: { type: 'string', enum: v31CiKeys(who) }, pain: { type: 'string' }, area: { type: 'string', enum: Object.keys(AREAS) } } },
  execute: i => {
    v31Mine(who); const lines = [], t = todayIso();
    if (i.feeling != null) { if (!v31CiKeys(who).includes(i.feeling)) throw new Error('feeling must be one of ' + v31CiKeys(who).join(', ')); lines.push({ t: 'xci', choice: i.feeling, date: t, text: 'Check-in today: ' + CHECKIN_WORDS[i.feeling] }); }
    if (i.pain) { const tx = v31Name(i.pain).slice(0, 120), area = AREAS[i.area] ? i.area : null; lines.push({ t: 'xpain', note: tx, area, date: t, text: 'Pain note: ' + tx + (area ? ' (' + AREAS[area] + ')' : '') }); try { memTool(who, cards).execute({ add: ['Pain noted ' + t + ': ' + tx] }); } catch (e) { /* the note still saves */ } }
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
    if (a === 'sets') { const sets = logSets(key, i.sets); return autoPush(cards, [{ t: 'lift', ex: key, sets, date: t }]); }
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
const V31_SET = { // label, who ('program' when it is only on the lifting program), parse -> value or throws, write
  rest_big: ['Rest timer, big lifts', '', v => { const n = v31Num(v, 30, 180); if (n == null) throw new Error('Seconds, 30 to 180.'); return Math.round(n / 15) * 15; }, v => restWord(v), { p: 'workout', k: 'big' }],
  rest_small: ['Rest timer, machines and arms', '', v => { const n = v31Num(v, 30, 180); if (n == null) throw new Error('Seconds, 30 to 180.'); return Math.round(n / 15) * 15; }, v => restWord(v), { p: 'workout', k: 'small' }],
  rest_core: ['Rest timer, core and stretches', '', v => { const n = v31Num(v, 30, 180); if (n == null) throw new Error('Seconds, 30 to 180.'); return Math.round(n / 15) * 15; }, v => restWord(v), { p: 'workout', k: 'core' }],
  tips: ['Coach tips', '', v => { const s = lower(v); if (!TIP_LEVELS[s]) throw new Error('off, some or more.'); return s; }, v => TIP_LEVELS[v], { p: 'tips' }],
  animations: ['Animations', '', v => { const s = lower(v); if (!MOTIONS[s]) throw new Error('off, subtle or full.'); return s; }, v => MOTIONS[v], { p: 'motion' }],
  sound: ['Rest timer sound', '', v => { const b = v31OnOff(v); if (b == null) throw new Error('on or off.'); return b; }, v => (v ? 'On' : 'Off'), { p: 'workout', k: 'sound' }],
  haptics: ['Haptics', '', v => { const b = v31OnOff(v); if (b == null) throw new Error('on or off.'); return b; }, v => (v ? 'On' : 'Off'), { p: 'workout', k: 'haptics' }],
  move_goal: ['Weekly active-day goal', '', (v, pid) => { const n = v31Num(v, P(pid).plan === 'program' ? 3 : 1, 7); if (n == null) throw new Error(P(pid).plan === 'program' ? '3 to 7 days.' : '1 to 7 days.'); return Math.round(n); }, v => v + ' days', null],
  lift_goal: ['Weekly lift-day goal', 'program', v => { const n = Math.round(num(v)); if (n !== 2 && n !== 3) throw new Error('2 or 3.'); return n; }, v => v + ' lift days', { s: 'liftGoal' }],
  calories: ['Daily calorie target', '', v => { if (lower(v) === 'estimate' || lower(v) === 'clear') return null; const n = v31Num(v, 800, 6000); if (n == null) throw new Error('800 to 6,000, or "estimate" to go back to the estimate.'); return Math.round(n); }, v => (v == null ? 'the estimate' : commas(v) + ' cal'), { p: 'doctor', k: 'kcal' }],
  protein: ['Daily protein target', '', v => { if (lower(v) === 'estimate' || lower(v) === 'clear') return null; const n = v31Num(v, 30, 400); if (n == null) throw new Error('30 to 400 g, or "estimate".'); return Math.round(n); }, v => (v == null ? 'the estimate' : v + ' g'), { p: 'doctor', k: 'protein' }],
  gym: ['Gym', '', v => { const s = v31Name(v).slice(0, 60); if (!s) throw new Error('Name the gym.'); return /healthplex/i.test(s) ? HEALTHPLEX : s; }, v => v, { p: 'place' }],
  sleep_goal: ['Sleep goal', '', v => { const n = v31Num(v, 4, 12); if (n == null) throw new Error('4 to 12 hours.'); return Math.round(n * 4) / 4; }, v => v + ' h', { p: 'sleepGoal' }],
  reminder_morning: ['Morning reminder time', '', v => { const h = v31Hm(v); if (!h) throw new Error('A time like 06:00 or 6:30 am.'); return h; }, v => hm12(v), { p: 'reminders', k: 'morning' }],
  reminder_water: ['Water reminder time', '', v => { const h = v31Hm(v); if (!h) throw new Error('A time like 14:30 or 2:30 pm.'); return h; }, v => hm12(v), { p: 'reminders', k: 'water' }],
  split: ['Program split', 'program', v => { const s = lower(v); const k = /full/.test(s) ? 'full' : /push|ppl/.test(s) ? 'ppl' : null; if (!k) throw new Error('ppl (Push/Pull/Legs) or full (Full Body A/B).'); return k; }, v => (v === 'full' ? 'Full Body A/B' : 'Push/Pull/Legs'), { s: 'split' }],
  day_order: ['Program day order', 'program', (v, pid) => { const base = splitOf(pid) === 'full' ? FULL_ROTATION : ROTATION, arr = (Array.isArray(v) ? v : String(v || '').split(/[\s,>]+/)).map(x => lower(x)).map(x => base.find(k => k === x || lower(DAYS[k].name).startsWith(x))).filter(Boolean); if (arr.length !== base.length || new Set(arr).size !== base.length) throw new Error('All of: ' + base.join(', ') + ', in the order they want.'); return arr; }, v => v.map(k => DAYS[k].name).join(', then '), { s: 'order' }],
  deload: ['Deload week', 'program', v => { const s = lower(v); if (!['take', 'skip', 'off'].includes(s)) throw new Error('take, skip or off.'); return s; }, v => ({ take: 'take it this week', skip: 'skip it', off: 'end it' })[v], null],
  tab_bar: ['Tab bar position', '', v => { const s = lower(v); if (!['top', 'bottom'].includes(s)) throw new Error('top or bottom.'); return s; }, v => (v === 'top' ? 'Top, under the title' : 'Bottom'), { l: 'ml.tabpos' }], // Version 32: kept on the phone that taps Apply
  stall: ['Stalled lift', 'program', (v, pid, i) => { const s = lower(v), key = logExKey(i.exercise); if (!key) throw new Error('Give exercise.'); if (!['reset', 'swap', 'keep'].includes(s)) throw new Error('reset, swap or keep.'); if (!stallFor(key, todayIso())) throw new Error(EX[key].name + ' is not stalled right now.'); return { key, how: s }; }, v => EX[v.key].name + ': ' + ({ reset: 'reset the weight', swap: 'swap it for 4 weeks', keep: 'keep going' })[v.how], null]
};
const V31_NEVER = /pass ?code|pin\b|lock|shar|backup|export|delete all|erase|reset (all|everything)|partner|jacquie|tyson/i;
const v31SetTool = (who, cards) => ({ name: 'change_setting', description: 'Change one of their settings: a card with Apply; nothing changes until they tap it, and it has Undo. setting: ' + Object.keys(V31_SET).filter(k => !V31_SET[k][1] || P(who).plan === 'program').join(', ') + '. value: seconds for rest timers; off/some/more for tips; off/subtle/full for animations; on/off; days; calories or grams (or "estimate"); a gym name; hours; HH:MM; ppl/full; the days in order; take/skip/off for deload; reset/swap/keep for stall (with exercise); top/bottom for tab_bar (when the bar is cut off or hard to reach). Never passcodes, sharing, backups, bulk deletes or ' + P(otherPid(who)).name + '\'s settings: for those give the taps instead.',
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
const V31_CARD_OF = { rest_big: 'workoutCard', rest_small: 'workoutCard', rest_core: 'workoutCard', sound: 'workoutCard', haptics: 'workoutCard', tips: 'coachTipsCard', animations: 'lookCard', calories: 'bodyCard', protein: 'bodyCard', gym: 'gymCard', sleep_goal: 'sleepCard', reminder_morning: 'remCard', reminder_water: 'remCard', move_goal: 'splitCard', lift_goal: 'splitCard', split: 'splitCard', day_order: 'splitCard', deload: 'splitCard', stall: 'splitCard', tab_bar: 'tabPosCard', passcode: 'lockCard', backup: 'backupCard' };
const v31ButtonTool = (who, cards) => ({ name: 'show_button', description: 'Put a button under your reply that opens a screen in the app; it opens only when tapped. screen: howto {exercise} (how to do an exercise: give a short answer too), menu {restaurant}, history {date}, fuel {date}, knows (What the coach knows), setting {setting: ' + Object.keys(V31_CARD_OF).join(', ') + '}, start (start today\'s workout; never start it yourself), finish (finish the workout in progress). Use it whenever a screen does the rest better than words.',
  inputSchema: { type: 'object', properties: { screen: { type: 'string', enum: ['howto', 'menu', 'history', 'fuel', 'knows', 'setting', 'start', 'finish'] }, exercise: { type: 'string' }, restaurant: { type: 'string' }, date: { type: 'string' }, setting: { type: 'string' } }, required: ['screen'] },
  execute: async i => {
    v31Mine(who); const s = lower(i.screen);
    if (s === 'howto') { const k = logExKey(i.exercise) || Object.keys(GUIDE).find(g => lower((GUIDE[g] || {}).name) === lower(i.exercise)); if (!k || !GUIDE[k]) throw new Error('No how-to for that. Known: ' + Object.keys(EX).filter(x => GUIDE[x]).map(x => EX[x].name).join(', ')); return v31Card(cards, { kind: 'open', screen: 'howto', arg: k, label: 'Open how-to', title: 'How to do ' + (EX[k] ? EX[k].name : GUIDE[k].name) }); }
    if (s === 'menu') { await loadRests(); const r = v31FindRest(i.restaurant); if (!r) throw new Error('No restaurant by that name in the app. Known: ' + restAll().slice(0, 40).map(x => x.name).join(', ')); return v31Card(cards, { kind: 'open', screen: 'menu', arg: r.id, label: 'Open menu', title: r.name + ' menu' }); }
    if (s === 'history' || s === 'fuel') { const d = logDate(i.date || 'today'); if (!d || d > todayIso()) throw new Error('Use a past date, YYYY-MM-DD, today, yesterday or a weekday name.'); return v31Card(cards, { kind: 'open', screen: s, arg: d, label: s === 'fuel' ? 'Open Fuel' : 'Open in History', title: (s === 'fuel' ? 'Fuel, ' : 'History, ') + shortD(d) }); }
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
  if (c.screen === 'menu') { off(); loadRests().then(() => openOv({ type: 'rest', id: c.arg, meal: mealByClock(), date: todayIso() })); return; }
  if (c.screen === 'fuel') { off(); if (state.ov) closeOv(); state.selDate = c.arg; location.hash = 'fuel'; render(); return; }
  if (c.screen === 'history') { off(); if (state.ov) closeOv(); location.hash = 'history'; setTimeout(() => { const d = document.querySelector('details.hi[data-hdate="' + c.arg + '"]'); if (d) { d.open = true; d.scrollIntoView({ block: 'center' }); } else toast('Nothing logged on ' + nice(c.arg) + '.'); }, 260); return; }
  if (c.screen === 'knows') { off(); openOv({ type: 'coachknow' }); return; }
  if (c.screen === 'setting') { const id = V31_CARD_OF[c.arg]; toCard(['splitCard', 'restCard'].includes(id) ? 'program' : 'me', id); return; }
  if (c.screen === 'start') { off(); if (wm) { if (wm.mini && ACT['wm-max']) ACT['wm-max'](fake()); return; } ACT['plan-start'](el || fake()); return; }
  if (c.screen === 'finish') { if (!wm) { toast('No workout is running.'); return; } off(); if (wm.mini) ACT['wm-max'](fake()); ACT['wm-finish'](fake()); }
}
ACT['v31-open'] = el => { const cx = chatCtx(), who = cx && cx.who, cur = who ? getDoc(chatPath(who, el.dataset.m)) : null, c = cur && cur.cards && cur.cards[Number(el.dataset.c)]; if (c && c.kind === 'open') v31Open(c, el); };

/* --- Apply on a settings card, with Undo --- */
let v31Busy = false;
ACT['v31-set'] = async el => {
  if (v31Busy) return; const cx = chatCtx(), who = cx && cx.who, mid = el.dataset.m, ci = Number(el.dataset.c), path = who ? chatPath(who, mid) : null, cur = path && getDoc(path), c = cur && cur.cards && cur.cards[ci];
  if (!c || c.kind !== 'setting' || c.applied || who === 'team' || c.pid !== me() || lockShowing()) return;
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
async function v31Do(pid, l, out) { // one change; adds its Undo items and Done rows. false: it could not be saved.
  const now = new Date().toISOString(), t = todayIso(), doc = (path, label) => out.items.push({ k: 'doc', what: 'v31', date: t, path, label, before: out.pre[path], after: autoSig(getDoc(path)) });
  const pre = path => { if (!(path in out.pre)) out.pre[path] = logClone(getDoc(path)); };
  if (l.t === 'xsave' && l.what === 'food') {
    const path = 'foods/' + l.id, cur = getDoc(path); pre(path);
    if (l.mode === 'edit' && (!cur || cur.by !== pid)) { out.msg = 'That food is not one of yours.'; return false; }
    const d = Object.assign({}, cur || { by: pid, createdAt: now, src: l.fromLabel ? 'label' : 'coach' }, { name: l.name, serving: l.serving }, l.n ? { n: l.n } : {}, cur ? { updatedAt: now, updatedBy: pid } : {});
    if (!(await write(path, d))) return false; doc(path, l.name); out.rows.push({ text: l.text, edit: '', label: !!l.fromLabel }); return true;
  }
  if (l.t === 'xsave' && l.what === 'meal') {
    const path = PATH.meal(pid, l.id), cur = getDoc(path); pre(path);
    if (l.mode === 'rename') { if (!cur) { out.msg = 'That saved meal is gone.'; return false; } if (!(await write(path, Object.assign({}, cur, { name: l.name })))) return false; doc(path, l.name); out.rows.push({ text: l.text }); return true; }
    const src = mealItems(pid, l.from.date, l.from.meal); if (!src.length) { out.msg = 'Nothing is in that meal now, so it was not saved.'; return false; }
    const items = src.map(it => { const x = { name: it.name, qty: it.qty, unit: it.unit, grams: it.grams == null ? null : it.grams, src: it.src || '', n: (it.n || []).slice() }; ['sub', 'est', 'rest', 'restName', 'rc', 'rb', 'label'].forEach(k => { if (it[k] != null) x[k] = logClone(it[k]); }); return x; });
    if (!(await write(path, { v: 1, name: l.name, items, createdAt: (cur && cur.createdAt) || now }))) return false; doc(path, l.name); out.rows.push({ text: l.text + ': ' + mealWord('', items.length, itemsKcal(items)) }); return true;
  }
  if (l.t === 'xsave' && l.what === 'usual') {
    if (l.mode === 'order') {
      const src = orderToday(pid, l.from.date, l.rest); if (!src.length) { out.msg = 'Nothing from ' + l.restName + ' is logged now.'; return false; }
      const items = src.map(it => { const x = { name: it.name, qty: it.qty, unit: it.unit, grams: null, src: it.src || '', rest: it.rest, restName: it.restName, n: (it.n || []).slice() }; ['sub', 'est', 'rc', 'rb'].forEach(k => { if (it[k] != null) x[k] = logClone(it[k]); }); return x; });
      const old = myUsuals(pid, l.rest).find(m => !m.custom), id = old ? old.id : uid(), path = PATH.meal(pid, id), name = P(pid).name + '\'s usual · ' + l.restName; pre(path);
      if (!(await write(path, { v: 1, name, rest: l.rest, usual: true, items, createdAt: now }))) return false; doc(path, name); out.rows.push({ text: 'Saved "' + name + '": ' + mealWord('', items.length, itemsKcal(items)) }); return true;
    }
    const path = PATH.meal(pid, l.id); pre(path);
    if (!(await write(path, { v: 1, name: l.name, rest: l.rest, usual: true, custom: true, items: [l.item], createdAt: now }))) return false; doc(path, l.name); out.rows.push({ text: l.text }); return true;
  }
  if (l.t === 'xsave' && l.what === 'place') {
    const path = 'restaurants/' + l.rid, cur = getDoc(path); pre(path); // read now, so an item added on the other phone stays
    const have = cur ? localItems(cur) : [], add = l.items.map(x => Object.assign({ id: uid() }, x, { by: pid, at: now }));
    const merged = have.filter(x => !add.some(a => lower(a.n) === lower(x.n))).concat(add);
    if (!(await write(path, Object.assign({ v: 1, items: [], createdBy: pid, createdAt: now }, cur, { name: cur ? cur.name : l.name, city: (cur && cur.city) || l.city || '', items: merged, updatedAt: now })))) return false;
    doc(path, l.name); out.rows.push({ text: l.text, est: add.some(x => !x.checked) }); return true;
  }
  if (l.t === 'xci' || l.t === 'xpain') {
    const field = l.t === 'xci' ? 'coachCi' : 'painNotes'; if (!out.prof[field]) { out.prof[field] = { before: v31Prof(pid, field) }; }
    const val = l.t === 'xci' ? { date: l.date, choice: l.choice, at: now, by: 'coach' } : (Array.isArray(P(pid).painNotes) ? P(pid).painNotes : []).filter(x => x && x.date >= addDays(t, -90)).concat([{ date: l.date, text: l.note, area: l.area || null, at: now, by: 'coach' }]);
    if (!(await saveProfile(pid, { [field]: val }))) return false;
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
  if (!ok) { await autoRevert(pid, out.items.slice().reverse()); return { failed: true, msg: (out.msg ? out.msg + ' ' : '') + 'I couldn\'t save that, so nothing changed. Try again in a moment.' }; }
  return out;
}
// Undo knows the new kinds: a profile field, and a cheer only for its first 10 seconds
const _autoStateV31 = autoState;
autoState = function (pid, it) {
  if (it.k === 'prof') return autoSig(v31Prof(pid, it.field)) === it.after ? 'same' : 'changed';
  if (it.k === 'doc' && it.until && Date.now() > it.until) return 'gone';
  return _autoStateV31(pid, it);
};
const _autoRevertV31 = autoRevert;
autoRevert = async function (pid, items) {
  const P31 = items.filter(it => it.k === 'prof'), rest = items.filter(it => it.k !== 'prof');
  if (P31.length) { const prof = logClone(state.data[pid].profile || {}); P31.forEach(it => { if (it.before == null) delete prof[it.field]; else prof[it.field] = logClone(it.before); }); prof.updatedAt = new Date().toISOString(); if (!(await write(PATH.profile(pid), prof))) return false; }
  return _autoRevertV31(pid, rest);
};
const v31IsX = l => typeof l.t === 'string' && l.t.charAt(0) === 'x';
const _autoCommitV31 = autoCommit;
autoCommit = async function (pid, cards) {
  const A = cards.auto; if (!A) return _autoCommitV31(pid, cards);
  const X = A.lines.filter(v31IsX), XH = A.held.filter(v31IsX), foodToday = A.lines.some(l => l.t === 'food' && l.date === todayIso());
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
  if (card && foodToday) { const t = todayIso(), tt = dayTotals(pid, t), g = weekGoals(pid, weekStart(t)); card.dayNow = { kcal: Math.round(tt.kcal || 0), p: Math.round(((tt.n || [])[NI.protein] || 0) * 10) / 10, tk: g.kcal, tp: g.protein }; }
  return res;
};
const _autoToastV31 = autoToast;
autoToast = function (who, mid, ci, r) {
  if (!r || !r.card || !r.cheer) return _autoToastV31(who, mid, ci, r);
  state.autoLast = { who, mid, ci, at: Date.now() };
  toastAction('Cheer sent to ' + P(otherPid(who)).name + (r.logged ? ' · logged' : ''), 'Undo', 'auto-undo-last', CHEER_UNDO_MS);
};
// the Done card: "from your label" on label rows, and the day's totals after the change
const _autoCardHTMLV31 = autoCardHTML;
autoCardHTML = function (who, m, c, ci) {
  let h = _autoCardHTMLV31(who, m, c, ci);
  (c.rows || []).forEach((r, ri) => {
    const lab = r.label || (r.edit === 'food' && v31RowLabel(c, r));
    if (!lab) return; const mk = '<li class="lcline" data-r="' + ri + '"><span class="lctext">', i = h.indexOf(mk); if (i < 0) return;
    const j = h.indexOf(esc(r.text), i); if (j < 0) return; const e = j + esc(r.text).length; h = h.slice(0, e) + ' <span class="chip lbl">from your label</span>' + h.slice(e);
  });
  if (c.dayNow && !c.undone) h = h.replace('</ul>', '</ul><p class="tiny muted num lcday" id="dayNow-' + esc(m.id) + '-' + ci + '">Today now: ' + commas(c.dayNow.kcal) + ' of ' + commas(c.dayNow.tk) + ' cal · ' + fmtQty(c.dayNow.p) + ' of ' + c.dayNow.tp + ' g protein</p>');
  return h;
};
function v31RowLabel(c, r) { // a food row is "from your label" when every item it logged came from a label
  if (!r.ids || !r.ids.length) return false; const items = (foodDay(c.pid, r.date).items || []).filter(x => r.ids.includes(x.id)); return items.length > 0 && items.every(x => x.src === 'Label');
}

/* --- Held: a delete asks first --- */
ACT['v31-held'] = async el => {
  if (v31Busy) return; const cx = chatCtx(), who = cx && cx.who, path = who ? chatPath(who, el.dataset.m) : null, cur = path && getDoc(path), ci = Number(el.dataset.c), c = cur && cur.cards && cur.cards[ci];
  if (!c || c.kind !== 'xheld' || c.applied || c.pid !== me() || lockShowing()) return;
  const mark = async (o) => write(path, Object.assign({}, cur, { cards: cur.cards.map((x, i) => (i === ci ? Object.assign({}, x, o) : x)) }));
  if (el.dataset.no) { await mark({ applied: true, kept: true, appliedAt: new Date().toISOString() }); chatRedraw(); return; }
  v31Busy = true;
  try {
    const rest = c.lines.filter(l => l.t !== 'xdel'); // over 10 changes from one message: they were held, and are done now
    if (rest.length) { const o = await v31Commit(me(), rest); if (o.failed) { toast(o.msg, 3600); return; } }
    for (const l of c.lines) { if (l.t !== 'xdel') continue; const d = getDoc(l.path); if (!d || (l.what === 'food' && d.by !== me())) continue; if (!(await write(l.path, null))) return; offerUndo('Deleted ' + (d.name || 'it'), l.path, d); }
    await mark({ applied: true, appliedAt: new Date().toISOString() }); render(); chatRedraw();
  } finally { v31Busy = false; }
};

/* --- the cards in a bubble --- */
function v31CardHTML(who, m, c, i) {
  const at = 'data-m="' + esc(m.id) + '" data-c="' + i + '"';
  if (c.kind === 'log' || c.kind === 'done') return logCardHTML(who, m, c, i);
  if (c.kind === 'open') return '<div class="ccard opencard" data-kind="open" data-screen="' + esc(c.screen) + '"><span>' + esc(c.title) + '</span><button type="button" class="small tint" data-a="v31-open" ' + at + '>' + esc(c.label || 'Open') + '</button></div>';
  if (c.kind === 'setting') return '<div class="ccard setcard' + (c.applied ? ' done' : '') + '" data-kind="setting"><span>' + esc(c.title) + '</span>' + (c.applied ? '<span class="chip good">Applied</span>' : c.undone ? '<span class="chip">Undone</span>' : '<button type="button" class="small tint" data-a="v31-set" ' + at + '>Apply</button>') + '</div>';
  if (c.kind === 'xheld') return '<div class="ccard heldcard' + (c.applied ? ' done' : '') + '" data-kind="xheld"><span>' + esc(c.lines.map(l => l.text).join('; ')) + '</span>' + (c.applied ? '<span class="chip' + (c.kept ? '' : ' good') + '">' + (c.kept ? 'Kept' : c.lines.some(l => l.t === 'xdel') ? 'Deleted' : 'Done') + '</span>' : '<span class="row"><button type="button" class="small' + (c.lines.some(l => l.t === 'xdel') ? ' danger" data-a="v31-held" ' + at + '>Delete' : ' tint" data-a="v31-held" ' + at + '>Do it') + '</button><button type="button" class="small" data-a="v31-held" data-no="1" ' + at + '>Keep</button></span>') + '</div>';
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
  v31Cur = cards;
  const old = {}; list.forEach(t => { old[t.name] = t; });
  list = list.filter(t => !V31_LOOKUPS.includes(t.name)).map(t => {
    if (t.name === 'get_day') return Object.assign({}, t, { description: t.description + ' Also totals (with what this message is about to save), targets and what is left: quote those exactly.', execute: async i => Object.assign(await t.execute(i), v31DayTotals(who, logDate(i.date) || todayIso(), cards)) });
    if (t.name === 'log_it') return Object.assign({}, t, { description: t.description.replace('each follows LOG ENTRIES in the instructions.', 'each follows LOG ENTRIES. Numbers they give from a label are a label entry (exact, never est.).'), execute: async i => { const r = await t.execute(i); const e0 = Array.isArray(i && i.entries) && i.entries[0] ? logDayFill(i.entries[0]).e : null, d = e0 && e0.date ? logDate(e0.type === 'move' ? e0.to || e0.date : e0.date) : todayIso(); return Object.assign({}, r, { day_after: v31DayTotals(who, d || todayIso(), cards) }); } });
    return t;
  });
  list.push(v31LookTool(who, cards, old), v31SaveTool(who, cards), v31CheckTool(who, cards), v31CheerTool(who, cards), v31SetTool(who, cards), v31ButtonTool(who, cards));
  if (P(who).plan === 'program') list.push(v31LiveTool(who, cards));
  const rank = n => { const i = V31_ORDER.indexOf(n); return i < 0 ? 99 : i; };
  return list.sort((a, b) => rank(a.name) - rank(b.name));
};

/* --- what the coach is told it can do --- */
function v31PromptBlock(who) {
  const o = P(otherPid(who)).name, pain = v31Pain(who), prog = P(who).plan === 'program';
  return '\n\nWHAT YOU CAN DO (all in this chat, all theirs only; never say "I can\'t do that from here" when a tool below does it):\n' +
    '- Log food, drink, activities, sleep, weigh-ins and plans: find_food, then log_it. Numbers they give from a label (or from_photo with a label photo) are a label entry: exact, shown "from your label", never est. Only estimate entries ("Describe it" guesses) are est.\n' +
    '- After log_it, its day_after (or get_day) has the app\'s real totals for the day: quote them exactly ("You\'re at 1,840 of 2,200 cal and 132 g protein"). Never say "should show around" or guess a total.\n' +
    '- save_food: My foods, saved meals, restaurant usuals, local restaurants and their items. Then find_food finds them by name ("casserole", "Morning Prep", "my usual Chipotle"). Save a food when they ask, or when they say it is regular (meal prep, "I eat this a lot").\n' +
    '- look_up: workouts, an exercise\'s history, a day\'s food, a plan, a weekly review (weeks 1 to 8: use for "how did my week go"), and food ideas that fit today\'s calories left ("what should I eat to hit my protein"). When they pick one ("I\'ll have that"), log it with its ref.\n' +
    '- check_in: "I\'m wiped" logs today\'s check-in (it drives today\'s suggestion); "my knee hurts" logs a pain note (it is also kept in memory). Never diagnose.\n' +
    (prog ? '- live_workout: in a workout in progress, log sets, skip, park, taken (swap), add, or a Finish button. "Start my workout": a Start button only; never start or finish a workout yourself.\n' : '- show_button start: a Start button for today; never start a workout yourself.\n') +
    '- send_cheer: the app\'s cheer for ' + o + ', Undo for 10 seconds. A partner day for both is planned in the Team chat, where each taps Apply.\n' +
    '- change_setting: rest timers, coach tips, animations, sound, haptics, weekly goals, calorie and protein targets, gym, sleep goal, reminder times' + (prog ? ', program split and day order, deload week, a stalled lift' : '') + '. It is a card with Apply.\n' +
    '- show_button: a button that opens a how-to, a restaurant menu, a day in History or Fuel, What the coach knows, or a setting. "How do I do face pulls?": a short answer plus an Open how-to button.\n' +
    '- A photo may come with their message. A nutrition label: log it with a label entry, from_photo true (and save_food kind food, from_photo, if they ask to save it). A plate: an estimate entry with photo true (tagged est.). A menu: find the items with find_food, or say what fits. A gym machine: say which exercise it is and add show_button howto.\n' +
    'You never change passcodes, sharing, backups, bulk deletes, or ' + o + '\'s data or settings. When they ask, give the exact taps: passcode ' + V31_TAPS.passcode + '; backup ' + V31_TAPS.backup + '; sharing ' + V31_TAPS.sharing + '; deleting many entries ' + V31_TAPS.delete + '; ' + o + '\'s settings: ' + V31_TAPS.partner + '.' +
    (pain.length ? '\nPAIN NOTES they told you (last ' + PAIN_DAYS + ' days): ' + pain.map(x => x.date + ' ' + x.text + (x.area ? ' (' + AREAS[x.area] + ')' : '')).join('; ') + '.' : '') +
    (P(who).coachCi && P(who).coachCi.date === todayIso() ? '\nTODAY\'S CHECK-IN (told to you): ' + CHECKIN_WORDS[P(who).coachCi.choice] + '.' : '');
}
const _chatPromptV31p = chatPrompt;
chatPrompt = function (who, msgs) {
  let p = _chatPromptV31p(who, msgs); if (who === 'team' || who !== me()) return p;
  p = p.replace(' You cannot change passcodes, settings or sharing.', '')
    .replace('To change anything (a plan, a swap, a workout), use a proposal tool: the person sees a card and taps Apply; you never write anything yourself.', 'Changes go through your tools (see WHAT YOU CAN DO); settings are a card with Apply.')
    .replace('LOG ENTRIES (for log_it). Each entry', 'LOG ENTRIES (for log_it). label {name, serving, calories, protein, carbs, fat, fiber, sodium (mg), qty, meal; or from_photo: true}: numbers they gave from a label, exact. Each entry');
  const i = p.indexOf('\n\n--- EARLIER'); const add = v31PromptBlock(who);
  return i < 0 ? p + add : p.slice(0, i) + add + p.slice(i);
};
