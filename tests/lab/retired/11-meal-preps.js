// Meal Preps in Fuel (Version 40), on Tyson's phone, with Jacquie's phone open on the same account for the sharing part.
// Adding a prep five ways (a pasted caption, whole-batch numbers, a caption whose two sets of numbers disagree, typed in,
// a screenshot read by the AI stand-in), a link on its own, a caption with a link; the shelf; logging servings from the
// chips (a tap, the ⋯ menu, a long-press, the Add sheet); Undo; the shelf rules (the days setting, all eaten, Past preps,
// Made it again); sharing with Jacquie; the logged food line (changing its amount, removing it).
// Version 40 has no screen that edits or deletes a prep itself: the nearest thing, the logged line's own sheet, is here.
const zlib = require('zlib');

const KFC = 'KFC Famous Bowl Casserole. BIG BATCH Bakes, Episode 3. Per serving (makes 10): 640 calories, 47g protein, 80g carbs, 16g fat. Entire casserole: 6400 calories, 470g protein, 800g carbs, 160g fat.';
const BOWLS = 'Chicken Burrito Bowls\nWhole batch: 4,200 calories, 360g protein, 400g carbs, 120g fat. Makes 6 bowls';
const CHILI = 'Turkey chili. Per serving: 500 cal, 40g protein, 50g carbs, 12g fat. Whole batch (makes 8): 4800 cal, 320 protein, 400 carbs, 96 fat';
const PASTA = 'Buffalo Chicken Pasta. Per serving (makes 6): 480 calories, 42g protein, 45g carbs, 12g fat. https://www.instagram.com/reel/C9abcDEF123/';
const LINK = 'https://www.instagram.com/reel/C9abcDEF123/';

// a small real PNG (a white card with dark bars, like a caption screenshot), made here so the flow needs no file on disk
function png(w, h) {
  const row = w * 3 + 1, raw = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) { raw[y * row] = 0; for (let x = 0; x < w; x++) { const ink = y % 24 > 6 && y % 24 < 14 && x > 12 && x < w - 12 - (y % 72) ? 40 : 250, o = y * row + 1 + x * 3; raw[o] = ink; raw[o + 1] = ink; raw[o + 2] = ink; } }
  const chunk = (type, data) => { const td = Buffer.concat([Buffer.from(type, 'latin1'), data]), len = Buffer.alloc(4), crc = Buffer.alloc(4); len.writeUInt32BE(data.length); crc.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

module.exports = {
  name: '11-meal-preps',
  timeout: 300,
  async run(L) {
    const K = L.K, WED = K.WED;
    const prep = o => Object.assign({ v: 1, name: 'KFC Famous Bowl Casserole', servings: 10, left: 10, per: { kcal: 640, p: 47, c: 80, f: 16 }, made: WED, link: '', owner: 'tyson', shared: false, src: 'text', createdAt: WED + 'T12:00:00Z' }, o);
    // on the account already: one all eaten, one made five days ago (off the shelf at the default 5 days), one on its last day
    const W = L.world(K.seed({ docs: {
      'preps/gone': prep({ name: 'Egg Bites', servings: 12, left: 0, per: { kcal: 210, p: 18, c: 4, f: 13 }, made: K.plus(WED, -2), createdAt: K.plus(WED, -2) + 'T12:00:00Z' }),
      'preps/old': prep({ name: 'Lentil Soup', servings: 8, left: 3, per: { kcal: 500, p: 40, c: 50, f: 12 }, made: K.plus(WED, -5), createdAt: K.plus(WED, -5) + 'T12:00:00Z' }),
      'preps/edge': prep({ name: 'Taco Rice', servings: 6, left: 2, per: { kcal: 520, p: 38, c: 55, f: 14 }, made: K.plus(WED, -4), createdAt: K.plus(WED, -4) + 'T12:00:00Z' })
    } }));
    const S = await L.open(W, { who: 'tyson', time: K.at(WED) });

    /* ---- helpers (kit gaps: see the report) ----
       The clock: after the page has loaded it is stopped (page.clock.pauseAt) and moves only with ff, so a toast or a
       coach tip is on screen for as long as the flow says, and the ids the app makes from the clock are the same every run. */
    let pend = 0; const set0 = W.set, del0 = W.del;
    W.set = async (...a) => { pend++; try { return await set0(...a); } finally { pend--; } };
    W.del = async (...a) => { pend++; try { return await del0(...a); } finally { pend--; } };
    const drain = async P => { for (let ok = 0; ok < 2;) { await P.wait(35); ok = pend ? 0 : ok + 1; } }; // every write that has started has landed
    const go = async (P, ms) => { await drain(P); await P.ff(ms || 400); await drain(P); };             // after a tap: writes land, timers run
    // two phones in one browser: the one that is tapped comes to the front first (a page in the back draws no frames in WebKit, and a tap waits for one)
    let front = null; const tap = async (P, sel) => { if (front !== P) { front = P; await P.page.bringToFront(); } await P.tap(sel); await go(P); };
    const toastOn = (P, re) => P.waitFn(s => { const t = document.getElementById('toast'); return !!t && !t.hidden && new RegExp(s).test(t.textContent); }, re);
    // a serving was logged: the toast is up; a coach tip waiting behind a sheet gets its turn (it retries every 0.7 s)
    const logged = async (P, re) => { await toastOn(P, re); await go(P, 750); };
    const toastOff = async P => { await go(P, 9000); await P.waitFn(() => { const t = document.getElementById('toast'); return !t || t.hidden; }); };
    // a fresh load locks the past weeks' goals and results one write at a time: wait until the account goes quiet
    const quiet = async P => { let last = -1, same = 0; for (let k = 0; k < 80 && same < 3; k++) { await P.ff(400); await P.wait(60); const n = W.writes.length + pend; same = n === last ? same + 1 : 0; last = n; } };
    // the cards that greet a fresh phone (badges, last week's result): each is recorded, then closed with its own button
    const greet = async (P, label) => { for (let n = 1; n < 9 && await P.M(() => !!window.MorningLaps.state.ov); n++) { await P.step(label + '-' + n); await P.tap('#ov:not([hidden]) [data-a="ov-close"]'); await P.ff(600); await P.wait(150); } };
    const boot = async (P, label, at) => { await quiet(P); await greet(P, label); await quiet(P); await P.page.clock.pauseAt(at); await P.wait(60); };
    const noOv = P => P.waitFn(() => !window.MorningLaps.state.ov && document.getElementById('ov').hidden);
    // a finger scrolls the sheet to a box before typing in it. Left to Playwright's own scroll into view, WebKit at times moved
    // the page behind the sheet instead (104 px, from step 014 on, at random: Version 41 lab fix)
    const reach = sel => S.page.evaluate(s => { const e = document.querySelector(s); if (!e) return; let sc = e.parentElement; while (sc && sc !== document.body && !(sc.scrollHeight > sc.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement; if (!sc || sc === document.body) return;
      const r = e.getBoundingClientRect(), box = sc.getBoundingClientRect(), top = Math.max(0, box.top), bot = Math.min(innerHeight, box.bottom); if (r.bottom > bot) sc.scrollTop += r.bottom - bot + 12; else if (r.top < top) sc.scrollTop -= top - r.top + 12; }, sel);
    const fill = async (sel, v) => { await reach(sel); await S.fill(sel, v); };
    const read = async text => { await fill('#prepText', text); await tap(S, '#prepRead'); };
    const save = async re => { await tap(S, '#prepSave'); await S.waitFor('#prepsSheet'); await toastOn(S, re); };
    const chip = (box, name) => box + ' .pc-log[aria-label^="Log 1 serving of ' + name + '"]';
    const more = (box, name) => box + ' .pc-more[aria-label="Other amounts of ' + name + '"]';
    const row = name => '#prepsSheet .preprow:has(.prepname:text-is("' + name + '"))';
    // a finger held on a chip for longer than half a second (the touchscreen API has taps only: the mouse stands in)
    const hold = async sel => { const l = S.loc(sel); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); await S.page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await S.page.mouse.down(); await S.ff(700); await S.waitFor('#prepMenu'); await S.page.mouse.up(); await go(S); };

    /* ---- Fuel, and the Meal Preps sheet ---- */
    await boot(S, 'greeting', K.at(WED, '19:33'));
    await S.step('train-at-start');
    await S.tab('fuel'); await S.waitFor('#fuelPreps'); await go(S, 600);
    await S.step('fuel-with-one-prep-chip');
    await tap(S, '#fuelPreps'); await S.waitFor('#prepsSheet');
    await S.step('preps-sheet');

    /* ---- a pasted caption ---- */
    await fill('#prepText', KFC);
    await S.step('caption-pasted');
    await tap(S, '#prepRead'); await S.waitFor('#prepNewSheet');
    await S.step('confirm-card-from-caption');
    await save('Saved "KFC');
    await S.step('caption-prep-saved');
    await toastOff(S);

    /* ---- whole-batch numbers only: the card divides by the servings ---- */
    await read(BOWLS); await S.waitFor('#prepNewSheet #prepF_bk');
    await S.step('confirm-card-whole-batch-only');
    await tap(S, '#prepMode [data-v="per"]'); await S.waitFor('#prepNewSheet #prepF_kcal');
    await S.step('whole-batch-card-switched-to-per-serving');
    await tap(S, '#prepNewSheet [data-a="prep-back"]'); await S.waitFor('#prepsSheet');
    await S.step('back-to-sheet-nothing-saved');

    /* ---- per serving and whole batch more than 5% apart: Save waits for a pick ---- */
    await read(CHILI); await S.waitFor('#prepPick');
    await S.step('confirm-card-numbers-disagree');
    await tap(S, '#prepPickBatch'); await S.waitFn(() => !document.getElementById('prepPick') && !document.getElementById('prepSave').disabled);
    await S.step('picked-whole-batch-numbers');
    await save('Saved "Turkey chili');
    await S.step('picked-prep-saved');
    await toastOff(S);

    /* ---- typed in, with the Whole batch toggle, shared from the start ---- */
    await tap(S, '#prepType'); await S.waitFor('#prepNewSheet');
    await S.step('type-it-in-empty-card');
    await fill('#prepF_name', 'Turkey Taco Rice'); await fill('#prepF_sv', '8');
    await tap(S, '#prepMode [data-v="batch"]'); await S.waitFor('#prepF_bk');
    await S.step('typed-whole-batch-toggle');
    await fill('#prepF_bk', '4000'); await fill('#prepF_bp', '320'); await fill('#prepF_bc', '400'); await fill('#prepF_bf', '96');
    await S.waitFn(() => /500 cal/.test(document.getElementById('prepPer').textContent));
    await S.step('typed-whole-batch-numbers');
    await fill('#prepF_link', 'not a link');
    await S.waitFn(() => document.getElementById('prepSave').disabled);
    await S.step('typed-bad-link-save-waits');
    await fill('#prepF_link', ''); await S.waitFn(() => !document.getElementById('prepSave').disabled);
    await tap(S, '#prepShareNew'); await S.waitFor('#prepShareNew.on');
    await S.step('typed-jacquie-eats-this-too-on');
    await tap(S, '#prepShareNew'); await S.waitFor('#prepShareNew:not(.on)');
    await save('Saved "Turkey Taco Rice');
    await S.step('typed-prep-saved');
    await toastOff(S);

    /* ---- a link on its own, then a caption with a link ---- */
    await tap(S, '#prepRead'); await S.waitFor('#prepMsg');
    await S.step('read-with-nothing-pasted');
    await read(LINK); await S.waitFn(() => /Instagram or TikTok/.test((document.getElementById('prepMsg') || {}).textContent || ''));
    await S.step('link-only-message');
    await read(PASTA); await S.waitFor('#prepNewSheet');
    await S.step('confirm-card-caption-with-link');
    await save('Saved "Buffalo Chicken Pasta');
    await S.step('link-prep-saved-view-recipe');
    await toastOff(S);

    /* ---- a screenshot of the caption, read by the AI stand-in ---- */
    await S.M(() => { window.__mealReply = { name: 'Overnight Oats #mealprep', servings: 5, per_serving: { calories: 380, protein_g: 30, carbs_g: 45, fat_g: 9 }, batch: { calories: 1900, protein_g: 150, carbs_g: 225, fat_g: 45 } }; });
    await S.page.setInputFiles('#prepShotFile', { name: 'caption.png', mimeType: 'image/png', buffer: png(360, 480) }); await S.wait(300); await go(S);
    await S.waitFor('#prepNewSheet');
    await S.step('confirm-card-from-screenshot');
    await save('Saved "Overnight Oats');
    await S.step('screenshot-prep-saved');
    await toastOff(S);

    /* ---- the shelf rules: Past preps, the days setting, Made it again ---- */
    await tap(S, '#pastPreps > summary'); await S.waitFor('#pastPreps[open]');
    await S.step('past-preps-open');
    await S.page.selectOption('#prepDays', '7'); await drain(S); await toastOn(S, '7 days');
    await S.step('shelf-days-7-lentil-soup-back');
    await toastOff(S);
    await S.page.selectOption('#prepDays', '3'); await drain(S); await toastOn(S, '3 days');
    await S.step('shelf-days-3-taco-rice-off');
    await toastOff(S);
    await S.page.selectOption('#prepDays', '5'); await drain(S); await toastOn(S, '5 days');
    await S.step('shelf-days-back-to-5');
    await toastOff(S);
    await tap(S, row('Egg Bites') + ' [data-a="prep-again"]'); await toastOn(S, 'New batch of Egg Bites');
    await S.step('made-it-again');
    await toastOff(S);

    /* ---- back on Fuel: the chips ---- */
    await tap(S, '#prepsSheet [data-a="ov-close"]'); await noOv(S); await S.waitFor('#fuelPrepChips');
    await S.step('fuel-shelf-chips');
    await tap(S, chip('#fuelPrepChips', 'KFC')); await logged(S, 'Logged 1 serving');
    await S.step('chip-tap-logged-one-serving');
    await toastOff(S);
    await S.step('fuel-after-one-serving');
    await tap(S, more('#fuelPrepChips', 'KFC Famous Bowl Casserole')); await S.waitFor('#prepMenu');
    await S.step('chip-menu');
    await tap(S, '#prepMenu [data-a="ov-meal"][data-v="s"]'); await S.waitFor('#prepMenu [data-a="ov-meal"][data-v="s"].on');
    await S.step('chip-menu-meal-snacks');
    await tap(S, '#prepMenu [data-a="prep-amt"][data-v="0.5"]'); await logged(S, 'Logged ½ serving');
    await S.step('half-serving-logged-to-snacks');
    await tap(S, '#toast [data-a="prep-undo"]'); await toastOn(S, 'Put back');
    await S.step('undo-put-back');
    await toastOff(S);
    await hold(chip('#fuelPrepChips', 'KFC'));
    await S.step('long-press-opens-menu');
    await tap(S, '#prepMenu [data-a="prep-menu-x"]'); await noOv(S);
    await S.step('menu-cancelled-nothing-logged');
    // the last 2 servings of Taco Rice: off the shelf
    await tap(S, more('#fuelPrepChips', 'Taco Rice')); await S.waitFor('#prepMenu');
    await S.step('chip-menu-two-left');
    await tap(S, '#prepMenu [data-a="prep-amt"][data-v="2"]'); await logged(S, 'last of it');
    await S.step('last-two-servings-off-the-shelf');
    await toastOff(S);

    /* ---- the chips at the top of the Add sheet ---- */
    await tap(S, '#main [data-a="food-add"][data-meal="d"]'); await S.waitFor('#sheetPrepChips');
    await S.step('add-sheet-prep-chips');
    await tap(S, chip('#sheetPrepChips', 'Turkey chili')); await logged(S, 'Logged 1 serving to Dinner');
    await S.step('add-sheet-chip-logged-to-dinner');
    await toastOff(S);

    /* ---- sharing: Jacquie's phone on the same account ---- */
    const J = await L.open(W, { who: 'jacquie', time: K.at(WED, '19:50') });
    await boot(J, 'jacquie-greeting', K.at(WED, '19:55'));
    await J.tab('fuel'); await J.waitFor('#fuelPreps'); await go(J, 600);
    await J.step('jacquie-fuel-no-preps');
    await tap(S, '#fuelPreps'); await S.waitFor('#prepsSheet');
    await S.step('preps-sheet-full-shelf');
    await tap(S, row('KFC Famous Bowl Casserole') + ' [data-a="prep-share"]'); await toastOn(S, 'shelf too');
    await S.step('shared-with-jacquie-on');
    await toastOff(S);
    await J.waitFor('#fuelPrepChips');
    await J.step('jacquie-chip-arrived');
    await tap(J, '#fuelPreps'); await J.waitFor('#prepsSheet');
    await J.step('jacquie-preps-sheet-tysons-prep');
    await tap(J, chip('#prepsChips', 'KFC')); await logged(J, 'Logged 1 serving');
    await J.step('jacquie-logged-from-the-same-batch');
    await toastOff(J);
    await J.step('jacquie-fuel-after-serving');
    // Tyson's phone hears about it: the sheet he has open, then his Fuel screen
    await S.waitFn(() => window.__store && Object.keys(window.__store).some(k => k.indexOf('preps/') === 0 && window.__store[k].name === 'KFC Famous Bowl Casserole' && window.__store[k].left === 8));
    await go(S);
    await S.step('tyson-open-sheet-after-jacquie-logged');
    await tap(S, '#prepsSheet [data-a="ov-close"]'); await noOv(S);
    await S.waitFn(() => /8 left/.test(document.querySelector('#fuelPrepChips .pc-log[aria-label^="Log 1 serving of KFC"]').textContent));
    await S.step('tyson-fuel-shared-count');
    await tap(S, '#fuelPreps'); await S.waitFor('#prepsSheet');
    await tap(S, row('KFC Famous Bowl Casserole') + ' [data-a="prep-share"]'); await toastOn(S, 'Only on your shelf');
    await S.sheetTop(); // Chromium sometimes leaves the re-drawn sheet scrolled part way down
    await S.step('sharing-off-again');
    await toastOff(S);
    await J.waitFn(() => !document.getElementById('fuelPrepChips'));
    await J.step('jacquie-chip-gone-her-line-stays');
    await tap(S, '#prepsSheet [data-a="ov-close"]'); await noOv(S);

    /* ---- the logged line (Version 40 has no way to edit or delete the prep itself) ---- */
    const line = '#main .fooditem[data-a="food-item"]:has(.fn:text("Turkey chili"))';
    await tap(S, line); await S.waitFor('#ov #fQty');
    await S.step('logged-line-sheet');
    await fill('#fQty', '2'); await S.waitFn(() => !document.getElementById('foodAdd').disabled);
    await S.step('logged-line-amount-2');
    await tap(S, '#ov h2'); // the keyboard goes away first: with the field still focused, WebKit's tap on Update does nothing (see the report)
    await tap(S, '#foodAdd'); await toastOn(S, 'Updated');
    await S.step('logged-line-updated');
    await toastOff(S);
    await tap(S, line); await S.waitFor('#ov [data-a="food-del"]');
    await tap(S, '#ov [data-a="food-del"]'); await toastOn(S, 'Removed');
    await S.step('logged-line-removed-batch-count-unchanged');
    await tap(S, '#toast button'); await S.waitFor(line);
    await S.step('removed-line-undone');
    await toastOff(S);
    await S.step('fuel-at-the-end');
  }
};
