// Version 32 checks: the tab bar coming back from another app (A) and its coach setting (K), title case on buttons (T),
// the Today card not repeating the plan (C), the coach's suggestions in the morning hello or folded (O), the
// Restaurants list (R) and build-your-own chains from the coach (B). The seed is the version 26 suite's own. The coach
// is the test stub: it runs the page's own tool functions in the order a test scripts them, so these checks prove what
// the tools do, not what a real coach would write.
// Run: node tests/v32.test.js   (ML_ONLY=A runs just that section)
const fs = require('fs');
const { chromium, check, T, newPage, go, finish, fakeDb, capStub } = require('./helpers');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, local, STUB, WED, at, plus } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, STUB, WED, at, plus };')(T, fakeDb, capStub);
const REST = JSON.parse(fs.readFileSync(__dirname + '/../restaurants.json', 'utf8'));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// a visual viewport the test can move without the page hearing about it (as when the app is in the background)
const VV = '(function(){var vv={offsetTop:0,height:innerHeight,width:innerWidth,l:{},addEventListener:function(t,f){(this.l[t]=this.l[t]||[]).push(f);},removeEventListener:function(){}};window.__vv=vv;try{Object.defineProperty(window,"visualViewport",{configurable:true,get:function(){return vv;}});}catch(e){}' +
  'var vis="visible";try{Object.defineProperty(document,"visibilityState",{configurable:true,get:function(){return vis;}});Object.defineProperty(document,"hidden",{configurable:true,get:function(){return vis==="hidden";}});}catch(e){}window.__vis=function(v){vis=v;document.dispatchEvent(new Event("visibilitychange"));};})();';

(async () => {
  const browser = await chromium.launch();
  let ctx, page; const consoleErrors = [];
  const watch = p => { p.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) consoleErrors.push(m.text()); }); p.on('pageerror', e => consoleErrors.push(e.message)); };
  const open = async opts => {
    ({ ctx, page } = await newPage(browser, Object.assign({ time: at(WED) }, opts))); watch(page);
    await page.waitForFunction(() => window.MorningLaps && (window.MorningLaps.state.ready || window.MorningLaps.state.storage === 'local'));
    await page.clock.fastForward(2500);
    return page;
  };
  const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
  const section = async (tag, fn) => {
    if (only && !only.includes(tag)) return;
    try { await fn(); } catch (e) { if (process.env.ML_STACK) console.log(e.stack); check(tag + ' ran to the end', false, String(e && e.message || e).split('\n')[0]); }
    try { if (ctx) await ctx.close(); } catch (e) { /* already closed */ }
  };
  const M = (f, a) => page.evaluate(f, a);
  const send = async (text, script, reply) => {
    await M(([s, r]) => { window.__chatScript = s; window.__chatText = r || 'Done.\nMEMORY: x'; window.__chatToolOut = null; }, [script, reply || null]);
    const n0 = await M(() => (window.__chatAsked || []).length);
    const pre = (await page.$('#chatSheet')) ? '#chatSheet ' : '';
    await page.fill(pre + '#chatText', text); await page.click(pre + '#chatSend');
    await page.waitForFunction(n => (window.__chatAsked || []).length > n && window.__chatToolOut && !Object.values(window.MorningLaps.chatBusy).some(Boolean), n0);
    await page.waitForTimeout(350);
    return M(() => window.__chatToolOut);
  };
  const kvOf = p => M(x => JSON.parse(localStorage.getItem('ml.kv') || '{}')[x] || null, p);
  const foodToday = () => M(d => ((JSON.parse(localStorage.getItem('ml.kv') || '{}')['profiles/tyson/food/' + d] || {}).items || []), WED);
  const seed = extra => seedDocs(Object.assign({ tProfile: { tips: 'off', plan: 'program' }, jProfile: { tips: 'off' } }, extra || {}));
  const bar = () => M(() => { const n = document.getElementById('tabs').getBoundingClientRect(), v = window.__vv; return { bottom: Math.round(n.bottom), seen: Math.round(Math.min(innerHeight, v.offsetTop + v.height)), lift: window.MorningLaps.dock.lift, css: getComputedStyle(document.documentElement).getPropertyValue('--lift').trim(), fixes: window.MorningLaps.dock.fixes || 0 }; });
  const inView = b => b.bottom <= b.seen;

  // ---------- A: the tab bar comes back from another app ----------
  await section('A', async () => {
    await open({ me: 'tyson', init: VV + local(seed()) });
    await go(page, 'train');
    const b0 = await bar();
    check('A0 to start, the bar is on screen with no lift', inView(b0) && b0.lift === 0 && b0.bottom === 844 - 12, JSON.stringify(b0));
    // the root cause, shown: in Version 31 nothing re-measured on visibilitychange or window focus
    const evs = await M(() => { const X = window.MorningLaps; X.dock.lift = 0; document.documentElement.style.setProperty('--lift', '0px'); window.__vv.height = 600; return null; });
    // hidden, the visible area shrinks while the page hears nothing, then it comes back
    await M(() => window.__vis('hidden')); await M(() => { window.__vv.height = 600; }); await page.clock.runFor(200);
    const bh = await bar();
    check('A1 while hidden the bar is left alone (nothing measured, no fix counted)', bh.lift === 0 && bh.fixes === 0, JSON.stringify(bh));
    await M(() => window.__vis('visible'));
    const b1a = await bar();
    await page.clock.runFor(1000);
    const b1 = await bar();
    check('A2 coming back (visibilitychange) with a smaller visible area: the bar is fully visible at once and still 1 second later', inView(b1a) && inView(b1) && b1.lift === 244 && b1.bottom === 600 - 12 && b1.fixes === 0, JSON.stringify([b1a, b1]));
    // window focus alone (no visibilitychange)
    await M(() => { window.__vv.height = 520; }); await M(() => window.dispatchEvent(new Event('focus')));
    await page.clock.runFor(1000);
    const b2 = await bar();
    check('A3 window focus alone also re-measures: fully visible within 1 second', inView(b2) && b2.lift === 324, JSON.stringify(b2));
    // the once-a-second look for five seconds after coming back
    await M(() => { window.__vv.height = 844; window.__vis('hidden'); }); await page.clock.runFor(100); await M(() => window.__vis('visible')); await page.clock.runFor(2200);
    await M(() => { window.__vv.height = 640; }); await page.clock.runFor(1000);
    const b3 = await bar();
    check('A4 for 5 seconds after coming back it looks again once a second: a change 2 seconds in is caught within 1 second', inView(b3) && b3.lift === 204, JSON.stringify(b3));
    // the safety net: a stale lift that no event will ever correct
    await page.clock.runFor(6000);
    await M(() => { document.documentElement.style.setProperty('--lift', '0px'); }); // the bar drops to the frame's bottom; dock.lift still says 204, so a normal look changes nothing
    await page.clock.runFor(600);
    const s1 = await bar();
    await page.clock.runFor(1000);
    const s2 = await bar();
    check('A5 safety net: a bar below the visible bottom is left for at most a little over 1 second', !inView(s1) && s1.fixes === 0 && inView(s2) && s2.fixes === 1 && s2.css === '204px', JSON.stringify([s1, s2]));
    await page.clock.runFor(3000);
    check('A6 once fixed it stays put, and nothing else is fixed', (await bar()).fixes === 1, '');
    // Me > Tab bar position: the live Bar check line
    await go(page, 'me');
    const l1 = await M(() => (document.getElementById('barCheck') || {}).textContent || '');
    await M(() => { window.__vv.height = 700; (window.__vv.l.resize || []).forEach(f => f()); }); await page.clock.runFor(600);
    const l2 = await M(() => (document.getElementById('barCheck') || {}).textContent || '');
    check('A7 Me > Tab bar position has a live "Bar check: frame X, visible Y, lift Z" line', /^Bar check: frame 844, visible 640, lift 204(, fixed 1 time)?$/.test(l1) && /^Bar check: frame 844, visible 700, lift 144/.test(l2), JSON.stringify([l1, l2]));
    check('A8 the card says the coach can move the bar', /The coach can move it too\./.test(await M(() => document.getElementById('tabPosCard').textContent)), '');
    // the bar at the top: the safety net stays out of it
    await page.click('[data-a="tabpos"][data-v="top"]'); await M(() => { document.documentElement.style.setProperty('--lift', '0px'); window.__vv.height = 400; }); await page.clock.runFor(2500);
    check('A9 with the bar at the top the safety net does not act', (await bar()).fixes === 1, '');
  });

  // ---------- K: the coach can move the bar ----------
  await section('K', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(seed()) + STUB });
    await go(page, 'coach');
    const o1 = await send('my tab bar is cut off', [{ tool: 'change_setting', args: { setting: 'tab_bar', value: 'top' } }]);
    const card = await M(() => { const c = document.querySelectorAll('#coachChat .setcard'); return c.length ? c[c.length - 1].textContent : ''; });
    const before = await M(() => [localStorage.getItem('ml.tabpos'), document.documentElement.classList.contains('tabtop')]); // nothing saved yet
    check('K1 change_setting tab_bar shows an Apply card ("Tab bar position: Top, under the title") and changes nothing yet', o1[0].ok && /Tab bar position: Top, under the title/.test(card) && /Apply/.test(card) && before[0] === null && before[1] === false, JSON.stringify([o1, card, before]));
    await page.click('#coachChat .setcard [data-a="v31-set"]'); await page.waitForTimeout(400);
    const after = await M(() => { const n = document.getElementById('tabs'); return [window.MorningLaps.tabPos(), document.documentElement.classList.contains('tabtop'), n.previousElementSibling && n.previousElementSibling.matches('header.navbar'), document.getElementById('toast').textContent]; });
    check('K2 Apply moves the bar under the title on this phone, with Undo', after[0] === 'top' && after[1] && after[2] && /Applied: Tab bar position/.test(after[3]) && /Undo/.test(after[3]), JSON.stringify(after));
    check('K3 nothing about the bar is written to the account', !JSON.stringify(await kvOf('profiles/tyson')).includes('tabpos') && !JSON.stringify(await M(() => localStorage.getItem('ml.kv'))).includes('"tabpos'), '');
    await page.click('#toast [data-a="v31-set-undo"]'); await page.waitForTimeout(400);
    check('K4 Undo puts it back at the bottom', same(await M(() => [window.MorningLaps.tabPos(), document.documentElement.classList.contains('tabtop')]), ['bottom', false]), '');
    const o2 = await send('put the bar sideways', [{ tool: 'change_setting', args: { setting: 'tab_bar', value: 'left' } }]);
    check('K5 anything but top or bottom is refused', !!(o2[0] && o2[0].error && /top or bottom/.test(o2[0].error)), JSON.stringify(o2));
    const o3 = await send('where is that setting', [{ tool: 'show_button', args: { screen: 'setting', setting: 'tab_bar' } }]);
    check('K6 show_button can open Me > Tab bar position', !!(o3[0] && o3[0].ok), JSON.stringify(o3));
    const d = await M(() => { const enc = x => new TextEncoder().encode(x).length; return window.MorningLaps.chatTools('tyson', []).filter(x => ['change_setting', 'find_food', 'show_button'].includes(x.name)).map(x => [x.name, enc(x.description)]); });
    check('K7 the tool descriptions that grew are still under 1 KB', d.length === 3 && d.every(x => x[1] < 1024), JSON.stringify(d));
  });

  // ---------- T: title case on buttons ----------
  await section('T', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(seed()) + STUB });
    await go(page, 'train');
    const add = await M(() => { const b = document.getElementById('addBtn'), cs = getComputedStyle(b); return [b.textContent, cs.textTransform, b.className]; });
    check('T1 Train: "Add to Today" in title case, not all caps', add[0] === 'Add to Today' && add[1] === 'none', JSON.stringify(add));
    await go(page, 'fuel');
    const f = await M(() => { const r = document.getElementById('fuelRests'), s = document.querySelector('#fuelSnap .snapbtn'), rr = r.getBoundingClientRect(), sr = s ? s.getBoundingClientRect() : null; return { text: r.textContent, tt: getComputedStyle(r).textTransform, cls: r.className, h: Math.round(rr.height), sh: sr && Math.round(sr.height), sc: s && s.className, stt: s && getComputedStyle(s).textTransform, bg: getComputedStyle(r).backgroundColor, sbg: s && getComputedStyle(s).backgroundColor }; });
    check('T2 Fuel: "Restaurants" in title case, tinted (not the filled button), the same height as Snap a Meal', f.text === 'Restaurants' && f.tt === 'none' && /\btint\b/.test(f.cls) && !/primary|second/.test(f.cls) && f.h === f.sh && /primary/.test(f.sc) && f.stt === 'none' && f.bg !== f.sbg, JSON.stringify(f));
    // every button on every tab and in the main sheets
    const audit = () => M(() => Array.from(document.querySelectorAll('button, .filebtn, [role="button"], summary')).filter(b => { const r = b.getBoundingClientRect(); if (!r.width || !r.height) return false; if (b.closest('.eyebrow') || b.classList.contains('eyebrow')) return false; const t = b.textContent.trim(); if (!/[a-z]/i.test(t)) return false; const cs = getComputedStyle(b), small = x => parseFloat(getComputedStyle(x).fontSize) <= 12; /* a small label inside a button (a weekday, an eyebrow) keeps its caps */ const caps = (cs.textTransform === 'uppercase' && !small(b)) || Array.from(b.querySelectorAll('*')).some(x => !x.classList.contains('eyebrow') && x.textContent.trim() && /[a-z]/i.test(x.textContent) && getComputedStyle(x).textTransform === 'uppercase' && !x.closest('.eyebrow') && !small(x)); const literal = /\b[A-Z]{4,}\b/.test(t.replace(/\b(USDA|AMRAP|BMR)\b/g, '')); return caps || literal; }).map(b => (b.id || b.dataset.a || b.className) + ': ' + b.textContent.trim().slice(0, 30)));
    const bad = [];
    for (const tab of ['train', 'fuel', 'coach', 'me', 'program', 'compete', 'history']) { try { await go(page, tab); await page.waitForTimeout(200); (await audit()).forEach(x => bad.push(tab + ' ' + x)); } catch (e) { /* a tab this build does not have */ } }
    await go(page, 'train'); await page.click('#addBtn'); await page.waitForTimeout(300); (await audit()).forEach(x => bad.push('add sheet ' + x)); await page.click('#ov [data-a="ov-close"]'); await page.waitForTimeout(300);
    await go(page, 'fuel'); await page.click('#fuelRests'); await page.waitForSelector('#restAll .fooditem'); (await audit()).forEach(x => bad.push('restaurants ' + x)); await page.click('#ov [data-a="ov-close"]'); await page.waitForTimeout(300);
    check('T3 no button anywhere is in all caps (small eyebrow labels keep theirs)', !bad.length, JSON.stringify(bad));
    const eb = await M(() => { const e = document.querySelector('.eyebrow'); return e ? getComputedStyle(e).textTransform : null; });
    check('T4 eyebrow labels are left as they were', eb === 'uppercase', String(eb));
  });

  // ---------- C: the Today card does not repeat the plan ----------
  await section('C', async () => {
    const d = seed(); d.kv['profiles/tyson/plans/' + WED] = { v: 1, date: WED, plan: 'lift', at: plus(WED, -1) + 'T23:00:00Z' };
    await open({ me: 'tyson', init: local(d) });
    await go(page, 'train');
    const c1 = await M(() => { const t = document.getElementById('today'), f = document.getElementById('ciFold'); return { plan: !!document.getElementById('planRow'), title: (document.getElementById('planRowTitle') || {}).textContent, fold: f && f.textContent, exp: f && f.getAttribute('aria-expanded'), label: f && f.getAttribute('aria-label'), h3: !!t.querySelector('#checkin h3'), picks: t.querySelectorAll('[data-a="ci-pick"]').length, chips: t.querySelectorAll('#checkin .chip').length }; });
    check('C1 with a plan showing, the check-in is one row ("Feeling strong ›"), not the list', c1.plan && c1.fold === 'Feeling strong' && c1.exp === 'false' && /How are you feeling\? Feeling strong/.test(c1.label) && !c1.h3 && c1.picks === 0 && c1.chips === 0, JSON.stringify(c1));
    const t1 = await M(() => document.getElementById('today').textContent);
    const plannedTwice = (t1.match(/Planned/g) || []).length;
    check('C2 the plan is said once on the card', plannedTwice <= 1, String(plannedTwice) + ' ' + t1.slice(0, 200));
    await page.click('#ciFold'); await page.waitForTimeout(200);
    const c2 = await M(() => ({ h3: !!document.querySelector('#checkin h3'), picks: document.querySelectorAll('#checkin [data-a="ci-pick"]').length, fold: !!document.getElementById('ciFold') }));
    check('C3 a tap opens the other choices', c2.h3 && c2.picks >= 4 && !c2.fold, JSON.stringify(c2));
    await page.click('#checkin [data-a="ci-pick"][data-v="tired"]'); await page.waitForTimeout(200);
    check('C4 a choice from there opens its preview as before', !!(await page.$('#ciPreview')), '');
    await ctx.close();
    await open({ me: 'tyson', init: local(seed()) });
    await go(page, 'train');
    // Version 41: a plain day has one compact row (the day's workout and Start Workout, #planRow.planrow41). It is
    // not a plan, so it is not counted as one here; the check-in list must still show in full under it.
    const c5 = await M(() => ({ plan: !!document.querySelector('#planRow:not(.planrow41)'), plain: !!document.querySelector('#planRow.planrow41'), fold: !!document.getElementById('ciFold'), h3: !!document.querySelector('#checkin h3'), picks: document.querySelectorAll('#checkin [data-a="ci-pick"]').length }));
    check('C5 without a plan, the list shows as before', !c5.plan && !c5.fold && c5.h3 && c5.picks >= 4, JSON.stringify(c5));
  });

  // ---------- O: the coach's suggestions ----------
  await section('O', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(seed()) + STUB });
    await go(page, 'coach'); await page.waitForTimeout(300);
    const o1 = await M(() => ({ hello: !!document.getElementById('chatHello'), inHello: Array.from(document.querySelectorAll('#chatHello .hsug')).map(e => e.id || e.getAttribute('data-rotate')), btns: Array.from(document.querySelectorAll('#chatHello .hsug button')).map(b => b.dataset.a), card: !!document.querySelector('section.card#coach'), rows: document.querySelectorAll('.coachrow').length, lead: (document.querySelector('#chatHello .hsuglead') || {}).textContent }));
    check('O1 with the morning hello, the three suggestions are in it as one message with their buttons, nothing stacked above the chat', o1.hello && same(o1.inHello, ['deloadBanner', 'rotate-dbcurl', 'nudgeCard']) && ['deload-take', 'deload-skip', 'rotate-yes', 'rotate-no', 'nudge-yes', 'nudge-no'].every(a => o1.btns.includes(a)) && !o1.card && o1.rows === 0 && o1.lead === '3 things for you:', JSON.stringify(o1));
    await page.click('#chatHello [data-a="deload-take"]'); await page.waitForTimeout(500);
    const o2 = await M(() => ({ dl: window.MorningLaps.state.settings.deload, txt: (document.querySelector('#chatHello #deloadBanner') || {}).textContent || '' }));
    check('O2 a button in the hello works as before (Take it starts the deload)', !!o2.dl && /Deload week is on/.test(o2.txt), JSON.stringify(o2));
    await ctx.close();
    await open({ me: 'tyson', init: local(seed()) }); // no coach chat on this page: no hello
    await go(page, 'coach'); await page.waitForTimeout(300);
    const o3 = await M(() => { const s = document.getElementById('coachSum'), r = document.getElementById('deloadBanner'); return { sum: s && s.querySelector('summary').textContent.trim(), open: s && s.open, rowSeen: r ? r.checkVisibility() : null, cards: document.querySelectorAll('section.card#coach').length, h: s && Math.round(s.querySelector('summary').getBoundingClientRect().height) }; });
    check('O3 with no hello, one closed "3 suggestions ›" row', o3.sum === 'Coach 3 suggestions' && o3.open === false && o3.rowSeen === false && o3.cards === 1 && o3.h <= 52, JSON.stringify(o3));
    await page.click('#coachSum summary'); await page.waitForTimeout(200);
    const o4 = await M(() => ({ open: document.getElementById('coachSum').open, rows: Array.from(document.querySelectorAll('#coachSum .coachrow')).map(d => d.id || d.dataset.rotate) }));
    check('O4 a tap opens it to the three suggestion lines', o4.open && same(o4.rows, ['deloadBanner', 'rotate-dbcurl', 'nudgeCard']), JSON.stringify(o4));
    await go(page, 'train'); await go(page, 'coach');
    check('O5 it stays open after moving between tabs', await M(() => document.getElementById('coachSum').open), '');
  });

  // ---------- R: the Restaurants list ----------
  await section('R', async () => {
    await open({ me: 'tyson', init: local(seed()) });
    await go(page, 'fuel'); await page.click('#fuelRests'); await page.waitForSelector('#restAll .fooditem');
    const r = await M(() => { const s = document.getElementById('restsSheet'), a = document.getElementById('restNewBtn'), list = document.getElementById('restList'); return { add: a && a.querySelector('.fn').textContent, before: !!(a && list && (a.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING)), close: Array.from(s.querySelectorAll('button')).filter(b => b.textContent.trim() === 'Close').length, x: !!s.querySelector('[data-a="ov-close"]'), last: s.lastElementChild && s.lastElementChild.id }; });
    check('R1 "Add a restaurant" is a row at the top of the list', r.add === 'Add a restaurant' && r.before, JSON.stringify(r));
    check('R2 no bottom Close button (the sheet keeps its X and swipe-down)', r.close === 0 && r.x && r.last === 'restList', JSON.stringify(r));
    await page.click('#restNewBtn'); await page.waitForSelector('#restName');
    check('R3 the row opens Add a Restaurant', true, '');
  });

  // ---------- B: build-your-own chains from the coach ----------
  await section('B', async () => {
    const chip = REST.chains.find(c => c.id === 'chipotle'), bowl = chip.build.find(b => b.name === 'Burrito Bowl'), item = (step, name) => bowl.steps.find(s => s.name === step).items.find(i => i.n === name);
    const want = ['Chicken', 'Cilantro-Lime White Rice', 'Black Beans', 'Fresh Tomato Salsa'].map((n, i) => item(['Protein', 'Rice', 'Beans', 'Toppings & Salsas'][i], n)), K = Math.round(want.reduce((a, x) => a + x.k, 0)), P = Math.round(want.reduce((a, x) => a + x.p, 0) * 10) / 10;
    const half = Math.round(item('Protein', 'Chicken').k / 2 + item('Protein', 'Steak').k / 2 + item('Rice', 'Cilantro-Lime White Rice').k + item('Beans', 'Black Beans').k);
    const full = Math.round(item('Protein', 'Chicken').k + item('Protein', 'Steak').k + item('Rice', 'Cilantro-Lime White Rice').k + item('Beans', 'Black Beans').k);
    const d = seed(); await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(d) + STUB });
    await M(() => window.MorningLaps.loadRests());
    const ff = q => M(x => window.MorningLaps.logFindFood('tyson', x)[0] || null, q);
    const r1 = await ff('chipotle bowl with chicken, white rice, black beans, mild salsa');
    check('B1 "chipotle bowl with chicken, white rice, black beans, mild salsa" is built from Chipotle\'s ingredient numbers (mild salsa is Fresh Tomato Salsa)', r1 && /^b:chipotle:/.test(r1.ref) && r1.name === 'Chipotle Burrito Bowl' && same(r1.parts.slice().sort(), want.map(x => x.n).sort()) && r1.calories === K && r1.protein_g === P, JSON.stringify([r1, K, P]));
    await go(page, 'coach');
    const out = await send('chipotle bowl with chicken, white rice, black beans, mild salsa for lunch', [{ tool: 'find_food', args: { query: 'chipotle bowl with chicken, white rice, black beans, mild salsa' } }, { tool: 'log_it', args: { entries: [{ type: 'food', ref: r1.ref, qty: 1, meal: 'l' }] } }]);
    const items = await foodToday(), it = items.find(x => x.rest === 'chipotle');
    check('B2 logged through the coach (mocked): one Chipotle Burrito Bowl with the right ingredient total, saved the way the builder saves it', !!it && it.name === 'Chipotle Burrito Bowl' && Math.round(it.n[0]) === K && Math.round(it.n[1] * 10) / 10 === P && it.src === 'Official' && it.meal === 'l' && it.rb && it.rb.b === 'Burrito Bowl' && Object.keys(it.rb.pick).length === 4 && /Fresh Tomato Salsa/.test(it.sub), JSON.stringify([out, it]));
    check('B3 the find_food answer had the build first', !!(out[0] && out[0].results && out[0].results[0].ref === r1.ref), JSON.stringify(out[0]).slice(0, 300));
    const r4 = await ff('chipotle bowl chicken steak white rice black beans'), r5 = await ff('chipotle bowl double chicken steak white rice black beans');
    check('B4 two proteins are half portions of each, unless Double', r4 && r4.calories === half && r5 && r5.calories === full && /:0$/.test(r5.ref), JSON.stringify([r4 && r4.calories, half, r5 && r5.calories, full]));
    const r6 = await ff('chipotle chicken bowl');
    check('B5 rice and beans missing, no usual: it asks one short question instead of guessing', r6 && !r6.ref && /ask them one short question: Rice: white or brown or none; Beans: black or pinto or none\./.test(r6.ask), JSON.stringify(r6));
    const r7 = await ff('chipotle bowl chicken white rice no beans');
    check('B6 "no beans" counts as an answer', r7 && /^b:chipotle:/.test(r7.ref) && !r7.parts.some(p => /Beans/.test(p)), JSON.stringify(r7));
    const r8 = await M(() => window.MorningLaps.logFindFood('tyson', 'chipotle chips').map(x => x.ref || ''));
    check('B7 a plain menu item is still a plain menu item (no build, the menu\'s chips are there)', !r8.some(x => /^b:/.test(x)) && r8.some(x => /^m:chipotle:/.test(x)), JSON.stringify(r8));
    const smoke = [];
    for (const q of ['qdoba burrito bowl chicken cilantro rice black beans queso', 'subway footlong turkey italian bread provolone lettuce mayo', 'penn station regular sub chicken provolone mayo', 'five guys bacon cheeseburger ketchup']) { const r = await ff(q); smoke.push([q.split(' ')[0], r && r.ref ? r.ref.split(':')[1] : null, r && r.calories]); }
    check('B8 Qdoba, Subway, Penn Station and Five Guys build the same way', smoke.every(x => x[1] && x[2] > 0), JSON.stringify(smoke));
    const r9 = await ff('subway turkey sub');
    check('B9 a sub with no size asks 6-inch or footlong', r9 && /Which one: Sub, 6-inch or Sub, footlong\?/.test(r9.ask), JSON.stringify(r9));
    await ctx.close();
    // their saved usual fills what they left out
    const d2 = seed(); d2.kv['profiles/tyson/meals/u1'] = { v: 1, name: 'My usual Chipotle', usual: true, rest: 'chipotle', createdAt: '2026-11-20T18:00:00Z', items: [{ id: 'i1', name: 'Chipotle Burrito Bowl', qty: 1, unit: 'burrito bowl', src: 'Official', rest: 'chipotle', restName: 'Chipotle', n: [600, 40], rb: { b: 'Burrito Bowl', pick: { 'Protein|Steak': 'reg', 'Rice|Cilantro-Lime Brown Rice': 'reg', 'Beans|Pinto Beans': 'reg' }, dbl: [] } }] };
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(d2) + STUB });
    await M(() => window.MorningLaps.loadRests());
    const u = await M(() => window.MorningLaps.logFindFood('tyson', 'chipotle chicken bowl')[0] || null);
    const uk = Math.round(item('Protein', 'Chicken').k + item('Rice', 'Cilantro-Lime Brown Rice').k + item('Beans', 'Pinto Beans').k);
    check('B10 with a saved usual at Chipotle, the missing rice and beans come from it (the chicken they named stays)', u && /^b:chipotle:/.test(u.ref) && same(u.parts.slice().sort(), ['Chicken', 'Cilantro-Lime Brown Rice', 'Pinto Beans']) && u.calories === uk && same(u.from_their_usual, ['Rice: Cilantro-Lime Brown Rice', 'Beans: Pinto Beans']), JSON.stringify([u, uk]));
    await go(page, 'coach');
    const bad = await send('log it', [{ tool: 'log_it', args: { entries: [{ type: 'food', ref: 'b:chipotle:0:9.9.r', qty: 1, meal: 'l' }] } }]);
    check('B11 a made-up build ref is refused, nothing logged', !!(bad[0] && bad[0].error && /Unknown ref/.test(bad[0].error)) && !(await foodToday()).some(x => x.rest === 'chipotle'), JSON.stringify(bad));
  });

  check('no page errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  await browser.close();
  finish('v32');
})();
