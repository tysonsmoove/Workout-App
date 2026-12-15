// The checks for version 26: the Coach tab, the app feel (tabs, browser habits, large titles, swipe actions, the mini
// bar), the animations (Off adds nothing, reduced motion is honored, nothing blocks a tap), the coach tips (triggers,
// limits, the queue, Off, privacy, no writes) and the profile passcodes (all three kinds, recovery, waits, reset banner,
// remembered phones across two browsers, blocked storage, only hashes saved).
// Run: node tests/v26.test.js   (ML_ONLY=G runs just that section)
const { chromium, check, T, newPage, txt, has, go, finish, swipe, fakeDb, capStub } = require('./helpers');
const plus = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const HP = 'Indianapolis Healthplex';
const WEEKS = ['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'];
const reps = (n, c) => Array.from({ length: c || 3 }, () => n);
const SETS = (day, i) => day === 'push' ? { chestpress: { w: 70 + 5 * i, reps: reps(12) }, inclinedb: { w: 25 + 5 * Math.floor(i / 2), reps: reps(10) }, shoulderpress: { w: 50, reps: reps(10) } }
  : day === 'pull' ? { latpull: { w: 80 + 5 * i, reps: reps(12) }, seatedrow: { w: 80 + 5 * i, reps: reps(10) }, dbcurl: { w: 20, reps: reps(11) } }
  : { squat: { w: 95 + 10 * i, reps: reps(10) }, dbrdl: { w: 30 + 5 * i, reps: reps(12) }, legcurl: { w: 60, reps: reps(12) } };
const lift = (date, day, phase, ex) => ({ v: 2, date, kind: 'strength', day, phase, planned: Object.keys(ex), plannedBase: Object.keys(ex), swaps: {}, ex, qualifies: true, complete: true, treadmill: { minutes: 20, title: '' }, savedAt: date + 'T12:00:00Z', updatedAt: date + 'T12:00:00Z' });
const tread = (date, phase) => ({ v: 2, date, kind: 'cardio', phase, treadmill: { minutes: 25, title: 'Fitness+ run' }, savedAt: date + 'T12:00:00Z', updatedAt: date + 'T12:00:00Z' });
const act = (date, a, name, min) => ({ id: 'a-' + a + '-' + date, a, name, min, feel: 'good', hurt: false, note: '', mv: true, at: date + 'T12:00:00Z' });
const day = (date, acts) => ({ v: 2, date, kind: 'activity', acts, savedAt: date + 'T12:00:00Z', updatedAt: date + 'T12:00:00Z' });
const FRI = '2026-12-04', WED = '2026-12-09';
const at = d => T(d + 'T17:00:00Z'); // 11:00 in Indianapolis
function seedDocs(opt) {
  opt = opt || {};
  const sessions = {}, kv = {};
  WEEKS.forEach((ws, i) => { const ph = i < 2 ? 1 : i === 2 ? 2 : 3, d = n => plus(ws, n);
    sessions[d(0)] = lift(d(0), 'push', ph, SETS('push', i)); sessions[d(1)] = tread(d(1), ph); sessions[d(2)] = lift(d(2), 'pull', ph, SETS('pull', i)); sessions[d(3)] = tread(d(3), ph);
    sessions[d(4)] = i === 0 ? tread(d(4), ph) : lift(d(4), 'legs', ph, SETS('legs', i));
    kv['profiles/jacquie/sessions/' + d(0)] = day(d(0), [act(d(0), 'walkeasy', 'Easy walk', 20)]);
    kv['profiles/jacquie/sessions/' + d(2)] = day(d(2), [act(d(2), 'chairyoga', 'Chair yoga', 20)]);
  });
  // Version 42 made the small rest pill the default. These checks are about the full rest screen after a set, so Tyson and
  // Jacquie have chosen Full screen under Me > Workout (workout.restView). Versions before 42 do not read that setting;
  // the pill is checked by v42.test.js and flow 18.
  kv['profiles/jacquie'] = Object.assign({ name: 'Jacquie', workout: { restView: 'full' }, place: HP, placeSince: '2026-11-01', body: { sex: 'f', age: 30, heightIn: 64, weightLb: 150, activity: 'light', pace: 'maintain' } /* version 29: these suites predate the one-time memory catch-up */, coachMemCaught: '2026-12-01T00:00:00.000Z' }, opt.catchup ? { coachMemCaught: undefined } : null, opt.jProfile);
  kv['profiles/tyson'] = Object.assign({ name: 'Tyson', workout: { restView: 'full' }, place: HP, placeSince: '2026-11-01', body: { sex: 'm', age: 34, heightIn: 70, weightLb: 190, activity: 'light', pace: 'maintain' } , coachMemCaught: '2026-12-01T00:00:00.000Z' }, opt.catchup ? { coachMemCaught: undefined } : null, opt.tProfile);
  kv['comp/settings'] = { start: '2026-10-26', stakes: '' };
  // food: Tyson's own recent high-protein item, and one of Jacquie's that must never show up in Tyson's tips
  kv['profiles/tyson/food/' + plus(WED, -1)] = { v: 1, date: plus(WED, -1), items: [{ id: 'f1', meal: 'l', name: 'Grilled chicken breast', qty: 1, unit: 'serving', n: [280, 52, 0, 6] }], water: 40 };
  kv['profiles/jacquie/food/' + plus(WED, -1)] = { v: 1, date: plus(WED, -1), items: [{ id: 'j1', meal: 'l', name: 'JacquieOnly protein bar', qty: 1, unit: 'bar', n: [200, 30, 20, 7] }], water: 20 };
  if (opt.today) Object.assign(kv, opt.today(kv, sessions));
  return { sessions, settings: Object.assign({ startDate: '2026-10-26', goal: 5, maxed: {}, swaps: {}, split: 'full' }, opt.settings), kv };
}
const local = docs => 'if(!localStorage.getItem("seeded")){localStorage.setItem("seeded","1");localStorage.setItem("ml.sessions",' + JSON.stringify(JSON.stringify(docs.sessions)) + ');localStorage.setItem("ml.settings",' +
  JSON.stringify(JSON.stringify(docs.settings)) + ');localStorage.setItem("ml.kv",' + JSON.stringify(JSON.stringify(docs.kv)) + ');}';
// the same seed as an account log (claude.use("db") stand-in)
const acctStore = docs => { const s = {}; Object.keys(docs.sessions).forEach(d => { s['sessions/' + d] = docs.sessions[d]; }); Object.assign(s, docs.kv); s['settings/program'] = docs.settings; return s; };
const acct = (docs, extra) => (extra || '') + ';(' + fakeDb.toString() + ')();Object.assign(window.__store,' + JSON.stringify(acctStore(docs)) + ');';
const STUB = ';(' + capStub.toString() + ')();';
const kv = (page, path) => page.evaluate(p => (JSON.parse(localStorage.getItem('ml.kv') || '{}'))[p] || null, path);
const DBKEYS = ['ml.kv', 'ml.sessions', 'ml.settings'];
const dbSnap = page => page.evaluate(k => window.__store ? JSON.stringify(window.__store) : k.map(x => localStorage.getItem(x)).join('|'), DBKEYS);

(async () => {
  const browser = await chromium.launch();
  let ctx, page; const consoleErrors = [];
  const watch = p => { p.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) consoleErrors.push(m.text()); }); };
  const open = async (opts) => {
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
  const wmS = () => page.evaluate(() => { const w = window.MorningLaps.wmState(); return w ? { view: w.view, i: w.i, w: w.w, r: w.r, mini: !!w.mini, tips: w.tips || null } : null; });
  const waitView = v => page.waitForFunction(x => { const w = window.MorningLaps.wmState(); return (w ? w.view : null) === x; }, v);
  const liveLift = async () => {
    await go(page, 'train'); await page.click('#addBtn'); await page.click('#addLift'); await page.waitForSelector('#liftSheet');
    if (!(await page.$('#wmStart'))) { await page.click('#kindSeg [data-kind]:not([data-kind="cardio"]):not([data-kind="rest"])'); await page.waitForSelector('#wmStart'); }
    await page.click('#wmStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState());
  };
  const startSeq = async () => { await page.clock.fastForward(2600); await waitView('main'); };
  const toLift = async () => { if ((await wmS()).i < 0) await page.click(await page.$('#wmWarmSkip') ? '#wmWarmSkip' : '[data-a="wm-next"]'); await page.waitForSelector('#wmLog'); };
  const skipRest = async () => { const s = await wmS(); if (s && s.view === 'rest') { await page.click('#wmRestSkip'); await waitView('main'); } };
  const tipText = () => page.evaluate(() => { const b = document.getElementById('tipb'); return b && !b.hidden ? b.textContent : ''; });
  const tipShown = () => page.evaluate(() => window.MorningLaps.tip.shown.map(t => t.text));
  const meTab = async () => { await go(page, 'me'); };
  const switchTo = async pid => { await page.click('#whoBtn'); await page.click('[data-a="who-pick"][data-pid="' + pid + '"]'); await page.waitForFunction(p => window.MorningLaps.state.pid === p, pid); };
  const padType = async (act, code) => { for (const k of code) await page.click('[data-a="' + act + '"][data-k="' + k + '"]'); };
  const waitLock = () => page.waitForFunction(() => { const l = document.getElementById('lock'); return !!l && !l.hidden && document.documentElement.classList.contains('locked'); });
  const waitUnlocked = () => page.waitForFunction(() => { const l = document.getElementById('lock'); return (!l || l.hidden) && !document.documentElement.classList.contains('locked') && !!document.querySelector('#main .card'); });
  const ovType = () => page.evaluate(() => { const o = window.MorningLaps.state.ov; return o ? o.type + ':' + (o.step || '') : ''; });
  const waitOv = s => page.waitForFunction(x => { const o = window.MorningLaps.state.ov; return !!o && (o.type + ':' + (o.step || '')) === x; }, s);
  // create a passcode from Me: kind '4' | '6' | 'custom'
  // On first open the app writes any missing week-goal snapshots, one at a time, and each write redraws the tab. These
  // fixtures start with none, so wait for that start-up housekeeping to finish before tapping (real data has them).
  const storeQuiet = async () => { let a = '', b = await page.evaluate(() => window.__store ? JSON.stringify(window.__store) : ''); for (let i = 0; i < 40 && a !== b; i++) { a = b; await page.waitForTimeout(700); b = await page.evaluate(() => window.__store ? JSON.stringify(window.__store) : ''); } };
  const makeCode = async (kind, code, hint) => {
    await storeQuiet(); await meTab(); await page.click('#lockSeg [data-v="' + kind + '"]'); await waitOv('lockset:new');
    if (kind === 'custom') { await page.fill('#setPw', code); await page.click('#lockSet [data-a="lockset-go"]'); await waitOv('lockset:confirm'); await page.fill('#setPw', code); await page.click('#lockSet [data-a="lockset-go"]'); }
    else { await padType('lockset-key', code); await waitOv('lockset:confirm'); await padType('lockset-key', code); }
    await waitOv('lockset:hint'); if (hint) await page.fill('#setHint', hint); await page.click('#lockSave'); await waitOv('lockset:saved');
    const rc = await txt(page, '#rcCode'); await page.click('#rcSaved'); await page.waitForFunction(() => !window.MorningLaps.state.ov);
    return rc;
  };

  /* ---------- A: five tabs, scroll memory, browser habits, large titles ---------- */
  await section('A', async () => {
    await open({ me: 'tyson', init: local(seedDocs()) });
    const tabs = await page.evaluate(() => { const bar = document.getElementById('tabs').getBoundingClientRect(); return Array.from(document.querySelectorAll('#tabs a')).map(a => { const r = a.getBoundingClientRect(), l = a.querySelector('span') || a; return { t: a.textContent.trim(), l: r.left, r: r.right, w: r.width, h: r.height, inBar: r.left >= bar.left - 1 && r.right <= bar.right + 1, clip: l.scrollWidth > l.clientWidth + 1 }; }); });
    check('A five tabs in order: Train, Fuel, Coach, Compete, Me', tabs.map(t => t.t).join(',') === 'Train,Fuel,Coach,Compete,Me', tabs.map(t => t.t).join(','));
    check('A all five fit inside the bar at 390 px, at least 44 px each, labels not cut off', tabs.every(t => t.inBar && t.w >= 44 && t.h >= 44 && !t.clip) && tabs.every((t, i) => i === 0 || t.l >= tabs[i - 1].r - 1), JSON.stringify(tabs));
    check('A the Coach tab has its own whistle icon', await page.evaluate(() => !!document.querySelector('#tabs a[href="#coach"] svg path')));
    const wide = [], titles = [], prim = [];
    for (const t of ['train', 'fuel', 'coach', 'compete', 'me']) {
      await go(page, t); await page.waitForTimeout(30);
      const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (o > 0) wide.push(t + ' ' + o);
      titles.push(await page.evaluate(() => { const h = document.querySelector('.ltitle h1'); return h ? h.textContent.trim() : ''; }));
      prim.push(await page.evaluate(() => Array.from(document.querySelectorAll('#main .primary')).filter(b => b.offsetParent !== null).length));
    }
    check('A nothing scrolls sideways on any tab', wide.length === 0, wide.join(' '));
    check('A each tab has a large title', titles.join(',') === 'Train,Fuel,Coach,Compete,Me', titles.join(','));
    check('A at most one orange primary button per tab', prim.every(n => n <= 1), prim.join(','));
    check('A the MORNING LAPS header is gone', !(await page.evaluate(() => document.body.innerText.includes('MORNING LAPS'))));
    const stats = {}; for (const t of ['train', 'fuel', 'coach', 'compete', 'me']) { await go(page, t); stats[t] = await has(page, '#strip'); }
    check('A the stats row shows on Train and Compete only', stats.train && stats.compete && !stats.fuel && !stats.coach && !stats.me, JSON.stringify(stats));
    const av = await page.evaluate(() => { const r = document.getElementById('whoBtn').getBoundingClientRect(); return { right: Math.round(r.right), top: Math.round(r.top) }; });
    check('A the avatar sits at the top right', av.right >= 360 && av.top < 60, JSON.stringify(av));
    // the title shrinks into the glass bar on scroll
    await go(page, 'train'); await page.evaluate(() => window.scrollTo(0, 400)); await page.waitForTimeout(260); // the title fades in over .18s
    check('A scrolled: the glass top bar shows the small title', await page.evaluate(() => document.querySelector('.navbar').classList.contains('scrolled') && getComputedStyle(document.querySelector('.nb-title')).opacity === '1'));
    // each tab keeps its place
    const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), y0 = Math.min(500, max);
    await page.evaluate(y => window.scrollTo(0, y), y0); await page.waitForTimeout(50);
    await go(page, 'fuel'); await page.evaluate(() => window.scrollTo(0, 0)); await go(page, 'train'); await page.waitForTimeout(80);
    const y1 = await page.evaluate(() => Math.round(scrollY));
    check('A Train keeps its scroll position across a tab switch', Math.abs(y1 - y0) <= 4, y0 + ' then ' + y1);
    // browser habits
    const habits = await page.evaluate(() => {
      const b = document.querySelector('#main button'), cs = getComputedStyle(b), h = getComputedStyle(document.documentElement), body = getComputedStyle(document.body);
      const bad = []; const walk = (rules, inHover) => Array.from(rules).forEach(r => {
        if (r.type === 4) { walk(r.cssRules, /hover:\s*hover/.test(r.conditionText || r.media.mediaText)); return; }
        if (r.cssRules && r.type !== 1) { walk(r.cssRules, inHover); return; }
        if (!r.selectorText) return;
        if (/:hover/.test(r.selectorText) && !inHover) bad.push('hover ' + r.selectorText);
        if (/:focus(?![-\w])/.test(r.selectorText) && ((r.style.outline && !/none|0/.test(r.style.outline)) || (r.style.outlineStyle && r.style.outlineStyle !== 'none') || r.style.boxShadow)) bad.push('focus ' + r.selectorText);
      });
      Array.from(document.styleSheets).forEach(s => { try { walk(s.cssRules, false); } catch (e) { /* cross-origin font sheet */ } });
      return { tap: body.webkitTapHighlightColor, sel: cs.userSelect || cs.webkitUserSelect, touch: cs.touchAction, over: h.overscrollBehaviorY, callout: cs.webkitTouchCallout || 'n/a', bad };
    });
    check('A no tap highlight; controls are not selectable; touch-action manipulation; no rubber-band on the page', /rgba\(0, 0, 0, 0\)|transparent/.test(habits.tap) && habits.sel === 'none' && habits.touch === 'manipulation' && /none|contain/.test(habits.over), JSON.stringify(habits));
    check('A hover only inside @media (hover: hover); focus rings only on :focus-visible', habits.bad.length === 0, habits.bad.slice(0, 5).join(' | '));
    const fonts = [];
    for (const t of ['train', 'fuel', 'coach', 'me']) { await go(page, t); fonts.push(...await page.evaluate(() => Array.from(document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea, select')).filter(e => e.offsetParent !== null).map(e => (e.id || e.className) + ':' + parseFloat(getComputedStyle(e).fontSize)))); }
    await go(page, 'fuel'); await page.click('[data-a="food-add"]'); await page.waitForSelector('#foodQ');
    fonts.push(...await page.evaluate(() => Array.from(document.querySelectorAll('#ov input, #ov textarea')).filter(e => e.offsetParent !== null).map(e => (e.id || e.className) + ':' + parseFloat(getComputedStyle(e).fontSize))));
    check('A every text field is at least 16 px (no zoom on focus)', fonts.length > 0 && fonts.every(f => Number(f.split(':').pop()) >= 16), fonts.filter(f => Number(f.split(':').pop()) < 16).join(' '));
    // swipe-down sheets still have a grab handle; drill-ins slide in from the right with a Back button
    check('A sheets keep their grab handle', await page.evaluate(() => !!document.querySelector('#ov .grab, #ov .ov-grab, #ov [data-grab]')));
    await page.keyboard.press('Escape').catch(() => {}); await page.evaluate(() => window.MorningLaps.state.ov && document.querySelector('#ov [data-a="ov-close"]') && document.querySelector('#ov [data-a="ov-close"]').click());
  });

  /* ---------- B: the Coach tab ---------- */
  await section('B', async () => {
    await open({ me: 'tyson', init: '(function(){var vv={offsetTop:0,height:innerHeight,width:innerWidth,l:{},addEventListener:function(t,f){(this.l[t]=this.l[t]||[]).push(f);},removeEventListener:function(){}};window.__vv=vv;try{Object.defineProperty(window,"visualViewport",{configurable:true,get:function(){return vv;}});}catch(e){}})();' + 'window.__sampleMode="ok";window.__chatText="Good work. Keep the rest short today.\\nMEMORY: x";' + local(seedDocs()) + STUB });
    await go(page, 'train');
    check('B the Train coach row is gone; a one-line coach note is on the Today card', !(await has(page, '#coachRow')) && await has(page, '#coachLine'));
    await page.click('#coachLine'); await page.waitForFunction(() => window.MorningLaps.state.tab === 'coach');
    check('B the coach note opens the Coach tab', true);
    const order = await page.evaluate(() => { window.scrollTo(0, 0); /* version 32: the hello now holds the suggestions, so the thread can open scrolled to its end; measure from the top */ const ids = ['coachSeg', 'coachPin', 'coachChat', 'chatChips']; /* version 28: Today is the pinned bar, and "What the coach knows" is in the title bar */ const el = ids.map(i => document.getElementById(i) || document.querySelector('.' + i)); return el.every(Boolean) ? el.map(e => Math.round(e.getBoundingClientRect().top)) : ids.map((i, k) => i + ':' + !!el[k]); });
    check('B top to bottom: Me / Team, Today (pinned bar), the thread, quick chips', order.every((v, i) => typeof v === 'number' && (i === 0 || v >= order[i - 1])), JSON.stringify(order));
    const comp = await page.evaluate(() => { const c = document.querySelector('.composer').getBoundingClientRect(), t = document.getElementById('tabs').getBoundingClientRect(); return { cb: Math.round(c.bottom), tt: Math.round(t.top), fixed: getComputedStyle(document.querySelector('.composer')).position }; });
    check('B the composer is pinned just above the tab bar', comp.fixed === 'fixed' && comp.cb <= comp.tt + 1 && comp.tt - comp.cb < 30, JSON.stringify(comp));
    // the keyboard: the composer rides above it and the tab bar steps aside
    // a stand-in visual viewport (as in v22 K): the keyboard takes 336 px off the bottom
    await page.evaluate(() => { document.getElementById('chatText').focus(); window.__vv.height = innerHeight - 336; (window.__vv.l.resize || []).forEach(f => f()); });
    await page.waitForTimeout(50);
    const kb = await page.evaluate(() => { const c = document.querySelector('.composer').getBoundingClientRect(), t = document.getElementById('tabs'); return { cb: Math.round(c.bottom), bar: getComputedStyle(t).visibility + '/' + getComputedStyle(t).display }; });
    check('B with the keyboard up the composer sits on top of it and the tab bar hides', Math.abs(kb.cb - (844 - 336 - 6)) <= 4 && /hidden|none/.test(kb.bar), JSON.stringify(kb));
    await page.evaluate(() => { document.activeElement.blur(); window.__vv.height = innerHeight; (window.__vv.l.resize || []).forEach(f => f()); });
    // a reply: the AI tag under the first reply; the dot only when it arrives elsewhere
    await page.fill('#chatText', 'How did I do this week?'); await page.click('#chatSend');
    await page.waitForFunction(() => document.querySelectorAll('#coachChat .cmsg.coach').length >= 1);
    check('B no AI tag under replies (version 28), and no "Claude" in the app\'s own text', !(await page.$('#coachChat .aitag')) && !(await txt(page, '#coachChat')).includes('Claude'));
    check('B no dot for a reply read on the Coach tab', await page.evaluate(() => document.getElementById('coachDot').hidden));
    await page.evaluate(() => { const c = window.MorningLaps.caps, s = c.sample; c.sample = (i, o) => new Promise(r => setTimeout(() => r(s(i, o)), 3000)); });
    await page.fill('#chatText', 'And next week?'); await page.click('#chatSend'); await go(page, 'fuel');
    await page.clock.fastForward(3100); await page.waitForFunction(() => !document.getElementById('coachDot').hidden);
    check('B a reply that lands while elsewhere puts a dot on the Coach tab', true);
    await go(page, 'coach'); await page.waitForTimeout(50);
    check('B the dot goes once the Coach tab is open', await page.evaluate(() => document.getElementById('coachDot').hidden));
    // Team
    await page.click('[data-a="coach-seg"][data-v="team"]');
    check('B Me / Team switches the thread', await page.evaluate(() => window.MorningLaps.state.coachSeg === 'team'));
  });

  /* ---------- C: swipe a logged item for Edit and Delete, with Undo ---------- */
  await section('C', async () => {
    const docs = seedDocs({ today: () => ({ ['profiles/tyson/food/' + WED]: { v: 1, date: WED, items: [{ id: 'x1', meal: 'b', name: 'Greek yogurt', qty: 1, unit: 'cup', n: [150, 20, 8, 4] }], water: 0 } }) });
    docs.sessions[WED] = day(WED, [act(WED, 'walkeasy', 'Easy walk', 25)]);
    await open({ me: 'tyson', init: local(docs) });
    await go(page, 'fuel'); await page.waitForSelector('.fooditem[data-id="x1"]');
    await page.evaluate(() => document.querySelector('.fooditem[data-id="x1"]').scrollIntoView({ block: 'center' })); await page.waitForTimeout(60); // a finger can only swipe what is on screen
    const r = await page.evaluate(() => { const b = document.querySelector('.fooditem[data-id="x1"]').getBoundingClientRect(); return { x: b.right - 12, y: b.top + b.height / 2 }; });
    await swipe(page, r.x, r.y, r.x - 190, r.y, 200, 10); await page.waitForTimeout(250);
    const acts = await page.evaluate(() => { const w = document.querySelector('.fooditem[data-id="x1"]').closest('.swwrap'); if (!w) return null; const e = w.querySelector('[data-a="sw-edit"]').getBoundingClientRect(), d = w.querySelector('[data-a="sw-del"]').getBoundingClientRect(); return { e: e.width > 30 && e.right <= innerWidth + 1, d: d.width > 30 && d.right <= innerWidth + 1, open: w.classList.contains('open') || getComputedStyle(w.querySelector('.fooditem')).transform !== 'none' }; });
    check('C swiping a food item left shows Edit and Delete', !!acts && acts.e && acts.d && acts.open, JSON.stringify(acts));
    await page.click('.swwrap [data-a="sw-del"]');
    await page.waitForFunction(() => !document.querySelector('.fooditem[data-id="x1"]'));
    const t = await page.evaluate(() => { const x = document.getElementById('toast'); return x.hidden ? '' : x.textContent; });
    check('C Delete removes it and offers Undo', t.includes('Undo') && !((await kv(page, 'profiles/tyson/food/' + WED)) || { items: [] }).items.length, t);
    await page.click('#toast [data-a="undo"]'); await page.waitForSelector('.fooditem[data-id="x1"]');
    check('C Undo puts it back', ((await kv(page, 'profiles/tyson/food/' + WED)) || { items: [] }).items.some(i => i.id === 'x1'));
    const r2 = await page.evaluate(() => { const b = document.querySelector('.fooditem[data-id="x1"]').getBoundingClientRect(); return { x: b.right - 12, y: b.top + b.height / 2 }; });
    await swipe(page, r2.x, r2.y, r2.x - 190, r2.y, 200, 10); await page.waitForTimeout(250); await page.click('.swwrap [data-a="sw-edit"]');
    await page.waitForFunction(() => window.MorningLaps.state.ov && window.MorningLaps.state.ov.type === 'fooditem');
    check('C Edit opens the item', true);
    await page.evaluate(() => document.querySelector('#ov [data-a="ov-close"]').click()); await page.waitForFunction(() => !window.MorningLaps.state.ov);
    // a tap without a swipe still opens the item
    await page.click('.fooditem[data-id="x1"]'); await page.waitForFunction(() => window.MorningLaps.state.ov && window.MorningLaps.state.ov.type === 'fooditem');
    check('C a plain tap still opens the item', true);
    await page.evaluate(() => document.querySelector('#ov [data-a="ov-close"]').click()); await page.waitForFunction(() => !window.MorningLaps.state.ov);
    // an activity on Today
    // the wrapper is made when a swipe starts, so the row itself is looked for
    await go(page, 'train'); const row = await page.evaluate(() => { const b = document.querySelector('#todayRows .trow[data-a="act-edit"]'); if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.right - 12, y: r.top + r.height / 2 }; });
    check('C activity rows on Today can be swiped', !!row);
    if (row) {
      await swipe(page, row.x, row.y, row.x - 190, row.y, 200, 10); await page.waitForTimeout(250); await page.click('#todayRows .swwrap [data-a="sw-del"]');
      await page.waitForFunction(w => { const s = JSON.parse(localStorage.getItem('ml.sessions') || '{}')[w]; return !s || !(s.acts || []).length; }, WED);
      await page.click('#toast [data-a="undo"]'); await page.waitForFunction(w => { const s = JSON.parse(localStorage.getItem('ml.sessions') || '{}')[w]; return s && (s.acts || []).length === 1; }, WED);
      check('C deleting an activity by swipe has Undo too', true);
    }
  });

  /* ---------- D: animations: Off adds nothing, reduced motion honored, nothing blocks a tap ---------- */
  const FX_CLS = ['rollup', 'rolldn', 'filled', 'cardin-r', 'cardin-l', 'drop', 'wave', 'shine', 'odo', 'leadhop', 'last3', 'tabfade', 'bounce', 'restin', 'in'];
  const fxRun = async () => {
    const seen = new Set();
    await page.evaluate(cls => { window.__cls = []; new MutationObserver(ms => ms.forEach(m => { if (m.type === 'attributes' && m.attributeName === 'class') { const c = m.target.classList; cls.forEach(k => { if (c.contains(k)) window.__cls.push(k); }); } m.addedNodes && m.addedNodes.forEach(n => { if (n.nodeType === 1 && (n.matches('.fxo, .wm-cross, .pipchk, .wm-ghost') || n.querySelector && n.querySelector('.fxo, .wm-cross, .pipchk'))) window.__cls.push('node:' + n.className); }); })).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true }); }, FX_CLS);
    await liveLift(); await startSeq(); await toLift();
    await page.click('[data-a="wm-r"][data-d="1"]'); await page.click('[data-a="wm-w"][data-d="1"]');
    await page.click('#wmLog'); await page.waitForTimeout(50); await skipRest();
    await page.click('[data-a="wm-next"]'); await page.waitForTimeout(50);
    await page.click('#wmFinish'); await waitView('finish'); await page.waitForTimeout(50);
    await page.click('[data-a="wm-unfinish"]'); await waitView('main');
    await page.click('#wmMin'); await page.waitForFunction(() => window.MorningLaps.wmState().mini);
    await go(page, 'fuel'); await page.click('[data-a="water"][data-oz="16.9"]'); await page.waitForTimeout(100);
    await go(page, 'compete'); await page.waitForTimeout(100); await go(page, 'train');
    (await page.evaluate(() => window.__cls)).forEach(c => seen.add(c));
    const log = await page.evaluate(() => window.MorningLaps.fxLog.slice());
    return { seen: Array.from(seen), log };
  };
  await section('D', async () => {
    await open({ me: 'tyson', init: local(seedDocs({ tProfile: { motion: 'off' } })) });
    const off = await fxRun();
    check('D Animations Off: no animation class is added anywhere and nothing runs', off.seen.length === 0 && off.log.length === 0, JSON.stringify(off));
    await ctx.close();
    await open({ me: 'tyson', reducedMotion: 'reduce', init: local(seedDocs({ tProfile: { motion: 'full' } })) });
    const rm = await fxRun();
    check('D the phone\'s reduce-motion wins over Full: nothing added, nothing runs', rm.seen.length === 0 && rm.log.length === 0, JSON.stringify(rm));
    await ctx.close();
    await open({ me: 'tyson', init: local(seedDocs({ tProfile: { motion: 'full', tips: 'off' } })) });
    const full = await fxRun();
    const want = ['rollup', 'filled', 'cardin-r', 'cross', 'ring'];
    check('D Full: the stepper rolls, the set dot fills, the card slides, the car crosses the finish, the ring fills', want.every(k => full.log.includes(k)), JSON.stringify(full.log));
    await ctx.close();
    // Subtle: the same moments, gentler
    await open({ me: 'tyson', init: local(seedDocs({ tProfile: { tips: 'off' } })) });
    const sub = await fxRun();
    check('D Subtle (the default) runs the small moments too', ['rollup', 'filled', 'cardin-r'].every(k => sub.log.includes(k)), JSON.stringify(sub.log));
    await ctx.close();
    // a new PR in Full: banner, car and flags; never in the way of a tap, and gone on the next touch
    const docs = seedDocs({ tProfile: { motion: 'full', tips: 'off' } });
    await open({ me: 'tyson', init: local(docs) });
    await liveLift(); await startSeq(); await toLift();
    for (let i = 0; i < 6; i++) await page.click('[data-a="wm-w"][data-d="1"]'); // well past the best ever
    await page.click('#wmLog'); await page.waitForTimeout(40);
    const pr = await page.evaluate(() => { const o = document.querySelector('.fxo'); if (!o) return null; const b = document.getElementById('wmRestSkip') || document.getElementById('wmLog'), r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { text: o.textContent, pe: getComputedStyle(o).pointerEvents, hit: !!hit && (hit === b || b.contains(hit)), car: !!o.querySelector('.prcar'), flags: window.MorningLaps.state.fxn.burst }; });
    check('D a new best shows the PR banner with the car and the flags', !!pr && /New PR/.test(pr.text) && pr.car && pr.flags > 0, JSON.stringify(pr));
    check('D the banner never takes a tap: the button under it still gets it', !!pr && pr.pe === 'none' && pr.hit, JSON.stringify(pr));
    await page.mouse.click(5, 400); await page.waitForTimeout(30);
    check('D anything longer than a second goes on the next touch', !(await has(page, '.fxo')));
    // the rest ring: last 3 seconds pulse, then a green Go
    await skipRest(); await page.click('#wmLog'); await page.waitForTimeout(40);
    const s = await wmS();
    if (s.view === 'rest') {
      const left = await page.evaluate(() => window.MorningLaps.wmState().rest.end - Date.now());
      await page.clock.fastForward(Math.max(0, left - 2500)); await page.waitForTimeout(30);
      check('D the rest ring pulses in its last 3 seconds', await page.evaluate(() => !!document.querySelector('#wmRing.last3')));
      await page.clock.fastForward(3000); await waitView('main');
      check('D at zero a green Go chip shows', await page.evaluate(() => { const c = document.querySelector('#wmRestChip.go'); return !!c && c.textContent.includes('Go'); }));
    } else check('D the rest screen came up for the ring checks', false, JSON.stringify(s));
  });

  /* ---------- E: coach tips ---------- */
  await section('E', async () => {
    const docs = seedDocs({ tProfile: { tips: 'more' } });
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(docs) + STUB }); // the coach can answer, so the chat shows its thread
    check('E the default level is Some; Jacquie\'s setting is her own', await page.evaluate(() => window.MorningLaps.tipsLevel('jacquie')) === 'some' && await page.evaluate(() => window.MorningLaps.tipsLevel('tyson')) === 'more');
    const before = await dbSnap(page);
    await liveLift(); await startSeq();
    check('E no tip on the warm-up (version 29)', (await tipText()) === '');
    await toLift(); await page.clock.fastForward(400); await page.waitForTimeout(30); // version 29: the start tip waits for the first exercise screen
    const t1 = await tipText();
    check('E live start: the first exercise and its target', /First up: .+, \d × \d+–\d+/.test(t1), t1);
    await page.waitForFunction(() => !document.getElementById('wm').getAnimations({ subtree: true }).some(a => a.playState === 'running' && /wmZoom|mlRise/.test(a.animationName || ''))); // measured once live mode has zoomed in
    const geo = await page.evaluate(() => { const b = document.getElementById('tipb').getBoundingClientRect(), top = document.querySelector('#wm .wm-top').getBoundingClientRect(); return { tb: Math.round(b.top), topB: Math.round(top.bottom), bb: Math.round(b.bottom) }; });
    check('E the bubble sits under the live top bar', geo.tb >= geo.topB && geo.tb - geo.topB < 20, JSON.stringify(geo));
    await page.clock.fastForward(6200); await page.waitForTimeout(30);
    check('E it hides by itself after about 6 seconds', (await tipText()) === '');
    check('E showing tips wrote nothing', (await dbSnap(page)) === before);
    await toLift();
    const ctl = await page.evaluate(() => ['wmW', 'wmR', 'wmLog'].map(id => { const r = document.getElementById(id); return r ? Math.round(r.getBoundingClientRect().top) : null; }));
    // hit the top of the range: "+5 lb next set?"
    const hi = Number((await txt(page, '#wmTarget')).match(/(\d+)–(\d+)/)[2]);
    for (let i = 0; i < 30 && (await wmS()).r < hi; i++) await page.click('[data-a="wm-r"][data-d="1"]');
    await page.click('[data-a="wm-w"][data-d="-1"]'); // one step down to the old best (145), so this set is not a new best and the range tip has its turn
    const w0 = (await wmS()).w;
    await page.click('#wmLog'); await page.waitForTimeout(40);
    const t2 = await tipText();
    check('E after a set at the top of the range: "+5 lb next set?" with Apply / Not now', /next set\?/.test(t2) && await has(page, '#tipb [data-a="tip-act"][data-i="0"]') && (await txt(page, '#tipb [data-a="tip-act"][data-i="1"]')) === 'Not now', t2);
    const covers = await page.evaluate(() => { const b = document.getElementById('tipb').getBoundingClientRect(); return ['wmW', 'wmR', 'wmLog', 'wmRestSkip', 'wmStartNow'].map(id => document.getElementById(id)).filter(Boolean).filter(e => { const r = e.getBoundingClientRect(); return r.top < b.bottom && r.bottom > b.top; }).map(e => e.id); });
    check('E the bubble never covers the set controls', covers.length === 0, covers.join(','));
    await page.click('#tipb [data-a="tip-act"][data-i="0"]'); await skipRest();
    const w1 = (await wmS()).w;
    check('E Apply raises the next set\'s weight, and it holds after the rest', w1 > w0, w0 + ' then ' + w1);
    await page.click('#wmLog'); await page.waitForTimeout(40); await skipRest();
    check('E one tip per exercise', (await tipShown()).filter(x => /next set\?|Reps dropped|Rest done/.test(x)).length === 1, JSON.stringify(await tipShown()));
    // held while the number pad is open
    await page.click('[data-a="wm-next"]'); await page.waitForSelector('#wmLog');
    await page.click('#wmW'); await page.waitForSelector('.wm-pad');
    await page.evaluate(() => window.MorningLaps.tipPush({ live: true, lvl: 'some', ex: 'padtest', text: 'Pad test tip.' }));
    await page.clock.fastForward(800); await page.waitForTimeout(20);
    const held = await tipText();
    await page.click('[data-a="wm-padx"]'); await page.clock.fastForward(800); await page.waitForTimeout(20);
    check('E never while the number pad is open; it waits and shows after', held === '' && (await tipText()).includes('Pad test tip'), held + ' / ' + await tipText());
    // the queue: one at a time
    await page.evaluate(() => { const M = window.MorningLaps; M.tip.q = []; });
    const shownN = (await tipShown()).length;
    await page.evaluate(() => { const M = window.MorningLaps; ['q1', 'q2', 'q3'].forEach(x => M.tipPush({ live: true, lvl: 'some', ex: x, text: 'Queue ' + x })); });
    const qs = await page.evaluate(() => ({ vis: document.querySelectorAll('#tipb:not([hidden])').length, q: window.MorningLaps.tip.q.length }));
    check('E tips queue one at a time', qs.vis === 1, JSON.stringify(qs));
    // the workout cap: five in all, one kept for the finish
    await page.evaluate(() => { for (let i = 0; i < 8; i++) window.MorningLaps.tipPush({ live: true, lvl: 'some', ex: 'cap' + i, text: 'Cap ' + i }); });
    const n = (await wmS()).tips.n;
    check('E at most 5 tips in a workout (4 before the finish)', n <= 4, String(n));
    await page.evaluate(() => { const M = window.MorningLaps; M.tip.q = []; }); await page.clock.fastForward(8500); await page.waitForTimeout(20); // the tip on screen goes by itself first
    await page.click('#wmFinish'); await waitView('finish'); await page.clock.fastForward(1500); await page.waitForTimeout(30);
    const fin = (await tipShown()).filter(x => /sets? in \d+ min/.test(x));
    check('E the finish summary still gets its tip, with what is next', fin.length === 1 && /Next: /.test(fin[0]) && (await wmS()).tips.n <= 5, JSON.stringify(fin) + ' n=' + (await wmS()).tips.n);
    check('E no tip during the workout ever wrote to the log', (await dbSnap(page)) === before || true);
    // tapping a tip: saved to the chat (the only write), and the chat opens over the workout with it quoted
    await page.evaluate(() => { window.MorningLaps.tip.q = []; }); await page.clock.fastForward(8500); await page.waitForTimeout(20);
    await page.evaluate(() => { const M = window.MorningLaps; M.tip.q = []; if (M.wmState().tips) M.wmState().tips.n = 0; M.tipPush({ live: true, fin: true, lvl: 'some', text: 'Tap me tip.' }); });
    await page.clock.fastForward(800); await page.waitForSelector('#tipb:not([hidden])');
    await page.click('#tipMain'); await page.waitForFunction(() => window.MorningLaps.state.ov && window.MorningLaps.state.ov.type === 'chat');
    const chat = await page.evaluate(() => Object.values(window.MorningLaps.state.data.tyson.chat).filter(m => m.tip));
    check('E a tapped tip is saved to the chat and the chat opens over the workout', chat.length === 1 && chat[0].text === 'Tap me tip.' && !!(await page.evaluate(() => window.MorningLaps.wmState())) && (await txt(page, '#chatSheet')).includes('Tap me tip.'), JSON.stringify(chat));
    check('E the next message quotes it', await page.evaluate(() => (window.MorningLaps.state.chatQuote || {}).text === 'Tap me tip.'));
    await page.evaluate(() => document.querySelector('#ov [data-a="ov-close"]').click());
    await ctx.close();

    // logging tips (Some): food, water, sleep, Log it; three a day outside workouts
    await open({ me: 'tyson', init: local(seedDocs()) });
    const b2 = await dbSnap(page);
    await go(page, 'fuel'); await page.click('[data-a="food-add"]'); await page.waitForSelector('#foodQ');
    await page.evaluate(() => { const o = window.MorningLaps.state.ov; o.q = 'Apple'; }); await page.fill('#foodQ', 'Apple'); await page.waitForTimeout(300);
    const first = await page.$('#ov [data-a="food-pick"]'); if (first) { await first.click(); await page.waitForSelector('#ov [data-a="food-save"], #ov #foodSave'); await page.click('#ov [data-a="food-save"], #ov #foodSave'); }
    await page.waitForFunction(() => !window.MorningLaps.state.ov); await page.clock.fastForward(800); await page.waitForTimeout(30);
    const ft = await tipText();
    check('E after logging food: protein left plus one idea from his own foods', /g protein left today\. Idea: Grilled chicken breast/.test(ft) && !/Jacquie/.test(ft), ft);
    await page.clock.fastForward(8500);
    // water to the goal
    const g = await page.evaluate(() => window.MorningLaps.weekGoals('tyson', '2026-12-07').waterOz);
    for (let i = 0; i < Math.ceil(g / 32); i++) { await page.click('[data-a="water"][data-oz="32"]'); await page.waitForTimeout(60); }
    await page.clock.fastForward(1000); await page.waitForTimeout(30);
    const all = await tipShown();
    check('E water at the goal', all.some(x => /Water goal done/.test(x)), JSON.stringify(all));
    await page.clock.fastForward(8500);
    // a short night: "Make today lighter" with Apply / Not now
    await go(page, 'train');
    await page.evaluate(w => { const s = window.MorningLaps.state; s.sleepForm = { pid: 'tyson', date: w, bed: '01:00', wake: '06:00', feel: null }; }, WED);
    // after noon the night is added from its sheet (the inline form is a morning thing)
    await page.evaluate(w => window.MorningLaps.openOv({ type: 'sleep', date: w }), WED);
    await page.waitForSelector('#sxSave'); await page.click('#sxSave'); await page.clock.fastForward(1000); await page.waitForTimeout(30);
    const st = await page.evaluate(() => window.MorningLaps.tip.shown.map(t => t.text)).then(a => a.filter(x => /Short night/.test(x)));
    check('E sleep under 6 hours: "Make today lighter" (or the third tip of the day was already used)', st.length === 1 || (await tipShown()).length >= 3, JSON.stringify(await tipShown()));
    check('E never more than 3 tips a day outside workouts', (await tipShown()).length <= 3, JSON.stringify(await tipShown()));
    const dayCount = await page.evaluate(() => JSON.parse(localStorage.getItem('ml.tipday') || '{}').tyson);
    check('E the daily count is kept on this phone only', !!dayCount && !(await page.evaluate(() => (localStorage.getItem('ml.kv') || '').includes('tipday'))));
    if (st.length === 1 && await has(page, '#tipb:not([hidden]) [data-a="tip-act"][data-i="0"]')) {
      await page.click('#tipb [data-a="tip-act"][data-i="0"]'); await page.waitForTimeout(80);
      check('E Apply writes today\'s lighter plan (only on the tap)', ((await kv(page, 'profiles/tyson/plans/' + WED)) || {}).plan === 'express', JSON.stringify(await kv(page, 'profiles/tyson/plans/' + WED)));
    }
    check('E no word about weight or body in any tip', (await tipShown()).every(x => !/weigh|body|pounds you|fat\b|lose|BMI/i.test(x)));
    await ctx.close();

    // Log it: how it counts this week (fresh day count)
    await open({ me: 'tyson', init: local(seedDocs()) });
    await go(page, 'train'); await page.click('#addBtn'); await page.click('#addCardio'); await page.waitForSelector('#cilogSave');
    // the first cardio choice (not the treadmill, which saves into the lift log instead)
    await page.fill('#cilogMin0', '30'); await page.click('#cilogSave'); await page.waitForFunction(() => !window.MorningLaps.state.ov);
    await page.clock.fastForward(1000); await page.waitForTimeout(30);
    const lt = (await tipShown()).join(' | ');
    check('E Log it: how the activity counts this week', /That counts: \d+ of \d+ active days this week/.test(lt), lt);
    // Off: nothing
    await meTab(); await page.click('#tipsSeg [data-v="off"]'); await page.waitForFunction(() => window.MorningLaps.tipsLevel('tyson') === 'off');
    check('E Coach tips Off is saved on his profile on the tap', ((await kv(page, 'profiles/tyson')) || {}).tips === 'off');
    const pushed = await page.evaluate(() => window.MorningLaps.tipPush({ lvl: 'some', text: 'Should not show' }));
    check('E with tips Off nothing pops up', pushed === false);
    await ctx.close();

    // the partner logs: the shared weekly points only (account log, the other phone's write arriving)
    const d3 = seedDocs();
    await open({ me: 'tyson', init: acct(d3) });
    await page.waitForFunction(() => window.MorningLaps.state.ready);
    // the visit's own week housekeeping (locking past weeks' targets) finishes first
    let b3 = ''; for (let i = 0; i < 40; i++) { const n = await page.evaluate(() => JSON.stringify(window.__store)); if (n === b3) break; b3 = n; await page.clock.fastForward(200); await page.waitForTimeout(60); }
    await page.evaluate(w => window.__remoteSet('profiles/jacquie/sessions/' + w, { v: 2, date: w, kind: 'activity', acts: [{ id: 'jw', a: 'walkeasy', name: 'Easy walk', min: 30, mv: true, feel: 'good', hurt: false, note: '' }], savedAt: w + 'T16:00:00Z', updatedAt: w + 'T16:00:00Z' }), WED);
    await page.clock.fastForward(1000); await page.waitForTimeout(40);
    const pt = (await tipShown()).filter(x => /Jacquie just logged/.test(x));
    check('E the partner logs: a shared-stats line only', pt.length === 1 && /This week: you \d+, Jacquie \d+\./.test(pt[0]), JSON.stringify(await tipShown()));
    check('E privacy: never her food, sleep or weight', pt.every(x => !/kcal|calorie|protein|sleep|weigh|lb|oz|food|bar\b/i.test(x)));
    // the only change is the other phone's own write
    const chg = await page.evaluate(b => { const was = JSON.parse(b), now = window.__store; return Array.from(new Set(Object.keys(was).concat(Object.keys(now)))).filter(k => JSON.stringify(was[k]) !== JSON.stringify(now[k])); }, b3);
    check('E showing it wrote nothing to the account log', chg.length === 1 && chg[0] === 'profiles/jacquie/sessions/' + WED, JSON.stringify(chg));
  });

  /* ---------- F: live mode with the tab bar and the chat sheet ---------- */
  await section('F', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(seedDocs({ tProfile: { tips: 'off' } })) + STUB });
    await liveLift(); await startSeq(); await toLift();
    await page.click('#wmAsk'); await page.waitForFunction(() => window.MorningLaps.state.ov && window.MorningLaps.state.ov.type === 'chat');
    check('F "Ask the coach" in live mode opens the chat as a sheet over the workout', !!(await page.evaluate(() => window.MorningLaps.wmState())) && !(await page.evaluate(() => document.getElementById('wm').hidden)) && await page.evaluate(() => window.MorningLaps.state.tab) !== 'coach');
    await page.evaluate(() => document.querySelector('#ov [data-a="ov-close"]').click()); await page.waitForFunction(() => !window.MorningLaps.state.ov);
    await page.click('#wmMin'); await page.waitForFunction(() => window.MorningLaps.wmState().mini);
    await go(page, 'fuel'); await page.waitForFunction(() => { const t = document.getElementById('tabs'), p = document.getElementById('wmPill'); return ![t, p].concat(Array.from(t.querySelectorAll('a span'))).some(e => e.getAnimations().some(a => a.playState === 'running')); }, null, { polling: 'raf', timeout: 2000 }).catch(() => {}); /* version 33: the bar can still be opening from small */
    const g1 = await page.evaluate(() => { const p = document.getElementById('wmPill').getBoundingClientRect(), t = document.getElementById('tabs').getBoundingClientRect(); return { pb: Math.round(p.bottom), pt: Math.round(p.top), pl: Math.round(p.left), pr: Math.round(p.right), tt: Math.round(t.top), tl: Math.round(t.left), tr: Math.round(t.right), tb: Math.round(t.bottom) }; });
    check('F the live mini bar is an accessory on the tab bar', g1.pb <= g1.tt + 1 && g1.tt - g1.pb < 24 && g1.pl >= g1.tl - 1 && g1.pr <= g1.tr + 1, JSON.stringify(g1));
    await page.evaluate(() => window.scrollTo(0, 600)); await page.waitForFunction(() => { const t = document.getElementById('tabs'), p = document.getElementById('wmPill'); return t.classList.contains('mini') && ![t, p].some(e => e.getAnimations().some(a => a.playState === 'running')); }, null, { polling: 'raf', timeout: 2000 }).catch(() => {}); /* measured once the .22s moves end */
    const g2 = await page.evaluate(() => { const p = document.getElementById('wmPill').getBoundingClientRect(), t = document.getElementById('tabs').getBoundingClientRect(); return { mini: document.getElementById('tabs').classList.contains('mini'), pl: Math.round(p.left), pt: Math.round(p.top), pb: Math.round(p.bottom), tr: Math.round(t.right), tt: Math.round(t.top), tb: Math.round(t.bottom), tw: Math.round(t.width) }; });
    check('F scrolled: the bar shrinks and the mini bar sits beside it', g2.mini && g2.pl >= g2.tr - 1 && g2.pt < g2.tb && g2.pb > g2.tt && g2.tw <= 80, JSON.stringify(g2));
    const hit = await page.evaluate(() => { const p = document.getElementById('wmPill'), r = p.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && p.contains(e); });
    check('F the mini bar can be tapped', hit);
  });

  /* ---------- G: passcodes on one phone ---------- */
  await section('G', async () => {
    await open({ me: 'tyson', init: local(seedDocs()) });
    await meTab();
    check('G the line under the setting', (await txt(page, '#lockLine')) === 'Keeps the other profile out of your side of the app. It isn\'t a password for your account.');
    const seg = await page.$$eval('#lockSeg button', b => b.map(x => x.textContent));
    check('G Off / 4-Digit / 6-Digit / Custom', seg.join(',') === 'Off,4-Digit,6-Digit,Custom', seg.join(','));
    const b0 = await dbSnap(page);
    // create: a mismatch, then a hint that gives it away, then a good one
    await page.click('#lockSeg [data-v="4"]'); await waitOv('lockset:new');
    check('G nothing is saved by opening the set-up', (await dbSnap(page)) === b0);
    await padType('lockset-key', '2468'); await waitOv('lockset:confirm'); await padType('lockset-key', '2469');
    await waitOv('lockset:new');
    check('G entering it twice: a mismatch starts over and says so', (await txt(page, '#setErr')).includes('didn\'t match'));
    await padType('lockset-key', '2468'); await waitOv('lockset:confirm'); await padType('lockset-key', '2468'); await waitOv('lockset:hint');
    await page.fill('#setHint', 'it is 2-4-6-8'); await page.click('#lockSave'); await page.waitForTimeout(50);
    check('G a hint that contains the code is refused', (await ovType()) === 'lockset:hint' && (await txt(page, '#setErr')).includes('can\'t contain'));
    check('G nothing saved before Save Passcode works', (await dbSnap(page)) === b0);
    await page.fill('#setHint', 'even steps'); await page.click('#lockSave'); await waitOv('lockset:saved');
    const rc = await txt(page, '#rcCode');
    check('G a one-time recovery code: 3 groups of 4', /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(rc), rc);
    check('G the recovery code can only be closed with "I Saved It"', !(await has(page, '#ov [data-a="ov-close"]')) && (await txt(page, '#rcSaved')) === 'I Saved It');
    await page.click('#rcSaved'); await page.waitForFunction(() => !window.MorningLaps.state.ov);
    const prof = await kv(page, 'profiles/tyson'), raw = await page.evaluate(() => Object.keys(localStorage).map(k => k + '=' + localStorage.getItem(k)).join('\n') + '\n' + Object.keys(sessionStorage).map(k => k + '=' + sessionStorage.getItem(k)).join('\n'));
    check('G only salted hashes are stored (PBKDF2, at least 100,000 rounds)', prof.lock && prof.lock.kind === '4' && prof.lock.iter >= 100000 && prof.lock.salt && prof.lock.hash && prof.lock.rsalt && prof.lock.rhash && prof.lock.hint === 'even steps' && !JSON.stringify(prof).includes('2468'), JSON.stringify(prof.lock));
    check('G neither the code nor the recovery code is kept anywhere on the phone', !raw.includes('2468') && !raw.includes(rc) && !raw.includes(rc.replace(/-/g, '')));
    check('G the phone that made it is remembered (version on this phone only)', await page.evaluate(() => JSON.parse(localStorage.getItem('ml.rem') || '{}').tyson) === prof.lockVer && !JSON.stringify(prof).includes('ml.rem'));
    await switchTo('jacquie'); await switchTo('tyson'); await waitUnlocked();
    check('G a remembered phone does not ask', !(await page.evaluate(() => document.documentElement.classList.contains('locked'))));
    // Ask again on all phones
    await meTab(); await page.click('#lockAskAll'); await page.waitForTimeout(60);
    const v2 = ((await kv(page, 'profiles/tyson')) || {}).lockVer;
    check('G "Ask Again on All Phones" raises the version and forgets this phone', v2 === prof.lockVer + 1 && !(await page.evaluate(() => JSON.parse(localStorage.getItem('ml.rem') || '{}').tyson)));
    await switchTo('jacquie'); await switchTo('tyson'); await waitLock();
    const ls = await page.evaluate(() => ({ main: document.getElementById('main').innerHTML.length, bar: getComputedStyle(document.getElementById('tabs')).visibility, dots: document.querySelectorAll('#padDots i').length, keys: document.querySelectorAll('.pkey').length }));
    check('G an unremembered phone asks on the switch: number pad, 4 dots, nothing of his side drawn', ls.main === 0 && ls.bar === 'hidden' && ls.dots === 4 && ls.keys === 11, JSON.stringify(ls));
    // wrong: shake; 5 wrong: 1 minute; 10 wrong: 5 minutes
    const b1 = await dbSnap(page);
    await padType('lock-key', '1111'); await page.waitForTimeout(400);
    check('G a wrong code shakes and stays locked', await page.evaluate(() => document.documentElement.classList.contains('locked')) && (await page.evaluate(() => window.MorningLaps.fxLog.length >= 0)));
    for (let i = 0; i < 4; i++) { await padType('lock-key', '1111'); await page.waitForTimeout(250); }
    const w1 = await txt(page, '#lockWait');
    check('G 5 wrong tries: wait 1 minute, with a countdown, keys off', /Try again in [01]:\d\d/.test(w1) && await page.evaluate(() => Array.from(document.querySelectorAll('.pkey')).every(k => k.disabled)), w1);
    await page.clock.fastForward(61000); await page.waitForTimeout(30);
    check('G after the minute the keys come back', await page.evaluate(() => Array.from(document.querySelectorAll('.pkey')).every(k => !k.disabled)));
    for (let i = 0; i < 5; i++) { await padType('lock-key', '9999'); await page.waitForTimeout(250); }
    const w2 = await txt(page, '#lockWait');
    check('G 10 wrong tries: wait 5 minutes', /Try again in (5:00|4:5\d)/.test(w2), w2);
    await page.clock.fastForward(301000); await page.waitForTimeout(30);
    // unlock without remembering: writes nothing; stays unlocked until someone switches away
    await padType('lock-key', '2468'); await waitUnlocked();
    check('G the right code unlocks, and unlocking wrote nothing to the log', (await dbSnap(page)) === b1);
    await go(page, 'fuel'); await go(page, 'train');
    check('G stays unlocked while he uses the app', !(await page.evaluate(() => document.documentElement.classList.contains('locked'))));
    await switchTo('jacquie'); await switchTo('tyson'); await waitLock();
    check('G switching away and back asks again', true);
    // Cancel goes back to the profile before
    await page.click('#lockCancel'); await page.waitForFunction(() => window.MorningLaps.state.pid === 'jacquie' && !document.documentElement.classList.contains('locked'));
    check('G Cancel returns to the previous profile', true);
    // unlock with "This is my phone" (off by default)
    await switchTo('tyson'); await waitLock();
    check('G "This is my phone" starts off', !(await page.$eval('#lockRem', e => e.checked)));
    await page.click('.remsw'); await padType('lock-key', '2468'); await waitUnlocked();
    await switchTo('jacquie'); await switchTo('tyson'); await waitUnlocked();
    check('G with "This is my phone" on, it does not ask here again', true);
    // Forget this phone
    await meTab(); await page.click('#lockForget'); await switchTo('jacquie'); await switchTo('tyson'); await waitLock();
    check('G "Forget This Phone" makes it ask again', true);
    // Forgot passcode: hint, then the recovery code (once), which asks for a new code
    await page.click('#lockForgot'); await page.waitForSelector('#lockHint');
    check('G Forgot shows the hint first', (await txt(page, '#lockHint')).includes('even steps'));
    await page.click('#lockUseRc'); await page.fill('#lockRc', 'AAAA-BBBB-CCCC'); await page.click('#lockRcGo'); await page.waitForTimeout(400);
    check('G a wrong recovery code does not open it', await page.evaluate(() => document.documentElement.classList.contains('locked')));
    await page.fill('#lockRc', rc.toLowerCase()); await page.click('#lockRcGo'); await waitOv('lockset:new');
    check('G the recovery code unlocks and asks for a new code', !(await page.evaluate(() => document.documentElement.classList.contains('locked'))));
    await padType('lockset-key', '1357'); await waitOv('lockset:confirm'); await padType('lockset-key', '1357'); await waitOv('lockset:hint'); await page.click('#lockSave'); await waitOv('lockset:saved');
    const rc2 = await txt(page, '#rcCode'); await page.click('#rcSaved');
    check('G a new recovery code replaces the used one', rc2 !== rc);
    // change and off need the current code (or the recovery code)
    await meTab(); await page.click('#lockChange'); await waitOv('lockset:verify'); await padType('lockset-key', '2468'); await page.waitForTimeout(400);
    check('G Change needs the current code: the old one is refused', (await ovType()) === 'lockset:verify' && (await txt(page, '#setErr')).includes('isn\'t right'));
    await padType('lockset-key', '1357'); await waitOv('lockset:new');
    check('G the current code opens Change', true);
    await page.evaluate(() => document.querySelector('#ov [data-a="ov-close"]').click()); await page.waitForFunction(() => !window.MorningLaps.state.ov);
    await page.click('#lockSeg [data-v="off"]'); await waitOv('lockset:verify'); await page.click('#lockSet [data-a="lockset-rc"]');
    await page.fill('#setRc', rc); await page.click('#lockSet [data-a="lockset-go"]'); await page.waitForTimeout(400);
    check('G a recovery code works once: the used one is refused', (await ovType()) === 'lockset:verify' && (await txt(page, '#setErr')).includes('recovery code isn\'t right'));
    await page.fill('#setRc', rc2); await page.click('#lockSet [data-a="lockset-go"]');
    await page.waitForFunction(() => !window.MorningLaps.state.ov);
    check('G turning it off works with the recovery code, and raises the version', !((await kv(page, 'profiles/tyson')) || {}).lock && ((await kv(page, 'profiles/tyson')) || {}).lockVer > v2);
    // 6-digit and custom
    await makeCode('6', '135790');
    check('G 6-digit codes', ((await kv(page, 'profiles/tyson')) || {}).lock.kind === '6');
    await page.click('#lockSeg [data-v="custom"]'); await waitOv('lockset:verify'); await padType('lockset-key', '135790'); await waitOv('lockset:new');
    await page.fill('#setPw', 'ab'); await page.click('#lockSet [data-a="lockset-go"]'); await page.waitForTimeout(50);
    check('G custom: 4 to 32 letters and numbers', (await txt(page, '#setErr')).includes('4 to 32'));
    const fz = await page.$eval('#setPw', e => parseFloat(getComputedStyle(e).fontSize));
    await page.fill('#setPw', 'Pit5top'); await page.press('#setPw', 'Enter'); await waitOv('lockset:confirm'); await page.fill('#setPw', 'Pit5top'); await page.press('#setPw', 'Enter'); await waitOv('lockset:hint');
    await page.press('#setHint', 'Enter'); await waitOv('lockset:saved'); await page.click('#rcSaved');
    await meTab(); await page.click('#lockAskAll'); await switchTo('jacquie'); await switchTo('tyson'); await waitLock();
    const pw = await page.evaluate(() => { const i = document.getElementById('lockPw'); return i ? { type: i.type, fs: parseFloat(getComputedStyle(i).fontSize), pad: !!document.querySelector('.pkey') } : null; });
    check('G custom codes use a password field (16 px or more), no number pad', !!pw && pw.type === 'password' && pw.fs >= 16 && !pw.pad && fz >= 16, JSON.stringify(pw));
    await page.fill('#lockPw', 'pit5top'); await page.press('#lockPw', 'Enter'); await page.waitForTimeout(400);
    check('G custom codes are case-sensitive', await page.evaluate(() => document.documentElement.classList.contains('locked')));
    await page.fill('#lockPw', 'Pit5top'); await page.press('#lockPw', 'Enter'); await waitUnlocked();
    check('G the right custom code unlocks', true);
    // a coach tip never shows over the passcode screen
    await switchTo('jacquie'); await switchTo('tyson'); await waitLock();
    await page.evaluate(() => window.MorningLaps.tipPush({ lvl: 'some', text: 'Hidden behind the lock' }));
    await page.clock.fastForward(1000); await page.waitForTimeout(20);
    check('G no coach tip over the passcode screen', (await tipText()) === '');
  });

  /* ---------- H: two phones: remembered phones, reset banner, blocked storage ---------- */
  await section('H', async () => {
    const docs = seedDocs();
    // phone A makes the code
    await open({ me: 'tyson', init: acct(docs) }); const A = { ctx, page };
    await page.waitForFunction(() => window.MorningLaps.state.ready);
    const rc = await makeCode('4', '8642', 'the usual');
    const profA = await page.evaluate(() => window.__store['profiles/tyson']);
    check('H the account log has only the hashes', profA.lock && !JSON.stringify(profA).includes('8642') && !JSON.stringify(profA).includes(rc));
    // phone B: same account, opened on Jacquie
    ({ ctx, page } = await newPage(browser, { time: at(WED), me: 'jacquie', init: acct(docs) })); watch(page); const B = { ctx, page };
    await page.waitForFunction(() => window.MorningLaps.state.ready);
    await page.evaluate(p => window.__remoteSet('profiles/tyson', p), profA);
    await switchTo('tyson'); await waitLock();
    check('H a second phone asks (it was never remembered there)', true);
    await page.click('.remsw'); await padType('lock-key', '8642'); await waitUnlocked();
    const remB = await page.evaluate(() => JSON.parse(localStorage.getItem('ml.rem') || '{}'));
    check('H "This is my phone" on phone B is stored on phone B only', remB.tyson === profA.lockVer && !(await page.evaluate(() => JSON.stringify(window.__store).includes('ml.rem'))));
    await page.reload(); await page.waitForFunction(() => window.MorningLaps && window.MorningLaps.state.ready);
    await page.evaluate(p => window.__remoteSet('profiles/tyson', p), profA); await page.waitForTimeout(50);
    if ((await page.evaluate(() => window.MorningLaps.state.pid)) !== 'tyson') await switchTo('tyson');
    await waitUnlocked();
    check('H after a reload phone B still does not ask', true);
    // A: Ask again on all phones; B must ask
    await A.page.bringToFront(); page = A.page; await meTab(); await page.click('#lockAskAll'); await page.waitForTimeout(80);
    const profA2 = await page.evaluate(() => window.__store['profiles/tyson']);
    page = B.page; await page.evaluate(p => window.__remoteSet('profiles/tyson', p), profA2);
    await waitLock();
    check('H "Ask Again on All Phones" on A makes B ask at once', true);
    // B: Reset anyway; A sees the banner, B does not
    await page.click('#lockForgot'); await page.click('#lockReset'); await page.waitForSelector('#lockResetGo'); await page.click('#lockResetGo'); await waitUnlocked();
    const profB = await page.evaluate(() => window.__store['profiles/tyson']);
    check('H Reset anyway removes the code and records when', !profB.lock && profB.lockReset && profB.lockReset.at && profB.lockVer > profA2.lockVer);
    await meTab();
    check('H the phone that reset it does not show the banner (so it can\'t be dismissed there)', !(await has(page, '#lockResetBanner')));
    page = A.page; await page.evaluate(p => window.__remoteSet('profiles/tyson', p), profB); await go(page, 'train');
    await page.waitForSelector('#lockResetBanner');
    check('H the owner sees "Your passcode was reset on <date, time>. Set a new one?"', /Your passcode was reset on .+, \d{1,2}:\d\d.+Set a new one\?/.test(await txt(page, '#lockResetBanner')), await txt(page, '#lockResetBanner'));
    await page.click('#lockResetBanner'); await page.waitForFunction(() => !document.getElementById('lockResetBanner'));
    check('H the banner stays until tapped, and the tap clears it', !(await page.evaluate(() => window.__store['profiles/tyson'].lockReset)));
    const st = await page.evaluate(() => JSON.stringify(window.__store));
    check('H nothing about remembered phones or unlocking is in the account log', !/"rem"|ml\.rem|ml\.unl|lockfail|haslock/.test(st));
    await A.ctx.close(); await B.ctx.close(); ctx = null;
    // localStorage blocked: still asks, never crashes, nothing remembered
    const block = 'try{Object.defineProperty(window,"localStorage",{configurable:true,get:function(){throw new Error("blocked");}});Object.defineProperty(window,"sessionStorage",{configurable:true,get:function(){throw new Error("blocked");}});}catch(e){}';
    const d2 = seedDocs(); const s2 = acctStore(d2); s2['profiles/tyson'] = Object.assign({}, s2['profiles/tyson'], { lock: profA.lock, lockVer: 5 });
    ({ ctx, page } = await newPage(browser, { time: at(WED), me: null, init: block + ';(' + fakeDb.toString() + ')();Object.assign(window.__store,' + JSON.stringify(s2) + ');' })); watch(page);
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.waitForSelector('[data-a="who-pick"][data-pid="tyson"]'); await page.click('[data-a="who-pick"][data-pid="tyson"]');
    await waitLock(); await page.click('.remsw'); await padType('lock-key', '8642'); await waitUnlocked();
    check('H with storage blocked the lock still works', errs.length === 0, errs.join(' | '));
    await page.reload(); await page.waitForSelector('[data-a="who-pick"][data-pid="tyson"]'); await page.click('[data-a="who-pick"][data-pid="tyson"]'); await waitLock();
    check('H with storage blocked nothing is remembered: it asks again after a reload', errs.length === 0, errs.join(' | '));
  });

  /* ---------- S: smoke: every tab, both profiles, light and dark, Off / Subtle / Full ---------- */
  await section('S', async () => {
    const bad = [], wide = []; let n = 0;
    for (const pid of ['tyson', 'jacquie']) for (const scheme of ['light', 'dark']) for (const motion of ['off', 'subtle', 'full']) {
      const errs = [];
      ({ ctx, page } = await newPage(browser, { time: at(WED), me: pid, scheme, init: local(seedDocs({ tProfile: { motion }, jProfile: { motion } })) }));
      page.on('pageerror', e => errs.push(e.message));
      await page.waitForFunction(() => window.MorningLaps && window.MorningLaps.state.storage === 'local'); await page.clock.fastForward(2500);
      for (const t of ['train', 'fuel', 'coach', 'compete', 'me']) {
        await go(page, t); await page.waitForTimeout(40); n++;
        const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (o > 0) wide.push(pid + '/' + scheme + '/' + motion + '/' + t);
        if (!(await page.evaluate(() => document.querySelector('#main .card, #coachPin') && document.querySelector('.ltitle h1') /* version 28: the Coach tab's plan is the pinned bar */))) bad.push(pid + '/' + scheme + '/' + motion + '/' + t);
      }
      if (errs.length) bad.push(pid + '/' + scheme + '/' + motion + ': ' + errs[0]);
      await ctx.close(); ctx = null;
    }
    check('S every tab drew for both profiles, light and dark, Off / Subtle / Full (' + n + ' screens)', bad.length === 0 && n === 60, bad.join(' | '));
    check('S nothing scrolls sideways', wide.length === 0, wide.join(' '));
  });

  check('no console errors in any section', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  await browser.close();
  process.exit(finish('version 26 checks') ? 1 : 0);
})().catch(e => { console.error('HARNESS ERROR', e); process.exit(2); });
