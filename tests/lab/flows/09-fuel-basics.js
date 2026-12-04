// Fuel, the day's food and water, for Tyson on the seeded account: the tab as it opens, every water chip, the Add
// sheet, searching the food list, Quick add, a food of our own (made, used, edited, deleted), saved meals, copying
// yesterday's meal, editing and removing a logged item (with Undo), other days on the week strip, the protein target.
// A second phone has no body numbers: the placeholder targets, and the way from Fuel to the numbers on Me.
//
// Helpers this flow adds to the kit (tools, below):
//   boot     the seeded account opens with 25 writes and four sheets (two badges, two final weeks). They are closed,
//            and the writes are waited for, before the first step, so no step gets a late boot write.
//   hold     the app's clock is stopped at a known moment before a tap that saves. A celebration draws its confetti
//            on the full-screen canvas #fx frame by frame, and a toast leaves on a timer: with the clock stopped no
//            frame is drawn and the toast stays, so the step shows the toast on a still screen, the same on every run.
//   free     runs the clock on 6.5 s (the confetti plays out, the toast leaves) and lets time flow again.
//   tapH     a touch at the middle of an element while the clock is stopped (Playwright's own tap waits on animation
//            frames, which do not come then).
//   until    waits on the page from Node while the clock is stopped.
const T0 = '16:05'; // 11:05 a.m. in Indianapolis: Add food offers Lunch, and each hold moves the clock on 3 minutes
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
    // a tap that saves: clock stopped, tap, the toast, one step, then the confetti and the toast play out.
    // Version 40 in WebKit swallows the first tap on a save button when a number field of the same sheet was typed in
    // and still has the focus (the field's "change" redraws the button's label between touch down and up, and no click
    // comes). A save starts its write at once, so no write within 0.6 s means the tap did nothing: `first` records
    // that screen, then the button is tapped again, as a person would.
    cheer: async (sel, part, label, o) => {
      o = o || {}; const sig = () => S.W.seq + ':' + S.W.writes.length, n = sig(), end = Date.now() + 3000; // real time, wide enough for a loaded machine: a second tap on a save that did land would log twice
      const landed = async () => { await X.toast(part); if (o.ov !== undefined) await X.ov(o.ov); };
      await X.tapH(sel);
      while (sig() === n && Date.now() < end) await nap(20);
      const done = sig() !== n; // where the first tap does save (Chromium), `first` shows the saved screen, toast and all
      if (o.first) { if (done) await landed(); await S.step(o.first); }
      if (!done) await X.tapH(sel);
      await landed(); await S.step(label, o.step); if (!o.keep) await X.free();
    },
    close: async () => { await S.tap('#ov [data-a="ov-close"]'); await X.ov(''); },
    // the Add food sheet for a meal, with the food list (and, the first time, the restaurant list) loaded
    add: async meal => {
      const got = lists ? [] : [/foods\.json/, /restaurants\.json/].map(re => S.page.waitForResponse(r => re.test(r.url())));
      await S.tap('[data-a="food-add"][data-meal="' + meal + '"]'); await S.waitFor('#foodQ');
      for (const p of got) await (await p).finished();
      if (!lists) { lists = true; await S.wait(250); }
      await S.waitFn(() => /Type to search [\d,]+ foods/.test((document.getElementById('foodRes') || {}).textContent || ''));
    },
    search: async q => { await S.fill('#foodQ', ''); await S.type('#foodQ', q); await S.waitFn(v => { const o = window.MorningLaps.state.ov; return !!o && o.q === v && !!document.querySelector('#foodRes [data-a="food-pick"], #foodRes p.muted:not(.tiny)'); }, q); await S.ff(150); },
    day: async d => { await S.tap('#dayStrip .dpill[data-date="' + d + '"]'); await S.waitFn(x => window.MorningLaps.state.selDate === x && !!document.querySelector('#dayStrip .dpill.sel[data-date="' + x + '"]'), d); }
  };
  return X;
}
module.exports = {
  name: '09-fuel-basics',
  timeout: 300,
  async run(L) {
    const K = L.K, TUE = K.plus(K.WED, -1), THU = K.plus(K.WED, 1);
    const W = L.world(K.seed());
    const S = await L.open(W, { who: 'tyson', time: K.at(K.WED, T0) }), X = tools(S, K);
    await X.boot();
    await S.tab('fuel'); await S.waitFor('#fuelDay #kcalLeft'); await S.ff(600);
    await S.step('fuel-open');
    await S.step('fuel-open-whole-page', { fullPage: true });

    /* water: every chip, the total, a correction, the goal (and the badge it earns) */
    await X.cheer('[data-a="water"][data-oz="8"]', '+8 oz', 'water-8');
    await X.cheer('[data-a="water"][data-oz="12"]', '+12 oz', 'water-12');
    await X.cheer('[data-a="water"][data-oz="16.9"]', '+16.9 oz', 'water-bottle');
    await X.cheer('[data-a="water"][data-oz="24"]', '+24 oz', 'water-24');
    await X.cheer('[data-a="water"][data-oz="32"]', '+32 oz', 'water-32');
    await X.cheer('[data-a="water"][data-oz="-8"]', '−8 oz', 'water-minus-8');
    await X.cheer('[data-a="water"][data-oz="24"]', 'Water goal reached', 'water-goal-badge', { ov: 'badge' });
    await X.close();
    await S.step('water-goal-met');

    /* yesterday's lunch again, in one tap */
    await X.cheer('[data-a="meal-copy"][data-meal="l"]', 'Copied yesterday', 'copy-yesterday-lunch');

    /* the Add sheet; a search; one food: how many, which portion, which meal */
    await X.add('s');
    await S.step('add-sheet');
    await X.search('banana');
    await S.step('search-banana');
    await S.tap('#foodRes [data-a="food-pick"][data-i="0"]'); await S.waitFor('#fPortion');
    await S.step('food-sheet');
    await S.fill('#fQty', '2'); await S.waitFn(() => /^2 × /.test(document.querySelector('#factsBox .srv').textContent));
    await S.step('food-quantity-2');
    await S.page.selectOption('#fPortion', { index: 1 }); await S.waitFn(() => window.MorningLaps.state.ov.pi === '1');
    await S.step('food-portion-changed');
    await S.tap('#ov [data-a="ov-meal"][data-v="b"]'); await S.waitFor('#ov [data-a="ov-meal"][data-v="b"].on');
    await S.step('food-meal-breakfast');
    await S.page.selectOption('#fPortion', { index: 0 }); await S.fill('#fQty', '1.5'); await S.waitFn(() => /^1\.5 × /.test(document.querySelector('#factsBox .srv').textContent));
    await X.cheer('#foodAdd', 'Added to Breakfast', 'food-added', { ov: '', first: 'food-add-first-tap' });

    /* plural and odd searches */
    await X.add('b');
    await X.search('eggs');
    await S.step('search-eggs');
    await X.search('tomatoes');
    await S.step('search-tomatoes');
    await X.search('chipot');
    await S.step('search-names-a-chain');

    /* Quick add: the numbers typed in */
    await S.tap('#foodTools [data-a="food-quick"]'); await X.ov('quick');
    await S.step('quick-add-form');
    await X.tapH('#ov [data-a="quick-save"]'); await X.toast('Enter the calories');
    await S.step('quick-add-needs-calories'); await X.free();
    await S.fill('#ov [data-ovf="name"]', 'Protein shake'); await S.fill('#ov [data-ovf="kcal"]', '160'); await S.fill('#ov [data-ovf="p"]', '30'); await S.fill('#ov [data-ovf="c"]', '4'); await S.fill('#ov [data-ovf="f"]', '3');
    await S.step('quick-add-filled');
    await X.cheer('#ov [data-a="quick-save"]', 'Added to Breakfast: Protein shake', 'quick-add-saved', { ov: '' });

    /* a food of our own: made (foods/<id>), used, found by search, edited, deleted */
    await X.add('l');
    await X.search('Mom\'s chili');
    await S.step('search-no-match');
    await S.tap('#foodTools [data-a="food-custom"]'); await X.ov('custom');
    await S.step('custom-food-form');
    await S.fill('#ov [data-ovf="serving"]', '1 bowl');
    for (const kv of [['kcal', 320], ['p', 28], ['c', 30], ['f', 9], ['fiber', 8], ['sugar', 6], ['sat', 3], ['na', 780]]) await S.fill('#ov [data-ovf="' + kv[0] + '"]', kv[1]);
    await S.step('custom-food-filled');
    await X.cheer('#ov [data-a="custom-save"]', 'Saved. It now shows up in search.', 'custom-food-saved', { ov: 'fooditem' });
    await X.cheer('#foodAdd', 'Added to Lunch: Mom', 'custom-food-logged', { ov: '' });
    await X.add('d');
    await X.search('chili');
    await S.step('search-finds-our-food');
    await S.tap('#foodRes [data-a="food-pick"][data-i="0"]'); await S.waitFor('#customTools');
    await S.step('our-food-sheet');
    await S.tap('#customTools [data-a="custom-edit"]'); await X.ov('custom');
    await S.step('our-food-edit-form');
    await S.fill('#ov [data-ovf="name"]', 'Mom\'s chili, big bowl'); await S.fill('#ov [data-ovf="kcal"]', '410');
    await X.cheer('#ov [data-a="custom-save"]', 'Food updated', 'our-food-edited', { ov: 'fooditem' });
    await S.tap('#customTools [data-a="custom-del"]'); await S.waitFn(() => /Tap again/.test(document.querySelector('#customTools [data-a="custom-del"]').textContent));
    await S.step('our-food-delete-ask');
    await X.cheer('#customTools [data-a="custom-del"]', 'Removed', 'our-food-deleted', { ov: 'food' });
    await X.close();

    /* saved meals: today's lunch kept under a name, added to another day, renamed, deleted */
    await S.step('lunch-with-two-items', { fullPage: true });
    await S.tap('[data-a="meal-saveas"][data-meal="l"]'); await X.ov('mealname');
    await S.step('save-as-meal-sheet');
    await S.fill('#mealName', 'Chicken and chili');
    await X.cheer('#ov [data-a="meal-save"]', 'Saved "Chicken and chili"', 'meal-saved', { ov: '' });
    await X.day(TUE);
    await S.step('day-yesterday');
    await X.add('d');
    await S.step('add-sheet-my-meals');
    await X.cheer('#myMeals [data-a="meal-add"]', 'Added Chicken and chili to Dinner', 'saved-meal-added-yesterday', { ov: '' });
    await X.add('d');
    await S.tap('#myMeals [data-a="meal-edit"]'); await X.ov('mealedit');
    await S.step('saved-meal-edit-sheet');
    await S.fill('#mealName', 'Lunch for two');
    await X.cheer('#ov [data-a="meal-rename"]', 'Renamed to', 'saved-meal-renamed', { ov: 'food' });
    await S.tap('#myMeals [data-a="meal-edit"]'); await X.ov('mealedit');
    await S.tap('#ov [data-a="meal-del"]'); await S.waitFn(() => /Tap again/.test(document.querySelector('#ov [data-a="meal-del"]').textContent));
    await S.step('saved-meal-delete-ask');
    await X.cheer('#ov [data-a="meal-del"]', 'Removed', 'saved-meal-deleted', { ov: 'food' });
    await X.close();

    /* the week strip: tomorrow cannot be logged; back to today */
    await X.day(THU);
    await S.step('day-tomorrow');
    await X.day(K.WED);
    await S.step('day-back-to-today');

    /* a logged item: more of it (and the protein target is met), then removed and put back */
    await S.tap('[data-mealsec="l"] [data-a="food-item"]'); await X.ov('fooditem');
    await S.step('logged-item-sheet');
    await S.fill('#fQty', '2'); await S.waitFn(() => /^2 × /.test(document.querySelector('#factsBox .srv').textContent));
    await S.step('logged-item-quantity-2');
    await X.cheer('#foodAdd', 'Updated: Grilled chicken breast', 'logged-item-updated-protein-met', { ov: '' });
    await S.step('protein-target-met');
    await S.tap('[data-mealsec="b"] [data-a="food-item"]'); await X.ov('fooditem');
    await X.cheer('#ov [data-a="food-del"]', 'Removed', 'logged-item-removed', { ov: '', keep: true });
    await X.cheer('#toast [data-a="undo"]', 'Put back.', 'logged-item-put-back');
    await S.tap('details[data-dk="dayfacts"] summary'); await S.waitFor('details[data-dk="dayfacts"][open] .facts');
    await S.step('whole-day-nutrition-facts');

    /* a phone with no body numbers: placeholder targets, and the way to the numbers */
    const W2 = L.world(K.seed({ tProfile: { body: { sex: '', age: 0, heightIn: 0, weightLb: 0, activity: 'light', pace: 'maintain' } } }));
    const S2 = await L.open(W2, { who: 'tyson', time: K.at(K.WED, T0) }), X2 = tools(S2, K);
    await X2.boot();
    await S2.tab('fuel'); await S2.waitFor('#fuelDay [data-a="go-body"]'); await S2.ff(600);
    await S2.step('placeholder-targets');
    await S2.tap('#fuelDay [data-a="go-body"]'); await S2.waitFn(() => window.MorningLaps.state.tab === 'me' && !!document.getElementById('bodyCard')); await S2.ff(600);
    await S2.step('me-daily-targets');
  }
};
