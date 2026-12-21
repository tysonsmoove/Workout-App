// Version 33 checks: a live workout keeps its own list. Coach changes, "never use this exercise", Taken, skips and
// parks edit that list; nothing rebuilds it from the program day while the workout runs; the place on screen is the
// exercise, not a number. Sections: Tyson's six steps (L), changes that stack and sheet closes that change nothing
// (S), Undo in reverse order (U), reload mid-workout (R), Finish saves the list shown (F), the tab bar that stays
// small after scrolling down (N), and a scripted 15-minute session (Z). The seed is the version 26 suite's own. The
// coach is the test stub: it runs the page's own tool functions in the order a test scripts them, so these checks prove
// what the tools do, not what a real coach would write.
// Run: node tests/v33.test.js   (ML_ONLY=L runs just that section)
const fs = require('fs');
const { chromium, check, T, newPage, go, finish, fakeDb, capStub, swipe } = require('./helpers');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, local, STUB, WED, at } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, STUB, WED, at, plus };')(T, fakeDb, capStub);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

(async () => {
  const browser = await chromium.launch();
  let ctx, page; const consoleErrors = [];
  const watch = p => { p.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) consoleErrors.push(m.text()); }); p.on('pageerror', e => consoleErrors.push(e.message)); };
  const ready = async () => { await page.waitForFunction(() => window.MorningLaps && (window.MorningLaps.state.ready || window.MorningLaps.state.storage === 'local')); await page.clock.fastForward(2500); };
  const open = async opts => { ({ ctx, page } = await newPage(browser, Object.assign({ time: at(WED) }, opts))); watch(page); await ready(); return page; };
  const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
  const section = async (tag, fn) => {
    if (only && !only.includes(tag)) return;
    try { await fn(); } catch (e) { if (process.env.ML_STACK) console.log(e.stack); check(tag + ' ran to the end', false, String(e && e.message || e).split('\n')[0]); }
    try { if (ctx) await ctx.close(); } catch (e) { /* already closed */ }
  };
  const M = (f, a) => page.evaluate(f, a);
  let swipeMiss = 0;
  const send = async (text, script, reply) => {
    await M(([s, r]) => { window.__chatScript = s; window.__chatText = r || 'Done.'; window.__chatToolOut = null; }, [script, reply || null]);
    const n0 = await M(() => (window.__chatAsked || []).length);
    const pre = (await page.$('#chatSheet')) ? '#chatSheet ' : '';
    await page.fill(pre + '#chatText', text); await page.click(pre + '#chatSend');
    await page.waitForFunction(n => (window.__chatAsked || []).length > n && window.__chatToolOut && !Object.values(window.MorningLaps.chatBusy).some(Boolean), n0);
    await page.waitForTimeout(350);
    return M(() => window.__chatToolOut);
  };
  const tysonSeed = () => local(seedDocs({ tProfile: { tips: 'off', plan: 'program' }, jProfile: { tips: 'off' } }));
  // what the screen shows, what the draft stores, and what is saved on the phone, read together
  const st = () => M(d => {
    const X = window.MorningLaps, w = X.wmState(); if (!w) return null;
    const s = X.wmSlots(), p = s[w.i], dr = X.state.drafts[d] || {}, wl = dr.wlist || null, sw = dr.swaps || {};
    const saved = (JSON.parse(localStorage.getItem('ml.drafts') || '{}')[d] || {}).wlist || null;
    const nm = document.getElementById('wmName'), pill = document.getElementById('wmPill');
    return { view: w.view, i: w.i, mini: !!w.mini, key: p ? p.key : null, keys: s.map(x => x.key),
      stored: wl ? wl.list.map(x => (sw[x.base] != null ? sw[x.base] : x.key)) : null, cur: wl ? wl.cur : null,
      savedSame: JSON.stringify(saved) === JSON.stringify(wl), name: nm && !w.mini ? nm.firstChild.textContent.trim() : null,
      exName: p ? X.EX[p.key].name : null, pill: w.mini && pill ? pill.textContent : null };
  }, WED);
  // the three agree: the screen shows the stored exercise, the list on screen is the stored list, and the phone has saved it
  const agree = s => !!s && s.stored && same(s.keys.slice().sort(), s.stored.slice().sort()) && s.cur === s.key && s.savedSame && (s.mini ? (!s.key || s.pill.indexOf(s.exName) >= 0 || s.view !== 'main') : (s.view !== 'main' || s.i < 0 || s.name === s.exName));
  const waitView = v => page.waitForFunction(x => { const w = window.MorningLaps.wmState(); return (w ? w.view : null) === x; }, v);
  const liveLift = async () => {
    await go(page, 'train'); await page.click('#addBtn'); await page.click('#addLift'); await page.waitForSelector('#liftSheet');
    if (!(await page.$('#wmStart'))) { await page.click('#kindSeg [data-kind]:not([data-kind="cardio"]):not([data-kind="rest"])'); await page.waitForSelector('#wmStart'); }
    await page.click('#wmStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState());
    await page.clock.fastForward(2600); await waitView('main');
    if ((await st()).i < 0) await page.click(await page.$('#wmWarmSkip') ? '#wmWarmSkip' : '[data-a="wm-next"]');
    await page.waitForSelector('#wmLog');
  };
  const ask = async () => { await page.click('#wmAsk'); await page.waitForSelector('#chatSheet'); };
  const closeSheet = async () => { await page.click('#ov [data-a="ov-close"]'); await page.waitForTimeout(300); };
  const swipeSheet = async () => { const b = await page.$eval('#ov .ov', e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }); await swipe(page, b.x + b.w / 2, b.y + 14, b.x + b.w / 2, b.y + b.h * 0.7, 200); await page.waitForTimeout(400); if (await page.$('#chatSheet')) { swipeMiss++; await closeSheet(); } }; // a long chat scrolled down takes the swipe as a scroll (as in version 32): then the close button
  const tap = async a => { await page.$eval('#wm [data-a="' + a + '"], #wmPill [data-a="' + a + '"], [data-a="' + a + '"]', e => e.click()); await page.waitForTimeout(150); }; // the button's own click, so it also works while the coach sheet is over live mode
  // log every set of the exercise on screen (skipping each rest), then Next
  const doExercise = async () => {
    const k0 = (await st()).key;
    for (let g = 0; g < 12; g++) {
      if (await page.$('#wmRestSkip')) { await page.$eval('#wmRestSkip', e => e.click()); await page.waitForTimeout(120); continue; }
      const s = await st(); if (s.key !== k0) break;
      if (await page.$('#wmLog')) { await page.$eval('#wmLog', e => e.click()); await page.waitForTimeout(120); continue; }
      await tap('wm-next'); break;
    }
    if (await page.$('#wmRestSkip')) { await page.$eval('#wmRestSkip', e => e.click()); await page.waitForTimeout(120); }
  };
  const nextPrev = async (tag, s0) => { // Next then Back lands on the same exercise with the same list
    if (s0.i >= s0.keys.length - 1) return true;
    await tap('wm-next'); const a = await st(); await tap('wm-prev'); const b = await st();
    const ok = a.key === s0.keys[s0.i + 1] && same(a.keys, s0.keys) && b.key === s0.key && same(b.keys, s0.keys) && agree(a) && agree(b);
    if (!ok) console.log('   ' + tag, JSON.stringify([s0.key, a.key, b.key]));
    return ok;
  };

  /* --- L: Tyson's six steps, exactly --- */
  await section('L', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed() + STUB });
    await liveLift();
    const s1 = await st();
    check('L1 a live lift starts on its first exercise and stores its own list', agree(s1) && s1.i === 0 && s1.stored.length === s1.keys.length, JSON.stringify(s1));
    check('L1 Next and Back', await nextPrev('L1', s1));
    await ask();
    await send('Make today a pull day', [{ tool: 'change_today', args: { day: 'pull' } }]);
    const s2 = await st();
    check('L2 the coach\'s change is in the live list at once, on its first exercise', agree(s2) && !same(s2.keys, s1.keys) && s2.i === 0, JSON.stringify([s1.keys, s2.keys, s2.key]));
    await swipeSheet();
    const s2b = await st();
    check('L2 swiping the sheet down keeps the changed workout and the place', agree(s2b) && same(s2b.keys, s2.keys) && s2b.key === s2.key && !(await page.$('#chatSheet')), JSON.stringify(s2b));
    check('L2 Next and Back', await nextPrev('L2', s2b));
    await doExercise(); const s3a = await st(); await doExercise(); const s3 = await st();
    check('L3 two exercises later the list is the same and the screen is on the third', agree(s3a) && agree(s3) && same(s3.keys, s2.keys) && s3.key === s2.keys[2], JSON.stringify([s3a.key, s3.key, s3.keys]));
    check('L3 Next and Back', await nextPrev('L3', s3));
    const target = s3.keys[s3.i + 1], tname = await M(k => window.MorningLaps.EX[k].name, target);
    await ask();
    await send('I never want to do ' + tname, [{ tool: 'swap_exercise', args: { from: target, when: 'always' } }]);
    const s4 = await st(), sw = await M(() => window.MorningLaps.state.settings.swaps || {});
    const exp4 = s3.keys.map(k => (k === target ? sw[target] : k));
    check('L4 "never use ' + tname + '": saved for the future, replaced in today\'s list (not started), nothing else rebuilt', !!sw[target] && sw[target] !== target && same(s4.keys, exp4) && agree(s4), JSON.stringify([target, sw, s4.keys]));
    check('L4 the place did not move', s4.key === s3.key, JSON.stringify([s3.key, s4.key]));
    check('L4 Next and Back', await nextPrev('L4', s4));
    await closeSheet();
    const s5 = await st();
    check('L5 closing the coach sheet: the list does not jump back to the original workout', agree(s5) && same(s5.keys, exp4) && s5.key === s3.key && !same(s5.keys, s1.keys), JSON.stringify(s5.keys));
    check('L5 Next and Back', await nextPrev('L5', s5));
    await tap('wm-next'); const s6 = await st();
    check('L6 Next shows the next exercise of the same workout (the replacement), not a different workout', agree(s6) && same(s6.keys, exp4) && s6.key === sw[target], JSON.stringify(s6));
    await tap('wm-prev'); const s6b = await st();
    check('L6 Back returns to the same exercise', s6b.key === s3.key && same(s6b.keys, exp4));
  });

  /* --- S and U: changes stack; sheet closes change nothing; Undo in reverse order --- */
  await section('S', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed() + STUB });
    await liveLift();
    const s0 = await st(), snaps = [];
    await ask();
    snaps.push(await st());
    await send('Pull day instead', [{ tool: 'change_today', args: { day: 'pull' } }]);
    const a = await st();
    await doExercise(); // on to the second exercise before the next change
    snaps.push(await st());
    const drop = a.keys[3], dname = await M(k => window.MorningLaps.EX[k].name, drop);
    await send('No ' + dname + ' today', [{ tool: 'change_today', args: { drop: [dname] } }]);
    const b = await st();
    check('S1 a second change applies to the list the first change left (one exercise out, nothing else moved)', agree(b) && same(b.keys, a.keys.filter(k => k !== drop)) && b.key === snaps[1].key, JSON.stringify([a.keys, b.keys, b.key]));
    await doExercise();
    snaps.push(await st());
    const nv = await M(([ks, i]) => { const X = window.MorningLaps; return ks.slice(i + 1).find(k => X.alts(k).some(a => !ks.includes(a))) || null; }, [b.keys, (await st()).i]), nname = await M(k => window.MorningLaps.EX[k].name, nv); // one after the place, not started, with a stand-in
    await send('Never give me ' + nname + ' again', [{ tool: 'swap_exercise', args: { from: nv, when: 'always' } }]);
    const c = await st(), sw = await M(() => window.MorningLaps.state.settings.swaps || {});
    const exp = b.keys.map(k => (k === nv ? sw[nv] : k));
    check('S2 two coach changes plus "never use": the list is the stacked result', agree(c) && same(c.keys, exp) && c.key === snaps[2].key, JSON.stringify([exp, c.keys]));
    for (let k = 0; k < 3; k++) { await closeSheet(); await ask(); }
    await closeSheet();
    await tap('wm-mini'); await page.waitForTimeout(200); const cm = await st(); await page.click('#wmPill'); await page.waitForTimeout(250);
    await go(page, 'compete'); await go(page, 'train'); // Version 43: the Fuel tab is gone, so the tab switch goes through Compete
    const c2 = await st();
    check('S3 closing the sheet 3 times, minimizing, expanding and switching tabs change nothing', agree(cm) && agree(c2) && same(c2.keys, c.keys) && c2.key === c.key && !c2.mini, JSON.stringify([cm.keys, c2.keys, c2.key]));
    // U: Undo each change, newest first: the list and the place from before that change come back each time
    await ask();
    const cards = await M(() => document.querySelectorAll('#chatSheet .donecard [data-a="auto-undo"]').length);
    check('U0 each change has its own Undo', cards >= 3, String(cards));
    const logged = () => M(() => { const X = window.MorningLaps, w = X.wmState(), e = (X.state.drafts[w.date] || {}).ex || {}, o = {}; Object.keys(e).sort().forEach(k => { const r = (e[k].reps || []).filter(x => x !== '' && x != null); if (r.length) o[k] = r.map(Number); }); return o; });
    const done0 = await logged(); let keptAll = []; check('U0b two exercises have sets logged before the Undos', Object.keys(done0).length === 2, JSON.stringify(done0));
    for (let k = 2; k >= 0; k--) {
      await M(n => { const b = document.querySelectorAll('#chatSheet .donecard [data-a="auto-undo"]')[n]; if (b) b.click(); }, k);
      await page.waitForTimeout(500);
      const yes = await page.$('#chatSheet [data-a="auto-undo"][data-yes]'); if (yes) { await yes.click(); await page.waitForTimeout(500); }
      const u = await st();
      // Version 44 (V44-25): sets logged after a change are never thrown away by its Undo. An exercise only that change
      // brought in, with sets logged since, stays in the list with its sets; everything else is as it was before
      const done = await logged(), kept = Object.keys(done).filter(x => !snaps[k].keys.includes(x)); keptAll = kept;
      check('U' + (3 - k) + ' Undo change ' + (k + 1) + ': list and place from before it' + (kept.length ? ', plus what was logged since' : ''), agree(u) && same(u.keys.filter(x => !kept.includes(x)), snaps[k].keys) && kept.every(x => u.keys.includes(x)) && same(done, done0) && (u.key === snaps[k].key || kept.includes(u.key)), JSON.stringify([snaps[k].key, u.key, snaps[k].keys, u.keys, done0, done]));
    }
    const uk = await st();
    check('U4 after every Undo the workout is the one first started plus the one exercise done since, and the "never use" setting is gone', keptAll.length === 1 && same(uk.keys.filter(x => !keptAll.includes(x)), s0.keys) && !(await M(k => (window.MorningLaps.state.settings.swaps || {})[k], nv)), JSON.stringify(uk.keys));
  });

  /* --- R and F: reload mid-workout; Finish saves the list shown --- */
  await section('R', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed() + STUB });
    await liveLift();
    await ask(); await send('Pull day', [{ tool: 'change_today', args: { day: 'pull' } }]);
    const tg = (await st()).keys[4], tn = await M(k => window.MorningLaps.EX[k].name, tg);
    await send('Never ' + tn, [{ tool: 'swap_exercise', args: { from: tg, when: 'always' } }]);
    await closeSheet(); await doExercise(); await doExercise();
    const r0 = await st();
    await page.reload(); await ready();
    if (!(await M(() => !!window.MorningLaps.wmState()))) { const b = await page.$('[data-a="wm-resume"]'); if (b) { await b.click(); await page.waitForTimeout(300); } }
    await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.waitForTimeout(300);
    const r1 = await st();
    check('R1 reload mid-workout keeps the list and the place', agree(r1) && same(r1.keys, r0.keys) && r1.key === r0.key, JSON.stringify([r0.key, r1.key, r0.keys, r1.keys]));
    if (r1.mini) { await page.click('#wmPill'); await page.waitForTimeout(250); } // it comes back minimized, as before
    const r2 = await st();
    check('R2 opened again after the reload: same list, same exercise on screen', agree(r2) && same(r2.keys, r0.keys) && r2.key === r0.key && !r2.mini, JSON.stringify(r2));
    await doExercise();
    const shown = (await st()).keys;
    await tap('wm-finish'); await page.waitForSelector('#wmFinishTitle');
    await tap('wm-save'); await page.waitForFunction(() => { const w = window.MorningLaps.wmState(); return w && w.saved; }, null, { timeout: 5000 });
    const sess = await M(d => { const all = JSON.parse(localStorage.getItem('ml.sessions') || '{}'), x = all[d] || (Array.isArray(all) ? all.find(s => s.date === d) : null); return x || window.MorningLaps.state.sessions[d] || null; }, WED);
    check('F1 Finish saves exactly the list shown', !!sess && same(sess.planned.slice().sort(), shown.slice().sort()) && Object.keys(sess.ex).every(k => shown.includes(k)), JSON.stringify([shown, sess && sess.planned, sess && Object.keys(sess.ex)]));
  });

  /* --- N: the tab bar and the live pill stay small after scrolling down --- */
  await section('N', async () => {
    await open({ me: 'tyson', init: tysonSeed() });
    await go(page, 'train'); await M(() => document.getElementById('main').insertAdjacentHTML('beforeend', '<div style="height:2000px"></div>'));
    const mini = () => M(() => document.getElementById('tabs').classList.contains('mini'));
    await M(() => scrollTo(0, 200)); await page.waitForTimeout(60); await M(() => scrollTo(0, 400)); await page.waitForTimeout(60);
    const a = await mini(); await page.clock.runFor(2000); await page.waitForTimeout(100);
    check('N1 scroll down then stop: still small 2 seconds later', a && (await mini()));
    await M(() => scrollTo(0, 340)); await page.waitForTimeout(80);
    check('N2 scroll up: full size', !(await mini()));
    await M(() => scrollTo(0, 600)); await page.waitForTimeout(60); await M(() => scrollTo(0, 800)); await page.waitForTimeout(60);
    await M(() => scrollTo(0, 0)); await page.waitForTimeout(80);
    check('N3 at the top: full size', !(await mini()));
    await M(() => scrollTo(0, 600)); await page.waitForTimeout(60); await M(() => scrollTo(0, 900)); await page.waitForTimeout(60);
    // Version 43: the Fuel tab is gone, so the first tap goes to Compete
    const m4 = await mini(); await page.click('#tabs a[data-tab="compete"]'); await page.waitForFunction(() => window.MorningLaps.state.tab === 'compete'); await page.waitForTimeout(100);
    check('N4 a tap on the small bar opens it and switches tabs on the first tap', m4 && !(await mini()), String(m4));
    // with a live workout minimized: the pill shrinks with the bar and stays small
    await liveLift(); await tap('wm-mini'); await page.waitForTimeout(250);
    await M(() => document.getElementById('main').insertAdjacentHTML('beforeend', '<div style="height:2000px"></div>'));
    await M(() => scrollTo(0, 200)); await page.waitForTimeout(60); await M(() => scrollTo(0, 420)); await page.waitForTimeout(60);
    await page.clock.runFor(2000); await page.waitForTimeout(300);
    const pw = await M(() => { const p = document.getElementById('wmPill'); return { mini: document.getElementById('tabs').classList.contains('mini'), w: Math.round(p.getBoundingClientRect().width), shown: !p.hidden }; });
    check('N5 with the live pill: scroll down and stop, the bar and the pill stay small 2 seconds later', pw.mini && pw.shown && pw.w < 390 - 28, JSON.stringify(pw));
    await page.click('#tabs a.on'); await page.waitForTimeout(150);
    check('N6 a tap on the small bar beside the pill opens the bar', !(await mini()) && (await M(() => !!window.MorningLaps.wmState() && window.MorningLaps.wmState().mini)));
    // the app's own scroll (going back to a tab's saved place) never shrinks it
    // Version 43: the Fuel tab is gone, so the round trip goes through Compete
    await M(() => scrollTo(0, 500)); await page.waitForTimeout(60); await go(page, 'compete'); await page.waitForTimeout(60); await go(page, 'train'); await page.waitForTimeout(120);
    const y = await M(() => window.scrollY);
    check('N7 coming back to a tab at its saved place leaves the bar full size', !(await mini()), String(y));
  });
  await section('N8', async () => { // reduced motion and the "top" position are as before: never small
    await open({ me: 'tyson', init: tysonSeed(), reducedMotion: 'reduce' });
    await go(page, 'train'); await M(() => document.getElementById('main').insertAdjacentHTML('beforeend', '<div style="height:2000px"></div>'));
    await M(() => scrollTo(0, 200)); await page.waitForTimeout(60); await M(() => scrollTo(0, 500)); await page.waitForTimeout(80);
    check('N8 reduced motion: the bar never shrinks', !(await M(() => document.getElementById('tabs').classList.contains('mini'))));
  });

  /* --- Z: a scripted 15-minute live session as Tyson; after every step the screen, the stored list and the saved copy agree --- */
  await section('Z', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed() + STUB });
    const bad = []; let n = 0;
    const step = async (label, fn) => { n++; await fn(); await page.clock.fastForward(36000); const s = await st(); if (!agree(s)) bad.push(label + ' ' + JSON.stringify(s)); return s; };
    await step('start', liveLift);
    await step('ask: pull day', async () => { await ask(); await send('pull day please', [{ tool: 'change_today', args: { day: 'pull' } }]); });
    await step('close sheet', closeSheet);
    await step('exercise 1', doExercise);
    await step('minimize', () => tap('wm-mini'));
    await step('tab: compete', () => go(page, 'compete')); // Version 43: the Fuel tab is gone, Compete takes its place in the walk
    await step('tab: coach', () => go(page, 'coach'));
    await step('tab: train', () => go(page, 'train'));
    await step('expand', async () => { await page.click('#wmPill'); await page.waitForTimeout(250); });
    let s = await st();
    await step('taken: swap', async () => { await tap('wm-swap'); const b = await page.$('#wmSwaps [data-a="wm-swapto"]'); if (b) { await b.click(); await page.waitForTimeout(200); } else { const x = await page.$('#wmChangeSheetX'); if (x) await x.click(); } }); // version 45: the Change button
    await step('exercise 2', doExercise);
    s = await st();
    const park = s.key;
    await step('park via coach', async () => { await ask(); await send('do this one later', [{ tool: 'live_workout', args: { action: 'park', exercise: await M(k => window.MorningLaps.EX[k].name, park) } }]); });
    await step('close sheet', closeSheet);
    s = await st();
    const skip = s.keys[s.keys.length - 1];
    await step('skip via coach', async () => { await ask(); await send('skip the last one', [{ tool: 'live_workout', args: { action: 'skip', exercise: await M(k => window.MorningLaps.EX[k].name, skip) } }]); });
    await step('swipe sheet down', swipeSheet);
    s = await st();
    const nv = await M(([ks, i]) => { const X = window.MorningLaps; return ks.slice(i + 1).find(k => X.alts(k).some(a => !ks.includes(a))) || ks[ks.length - 1]; }, [s.keys, s.i]);
    await step('never use', async () => { await ask(); await send('never again', [{ tool: 'swap_exercise', args: { from: nv, when: 'always' } }]); });
    await step('close sheet', closeSheet);
    await step('reopen and close', async () => { await ask(); await closeSheet(); });
    await step('reload', async () => { await page.reload(); await ready(); if (!(await M(() => !!window.MorningLaps.wmState()))) { const b = await page.$('[data-a="wm-resume"]'); if (b) await b.click(); } await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.waitForTimeout(300); });
    await step('expand after reload', async () => { if ((await st()).mini) { await page.click('#wmPill'); await page.waitForTimeout(250); } });
    await step('exercise 3', doExercise);
    await step('next', () => tap('wm-next'));
    await step('back', () => tap('wm-prev'));
    await step('exercise 4', doExercise);
    await step('minimize', () => tap('wm-mini'));
    await step('expand', async () => { await page.click('#wmPill'); await page.waitForTimeout(250); });
    const before = await st();
    const ms = await M(() => window.MorningLaps.wmState().ms || 0);
    await tap('wm-finish'); await page.waitForSelector('#wmFinishTitle');
    await tap('wm-save'); await page.waitForFunction(() => { const w = window.MorningLaps.wmState(); return w && w.saved; }, null, { timeout: 5000 });
    const sess = await M(d => { const all = JSON.parse(localStorage.getItem('ml.sessions') || '{}'); return all[d] || window.MorningLaps.state.sessions[d] || null; }, WED);
    const savedOk = !!sess && same(sess.planned.slice().sort(), before.keys.slice().sort()) && Object.keys(sess.ex).every(k => before.keys.includes(k));
    if (!savedOk) bad.push('finish ' + JSON.stringify([before.keys, sess && sess.planned]));
    const mins = sess ? sess.liveMin : null;
    console.log('   Z: ' + n + ' steps, ' + mins + ' live minutes, swipes taken as a scroll ' + swipeMiss + ', list ' + before.keys.join(','));
    check('Z ' + n + ' steps of a 15-minute session: the screen, the stored list and the saved copy agree after every step, and Finish saves the list shown', bad.length === 0 && savedOk && mins >= 15, bad.slice(0, 3).join(' | ') + ' ms=' + ms);
  });

  check('no page errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  await browser.close();
  process.exit(finish('v33') ? 1 : 0);
})();
