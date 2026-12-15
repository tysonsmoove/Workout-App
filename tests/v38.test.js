// Version 38 checks: a live workout restored from read-only database data.
// fakeDb (helpers.js) now hands back deep-frozen data on every snapshot, as the real runtime does.
// Runs in WebKit as an iPhone 15 (Playwright's device profile: touch, real taps) and in Chromium (390 x 844, touch).
// The seed is the version 26 suite's own (Wed Dec 9), in account mode, signed in (window.__uid), so drafts are mirrored
// to data/users/<uid>/drafts.
//   L  two plans: the program's own lift (A) and Tyson's Dec 3 plan doc with his settings (B). Start a live lift from the
//      Workout Preview, wait for the draft to reach the account, hide the page, then reload it as iOS does with this
//      page's own storage emptied, so the live draft comes back only from the account's (frozen) drafts doc. Resume,
//      then tap −, +, ⌄ (and the pill), ✕, Back, Log Warm-Up, Back to the warm-up, Skip, log a set, the rest, Next,
//      a set, Finish, Save, Done. Every button works, no banner, and the saved session has the sets.
//   K  the smoke test from the standing rule: preview, Log Warm-Up, hidden ten minutes, reload, resume, every button, finish
//   Z  a draft already read-only when the page holds it (deep-frozen in place): it is repaired before live mode opens,
//      with nothing lost (warm-up minutes, the frozen list, the logged set), and every button works after
//   C  nothing from the database is kept by reference: profile, settings, plans, sessions, the account drafts
// Run: node tests/v38.test.js   (ML_ONLY=L,Z; ML_BROWSER=webkit or chromium)
const fs = require('fs');
const { chromium, check, T, newPage, go, finish, fakeDb, capStub } = require('./helpers');
const { webkit } = require('playwright');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, acct, STUB, WED, at } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, acct, STUB, WED, at, plus };')(T, fakeDb, capStub);
const UID = 'u-v38', DRAFTS = 'data/users/' + UID + '/drafts';
const WK = ['shoulderpress', 'chestpress', 'seatedrow', 'cablelat', 'facepull', 'cablecurl', 'pushdown', 'latpull'].map(key => ({ key, reps: null, sets: null, w: null }));
// Version 42 made the small rest pill the default. These checks step through the full rest screen after a set, so Tyson
// has chosen Full screen under Me > Workout (workout.restView). Versions before 42 do not read it.
const PLANS = {
  A: () => seedDocs({ tProfile: { tips: 'off', plan: 'program', workout: { restView: 'full' } }, jProfile: { tips: 'off' }, today: () => ({ ['profiles/tyson/plans/' + WED]: { v: 1, date: WED, plan: 'lift', at: at(WED) } }) }),
  B: () => seedDocs({ tProfile: { tips: 'off', plan: 'program', workout: { restView: 'full' } }, jProfile: { tips: 'off' }, settings: { goal: 4, liftGoal: 2, split: 'full', startDate: '2026-11-03', swaps: { dbtri: 'pushdown' } },
    today: () => ({ ['profiles/tyson/plans/' + WED]: { date: WED, no: ['legs'], plan: 'lift', v: 1, workout: WK } }) })
};

(async () => {
  const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
  const browsers = process.env.ML_BROWSER ? [process.env.ML_BROWSER] : ['webkit', 'chromium'];
  for (const bn of browsers) {
    const browser = await (bn === 'webkit' ? webkit : chromium).launch();
    const B = bn === 'webkit' ? 'WK' : 'CR';
    let ctx, page; const errors = [];
    const watch = p => { p.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) errors.push(m.text()); }); p.on('pageerror', e => errors.push(e.message)); };
    const ready = async () => { await page.waitForFunction(() => window.MorningLaps && window.MorningLaps.state.ready); await page.clock.fastForward(2500); };
    const open = async plan => {
      ({ ctx, page } = await newPage(browser, { time: at(WED) + 3.5 * 3600000, me: 'tyson', device: bn === 'webkit' ? 'iPhone 15' : undefined, init: acct(PLANS[plan](), 'window.__uid=' + JSON.stringify(UID)) + STUB }));
      watch(page); await ready(); return page;
    };
    const section = async (tag, fn) => {
      if (only && !only.includes(tag)) return;
      try { await fn(); } catch (e) { if (process.env.ML_STACK) console.log(e.stack); check(B + ' ' + tag + ' ran to the end', false, String(e && e.message || e).split('\n')[0]); }
      try { if (ctx) await ctx.close(); } catch (e) { /* already closed */ } ctx = null;
    };
    const M = (f, a) => page.evaluate(f, a);
    const st = () => M(() => { const w = window.MorningLaps.wmState(), el = document.getElementById('wm'); return w ? { view: w.view, i: w.i, warm: w.warm, mini: !!w.mini, hidden: el.hidden, name: (el.querySelector('#wmName') || {}).textContent || '' } : { closed: true, hidden: el.hidden }; });
    const draftOf = () => M(d => { const x = window.MorningLaps.state.drafts[d]; if (!x) return null; const reps = Object.keys(x.ex || {}).reduce((n, k) => n + (x.ex[k].reps || []).filter(r => r !== '' && r != null).length, 0);
      return { wm: !!x.wm, live: !!(x.wm && x.wm.live), minutes: x.tm && x.tm.minutes, keys: x.wlist ? x.wlist.list.map(p => p.key) : [], reps, writable: window.MorningLaps.deepWritable ? window.MorningLaps.deepWritable(x) : null }; }, WED);
    const banners = () => M(() => { const e = document.getElementById('errBar'), f = document.getElementById('wmFail'); return { err: e && !e.hidden ? e.textContent : null, fail: f ? f.textContent : null, errs: window.MorningLaps.v37.errs.map(x => x.a + ': ' + x.msg) }; });
    // a real tap; checks the button is what is under the finger
    const tap = async (sel, tries = 6) => { // six: the suites' clock runs, live mode redraws every second, and under the lab's parallel load three finds could all land on a redraw
      try {
        const loc = page.locator(sel).first(); await loc.waitFor({ state: 'visible', timeout: 5000 }); await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox();
        const top = b ? await M(([x, y, s]) => { const e = document.elementFromPoint(x, y); return !!(e && e.closest(s)); }, [b.x + b.width / 2, b.y + b.height / 2, sel]) : false;
        await loc.tap(); await page.waitForTimeout(150); await page.clock.fastForward(450); return top;
      } catch (e) { // the page drew again between finding the button and tapping it: find it again
        if (tries > 1 && /not attached/.test(String(e && e.message))) { await page.waitForTimeout(100); return tap(sel, tries - 1); }
        throw e;
      }
    };
    const preview = async () => { await go(page, 'train'); await page.waitForSelector('#planRowOpen'); await page.tap('#planRowTitle'); await page.waitForSelector('#pvSheet'); await page.waitForTimeout(500); };
    const start = async () => { await tap('#pvStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.clock.fastForward(3000); await page.waitForTimeout(300); };
    const hide = async (pagehide, ms) => {
      await M(ph => { window.__vis = 'hidden'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__vis }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__vis === 'hidden' });
        document.dispatchEvent(new Event('visibilitychange')); if (ph) window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })); }, pagehide);
      await page.clock.fastForward(ms || 2000); await page.waitForTimeout(100);
    };
    // the reload iOS does in the background: this page's own storage is gone, the account keeps its drafts doc
    const iosReload = async () => {
      const acctDrafts = await M(p => window.__store[p], DRAFTS);
      await page.addInitScript(([p, d]) => { if (window.__v38once) return; window.__v38once = true; ['ml.drafts', 'ml.drafts.jacquie', 'ml.wm'].forEach(k => localStorage.removeItem(k)); window.__store[p] = d; }, [DRAFTS, acctDrafts]);
      await page.reload(); await ready(); await page.waitForTimeout(300);
      // a fresh load locks past weeks' targets, one write at a time: wait for the account to go quiet
      let last = '', same = 0;
      for (let k = 0; k < 60 && same < 3; k++) { await page.clock.fastForward(400); await page.waitForTimeout(40); const now = await M(() => JSON.stringify(Object.keys(window.__store).sort().map(p => [p, window.__store[p]]))); same = now === last ? same + 1 : 0; last = now; }
      return acctDrafts;
    };
    const resume = async () => {
      let s = await st();
      if (s.closed) { await go(page, 'train'); await page.clock.fastForward(600); await page.waitForTimeout(250); await page.waitForSelector('#wmResume');
        await tap('#wmResume'); }
      else if (s.mini) await tap('#wmPill');
      return st();
    };
    // every button, from the warm-up to the save
    const everyButton = async (P, opts) => {
      const s1 = await st();
      let top = await tap('[data-a="wm-warm"][data-d="-1"]'); const s2 = await st();
      check(P + '− works', top && s2.warm === s1.warm - 1, JSON.stringify([s1.warm, s2.warm]));
      top = await tap('[data-a="wm-warm"][data-d="1"]'); await tap('[data-a="wm-warm"][data-d="1"]'); const s3 = await st();
      check(P + '+ works', top && s3.warm === s1.warm + 1, JSON.stringify([s1.warm, s3.warm]));
      top = await tap('#wmMin'); const s4 = await st();
      check(P + '⌄ minimizes to the pill', top && s4.mini && s4.hidden, JSON.stringify(s4));
      await tap('#wmPill'); const s5 = await st();
      check(P + 'the pill brings it back', !s5.mini && !s5.hidden && s5.i === -1 && s5.warm === s3.warm, JSON.stringify(s5));
      top = await tap('[data-a="wm-quit"]'); const s6 = await st();
      check(P + '✕ asks "End early?"', top && s6.view === 'quit', JSON.stringify(s6));
      top = await tap('#wmQuitBack'); const s7 = await st();
      check(P + '"Back to the workout" works', top && s7.view === 'main' && s7.i === -1, JSON.stringify(s7));
      top = await tap('#wmWarmLog'); const s8 = await st(), d8 = await draftOf();
      check(P + 'Log Warm-Up works: the first exercise shows', top && s8.i === 0 && s8.name && !/Warm-up/.test(s8.name) && d8.minutes === String(s3.warm), JSON.stringify([s8, d8]));
      if (opts && opts.skip) {
        top = await tap('[data-a="wm-prev"]'); const s9 = await st();
        check(P + 'back to the warm-up', top && s9.i === -1, JSON.stringify(s9));
        top = await tap('.wm-nav [data-a="wm-next"]'); const s10 = await st();
        check(P + 'Skip warm-up works', top && s10.i === 0 && !/Warm-up/.test(s10.name), JSON.stringify(s10));
      }
      const first = (await st()).name;
      top = await tap('#wmLog'); const s11 = await st(), d11 = await draftOf();
      check(P + 'a set logs', top && d11.reps === 1, JSON.stringify([s11, d11.reps]));
      if (s11.view === 'rest') { top = await tap('#wmRestSkip'); check(P + 'the rest: Skip goes back to the lift', top && (await st()).view === 'main', JSON.stringify(await st())); }
      else check(P + 'the rest screen shows after a set', false, JSON.stringify(s11));
      top = await tap('#wmNext'); const s12 = await st();
      check(P + 'Next: the second lift', top && s12.i === 1 && s12.name && s12.name !== first, JSON.stringify(s12));
      await tap('#wmLog'); if ((await st()).view === 'rest') await tap('#wmRestSkip');
      top = await tap('#wmFinish'); const s13 = await st();
      check(P + 'Finish shows the finish screen', top && s13.view === 'finish', JSON.stringify(s13));
      await page.clock.fastForward(1500);
      top = await tap('#wmSave'); await page.clock.fastForward(1500); await page.waitForTimeout(200);
      const saved = await M(d => { const s = window.__store['sessions/' + d]; if (!s) return null; let n = 0; const walk = v => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.keys(v).forEach(k => { if (k === 'reps' && Array.isArray(v[k])) n += v[k].filter(r => r !== '' && r != null).length; else walk(v[k]); }); }; walk(s); return n; }, WED); // every logged rep count, wherever the record keeps it
      check(P + 'Save: the session is saved with both sets', top && saved === 2, JSON.stringify(saved));
      if (await page.$('#wmDoneBtn')) await tap('#wmDoneBtn');
      const s14 = await st();
      check(P + 'Done closes live mode', s14.closed && s14.hidden, JSON.stringify(s14));
      const bn2 = await banners();
      check(P + 'no banner, nothing threw', !bn2.err && !bn2.fail && bn2.errs.length === 0, JSON.stringify(bn2));
    };

    /* ---------- L: start, iOS reload, resume from the account's frozen drafts, every button ---------- */
    for (const plan of ['A', 'B']) {
      await section('L', async () => {
        const P = B + ' L' + plan + ' ';
        await open(plan); await preview(); await start();
        await page.clock.fastForward(2500); await page.waitForTimeout(200); // the draft reaches the account (1.5 s)
        const inAcct = await M(([p, d]) => { const x = window.__store[p]; return !!(x && x.tyson && x.tyson[d] && x.tyson[d].wm && x.tyson[d].wlist); }, [DRAFTS, WED]);
        check(P + 'the live draft is in the account drafts doc', inAcct, '');
        await hide(plan === 'A'); // A: iOS sent pagehide; B: it did not
        await iosReload();
        const fromAcct = await draftOf(); // this page's storage was emptied before the reload: the draft can only have come from the account
        check(P + 'after the reload the live draft came back from the account, writable', fromAcct && fromAcct.wm && fromAcct.keys.length > 0 && fromAcct.writable, JSON.stringify(fromAcct));
        const s = await resume();
        check(P + 'resumed: the warm-up', s.view === 'main' && s.i === -1 && !s.hidden, JSON.stringify(s));
        if (plan === 'B') check(P + 'Tyson\'s plan: no legs, his eight lifts', JSON.stringify((await draftOf()).keys) === JSON.stringify(fromAcct.keys) && fromAcct.keys.length === 8 && !fromAcct.keys.some(k => /squat|legpress|legcurl|legext|lunge|calf|rdl/.test(k)), JSON.stringify(fromAcct.keys));
        await everyButton(P, { skip: true });
      });
    }

    /* ---------- K: the standing smoke test ---------- */
    await section('K', async () => {
      const P = B + ' K ';
      await open('B'); await preview(); await start();
      await tap('[data-a="wm-warm"][data-d="1"]'); const warm = (await st()).warm;
      await tap('#wmWarmLog'); const s0 = await st();
      check(P + 'from the preview: the warm-up logs, the first lift shows', s0.i === 0 && !/Warm-up/.test(s0.name), JSON.stringify(s0));
      await page.clock.fastForward(2500);
      await hide(false, 10 * 60000); // ten minutes away
      await iosReload();
      const s1 = await resume(), d1 = await draftOf();
      check(P + 'reload and resume: the first lift, warm-up minutes kept', s1.view === 'main' && s1.i === 0 && d1.minutes === String(warm), JSON.stringify([s1, d1]));
      // every button on a lift screen
      let top = await tap('[data-a="wm-w"][data-d="1"]'); const w1 = await M(() => window.MorningLaps.wmState().w);
      top = top && await tap('[data-a="wm-w"][data-d="-1"]'); const w2 = await M(() => window.MorningLaps.wmState().w);
      check(P + 'weight − and +', top && w1 !== w2, JSON.stringify([w1, w2]));
      top = await tap('[data-a="wm-r"][data-d="1"]'); const r1 = await M(() => window.MorningLaps.wmState().r);
      top = top && await tap('[data-a="wm-r"][data-d="-1"]'); const r2 = await M(() => window.MorningLaps.wmState().r);
      check(P + 'reps − and +', top && r1 === r2 + 1, JSON.stringify([r1, r2]));
      top = await tap('#wmMin'); await tap('#wmPill'); check(P + '⌄ and the pill', top && !(await st()).mini, '');
      top = await tap('[data-a="wm-quit"]'); top = top && await tap('#wmQuitBack'); check(P + '✕ and Back', top && (await st()).view === 'main', '');
      top = await tap('[data-a="wm-prev"]'); check(P + 'Back to the warm-up', top && (await st()).i === -1, '');
      top = await tap('.wm-nav [data-a="wm-next"]'); check(P + 'and on again', top && (await st()).i === 0, '');
      await tap('#wmLog'); if ((await st()).view === 'rest') await tap('#wmRestSkip');
      await tap('#wmNext'); await tap('#wmLog'); if ((await st()).view === 'rest') await tap('#wmRestSkip');
      const tf = await tap('#wmFinish'); await page.clock.fastForward(1500); const vf = (await st()).view;
      const ts = await tap('#wmSave'); await page.clock.fastForward(1500); await page.waitForTimeout(200);
      const saved = await M(d => !!window.__store['sessions/' + d], WED);
      if (await page.$('#wmDoneBtn')) await tap('#wmDoneBtn');
      const bn2 = await banners(), s9 = await st();
      check(P + 'finish: saved, closed, no banner, nothing threw', tf && ts && vf === 'finish' && saved && s9.closed && !bn2.err && !bn2.fail && bn2.errs.length === 0, JSON.stringify([tf, ts, vf, saved, s9, bn2]));
    });

    /* ---------- Z: a draft already read-only in the app is repaired before live mode opens ---------- */
    await section('Z', async () => {
      const P = B + ' Z ';
      await open('B'); await preview(); await start();
      await tap('[data-a="wm-warm"][data-d="1"]'); await tap('[data-a="wm-warm"][data-d="1"]'); const warm = (await st()).warm;
      await tap('#wmMin');
      // as a draft restored before version 38: every part of it read-only
      await M(d => { const f = v => { if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.values(v).forEach(f); Object.freeze(v); } }; f(window.MorningLaps.state.drafts[d]); }, WED);
      const d0 = await draftOf();
      check(P + 'the draft is read-only now', !d0.writable, JSON.stringify(d0));
      await tap('#wmPill');
      const d1 = await draftOf();
      check(P + 'opening live mode repairs it: writable, nothing lost', d1.writable && d1.wm && JSON.stringify(d1.keys) === JSON.stringify(d0.keys) && (await M(() => window.MorningLaps.v38.thawed)) >= 1, JSON.stringify([d0, d1]));
      let top = await tap('[data-a="wm-warm"][data-d="1"]'); const s1 = await st();
      check(P + 'the stepper works', top && s1.warm === warm + 1, JSON.stringify(s1));
      top = await tap('#wmWarmLog'); const s2 = await st(), d2 = await draftOf();
      check(P + 'Log Warm-Up works', top && s2.i === 0 && d2.minutes === String(warm + 1), JSON.stringify([s2, d2]));
      await tap('#wmLog'); const d3 = await draftOf();
      check(P + 'a set logs', d3.reps === 1, JSON.stringify(d3));
      if ((await st()).view === 'rest') await tap('#wmRestSkip');
      // read-only again while closed (as on a load before this version), then Resume from Train
      await tap('[data-a="wm-quit"]'); await tap('#wmQuitKeep');
      await M(d => { const f = v => { if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.values(v).forEach(f); Object.freeze(v); } }; f(window.MorningLaps.state.drafts[d]); }, WED);
      await go(page, 'train'); await tap('#wmResume'); const s4 = await st(), d4 = await draftOf();
      check(P + 'Resume repairs it too: the lift where it was, the set kept', !s4.closed && s4.i === 0 && d4.writable && d4.reps === 1 && d4.minutes === String(warm + 1), JSON.stringify([s4, d4]));
      top = await tap('#wmLog'); const d5 = await draftOf();
      check(P + 'and the next set logs', top && d5.reps === 2, JSON.stringify(d5));
      const bn2 = await banners();
      check(P + 'no banner, nothing threw', !bn2.err && !bn2.fail && bn2.errs.length === 0, JSON.stringify(bn2));
    });

    /* ---------- C: nothing from the database kept by reference ---------- */
    await section('C', async () => {
      await open('B'); await preview(); await start(); await page.clock.fastForward(2500); await iosReload();
      // Version 43: the food the app still holds is the old food read once, by document, for a week scored with the earlier
      // rules (state.oldFood): the week of Dec 7 is one, and the seed has Tyson's Dec 8 food in it
      await page.waitForFunction(() => { const o = window.MorningLaps.state.oldFood; return !!(o && o.tyson && Object.values(o.tyson).some(x => x && typeof x === 'object')); }, null, { timeout: 5000 }).catch(() => {});
      const r = await M(() => { const ML = window.MorningLaps, s = ML.state, w = ML.deepWritable, d = s.data.tyson;
        return { profile: w(d.profile), settings: w(d.settings), plans: w(d.plans), sessions: w(d.sessions), food: w(d.food) && w(s.oldFood) && Object.values((s.oldFood || {}).tyson || {}).some(x => x && typeof x === 'object'), drafts: w(s.draftsBy), acct: w(s.acct), results: w(s.results) }; });
      check(B + ' C every document the app holds is writable (profile, settings, plans, sessions, food, drafts, account, results)', Object.keys(r).every(k => r[k]), JSON.stringify(r));
      const fz = await M(() => new Promise(res => window.claude.use('db').then(db => db.doc('profiles/tyson').onSnapshot(s => res(Object.isFrozen(s.data()))))));
      check(B + ' C fakeDb hands back frozen data, as the real runtime does', fz === true, String(fz));
    });

    check(B + ' no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    await browser.close();
  }
  process.exit(finish('v38') ? 1 : 0);
})();
