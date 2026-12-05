// Fuel, the ways in that are not the food list, for Tyson on the seeded account: "Describe it" (a typed restaurant
// meal, a mocked estimate, logged), the barcode sheet (no reader, so it asks for the digits), Snap a Meal (a plate, a
// Nutrition Facts label, a photo of nothing, a busy coach, a failed read, one plain food, a menu), and Restaurants
// (the list, search, a place of our own typed in, a place made from a photo of its menu, a chain item with our own
// numbers, Customize, "my usual" saved and logged again, and Chipotle's bowl step by step with brisket).
// A second phone has no coach at all: the Snap and Describe buttons are not there.
//
// The answers of the coach are canned (window.__snapReply and friends, read by the stub in tests/helpers.js), and
// the photo is a small real PNG made here. The barcode reader comes from a CDN: the request is refused, so the sheet
// says the reader could not load, the same on every run.
//
// Helpers this flow adds to the kit (tools, below), the same as in 09-fuel-basics:
//   boot     the seeded account opens with 25 writes and four sheets (two badges, two final weeks). They are closed,
//            and the writes are waited for, before the first step, so no step gets a late boot write.
//   hold     the app's clock is stopped at a known moment before a tap that saves. A celebration draws its confetti
//            on the full-screen canvas #fx frame by frame, and a toast leaves on a timer: with the clock stopped no
//            frame is drawn and the toast stays, so the step shows the toast on a still screen, the same on every run.
//            The stopped clock also makes the id of a new restaurant (restaurants/r<time><random>) the same every run.
//   free     runs the clock on 6.5 s (the confetti plays out, the toast leaves) and lets time flow again.
//   tapH     a touch at the middle of an element while the clock is stopped (Playwright's own tap waits on animation
//            frames, which do not come then).
//   until    waits on the page from Node while the clock is stopped.
//   snap     sets the canned answer and puts the photo into one of the app's file inputs.
//   out      closes whatever sheets are open: Back on a drill-in page, the X on the others.
const zlib = require('zlib');
const T0 = '16:05'; // 11:05 a.m. in Indianapolis: everything goes to Lunch, and each hold moves the clock on 3 minutes
const PHOTO = (() => { // 64 x 48, a plain gradient
  const w = 64, h = 48, row = w * 3 + 1, raw = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * row + 1 + x * 3; raw[i] = 60 + x * 3; raw[i + 1] = 90 + y * 3; raw[i + 2] = 70; }
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), len = Buffer.alloc(4), crc = Buffer.alloc(4); len.writeUInt32BE(d.length); crc.writeUInt32BE(zlib.crc32(b) >>> 0); return Buffer.concat([len, b, crc]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]) };
})();
// what the coach answers (the first three are the ones tests/v21.test.js uses)
const PLATE = { kind: 'plate', items: [{ name: 'Grilled chicken breast', portion: 'about 5 oz', calories: 230, protein_g: 43, carbs_g: 0, fat_g: 5 }, { name: 'White rice', portion: '1 cup', calories: 205, protein_g: 4.3, carbs_g: 44.5, fat_g: 0.4 }] };
const LABEL = { name: 'Protein Bar', serving: '1 bar (60 g)', calories: 210, protein_g: 20, carbs_g: 23, fat_g: 7, fiber_g: 3, sugars_g: 6, sat_fat_g: 2.5, sodium_mg: 180 };
const MENU = { restaurant: 'Bazbeaux Pizza', items: [{ name: 'Margherita', portion: '2 slices', calories: 520, protein_g: 22, carbs_g: 60, fat_g: 20 }, { name: 'Quattro Formaggio', portion: '2 slices', calories: 640, protein_g: 28, carbs_g: 58, fat_g: 32 }, { name: 'Greek Salad', portion: '1 bowl', calories: 310, protein_g: 9, carbs_g: 14, fat_g: 24 }] };
const MEAL = [{ name: 'Yats chili cheese etouffee', portion: '1 plate over rice', calories: 690, protein_g: 31, carbs_g: 74, fat_g: 29 }, { name: 'Yats buttered bread', portion: '2 slices', calories: 240, protein_g: 5, carbs_g: 30, fat_g: 11 }, { name: 'Sweet tea', portion: '16 oz', calories: 150, protein_g: 0, carbs_g: 38, fat_g: 0 }];
function tools(S, K) {
  const t0 = K.at(K.WED, T0).getTime(), nap = ms => new Promise(r => setTimeout(r, ms)); let holds = 0, held = false, lists = false;
  const X = {
    until: async (fn, arg, what) => { const end = Date.now() + 15000; for (;;) { if (await S.M(fn, arg)) return; if (Date.now() > end) throw new Error('until: timed out waiting for ' + (what || String(arg || fn).slice(0, 120))); await nap(25); } },
    boot: async () => {
      let n = -1, same = 0;
      while (same < 2) {
        if (await S.M(() => !!window.MorningLaps.state.ov)) { await S.tap('#ov [data-a="ov-close"]'); await nap(120); n = -1; same = 0; continue; }
        await nap(450); if (S.W.writes.length === n) same++; else same = 0; n = S.W.writes.length;
      }
    },
    hold: async () => { if (held) return; holds++; await S.page.clock.pauseAt(new Date(t0 + holds * 180000)); held = true; },
    free: async ms => { if (!held) return; await S.page.clock.runFor(ms == null ? 6500 : ms); await nap(80); await S.page.clock.resume(); held = false; },
    tapH: async sel => {
      const el = S.loc(sel), at = async () => { const b = await el.boundingBox(); return b && { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
      const mine = p => el.evaluate((e, q) => { const h = document.elementFromPoint(q.x, q.y); return !!h && (e === h || e.contains(h)); }, p);
      await el.waitFor(); await S.settle(); await X.hold(); // a sheet has finished sliding in; stop the clock first: a timer that was due may still move the page
      let p = await at();
      if (!p || !(await mine(p))) { await el.evaluate(e => e.scrollIntoView({ block: 'center' })); p = await at(); if (!p || !(await mine(p))) throw new Error('tapH: ' + sel + ' is covered'); }
      await S.tapXY(p.x, p.y);
    },
    ov: type => X.until(t => { const o = window.MorningLaps.state.ov; return t ? !!o && o.type === t : !o; }, type || '', 'sheet ' + (type || 'closed')),
    toast: part => X.until(p => { const t = document.getElementById('toast'); return !!t && !t.hidden && t.textContent.indexOf(p) >= 0; }, part, 'toast "' + part + '"'),
    // a tap that saves: clock stopped, tap, the toast (when the save has one), one step, then the confetti and the
    // toast play out. Version 40 in WebKit swallows the first tap on a save button when a number field of the same
    // sheet was typed in and still has the focus (the field's "change" redraws the button's label between touch down
    // and up, and no click comes). A save starts its write at once, so no write within 0.6 s means the tap did
    // nothing: `first` records that screen, then the button is tapped again, as a person would.
    cheer: async (sel, part, label, o) => {
      o = o || {}; const sig = () => S.W.seq + ':' + S.W.writes.length, n = sig(), end = Date.now() + 3000; // real time, wide enough for a loaded machine: a second tap on a save that did land would log twice
      const landed = async () => { if (part) await X.toast(part); if (o.ov !== undefined) await X.ov(o.ov); };
      await X.tapH(sel);
      while (sig() === n && Date.now() < end) await nap(20);
      const done = sig() !== n; // where the first tap does save (Chromium), `first` shows the saved screen, toast and all
      if (o.first) { if (done) await landed(); await S.step(o.first); }
      if (!done) await X.tapH(sel);
      await landed(); await S.step(label, o.step); if (!o.keep) await X.free();
    },
    // a tap that only says something (nothing is saved): the toast on a still screen
    says: async (sel, part, label) => { await X.tapH(sel); await X.toast(part); await S.step(label); await X.free(); },
    sheet: (type, step) => S.waitFn(a => { const o = window.MorningLaps.state.ov; return !!o && o.type === a[0] && (!a[1] || o.step === a[1]); }, [type, step || '']),
    out: async () => {
      for (let i = 0; i < 8; i++) {
        const how = await S.M(() => (!window.MorningLaps.state.ov ? '' : document.querySelector('#ov [data-a="ov-close"]') ? 'x' : 'back'));
        if (!how) return;
        await S.tap(how === 'x' ? '#ov [data-a="ov-close"]' : '#ovBack'); await nap(150);
      }
      throw new Error('out: a sheet stayed open');
    },
    // the Add food sheet for a meal, with the food list (and, the first time, the restaurant list) loaded
    add: async meal => {
      const got = lists ? [] : [/foods\.json/, /restaurants\.json/].map(re => S.page.waitForResponse(r => re.test(r.url())));
      await S.tap('[data-a="food-add"][data-meal="' + meal + '"]'); await S.waitFor('#foodQ');
      for (const p of got) await (await p).finished();
      if (!lists) { lists = true; await S.wait(250); }
      await S.waitFn(() => /Type to search [\d,]+ foods/.test((document.getElementById('foodRes') || {}).textContent || ''));
    },
    snap: async (sel, reply, more) => { await S.M(a => { if (a[0]) window.__snapReply = a[0]; Object.assign(window, a[1] || {}); }, [reply || null, more || null]); await S.page.setInputFiles(sel, PHOTO); },
    rests: async () => { await S.tap('#fuelRests'); await X.sheet('rests'); await S.waitFor('#restAll [data-a="place-open"][data-id="chipotle"]'); },
    // one tap in the bowl builder, and the mark that says it took
    rb: async (sel, on) => { await S.tap('#buildSheet ' + sel); await S.waitFn(a => { const e = document.querySelector('#buildSheet ' + a[0]); return !!e && (e.classList.contains('on') || e.getAttribute('aria-pressed') === 'true') === a[1]; }, [sel, on !== false]); },
    total: re => S.waitFn(s => new RegExp(s).test((document.getElementById('rbTotal') || {}).textContent || ''), re)
  };
  return X;
}
module.exports = {
  name: '10-fuel-snap-restaurants',
  timeout: 360,
  async run(L) {
    const K = L.K;
    const W = L.world(K.seed());
    const S = await L.open(W, { who: 'tyson', time: K.at(K.WED, T0) }), X = tools(S, K);
    await S.page.route(/cdn\.jsdelivr\.net/, r => r.abort()); // the barcode reader: never from the network in a recording
    await X.boot();
    await S.tab('fuel'); await S.waitFor('#fuelSnap #snapFile'); await S.ff(600);
    await S.step('fuel-top-snap-and-restaurants');
    await X.add('l');
    await S.step('add-sheet-snap-describe-scan');

    /* Describe it: a restaurant meal in words, an estimate, one row taken off, logged */
    await S.tap('#foodTools [data-a="describe-open"]'); await X.sheet('describe', 'ask');
    await S.step('describe-ask');
    await X.says('#ov [data-a="describe-go"]', 'Say what you had first.', 'describe-needs-words');
    await S.M(m => { window.__mealReply = m; }, MEAL);
    await S.fill('#descText', 'Yats: chili cheese etouffee over rice, two slices of the buttered bread, a sweet tea');
    await S.tap('#ov [data-a="describe-go"]'); await X.sheet('describe', 'list'); await S.waitFor('#descLog');
    await S.step('describe-estimate');
    await S.tap('#descList [data-a="describe-rm"][data-i="2"]'); await S.waitFn(() => document.querySelectorAll('#descList .estrow').length === 2);
    await S.step('describe-row-removed');
    await X.cheer('#descLog', 'Added to Lunch', 'describe-logged', { ov: '' });

    /* the barcode sheet: a photo goes in, the reader cannot load, the sheet asks for the digits */
    await X.add('s');
    await S.page.setInputFiles('#foodTools #scanFile', PHOTO); await X.sheet('scan', 'type'); await S.waitFor('#scanMsg');
    await S.step('scan-sheet-asks-for-digits');
    await X.out();

    /* Snap a Meal, a plate: the review list, a portion chip, a number typed over, logged */
    await X.snap('#fuelSnap #snapFile', PLATE); await X.sheet('describe', 'list'); await S.waitFor('#plateNote');
    await S.step('snap-plate-review');
    await S.tap('#descList [data-a="est-mult"][data-i="0"][data-v="1.5"]'); await S.waitFor('#descList [data-a="est-mult"][data-i="0"][data-v="1.5"].on');
    await S.step('snap-plate-portion-1-5x');
    await S.fill('#descList [data-di="1"][data-dk="kcal"]', '240'); await S.waitFn(() => /2 items · 585 cal/.test(document.getElementById('descTotal').textContent));
    await S.step('snap-plate-number-typed');
    await X.cheer('#descLog', 'Added to Lunch', 'snap-plate-logged', { ov: '' });

    /* a Nutrition Facts label: read into the Create a food form, saved as a food of ours */
    await X.snap('#fuelSnap #snapFile', { kind: 'label' }, { __labelReply: LABEL }); await X.sheet('custom'); await S.waitFor('#labelCheck');
    await S.step('snap-label-form');
    await X.cheer('#ov [data-a="custom-save"]', 'Saved. It now shows up in search.', 'snap-label-food-saved', { ov: 'fooditem' });
    await X.out();

    /* not food; then the coach busy, then a read that fails, each on one more photo; then one plain food */
    await X.snap('#fuelSnap #snapFile', { kind: 'unknown' }); await X.sheet('snap', 'msg');
    await S.step('snap-not-food');
    await X.snap('#snapAgain', null, { __sampleMode: 'rate' }); await S.waitFn(() => /busy right now/.test((document.getElementById('snapMsg') || {}).textContent || ''));
    await S.step('snap-coach-busy');
    await X.snap('#snapAgain', null, { __sampleMode: 'fail' }); await S.waitFn(() => /could not be read this time/.test((document.getElementById('snapMsg') || {}).textContent || ''));
    await S.step('snap-read-failed');
    await X.snap('#snapAgain', { kind: 'single', food: 'banana', portion: '1 medium' }, { __sampleMode: 'ok' }); await X.sheet('fooditem'); await S.waitFor('#fPortion');
    await S.step('snap-one-plain-food');
    await X.out();

    /* Restaurants: the list, a search, no match, a place of our own with one dish typed in */
    await X.rests();
    await S.step('restaurants-list');
    await S.type('#restQ', 'chick'); await S.waitFn(() => window.MorningLaps.state.ov.q === 'chick' && !!document.querySelector('#restPlaces') && !!document.querySelector('#restHits'));
    await S.step('restaurants-search');
    await S.fill('#restQ', ''); await S.type('#restQ', 'yats'); await S.waitFor('#restNone');
    await S.step('restaurants-search-no-match');
    await S.tap('#restNewBtn'); await X.sheet('restnew'); await S.waitFor('#restName');
    await S.fill('#restName', 'Yats'); await S.fill('#ov [data-ovf="city"]', 'Indianapolis');
    await S.step('add-restaurant-form');
    await X.cheer('#restNewSave', '', 'own-place-added-empty', { ov: 'rest' });
    await S.tap('#restAddTools [data-a="rest-hand"]'); await X.sheet('restadd', 'pick');
    await S.step('own-place-type-it-in');
    for (const kv of [['name', 'Chili cheese etouffee'], ['portion', '1 plate over rice'], ['kcal', 690], ['p', 31], ['c', 74], ['f', 29]]) await S.fill('#restAddList [data-ri="0"][data-rk="' + kv[0] + '"]', kv[1]);
    await X.cheer('#restAddSave', 'Saved 1 item to Yats.', 'own-place-dish-saved', { ov: 'rest' });
    await X.out();

    /* a photo of a menu: the dishes to keep, the place it makes, one dish checked, then logged twice over */
    await X.snap('#fuelSnap #snapFile', { kind: 'menu' }, { __menuReply: MENU }); await X.sheet('restadd', 'pick'); await S.waitFor('#restAddName');
    await S.step('snap-menu-dishes');
    await S.tap('#restAddAll'); await S.waitFn(() => document.querySelectorAll('#restAddList .estrow.kept').length === 3);
    await S.tap('#restAddList [data-a="restadd-tick"][data-i="2"]'); await S.waitFn(() => document.querySelectorAll('#restAddList .estrow.kept').length === 2);
    await S.fill('#ov [data-ovf="rcity"]', 'Indianapolis');
    await S.step('snap-menu-two-kept');
    await X.cheer('#restAddSave', 'Saved 2 items to Bazbeaux Pizza, tagged est.', 'snap-menu-place-saved', { ov: 'rest' });
    await S.tap('#restItems [data-a="rest-litem"]:first-child'); await X.sheet('restitem'); await S.waitFor('#restFix');
    await S.step('own-place-dish');
    await S.tap('#restFix'); await S.waitFor('#restEditSave');
    await S.tap('#restChecked'); await S.waitFor('#restChecked.on'); await S.fill('#ov [data-ovf="ek"]', '540');
    await S.step('own-place-dish-edit');
    await X.cheer('#restEditSave', 'Saved.', 'own-place-dish-checked');
    await S.fill('#restQty', '2'); await S.waitFn(() => /1,080 cal/.test(document.getElementById('restAdd').textContent));
    await X.cheer('#restAdd', 'Added to Lunch: Margherita', 'own-place-dish-logged', { ov: '', first: 'own-place-dish-add-first-tap' });

    /* a chain: its menu, a search, a sort, one item, our own numbers for it, Customize, how many, my usual */
    await X.rests();
    await S.step('restaurants-list-with-our-places');
    await S.tap('#restAll [data-a="place-open"][data-id="burgerking"]'); await X.sheet('rest'); await S.waitFor('#menuList details.restgroup');
    await S.step('chain-menu');
    await S.type('#menuQ', 'whopper'); await S.waitFn(() => window.MorningLaps.state.ov.mq === 'whopper' && !!document.querySelector('#menuFlat'));
    await S.tap('#menuSort [data-a="menu-sort"][data-v="prot"]'); await S.waitFor('#menuSort [data-v="prot"].on');
    await S.step('chain-menu-search-most-protein');
    await S.tap('#menuFlat [data-a="rest-item"][data-g="0"][data-i="0"]'); await X.sheet('restitem'); await S.waitFor('#restFix');
    await S.step('chain-item');
    await S.tap('#restFix'); await S.waitFor('#restEditSave');
    await S.fill('#ov [data-ovf="ek"]', '730'); await S.fill('#ov [data-ovf="ep"]', '35');
    await S.step('chain-item-fix-form');
    await X.cheer('#restEditSave', 'Saved our numbers for Whopper', 'chain-item-fixed');
    await S.tap('#ingOn [data-a="ing-lv"][data-i="8"][data-v="none"]'); await S.waitFor('#ingOn [data-a="ing-lv"][data-i="8"][data-v="none"].on');
    await S.tap('#ingOn [data-a="ing-lv"][data-i="2"][data-v="extra"]'); await S.waitFor('#ingOn [data-a="ing-lv"][data-i="2"][data-v="extra"].on');
    await S.tap('#ingBox details[data-dk="ingadd"] summary'); await S.waitFor('#ingOff [data-a="ing-lv"][data-i="9"][data-v="reg"]');
    await S.tap('#ingOff [data-a="ing-lv"][data-i="9"][data-v="reg"]'); await S.waitFor('#ingOff [data-a="ing-lv"][data-i="9"][data-v="reg"].on');
    await S.step('chain-item-customized');
    await S.tap('#restItemSheet [data-a="rest-qty"][data-v="2"]'); await S.waitFor('#restItemSheet [data-a="rest-qty"][data-v="2"].on');
    await S.step('chain-item-two');
    await S.tap('#restItemSheet [data-a="rest-qty"][data-v="1"]'); await S.waitFor('#restItemSheet [data-a="rest-qty"][data-v="1"].on');
    await S.tap('#usualOne'); await S.waitFor('#usualName');
    await S.step('usual-name');
    await X.cheer('#usualOneSave', 'Saved "Whopper, my way"', 'usual-saved');
    await X.cheer('#restAdd', 'Added to Lunch: Whopper', 'chain-item-logged', { ov: '' });

    /* my usual, one tap from the list, and Undo; today's order at the chain kept as a usual too */
    await X.rests(); await S.waitFor('#hubUsuals .usualbtn');
    await S.step('restaurants-my-usuals');
    await X.cheer('#hubUsuals .usualbtn', 'Added Whopper, my way to Lunch', 'usual-logged', { keep: true });
    await X.cheer('#toast [data-a="undo"]', 'Put back.', 'usual-log-undone');
    await S.tap('#restAll [data-a="place-open"][data-id="burgerking"]'); await X.sheet('rest'); await S.waitFor('#usualSave');
    await S.step('chain-with-todays-order');
    await X.cheer('#usualSave', 'usual · Burger King', 'usual-saved-from-today');
    await S.tap('#ovBack'); await X.sheet('rests'); await S.waitFor('#restAll [data-a="place-open"][data-id="chipotle"]');

    /* Chipotle's bowl, step by step: brisket, Double, two proteins, None, Light and Extra, two halves, toppings */
    await S.tap('#restAll [data-a="place-open"][data-id="chipotle"]'); await X.sheet('rest'); await S.waitFor('#restBuilders');
    await S.step('chipotle-menu');
    await S.tap('#restBuilders [data-a="rest-build"][data-i="0"]'); await X.sheet('restbuild'); await S.waitFor('#rbOpts[data-step="0"]');
    await S.step('bowl-protein-step');
    await X.rb('[data-a="rb-pick"][data-s="0"][data-i="0"]'); await X.total('^360 cal · 22 g protein');
    await S.step('bowl-brisket');
    await X.rb('#rbDouble'); await X.total('^720 cal · 44 g protein');
    await S.step('bowl-brisket-double');
    await X.rb('[data-a="rb-pick"][data-s="0"][data-i="1"]'); await X.total('^540 cal · 54 g protein');
    await S.step('bowl-two-proteins-double');
    await X.rb('#rbDouble', false); await X.total('^270 cal · 27 g protein');
    await S.step('bowl-two-proteins-half-each');
    await X.says('#buildSheet [data-a="rb-pick"][data-s="0"][data-i="2"]', 'Up to two here.', 'bowl-protein-up-to-two');
    await X.rb('#rbNone'); await X.total('^Nothing picked yet');
    await S.step('bowl-protein-none');
    await X.rb('[data-a="rb-pick"][data-s="0"][data-i="0"]'); await X.total('^360 cal');
    await S.tap('#rbNext'); await S.waitFor('#rbOpts[data-step="1"]');
    await X.rb('[data-a="rb-pick"][data-s="1"][data-i="0"]');
    await X.rb('[data-a="rb-lv"][data-s="1"][data-i="0"][data-v="light"]');
    await S.step('bowl-rice-light');
    await X.rb('[data-a="rb-lv"][data-s="1"][data-i="0"][data-v="extra"]');
    await S.step('bowl-rice-extra');
    await X.rb('[data-a="rb-lv"][data-s="1"][data-i="0"][data-v="reg"]');
    await S.tap('#rbNext'); await S.waitFor('#rbOpts[data-step="2"]');
    await X.rb('[data-a="rb-pick"][data-s="2"][data-i="0"]'); await X.rb('[data-a="rb-pick"][data-s="2"][data-i="1"]');
    await S.step('bowl-beans-half-each');
    await S.tap('#rbNext'); await S.waitFor('#rbOpts[data-step="3"]');
    await X.rb('[data-a="rb-pick"][data-s="3"][data-i="0"]'); await X.rb('[data-a="rb-pick"][data-s="3"][data-i="1"]');
    await X.rb('[data-a="rb-pick"][data-s="3"][data-i="6"]'); await X.rb('[data-a="rb-lv"][data-s="3"][data-i="6"][data-v="light"]');
    await X.rb('[data-a="rb-pick"][data-s="3"][data-i="8"]'); await X.rb('[data-a="rb-lv"][data-s="3"][data-i="8"][data-v="extra"]');
    await S.step('bowl-toppings');
    await S.tap('#rbProg [data-a="rb-step"][data-i="5"]'); await S.waitFor('#rbOpts[data-step="5"]');
    await S.step('bowl-last-step');
    await X.cheer('#rbAdd', 'Added to Lunch: Chipotle burrito bowl', 'bowl-logged', { ov: '' });
    await S.tap('[data-mealsec="l"] [data-a="food-item"]:has-text("Chipotle Burrito Bowl")'); await X.sheet('restbuild'); await S.waitFor('#rbRemove');
    await S.step('bowl-opened-again');
    await X.out();
    await S.step('lunch-after-all-of-it', { fullPage: true });

    /* a phone where the coach is not there at all: no Snap a Meal, no Describe it */
    const W2 = L.world(K.seed());
    const S2 = await L.open(W2, { who: 'tyson', time: K.at(K.WED, T0), globals: { __sampleMode: 'null' } }), X2 = tools(S2, K);
    await X2.boot();
    await S2.tab('fuel'); await S2.waitFor('#fuelRests'); await S2.ff(600);
    await S2.step('no-coach-fuel-top');
    await X2.add('l');
    await S2.step('no-coach-add-sheet');
  }
};
