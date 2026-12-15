// Version 39 checks: the end-of-workout review ("How was each one?") does not move when a rating is tapped.
// Runs in WebKit as an iPhone 15 (Playwright's device profile: touch, real taps) and in Chromium (390 x 844, touch),
// with fakeDb handing back deep-frozen data (helpers.js, version 38). Account mode, signed in.
// The seed is the version 26 suite's own (Wed Dec 9) with Tyson's Dec 3 plan doc and settings (eight lifts, no legs).
//   R  a lift with all eight exercises logged, then Finish. The review scrolled to the middle and to the bottom: Right,
//      Too hard and both thumbs on rows near the top, middle and bottom of the screen. After each tap the scroll position
//      is unchanged (within 1 px), the screen is not redrawn, only the tapped row changes, every other row keeps its rating.
//      A tap on an option already on clears only that row. The volume breakdown opens and closes in place too.
//      Save Workout saves every rating.
//   K  the standing smoke test: preview, Log Warm-Up, hidden ten minutes, reload, resume, every button, finish, rate, save
// Run: node tests/v39.test.js   (ML_ONLY=R; ML_BROWSER=webkit or chromium)
const fs = require('fs');
const { chromium, check, T, newPage, go, finish, fakeDb, capStub } = require('./helpers');
const { webkit } = require('playwright');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, acct, STUB, WED, at } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, acct, STUB, WED, at, plus };')(T, fakeDb, capStub);
const UID = 'u-v39', DRAFTS = 'data/users/' + UID + '/drafts';
const WK = ['shoulderpress', 'chestpress', 'seatedrow', 'cablelat', 'facepull', 'cablecurl', 'pushdown', 'latpull'];
const docs = () => seedDocs({ tProfile: { tips: 'off', plan: 'program' }, jProfile: { tips: 'off' }, settings: { goal: 4, liftGoal: 2, split: 'full', startDate: '2026-11-03', swaps: { dbtri: 'pushdown' } },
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
    const open = async () => {
      ({ ctx, page } = await newPage(browser, { time: at(WED) + 3.5 * 3600000, me: 'tyson', device: bn === 'webkit' ? 'iPhone 15' : undefined, init: acct(docs(), 'window.__uid=' + JSON.stringify(UID)) + STUB }));
      watch(page); await ready(); return page;
    };
    const section = async (tag, fn) => {
      if (only && !only.includes(tag)) return;
      try { await fn(); } catch (e) { if (process.env.ML_STACK) console.log(e.stack); check(B + ' ' + tag + ' ran to the end', false, String(e && e.message || e).split('\n')[0]); }
      try { if (ctx) await ctx.close(); } catch (e) { /* already closed */ } ctx = null;
    };
    const M = (f, a) => page.evaluate(f, a);
    const st = () => M(() => { const w = window.MorningLaps.wmState(), el = document.getElementById('wm'); return w ? { view: w.view, i: w.i, warm: w.warm, mini: !!w.mini, hidden: el.hidden, name: (el.querySelector('#wmName') || {}).textContent || '' } : { closed: true, hidden: el.hidden }; });
    const banners = () => M(() => { const e = document.getElementById('errBar'), f = document.getElementById('wmFail'); return { err: e && !e.hidden ? e.textContent : null, fail: f ? f.textContent : null, errs: window.MorningLaps.v37.errs.map(x => x.a + ': ' + x.msg) }; });
    // a real tap; scroll: false taps where the button is, without scrolling it into view first (the review is set up so it is on screen)
    const tap = async (sel, opts, tries = 6) => { // six, as in v38: the suites' clock runs, live mode redraws every second, and under the lab's parallel load three finds could all land on a redraw
      try {
        const loc = page.locator(sel).first(); await loc.waitFor({ state: 'visible', timeout: 5000 });
        if (!(opts && opts.noScroll)) await loc.scrollIntoViewIfNeeded();
        const b = await loc.boundingBox();
        const top = b ? await M(([x, y, s]) => { const e = document.elementFromPoint(x, y); return !!(e && e.closest(s)); }, [b.x + b.width / 2, b.y + b.height / 2, sel]) : false;
        if (opts && opts.noScroll) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); else await loc.tap();
        await page.waitForTimeout(150); await page.clock.fastForward(450); return top;
      } catch (e) {
        if (tries > 1 && /not attached/.test(String(e && e.message))) { await page.waitForTimeout(100); return tap(sel, opts, tries - 1); }
        throw e;
      }
    };
    const preview = async () => { await go(page, 'train'); await page.waitForSelector('#planRowOpen'); await page.tap('#planRowTitle'); await page.waitForSelector('#pvSheet'); await page.waitForTimeout(500); };
    const start = async () => { await tap('#pvStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.clock.fastForward(3000); await page.waitForTimeout(300); };
    const hide = async ms => {
      await M(() => { window.__vis = 'hidden'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__vis }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__vis === 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
      await page.clock.fastForward(ms || 2000); await page.waitForTimeout(100);
    };
    const iosReload = async () => {
      const acctDrafts = await M(p => window.__store[p], DRAFTS);
      await page.addInitScript(([p, d]) => { if (window.__v39once) return; window.__v39once = true; ['ml.drafts', 'ml.drafts.jacquie', 'ml.wm'].forEach(k => localStorage.removeItem(k)); window.__store[p] = d; }, [DRAFTS, acctDrafts]);
      await page.reload(); await ready(); await page.waitForTimeout(300);
      let last = '', same = 0; // a fresh load locks past weeks' targets one write at a time: wait for the account to go quiet
      for (let k = 0; k < 60 && same < 3; k++) { await page.clock.fastForward(400); await page.waitForTimeout(40); const now = await M(() => JSON.stringify(Object.keys(window.__store).sort().map(p => [p, window.__store[p]]))); same = now === last ? same + 1 : 0; last = now; }
    };
    const resume = async () => {
      const s = await st();
      if (s.closed) { await go(page, 'train'); await page.clock.fastForward(600); await page.waitForTimeout(250); await tap('#wmResume'); } else if (s.mini) await tap('#wmPill');
      return st();
    };
    // the review as shown: each row's rating, from the buttons (class and aria-pressed must agree)
    const shown = () => M(() => Array.from(document.querySelectorAll('#wm .wm-raterow')).map(r => {
      const f = Array.from(r.querySelectorAll('[data-a="wm-rate"]')).filter(b => b.classList.contains('on')).map(b => b.dataset.f), fa = Array.from(r.querySelectorAll('[data-a="wm-rate"]')).filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.f);
      const t = Array.from(r.querySelectorAll('[data-a="wm-thumb"]')).filter(b => b.classList.contains('on')).map(b => Number(b.dataset.t)), ta = Array.from(r.querySelectorAll('[data-a="wm-thumb"]')).filter(b => b.getAttribute('aria-pressed') === 'true').map(b => Number(b.dataset.t));
      return { k: r.dataset.k, f: f.join(','), t: t.join(','), agree: f.join() === fa.join() && t.join() === ta.join() };
    }));
    const saved = () => M(d => { const x = window.MorningLaps.state.drafts[d]; return JSON.parse(JSON.stringify((x && x.rate) || {})); }, WED);
    const body = () => M(() => { const b = document.querySelector('#wm .wm-body'); return { top: b.scrollTop, max: b.scrollHeight - b.clientHeight, same: b.__v39 === 1 }; });
    const mark = () => M(() => { const b = document.querySelector('#wm .wm-body'); b.__v39 = 1; document.querySelectorAll('#wm [data-count], #wm .wm-flag, #wm .wm-cross').forEach(x => { x.__v39 = 1; }); });
    const unmoved = () => M(() => Array.from(document.querySelectorAll('#wm [data-count], #wm .wm-flag, #wm .wm-cross')).every(x => x.__v39 === 1));
    const scrollTo = async where => { await M(w => { const b = document.querySelector('#wm .wm-body'), m = b.scrollHeight - b.clientHeight; b.scrollTop = w === 'middle' ? Math.round(m / 2) : m; }, where); await page.waitForTimeout(250); };
    // three rows on screen: near the top, the middle and the bottom of what is visible
    const rowsOnScreen = () => M(() => { const b = document.querySelector('#wm .wm-body').getBoundingClientRect(), vh = Math.min(innerHeight, b.bottom);
      const vis = Array.from(document.querySelectorAll('#wm .wm-raterow')).filter(r => { const x = r.getBoundingClientRect(); return x.top >= b.top && x.bottom <= vh; }).map(r => r.dataset.k);
      return vis.length ? [vis[0], vis[Math.floor(vis.length / 2)], vis[vis.length - 1]] : []; });
    const rowSel = (k, a, v) => '#wm .wm-raterow[data-k="' + k + '"] [data-a="' + a + '"][data-' + (a === 'wm-rate' ? 'f' : 't') + '="' + v + '"]';
    // one tap, and everything it must not change
    const want = {}; // k -> { f, t }, what the review should say
    const apply = (k, a, v) => { const c = Object.assign({}, want[k]), f = a === 'wm-rate' ? 'f' : 't'; if (String(c[f]) === String(v)) delete c[f]; else c[f] = f === 't' ? Number(v) : v; want[k] = c; };
    const rateTap = async (P, k, a, v, label) => {
      const before = await body(), rows0 = await shown();
      const top = await tap(rowSel(k, a, v), { noScroll: true });
      apply(k, a, v);
      const after = await body(), rows1 = await shown(), sv = await saved();
      const exp = rows0.map(r => r.k === k ? { k, f: want[k].f || '', t: want[k].t != null ? String(want[k].t) : '', agree: true } : r);
      const rowOk = JSON.stringify(rows1) === JSON.stringify(exp);
      const dataOk = Object.keys(want).every(x => (sv[x] || {}).f === want[x].f && (sv[x] || {}).t === want[x].t);
      check(P + label + ': the screen does not move (' + before.top + ' -> ' + after.top + ')', top && Math.abs(after.top - before.top) <= 1 && after.same && await unmoved(), JSON.stringify([before, after, top]));
      check(P + label + ': only that row changes, every other row keeps its rating, and it is saved', rowOk && dataOk, JSON.stringify({ rows1, exp, sv, want }));
    };
    // a lift with all eight logged, then Finish
    const toReview = async () => {
      await preview(); await start();
      await tap('#wmWarmLog'); await tap('#wmLog'); if ((await st()).view === 'rest') await tap('#wmRestSkip');
      await M(([d, keys]) => { const x = window.MorningLaps.state.drafts[d]; keys.forEach(k => { const e = x.ex[k] = x.ex[k] || { w: '', reps: [] }; if (!e.reps.some(r => r !== '' && r != null)) { e.w = e.w || '40'; e.reps = ['10', '10']; } }); }, [WED, WK]);
      await tap('#wmFinish'); await page.clock.fastForward(2500); await page.waitForTimeout(300);
    };

    /* ---------- R: the review ---------- */
    await section('R', async () => {
      const P = B + ' R ';
      await open(); await toReview();
      const rows = await shown();
      check(P + 'the review lists all eight exercises', rows.length === 8 && JSON.stringify(rows.map(r => r.k).sort()) === JSON.stringify(WK.slice().sort()), JSON.stringify(rows.map(r => r.k)));
      const b0 = await body();
      const reach = await M(() => { const b = document.querySelector('#wm .wm-body'); b.scrollTop = 0; const top = b.getBoundingClientRect().top; return ['#wmFinishTitle', '#wmSummary', '#wmVolBtn', '#wmRate'].map(s => Math.round(document.querySelector(s).getBoundingClientRect().top - top)); });
      check(P + 'scrolled to the top, the whole finish screen can be reached (title, summary, the review)', reach.every(x => x >= 0), JSON.stringify(reach));
      check(P + 'the finish screen scrolls (the review is longer than the screen)', b0.max > 200, JSON.stringify(b0));
      await mark();
      for (const where of ['middle', 'bottom']) {
        await scrollTo(where);
        const [kt, km, kb] = await rowsOnScreen();
        check(P + where + ': three rows on screen', !!(kt && km && kb), JSON.stringify([kt, km, kb]));
        await rateTap(P + where + ' ', kt, 'wm-rate', 'right', 'Right near the top');
        await rateTap(P + where + ' ', km, 'wm-rate', 'hard', 'Too hard in the middle');
        await rateTap(P + where + ' ', kb, 'wm-thumb', '1', 'thumb up near the bottom');
        await rateTap(P + where + ' ', kb, 'wm-thumb', '-1', 'thumb down near the bottom');
        await rateTap(P + where + ' ', km, 'wm-thumb', '1', 'thumb up in the middle');
        await rateTap(P + where + ' ', kt, 'wm-rate', 'easy', 'Too easy near the top (replaces Right)');
        if (where === 'bottom') {
          await rateTap(P + where + ' ', kt, 'wm-rate', 'easy', 'Too easy again clears only that row');
          await rateTap(P + where + ' ', kb, 'wm-thumb', '-1', 'thumb down again clears only that row');
        }
      }
      // the volume breakdown opens and closes in place
      await scrollTo('middle'); await M(() => { document.querySelector('#wm .wm-body').scrollTop = 0; }); await page.waitForTimeout(150);
      const v0 = await body(); const vt = await tap('#wmVolBtn', { noScroll: true }); const v1 = await body(), open1 = await M(() => !!document.getElementById('wmVol') && document.getElementById('wmVolBtn').getAttribute('aria-expanded') === 'true');
      await tap('#wmVolBtn', { noScroll: true }); const v2 = await body(), open2 = await M(() => !!document.getElementById('wmVol'));
      check(P + 'the volume breakdown opens and closes in place, the screen not redrawn', vt && open1 && !open2 && v1.same && v2.same && Math.abs(v1.top - v0.top) <= 1 && await unmoved(), JSON.stringify([v0, v1, v2, open1, open2]));
      const rows2 = await shown();
      check(P + 'every rating still shown after the breakdown', rows2.every(r => (want[r.k] ? (want[r.k].f || '') === r.f && (want[r.k].t != null ? String(want[r.k].t) : '') === r.t : !r.f && !r.t)), JSON.stringify([rows2, want]));
      // Save Workout saves every rating
      const top = await tap('#wmSave'); await page.clock.fastForward(1500); await page.waitForTimeout(200);
      const rec = await M(d => { const x = window.__store['sessions/' + d]; return x ? JSON.parse(JSON.stringify(x.rate || {})) : null; }, WED);
      const exp = {}; Object.keys(want).forEach(k => { if (Object.keys(want[k]).length) exp[k] = want[k]; });
      const same = rec && Object.keys(exp).length === Object.keys(rec).length && Object.keys(exp).every(k => (rec[k] || {}).f === exp[k].f && (rec[k] || {}).t === exp[k].t);
      check(P + 'Save Workout saves every rating (' + Object.keys(exp).length + ' rows)', top && same && Object.keys(exp).length >= 3, JSON.stringify({ rec, exp }));
      const bn2 = await banners();
      check(P + 'no banner, nothing threw', !bn2.err && !bn2.fail && bn2.errs.length === 0, JSON.stringify(bn2));
    });

    /* ---------- K: the standing smoke test ---------- */
    await section('K', async () => {
      const P = B + ' K ';
      await open(); await preview(); await start();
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
      const rows = await shown();
      for (const r of rows) await tap(rowSel(r.k, 'wm-rate', 'right'));
      await tap(rowSel(rows[0].k, 'wm-thumb', '1'));
      const ts = await t('#wmSave'); await page.clock.fastForward(1500); await page.waitForTimeout(200);
      const rec = await M(d => { const x = window.__store['sessions/' + d]; return x ? JSON.parse(JSON.stringify(x.rate || {})) : null; }, WED);
      if (await page.$('#wmDoneBtn')) await t('#wmDoneBtn');
      const bn2 = await banners(), s3 = await st();
      check(P + 'finish, rate, save: every rating saved, closed, no banner, nothing threw', ts && rows.length === 2 && rec && rows.every(r => (rec[r.k] || {}).f === 'right') && (rec[rows[0].k] || {}).t === 1 && s3.closed && !bn2.err && !bn2.fail && bn2.errs.length === 0, JSON.stringify([rows.length, rec, s3, bn2]));
    });

    check(B + ' no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    await browser.close();
  }
  process.exit(finish('v39') ? 1 : 0);
})();
