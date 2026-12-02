/* ---------- Nutrition: daily targets, food log, food database ---------- */
const NKEYS = ['kcal', 'protein', 'fat', 'carbs', 'fiber', 'sugar', 'satfat', 'transfat', 'chol', 'sodium', 'potassium', 'calcium', 'iron', 'vitd'];
const NI = {}; NKEYS.forEach((k, i) => { NI[k] = i; });
// FDA Daily Values for adults (2,000 calorie reference diet)
const DV = { fat: 78, satfat: 20, chol: 300, sodium: 2300, carbs: 275, fiber: 28, protein: 50, vitd: 20, calcium: 1300, iron: 18, potassium: 4700 };
const MEALS = [['b', 'Breakfast'], ['l', 'Lunch'], ['d', 'Dinner'], ['s', 'Snacks']];
const MEAL_NAME = { b: 'Breakfast', l: 'Lunch', d: 'Dinner', s: 'Snacks' };
const ACTIVITY = { sed: [1.2, 'Mostly sitting'], light: [1.375, 'Lightly active, 1 to 3 days a week'], mod: [1.55, 'Active, 3 to 5 days a week'], very: [1.725, 'Very active, 6 to 7 days a week'] };
const PACE = { lose1: [-500, 'Lose about 1 lb a week'], lose05: [-250, 'Lose about ½ lb a week'], maintain: [0, 'Hold steady'], gain05: [250, 'Gain about ½ lb a week'] };

function latestWeight(pid) {
  const p = P(pid), ds = Object.keys(p.weighIns).filter(d => validIso(d) && isNum(p.weighIns[d])).sort();
  return ds.length ? p.weighIns[ds[ds.length - 1]] : (p.body.weightLb || null);
}
// Calories: the Mifflin-St Jeor equation for resting energy, times an activity factor, adjusted for the chosen pace,
// never below 1,200 (women) / 1,500 (men). Water: the National Academies beverage guideline by sex (about 9 cups for
// women, 13 for men), raised to half of body weight in ounces when that is more, capped at a gallon.
// A number entered from a doctor always replaces the estimate.
function goalsFor(pid) {
  return cached('goals:' + pid, () => {
    const p = P(pid), b = p.body, doc = p.doctor, lb = latestWeight(pid);
    const g = { ready: false, kcalSrc: 'default', waterSrc: 'default', kcal: 2000, waterOz: 80, bmr: null, tdee: null, floor: false, lb, waterBase: null };
    const sexed = b.sex === 'm' || b.sex === 'f';
    if (sexed && b.age > 0 && b.heightIn > 0 && lb > 0) {
      const kg = lb * 0.45359237, cm = b.heightIn * 2.54;
      g.bmr = Math.round(10 * kg + 6.25 * cm - 5 * b.age + (b.sex === 'm' ? 5 : -161));
      g.tdee = Math.round(g.bmr * (ACTIVITY[b.activity] || ACTIVITY.light)[0]);
      const floor = b.sex === 'm' ? 1500 : 1200;
      let k = g.tdee + (PACE[b.pace] || PACE.maintain)[0];
      if (k < floor) { k = floor; g.floor = true; }
      g.kcal = Math.round(k / 10) * 10; g.kcalSrc = 'estimate'; g.ready = true;
    }
    if (doc.kcal > 0) { g.kcal = Math.round(doc.kcal); g.kcalSrc = 'doctor'; g.ready = true; g.floor = false; }
    if (sexed) {
      g.waterBase = b.sex === 'm' ? 104 : 72;
      const byWeight = lb > 0 ? lb * 0.5 : 0;
      g.waterOz = Math.min(128, Math.round(Math.max(g.waterBase, byWeight) / 4) * 4);
      g.waterSrc = byWeight > g.waterBase ? 'weight' : 'sex';
    }
    if (doc.waterOz > 0) { g.waterOz = Math.round(doc.waterOz); g.waterSrc = 'doctor'; }
    g.lo = Math.round(g.kcal * 0.8 / 10) * 10; g.hi = Math.round(g.kcal * 1.1 / 10) * 10;
    if (sexed) g.lo = Math.max(g.lo, Math.min(g.kcal, b.sex === 'm' ? 1500 : 1200)); // the counted range never rewards eating under the safe minimum
    g.protein = lb > 0 ? Math.min(Math.round(lb * 0.7), Math.round(g.kcal * 0.35 / 4)) : Math.round(g.kcal * 0.2 / 4);
    if (doc.protein > 0) { g.protein = Math.round(doc.protein); g.proteinSrc = 'doctor'; } // version 31: a protein target set by hand (Me, or the coach with Apply)
    g.fat = Math.round(g.kcal * 0.3 / 9);
    g.carbs = Math.max(0, Math.round((g.kcal - g.protein * 4 - g.fat * 9) / 4));
    return g;
  });
}

/* ---------- Day log ---------- */
const foodDay = (pid, date) => state.data[pid].food[date] || { v: 1, date, items: [], water: 0 };
function dayTotals(pid, date) {
  return cached('ft:' + pid + ':' + date, () => {
    const d = foodDay(pid, date), n = NKEYS.map(() => 0);
    (d.items || []).forEach(it => (it.n || []).forEach((v, i) => { if (isNum(v)) n[i] += v; }));
    return { n, kcal: n[0], count: (d.items || []).length, water: d.water || 0 };
  });
}
// A day's food against the targets locked for its week.
// cal: 1 = logged and inside the calorie range, 0.5 = a real day of logging that missed the range, 0 = little or nothing logged.
// prot: 1 = at least 90% of the protein target (a quick add with no protein entered counts as 0 g).
// unit: what the day is worth to Fuel. Weeks on scoring 2 count 0.7 for calories and 0.3 for protein; earlier weeks count calories only.
function fuelParts(pid, date) {
  return cached('fp:' + pid + ':' + date, () => {
    const t = dayTotals(pid, date), g = weekGoals(pid, weekStart(date)); if (!t.count) return { cal: 0, prot: 0, unit: 0, scoring: g.scoring };
    const cal = t.kcal >= g.lo && t.kcal <= g.hi ? 1 : t.kcal >= g.kcal * 0.5 ? 0.5 : 0, prot = g.protein > 0 && t.n[1] >= g.protein * 0.9 ? 1 : 0;
    return { cal, prot, unit: g.scoring >= 2 ? Math.round((0.7 * cal + 0.3 * prot) * 100) / 100 : cal, scoring: g.scoring };
  });
}
const fuelUnit = (pid, date) => fuelParts(pid, date).unit;
const waterFrac = (pid, date) => Math.min(1, (dayTotals(pid, date).water || 0) / weekGoals(pid, weekStart(date)).waterOz);
function mealByClock() { const h = Number(tzHour.format(new Date())) % 24; return h < 11 ? 'b' : h < 15 ? 'l' : h < 21 ? 'd' : 's'; }
async function addFoodItem(date, item) {
  const path = PATH.food(me(), date), cur = getDoc(path) || { v: 1, date, items: [], water: 0 };
  return write(path, Object.assign({}, cur, { items: (cur.items || []).concat([item]), updatedAt: new Date().toISOString() }));
}
// several items in one save: a copied or saved meal lands as one write, and is celebrated once
async function addFoodItems(date, items) {
  const path = PATH.food(me(), date), cur = getDoc(path) || { v: 1, date, items: [], water: 0 };
  return write(path, Object.assign({}, cur, { items: (cur.items || []).concat(items), updatedAt: new Date().toISOString() }));
}
const mealItems = (pid, date, meal) => (foodDay(pid, date).items || []).filter(it => it && it.meal === meal);
const itemsKcal = items => Math.round(sum(items, it => it && it.n && isNum(it.n[0]) ? it.n[0] : 0));
// copies of logged items for another day or meal: new ids, the nutrition they were logged with
const cloneItems = (items, meal) => items.map((it, i) => Object.assign({}, it, { id: uid() + i.toString(36), meal, n: (it.n || []).slice() }));
// a person's saved meals, newest first
const savedMeals = pid => Object.keys(state.data[pid].meals).map(id => Object.assign({}, state.data[pid].meals[id], { id }))
  .filter(m => Array.isArray(m.items) && m.items.length).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
async function changeFoodItem(date, id, next) { // next = replacement item, or null to remove
  const path = PATH.food(me(), date), cur = getDoc(path); if (!cur) return false;
  const items = (cur.items || []).map(it => it.id === id ? next : it).filter(Boolean);
  return write(path, Object.assign({}, cur, { items, updatedAt: new Date().toISOString() }));
}
async function addWater(date, oz) {
  const path = PATH.food(me(), date), cur = getDoc(path) || { v: 1, date, items: [], water: 0 };
  return write(path, Object.assign({}, cur, { water: Math.max(0, Math.round(((cur.water || 0) + oz) * 10) / 10), updatedAt: new Date().toISOString() }));
}
function recentFoods(pid) {
  const food = state.data[pid].food, seen = new Set(), out = [];
  Object.keys(food).filter(validIso).sort().reverse().slice(0, 30).forEach(d => {
    (food[d].items || []).slice().reverse().forEach(it => { const k = it.name + '|' + it.unit + '|' + it.qty; if (!seen.has(k) && it.n) { seen.add(k); out.push(it); } });
  });
  return out.slice(0, 12);
}

/* ---------- Food database (USDA FoodData Central, shipped with the page) ---------- */
const foodDb = { state: 'idle', list: null, lc: null, src: '', promise: null };
function loadFoods() {
  if (foodDb.state === 'ready' || foodDb.state === 'loading') return foodDb.promise;
  foodDb.state = 'loading';
  foodDb.promise = fetch('foods.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(j => { foodDb.list = j.f; foodDb.lc = j.f.map(f => f[0].toLowerCase()); foodDb.src = j.src || ''; foodDb.state = 'ready'; })
    .catch(() => { foodDb.state = 'error'; });
  return foodDb.promise;
}
function queryTokens(q) { // each word: the text as typed, plus the stems it may appear under
  return q.toLowerCase().replace(/[^a-z0-9%' ]+/g, ' ').split(/\s+/).filter(Boolean).map(t => {
    let alts = [t];
    if (t.length > 4 && /ies$/.test(t)) alts = [t.slice(0, -1), t.slice(0, -3) + 'y'];   // brownies: brownie, browny. berries: berrie, berry
    else if (t.length > 4 && /oes$/.test(t)) alts = [t.slice(0, -2)];                        // tomatoes: tomato
    else if (t.length > 3 && /s$/.test(t) && !/ss$/.test(t)) alts = [t.slice(0, -1)];        // eggs: egg
    return { raw: t, alts };
  });
}
const wordChar = ch => ch !== undefined && /[a-z0-9]/.test(ch);
function scoreName(lc, toks) { // null when a word is missing; otherwise higher is a better match (may be negative for long names)
  let score = 0;
  for (let j = 0; j < toks.length; j++) {
    const raw = toks[j].raw, ri = lc.indexOf(raw); let best = null, at = -1;
    if (ri >= 0 && !wordChar(lc[ri - 1]) && !wordChar(lc[ri + raw.length])) { best = 30; at = ri; }       // the whole word, exactly as typed
    else toks[j].alts.forEach(a => { const idx = lc.indexOf(a); if (idx < 0) return; const v = wordChar(lc[idx - 1]) ? 2 : 10; if (best == null || v > best) { best = v; at = idx; } });
    if (best == null) return null;
    score += best; if (at === 0 && j === 0) score += 15;
  }
  return score - lc.length * 0.12;
}
function searchFoods(q, limit) {
  const toks = queryTokens(q); if (!toks.length) return [];
  const hits = [], plain = toks.map(t => t.raw).join(' ');
  Object.keys(state.customFoods).forEach(id => { const c = state.customFoods[id]; const s = scoreName(String(c.name || '').toLowerCase(), toks); if (s != null) hits.push({ s: s + 30, custom: id }); });
  if (foodDb.state === 'ready') {
    const lc = foodDb.lc, list = foodDb.list;
    for (let i = 0; i < lc.length; i++) {
      let s = scoreName(lc[i], toks); if (s == null) continue;
      if (list[i][1] === 1) s += 3;            // foods as eaten rank a little above raw ingredients
      if (lc[i] === plain) s += 50;
      hits.push({ s, i });
    }
  }
  hits.sort((a, b) => b.s - a.s);
  return hits.slice(0, limit || 40).map(h => h.custom ? customFood(h.custom) : dbFood(h.i));
}
function dbFood(i) {
  const f = foodDb.list[i];
  const portions = (f[3] || []).map(p => ({ label: p[0], grams: p[1] })).concat([{ label: '100 g', grams: 100 }, { label: '1 oz', grams: 28.35 }, { label: '1 g', grams: 1 }]);
  return { name: f[0], src: f[1] === 1 ? 'FNDDS' : 'SR Legacy', per100: f[2], portions };
}
function customFood(id) {
  const c = state.customFoods[id];
  return { name: c.name, src: 'Yours', customId: id, perServing: c.n, portions: [{ label: c.serving || '1 serving', grams: null }] };
}
/* ---------- Barcodes ---------- */
// A product code is stored in one form, so a US scan and a European scan of the same package meet: 13 digits.
// A 12-digit UPC-A gets a 0 in front, a UPC-E is expanded to its UPC-A first, an EAN-13 is kept. An EAN-8 stays 8 digits.
function eanCheck(body) { let s = 0; for (let i = body.length - 1, w = 3; i >= 0; i--, w = 4 - w) s += Number(body[i]) * w; return String((10 - s % 10) % 10); }
const eanValid = d => /^\d+$/.test(d) && eanCheck(d.slice(0, -1)) === d.slice(-1);
function upceToUpca(e) { // 8 digits: number system, six digits, check digit
  const ns = e[0], m = e.slice(1, 7), c = e[7], last = m[5];
  const body = last <= '2' ? m.slice(0, 2) + last + '0000' + m.slice(2, 5) : last === '3' ? m.slice(0, 3) + '00000' + m.slice(3, 5) : last === '4' ? m.slice(0, 4) + '00000' + m[4] : m.slice(0, 5) + '0000' + last;
  return ns + body + c;
}
// `format` is what the reader saw ('UPC_A', 'UPC_E', 'EAN_13', 'EAN_8'), or nothing for digits typed by hand.
// Returns the stored form, or null when the digits are not a valid product code.
function normBarcode(text, format) {
  const d = String(text == null ? '' : text).replace(/[\s-]/g, ''); if (!/^\d+$/.test(d)) return null;
  if (d.length === 13) return eanValid(d) ? d : null;
  if (d.length === 12) return eanValid(d) ? '0' + d : null;
  if (d.length === 8) {
    const a = (d[0] === '0' || d[0] === '1') ? upceToUpca(d) : null, upce = !!a && eanValid(a), ean8 = eanValid(d);
    if (format === 'EAN_8') return ean8 ? d : null;
    if (format === 'UPC_E') return upce ? '0' + a : null;
    return upce ? '0' + a : ean8 ? d : null; // typed by hand: in the US a short code is nearly always a UPC-E
  }
  return null;
}
function findByBarcode(code) { return code ? Object.keys(state.customFoods).find(id => state.customFoods[id] && state.customFoods[id].barcode === code) || null : null; }
// an item logged from an estimate says so wherever it is listed
const estTag = it => (it && it.restName && String(it.name).indexOf(it.restName) !== 0 ? ' <span class="chip rest">' + esc(it.restName) + '</span>' : '') + (it && it.partial ? ' <span class="chip part">partial</span>' : '') + (it && (it.src === 'Estimate' || it.est) ? ' <span class="chip est">est.</span>' : '') + (it && it.src === 'Label' && !it.est ? ' <span class="chip lbl">from your label</span>' : ''); // version 31: numbers they gave from a label are exact, never est. // and the restaurant it came from

// nutrients for qty × the chosen portion
function amountNutrients(food, portion, qty) {
  const q = qty > 0 ? qty : 0;
  if (food.perServing) return food.perServing.map((v, i) => v == null ? null : roundN(v * q, i));
  const f = (portion.grams || 0) * q / 100;
  return food.per100.map((v, i) => v == null ? null : roundN(v * f, i));
}
const roundN = (v, i) => i === 0 || (i >= 8 && i <= 11) ? Math.round(v) : Math.round(v * 10) / 10;
const fmtN = v => v == null ? '–' : (Math.round(v * 10) / 10).toString();

function factsHTML(n, serving) {
  const amt = (i, unit) => n[i] == null ? '–' : fmtN(n[i]) + unit;
  const dv = (i, key) => n[i] == null ? '' : Math.round(n[i] / DV[key] * 100) + '%';
  const row = (cls, label, a, d) => '<div class="fr ' + cls + '"><span>' + label + ' ' + a + '</span><b>' + d + '</b></div>';
  return '<div class="facts"><div class="ft">Nutrition Facts</div><div class="srv">' + esc(serving) + '</div>' +
    '<div class="cal"><span>Calories</span><b class="num">' + commas(n[0] || 0) + '</b></div><div class="dvh">% Daily Value*</div>' +
    row('', '<b>Total Fat</b>', amt(2, 'g'), dv(2, 'fat')) + row('sub', 'Saturated Fat', amt(6, 'g'), dv(6, 'satfat')) + row('sub', 'Trans Fat', amt(7, 'g'), '') +
    row('', '<b>Cholesterol</b>', amt(8, 'mg'), dv(8, 'chol')) + row('', '<b>Sodium</b>', amt(9, 'mg'), dv(9, 'sodium')) +
    row('', '<b>Total Carbohydrate</b>', amt(3, 'g'), dv(3, 'carbs')) + row('sub', 'Dietary Fiber', amt(4, 'g'), dv(4, 'fiber')) + row('sub', 'Total Sugars', amt(5, 'g'), '') +
    row('', '<b>Protein</b>', amt(1, 'g'), '') +
    row('thick', 'Vitamin D', amt(13, 'mcg'), dv(13, 'vitd')) + row('', 'Calcium', amt(11, 'mg'), dv(11, 'calcium')) + row('', 'Iron', amt(12, 'mg'), dv(12, 'iron')) + row('', 'Potassium', amt(10, 'mg'), dv(10, 'potassium')) +
    '<div class="fnote">* Percent Daily Values are based on a 2,000 calorie diet. A dash means the source lists no value.</div></div>';
}
