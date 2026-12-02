/* ---------- Version 23: customize a restaurant item, builder rules, the Restaurants hub ---------- */
// Numbers come in this order: (a) the chain's own number for an ingredient, (b) the chain's own number for a level
// (light, extra) or a milk, (c) for six small things only (ketchup, mustard, pickles, onion, lettuce, tomato) a USDA
// amount, tagged "est."; (d) anything else without a chain number cannot be changed. Nothing here is typed in: the
// USDA amounts are read from foods.json at the moment they are needed.
const SMALL = [ // [the ingredient names it stands for, the food in foods.json, grams, said as]
  [/^(tomato )?ketchup$/i, 'Ketchup', 17, '1 tablespoon'],
  [/^(yellow |classic )?mustard$/i, 'Mustard', 5, 'a sandwich amount'],
  [/^(dill |crinkle[- ]cut |sliced )*pickles?( slices| chips)?$/i, 'Pickles, cucumber, dill or kosher dill', 21, '3 slices'],
  [/^(white |red |raw |sliced |diced |fresh |chopped )*onions?$/i, 'Onions, raw', 15, '1 slice'],
  [/^(iceberg |shredded |leaf |green leaf |romaine |fresh )*lettuce$/i, 'Lettuce, for use on a sandwich', 8, 'a sandwich amount'],
  [/^(sliced |fresh |roma )*tomato(es)?( slices?)?$/i, 'Tomatoes, raw', 20, '1 slice']
];
const smallCache = {};
function usdaSmall(name) { // { k, p, c, f, na } for the amount above, or null (not one of the six, or the food list is not loaded)
  const row = SMALL.find(s => s[0].test(String(name).trim())); if (!row || foodDb.state !== 'ready') return null;
  if (!(row[1] in smallCache)) smallCache[row[1]] = foodDb.list.find(f => f[0] === row[1]) || null;
  const f = smallCache[row[1]]; if (!f) return null;
  const m = row[2] / 100, n = f[2], r = x => Math.round((x || 0) * m * 100) / 100;
  return { k: r(n[NI.kcal]), p: r(n[NI.protein]), c: r(n[NI.carbs]), f: r(n[NI.fat]), na: r(n[NI.sodium]), said: row[3] };
}
const hasNums = x => !!x && ['k', 'p', 'c', 'f'].every(k => isNum(x[k]));
const ZERO = { k: 0, p: 0, c: 0, f: 0, na: 0 };
const timesN = (x, m) => ({ k: x.k * m, p: x.p * m, c: x.c * m, f: x.f * m, na: (isNum(x.na) ? x.na : 0) * m });
// what one ingredient is worth at its regular amount: the chain's number, or the USDA amount for the six small things
function ingBase(g) { if (hasNums(g)) return { v: g, est: false }; const u = usdaSmall(g.n); return u ? { v: u, est: true } : null; }
// the levels that may be picked for it; [] means it cannot be changed (no number to change it by)
function ingLevels(g) {
  if (!ingBase(g)) return [];
  if (g.lvn) return ['none'].concat(g.lvn.light ? ['light'] : [], ['reg'], g.lvn.extra ? ['extra'] : []);
  return g.lv ? ['none', 'light', 'reg', 'extra'] : ['none', 'reg'];
}
function ingAt(g, lv) { // its numbers at a level: published where the chain gives them, else half or double, marked as an estimate
  const b = ingBase(g); if (!b || lv === 'none') return { v: ZERO, est: false };
  if (lv === 'reg') return b;
  if (g.lvn && hasNums(g.lvn[lv])) return { v: g.lvn[lv], est: false };
  return { v: timesN(b.v, lv === 'light' ? 0.5 : 2), est: true };
}
const LV_WORD = { none: 'None', light: 'Light', reg: 'Regular', extra: 'Extra' };
const lowFirst = s => { const t = String(s); return /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t; };
// A menu item with its changes applied. mods = { ingredient name: level }. Returns { vals, est, words }.
// Version 24: Burger King's own menu data leaves some nutrient fields out of some ingredients (read again from the raw
// file its site loads, Nov 2026). restaurants.json carries those as 0 (protein, carbs, fat) or without sodium. A change
// that touches one is not counted as zero: the total is marked partial, and says which nutrient is missing.
const NUT_MISS = { burgerking: {"American Cheese":["carbs"],"BBQ Sauce":["fat","protein"],"Bacon":["carbs"],"Burger Patty":["carbs"],"Creamy Spicy Sauce":["protein"],"Fiery Glaze Sauce":["protein"],"Hashbrown":["protein","sodium"],"Honey Mustard":["protein"],"Honey Mustard Sauce":["protein"],"Ketchup":["fat","protein"],"Lettuce":["carbs","fat","protein","sodium"],"Mayo":["protein"],"Onion":["fat","protein","sodium"],"Onion Rings":["protein"],"Picante Sauce":["fat","protein"],"Pickle":["fat"],"Royal Sauce":["protein"],"Sausage Patty":["carbs"],"Savory Royal Sauce":["protein"],"Spicy Glaze Sauce":["protein"],"Syrup":["fat","protein"],"Tartar Sauce":["protein"],"Tomato":["carbs","fat","protein","sodium"],"Whopper Jr Patty":["carbs"],"Whopper Patty":["carbs"]} };
const NUT_WORD = { protein: 'p', carbs: 'c', fat: 'f', sodium: 'na' };
function nutMissing(cid, g) { const m = (NUT_MISS[cid] || {})[g.n]; if (!m) return []; return m.filter(w => (w === 'sodium' ? !isNum(g.na) : g[NUT_WORD[w]] === 0)); }
function custSum(base, ing, mods, cid) {
  const t = { k: base.k, p: base.p, c: base.c, f: base.f, na: isNum(base.na) ? base.na : null }, words = [], part = []; let est = false;
  (ing || []).forEach(g => {
    const def = g.on ? 'reg' : 'none', lv = mods && mods[g.n]; if (!lv || lv === def || !ingLevels(g).includes(lv)) return;
    const a = ingAt(g, def), b = ingAt(g, lv);
    ['k', 'p', 'c', 'f'].forEach(k => { t[k] += b.v[k] - a.v[k]; }); if (t.na != null) t.na += (b.v.na || 0) - (a.v.na || 0);
    est = est || a.est || b.est;
    const miss = cid ? nutMissing(cid, g) : []; if (miss.length) part.push({ n: g.n, miss });
    words.push(lv === 'none' ? 'No ' + lowFirst(g.n) : lv === 'reg' ? 'add ' + lowFirst(g.n) : (lv === 'light' ? 'light ' : 'extra ') + lowFirst(g.n));
  });
  ['k', 'p', 'c', 'f'].forEach(k => { t[k] = Math.max(0, Math.round(t[k] * 100) / 100); });
  if (t.na == null) delete t.na; else t.na = Math.max(0, Math.round(t.na));
  return { vals: t, est, words, part };
}
const partWords = part => { const by = {}; part.forEach(x => x.miss.forEach(w => { (by[w] = by[w] || []).push(x.n); })); return Object.keys(by).map(w => w + ' for ' + by[w].join(' and ')).join('; '); };
/* --- Starbucks milks: its own numbers for three hot drinks; every other swap is an estimate from its own latte numbers --- */
const MILKS = ['Nonfat Milk', 'Whole Milk', 'Oatmilk', 'Almondmilk', 'Soymilk', 'Coconutmilk'];
const milkRow = (c, drink, size, milk) => { const r = c.milk && c.milk.rows.find(x => x[0] === drink && x[1] === size && x[2] === milk); return r ? { k: r[3], p: r[4], f: r[5] } : null; };
const menuVar = (c, name, size) => { let out = null; c.groups.forEach(g => g.items.forEach(it => { if (it.n === name && it.v) { const v = it.v.find(x => x.s === size); if (v) out = v; } })); return out; };
const milkCan = (c, it, v) => !!(c && c.milk && v && v.m === '2% Milk' && menuVar(c, 'Caffè Latte', v.s) && milkRow(c, 'Caffè Latte', v.s, 'Oatmilk'));
// The drink with another milk. Published: calories, protein and fat are Starbucks' (it gives no carbs, so carbs are
// worked out from the calories). Otherwise: the drink's own numbers plus the difference that milk makes in a Caffè
// Latte of the same size (a latte is nearly all milk), scaled down for drinks with less milk: the drink's protein
// next to the latte's says how much milk it has (never more than the latte). Always tagged "est.".
function milkSwap(c, it, v, milk) {
  if (!milk || milk === v.m || !milkCan(c, it, v) || !MILKS.includes(milk)) return null;
  const own = milkRow(c, it.n, v.s, milk), carbs = (k, p, f) => Math.max(0, Math.round((k - 4 * p - 9 * f) / 4));
  if (own) return { vals: { k: own.k, p: own.p, c: carbs(own.k, own.p, own.f), f: own.f, na: v.na }, est: false, carbsEst: true };
  const hot = menuVar(c, 'Caffè Latte', v.s), sw = milkRow(c, 'Caffè Latte', v.s, milk);
  const m = hot.p > 0 ? Math.min(1, v.p / hot.p) : 1, d = { k: (sw.k - hot.k) * m, p: (sw.p - hot.p) * m, f: (sw.f - hot.f) * m };
  const k = Math.max(0, Math.round(v.k + d.k)), p = Math.max(0, Math.round((v.p + d.p) * 10) / 10), f = Math.max(0, Math.round((v.f + d.f) * 10) / 10);
  return { vals: { k, p, c: Math.max(0, Math.round(v.c + (d.k - 4 * d.p - 9 * d.f) / 4)), f, na: v.na }, est: true, carbsEst: true };
}
/* --- "Fits today" --- */
function fitLine(pid, date, k, p, minus) { // minus: what this entry already counts for today (when it is being edited)
  const g = weekGoals(pid, weekStart(date)), t = dayTotals(pid, date), left = Math.round(g.kcal - t.kcal + (minus ? minus.k : 0) - k), pl = Math.max(0, Math.round(g.protein - t.n[1] + (minus ? minus.p : 0) - p));
  return left >= 0 ? 'Fits ' + (date === todayIso() ? 'today' : 'that day') + ': leaves ' + commas(left) + ' cal, ' + pl + ' g protein to go' : 'Over ' + (date === todayIso() ? 'today\'s' : 'that day\'s') + ' target by ' + commas(-left) + ' cal · ' + pl + ' g protein to go';
}
/* --- the builder: rules per step, taken from how the chain's own app orders --- */
// pick = { 'step:item': 'light' | 'reg' | 'extra' }, dbl = { step: true }. Two picks in a "half" step are half a
// portion of each, unless Double is on (then a full portion of each). One pick with Double is two portions.
function buildCalc(b, pick, dbl) {
  const t = { k: 0, p: 0, c: 0, f: 0, na: 0 }, names = [], parts = []; let est = false;
  b.steps.forEach((st, si) => {
    const on = st.items.map((it, ii) => ({ it, lv: pick[si + ':' + ii] })).filter(x => x.lv); if (!on.length) return;
    let m = st.half && on.length === 2 ? 0.5 : 1; if (st.double && dbl && dbl[si]) m *= 2;
    on.forEach(x => {
      const lv = x.lv === true ? 'reg' : x.lv; let v = x.it, lm = 1;
      if (lv === 'light' || lv === 'extra') { if (x.it.lvn && hasNums(x.it.lvn[lv])) v = x.it.lvn[lv]; else { lm = lv === 'light' ? 0.5 : 2; est = true; } }
      ['k', 'p', 'c', 'f'].forEach(k => { t[k] += v[k] * m * lm; }); if (isNum(v.na)) t.na += v.na * m * lm;
      names.push(x.it.n); parts.push((m === 0.5 ? '½ ' : m === 2 ? 'double ' : '') + (lv === 'light' ? 'light ' : lv === 'extra' ? 'extra ' : '') + x.it.n);
    });
  });
  const r = x => Math.round(x * 100) / 100;
  return { k: r(t.k), p: r(t.p), c: r(t.c), f: r(t.f), na: r(t.na), names, parts, est };
}
const approx = est => (est ? '≈ ' : '');
function stepRule(st) {
  const a = [];
  if (st.max === 1) a.push('Pick one.'); else if (st.max === 2) a.push('Pick up to two.' + (st.half ? ' Two means half a portion of each' + (st.double ? ', unless you pick Double.' : '.') : '')); else a.push('Pick any.');
  if (st.lv) a.push('Light and Extra are estimates (half and double) unless the chain publishes them.');
  return a.join(' ');
}
const rbKey = (st, it) => st.name + '|' + it.n;
function rbSaved(b, o) { // the picks by name, so a logged order can be opened again after the menu data changes
  const pick = {}, dbl = [];
  b.steps.forEach((st, si) => { st.items.forEach((it, ii) => { const lv = o.pick[si + ':' + ii]; if (lv) pick[rbKey(st, it)] = lv === true ? 'reg' : lv; }); if (o.dbl && o.dbl[si]) dbl.push(st.name); });
  return { b: b.name, pick, dbl };
}
function rbRestore(b, rb) {
  const pick = {}, dbl = {};
  b.steps.forEach((st, si) => { st.items.forEach((it, ii) => { const lv = rb.pick && rb.pick[rbKey(st, it)]; if (lv) pick[si + ':' + ii] = lv; }); if ((rb.dbl || []).includes(st.name)) dbl[si] = true; });
  return { pick, dbl };
}
function builderHTML(o, c, b) {
  const t = buildCalc(b, o.pick, o.dbl), any = t.names.length > 0, last = b.steps.length - 1, si = clamp(Number(o.step) || 0, 0, last), st = b.steps[si];
  const count = i => b.steps[i].items.filter((it, ii) => o.pick[i + ':' + ii]).length, n = count(si);
  const addLabel = (o.editId ? 'Save Changes' : 'Add to ' + MEAL_NAME[o.meal]) + (any ? ' · ' + approx(t.est) + commas(Math.round(t.k)) + ' cal' : '');
  let h = '<div class="ov tall buildsheet stepbuild" role="dialog" aria-modal="true" aria-label="' + esc(c.name + ' ' + b.name) + '" id="buildSheet">' + ovHead(esc(b.name), esc(c.name) + ' · step ' + (si + 1) + ' of ' + (last + 1)) + mealSeg(o) +
    '<div class="bprog" id="rbProg" role="group" aria-label="Steps">' + b.steps.map((s, i) => '<button type="button" data-a="rb-step" data-i="' + i + '" class="' + (i === si ? 'on' : count(i) ? 'done' : '') + '" aria-current="' + (i === si ? 'step' : 'false') + '" aria-label="Step ' + (i + 1) + ': ' + esc(s.name) + (count(i) ? ', ' + count(i) + ' picked' : '') + '"><i></i><span>' + esc(s.name) + '</span></button>').join('') + '</div>' +
    '<h3 id="rbStepName">' + esc(st.name) + '</h3><p class="tiny muted" id="rbRule">' + esc(stepRule(st)) + '</p><div class="results bopts" id="rbOpts" data-step="' + si + '">';
  st.items.forEach((it, ii) => {
    const lv = o.pick[si + ':' + ii], on = !!lv;
    h += '<div class="bopt' + (on ? ' on' : '') + '"><button type="button" class="fooditem" data-a="rb-pick" data-s="' + si + '" data-i="' + ii + '" aria-pressed="' + on + '"><span class="fn"><span class="tick" aria-hidden="true">' + (on ? '✓' : '') + '</span>' + esc(it.n) + (it.lt ? ' <span class="chip warn">limited time</span>' : '') + '</span><span class="fk num">' + commas(Math.round(it.k)) + '</span><span class="fq">' + fmtN(it.p) + ' g protein' + (it.serv ? ' · ' + esc(it.serv) : '') + (isNum(it.na) ? '' : ' · sodium not published') + '</span></button>' +
      (on && st.lv ? '<div class="seg lvseg" role="group" aria-label="How much ' + esc(it.n) + '">' + ['light', 'reg', 'extra'].map(l => '<button type="button" data-a="rb-lv" data-s="' + si + '" data-i="' + ii + '" data-v="' + l + '" class="' + ((lv === true ? 'reg' : lv) === l ? 'on' : '') + '" aria-pressed="' + ((lv === true ? 'reg' : lv) === l) + '">' + LV_WORD[l] + (l !== 'reg' && !(it.lvn && it.lvn[l]) ? ' ≈' : '') + '</button>').join('') + '</div>' : '') + '</div>';
  });
  h += '</div><div class="row" id="rbStepTools">' + (st.double && n ? '<button type="button" class="small' + (o.dbl && o.dbl[si] ? ' on' : '') + '" id="rbDouble" data-a="rb-dbl" aria-pressed="' + !!(o.dbl && o.dbl[si]) + '">' + (o.dbl && o.dbl[si] ? '✓ ' : '') + 'Double' + (n === 2 ? ' (a full portion of each)' : '') + '</button>' : '') +
    (st.none ? '<button type="button" class="small' + (n ? '' : ' on') + '" id="rbNone" data-a="rb-none" aria-pressed="' + !n + '">None</button>' : '') + '</div>' +
    '<p class="tiny muted" id="rbSource">' + esc(sourceLine(c)) + '</p>' +
    '<div class="buildfoot"><p class="num" id="rbTotal" aria-live="polite">' + (any ? approx(t.est) + commas(Math.round(t.k)) + ' cal · ' + fmtN(t.p) + ' g protein' : 'Nothing picked yet') + '</p>' +
    (any ? '<p class="tiny muted" id="rbFit">' + esc(fitLine(me(), o.date, t.k, t.p, o.editWas)) + '</p>' : '') +
    '<div class="row"><button type="button" class="small" id="rbBack" data-a="' + (si ? 'rb-prev' : 'food-back') + '">Back</button>' +
    (si < last ? '<button type="button" class="primary" id="rbNext" data-a="rb-next">Next: ' + esc(b.steps[si + 1].name) + '</button><button type="button" class="small" id="rbAdd" data-a="rb-add"' + (any ? '' : ' disabled') + '>' + addLabel + '</button>'
      : '<button type="button" class="primary" id="rbAdd" data-a="rb-add"' + (any ? '' : ' disabled') + '>' + addLabel + '</button>') +
    (o.editId ? '<button type="button" class="small danger" id="rbRemove" data-a="order-del">Remove</button>' : '') + '</div></div></div>';
  return h;
}
const rbGo = d => { const o = state.ov, c = chainOf(o.rid), b = c && c.build[o.bi]; if (!b) return; o.step = clamp((Number(o.step) || 0) + d, 0, b.steps.length - 1); renderOv(); const s = $('#buildSheet'); if (s) s.scrollTop = 0; const f = $('#rbStepName'); if (f) { f.tabIndex = -1; f.focus({ preventScroll: true }); } };
ACT['rb-next'] = () => rbGo(1);
ACT['rb-prev'] = () => rbGo(-1);
ACT['rb-step'] = el => { state.ov.step = Number(el.dataset.i) || 0; rbGo(0); };
const rbRefocus = sel => { const again = $('#ov ' + sel); if (again) again.focus({ preventScroll: true }); };
ACT['rb-lv'] = el => { const o = state.ov, key = el.dataset.s + ':' + el.dataset.i; if (!o.pick[key]) return; o.pick[key] = el.dataset.v; renderOv(); rbRefocus('[data-a="rb-lv"][data-s="' + el.dataset.s + '"][data-i="' + el.dataset.i + '"][data-v="' + el.dataset.v + '"]'); };
ACT['rb-dbl'] = () => { const o = state.ov, si = Number(o.step) || 0; o.dbl = o.dbl || {}; if (o.dbl[si]) delete o.dbl[si]; else o.dbl[si] = true; renderOv(); rbRefocus('#rbDouble'); };
ACT['rb-none'] = () => { const o = state.ov, c = chainOf(o.rid), b = c && c.build[o.bi], si = Number(o.step) || 0; if (!b) return; b.steps[si].items.forEach((it, j) => { delete o.pick[si + ':' + j]; }); if (o.dbl) delete o.dbl[si]; renderOv(); rbRefocus('#rbNone'); };
/* --- a logged restaurant entry, opened again with the same picks --- */
function orderOv(it, date) { // the sheet for a logged item, or null when it cannot be matched to the menu any more
  const c = it && it.rest ? chainOf(it.rest) : null; if (!c) return null;
  const was = { k: (it.n && it.n[NI.kcal]) || 0, p: (it.n && it.n[NI.protein]) || 0 };
  if (it.rb) {
    const bi = (c.build || []).findIndex(b => b.name === it.rb.b); if (bi < 0) return null;
    const r = rbRestore(c.build[bi], it.rb);
    return { type: 'restbuild', rid: c.id, bi, pick: r.pick, dbl: r.dbl, step: 0, meal: it.meal, date, editId: it.id, editWas: was };
  }
  let hit = null;
  c.groups.forEach((g, gi) => g.items.forEach((x, ii) => {
    if (hit) return;
    if (it.rc) { if (g.name === it.rc.g && x.n === it.rc.n) { const vi = x.v ? x.v.findIndex(v => varLabel(v) === it.rc.v) : 0; if (vi >= 0) hit = { gi, ii, vi }; } }
    else (x.v || [x]).forEach((v, vi) => { if (!hit && x.n + (x.v ? ', ' + varLabel(v) : '') === it.name) hit = { gi, ii, vi }; });
  }));
  if (!hit) return null;
  return { type: 'restitem', rid: c.id, gi: hit.gi, ii: hit.ii, vi: String(hit.vi), qty: fmtQty(it.qty > 0 ? it.qty : 1), mods: Object.assign({}, it.rc && it.rc.mods), milk: (it.rc && it.rc.milk) || '', meal: it.meal, date, editId: it.id, editWas: was };
}
const orderCan = it => !!(it && it.rest && (it.rb || it.rc || chainOf(it.rest)) && !localRest(it.rest));
ACT['order-del'] = async () => { const o = state.ov, path = PATH.food(me(), o.date), before = getDoc(path); if (!o.editId) return; const ok = await changeFoodItem(o.date, o.editId, null); if (!ok) return; closeOv(); settle(); render(); offerUndo('Removed', path, before); };
/* --- one tap on a usual: logged at once, with Undo --- */
ACT['usual-log'] = async el => {
  const o = state.ov, pid = me(), ml = state.data[pid].meals[el.dataset.id]; if (!o || !ml || !Array.isArray(ml.items) || !ml.items.length) return;
  const path = PATH.food(pid, o.date), had = getDoc(path), before = scoreSnapshot(), items = cloneItems(ml.items, o.meal);
  const ok = await addFoodItems(o.date, items); if (!ok) return;
  render(); if (state.ov) renderOv();
  offerUndo('Added ' + (ml.name || 'usual') + ' to ' + MEAL_NAME[o.meal] + ' · ' + commas(itemsKcal(items)) + ' cal', path, had || { v: 1, date: o.date, items: [], water: 0 });
  void before;
};
const usualRows = (pid, list) => (list.length ? '<div class="eyebrow">My usuals · one tap logs it</div><div class="stack" id="hubUsuals">' + list.map(m => '<button type="button" class="second usualbtn" data-a="usual-log" data-id="' + esc(m.id) + '">' + esc(m.name) + ' · ' + commas(itemsKcal(m.items)) + ' cal</button>').join('') + '</div>' : '');
/* --- a colored tile with the place's initials (never a logo) --- */
function monoTile(id, name) {
  let h = 0; String(id).split('').forEach(ch => { h = (h * 31 + ch.charCodeAt(0)) % 360; });
  const w = String(name).replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean), t = (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || '?').slice(0, 2)).toUpperCase();
  return '<span class="mono" aria-hidden="true" style="background:hsl(' + h + ' 55% 36%)">' + esc(t) + '</span>';
}
/* --- one chain's menu: search and sort --- */
const MENU_SORTS = [['pop', 'Popular'], ['prot', 'Most protein'], ['cal', 'Fewest calories']];
function fillMenu() {
  const o = state.ov, box = $('#menuList'), c = o && o.type === 'rest' ? chainOf(o.id) : null; if (!box || !c) return;
  const q = String(o.mq || '').trim().toLowerCase(), sort = o.sort || 'pop';
  const row = (gi, ii) => { const it = c.groups[gi].items[ii], p = chainPick(c, gi, ii, 0); return '<button type="button" class="fooditem" data-a="rest-item" data-g="' + gi + '" data-i="' + ii + '"><span class="fn">' + esc(it.n) + (p.fixed ? ' <span class="chip">ours</span>' : '') + (it.lt ? ' <span class="chip warn">limited time</span>' : '') + (it.ing || (it.v && it.v.some(v => v.ing)) ? ' <span class="chip">customize</span>' : '') + '</span><span class="fk num">' + commas(Math.round(p.vals.k)) + '</span><span class="fq">' + fmtN(p.vals.p) + ' g protein · ' + esc(it.v ? it.v.length + ' sizes · from ' + varLabel(it.v[0]) : p.serv) + '</span></button>'; };
  if (!q && sort === 'pop') {
    box.innerHTML = c.groups.map((g, gi) => '<details class="plain restgroup" data-dk="rg' + gi + '"' + (gi === 0 ? ' open' : '') + '><summary>' + esc(g.name) + ' <span class="muted tiny">' + g.items.length + '</span></summary><div class="results">' + g.items.map((it, ii) => row(gi, ii)).join('') + '</div></details>').join('');
    return;
  }
  let all = []; c.groups.forEach((g, gi) => g.items.forEach((it, ii) => { if (!q || it.n.toLowerCase().includes(q)) all.push({ gi, ii, v: chainPick(c, gi, ii, 0).vals }); }));
  if (sort === 'prot') all.sort((a, b) => b.v.p - a.v.p); else if (sort === 'cal') all.sort((a, b) => a.v.k - b.v.k);
  box.innerHTML = all.length ? '<div class="results" id="menuFlat">' + all.map(x => row(x.gi, x.ii)).join('') + '</div>' : '<p class="muted" id="menuNone">Nothing on this menu matches “' + esc(o.mq) + '”.</p>';
}
ACT['menu-sort'] = el => { const o = state.ov; o.sort = el.dataset.v; document.querySelectorAll('#ov [data-a="menu-sort"]').forEach(b => { const on = b.dataset.v === o.sort; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); fillMenu(); };
ACT['fuel-rests'] = () => { if (isFuture(state.selDate)) { toast('Food is logged on the day itself.'); return; } openOv({ type: 'rests', q: '', meal: mealByClock(), date: state.selDate }); };
/* --- search clean-up: the USDA list has old entries for chains we now carry with their own numbers --- */
function chainNamed(lc) { // is this USDA food name an entry for a chain in restaurants.json ("BURGER KING, Whopper", "Cheeseburger (Burger King)")
  return (restDb.chains || []).some(c => { const n = c.name.toLowerCase(); return lc.indexOf(n + ',') === 0 || lc.indexOf(', ' + n + ',') > 0 || lc.indexOf('(' + n + ')') > 0; });
}
function chainsFor(q) { // chains the search words name: "burger king", "chipot"
  const s = String(q || '').trim().toLowerCase().replace(/[^a-z0-9 ]/g, ''); if (s.length < 3) return [];
  return (restDb.chains || []).filter(c => { const n = c.name.toLowerCase().replace(/[^a-z0-9 ]/g, ''); return n.indexOf(s) === 0 || s.indexOf(n) === 0 || n.split(' ').some(w => w.length > 3 && w.indexOf(s) === 0); }).slice(0, 3);
}
ACT['chain-open'] = el => { const o = state.ov; openOv({ type: 'rest', id: el.dataset.id, meal: o.meal, date: o.date, back: Object.assign({}, o, { keepBlur: true }) }); };
ACT['food-again-open'] = async el => {
  const o = state.ov, it = o.results && o.results[Number(el.dataset.i)]; if (!it) return;
  await loadRests(); const ov = orderOv(it, o.date); if (!ov) { toast('That item is not on the menu any more.'); return; }
  delete ov.editId; delete ov.editWas; ov.meal = o.meal; ov.back = Object.assign({}, o, { keepBlur: true }); openOv(ov);
};
