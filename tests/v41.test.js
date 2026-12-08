// Version 41 checks: the coach logs food to the day he means, moves are complete, swipe and name fixes.
// Runs in WebKit as an iPhone 15 (Playwright's device profile: touch, real taps) and in Chromium (390 x 844, touch),
// with fakeDb handing back deep-frozen data (helpers.js, version 38). Account mode, signed in.
//   A  Sat Dec 5, 12:27 am, Tyson's exact message ("I did not workout yesterday. Breakfast: ..."): every item goes on
//      Fri Dec 4, the card says "Friday, Dec 4", one pancake line with a Switch (switching replaces, never adds)
//   B  12:30 am, no day named: the card puts it on Friday and says why; at 9 am it goes on today
//   C  on a Sunday, "Friday" is the Friday two days back; a weekday name is never a future day
//   D  Change Day on the card moves the whole card to the day picked
//   E  14 foods logged to Saturday, then "move all of that to Friday": Saturday has none of them, Friday has each
//      exactly once, one Undo puts both days back exactly; a small move (Done card) the same
//   F  the pancake case on a Done card: one line, Switch replaces it in the log, never adds
//   G  swipe a food row open and back: no red pixels outside the row once settled (WebKit at 3x and 1x, and Chromium)
//   H  a long name and serving are kept whole, and show in full or with a clean two-line ellipsis
//   P  Part 1, Mon Dec 7: the coach plans "Wake my muscles up pump" (5 machines, 2 sets of 12 or 15, weights) with a
//      30 min treadmill run first. Its name, exercises, sets, reps and weights show on the Train row, the lift sheet
//      (and its day line), the preview, live mode and the Coach Today bar; the run is its own item above the lift,
//      one tap to log; the Done card does not say "Done" when something did not apply (checked on a good save)
//   Q  sets already logged when the coach plans today: nothing logged changes; Switch keeps them, Keep keeps the day
//   O  a plan and rebuild saved before this version (no name, no sets on the rebuild): "The coach's workout", 2 sets
//   R  Part 2: one "Start Workout" and "Already done? Log it", no Log It / Go Live switch on Train (it is in the Add
//      sheet); Start, the preview's Start and the Coach Today bar's Start open the same list; cardio and rest days
//      have their own main action
//   K  the standing smoke test: preview, Log Warm-Up, hidden ten minutes, reload, resume, every button, finish, rate, save
// Run: node tests/v41.test.js   (ML_ONLY=A,E; ML_BROWSER=webkit or chromium)
const fs = require('fs');
const { chromium, check, T, newPage, go, finish, fakeDb, capStub, swipe } = require('./helpers');
const { webkit, devices } = require('playwright');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, acct, STUB, WED, at } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, acct, STUB, WED, at, plus };')(T, fakeDb, capStub);
const UID = 'u-v41', DRAFTS = 'data/users/' + UID + '/drafts';
const SAT = '2026-12-05', FRI = '2026-12-04', SUN = '2026-12-06';
const WK = ['shoulderpress', 'chestpress', 'seatedrow', 'cablelat', 'facepull', 'cablecurl', 'pushdown', 'latpull'];
const MSG = 'I did not workout yesterday. Breakfast: coffee and baileys with 5 small pancakes and syrup. Lunch: Olive Garden Italian dressing salad, 3 breadsticks, 2 chicken cutlets and pasta with red sauce. Dinner: Chick-fil-A spicy chicken sandwich with extra pickle and a small fry. Snack at the movies: popcorn and a large Coke Zero.';
const lab = (name, kcal, p, meal, qty, serving) => ({ type: 'label', name, calories: kcal, protein: p, carbs: 0, fat: 0, qty: qty || 1, meal, serving: serving || '1 serving' });
const FOODS = [lab('Coffee, brewed', 5, 0, 'breakfast'), lab('Baileys Irish Cream', 147, 1, 'breakfast'), lab('Pancakes, small', 56, 1.5, 'breakfast', 5, '1 small pancake'), lab('Pancake syrup', 105, 0, 'breakfast'),
  lab('Olive Garden house salad', 150, 3, 'lunch'), lab('Olive Garden Italian dressing', 80, 0, 'lunch'), lab('Olive Garden breadstick', 140, 4, 'lunch', 3), lab('Chicken cutlet', 220, 25, 'lunch', 2),
  lab('Pasta', 220, 8, 'lunch'), lab('Marinara sauce', 70, 2, 'lunch'), lab('Chick-fil-A Spicy Chicken Sandwich', 450, 28, 'dinner'), lab('Chick-fil-A Waffle Potato Fries, small', 320, 4, 'dinner'),
  lab('Movie theater popcorn', 400, 6, 'snack'), lab('Coke Zero, large', 0, 0, 'snack')];
const PANCAKE_EST = { type: 'estimate', text: 'pancakes', meal: 'breakfast' };
const PANCAKE_REPLY = { items: [{ name: 'Pancakes, restaurant', portion: '3 medium', calories: 520, protein_g: 12, carbs_g: 90, fat_g: 12 }] };
const LONG_NAME = 'Olive Garden house salad (lettuce, tomatoes, onions, olives, croutons, pepperoncini) with Italian dressing';
const LONG_PORTION = 'about 2 tbsp (typical serving on the salad, restaurant portion)';
const base = extra => Object.assign({
  'profiles/tyson': { name: 'Tyson', placeSince: '2026-11-01', body: { sex: 'm', age: 34, heightIn: 70, weightLb: 190, activity: 'light', pace: 'maintain' }, coachMemCaught: '2026-12-01T00:00:00.000Z', tips: 'off', plan: 'program' },
  'profiles/jacquie': { name: 'Jacquie', placeSince: '2026-11-01', body: { sex: 'f', age: 30, heightIn: 64, weightLb: 150, activity: 'light', pace: 'maintain' }, coachMemCaught: '2026-12-01T00:00:00.000Z', tips: 'off' },
  'comp/settings': { start: '2026-10-26', stakes: '' },
  'settings/program': { startDate: '2026-10-26', goal: 5, maxed: {}, swaps: {}, split: 'full' }
}, extra || {});
const docsLive = () => seedDocs({ tProfile: { tips: 'off', plan: 'program' }, jProfile: { tips: 'off' }, settings: { goal: 4, liftGoal: 2, split: 'full', startDate: '2026-11-03', swaps: { dbtri: 'pushdown' } },
  today: () => ({ ['profiles/tyson/plans/' + WED]: { date: WED, no: ['legs'], plan: 'lift', v: 1, workout: WK.map(key => ({ key, reps: null, sets: null, w: null })) } }) });

(async () => {
  const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
  const browsers = process.env.ML_BROWSER ? [process.env.ML_BROWSER] : ['webkit', 'chromium'];
  for (const bn of browsers) {
    const browser = await (bn === 'webkit' ? webkit : chromium).launch();
    const B = bn === 'webkit' ? 'WK' : 'CR';
    let ctx, page; const errors = [];
    const watch = p => { p.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) errors.push(m.text()); }); p.on('pageerror', e => errors.push(e.message)); };
    const ready = async () => { await page.waitForFunction(() => window.MorningLaps && window.MorningLaps.state.ready); await page.clock.fastForward(2500); };
    const quiet = async () => { let last = '', same = 0; for (let k = 0; k < 60 && same < 3; k++) { await page.clock.fastForward(400); await page.waitForTimeout(40); const now = await page.evaluate(() => JSON.stringify(Object.keys(window.__store).sort().map(p => [p, window.__store[p]]))); same = now === last ? same + 1 : 0; last = now; } };
    // one phone at a moment in Indianapolis (December: UTC-5)
    const open = async (o) => {
      o = o || {};
      const init = o.live ? acct(docsLive(), 'window.__uid=' + JSON.stringify(UID)) : ';(' + fakeDb.toString() + ')();Object.assign(window.__store,' + JSON.stringify(base(o.store)) + ');window.__uid=' + JSON.stringify(UID) + ';';
      ({ ctx, page } = await newPage(browser, { time: o.time, me: 'tyson', device: bn === 'webkit' ? 'iPhone 15' : undefined, init: init + STUB }));
      watch(page); await ready(); await quiet(); return page;
    };
    const section = async (tag, fn) => {
      if (only && !only.includes(tag)) return;
      try { await fn(); } catch (e) { if (process.env.ML_STACK) console.log(e.stack); check(B + ' ' + tag + ' ran to the end', false, String(e && e.message || e).split('\n')[0]); }
      try { if (ctx) await ctx.close(); } catch (e) { /* already closed */ } ctx = null;
    };
    const M = (f, a) => page.evaluate(f, a);
    const tap = async (sel, tries = 5) => {
      try {
        const loc = page.locator(sel).first(); await loc.waitFor({ state: 'visible', timeout: 5000 }); await loc.scrollIntoViewIfNeeded();
        const b = await loc.boundingBox();
        const top = b ? await M(([x, y, s]) => { const e = document.elementFromPoint(x, y); return !!(e && e.closest(s)); }, [b.x + b.width / 2, b.y + b.height / 2, sel]) : false;
        await loc.tap(); await page.waitForTimeout(120); await page.clock.fastForward(300); await page.waitForTimeout(60); return top;
      } catch (e) {
        if (tries > 1 && /not attached/.test(String(e && e.message))) { await page.waitForTimeout(150); return tap(sel, tries - 1); }
        throw e;
      }
    };
    // Playwright's WebKit drops the click after #chatSend's pointerdown preventDefault (the same on Version 40; Safari
    // on a phone clicks): when the real tap sent nothing, the click is made in the page, and counted
    let sendClicks = 0;
    const sendTap = async n0 => { await tap('#chatSend'); await page.waitForTimeout(300); if ((await M(() => (window.__chatAsked || []).length)) <= n0 && bn === 'webkit') { sendClicks++; await M(() => document.getElementById('chatSend').click()); } };
    const send = async (text, script) => {
      await M(s => { window.__chatScript = s; window.__chatText = 'Done.\nMEMORY: food'; window.__chatToolOut = null; }, script);
      const n0 = await M(() => (window.__chatAsked || []).length);
      await page.fill('#chatText', text); await sendTap(n0);
      await page.waitForFunction(n => (window.__chatAsked || []).length > n && window.__chatToolOut && !Object.values(window.MorningLaps.chatBusy).some(Boolean), n0);
      await page.waitForTimeout(350); await page.clock.fastForward(300); return M(() => window.__chatToolOut);
    };
    const food = d => M(x => JSON.parse(JSON.stringify((window.__store['profiles/tyson/food/' + x] || {}).items || [])), d);
    const doc = d => M(x => (window.__store['profiles/tyson/food/' + x] === undefined ? null : JSON.parse(JSON.stringify(window.__store['profiles/tyson/food/' + x]))), d);
    const prompt = () => M(() => (window.__chatAsked || []).slice(-1)[0].input);
    const card = () => M(() => { const c = Array.from(document.querySelectorAll('#coachChat .logcard')).pop(); if (!c) return null;
      return { done: c.classList.contains('done') || c.classList.contains('donecard'), day: (c.querySelector('.lcdaytext') || {}).textContent || '', late: (c.querySelector('.lclate') || {}).textContent || '', lines: Array.from(c.querySelectorAll('.lcline .lctext')).map(e => e.textContent.trim()), alts: Array.from(c.querySelectorAll('.lcalt button')).map(e => e.textContent.trim()), go: !!c.querySelector('[data-a="log-go"]') }; });
    const lastCard = '#coachChat .logcard:last-of-type';
    const logIt = async () => { await tap('#coachChat .logcard [data-a="log-go"]'); await page.waitForTimeout(300); await page.clock.fastForward(500); };
    const coach = async () => { await go(page, 'coach'); await page.waitForSelector('#chatText'); };

    await section('A', async () => {
      const P = B + ' A ';
      await open({ time: T(SAT + 'T05:27:00Z') }); await coach();
      await M(r => { window.__mealReply = r; }, PANCAKE_REPLY);
      const entries = FOODS.slice(0, 3).concat([PANCAKE_EST], FOODS.slice(3));
      const out = await send(MSG, [{ tool: 'log_it', args: { entries } }]);
      const r = out[0] || {}, c = await card();
      check(P + 'the coach is told the day: Friday, Dec 4 (they said "yesterday"), workouts included', /THE DAY THIS MESSAGE IS ABOUT: Friday, Dec 4 \(they said "yesterday"\)\. Every entry and anything about workouts/.test(await prompt()), '');
      check(P + 'the tool result names the day for the reply', !r.error && r.day === 'Friday, Dec 4' && /Name the day in your reply: Friday, Dec 4/.test(r.note || ''), JSON.stringify(r).slice(0, 400));
      check(P + '14 lines (15 entries, the pancakes once), nothing saved before Log it', c && !c.done && c.lines.length === 14 && c.lines.filter(t => /Pancakes/.test(t)).length === 1 && (await food(FRI)).length === 0 && (await food(SAT)).length === 0, JSON.stringify(c && c.lines.length));
      check(P + 'the card says "Friday, Dec 4" as its own line', c && c.day === 'Friday, Dec 4', c && c.day);
      check(P + 'the pancake line is the one closest to his words (5 small), with "Switch to" the restaurant ones, said in one sentence', c && c.lines.some(t => t.includes('Pancakes, small · 5 × 1 small pancake · Breakfast')) && c.alts.length === 1 && /^Switch to: 1 × 3 medium Pancakes, restaurant \(520 cal, estimate\)$/.test(c.alts[0]) && (r.same_food || []).length === 1, JSON.stringify([c && c.lines.filter(t => /Pancakes/.test(t)), c && c.alts, r.same_food]));
      await tap('#coachChat .logcard .lcalt button'); const c2 = await card();
      check(P + 'Switch replaces the line (still 14, one pancake line, now the restaurant ones), and offers the other back', c2.lines.length === 14 && c2.lines.filter(t => /Pancakes/.test(t)).length === 1 && c2.lines.some(t => /Pancakes, restaurant/.test(t)) && /^Switch to: 5 × 1 small pancake Pancakes, small/.test(c2.alts[0] || ''), JSON.stringify([c2.lines.filter(t => /Pancakes/.test(t)), c2.alts]));
      await tap('#coachChat .logcard .lcalt button');
      await logIt();
      const fri = await food(FRI), sat = await food(SAT);
      check(P + 'Log it: all 14 on Friday Dec 4, none on Saturday, the pancakes once (5 small)', fri.length === 14 && sat.length === 0 && fri.filter(x => /Pancakes/.test(x.name)).length === 1 && fri.find(x => /Pancakes/.test(x.name)).qty === 5 && FOODS.every(f => fri.some(x => x.name === f.name)), JSON.stringify([fri.length, sat.length, fri.map(x => x.name)]));
    });

    await section('B', async () => {
      const P = B + ' B ';
      await open({ time: T(SAT + 'T05:30:00Z') }); await coach();
      const out = await send('I had pizza', [{ tool: 'log_it', args: { entries: [lab('Pizza slice', 285, 12, 'dinner', 2)] } }]);
      const c = await card(), r = out[0] || {};
      check(P + '12:30 am, no day named: the card puts it on Friday and says why, nothing saved yet', c && !c.done && c.day === 'Friday, Dec 4' && c.late === 'Logging to Friday, since it\'s just after midnight.' && (await food(FRI)).length === 0 && (await food(SAT)).length === 0, JSON.stringify(c));
      check(P + 'the coach is told it is just after midnight and to say so', /just after midnight and they named no day, so it goes on Friday, Dec 4/.test(await prompt()) && /just after midnight/.test(r.note || ''), JSON.stringify(r).slice(0, 300));
      await logIt();
      check(P + 'Log it: the pizza is on Friday', (await food(FRI)).length === 1 && (await food(SAT)).length === 0, '');
      await ctx.close(); ctx = null;
      await open({ time: T(SAT + 'T14:00:00Z') }); await coach();
      await send('I had pizza', [{ tool: 'log_it', args: { entries: [lab('Pizza slice', 285, 12, 'lunch', 2)] } }]);
      const c2 = await card();
      check(P + 'at 9 am the same message goes on today at once (Done card "Saturday, Dec 5")', (await food(SAT)).length === 1 && (await food(FRI)).length === 0 && c2 && c2.done && c2.day === 'Saturday, Dec 5', JSON.stringify(c2));
    });

    await section('C', async () => {
      const P = B + ' C ';
      await open({ time: T(SUN + 'T15:00:00Z') }); await coach();
      const days = await M(() => ['Friday I had a burrito', 'on saturday', 'sunday', 'last sunday', 'monday', 'tuesday night', 'Dec 4', 'on 12/4', 'the 4th of december', '1/2 cup of rice', 'yesterday', 'the day before yesterday', 'tonight'].map(t => [t, window.MorningLaps.textDays(t).map(x => x.date).join(',')]));
      const want = { 'Friday I had a burrito': FRI, 'on saturday': SAT, sunday: SUN, 'last sunday': '2026-11-29', monday: '2026-11-30', 'tuesday night': '2026-12-01', 'Dec 4': FRI, 'on 12/4': FRI, 'the 4th of december': FRI, '1/2 cup of rice': '', yesterday: SAT, 'the day before yesterday': FRI, tonight: SUN };
      check(P + 'on Sunday, "Friday" is Dec 4, Monday is Nov 30 (never a future day), dates and "1/2 cup" read right', days.every(([t, d]) => d === want[t]), JSON.stringify(days.filter(([t, d]) => d !== want[t])));
      await send('Friday I had a burrito', [{ tool: 'log_it', args: { entries: [lab('Burrito', 700, 30, 'dinner')] } }]);
      const c = await card();
      check(P + '"Friday" said on a Sunday: the card logs to Friday, Dec 4 (two days back, so it asks first)', c && !c.done && c.day === 'Friday, Dec 4', JSON.stringify(c));
      await logIt();
      check(P + 'Log it: the burrito is on Friday Dec 4, nothing today or Saturday', (await food(FRI)).length === 1 && (await food(SAT)).length === 0 && (await food(SUN)).length === 0, '');
    });

    await section('D', async () => {
      const P = B + ' D ';
      await open({ time: T(SAT + 'T05:27:00Z') }); await coach();
      await send('eggs and toast', [{ tool: 'log_it', args: { entries: [lab('Egg, scrambled', 90, 6, 'breakfast', 2), lab('Toast', 80, 3, 'breakfast')] } }]);
      const c0 = await card();
      check(P + 'the card starts on Friday (just after midnight)', c0 && c0.day === 'Friday, Dec 4' && !!c0.late, JSON.stringify(c0));
      await tap('#coachChat .logcard [data-a="log-day"]:not([data-d])');
      const picks = await M(() => Array.from(document.querySelectorAll('#coachChat .logcard .lcdays [data-d]')).map(b => b.dataset.d + ':' + b.textContent));
      check(P + 'Change Day lists today and the open days before it, never a future one', picks[0] === SAT + ':Today' && picks[1] === FRI + ':Yesterday' && picks.every(p => p.slice(0, 10) <= SAT), JSON.stringify(picks));
      await tap('#coachChat .logcard .lcdays [data-d="' + SAT + '"]'); const c1 = await card();
      check(P + 'picking Today moves the whole card: the day line says Saturday, Dec 5, the midnight note is gone', c1.day === 'Saturday, Dec 5' && !c1.late && c1.lines.length === 2, JSON.stringify(c1));
      await logIt();
      check(P + 'Log it: both on Saturday, nothing on Friday', (await food(SAT)).length === 2 && (await food(FRI)).length === 0, '');
    });

    await section('E', async () => {
      const P = B + ' E ';
      await open({ time: T(SAT + 'T14:00:00Z') }); await coach();
      await send(MSG.replace('I did not workout yesterday. ', ''), [{ tool: 'log_it', args: { entries: FOODS } }]);
      await logIt();
      const sat0 = await doc(SAT), fri0 = await doc(FRI);
      check(P + '14 foods logged to the wrong day (Saturday)', sat0 && sat0.items.length === 14 && !fri0, JSON.stringify([sat0 && sat0.items.length, fri0]));
      const out = await send('So that was for Friday not Saturday. Can you move all of that to Friday.', [{ tool: 'log_it', args: { entries: [{ type: 'move', last: true, to: 'friday' }] } }]);
      check(P + 'the coach is told what it logged last, and to move it with one move entry', /WHAT YOU LOGGED LAST: 14 foods on Saturday, Dec 5\. If they say it was for another day, call log_it with one move entry/.test(await prompt()) && !(out[0] || {}).error, JSON.stringify(out).slice(0, 300));
      const c = await card();
      check(P + 'one card holds all 14 moves (no splitting), "Move to Friday, Dec 4"', c && !c.done && c.lines.length === 14 && c.day === 'Move to Friday, Dec 4' && c.go, JSON.stringify(c && [c.lines.length, c.day]));
      await logIt();
      const sat1 = await doc(SAT), fri1 = await doc(FRI), ids = sat0.items.map(x => x.id);
      check(P + 'after Log it: Saturday has none of them, Friday has each exactly once (same entries)', ids.every(id => !(sat1 && sat1.items.some(x => x.id === id))) && ids.every(id => fri1.items.filter(x => x.id === id).length === 1) && fri1.items.length === 14 && JSON.stringify(fri1.items) === JSON.stringify(sat0.items), JSON.stringify([sat1 && sat1.items.length, fri1 && fri1.items.length]));
      await tap('#toast [data-a="log-undo"]'); await page.waitForTimeout(300); await page.clock.fastForward(500);
      const sat2 = await doc(SAT), fri2 = await doc(FRI);
      check(P + 'one Undo puts both days back exactly', JSON.stringify(sat2) === JSON.stringify(sat0) && fri2 === null, JSON.stringify([sat2 && sat2.items.length, fri2]));
      // a small move is saved at once (Done card), with the same one Undo
      const three = sat0.items.slice(0, 3).map(x => x.id);
      await send('move the coffee, baileys and pancakes to friday', [{ tool: 'log_it', args: { entries: [{ type: 'move', from: 'today', ids: three, to: 'friday' }] } }]);
      const sat3 = await doc(SAT), fri3 = await doc(FRI), c3 = await card();
      check(P + 'a 3-food move is done at once: Saturday 11, Friday has those 3 once each; the Done card says Friday, Dec 4', sat3.items.length === 11 && fri3.items.length === 3 && three.every(id => fri3.items.filter(x => x.id === id).length === 1 && !sat3.items.some(x => x.id === id)) && c3.done && c3.day === 'Friday, Dec 4' && /^Moved to Friday, Dec 4 from Sat Dec 5: 1 Coffee, brewed, 1 Baileys Irish Cream, 5 Pancakes, small/.test(c3.lines[0] || ''), JSON.stringify(c3));
      await tap('#coachChat .donecard [data-a="auto-undo"]'); await page.waitForTimeout(300); await page.clock.fastForward(500);
      const sat4 = await doc(SAT), fri4 = await doc(FRI);
      check(P + 'Undo on the Done card puts both days back exactly (same order on Saturday)', JSON.stringify(sat4.items) === JSON.stringify(sat0.items) && (!fri4 || fri4.items.length === 0), JSON.stringify([sat4.items.map(x => x.name).slice(0, 4), fri4]));
    });

    await section('F', async () => {
      const P = B + ' F ';
      await open({ time: T(SAT + 'T14:00:00Z') }); await coach();
      await M(r => { window.__mealReply = r; }, PANCAKE_REPLY);
      await send('Breakfast: 5 small pancakes and coffee', [{ tool: 'log_it', args: { entries: [FOODS[2], PANCAKE_EST, FOODS[0]] } }]);
      const s1 = await food(SAT), c = await card();
      check(P + 'saved at once: one pancake entry (5 small) and the coffee; the Done card has "Switch to" the restaurant ones', s1.length === 2 && s1.filter(x => /Pancakes/.test(x.name)).length === 1 && s1[0].name === 'Pancakes, small' && s1[0].qty === 5 && c.done && c.alts.length === 1 && /Switch to: 1 × 3 medium Pancakes, restaurant/.test(c.alts[0]), JSON.stringify([s1.map(x => x.name), c]));
      await tap('#coachChat .donecard .lcalt button');
      const s2 = await food(SAT), c2 = await card();
      check(P + 'Switch replaces the saved entry in the log (still 2, now the restaurant ones, 520 cal) and the card follows', s2.length === 2 && s2.filter(x => /Pancakes/.test(x.name)).length === 1 && s2[0].name === 'Pancakes, restaurant' && s2[0].n[0] === 520 && s2[1].name === 'Coffee, brewed' && /Pancakes, restaurant/.test(c2.lines[0]) && /Switch to: 5 × 1 small pancake Pancakes, small/.test(c2.alts[0] || ''), JSON.stringify([s2.map(x => x.name), c2]));
      await tap('#coachChat .donecard [data-a="auto-undo"]'); await page.waitForTimeout(300); await page.clock.fastForward(500);
      check(P + 'Undo takes the switched entry off too (the day is as before)', (await food(SAT)).length === 0, JSON.stringify(await food(SAT)));
    });

    // a finger drag on a row: Chromium real touch input; WebKit has none in Playwright, so the touch events are dispatched
    const drag = async (sel, x1, y1, x2, y2) => {
      if (bn === 'chromium') { await swipe(page, x1, y1, x2, y2, 200, 8); return; }
      const loc = page.locator(sel).first(), pt = (x, y) => [{ identifier: 1, clientX: Math.round(x), clientY: Math.round(y) }];
      await loc.dispatchEvent('touchstart', { touches: pt(x1, y1), targetTouches: pt(x1, y1), changedTouches: pt(x1, y1) });
      for (let i = 1; i <= 8; i++) { const p = pt(x1 + (x2 - x1) * i / 8, y1 + (y2 - y1) * i / 8); await loc.dispatchEvent('touchmove', { touches: p, targetTouches: p, changedTouches: p }); await page.waitForTimeout(25); }
      await loc.dispatchEvent('touchend', { touches: [], targetTouches: [], changedTouches: pt(x2, y2) });
    };
    const redAround = async sel => { // red pixels in a band around the row (the row's own box and 6 px outside it)
      const b = await M(s => { const r = (document.querySelector(s).closest('.swwrap') || document.querySelector(s)).getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }, sel), clip = { x: Math.max(0, b.x - 6), y: Math.max(0, b.y - 6), width: b.width + 12, height: b.height + 12 };
      const png = await page.screenshot({ clip }), { PNG } = require('pngjs'), img = PNG.sync.read(png); let n = 0;
      for (let i = 0; i < img.data.length; i += 4) { const r = img.data[i], g = img.data[i + 1], bl = img.data[i + 2]; if (r > 170 && g < 110 && bl < 110 && r - g > 80) n++; }
      return n;
    };
    const swipeCheck = async (P, scale) => {
      const items = [{ id: 'p1', meal: 'l', name: 'Olive Garden pasta', qty: 1, unit: 'serving', n: [220, 8, 40, 3] }, { id: 'p2', meal: 'l', name: 'Marinara sauce', qty: 1, unit: 'serving', n: [70, 2, 10, 2] }];
      const store = base({ ['profiles/tyson/food/' + SAT]: { v: 1, date: SAT, items, water: 0 } });
      const init = ';(' + fakeDb.toString() + ')();Object.assign(window.__store,' + JSON.stringify(store) + ');window.__uid=' + JSON.stringify(UID) + ';' + STUB;
      if (scale) { ctx = await browser.newContext(Object.assign({}, devices['iPhone 15'], { deviceScaleFactor: scale })); page = await ctx.newPage(); await page.clock.install({ time: T(SAT + 'T14:00:00Z') }); await page.addInitScript(() => { localStorage.setItem('ml.me', JSON.stringify('tyson')); }); await page.addInitScript(init); watch(page); await page.goto(process.env.ML_URL || 'http://localhost:8765/'); await ready(); await quiet(); }
      else await open({ time: T(SAT + 'T14:00:00Z'), store: { ['profiles/tyson/food/' + SAT]: { v: 1, date: SAT, items, water: 0 } } });
      await go(page, 'fuel'); const row = '#main .fooditem[data-id="p1"]'; await page.waitForSelector(row); await page.locator(row).scrollIntoViewIfNeeded();
      const red0 = await redAround(row), b = await page.locator(row).boundingBox(), y = b.y + b.height / 2;
      await drag(row, b.x + b.width - 20, y, b.x + b.width - 200, y); await page.waitForTimeout(400);
      const open1 = await M(() => !!document.querySelector('.swwrap.open')), red1 = await redAround(row);
      await drag(row, b.x + b.width - 200, y, b.x + b.width - 10, y); await page.waitForTimeout(600); await page.clock.fastForward(400); await page.waitForTimeout(200);
      const red2 = await redAround(row), st = await M(() => { const w = document.querySelector('.swwrap'); return w ? { cls: w.className, vis: getComputedStyle(w.querySelector('.swacts')).visibility, tf: w.querySelector('.fooditem').style.transform } : null; });
      check(P + 'swiped open shows Delete; swiped back: no red pixels outside the row once settled', red0 === 0 && open1 && red1 > 0 && red2 === 0 && st && st.vis === 'hidden', JSON.stringify({ red0, open1, red1, red2, st }));
    };
    await section('G', async () => { await swipeCheck(B + ' G (' + (bn === 'webkit' ? '3x' : '2x') + ') ', 0); });
    if (bn === 'webkit') await section('G', async () => { await swipeCheck(B + ' G (1x) ', 1); });

    await section('H', async () => {
      const P = B + ' H ';
      await open({ time: T(SAT + 'T17:00:00Z') }); await coach();
      await M(r => { window.__mealReply = r; }, { items: [{ name: LONG_NAME, portion: LONG_PORTION, calories: 150, protein_g: 3, carbs_g: 10, fat_g: 11 }] });
      await send('Olive Garden house salad', [{ tool: 'log_it', args: { entries: [{ type: 'estimate', text: 'Olive Garden house salad', meal: 'lunch' }] } }]);
      const s = await food(SAT);
      check(P + 'a long name and serving are saved whole (no 60/40 character cut)', s.length === 1 && s[0].name === LONG_NAME && s[0].unit === LONG_PORTION, JSON.stringify(s.map(x => [x.name, x.unit])));
      await go(page, 'fuel'); await page.waitForSelector('#main .fooditem[data-a="food-item"]');
      const r = await M(() => { const b = document.querySelector('#main .fooditem[data-a="food-item"]'), fn = b.querySelector('.fn'), fq = b.querySelector('.fq'), lh = e => parseFloat(getComputedStyle(e).lineHeight) || 18;
        return { name: fn.textContent, unit: fq.textContent, clampN: getComputedStyle(fn).webkitLineClamp, clampQ: getComputedStyle(fq).webkitLineClamp, nLines: Math.round(fn.getBoundingClientRect().height / lh(fn)), qLines: Math.round(fq.getBoundingClientRect().height / lh(fq)), wide: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
      check(P + 'the Fuel row has the whole text, wraps to at most two lines, clean ellipsis (line clamp), no sideways scroll', r.name.startsWith(LONG_NAME) && r.unit.includes(LONG_PORTION) && r.clampN === '2' && r.clampQ === '2' && r.nLines <= 2 && r.qLines <= 2 && r.wide <= 0, JSON.stringify(r));
      const clip = await M(() => [window.MorningLaps.clipWords('word '.repeat(60), 160), window.MorningLaps.clipWords('Short name', 160)]);
      check(P + 'only runaway text is cut, at a word, with "…"', /^(word )+word…$/.test(clip[0]) && clip[0].length <= 160 && clip[1] === 'Short name', JSON.stringify(clip));
    });

    await section('T', async () => { // every coach tool under 1 KB, at most 16 tools
      const P = B + ' T ';
      await open({ time: T(SAT + 'T14:00:00Z') });
      const tools = await M(() => window.MorningLaps.chatTools('tyson', []).map(t => [t.name, new TextEncoder().encode(t.description).length, new TextEncoder().encode(JSON.stringify(t.inputSchema || {})).length]));
      const tj = await M(() => window.MorningLaps.chatTools('jacquie', []).length);
      check(P + 'every coach tool description is under 1 KB (schemas under 4 KB), at most 16 tools', tools.length <= 16 && tools.every(t => t[1] < 1024 && t[2] < 4096) && tj <= 16, JSON.stringify(tools.filter(t => t[1] > 900)));
    });

    // ---- Part 1 and Part 2 (Mon Dec 7, 7 am) ----
    const MON = '2026-12-07', MON7 = T(MON + 'T12:00:00Z'), TITLE = 'Wake my muscles up pump';
    const PUMP = [['Chest press machine', 'chestpress', 2, 12, 140], ['Lat pulldown machine', 'latpull', 2, 12, 100], ['Shoulder press machine', 'shoulderpress', 2, 12, 75], ['Leg curl machine', 'legcurl', 2, 15, 105], ['Standing calf raise', 'calf', 2, 15, 90]];
    const PUMP_ARGS = (extra) => Object.assign({ date: MON, title: TITLE, exercises: PUMP.map(x => ({ exercise: x[0], sets: x[2], reps: x[3], weight: x[4] })) }, extra || {});
    const keysOf = () => PUMP.map(x => x[1]);
    const plan = () => M(d => { const x = window.__store['profiles/tyson/plans/' + d]; return x ? JSON.parse(JSON.stringify(x)) : null; }, MON);
    const txt = sel => M(s => { const e = document.querySelector(s); return e ? e.textContent.trim().replace(/\s+/g, ' ') : null; }, sel);
    const wmKeys = () => M(() => (window.MorningLaps.wmSlots() || []).map(p => p.key));
    const pvKeys = () => M(d => { const v = window.MorningLaps.pvPlan(d); return v ? v.slots.map(p => p.key) : null; }, MON);
    const wmClose = async () => { if (await M(() => !!(window.MorningLaps.wmState() || {}).mini)) await tap('#wmPill'); await tap('[data-a="wm-quit"]'); await tap('#wmQuitKeep'); await page.clock.fastForward(600); await page.waitForTimeout(150); }; // Leave, nothing logged
    const train = async () => { await go(page, 'train'); await page.clock.fastForward(600); await page.waitForTimeout(150); };

    await section('P', async () => {
      const P = B + ' P ';
      await open({ time: MON7 }); await coach();
      const out = await send('I want to do a 30 minute Fitness+ treadmill run, then a small pump', [{ tool: 'plan_workout', args: PUMP_ARGS({ cardio: { name: 'Treadmill run', minutes: 30 } }) }]);
      const pl = await plan();
      check(P + 'the plan is saved with its name, the 5 exercises and their sets, reps and weights, and the run first',
        pl && pl.title === TITLE && pl.by === 'coach' && JSON.stringify(pl.workout.map(x => [x.key, x.sets, x.reps, x.w])) === JSON.stringify(PUMP.map(x => [x[1], x[2], x[3], x[4]])) && pl.pre && pl.pre.min === 30 && pl.pre.name === 'Treadmill run', JSON.stringify([pl, out]));
      const cd = await card();
      check(P + 'the Done card names it and says Done', cd && cd.lines.some(l => l.includes(TITLE) && l.includes('Treadmill run · 30 min')) && (await txt('#coachChat .donecard:last-of-type .lchead b')) === 'Done' && !(await page.$('#lcMiss')), JSON.stringify(cd));
      // Coach tab: the Today bar
      check(P + 'Coach Today bar shows the name', (await txt('#coachPinOpen')) && (await txt('#coachPinOpen')).includes(TITLE), await txt('#coachPin'));
      await tap('#coachPinBtn'); await page.clock.fastForward(400);
      check(P + 'Coach Today: the name, the 5 exercises, Start Workout', (await txt('#coachTodayTitle')) === TITLE && JSON.stringify(await M(() => Array.from(document.querySelectorAll('#coachTodayList li')).map(e => e.textContent))) === JSON.stringify(PUMP.map(x => x[0])) && (await txt('#coachStart')) === 'Start Workout', await txt('#coachToday'));
      // Train
      await train();
      const tr = await M(() => { const y = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top : null; }; return { pre: (document.querySelector('#preTitle') || {}).textContent, preY: y('#preRow'), rowY: y('#planRow'), title: (document.querySelector('#planRowTitle') || {}).textContent, sub: (document.querySelector('#planRowSub') || {}).textContent, start: Array.from(document.querySelectorAll('#today [data-a="plan-start"]')).map(e => e.textContent), log: (document.querySelector('#planLogIt') || {}).textContent, sw: !!document.querySelector('#today #modeSwitch'), line: (document.querySelector('#dayLine') || {}).textContent }; });
      check(P + 'Train: the run is its own item above the lift', tr.pre === 'Treadmill run · 30 min' && tr.preY != null && tr.rowY != null && tr.preY < tr.rowY, JSON.stringify(tr));
      check(P + 'Train: the row has the coach\'s name and the 5 exercises', tr.title === 'Today · ' + TITLE && PUMP.every(x => tr.sub.includes(x[0])), JSON.stringify(tr));
      check(P + 'Train: one Start Workout, "Already done? Log it", no Log It / Go Live switch', JSON.stringify(tr.start) === '["Start Workout"]' && tr.log === 'Already done? Log it' && !tr.sw, JSON.stringify(tr));
      check(P + 'Train: the day line says it is the coach\'s plan, not "Full Body A"', /Wake my muscles up pump, the coach's plan/.test(tr.line) && !/^Next lift/.test(tr.line), tr.line);
      // the lift sheet
      await tap('#planLogIt'); await page.waitForSelector('#liftSheet'); await page.waitForTimeout(300); await page.clock.fastForward(300);
      const ls = await M(ks => ({ title: document.getElementById('liftTitle').textContent, day: (document.getElementById('liftDayTitle') || {}).textContent, sub: (document.getElementById('liftDaySub') || {}).textContent,
        rx: ks.map(k => { const e = document.querySelector('#liftSheet .ex[data-ex="' + k + '"] .exrx span'); return e ? e.textContent : null; }), w: ks.map(k => (document.getElementById('w-' + k) || {}).value),
        sets: ks.map(k => document.querySelectorAll('#liftSheet [data-field="rep"][data-ex="' + k + '"]').length), old: /Squat, press, pull, core/.test(document.getElementById('liftSheet').textContent) }), keysOf());
      check(P + 'lift sheet: the coach\'s name, and "The coach\'s plan for today" in place of the program day line', ls.title === TITLE && ls.day === TITLE && ls.sub === 'The coach\'s plan for today' && !ls.old, JSON.stringify(ls));
      check(P + 'lift sheet: 2 sets, 12 or 15 reps, the planned weights filled in', JSON.stringify(ls.rx) === JSON.stringify(PUMP.map(x => '2 sets · ' + x[3] + ' reps')) && JSON.stringify(ls.w) === JSON.stringify(PUMP.map(x => String(x[4]))) && ls.sets.every(n => n === 2), JSON.stringify(ls));
      await tap('#liftClose'); await page.waitForTimeout(300); await page.clock.fastForward(400);
      // the preview
      await tap('#planRowOpen'); await page.waitForSelector('#pvSheet'); await page.waitForTimeout(300); await page.clock.fastForward(400);
      const pv = await M(() => ({ head: (document.querySelector('#pvSheet h2') || {}).textContent, rows: Array.from(document.querySelectorAll('#pvSheet .pvrow')).map(r => [r.dataset.key, r.querySelector('.pvrx').textContent]), start: (document.getElementById('pvStart') || {}).textContent, log: (document.getElementById('pvLogIt') || {}).textContent }));
      check(P + 'preview: the name, the 5 exercises with 2 × reps @ weight', pv.head === TITLE && JSON.stringify(pv.rows) === JSON.stringify(PUMP.map(x => [x[1], '2 × ' + x[3] + ' @ ' + x[4] + ' lb'])), JSON.stringify(pv));
      check(P + 'preview: Start Workout, and a small "Log it instead"', pv.start === 'Start Workout' && pv.log === 'Log it instead', JSON.stringify(pv));
      const pk = await pvKeys();
      await tap('#pvStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.clock.fastForward(2000); await page.waitForTimeout(300);
      const w0 = await M(() => ({ title: window.MorningLaps.wmState().plan.title, eye: (document.querySelector('#wm .eyebrow') || {}).textContent }));
      check(P + 'live mode: the coach\'s name, the same list as the preview', w0.title === TITLE && (w0.eye || '').includes(TITLE) && JSON.stringify(await wmKeys()) === JSON.stringify(pk) && JSON.stringify(pk) === JSON.stringify(keysOf()), JSON.stringify([w0, pk, await wmKeys()]));
      await tap('#wm .wm-btn[data-a="wm-next"]'); await page.clock.fastForward(800); await page.waitForTimeout(200);
      const w1 = await M(() => ({ name: (document.getElementById('wmName') || {}).textContent, target: (document.getElementById('wmTarget') || {}).textContent, eye: (document.querySelector('#wm .eyebrow') || {}).textContent }));
      check(P + 'live mode: Chest press machine, 2 × 12 · 140 lb', w1.name === 'Chest press machine' && /^2 × 12 · 140 lb/.test(w1.target) && w1.eye.includes(TITLE), JSON.stringify(w1));
      await wmClose();
      // the run first: one tap to log it, and the lift stays to start
      await train();
      await tap('#preLog'); await page.waitForTimeout(400); await page.clock.fastForward(1500); await quiet();
      const after = await M(d => { const k = Object.keys(window.__store).find(p => /sessions\//.test(p) && p.endsWith(d)), x = k && window.__store[k]; return { tm: x && x.treadmill, pre: !!document.getElementById('preRow'), start: (document.getElementById('planStart') || {}).textContent, title: (document.getElementById('planRowTitle') || {}).textContent }; }, MON);
      check(P + 'Log it on the run: 30 min saved, the item goes, Start Workout stays for the lift', after.tm && after.tm.minutes === 30 && !after.pre && after.start === 'Start Workout' && after.title === 'Today · ' + TITLE, JSON.stringify(after));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    await section('Q', async () => {
      for (const how of ['switch', 'keep']) {
        const P = B + ' Q ' + how + ': ';
        await open({ time: MON7 }); await train();
        // two sets of squats typed in the lift sheet first (a plain day: the check-in's "Already done? Log it")
        await tap('#checkin .cic.sug'); await page.waitForSelector('#ciPreview'); await tap('#ciLog'); await page.waitForSelector('#liftSheet'); await page.waitForTimeout(300);
        await page.fill('#w-squat', '135'); await page.fill('#r-squat-0', '8'); await page.fill('#r-squat-1', '8'); await page.waitForTimeout(200);
        await tap('#liftClose'); await page.waitForTimeout(300); await page.clock.fastForward(400);
        const before = await M(d => JSON.parse(JSON.stringify(window.MorningLaps.state.drafts[d].ex.squat)), MON);
        await coach(); const out = await send('Give me a small pump', [{ tool: 'plan_workout', args: PUMP_ARGS() }]);
        const pl = await plan(), cd = await card();
        check(P + 'nothing logged changes: the plan waits for Switch or Keep, and the coach is told so', pl && pl.choice === 'ask' && pl.title === TITLE && /Switch to the coach's plan \(keeps your logged sets\)/.test(JSON.stringify(out)) &&
          JSON.stringify(await M(d => window.MorningLaps.state.drafts[d].ex.squat, MON)) === JSON.stringify(before) && !(await M(d => window.MorningLaps.state.drafts[d].rebuild, MON)), JSON.stringify([pl, out]));
        check(P + 'the card offers Switch and Keep', JSON.stringify(await M(() => Array.from(document.querySelectorAll('#coachChat .donecard:last-of-type .lcchoice button')).map(b => b.textContent))) === JSON.stringify(['Switch to the coach\'s plan (keeps your logged sets)', 'Keep what I started']), JSON.stringify(cd));
        await train();
        check(P + 'Train offers Switch and Keep', (await txt('#planSwitch')) === 'Switch to the coach\'s plan (keeps your logged sets)' && (await txt('#planKeep')) === 'Keep what I started', await txt('#today'));
        await tap(how === 'switch' ? '#planSwitch' : '#planKeep'); await page.waitForTimeout(300); await page.clock.fastForward(800);
        const d = await M(dd => { const x = window.MorningLaps.state.drafts[dd]; return { squat: x.ex.squat, rb: x.rebuild ? x.rebuild.keys : null, rx: x.rebuild && x.rebuild.rx ? x.rebuild.rx.length : 0, choice: !!document.getElementById('planChoice'), row: (document.querySelector('#todayRows .trow b') || {}).textContent }; }, MON);
        const pl2 = await plan();
        if (how === 'switch') check(P + 'Switch: the squat sets stay, the 5 exercises are today\'s with their sets, the row has the name', JSON.stringify(d.squat) === JSON.stringify(before) && JSON.stringify(d.rb) === JSON.stringify(keysOf()) && d.rx === 5 && pl2.choice === 'switch' && !d.choice && d.row === TITLE &&
          (await M(() => window.MorningLaps.specFor('chestpress', window.MorningLaps.state.selDate).sets)) === 2, JSON.stringify([d, pl2]));
        else check(P + 'Keep: the squat sets stay, nothing of the plan is used', JSON.stringify(d.squat) === JSON.stringify(before) && !d.rb && pl2.choice === 'keep' && !d.choice && !(await M(dd => window.MorningLaps.dayWorkout('tyson', dd), MON)), JSON.stringify([d, pl2]));
        await coach();
        check(P + 'the card says what was chosen', (await txt('#coachChat .donecard:last-of-type .lcchoice')) === (how === 'switch' ? 'Switched to the coach\'s plan. Your logged sets stayed.' : 'Kept what you started.'), await txt('#coachChat .donecard:last-of-type'));
        await ctx.close(); ctx = null;
      }
    });

    await section('O', async () => {
      const P = B + ' O ';
      await open({ time: MON7 }); await coach();
      await send('small pump', [{ tool: 'plan_workout', args: PUMP_ARGS() }]);
      // as Version 40 saved it: no name on the plan, no name and no sets on the rebuild
      await M(d => { const ML = window.MorningLaps, x = ML.state.drafts[d]; delete x.rebuild.rx; delete x.rebuild.label; const p = JSON.parse(JSON.stringify(window.__store['profiles/tyson/plans/' + d])); delete p.title; ML._applyRemote('profiles/tyson/plans/' + d, p); }, MON);
      const dw = await M(d => window.MorningLaps.dayWorkout('tyson', d), MON), sp = await M(d => ['chestpress', 'legcurl'].map(k => { const s = window.MorningLaps.specFor(k, d); return [s.sets, s.lo, s.hi]; }), MON);
      check(P + 'an older save: "The coach\'s workout", 2 × 12 and 2 × 15 from the coach\'s plan', dw && dw.title === 'The coach\'s workout' && JSON.stringify(sp) === '[[2,12,12],[2,15,15]]', JSON.stringify([dw, sp]));
    });

    await section('R', async () => {
      const P = B + ' R ';
      // a plain day: one compact row (the workout and Start Workout), so Start Workout is on the first screen without
      // scrolling (WebKit: the iPhone 15 profile; Chromium: 390 x 844); its check-in preview still leads with Start Workout
      await open({ time: MON7 }); await train(); await M(() => window.scrollTo(0, 0)); await page.clock.fastForward(300);
      const c0 = await M(() => ({ row: !!document.getElementById('planRow'), sw: !!document.querySelector('#today #modeSwitch'), ci: !!document.getElementById('checkin'), add: document.getElementById('addBtn').className,
        start: Array.from(document.querySelectorAll('#today [data-a="plan-start"]')).map(e => e.textContent), title: (document.getElementById('planRowTitle') || {}).textContent, quiet: document.querySelectorAll('#planRow .quiet').length }));
      const fs0 = await M(() => { const b = document.getElementById('planStart'); if (!b) return null; const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, e = document.elementFromPoint(x, y);
        return { y: scrollY, vh: innerHeight, vw: innerWidth, top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), hit: !!(e && e.closest('#planStart')) }; });
      check(P + 'a plain lift day: Start Workout is on the first screen without scrolling (' + (bn === 'webkit' ? 'iPhone 15' : '390 x 844') + '), not under the tab bar, at least 44 px tall', !!fs0 && fs0.y === 0 && fs0.top >= 0 && fs0.bottom <= fs0.vh && fs0.h >= 44 && fs0.hit && (bn !== 'webkit' || (fs0.vw === 393 && fs0.vh === 659)), JSON.stringify(fs0));
      check(P + 'a plain lift day: one compact row, the day\'s workout and one Start Workout ("Already done? Log it" and "Not today" are in the check-in preview)', c0.row && JSON.stringify(c0.start) === '["Start Workout"]' && /^Full Body A$/.test(c0.title || '') && c0.quiet === 0, JSON.stringify(c0));
      await tap('#checkin .cic.sug'); await page.waitForSelector('#ciPreview');
      const c1 = await M(() => ({ start: (document.getElementById('ciStart') || {}).textContent, log: (document.getElementById('ciLog') || {}).textContent, prim: document.querySelectorAll('#ciGo .primary').length }));
      check(P + 'a plain lift day: no switch, the check-in\'s preview has one Start Workout and "Already done? Log it", Add is secondary', !c0.sw && c0.ci && /second/.test(c0.add) && c1.start === 'Start Workout' && c1.log === 'Already done? Log it' && c1.prim === 1, JSON.stringify([c0, c1]));
      await tap('#ciStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.clock.fastForward(1500);
      check(P + 'the check-in\'s Start Workout starts the lift live', (await M(() => window.MorningLaps.wmState().plan.kind)) === 'lift', '');
      await wmClose(); await train(); await M(() => window.scrollTo(0, 0));
      const pk0 = await pvKeys();
      await tap('#planStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.clock.fastForward(1500);
      check(P + 'a plain lift day: the row\'s Start Workout opens live mode with the preview\'s list', pk0 && pk0.length > 3 && JSON.stringify(await wmKeys()) === JSON.stringify(pk0), JSON.stringify([pk0, await wmKeys()]));
      await wmClose(); await ctx.close(); ctx = null;
      // a planned lift day: the row leads with Start Workout
      await open({ time: MON7, store: { ['profiles/tyson/plans/' + MON]: { date: MON, plan: 'lift', v: 1 } } }); await train();
      const t0 = await M(() => ({ start: Array.from(document.querySelectorAll('#today [data-a="plan-start"]')).map(e => e.textContent), log: (document.querySelector('#planRow [data-a="plan-log"]') || {}).textContent, sw: !!document.querySelector('#today #modeSwitch'), title: (document.getElementById('planRowTitle') || document.querySelector('#planRow b') || {}).textContent, add: document.getElementById('addBtn').className }));
      check(P + 'a planned lift day: one Start Workout, "Already done? Log it", no switch, Add is secondary', JSON.stringify(t0.start) === '["Start Workout"]' && t0.log === 'Already done? Log it' && !t0.sw && /Lift|Full Body A/.test(t0.title || '') && /second/.test(t0.add), JSON.stringify(t0));
      const pk = await pvKeys();
      await tap('#planStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.clock.fastForward(1500);
      check(P + 'Start Workout opens live mode with the preview\'s list', pk && pk.length > 3 && JSON.stringify(await wmKeys()) === JSON.stringify(pk), JSON.stringify([pk, await wmKeys()]));
      await wmClose(); await coach(); await page.clock.fastForward(400);
      check(P + 'the Coach Today bar has Start', !!(await page.$('#coachPinStart')), await txt('#coachPin'));
      await tap('#coachPinStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.clock.fastForward(1500);
      check(P + 'the Coach Today bar\'s Start does the same as Start Workout', JSON.stringify(await wmKeys()) === JSON.stringify(pk) && (await M(() => window.MorningLaps.wmState().plan.title)) === 'Full Body A', JSON.stringify(await wmKeys()));
      await wmClose(); await train();
      await tap('#planRow [data-a="plan-log"]'); await page.waitForSelector('#liftSheet');
      check(P + '"Already done? Log it" opens the lift sheet', (await txt('#liftTitle')) === 'Full Body A', await txt('#liftTitle'));
      await tap('#liftClose'); await page.waitForTimeout(300);
      await tap('#addBtn'); await page.waitForSelector('#ov .addsheet'); await page.waitForTimeout(250);
      check(P + 'the Log it / Start live switch is in the Add sheet', JSON.stringify(await M(() => Array.from(document.querySelectorAll('#ov #modeSwitch button')).map(b => b.textContent))) === '["Log It","Start Live"]', await txt('#ov'));
      await tap('#ov [data-a="mode-set"][data-v="live"]'); await page.waitForTimeout(300); await page.clock.fastForward(400);
      await tap('#addCardio'); await page.waitForTimeout(250);
      check(P + 'with Start live on, Cardio still starts live from the Add sheet', !!(await page.$('#addCardioList')), await txt('#ov'));
      await ctx.close(); ctx = null;
      for (const [pl, main] of [['cardio', 'Start Treadmill run'], ['rest', 'Log activity']]) {
        await open({ time: MON7, store: { ['profiles/tyson/plans/' + MON]: { date: MON, plan: pl, v: 1 } } }); await train();
        const m = await M(() => Array.from(document.querySelectorAll('#planRow .primary')).map(e => e.textContent));
        check(P + 'a ' + pl + ' day\'s main action: ' + main, JSON.stringify(m) === JSON.stringify([main]), JSON.stringify(m));
        if (pl === 'cardio') { await tap('#planStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); check(P + 'Start Treadmill run starts it live', (await M(() => window.MorningLaps.wmState().plan.kind)) !== 'lift', ''); await wmClose(); }
        else { await tap('#planStart'); await page.waitForSelector('#ov .addsheet'); check(P + 'Log activity opens the Add sheet', true); }
        await ctx.close(); ctx = null;
      }
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    await section('K', async () => {
      const P = B + ' K ';
      await open({ live: true, time: at(WED) + 3.5 * 3600000 });
      const st = () => M(() => { const w = window.MorningLaps.wmState(), el = document.getElementById('wm'); return w ? { view: w.view, i: w.i, warm: w.warm, mini: !!w.mini, hidden: el.hidden, name: (el.querySelector('#wmName') || {}).textContent || '' } : { closed: true, hidden: el.hidden }; });
      const banners = () => M(() => { const e = document.getElementById('errBar'), f = document.getElementById('wmFail'); return { err: e && !e.hidden ? e.textContent : null, fail: f ? f.textContent : null, errs: window.MorningLaps.v37.errs.map(x => x.a + ': ' + x.msg) }; });
      const hide = async ms => {
        await M(() => { window.__vis = 'hidden'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__vis }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__vis === 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
        await page.clock.fastForward(ms || 2000); await page.waitForTimeout(100);
      };
      const iosReload = async () => {
        const acctDrafts = await M(p => window.__store[p], DRAFTS);
        await page.addInitScript(([p, d]) => { if (window.__v41once) return; window.__v41once = true; ['ml.drafts', 'ml.drafts.jacquie', 'ml.wm'].forEach(k => localStorage.removeItem(k)); window.__store[p] = d; }, [DRAFTS, acctDrafts]);
        await page.reload(); await ready(); await page.waitForTimeout(300); await quiet();
      };
      const resume = async () => { const s = await st(); if (s.closed) { await go(page, 'train'); await page.clock.fastForward(600); await page.waitForTimeout(250); await tap('#wmResume'); } else if (s.mini) await tap('#wmPill'); return st(); };
      const rowSel = (k, a, v) => '#wm .wm-raterow[data-k="' + k + '"] [data-a="' + a + '"][data-' + (a === 'wm-rate' ? 'f' : 't') + '="' + v + '"]';
      await go(page, 'coach'); await page.waitForSelector('#coachPinOpen'); await page.tap('#coachPinOpen'); await page.waitForSelector('#pvSheet'); /* a plain day has no Train row: the Coach Today bar opens the preview */ await page.waitForTimeout(500);
      await tap('#pvStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.clock.fastForward(3000); await page.waitForTimeout(300);
      await tap('[data-a="wm-warm"][data-d="1"]'); const warm = (await st()).warm;
      await tap('#wmWarmLog'); const s0 = await st();
      check(P + 'from the preview: the warm-up logs, the first lift shows', s0.i === 0 && !/Warm-up/.test(s0.name), JSON.stringify(s0));
      await page.clock.fastForward(2500);
      await hide(10 * 60000); await iosReload();
      const s1 = await resume(), m1 = await M(d => { const x = window.MorningLaps.state.drafts[d]; return x && x.tm.minutes; }, WED);
      check(P + 'reload and resume: the first lift, warm-up minutes kept', s1.view === 'main' && s1.i === 0 && m1 === String(warm), JSON.stringify([s1, m1]));
      let ok = true; const t = async sel => { const r = await tap(sel); if (!r) { ok = false; console.log('  not under the finger:', sel); } return r; };
      await t('[data-a="wm-w"][data-d="1"]'); await t('[data-a="wm-w"][data-d="-1"]'); await t('[data-a="wm-r"][data-d="1"]'); await t('[data-a="wm-r"][data-d="-1"]');
      await t('#wmMin'); await t('#wmPill'); await t('[data-a="wm-quit"]'); await t('#wmQuitBack');
      await t('[data-a="wm-prev"]'); await t('.wm-nav [data-a="wm-next"]');
      await t('#wmLog'); if ((await st()).view === 'rest') await t('#wmRestSkip');
      await t('#wmNext'); await t('#wmLog'); if ((await st()).view === 'rest') await t('#wmRestSkip');
      const s2 = await st();
      check(P + 'every button answers on the lift screens', ok && s2.view === 'main' && s2.i === 1, JSON.stringify(s2));
      await t('#wmFinish'); await page.clock.fastForward(1500);
      const rows = await M(() => Array.from(document.querySelectorAll('#wm .wm-raterow')).map(r => ({ k: r.dataset.k })));
      for (const r of rows) await tap(rowSel(r.k, 'wm-rate', 'right'));
      await tap(rowSel(rows[0].k, 'wm-thumb', '1'));
      const ts = await t('#wmSave'); await page.clock.fastForward(1500); await page.waitForTimeout(200);
      const rec = await M(d => { const x = window.__store['sessions/' + d]; return x ? JSON.parse(JSON.stringify(x.rate || {})) : null; }, WED);
      if (await page.$('#wmDoneBtn')) await t('#wmDoneBtn');
      const bn2 = await banners(), s3 = await st();
      check(P + 'finish, rate, save: every rating saved, closed, no banner, nothing threw', ts && rows.length === 2 && rec && rows.every(r => (rec[r.k] || {}).f === 'right') && (rec[rows[0].k] || {}).t === 1 && s3.closed && !bn2.err && !bn2.fail && bn2.errs.length === 0, JSON.stringify([rows.length, rec, s3, bn2]));
    });

    if (sendClicks) console.log('  ' + B + ': Send needed a programmatic click ' + sendClicks + ' times (WebKit harness)');
    check(B + ' no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    await browser.close();
  }
  process.exit(finish('v41') ? 1 : 0);
})();
