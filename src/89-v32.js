/* ---------- Version 32 ---------- */
// Item 1 (the tab bar coming back from another app) is in 64-dock.js, and its coach setting in 89-v31.js (tab_bar).

/* --- 3: the Today card does not repeat the plan ---
   With today's plan showing above it, the check-in folds into one row: the choice the plan starts from ("Feeling
   strong ›"). A tap opens the other choices. Without a plan the list shows as before. */
const v32PlanShown = (pid, date) => !!planRowHTML(pid, date);
const _checkinHTMLV31 = checkinHTML;
checkinHTML = function () {
  const pid = me(), date = state.selDate, open = !!(state.ci && state.ci.date === date && state.ci.pid === pid);
  if (open || state.ciAll === date + ':' + pid || !v32PlanShown(pid, date)) return _checkinHTMLV31();
  const sg = ciFrom(pid, date), c = ciList(pid).find(x => x[0] === sg.choice); if (!c) return _checkinHTMLV31();
  return '<div class="stack ci" id="checkin" data-folded="1"><button type="button" class="cic cifold" id="ciFold" data-a="ci-unfold" aria-expanded="false" aria-label="How are you feeling? ' + esc(c[2]) + '. Show the other choices.">' +
    '<span class="ci-i" aria-hidden="true">' + c[1] + '</span><span class="ci-t"><b>' + esc(c[2]) + '</b></span><span class="chev" aria-hidden="true"></span></button></div>';
};
ACT['ci-unfold'] = () => { state.ciAll = state.selDate + ':' + me(); render('#checkin [data-a="ci-pick"]'); };

/* --- 4: the Coach tab, less clutter ---
   The coach's offers (deload, rotate, raise the goal, switch back) ride in the morning hello as one message with their
   buttons. With no hello on screen, two or more offers fold into one "3 suggestions ›" row that opens in place. One
   offer alone stays the single closed line it was. */
function v32HelloOn(pid) { return coachWho() !== 'team' && !chatOff() && !lockShowing() && (!!helloFor(pid) || chatToday(pid).some(m => m.hello)); }
function v32OfferRows() { // the offers as the Coach card draws them: [{ attrs, body }]
  const h = _coachOffersHTMLV31(); if (!h) return [];
  const t = document.createElement('template'); t.innerHTML = h;
  return Array.from(t.content.querySelectorAll('details.coachrow')).map(d => { const at = Array.from(d.attributes).filter(a => a.name !== 'class' && a.name !== 'open').map(a => a.name + '="' + esc(a.value) + '"').join(' '); return { attrs: at, body: d.querySelector('.coachbody').innerHTML }; });
}
const _coachOffersHTMLV31 = coachOffersHTML;
coachOffersHTML = function () {
  const h = _coachOffersHTMLV31(); if (!h) return h;
  if (v32HelloOn(me())) return ''; // they are in the hello
  const n = (h.match(/<details class="plain coachrow"/g) || []).length; if (n < 2) return h;
  return h.replace(/^(<section class="card coach" id="coach"[^>]*>)/, '$1<details class="plain coachsum" id="coachSum"' + (state.coachSumOpen ? ' open' : '') + '><summary><span class="eyebrow">Coach</span> <span id="coachSumText">' + n + ' suggestions</span><span class="chev" aria-hidden="true"></span></summary><div class="stack coachsumbody">').replace(/<\/section>$/, '</div></details></section>');
};
document.addEventListener('toggle', e => { if (e.target && e.target.id === 'coachSum') state.coachSumOpen = e.target.open; }, true);
const _chatListInnerV31 = chatListInner;
chatListInner = function (who) {
  const h = _chatListInnerV31(who); if (who === 'team' || who !== me() || state.tab !== 'coach' || chatSheetOpen() || !v32HelloOn(who)) return h;
  const rows = v32OfferRows(); if (!rows.length) return h;
  const box = '<div class="hsugs" id="coach" aria-label="Coach suggestions"><p class="ctext hsuglead">' + (rows.length === 1 ? 'One thing for you:' : rows.length + ' things for you:') + '</p>' + rows.map(r => '<div class="hsug" ' + r.attrs + '>' + r.body + '</div>').join('') + '</div>';
  const m = /<div[^>]*class="cmsg coach[^"]*hellomsg[^"]*"[^>]*>[\s\S]*?<p class="ctext">[\s\S]*?<\/p>/.exec(h);
  return m ? h.slice(0, m.index + m[0].length) + box + h.slice(m.index + m[0].length) : h;
};

/* --- 6: build-your-own chains from the coach ---
   "chipotle bowl with chicken, white rice, black beans, mild salsa" is one order, not one menu item: Chipotle, Qdoba,
   Subway, Penn Station and Five Guys list their food by ingredient. find_food now reads the entrée and the ingredients
   from the words, builds it with the builder's own math (two proteins are half portions unless Double), and returns
   one ref for it. Missing key parts (rice, beans) come from their saved usual at that chain; with no usual it asks one
   short question instead of guessing. */
const V32_CHAINS = { chipotle: /\bchipotle\b/, qdoba: /\bqdoba\b/, subway: /\bsubway\b/, pennstation: /\bpenn( station)?\b/, fiveguys: /\bfive guy|\b5 guy/ };
const V32_KEY = { chipotle: ['Protein', 'Rice', 'Beans'], qdoba: ['Protein', 'Rice', 'Beans'], subway: ['Bread', 'Protein'], pennstation: ['Meat'], fiveguys: [] };
const V32_DEFAULT = { pennstation: { Bread: 'Bread' } }; // a Penn Station sub comes on its own white bread unless they say multi-grain
const V32_ALIAS = { // their words -> words in the menu item's name
  chipotle: { 'mild salsa': 'fresh tomato salsa', 'pico de gallo': 'fresh tomato salsa', 'pico': 'fresh tomato salsa', 'tomato salsa': 'fresh tomato salsa', 'medium salsa': 'roasted chili corn salsa', 'corn salsa': 'roasted chili corn salsa', 'corn': 'roasted chili corn salsa', 'medium hot salsa': 'tomatillo green chili salsa', 'green salsa': 'tomatillo green chili salsa', 'hot salsa': 'tomatillo red chili salsa', 'red salsa': 'tomatillo red chili salsa', 'guac': 'guacamole', 'fajita': 'fajita vegetable', 'fajita veggie': 'fajita vegetable', 'lettuce': 'romaine lettuce', 'queso': 'queso blanco', 'white rice': 'white rice', 'brown rice': 'brown rice', 'chip': 'chip regular' },
  qdoba: { 'white rice': 'cilantro lime rice', 'cilantro rice': 'cilantro lime rice', 'brown rice': 'seasoned brown rice', 'chicken': 'adobo chicken', 'steak': 'grilled steak', 'beef': 'ground beef', 'carnita': 'pork carnita', 'birria': 'brisket birria', 'brisket': 'brisket birria', 'impossible': 'impossible', 'queso': 'three cheese queso', 'guac': 'hand crafted guacamole', 'guacamole': 'hand crafted guacamole', 'pico': 'pico de gallo', 'mild salsa': 'pico de gallo', 'cheese': 'shredded cheese', 'lettuce': 'romaine lettuce', 'fajita': 'fajita veggie', 'chip': 'tortilla chip' },
  subway: { 'turkey': 'oven roasted turkey', 'ham': 'black forest ham', 'chicken': 'grilled chicken', 'italian bread': 'artisan italian', 'italian': 'artisan italian', 'white bread': 'artisan italian', 'wheat': 'hearty multigrain', 'multigrain': 'hearty multigrain', 'herb and cheese': 'italian herb', 'flatbread': 'flatbread', 'mayo': 'mayonnaise', 'ranch': 'peppercorn ranch', 'mustard': 'mustard yellow', 'pepper jack': 'pepperjack', 'cheddar': 'monterey cheddar' },
  pennstation: { 'mayo': 'mayonnaise', 'multigrain': 'multi grain bread', 'wheat': 'multi grain bread', 'mushroom': 'mushroom', 'onion': 'yellow onion', 'pepper': 'green pepper', 'oil and vinegar': 'olive oil and vinegar' },
  fiveguys: { 'cheese': 'cheese', 'bacon': 'bacon', 'mayo': 'mayonnaise', 'grilled onion': 'onion grilled onion', 'onion': 'onion grilled onion', 'mushroom': 'grilled mushroom', 'jalapeno': 'jalapeno pepper', 'tomato': 'tomatoe', 'pickle': 'pickle' }
};
const V32_STOP = new Set(['regular', 'large', 'small', 'snack', 'medium', 'side', 'oz', 'slice', 'piece', 'supplier', 'sauce', 'oil', 'bread', 'own', 'build', 'kid', 'and', 'the', 'with', 'inch', 'select', 'location', 'item', 'cheese', 'pepper', 'salsa', 'rice', 'bean', 'meat', 'protein']);
const v32Sing = w => (w.length > 3 && /s$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w);
const v32Toks = (s, item) => (item ? String(s || '').replace(/\([^)]*\)/g, ' ') : String(s || '')).toLowerCase().replace(/&/g, ' and ').replace(/(\d+)\s*(?:"|”|in\b|-inch)/g, '$1 inch ').replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean).map(v32Sing);
function v32QueryToks(q) {
  const s = ' ' + v32Toks(q).join(' ') + ' ';
  return s.replace(/ foot long /g, ' footlong ').replace(/ (12|twelve) inch /g, ' footlong ').replace(/ (six) inch /g, ' 6 inch ').replace(/ cheeseburger /g, ' cheese burger ').replace(/ hamburger /g, ' burger ').replace(/ kids /g, ' kid ').trim().split(/\s+/).filter(Boolean);
}
const v32Find = (toks, ph) => { const out = []; for (let i = 0; i + ph.length <= toks.length; i++) if (ph.every((w, j) => toks[i + j] === w)) out.push(i); return out; };
function v32Entree(c, toks) { // [build index, why] or { ask }
  const GEN = new Set(['sub']), sc = c.build.map((b, bi) => {
    const ws = v32Toks(b.name).filter(w => w !== 's' && w !== 'your' && w !== 'own' && w !== 'build'), hit = ws.filter(w => toks.includes(w));
    return { bi, real: hit.filter(w => !GEN.has(w)).length, gen: hit.some(w => GEN.has(w)), score: hit.filter(w => !GEN.has(w)).length - 0.5 * ws.filter(w => !GEN.has(w) && !toks.includes(w)).length };
  });
  let cand = sc.filter(x => x.real > 0);
  if (!cand.length) { cand = sc.filter(x => x.gen); if (cand.length > 1) return { ask: 'Which one: ' + cand.map(x => c.build[x.bi].name).join(' or ') + '?' }; } // "turkey sub": 6-inch or footlong
  if (!cand.length) return null;
  const best = Math.max.apply(null, cand.map(x => x.score)), top = cand.filter(x => x.score === best);
  return top.length === 1 ? top[0].bi : { ask: 'Which one: ' + top.map(x => c.build[x.bi].name).join(' or ') + '?' };
}
function v32Phrases(c, b) { // every way an item can be named: [{ si, ii, ph }]
  const out = [], al = V32_ALIAS[c.id] || {};
  b.steps.forEach((st, si) => {
    const tk = st.items.map(it => v32Toks(it.n, true)), common = tk.length ? tk[0].filter(w => tk.every(t => t.includes(w))) : [], lasts = tk.map(t => t[t.length - 1]), seen = new Set();
    st.items.forEach((it, ii) => {
      const t = tk[ii], add = (ph, loose) => { const k = ph.join(' '); if (!ph.length || seen.has(k) || (ph.length === 1 && (ph[0].length < 3 || (loose && V32_STOP.has(ph[0]))))) return; seen.add(k); out.push({ si, ii, ph }); };
      add(t, false); // the whole name
      const uq = t.filter(w => !common.includes(w)); if (uq.length) add(uq.concat(common.includes(t[t.length - 1]) ? [t[t.length - 1]] : []), true); // "white rice"
      if (lasts.filter(x => x === t[t.length - 1]).length === 1 && !common.includes(t[t.length - 1]) && t[t.length - 1].length >= 4) add([t[t.length - 1]], true); // "brisket"
    });
  });
  Object.keys(al).forEach(a => { const want = al[a]; let hit = null; b.steps.some((st, si) => st.items.some((it, ii) => { if ((' ' + v32Toks(it.n, true).join(' ') + ' ').includes(' ' + want + ' ')) { hit = { si, ii }; return true; } return false; })); if (hit) out.push({ si: hit.si, ii: hit.ii, ph: v32Toks(a) }); });
  return out;
}
const V32_LV = { light: 'light', extra: 'extra', double: 'double', no: 'no', without: 'no', hold: 'no' };
function v32ReadBuild(pid, c, bi, toks) {
  const b = c.build[bi], pick = {}, dbl = {}, none = {}, used = [], got = {};
  const hits = []; v32Phrases(c, b).forEach(p => v32Find(toks, p.ph).forEach(at => hits.push(Object.assign({ at, end: at + p.ph.length }, p))));
  hits.sort((x, y) => (y.end - y.at) - (x.end - x.at) || x.at - y.at);
  hits.forEach(h => {
    if (used.some(u => h.at < u[1] && u[0] < h.end)) return; used.push([h.at, h.end]);
    const q = V32_LV[toks[h.at - 1]] || (toks[h.at - 2] === 'no' && toks[h.at - 1] === 'more' ? 'no' : ''), st = b.steps[h.si];
    if (q === 'no') return; // "no sour cream"
    if (pick[h.si + ':' + h.ii]) return;
    const n = Object.keys(pick).filter(k => k.split(':')[0] === String(h.si)).length; if (st.max > 0 && n >= st.max) return;
    pick[h.si + ':' + h.ii] = st.lv && (q === 'light' || q === 'extra') ? q : 'reg'; got[h.si] = true;
    if (q === 'double' && st.double) dbl[h.si] = true;
  });
  b.steps.forEach((st, si) => { // "no rice", "no beans", "double protein": by the step's own name
    const w = v32Toks(st.name).map(v32Sing); w.forEach(x => { v32Find(toks, [x]).forEach(at => { const q = V32_LV[toks[at - 1]]; if (q === 'no') none[si] = true; if (q === 'double' && st.double) dbl[si] = true; }); });
    if (st.max === 1 && st.items.length === 1 && !none[si] && !got[si]) { pick[si + ':0'] = 'reg'; got[si] = true; } // the one bun, the one patty
    const dv = (V32_DEFAULT[c.id] || {})[st.name], di = dv ? st.items.findIndex(it => it.n === dv) : -1; if (di >= 0 && !none[si] && !got[si]) { pick[si + ':' + di] = 'reg'; got[si] = true; }
  });
  const missing = b.steps.map((st, si) => ({ st, si })).filter(x => (V32_KEY[c.id] || []).includes(x.st.name) && !got[x.si] && !none[x.si]);
  const fromUsual = [];
  if (missing.length) { // their saved usual at this chain fills what they left out
    const us = savedMeals(pid).filter(m => m.items.some(it => it.rest === c.id && it.rb)).sort((x, y) => (y.usual ? 1 : 0) - (x.usual ? 1 : 0))[0], rb = us && us.items.find(it => it.rest === c.id && it.rb).rb;
    if (rb) missing.slice().forEach(x => {
      const names = Object.keys(rb.pick || {}).filter(k => k.split('|')[0] === x.st.name), ok = names.map(k => ({ ii: x.st.items.findIndex(it => it.n === k.split('|').slice(1).join('|')), lv: rb.pick[k] })).filter(y => y.ii >= 0);
      const ub = c.build.find(y => y.name === rb.b);
      if (!ok.length && !names.length && ub && ub.steps.some(y => y.name === x.st.name)) { none[x.si] = true; fromUsual.push(x.st.name + ': none'); missing.splice(missing.indexOf(x), 1); return; }
      if (!ok.length) return;
      ok.forEach(y => { pick[x.si + ':' + y.ii] = y.lv || 'reg'; }); if ((rb.dbl || []).includes(x.st.name) && x.st.double) dbl[x.si] = true;
      fromUsual.push(x.st.name + ': ' + ok.map(y => x.st.items[y.ii].n).join(' and ')); missing.splice(missing.indexOf(x), 1);
    });
  }
  return { b, pick, dbl, missing, fromUsual };
}
function v32Ask(c, b, missing) {
  const short = (st, it) => { const t = v32Toks(it.n, true), tk = st.items.map(x => v32Toks(x.n, true)), common = tk[0].filter(w => tk.every(x => x.includes(w))), u = t.filter(w => !common.includes(w)); return (u.length ? u : t).join(' '); };
  const parts = missing.map(x => (x.st.items.length <= 4 ? x.st.name + ': ' + x.st.items.map(it => short(x.st, it)).join(' or ') + (x.st.none ? ' or none' : '') : 'Which ' + x.st.name.toLowerCase() + '?'));
  const qn = parts.join('; ');
  return 'For the ' + c.name + ' ' + b.name.toLowerCase() + ', ask them one short question: ' + qn + (/[?.]$/.test(qn) ? '' : '.') + ' Then search again with the whole order.';
}
const v32Code = { reg: 'r', light: 'l', extra: 'e' }, v32Lv = { r: 'reg', l: 'light', e: 'extra' };
function v32Build(pid, q) {
  const toks = v32QueryToks(q), cid = Object.keys(V32_CHAINS).find(id => V32_CHAINS[id].test(' ' + toks.join(' ') + ' ')), c = cid && chainOf(cid);
  if (!c || !Array.isArray(c.build) || !c.build.length) return null;
  const e = v32Entree(c, toks);
  if (e == null) { // no entrée named: only a build when they named build ingredients
    const any = c.build.some((b, bi) => { const r = v32ReadBuild(pid, c, bi, toks); return Object.keys(r.pick).some(k => (V32_KEY[c.id] || []).includes(r.b.steps[k.split(':')[0]].name)); }); // "chipotle chips" is not a build
    return any ? { kind: 'restaurant build: needs one answer', restaurant: c.name, ask: 'Ask which one: ' + c.build.map(b => b.name).join(', ') + '. Then search again with the whole order.' } : null;
  }
  if (e.ask) return { kind: 'restaurant build: needs one answer', restaurant: c.name, ask: e.ask + ' Then search again with the whole order.' };
  const r = v32ReadBuild(pid, c, e, toks);
  if (r.missing.length) return { kind: 'restaurant build: needs one answer', restaurant: c.name, name: c.name + ' ' + r.b.name, ask: v32Ask(c, r.b, r.missing) };
  const t = buildCalc(r.b, r.pick, r.dbl); if (!t.names.length) return null;
  const code = Object.keys(r.pick).map(k => k.replace(':', '.') + '.' + v32Code[r.pick[k] === true ? 'reg' : r.pick[k]]).join(',') + (Object.keys(r.dbl).length ? ':' + Object.keys(r.dbl).join('.') : '');
  const o = { ref: 'b:' + c.id + ':' + e + ':' + code, kind: 'restaurant build (official ingredient numbers' + (t.est ? '; light or extra estimated' : '') + ')', restaurant: c.name, name: c.name + ' ' + r.b.name, parts: t.parts, calories: Math.round(t.k), protein_g: Math.round(t.p * 10) / 10, carbs_g: Math.round(t.c * 10) / 10, fat_g: Math.round(t.f * 10) / 10 };
  if (r.fromUsual.length) o.from_their_usual = r.fromUsual;
  return o;
}
function v32BuildLine(ref, qty, meal, date) { // "b:chipotle:0:0.1.r,1.0.r[:0]" -> one food line, as the builder would save it
  const p = String(ref).split(':'), c = chainOf(p[1]), b = c && Array.isArray(c.build) && c.build[Number(p[2])]; if (!b) throw new Error('Unknown ref ' + ref + '. Call find_food again.');
  const pick = {}, dbl = {};
  String(p[3] || '').split(',').filter(Boolean).forEach(x => { const [si, ii, lv] = x.split('.'); const st = b.steps[Number(si)]; if (!st || !st.items[Number(ii)] || !v32Lv[lv]) throw new Error('Unknown ref ' + ref + '. Call find_food again.'); pick[Number(si) + ':' + Number(ii)] = v32Lv[lv]; });
  String(p[4] || '').split('.').filter(Boolean).forEach(si => { if (b.steps[Number(si)] && b.steps[Number(si)].double) dbl[Number(si)] = true; });
  const t = buildCalc(b, pick, dbl); if (!t.names.length) throw new Error('Unknown ref ' + ref + '.');
  const tpl = { sub: t.parts.join(' · ').slice(0, 240), rest: c.id, restName: c.name, rb: rbSaved(b, { pick, dbl }) }; if (t.est) tpl.est = true;
  return { t: 'food', calc: 'r', vals: { k: t.k, p: t.p, c: t.c, f: t.f, na: t.na }, tpl, name: c.name + ' ' + b.name, unit: b.name.toLowerCase(), src: 'Official', qty: qty || 1, meal, date };
}
const _logFindFoodV31 = logFindFood;
logFindFood = function (pid, q) { const b = v32Build(pid, q), out = _logFindFoodV31(pid, q); return b ? [b].concat(out).slice(0, 14) : out; };
const _logFoodLinesV31 = logFoodLines;
logFoodLines = async function (pid, e, date) {
  const ref = String((e && e.ref) || '');
  if (ref.split(':')[0] !== 'b') return _logFoodLinesV31(pid, e, date);
  await loadRests(); const qty = num(e.qty) > 0 ? num(e.qty) : null;
  return [v32BuildLine(ref, qty, logMeal(e.meal, date), date)];
};
