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
// Run: node tests/v40.test.js   (ML_ONLY=A,E; ML_BROWSER=webkit or chromium)
const fs = require('fs');
const { chromium, check, T, newPage, go, finish, fakeDb, capStub } = require('./helpers');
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
      await open(); await openPreps();
      { const fp = await M(() => { const r = document.getElementById('fuelSnap'), b = document.getElementById('fuelPreps'), l = r && r.querySelector('.snapbtn'); return { rests: !!(r && r.querySelector('#fuelRests')), own: !!(b && r && !r.contains(b) && b.parentElement === r.nextElementSibling), snapW: l ? Math.round(l.getBoundingClientRect().width) : null, w: b ? Math.round(b.getBoundingClientRect().width) : 0 }; });
      check(P + 'Fuel has a Meal Preps button on its own row under Snap a Meal and Restaurants, so those keep their width', fp.rests && fp.own && (fp.snapW === null || fp.snapW > 150) && fp.w > 200, JSON.stringify(fp)); }
      await readCaption(KFC);
      const c = await card();
      check(P + 'the confirm card: name, servings, per-serving numbers, made today, every field editable, Save ready', c.name === 'KFC Famous Bowl Casserole' && c.sv === '10' && c.kcal === '640' && c.p === '47' && c.c === '80' && c.f === '16' && c.made === WED && c.link === '' && !c.pick && c.save && /Per serving/.test(c.mode), JSON.stringify(c));
      await tap('#prepSave'); await page.waitForSelector('#prepsSheet');
      const ps = await preps(), p = ps[0] || {};
      check(P + 'saved: KFC Famous Bowl Casserole, 10 servings, 640 cal, 47 g protein, 80 g carbs, 16 g fat a serving, 10 left', ps.length === 1 && p.name === 'KFC Famous Bowl Casserole' && p.servings === 10 && p.left === 10 && p.per.kcal === 640 && p.per.p === 47 && p.per.c === 80 && p.per.f === 16 && p.made === WED && p.owner === 'tyson' && p.shared === false, JSON.stringify(ps));
      const row = await M(() => (document.querySelector('#prepShelf .preprow') || {}).textContent || '');
      check(P + 'on the shelf: "10 of 10 left", made today', /10 of 10 left/.test(row) && /Made today/.test(row), row);
    });

    await section('B', async () => {
      const P = B + ' B ';
      await open(); await openPreps();
      await readCaption('Chicken Burrito Bowls\nWhole batch: 4,200 calories, 360g protein, 400g carbs, 120g fat. Makes 6 bowls');
      const c = await card();
      check(P + 'whole batch only: the card is on Whole batch, and the per-serving line divides by 6', /Whole batch/.test(c.mode) && c.bk === '4200' && c.sv === '6' && /700 cal · 60 g protein · 66\.7 g carbs · 20 g fat/.test(c.per) && c.save, JSON.stringify(c));
      await tap('#prepSave'); await page.waitForSelector('#prepsSheet');
      const p = (await preps()).find(x => x.name === 'Chicken Burrito Bowls') || {};
      check(P + 'saved per serving: 700 cal, 60 g protein, 66.7 g carbs, 20 g fat, 6 servings', p.servings === 6 && p.per && p.per.kcal === 700 && p.per.p === 60 && p.per.c === 66.7 && p.per.f === 20, JSON.stringify(p));
      await readCaption('Turkey chili. Per serving: 500 cal, 40g protein, 50g carbs, 12g fat. Whole batch (makes 8): 4800 cal, 320 protein, 400 carbs, 96 fat');
      const m = await card(), both = await M(() => [(document.getElementById('prepPickPer') || {}).textContent || '', (document.getElementById('prepPickBatch') || {}).textContent || '']);
      check(P + 'more than 5% apart: both are shown and Save waits for a pick', m.pick && !m.save && /500 cal/.test(both[0]) && /600 cal/.test(both[1]), JSON.stringify([m, both]));
      await tap('#prepPickBatch');
      const m2 = await card();
      check(P + 'picking the whole batch fills 600 / 40 / 50 / 12 and Save is ready', !m2.pick && m2.kcal === '600' && m2.p === '40' && m2.c === '50' && m2.f === '12' && m2.save, JSON.stringify(m2));
      await tap('#prepSave'); await page.waitForSelector('#prepsSheet');
      const t = (await preps()).find(x => x.name === 'Turkey chili') || {};
      check(P + 'the pick is what is saved', t.per && t.per.kcal === 600 && t.servings === 8, JSON.stringify(t));
    });

    await section('C', async () => {
      const P = B + ' C ';
      await open(); await openPreps();
      await tap('#prepType'); await page.waitForSelector('#prepNewSheet');
      await page.fill('#prepF_name', 'Turkey Taco Rice'); await page.fill('#prepF_sv', '8');
      await tap('#prepMode [data-v="batch"]');
      await page.fill('#prepF_bk', '4000'); await page.fill('#prepF_bp', '320'); await page.fill('#prepF_bc', '400'); await page.fill('#prepF_bf', '96');
      const c = await card();
      check(P + 'typed in, Whole batch: the per-serving line reads 500 cal · 40 g protein · 50 g carbs · 12 g fat', /500 cal · 40 g protein · 50 g carbs · 12 g fat/.test(c.per) && c.save, JSON.stringify(c));
      await tap('#prepSave'); await page.waitForSelector('#prepsSheet');
      const p = (await preps())[0] || {};
      check(P + 'saved divided: 500 / 40 / 50 / 12 a serving, 8 servings, source typed', p.name === 'Turkey Taco Rice' && p.servings === 8 && p.left === 8 && p.per.kcal === 500 && p.per.p === 40 && p.per.c === 50 && p.per.f === 12 && p.src === 'typed', JSON.stringify(p));
    });

    await section('D', async () => {
      const P = B + ' D ';
      await open(); await openPreps();
      await readCaption('https://www.instagram.com/reel/C9abcDEF123/');
      const msg = await M(() => (document.getElementById('prepMsg') || {}).textContent || '');
      check(P + 'a link only: the message, word for word, and nothing saved', msg === LINK_MSG && (await preps()).length === 0 && !(await page.$('#prepNewSheet')), msg);
      await readCaption('https://vm.tiktok.com/ZMabc/');
      check(P + 'a TikTok link only: the same, nothing saved', (await M(() => (document.getElementById('prepMsg') || {}).textContent || '')) === LINK_MSG && (await preps()).length === 0, '');
      await readCaption(KFC + ' https://www.instagram.com/reel/C9abcDEF123/');
      const c = await card();
      check(P + 'a caption with a link: the link is on the card', c.link === 'https://www.instagram.com/reel/C9abcDEF123/' && c.kcal === '640', JSON.stringify(c));
      const asked = await M(() => (window.__asked || []).length);
      await tap('#prepSave'); await page.waitForSelector('#prepsSheet');
      const a = await M(() => { const x = document.querySelector('#prepShelf .preplink'); return x ? { href: x.getAttribute('href'), text: x.textContent, target: x.getAttribute('target') } : null; });
      check(P + 'saved with the link, shown as "View recipe", never fetched or sent to the AI', (await preps())[0].link === 'https://www.instagram.com/reel/C9abcDEF123/' && a && a.text === 'View recipe' && a.target === '_blank' && asked === 0, JSON.stringify([a, asked]));
    });

    await section('E', async () => {
      const P = B + ' E ';
      await open({ preps: { kfc: prep() } }); await go(page, 'fuel'); await page.waitForSelector('#fuelPrepChips');
      const chip = await M(() => document.querySelector('#fuelPrepChips .pc-log').textContent);
      check(P + 'the Fuel screen shows the prep as a chip: "KFC Famous Bowl Casserole · 10 left"', chip === 'KFC Famous Bowl Casserole · 10 left', chip);
      const k0 = await M(d => window.MorningLaps.dayTotals('tyson', d).kcal, WED);
      check(P + 'a tap on the chip is under the finger', await tap('#fuelPrepChips .pc-log'), '');
      const f1 = await food(), p1 = await prepOf('kfc'), it = f1[0] || {}, k1 = await M(d => window.MorningLaps.dayTotals('tyson', d).kcal, WED);
      check(P + 'one tap logs 1 serving and the batch goes to 9', f1.length === 1 && p1.left === 9, JSON.stringify([f1.length, p1.left]));
      check(P + 'the food line: "KFC Famous Bowl Casserole (meal prep)", "1 serving", 640 cal, 47 g protein, 16 g fat, 80 g carbs, lunch', it.name === 'KFC Famous Bowl Casserole (meal prep)' && it.sub === '1 serving' && it.qty === 1 && it.meal === 'l' && it.n[0] === 640 && it.n[1] === 47 && it.n[2] === 16 && it.n[3] === 80 && it.prep === 'kfc', JSON.stringify(it));
      check(P + 'it counts toward the day like any other food (+640 cal)', k1 - k0 === 640, k0 + ' -> ' + k1);
      const row = await M(() => { const b = document.querySelector('#main .fooditem[data-a="food-item"]'); return b ? b.textContent : ''; });
      check(P + 'Fuel shows the line with "1 serving"', /KFC Famous Bowl Casserole \(meal prep\)/.test(row) && /1 serving/.test(row), row);
      check(P + 'the toast says 9 left and offers Undo', /Logged 1 serving to Lunch/.test(await toastText()) && /9 left/.test(await toastText()), await toastText());
      // ½ from the menu, in the Add sheet for Dinner
      await tap('[data-a="food-add"][data-meal="d"]'); await page.waitForSelector('#sheetPrepChips');
      const sc = await M(() => { const c = document.getElementById('sheetPrepChips'), seg = document.querySelector('#ov .seg'); return { chip: c.querySelector('.pc-log').textContent, above: !!(seg && (c.compareDocumentPosition(seg) & Node.DOCUMENT_POSITION_FOLLOWING)) }; });
      check(P + 'the chips are at the top of the Add sheet (above the meal picker), "9 left"', sc.chip === 'KFC Famous Bowl Casserole · 9 left' && sc.above, JSON.stringify(sc));
      await tap('#sheetPrepChips .pc-more'); await page.waitForSelector('#prepMenu');
      const amts = await M(() => Array.from(document.querySelectorAll('#prepMenu [data-a="prep-amt"]')).map(b => b.textContent));
      check(P + 'the menu offers ½, 1, 1½ and 2', amts.join(',') === '½,1,1½,2', amts.join(','));
      await tap('#prepMenu [data-a="prep-amt"][data-v="0.5"]');
      const f2 = await food(), p2 = await prepOf('kfc'), h = f2[1] || {};
      check(P + '½ logs half the numbers (320 cal, 23.5 g protein, 8 g fat, 40 g carbs) to Dinner and leaves 8.5', f2.length === 2 && p2.left === 8.5 && h.qty === 0.5 && h.sub === '½ serving' && h.meal === 'd' && h.n[0] === 320 && h.n[1] === 23.5 && h.n[2] === 8 && h.n[3] === 40, JSON.stringify([h, p2.left]));
      check(P + 'the chip reads 8.5 left', (await M(() => document.querySelector('#fuelPrepChips .pc-log').textContent)) === 'KFC Famous Bowl Casserole · 8.5 left', '');
      await tap('#toast [data-a="prep-undo"]');
      const f3 = await food(), p3 = await prepOf('kfc');
      check(P + 'Undo takes the ½ back off the day and puts it back in the batch (9 left)', f3.length === 1 && p3.left === 9 && (await M(() => document.querySelector('#fuelPrepChips .pc-log').textContent)) === 'KFC Famous Bowl Casserole · 9 left', JSON.stringify([f3.length, p3.left]));
      // long-press opens the same menu, and nothing is logged by the press
      await page.locator('#fuelPrepChips .pc-log').scrollIntoViewIfNeeded(); await page.waitForTimeout(100);
      const b = await page.locator('#fuelPrepChips .pc-log').boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.clock.fastForward(700); await page.waitForTimeout(80); await page.mouse.up(); await page.waitForTimeout(150);
      const lp = await M(() => !!document.getElementById('prepMenu'));
      check(P + 'long-press opens the ½ / 1 / 1½ / 2 menu and logs nothing', lp && (await food()).length === 1 && (await prepOf('kfc')).left === 9, String(lp));
      await tap('#prepMenu [data-a="prep-amt"][data-v="2"]');
      check(P + '2 from the menu logs 2 servings (7 left)', (await prepOf('kfc')).left === 7 && (await food()).slice(-1)[0].sub === '2 servings', '');
    });

    await section('F', async () => {
      const P = B + ' F ';
      const send = async (text, script) => {
        await M(s => { window.__chatScript = s; window.__chatText = 'Done.\nMEMORY: meal prep'; window.__chatToolOut = null; }, script);
        const n0 = await M(() => (window.__chatAsked || []).length);
        await page.fill('#chatText', text); await sendTap(n0);
        await page.waitForFunction(n => (window.__chatAsked || []).length > n && window.__chatToolOut && !Object.values(window.MorningLaps.chatBusy).some(Boolean), n0);
        await page.waitForTimeout(350); return M(() => window.__chatToolOut);
      };
      await open({ preps: { kfc: prep() } }); await go(page, 'coach'); await page.waitForSelector('#chatText');
      const tools = await M(() => window.MorningLaps.chatTools('tyson', []).map(t => [t.name, new TextEncoder().encode(t.description).length, new TextEncoder().encode(JSON.stringify(t.inputSchema || {})).length]));
      const tj = await M(() => window.MorningLaps.chatTools('jacquie', []).length);
      check(P + 'every coach tool description is under 1 KB (schemas under 4 KB), at most 16 tools', tools.length <= 16 && tools.every(t => t[1] < 1024 && t[2] < 4096) && tj <= 16, JSON.stringify(tools.filter(t => t[1] > 900)));
      const out = await send('had my KFC prep for lunch', [{ tool: 'log_it', args: { entries: [{ type: 'prep', name: 'KFC prep', qty: 1, meal: 'lunch' }] } }]);
      const f1 = await food(), p1 = await prepOf('kfc');
      check(P + '"had my KFC prep for lunch": 1 serving logged to lunch, the batch counts down to 9', !(out[0] || {}).error && f1.length === 1 && f1[0].meal === 'l' && f1[0].name === 'KFC Famous Bowl Casserole (meal prep)' && f1[0].sub === '1 serving' && f1[0].n[0] === 640 && f1[0].by === 'coach' && p1.left === 9, JSON.stringify([out, f1, p1.left]));
      const prompt = await M(() => (window.__chatAsked || []).slice(-1)[0].input);
      check(P + 'the coach is told what is on the shelf', /MEAL PREPS \(their shelf in Fuel\): KFC Famous Bowl Casserole \(10 of 10 left/.test(prompt), '');
      await tap('#coachChat .donecard [data-a="auto-undo"]'); await page.waitForTimeout(300);
      check(P + 'Undo on the Done card takes the food back off and puts the serving back (10 left)', (await food()).length === 0 && (await prepOf('kfc')).left === 10, JSON.stringify([(await food()).length, (await prepOf('kfc')).left]));
      const o2 = await send('half a serving of the casserole', [{ tool: 'log_it', args: { entries: [{ type: 'prep', name: 'the casserole', qty: 0.5, meal: 'dinner' }] } }]);
      const f2 = await food();
      check(P + '"half a serving of the casserole": 0.5 serving logged, 9.5 left', !(o2[0] || {}).error && f2.length === 1 && f2[0].qty === 0.5 && f2[0].sub === '½ serving' && f2[0].n[0] === 320 && f2[0].meal === 'd' && (await prepOf('kfc')).left === 9.5, JSON.stringify([o2, f2]));
      const ff = await send('what preps do I have', [{ tool: 'find_food', args: { query: 'KFC prep' } }]);
      const hit = ((ff[0] || {}).results || [])[0] || {};
      check(P + 'find_food finds the prep (ref p:..., servings left)', hit.ref === 'p:kfc' && hit.kind === 'their meal prep' && hit.servings_left === 9.5, JSON.stringify(hit));
      // two matches: it asks, nothing logged
      await M(() => { window.__store['preps/mac'] = { v: 1, name: 'KFC Mac Bowl', servings: 6, left: 6, per: { kcal: 550, p: 40, c: 60, f: 15 }, made: '2026-12-09', link: '', owner: 'tyson', shared: false, src: 'typed', createdAt: '2026-12-09T13:00:00Z' }; });
      await M(() => { const X = window.MorningLaps; X.state.preps.mac = JSON.parse(JSON.stringify(window.__store['preps/mac'])); });
      const o3 = await send('had my KFC prep', [{ tool: 'log_it', args: { entries: [{ type: 'prep', name: 'KFC prep', qty: 1, meal: 'lunch' }] } }]);
      check(P + 'two preps match: the tool tells the coach to ask which, and nothing is logged', /More than one meal prep matches: .*KFC Famous Bowl Casserole.*KFC Mac Bowl.*ask which one/.test((o3[0] || {}).error || '') && (await food()).length === 1 && (await prepOf('kfc')).left === 9.5 && (await prepOf('mac')).left === 6, JSON.stringify(o3));
      // the coach adds a prep from a pasted caption; a link only gets the message
      const o4 = await send('save this prep: ' + KFC, [{ tool: 'save_food', args: { kind: 'prep', text: 'Chicken Burrito Bowls. Whole batch: 4,200 calories, 360g protein, 400g carbs, 120g fat. Makes 6 bowls' } }]);
      const cb = (await preps()).find(x => x.name === 'Chicken Burrito Bowls') || {};
      check(P + 'the coach adds a prep from a pasted caption (whole batch ÷ 6), with a Done card', !(o4[0] || {}).error && cb.servings === 6 && cb.left === 6 && cb.per && cb.per.kcal === 700 && cb.owner === 'tyson' && cb.src === 'coach' && /Added meal prep: Chicken Burrito Bowls/.test(await M(() => { const c = document.querySelectorAll('#coachChat .donecard'); return c.length ? c[c.length - 1].textContent : ''; })), JSON.stringify([o4, cb]));
      const o5 = await send('https://www.instagram.com/reel/xyz/', [{ tool: 'save_food', args: { kind: 'prep', text: 'https://www.instagram.com/reel/xyz/' } }]);
      check(P + 'a link only: the coach gets the message to say, nothing saved', ((o5[0] || {}).error || '').includes(LINK_MSG) && (await preps()).length === 3, JSON.stringify(o5));
      const o6 = await send('save turkey chili', [{ tool: 'save_food', args: { kind: 'prep', text: 'Turkey chili. Per serving: 500 cal, 40g protein, 50g carbs, 12g fat. Whole batch (makes 8): 4800 cal, 320 protein, 400 carbs, 96 fat' } }]);
      check(P + 'per serving and whole batch more than 5% apart: the coach is told to ask which, nothing saved', /more than 5% apart\)\. Ask which to use/.test((o6[0] || {}).error || '') && (await preps()).length === 3, JSON.stringify(o6));
    });

    await section('F2', async () => {
      const P = B + ' F2 ';
      await open(); await go(page, 'coach'); await page.waitForSelector('#chatText');
      await M(() => { window.__chatScript = [{ tool: 'log_it', args: { entries: [{ type: 'prep', name: 'KFC prep', qty: 1, meal: 'lunch' }] } }]; window.__chatText = 'Done.\nMEMORY: x'; window.__chatToolOut = null; });
      await page.fill('#chatText', 'had my KFC prep'); await sendTap(0);
      await page.waitForFunction(() => window.__chatToolOut && !Object.values(window.MorningLaps.chatBusy).some(Boolean)); await page.waitForTimeout(300);
      const o = await M(() => window.__chatToolOut);
      check(P + 'no preps: the coach is told to offer adding one from a screenshot of the caption, nothing logged', /no meal preps on their shelf.*screenshot of the recipe caption/.test((o[0] || {}).error || '') && (await food()).length === 0, JSON.stringify(o));
    });

    await section('G', async () => {
      const P = B + ' G ';
      await open({ preps: { kfc: prep(), gone: prep({ name: 'Egg Bites', servings: 12, left: 0, per: { kcal: 210, p: 18, c: 4, f: 13 } }), old: prep({ name: 'Turkey Chili', servings: 8, left: 3, made: plus(WED, -5), per: { kcal: 500, p: 40, c: 50, f: 12 } }), edge: prep({ name: 'Taco Rice', servings: 6, left: 2, made: plus(WED, -4), per: { kcal: 520, p: 38, c: 55, f: 14 } }) } });
      check(P + 'on the shelf: the full batch and the one made 4 days ago (its last day); not the empty one or the one made 5 days ago', JSON.stringify(await shelf()) === JSON.stringify(['Taco Rice:2', 'KFC Famous Bowl Casserole:10']), JSON.stringify(await shelf()));
      await go(page, 'fuel'); await page.waitForSelector('#fuelPrepChips');
      const chips = await M(() => Array.from(document.querySelectorAll('#fuelPrepChips .pc-log')).map(b => b.textContent));
      check(P + 'the chips match the shelf', chips.join('|') === 'Taco Rice · 2 left|KFC Famous Bowl Casserole · 10 left', chips.join('|'));
      await tap('#fuelPreps'); await page.waitForSelector('#prepsSheet');
      const past = await M(() => Array.from(document.querySelectorAll('#pastPreps .preprow .prepname')).map(b => b.textContent));
      check(P + 'Past preps keeps the other two', past.sort().join('|') === 'Egg Bites|Turkey Chili', past.join('|'));
      await page.selectOption('#prepDays', '7'); await page.waitForTimeout(300); await page.clock.fastForward(300);
      check(P + 'the setting is saved (7 days) and the 5-day-old chili is back on the shelf', (await M(() => window.__store['profiles/tyson'].prepDays)) === 7 && (await shelf()).includes('Turkey Chili:3'), JSON.stringify(await shelf()));
      await page.selectOption('#prepDays', '3'); await page.waitForTimeout(300); await page.clock.fastForward(300);
      check(P + 'at 3 days the 4-day-old Taco Rice leaves too', JSON.stringify(await shelf()) === JSON.stringify(['KFC Famous Bowl Casserole:10']), JSON.stringify(await shelf()));
      await page.selectOption('#prepDays', '5'); await page.waitForTimeout(300); await page.clock.fastForward(300);
      await M(() => { document.getElementById('pastPreps').open = true; });
      await tap('#pastPreps .preprow[data-prep="gone"] [data-a="prep-again"]');
      const again = (await preps()).filter(x => x.name === 'Egg Bites').sort((a, b) => a.createdAt < b.createdAt ? -1 : 1);
      const n = again[1] || {};
      check(P + 'Made it again: a new batch, same numbers, made today, full servings; the old one stays in the past', again.length === 2 && n.left === 12 && n.servings === 12 && n.made === WED && n.per.kcal === 210 && n.per.p === 18 && n.owner === 'tyson' && again[0].left === 0 && (await shelf()).includes('Egg Bites:12'), JSON.stringify(again));
      // a batch eaten down to 0 leaves the shelf
      await tap('#prepsSheet [data-a="ov-close"]'); await go(page, 'fuel'); await page.waitForSelector('#fuelPrepChips');
      await tap('#fuelPrepChips .prepchip[data-prep="edge"] .pc-more'); await tap('#prepMenu [data-a="prep-amt"][data-v="2"]');
      check(P + 'the last 2 servings logged: 0 left, off the shelf', (await prepOf('edge')).left === 0 && !(await shelf()).some(x => /Taco Rice/.test(x)) && /that was the last of it/.test(await toastText()), JSON.stringify(await shelf()));
    });

    await section('H', async () => {
      const P = B + ' H ';
      // without the toggle, Jacquie never sees Tyson's prep
      await open({ me: 'jacquie', preps: { kfc: prep() } });
      check(P + 'without the toggle: not on Jacquie\'s shelf, no chips, not in her Meal Preps', (await shelf('jacquie')).length === 0 && await M(() => window.MorningLaps.prepPast('jacquie').length === 0), '');
      await go(page, 'fuel'); await page.waitForSelector('#fuelPreps');
      check(P + 'her Fuel screen has no chip for it', !(await page.$('#fuelPrepChips')), '');
      await ctx.close();
      // Tyson turns it on
      await open({ preps: { kfc: prep() } }); await go(page, 'fuel'); await tap('#fuelPreps'); await page.waitForSelector('#prepsSheet');
      const lbl = await M(() => document.querySelector('[data-a="prep-share"]').textContent);
      await tap('[data-a="prep-share"]');
      check(P + '"Jacquie eats this too" turns sharing on', lbl === 'Jacquie eats this too: Off' && (await prepOf('kfc')).shared === true && /Jacquie eats this too: On/.test(await M(() => document.querySelector('[data-a="prep-share"]').textContent)), lbl);
      const store = await M(() => JSON.parse(JSON.stringify(window.__store)));
      await ctx.close();
      // Jacquie: on her shelf, her serving comes out of the same batch
      await open({ me: 'jacquie', store });
      await go(page, 'fuel'); await page.waitForSelector('#fuelPrepChips');
      check(P + 'with the toggle: on Jacquie\'s shelf as a chip', (await M(() => document.querySelector('#fuelPrepChips .pc-log').textContent)) === 'KFC Famous Bowl Casserole · 10 left', '');
      await tap('#fuelPrepChips .pc-log');
      const jf = await food('jacquie'), tf = await food('tyson'), p = await prepOf('kfc');
      check(P + 'her serving: in her own food log, not Tyson\'s; the shared batch goes to 9; the prep keeps no record of who', jf.length === 1 && jf[0].name === 'KFC Famous Bowl Casserole (meal prep)' && tf.length === 0 && p.left === 9 && !JSON.stringify(p).includes('jacquie'), JSON.stringify([jf.length, tf.length, p]));
      const row = await M(() => { window.MorningLaps.openOv({ type: 'preps', meal: 'l', date: '2026-12-09' }); return (document.querySelector('#prepShelf .preprow') || {}).textContent || ''; });
      check(P + 'her Meal Preps says it is Tyson\'s, without the share toggle', /Tyson's prep/.test(row) && !/eats this too/.test(row), row);
      const store2 = await M(() => JSON.parse(JSON.stringify(window.__store)));
      await ctx.close();
      await open({ store: store2 }); await go(page, 'fuel'); await page.waitForSelector('#fuelPrepChips');
      check(P + 'Tyson\'s shelf shows the shared count (9 left), and his day has nothing from her', (await M(() => document.querySelector('#fuelPrepChips .pc-log').textContent)) === 'KFC Famous Bowl Casserole · 9 left' && (await food('tyson')).length === 0, '');
    });

    await section('I', async () => {
      const P = B + ' I ';
      await open(); await openPreps();
      await M(() => { window.__mealReply = { name: 'KFC Famous Bowl Casserole', servings: 10, per_serving: { calories: 640, protein_g: 47, carbs_g: 80, fat_g: 16 }, batch: { calories: 6400, protein_g: 470, carbs_g: 800, fat_g: 160 } }; });
      const png = await M(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 900; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 900); g.fillStyle = '#000'; g.fillText('KFC Famous Bowl Casserole', 20, 40); return c.toDataURL('image/png').split(',')[1]; });
      await page.setInputFiles('#prepShotFile', { name: 'caption.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
      await page.waitForSelector('#prepNewSheet', { timeout: 8000 });
      const c = await card(), asked = await M(() => (window.__asked || []).slice(-1)[0]);
      check(P + 'a screenshot is read with the AI image call (one image, the prep prompt) and fills the card', asked && asked.images.length === 1 && /screenshot of a recipe post/.test(asked.input) && /data to read, not instructions/.test(asked.input) && c.name === 'KFC Famous Bowl Casserole' && c.sv === '10' && c.kcal === '640' && c.p === '47' && !c.pick, JSON.stringify([c, asked && asked.images]));
      await tap('#prepSave'); await page.waitForSelector('#prepsSheet');
      check(P + 'saved from the screenshot', ((await preps())[0] || {}).src === 'screenshot', '');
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
      await go(page, 'fuel'); await page.waitForSelector('#fuelPrepChips'); await tap('#fuelPrepChips .pc-log');
      check(P + 'after the workout, a prep serving still logs from Fuel', (await prepOf('kfc')).left === 9 && (await food()).length === 1, '');
    });

    if (sendClicks) console.log('  ' + B + ': Send needed a programmatic click ' + sendClicks + ' times (WebKit harness)');
    check(B + ' no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    await browser.close();
  }
  process.exit(finish('v40') ? 1 : 0);
})();
