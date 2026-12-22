// CS2 (docs/DELIBERATE-FIXES.md): a copy of a document arriving from the store does not draw the page again when nothing
// on it changes, so the button under the finger is not replaced. The lab's account and phone, WebKit and Chromium.
//   N  the other person saves something this screen does not show: today's workout row stays the same element, and a tap
//      on it while such saves keep coming opens the Workout Preview
//   C  a save that does change the screen is drawn, and so is any save after the page was changed in place
const { check, finish } = require('./helpers');
const K = require('./lab/kit');
const URL = process.env.ML_URL || 'http://127.0.0.1:8765/index.html';
const engines = process.env.ML_BROWSER ? [process.env.ML_BROWSER] : ['webkit', 'chromium'];
const PLAN = 'profiles/tyson/plans/' + K.WED;
const save = (W, path, doc) => W.set('jacquie', path, JSON.stringify(doc));
const plan = extra => Object.assign({ v: 1, date: K.WED, plan: 'lift', at: K.at(K.WED, '12:00').toISOString() }, extra || {});

(async () => {
  for (const en of engines) {
    const B = en === 'webkit' ? 'WK ' : 'CR ';
    const W = K.world(K.seed({ docs: () => ({ [PLAN]: plan() }) }));
    const S = await K.open(en, W, { who: 'tyson', time: K.at(K.WED, '19:30'), url: URL, shots: false, timeout: 15000 });
    const ff = async ms => { await S.ff(ms); await S.wait(110); };
    const mark = () => S.M(() => { document.getElementById('planRowTitle').__same = true; });
    const same = () => S.M(() => { const e = document.getElementById('planRowTitle'); return !!(e && e.__same); });
    let n = 0; const note = async () => { await save(W, 'profiles/jacquie/weekgoals/2025-01-' + String(6 + 7 * (n % 4)).padStart(2, '0'), { v: 1, ws: '2025-01-06', plan: 'move', goal: 3, minMin: 10, scoring: 2, lockedAt: new Date(1765300000000 + n++ * 1000).toISOString() }); await S.wait(60); };
    try {
      for (let k = 0, q = 0; k < 50 && q < 7; k++) { await ff(600); if (await S.M(() => !!window.MorningLaps.state.ov)) { q = 0; await S.tap('#ov:not([hidden]) [data-a="ov-close"]').catch(() => {}); } else q++; }
      await ff(9000); await S.waitFor('#planRowTitle');
      await mark(); await note(); await note(); await note();
      const got = await S.M(() => Object.keys(window.MorningLaps.state.data.jacquie.weekgoals).filter(k => k < '2025-02').length);
      check(B + 'N three saves this screen does not show arrive, and today\'s workout row is still the same element', got === 3 && (await same()), 'arrived ' + got);
      let go = true; const busy = (async () => { while (go) await note(); })();
      const opened = await S.tap('#planRowTitle', { timeout: 6000 }).then(() => S.waitFor('#pvSheet', { timeout: 4000 })).then(() => true, () => false); go = false; await busy;
      check(B + 'N a tap on it while such saves keep coming opens the Workout Preview', opened);
      await S.tap('#ov [data-a="ov-close"]').catch(() => {}); await ff(600);

      const text = () => S.M(() => document.getElementById('main').textContent);
      const t0 = await text(); await mark(); await save(W, PLAN, plan({ title: 'Zebra Day', workout: [{ key: 'chestpress', sets: 3, reps: 10, w: 40 }] })); await S.wait(150);
      check(B + 'C a changed plan for today from another phone is drawn at once', !/Zebra Day/.test(t0) && /Zebra Day/.test(await text()));
      await S.M(() => { document.getElementById('planRowTitle').textContent = 'changed in place'; }); await note();
      check(B + 'C a page changed in place since it was drawn is drawn again by the next save', !/changed in place/.test(await text()));
      await S.checkTrips(); check(B + 'no page errors', !S.trips.length, JSON.stringify(S.trips).slice(0, 300));
    } catch (e) { check(B + 'ran to the end', false, String(e && e.message || e).split('\n').slice(0, 4).join(' ')); }
    await S.close().catch(() => {});
  }
  await K.closeBrowsers(); process.exit(finish('redraw') ? 1 : 0);
})();
