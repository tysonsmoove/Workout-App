// Version 37 checks: live workout buttons after leaving the app, and the safety net.
// Runs in WebKit as an iPhone 15 (Playwright's device profile: touch, real taps) and in Chromium (390 x 844, touch).
// The seed is the version 26 suite's own (Wed Dec 9) with Tyson's Dec 3 plan and settings: a lift, no legs,
// shoulder press, chest press, seated row, cable lat, face pull, cable curl, pushdown, lat pulldown; split full,
// four days a week, two lifts, started Nov 3, dumbbell triceps swapped for the pushdown.
//   R  the repro: Workout Preview (with and without a drag first), Start, the warm-up, ten minutes in another app,
//      back; then every button: −, +, ⌄ (and the pill), ✕, Back, ✕, Leave; and Log Warm-Up or Skip
//   N  a tap that iOS turns into no click still runs the button, once (Chromium: touch events built by script)
//   F  ten minutes away, then a full reload with the live draft saved: back in, the warm-up logs, the first exercise shows
//   S  the list of exercises throws: the banner, "Close live workout" back to the normal app with the draft kept,
//      Resume when it throws again opens the normal app with "Your workout is saved", and Resume once it works
//   G  any other error: "Something broke: <message>", dismissible
// Run: node tests/v37.test.js   (ML_ONLY=R,F runs those sections; ML_BROWSER=webkit or chromium runs one browser)
const fs = require('fs');
const { chromium, check, T, newPage, go, finish, fakeDb, capStub } = require('./helpers');
const { webkit } = require('playwright');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, local, acct, STUB, WED, at } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, acct, STUB, WED, at, plus };')(T, fakeDb, capStub);
const WK = ['shoulderpress', 'chestpress', 'seatedrow', 'cablelat', 'facepull', 'cablecurl', 'pushdown', 'latpull'].map(key => ({ key, reps: null, sets: null, w: null }));
const docs = () => seedDocs({ tProfile: { tips: 'off', plan: 'program' }, jProfile: { tips: 'off' }, settings: { goal: 4, liftGoal: 2, split: 'full', startDate: '2026-11-03', swaps: { dbtri: 'pushdown' } },
  today: () => ({ ['profiles/tyson/plans/' + WED]: { date: WED, no: ['legs'], plan: 'lift', v: 1, workout: WK } }) });

(async () => {
  const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
  const browsers = process.env.ML_BROWSER ? [process.env.ML_BROWSER] : ['webkit', 'chromium'];
  for (const bn of browsers) {
    const browser = await (bn === 'webkit' ? webkit : chromium).launch();
    const B = bn === 'webkit' ? 'WK' : 'CR';
    let ctx, page; const errors = [];
    const watch = p => { p.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) errors.push(m.text()); }); p.on('pageerror', e => errors.push(e.message)); };
    const ready = async () => { await page.waitForFunction(() => window.MorningLaps && (window.MorningLaps.state.ready || window.MorningLaps.state.storage === 'local')); await page.clock.fastForward(2500); };
    const open = async mode => {
      const d = docs();
      ({ ctx, page } = await newPage(browser, { time: at(WED) + 3.5 * 3600000, me: 'tyson', device: bn === 'webkit' ? 'iPhone 15' : undefined, init: (mode === 'acct' ? acct(d) : local(d)) + STUB }));
      watch(page); await ready(); return page;
    };
    const section = async (tag, fn) => {
      if (only && !only.includes(tag)) return;
      try { await fn(); } catch (e) { if (process.env.ML_STACK) console.log(e.stack); check(B + ' ' + tag + ' ran to the end', false, String(e && e.message || e).split('\n')[0]); }
      try { if (ctx) await ctx.close(); } catch (e) { /* already closed */ } ctx = null;
    };
    const M = (f, a) => page.evaluate(f, a);
    const st = () => M(() => { const w = window.MorningLaps.wmState(), el = document.getElementById('wm'); return w ? { view: w.view, i: w.i, warm: w.warm, mini: !!w.mini, hidden: el.hidden, name: (el.querySelector('#wmName') || {}).textContent || '' } : { closed: true, hidden: el.hidden, tab: window.MorningLaps.state.tab }; });
    const draftOf = () => M(d => { const x = window.MorningLaps.state.drafts[d]; return x ? { wm: !!x.wm, live: !!(x.wm && x.wm.live), minutes: x.tm && x.tm.minutes, wlist: !!(x.wlist && x.wlist.list && x.wlist.list.length), keys: x.wlist ? x.wlist.list.map(p => p.key) : [] } : null; }, WED);
    // a real tap, and a check that the button is what is under the finger
    const tap = async sel => {
      const h = await page.waitForSelector(sel, { timeout: 4000 }); const b = await h.boundingBox();
      const top = await M(([x, y, s]) => { const e = document.elementFromPoint(x, y); return !!(e && e.closest(s)); }, [b.x + b.width / 2, b.y + b.height / 2, sel]);
      await page.tap(sel); await page.waitForTimeout(150); await page.clock.fastForward(450); return top;
    };
    const preview = async drag => {
      await go(page, 'train'); await page.waitForSelector('#planRowOpen'); await page.tap('#planRowTitle'); await page.waitForSelector('#pvSheet'); await page.waitForTimeout(500);
      if (!drag) return null;
      const before = await M(() => Array.from(document.querySelectorAll('#pvList .pvrow')).map(r => r.dataset.key));
      await M(() => { const g = document.querySelector('#pvList .pvrow .pvgrip'), r = g.getBoundingClientRect(), r3 = document.querySelectorAll('#pvList .pvrow')[2].getBoundingClientRect();
        const x = r.left + r.width / 2, y0 = r.top + r.height / 2, y1 = r3.top + r3.height / 2 + 14;
        const pe = (t, y) => g.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, button: 0, isPrimary: true }));
        pe('pointerdown', y0); for (let s = 1; s <= 10; s++) pe('pointermove', y0 + (y1 - y0) * s / 10); pe('pointerup', y1); });
      await page.waitForTimeout(600);
      const after = await M(() => Array.from(document.querySelectorAll('#pvList .pvrow')).map(r => r.dataset.key));
      return { before, after };
    };
    const start = async () => { await page.tap('#pvStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.clock.fastForward(3000); await page.waitForTimeout(300); };
    // ten minutes in another app: hidden (the iPhone app fires visibilitychange, not always pagehide), then back
    const away = async (pagehide = true) => {
      await M(ph => { window.__vis = 'hidden'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__vis }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__vis === 'hidden' });
        document.dispatchEvent(new Event('visibilitychange')); if (ph) window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); window.dispatchEvent(new Event('blur')); }, pagehide);
      await page.clock.fastForward(10 * 60000);
    };
    const back = async () => {
      await M(() => { window.__vis = 'visible'; window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); });
      await page.clock.fastForward(2000); await page.waitForTimeout(300);
    };

    /* ---------- R: the repro ---------- */
    for (const drag of [false, true]) {
      await section('R', async () => {
        const R = B + ' R' + (drag ? ' (drag first)' : '') + ' ';
        await open('acct');
        const dg = await preview(drag);
        if (drag) check(R + 'the drag moved an exercise and the preview stayed open', dg && JSON.stringify(dg.before) !== JSON.stringify(dg.after) && !!(await page.$('#pvSheet')), JSON.stringify(dg));
        await start();
        const s0 = await st();
        check(R + 'live mode opens on the warm-up', s0.view === 'main' && s0.i === -1 && !s0.hidden, JSON.stringify(s0));
        await away(); await back();
        const s1 = await st();
        check(R + 'back after ten minutes: still the warm-up', s1.view === 'main' && s1.i === -1 && !s1.hidden, JSON.stringify(s1));
        let top = await tap('[data-a="wm-warm"][data-d="-1"]'); const s2 = await st();
        check(R + '− works', top && s2.warm === s1.warm - 1 && (await M(() => document.getElementById('wmWarm').textContent)) === String(s2.warm), JSON.stringify([s1.warm, s2.warm, top]));
        top = await tap('[data-a="wm-warm"][data-d="1"]'); await tap('[data-a="wm-warm"][data-d="1"]'); const s3 = await st();
        check(R + '+ works (once per tap)', top && s3.warm === s1.warm + 1, JSON.stringify([s1.warm, s3.warm]));
        top = await tap('#wmMin'); const s4 = await st();
        check(R + '⌄ minimizes to the pill', top && s4.mini && s4.hidden && !!(await page.$('#wmPill:not([hidden])')), JSON.stringify(s4));
        await tap('#wmPill'); const s5 = await st();
        check(R + 'the pill brings it back', !s5.mini && !s5.hidden && s5.i === -1 && s5.warm === s3.warm, JSON.stringify(s5));
        top = await tap('[data-a="wm-quit"]'); const s6 = await st();
        check(R + '✕ asks "End early?"', top && s6.view === 'quit' && /End early/.test(await M(() => document.getElementById('wm').textContent)), JSON.stringify(s6));
        top = await tap('#wmQuitBack'); const s7 = await st();
        check(R + '"Back to the workout" works', top && s7.view === 'main' && s7.i === -1, JSON.stringify(s7));
        if (!drag) {
          top = await tap('#wmWarmLog'); const s8 = await st(), d8 = await draftOf();
          check(R + 'Log Warm-Up works: the first exercise shows', top && s8.i === 0 && s8.name && !/Warm-up/.test(s8.name) && d8.minutes === String(s3.warm), JSON.stringify([s8, d8]));
        } else {
          top = await tap('.wm-nav [data-a="wm-next"]'); const s8 = await st();
          check(R + 'Skip warm-up works: the first exercise shows', top && s8.i === 0 && s8.name && !/Warm-up/.test(s8.name), JSON.stringify(s8));
        }
        // away again, then End early and Leave
        await away(); await back();
        await tap('[data-a="wm-quit"]'); top = await tap('#wmQuitKeep'); const s9 = await st(), d9 = await draftOf();
        check(R + 'Leave / "Keep it and leave" closes live mode, the draft kept', top && s9.closed && s9.hidden && (drag || (d9 && d9.wm && d9.minutes === String(s3.warm))), JSON.stringify([s9, d9]));
        check(R + 'the normal app is usable after', !!(await page.$('#main')) && (await M(() => document.body.style.overflow)) === '' && !(await page.$('#wmFail')) && !(await M(() => { const e = document.getElementById('errBar'); return e && !e.hidden; })), '');
        check(R + 'no safety net needed (nothing threw)', (await M(() => window.MorningLaps.v37.errs.length)) === 0, JSON.stringify(await M(() => window.MorningLaps.v37.errs)));
      });
    }

    /* ---------- N: a tap with no click ---------- */
    if (bn === 'chromium') await section('N', async () => {
      await open('acct'); await preview(false); await start(); await away(); await back();
      const w0 = (await st()).warm;
      // touchstart and touchend only, as iOS sends when it decides the tap was not a click
      await M(() => { const b = document.querySelector('[data-a="wm-warm"][data-d="1"]'), r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        const t = new Touch({ identifier: 3, target: b, clientX: x, clientY: y });
        b.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [t], targetTouches: [t], changedTouches: [t] }));
        b.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [t] })); });
      await page.clock.fastForward(200); const w1 = (await st()).warm;
      await page.clock.fastForward(300); const w2 = (await st()).warm;
      check('CR N a tap with no click still runs the button (after 350 ms, not before)', w1 === w0 && w2 === w0 + 1 && (await M(() => window.MorningLaps.v37.rescued)) === 1, JSON.stringify([w0, w1, w2]));
      await tap('[data-a="wm-warm"][data-d="1"]'); await page.clock.fastForward(800); const w3 = (await st()).warm;
      check('CR N a real tap runs it once, never twice', w3 === w2 + 1 && (await M(() => window.MorningLaps.v37.rescued)) === 1, JSON.stringify([w2, w3]));
      // a finger that moves is a scroll, not a tap
      await M(() => { const b = document.querySelector('[data-a="wm-warm"][data-d="1"]'), r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        const t = new Touch({ identifier: 4, target: b, clientX: x, clientY: y }), t2 = new Touch({ identifier: 4, target: b, clientX: x, clientY: y + 40 });
        b.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [t], targetTouches: [t], changedTouches: [t] }));
        b.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, cancelable: true, touches: [t2], targetTouches: [t2], changedTouches: [t2] }));
        b.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [t2] })); });
      await page.clock.fastForward(600);
      check('CR N a finger that moved runs nothing', (await st()).warm === w3, '');
    });

    /* ---------- F: a full reload with the live draft saved ---------- */
    for (const ph of [false, true]) {
      await section('F', async () => {
        const F = B + ' F' + (ph ? ' (with pagehide)' : ' (no pagehide)') + ' ';
        await open('local'); await preview(false); await start();
        await tap('[data-a="wm-warm"][data-d="1"]'); await tap('[data-a="wm-warm"][data-d="1"]'); await tap('[data-a="wm-warm"][data-d="1"]');
        const warm = (await st()).warm, d0 = await draftOf();
        check(F + 'the live draft is saved with its frozen list', d0 && d0.wm && d0.wlist && d0.keys.length === 8, JSON.stringify(d0));
        await away(ph);
        await page.reload(); await ready(); await page.waitForTimeout(300);
        let s = await st();
        if (s.closed) { await go(page, 'train'); await page.waitForSelector('#wmResume'); await tap('#wmResume'); }
        else if (s.mini) await tap('#wmPill');
        s = await st(); const d1 = await draftOf();
        check(F + 'back in the warm-up after the reload, the list unchanged', s.view === 'main' && s.i === -1 && !s.hidden && JSON.stringify(d1.keys) === JSON.stringify(d0.keys), JSON.stringify([s, d1 && d1.keys]));
        await tap('#wmWarmLog'); const s2 = await st(), d2 = await draftOf();
        check(F + 'the warm-up logs and the first exercise shows', s2.i === 0 && s2.name && !/Warm-up/.test(s2.name) && Number(d2.minutes) > 0, JSON.stringify([s2, d2 && d2.minutes, warm]));
        check(F + 'no banner, nothing threw', !(await page.$('#wmFail')) && (await M(() => window.MorningLaps.v37.errs.length)) === 0, JSON.stringify(await M(() => window.MorningLaps.v37.errs)));
      });
    }

    /* ---------- S: the safety net in live mode ---------- */
    await section('S', async () => {
      await open('acct'); await preview(false); await start();
      await tap('[data-a="wm-warm"][data-d="1"]'); const warm = (await st()).warm;
      await M(() => { window.MorningLaps.v37.slotsThrow = 'test: the list broke'; });
      await tap('#wmWarmLog');
      const ban = await M(() => { const f = document.getElementById('wmFail'); if (!f) return null; const r = f.getBoundingClientRect(); return { text: f.textContent, inWm: !!f.closest('#wm'), seen: r.height > 0 && r.bottom <= innerHeight + 1 }; });
      check(B + ' S a live action that throws shows the banner inside live mode, with the error', ban && ban.inWm && ban.seen && /test: the list broke/.test(ban.text) && /Close live workout/.test(ban.text), JSON.stringify(ban));
      const d0 = await draftOf();
      let top = await tap('#wmFailClose'); const s1 = await st(), d1 = await draftOf();
      check(B + ' S "Close live workout" closes live mode (the list still throwing)', top && s1.closed && s1.hidden && (await M(() => document.body.style.overflow)) === '', JSON.stringify(s1));
      check(B + ' S the draft is kept: warm-up minutes, the frozen list', d1 && d1.wm && d1.minutes === String(warm) && d1.wlist && JSON.stringify(d1.keys) === JSON.stringify(d0.keys), JSON.stringify([d0, d1]));
      const eb = await M(() => { const e = document.getElementById('errBar'); return e && !e.hidden ? e.textContent : null; });
      check(B + ' S the normal app shows "Your workout is saved. Tap to resume."', /Your workout is saved\. Tap to resume/.test(eb || ''), eb);
      // Version 43: the Fuel tab is gone, so another tab (Compete) stands in for it
      await go(page, 'compete'); const other = await M(() => window.MorningLaps.state.tab);
      await go(page, 'train'); const train = await M(() => window.MorningLaps.state.tab);
      check(B + ' S the normal app is usable (Fuel, Train)', other === 'compete' && train === 'train', JSON.stringify([other, train]));
      // Resume while it still throws: the normal app again, never a dead screen
      await page.waitForSelector('#wmResume'); await tap('#wmResume');
      const s2 = await st(), eb2 = await M(() => { const e = document.getElementById('errBar'); return e && !e.hidden ? e.textContent : null; });
      check(B + ' S a workout that fails to open leaves the normal app with "Your workout is saved. Tap to resume."', s2.closed && s2.hidden && /Your workout is saved\. Tap to resume/.test(eb2 || ''), JSON.stringify([s2, eb2]));
      // fixed: Resume on the banner opens it again, where it was
      await M(() => { window.MorningLaps.v37.slotsThrow = ''; });
      top = await tap('#errBarResume'); const s3 = await st();
      check(B + ' S once it works, Resume on the banner opens the workout again', top && !s3.closed && !s3.hidden && s3.view === 'main', JSON.stringify(s3));
      if (s3.i < 0) { await tap('#wmWarmLog'); }
      const s4 = await st();
      check(B + ' S and it goes on: the first exercise', s4.i === 0 && s4.name && !/Warm-up/.test(s4.name), JSON.stringify(s4));
    });

    /* ---------- G: any other error ---------- */
    await section('G', async () => {
      await open('acct'); await go(page, 'train');
      // the browser's own events, as an uncaught error and a failed promise send them (a real throw here would fail the harness's page-error check)
      await M(() => { const e = new Error('boom from a test'); window.dispatchEvent(new ErrorEvent('error', { message: 'Uncaught Error: boom from a test', error: e })); });
      await page.clock.fastForward(50); await page.waitForTimeout(100);
      const t1 = await M(() => { const e = document.getElementById('errBar'); return e && !e.hidden ? e.textContent : null; });
      check(B + ' G an error shows "Something broke: <message>"', /Something broke: boom from a test/.test(t1 || ''), t1);
      await M(() => { const p = Promise.resolve(); window.dispatchEvent(new PromiseRejectionEvent('unhandledrejection', { promise: p, reason: new Error('a promise failed') })); });
      await page.clock.fastForward(50); await page.waitForTimeout(100);
      const t2 = await M(() => { const e = document.getElementById('errBar'); return e && !e.hidden ? e.textContent : null; });
      check(B + ' G an unhandled rejection shows it too', /Something broke: a promise failed/.test(t2 || ''), t2);
      const top = await tap('#errBarX');
      check(B + ' G the banner can be dismissed', top && (await M(() => { const e = document.getElementById('errBar'); return !e || e.hidden; })), '');
      errors.length = 0; // the two errors above were thrown on purpose
    });

    const real = errors.filter(e => !/boom from a test|a promise failed|test: the list broke/.test(e));
    check(B + ' no console errors', real.length === 0, real.slice(0, 3).join(' | '));
    await browser.close();
  }
  process.exit(finish('v37') ? 1 : 0);
})();
