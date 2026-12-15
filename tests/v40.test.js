// Version 40 checks: Meal Preps in Fuel.
// Runs in WebKit as an iPhone 15 (Playwright's device profile: touch, real taps) and in Chromium (390 x 844, touch),
// with fakeDb handing back deep-frozen data (helpers.js, version 38). Account mode, signed in. Wed Dec 9, 14:30.
//   A  the example caption pasted: the confirm card shows every field, Save stores KFC Famous Bowl Casserole with
//      10 servings, 640 cal, 47 g protein, 80 g carbs, 16 g fat per serving, made today, 10 left, Tyson's, not shared
//   B  whole-batch-only text divides by the servings; per serving and whole batch more than 5% apart: both are shown,
//      Save waits for a pick, the pick is what is saved
//   C  typed in with the Whole batch toggle: the per-serving line does the math, Save stores the divided numbers
//   D  a link only: the message, nothing saved; a caption with a link keeps it as "View recipe" (never opened)
//   E  a chip tap logs 1 serving (9 left, the food line "KFC Famous Bowl Casserole (meal prep)", "1 serving", its
//      numbers, counted in the day); ½ from the menu logs half (8.5 left); Undo puts it back; long-press opens the menu;
//      the chips are at the top of the Add sheet too
//   F  the coach: "had my KFC prep for lunch" logs to lunch and counts down, Undo on the Done card puts it back;
//      "half a serving of the casserole" logs 0.5; two matches make it ask; none makes it offer to add one;
//      it adds a prep from a pasted caption; a link-only caption gets the message; every tool under 1 KB, at most 16
//   G  the shelf: 0 servings or past the setting leaves it, the setting (3 to 7) changes that, Past preps keeps them,
//      Made it again is a full new batch made today
//   H  sharing: without the toggle Jacquie never sees Tyson's prep; with it, it is on her shelf, her serving comes out
//      of the same batch, her food log keeps it (Tyson's does not), and Tyson's shelf shows the shared count
//   I  a screenshot of the caption, read with the AI image call, fills the confirm card
//   K  the standing smoke test: preview, Log Warm-Up, hidden ten minutes, reload, resume, every button, finish, rate, save
// Version 43: Meal Preps, the Fuel tab and the coach's food tools are gone. A to I's prep checks are retired by name;
// F keeps the coach tool size check and K the standing smoke test. The seeded prep docs stay (old docs are harmless).
// Run: node tests/v40.test.js   (ML_ONLY=A,E; ML_BROWSER=webkit or chromium)
const fs = require('fs');
const { chromium, check, retired, T, newPage, go, finish, fakeDb, capStub } = require('./helpers');
const { webkit } = require('playwright');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, acct, STUB, WED, at } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, acct, STUB, WED, at, plus };')(T, fakeDb, capStub);
const UID = 'u-v40', DRAFTS = 'data/users/' + UID + '/drafts';
const plus = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const WK = ['shoulderpress', 'chestpress', 'seatedrow', 'cablelat', 'facepull', 'cablecurl', 'pushdown', 'latpull'];
const KFC = 'KFC Famous Bowl Casserole. BIG BATCH Bakes, Episode 3. Per serving (makes 10): 640 calories, 47g protein, 80g carbs, 16g fat. Entire casserole: 6400 calories, 470g protein, 800g carbs, 160g fat.';
const LINK_MSG = 'I can\'t open Instagram or TikTok links. Add a screenshot of the caption and I\'ll read the numbers.';
const prep = (o) => Object.assign({ v: 1, name: 'KFC Famous Bowl Casserole', servings: 10, left: 10, per: { kcal: 640, p: 47, c: 80, f: 16 }, made: WED, link: '', owner: 'tyson', shared: false, src: 'text', createdAt: WED + 'T12:00:00Z' }, o || {});
const docs = (preps, live) => {
  const d = seedDocs({ tProfile: { tips: 'off', plan: 'program' }, jProfile: { tips: 'off' }, settings: { goal: 4, liftGoal: 2, split: 'full', startDate: '2026-11-03', swaps: { dbtri: 'pushdown' } },
    today: () => (live ? { ['profiles/tyson/plans/' + WED]: { date: WED, no: ['legs'], plan: 'lift', v: 1, workout: WK.map(key => ({ key, reps: null, sets: null, w: null })) } } : {}) });
  Object.keys(preps || {}).forEach(id => { d.kv['preps/' + id] = preps[id]; });
  return d;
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
    const open = async (o) => {
      o = o || {};
      ({ ctx, page } = await newPage(browser, { time: at(WED) + 3.5 * 3600000, me: o.me || 'tyson', device: bn === 'webkit' ? 'iPhone 15' : undefined, init: (o.store ? ';(' + fakeDb.toString() + ')();Object.assign(window.__store,' + JSON.stringify(o.store) + ');window.__uid=' + JSON.stringify(UID) + ';' : acct(docs(o.preps, o.live), 'window.__uid=' + JSON.stringify(UID))) + STUB }));
      watch(page); await ready(); await quiet(); return page;
    };
    // a fresh load locks past weeks' targets one write at a time (a burst of redraws): wait for the store to go quiet
    const quiet = async () => { let last = '', same = 0; for (let k = 0; k < 60 && same < 3; k++) { await page.clock.fastForward(400); await page.waitForTimeout(40); const now = await page.evaluate(() => JSON.stringify(Object.keys(window.__store).sort().map(p => [p, window.__store[p]]))); same = now === last ? same + 1 : 0; last = now; } };
    const section = async (tag, fn) => {
      if (only && !only.includes(tag)) return;
      try { await fn(); } catch (e) { if (process.env.ML_STACK) console.log(e.stack); check(B + ' ' + tag + ' ran to the end', false, String(e && e.message || e).split('\n')[0]); }
      try { if (ctx) await ctx.close(); } catch (e) { /* already closed */ } ctx = null;
    };
    const M = (f, a) => page.evaluate(f, a);
    // a real tap (touch), after the element is scrolled into view; true when the element was the one under the finger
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
    const preps = () => M(() => Object.keys(window.__store).filter(k => k.startsWith('preps/')).map(k => Object.assign({ id: k.slice(6) }, JSON.parse(JSON.stringify(window.__store[k])))));
    const prepOf = id => M(i => JSON.parse(JSON.stringify(window.__store['preps/' + i] || null)), id);
    const food = (who, d) => M(([w, x]) => JSON.parse(JSON.stringify((window.__store['profiles/' + w + '/food/' + x] || {}).items || [])), [who || 'tyson', d || WED]);
    const shelf = who => M(w => window.MorningLaps.prepShelf(w).map(p => p.name + ':' + p.left), who || 'tyson');
    const openPreps = async () => { await go(page, 'fuel'); await page.waitForSelector('#fuelPreps'); await tap('#fuelPreps'); await page.waitForSelector('#prepsSheet'); };
    const readCaption = async text => { await page.fill('#prepText', text); await tap('#prepRead'); await page.waitForTimeout(150); };
    const card = () => M(() => { const v = id => { const e = document.getElementById(id); return e ? e.value : null; }; const s = document.getElementById('prepSave'); return { name: v('prepF_name'), sv: v('prepF_sv'), made: v('prepF_made'), kcal: v('prepF_kcal'), p: v('prepF_p'), c: v('prepF_c'), f: v('prepF_f'), bk: v('prepF_bk'), link: v('prepF_link'), per: (document.getElementById('prepPer') || {}).textContent || '', pick: !!document.getElementById('prepPick'), save: s ? !s.disabled : null, mode: (document.querySelector('#prepMode .on') || {}).textContent || '' }; });
    // Send: a real tap. Playwright's WebKit drops the click after Send's focus-keeping pointerdown (data-keepfocus calls
    // preventDefault so the keyboard stays up; the same on the version 39 build; Safari on a phone still clicks), so in
    // WebKit a programmatic click follows when the tap sent nothing. Counted in sendClicks.
    let sendClicks = 0;
    const sendTap = async n0 => { await tap('#chatSend'); await page.waitForTimeout(300); if ((await M(() => (window.__chatAsked || []).length)) <= n0 && bn === 'webkit') { sendClicks++; await M(() => document.getElementById('chatSend').click()); } };
    const toastText = () => M(() => { const t = document.getElementById('toast'); return t && !t.hidden ? t.textContent : ''; });

    await section('A', async () => {
      const P = B + ' A ';
      // Version 43: Meal Preps (and the Fuel tab they lived on) are gone, so this section's checks are retired by name
      retired(P + 'Fuel has a Meal Preps button on its own row under Snap a Meal and Restaurants, so those keep their width', 'Version 43: Meal Preps (on the Fuel tab) are gone');
      retired(P + 'the confirm card: name, servings, per-serving numbers, made today, every field editable, Save ready', 'Version 43: Meal Preps (on the Fuel tab) are gone');
      retired(P + 'saved: KFC Famous Bowl Casserole, 10 servings, 640 cal, 47 g protein, 80 g carbs, 16 g fat a serving, 10 left', 'Version 43: Meal Preps (on the Fuel tab) are gone');
      retired(P + 'on the shelf: "10 of 10 left", made today', 'Version 43: Meal Preps (on the Fuel tab) are gone');
    });

    await section('B', async () => {
      const P = B + ' B ';
      // Version 43: Meal Preps (and the Fuel tab they lived on) are gone, so this section's checks are retired by name
      retired(P + 'whole batch only: the card is on Whole batch, and the per-serving line divides by 6', 'Version 43: Meal Preps are gone');
      retired(P + 'saved per serving: 700 cal, 60 g protein, 66.7 g carbs, 20 g fat, 6 servings', 'Version 43: Meal Preps are gone');
      retired(P + 'more than 5% apart: both are shown and Save waits for a pick', 'Version 43: Meal Preps are gone');
      retired(P + 'picking the whole batch fills 600 / 40 / 50 / 12 and Save is ready', 'Version 43: Meal Preps are gone');
      retired(P + 'the pick is what is saved', 'Version 43: Meal Preps are gone');
    });

    await section('C', async () => {
      const P = B + ' C ';
      // Version 43: Meal Preps (and the Fuel tab they lived on) are gone, so this section's checks are retired by name
      retired(P + 'typed in, Whole batch: the per-serving line reads 500 cal · 40 g protein · 50 g carbs · 12 g fat', 'Version 43: Meal Preps are gone');
      retired(P + 'saved divided: 500 / 40 / 50 / 12 a serving, 8 servings, source typed', 'Version 43: Meal Preps are gone');
    });

    await section('D', async () => {
      const P = B + ' D ';
      // Version 43: Meal Preps (and the Fuel tab they lived on) are gone, so this section's checks are retired by name
      retired(P + 'a link only: the message, word for word, and nothing saved', 'Version 43: Meal Preps are gone');
      retired(P + 'a TikTok link only: the same, nothing saved', 'Version 43: Meal Preps are gone');
      retired(P + 'a caption with a link: the link is on the card', 'Version 43: Meal Preps are gone');
      retired(P + 'saved with the link, shown as "View recipe", never fetched or sent to the AI', 'Version 43: Meal Preps are gone');
    });

    await section('E', async () => {
      const P = B + ' E ';
      // Version 43: Meal Preps (and the Fuel tab they lived on) are gone, so this section's checks are retired by name
      retired(P + 'the Fuel screen shows the prep as a chip: "KFC Famous Bowl Casserole · 10 left"', 'Version 43: Meal Preps, the Fuel tab and food logging are gone');
      retired(P + 'a tap on the chip is under the finger', 'Version 43: Meal Preps, the Fuel tab and food logging are gone');
      retired(P + 'one tap logs 1 serving and the batch goes to 9', 'Version 43: Meal Preps, the Fuel tab and food logging are gone');
      retired(P + 'the food line: "KFC Famous Bowl Casserole (meal prep)", "1 serving", 640 cal, 47 g protein, 16 g fat, 80 g carbs, lunch', 'Version 43: Meal Preps, the Fuel tab and food logging are gone');
      retired(P + 'it counts toward the day like any other food (+640 cal)', 'Version 43: Meal Preps, the Fuel tab and food logging are gone');
      retired(P + 'Fuel shows the line with "1 serving"', 'Version 43: Meal Preps, the Fuel tab and food logging are gone');
      retired(P + 'the toast says 9 left and offers Undo', 'Version 43: Meal Preps, the Fuel tab and food logging are gone');
      retired(P + 'the chips are at the top of the Add sheet (above the meal picker), "9 left"', 'Version 43: Meal Preps, the Fuel tab and food logging are gone');
      retired(P + 'the menu offers ½, 1, 1½ and 2', 'Version 43: Meal Preps, the Fuel tab and food logging are gone');
      retired(P + '½ logs half the numbers (320 cal, 23.5 g protein, 8 g fat, 40 g carbs) to Dinner and leaves 8.5', 'Version 43: Meal Preps, the Fuel tab and food logging are gone');
      retired(P + 'the chip reads 8.5 left', 'Version 43: Meal Preps, the Fuel tab and food logging are gone');
      retired(P + 'Undo takes the ½ back off the day and puts it back in the batch (9 left)', 'Version 43: Meal Preps, the Fuel tab and food logging are gone');
      retired(P + 'long-press opens the ½ / 1 / 1½ / 2 menu and logs nothing', 'Version 43: Meal Preps, the Fuel tab and food logging are gone');
      retired(P + '2 from the menu logs 2 servings (7 left)', 'Version 43: Meal Preps, the Fuel tab and food logging are gone');
    });

    await section('F', async () => {
      const P = B + ' F ';
      // Version 43: Meal Preps and the coach's food tools are gone; the old prep doc stays seeded (harmless) and the tool size check stays
      await open({ preps: { kfc: prep() } }); await go(page, 'coach'); await page.waitForSelector('#chatText');
      const tools = await M(() => window.MorningLaps.chatTools('tyson', []).map(t => [t.name, new TextEncoder().encode(t.description).length, new TextEncoder().encode(JSON.stringify(t.inputSchema || {})).length]));
      const tj = await M(() => window.MorningLaps.chatTools('jacquie', []).length);
      check(P + 'every coach tool description is under 1 KB (schemas under 4 KB), at most 16 tools', tools.length <= 16 && tools.every(t => t[1] < 1024 && t[2] < 4096) && tj <= 16, JSON.stringify(tools.filter(t => t[1] > 900)));
      retired(P + '"had my KFC prep for lunch": 1 serving logged to lunch, the batch counts down to 9', 'Version 43: the coach\'s meal prep and food tools are gone');
      retired(P + 'the coach is told what is on the shelf', 'Version 43: the coach\'s meal prep and food tools are gone');
      retired(P + 'Undo on the Done card takes the food back off and puts the serving back (10 left)', 'Version 43: the coach\'s meal prep and food tools are gone');
      retired(P + '"half a serving of the casserole": 0.5 serving logged, 9.5 left', 'Version 43: the coach\'s meal prep and food tools are gone');
      retired(P + 'find_food finds the prep (ref p:..., servings left)', 'Version 43: the coach\'s meal prep and food tools are gone');
      retired(P + 'two preps match: the tool tells the coach to ask which, and nothing is logged', 'Version 43: the coach\'s meal prep and food tools are gone');
      retired(P + 'the coach adds a prep from a pasted caption (whole batch ÷ 6), with a Done card', 'Version 43: the coach\'s meal prep and food tools are gone');
      retired(P + 'a link only: the coach gets the message to say, nothing saved', 'Version 43: the coach\'s meal prep and food tools are gone');
      retired(P + 'per serving and whole batch more than 5% apart: the coach is told to ask which, nothing saved', 'Version 43: the coach\'s meal prep and food tools are gone');
    });

    await section('F2', async () => {
      const P = B + ' F2 ';
      // Version 43: Meal Preps (and the Fuel tab they lived on) are gone, so this section's checks are retired by name
      retired(P + 'no preps: the coach is told to offer adding one from a screenshot of the caption, nothing logged', 'Version 43: the coach\'s meal prep logging is gone');
    });

    await section('G', async () => {
      const P = B + ' G ';
      // Version 43: Meal Preps (and the Fuel tab they lived on) are gone, so this section's checks are retired by name
      retired(P + 'on the shelf: the full batch and the one made 4 days ago (its last day); not the empty one or the one made 5 days ago', 'Version 43: Meal Preps are gone');
      retired(P + 'the chips match the shelf', 'Version 43: Meal Preps are gone');
      retired(P + 'Past preps keeps the other two', 'Version 43: Meal Preps are gone');
      retired(P + 'the setting is saved (7 days) and the 5-day-old chili is back on the shelf', 'Version 43: Meal Preps are gone');
      retired(P + 'at 3 days the 4-day-old Taco Rice leaves too', 'Version 43: Meal Preps are gone');
      retired(P + 'Made it again: a new batch, same numbers, made today, full servings; the old one stays in the past', 'Version 43: Meal Preps are gone');
      retired(P + 'the last 2 servings logged: 0 left, off the shelf', 'Version 43: Meal Preps are gone');
    });

    await section('H', async () => {
      const P = B + ' H ';
      // Version 43: Meal Preps (and the Fuel tab they lived on) are gone, so this section's checks are retired by name
      retired(P + 'without the toggle: not on Jacquie\'s shelf, no chips, not in her Meal Preps', 'Version 43: Meal Preps and food logging are gone');
      retired(P + 'her Fuel screen has no chip for it', 'Version 43: Meal Preps and food logging are gone');
      retired(P + '"Jacquie eats this too" turns sharing on', 'Version 43: Meal Preps and food logging are gone');
      retired(P + 'with the toggle: on Jacquie\'s shelf as a chip', 'Version 43: Meal Preps and food logging are gone');
      retired(P + 'her serving: in her own food log, not Tyson\'s; the shared batch goes to 9; the prep keeps no record of who', 'Version 43: Meal Preps and food logging are gone');
      retired(P + 'her Meal Preps says it is Tyson\'s, without the share toggle', 'Version 43: Meal Preps and food logging are gone');
      retired(P + 'Tyson\'s shelf shows the shared count (9 left), and his day has nothing from her', 'Version 43: Meal Preps and food logging are gone');
    });

    await section('I', async () => {
      const P = B + ' I ';
      // Version 43: Meal Preps (and the Fuel tab they lived on) are gone, so this section's checks are retired by name
      retired(P + 'a screenshot is read with the AI image call (one image, the prep prompt) and fills the card', 'Version 43: Meal Preps and reading a recipe screenshot are gone');
      retired(P + 'saved from the screenshot', 'Version 43: Meal Preps and reading a recipe screenshot are gone');
    });

    // the standing smoke test (version 38 rule), as in tests/v39.test.js
    await section('K', async () => {
      const P = B + ' K ';
      await open({ live: true, preps: { kfc: prep() } });
      const st = () => M(() => { const w = window.MorningLaps.wmState(), el = document.getElementById('wm'); return w ? { view: w.view, i: w.i, warm: w.warm, mini: !!w.mini, hidden: el.hidden, name: (el.querySelector('#wmName') || {}).textContent || '' } : { closed: true, hidden: el.hidden }; });
      const banners = () => M(() => { const e = document.getElementById('errBar'), f = document.getElementById('wmFail'); return { err: e && !e.hidden ? e.textContent : null, fail: f ? f.textContent : null, errs: window.MorningLaps.v37.errs.map(x => x.a + ': ' + x.msg) }; });
      const hide = async ms => {
        await M(() => { window.__vis = 'hidden'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__vis }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__vis === 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
        await page.clock.fastForward(ms || 2000); await page.waitForTimeout(100);
      };
      const iosReload = async () => {
        const acctDrafts = await M(p => window.__store[p], DRAFTS);
        await page.addInitScript(([p, d]) => { if (window.__v40once) return; window.__v40once = true; ['ml.drafts', 'ml.drafts.jacquie', 'ml.wm'].forEach(k => localStorage.removeItem(k)); window.__store[p] = d; }, [DRAFTS, acctDrafts]);
        await page.reload(); await ready(); await page.waitForTimeout(300);
        let last = '', same = 0;
        for (let k = 0; k < 60 && same < 3; k++) { await page.clock.fastForward(400); await page.waitForTimeout(40); const now = await M(() => JSON.stringify(Object.keys(window.__store).sort().map(p => [p, window.__store[p]]))); same = now === last ? same + 1 : 0; last = now; }
      };
      const resume = async () => { const s = await st(); if (s.closed) { await go(page, 'train'); await page.clock.fastForward(600); await page.waitForTimeout(250); await tap('#wmResume'); } else if (s.mini) await tap('#wmPill'); return st(); };
      const rowSel = (k, a, v) => '#wm .wm-raterow[data-k="' + k + '"] [data-a="' + a + '"][data-' + (a === 'wm-rate' ? 'f' : 't') + '="' + v + '"]';
      await go(page, 'train'); await page.waitForSelector('#planRowOpen'); await page.tap('#planRowTitle'); await page.waitForSelector('#pvSheet'); await page.waitForTimeout(500);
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
      // Version 43: Meal Preps and the Fuel tab are gone (the old prep doc stays seeded, harmless)
      retired(P + 'after the workout, a prep serving still logs from Fuel', 'Version 43: Meal Preps and the Fuel tab are gone');
    });

    if (sendClicks) console.log('  ' + B + ': Send needed a programmatic click ' + sendClicks + ' times (WebKit harness)');
    check(B + ' no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    await browser.close();
  }
  process.exit(finish('v40') ? 1 : 0);
})();
