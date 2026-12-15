// Me, part two: Backup (the three files through the downloads stand-in, each spreadsheet alone, declined, busy, saving
// gone and the Copy backup fallback), a phone that cannot save files at all (Copy backup, and the sheet shown when the
// view will not copy either), the version 34 "Restore Dec 1" card on Train, the "saved in this browser" import banner,
// and browser-only mode (no account).
const toastIs = (S, text) => S.waitFn(t => { const e = document.getElementById('toast'); return !!e && !e.hidden && e.textContent.indexOf(t) >= 0; }, text);
// a toast leaves on the app's own clock: move the clock past it, so the next step never catches it half gone
const toastGone = async S => { await S.ff(6000); await S.waitFn(() => { const e = document.getElementById('toast'); return !e || e.hidden; }); };
// a scroll, the way a thumb would bring a card into view; then the page's own scroll handler has run (the title bar)
const show = async (S, sel) => { await S.loc(sel).scrollIntoViewIfNeeded(); await S.waitFn(() => { const n = document.getElementById('navbar'); return !n || n.classList.contains('scrolled') === (window.scrollY > 34); }); await S.wait(80); };
const noteIs = (S, text) => S.waitFn(t => { const e = document.getElementById('backupNote'); return !!e && e.textContent.indexOf(t) >= 0; }, text);
// the note holds any one of these texts (Version 43 calls the third file "the old logs spreadsheet"; earlier versions "the food spreadsheet")
const noteIsOne = (S, texts) => S.waitFn(ts => { const e = document.getElementById('backupNote'); return !!e && ts.some(t => e.textContent.indexOf(t) >= 0); }, texts);
const SAVED_ALL = ['Saved the backup, the workouts spreadsheet, the food spreadsheet on', 'Saved the backup, the workouts spreadsheet, the old logs spreadsheet on'];
const ovClosed = S => S.waitFn(() => !window.MorningLaps.state.ov && document.getElementById('ov').hidden);
// On opening, the seeded account closes its finished weeks and announces them: n sheets, one after another (for Tyson
// two badges and two week results). Each is closed with its own button; then the phone's prefs write (0.3 s) lands.
async function opening(S, n) {
  for (let i = 0; i < n; i++) {
    await S.waitFor('#ov:not([hidden]) .ov [data-a="ov-close"]');
    const sig = await S.M(() => { const o = document.getElementById('ov'); return o.dataset.type + '|' + o.textContent; });
    await S.tap('#ov [data-a="ov-close"]');
    await S.waitFn(was => { const o = document.getElementById('ov'); return (o.hidden ? '' : o.dataset.type + '|' + o.textContent) !== was; }, sig);
  }
  await ovClosed(S); await S.ff(1500);
}
// the record tests/v34.test.js calls "broken": a live session opened on the saved day added a second leg-raise set and
// saved the live clock (1 minute)
const DEC1 = '2026-12-01', r3 = (w, n) => ({ w, reps: [n, n, n] });
const dec1Broken = () => ({ v: 2, date: DEC1, kind: 'strength', day: 'fba', phase: 1,
  planned: ['legpress', 'chestpress', 'latpull', 'shoulderpress', 'legcurl', 'legraise'], plannedBase: ['squat', 'dbbench', 'latpull', 'dbshoulder', 'legcurl', 'legraise'],
  swaps: { dbbench: 'chestpress', dbshoulder: 'shoulderpress', squat: 'legpress' },
  ex: { legpress: r3(180, 10), chestpress: { w: 80, reps: [10, 10] }, latpull: r3(110, 10), shoulderpress: r3(60, 10), legcurl: { w: 70, reps: [12, 12] }, legraise: { reps: [10, 10] } },
  rate: { legpress: 'ok', chestpress: 'ok', latpull: 'hard', shoulderpress: 'ok', legcurl: 'ok', legraise: 'ok' },
  qualifies: true, complete: true, liveMin: 1, liveTm: true, treadmill: { minutes: 20, title: '', solo: true }, savedAt: DEC1 + 'T14:00:00Z', updatedAt: DEC1 + 'T14:00:00Z' });

module.exports = {
  name: '15-me-backup',
  timeout: 240,
  async run(L) {
    const K = L.K;

    /* --- 1. Backup on a phone that can save files --- */
    const W = L.world(K.seed());
    const S = await L.open(W, { who: 'tyson', time: K.at(K.WED) });
    S.volatile.push('#backupText'); // the JSON carries the time it was made
    await opening(S, 4);
    await S.tab('me'); await S.ff(600);
    await show(S, '#backupCard');
    await S.step('backup-card');
    await S.tap('[data-a="backup-all"]'); await noteIsOne(S, SAVED_ALL); await toastIs(S, 'Saved 3 files.');
    await S.waitFn(() => window.__saved.length === 3);
    await S.step('backup-three-files-saved');
    await toastGone(S);
    await S.tap('[data-a="backup-workouts"]'); await noteIs(S, 'Saved the workouts spreadsheet on'); await toastIs(S, 'Saved.');
    await S.step('workouts-spreadsheet-saved');
    await toastGone(S);
    // the third file alone (Version 43: the same button, now "Old logs spreadsheet only", saves the old logs kept from earlier versions)
    await S.tap('[data-a="backup-food"]'); await noteIsOne(S, ['Saved the food spreadsheet on', 'Saved the old logs spreadsheet on']); await toastIs(S, 'Saved.');
    await S.step('food-spreadsheet-saved');
    await toastGone(S);
    // the person says no to the first file
    await S.M(() => { window.__dlMode = 'declined'; });
    await S.tap('[data-a="backup-all"]'); await noteIs(S, 'Not saved: the backup.'); await toastIs(S, 'Not saved: the backup.');
    await S.step('backup-declined');
    await toastGone(S);
    // saving is rate limited
    await S.M(() => { window.__dlMode = 'rate'; });
    await S.tap('[data-a="backup-food"]'); await noteIs(S, 'Saving is busy right now.'); await toastIs(S, 'Saving is busy right now.');
    await S.step('backup-busy');
    await toastGone(S);
    // saving stops working in this view: the card changes to Copy backup
    await S.M(() => { window.__dlMode = 'gone'; });
    await S.tap('[data-a="backup-all"]'); await noteIs(S, 'Saving files is not available here.'); await S.waitFor('[data-a="backup-copy"]');
    await S.step('backup-saving-gone');
    await toastGone(S);
    await S.tap('[data-a="backup-copy"]'); await S.waitFn(() => { const n = document.getElementById('backupNote'); return (n && /^Copied the backup/.test(n.textContent)) || !document.getElementById('ov').hidden; });
    await S.step('backup-copied');
    if (await S.has('#backupText')) { await S.tap('#ov [data-a="ov-close"]'); await ovClosed(S); } else await toastGone(S);

    /* --- 2. a phone that cannot save files, in a view that will not copy either --- */
    const B = await L.open(W, { who: 'tyson', time: K.at(K.WED), globals: { __dlMode: 'null' },
      init: () => { try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('lab: no clipboard in this view')) } }); } catch (e) { /* stays as it is */ } } });
    B.volatile.push('#backupText');
    await B.ff(1500);
    await B.tab('me'); await B.ff(600);
    await show(B, '#backupCard');
    // the size of the backup is in the line (Version 43 reads the old logs first and shows the size once they are in)
    await B.waitFn(() => { const e = document.getElementById('backupSize'); return !!e && e.textContent.indexOf(' of JSON') >= 0; });
    await B.step('no-downloads-backup-card');
    await B.tap('[data-a="backup-copy"]'); await B.waitFor('#backupText');
    await B.step('copy-backup-sheet');
    await B.tap('#ov .row [data-a="ov-close"]'); await ovClosed(B);
    await B.step('copy-backup-sheet-closed');

    /* --- 3. version 34: Restore Dec 1, on Tyson's tap only --- */
    const W3 = L.world(K.seed({ docs: { ['sessions/' + DEC1]: dec1Broken() } }));
    const C = await L.open(W3, { who: 'tyson', time: K.at(K.WED) });
    await opening(C, 4);
    await C.tap('#monthBtn'); await C.waitFor('#monthSheet #monthGrid [data-date="' + DEC1 + '"]');
    await C.step('month-sheet');
    await C.tap('#monthGrid [data-date="' + DEC1 + '"]'); await C.waitFn(d => window.MorningLaps.state.selDate === d && !window.MorningLaps.state.ov, DEC1);
    await C.waitFor('#dec1Card'); await C.ff(600);
    await show(C, '#dec1Restore');
    await C.step('dec1-card');
    await C.tap('#dec1Restore'); await C.waitFor('#dec1Done'); await toastIs(C, 'Dec 1 restored: 14 sets, 37 min.');
    await C.step('dec1-restored');
    await toastGone(C);
    await show(C, '#dec1Done');
    await C.step('dec1-done-banner');

    /* --- 4. entries saved in this browser that the account does not have --- */
    const kv = { 'profiles/tyson/food/2026-12-05': { v: 1, date: '2026-12-05', items: [{ id: 'k1', meal: 'd', name: 'Phone-only pasta', qty: 1, unit: 'bowl', n: [520, 22, 70, 14] }], water: 16 } };
    const ses = { '2026-12-06': { v: 2, date: '2026-12-06', kind: 'cardio', phase: 3, treadmill: { minutes: 30, title: 'Phone-only run' }, savedAt: '2026-12-06T12:00:00Z', updatedAt: '2026-12-06T12:00:00Z' } };
    const W4 = L.world(K.seed());
    const D = await L.open(W4, { who: 'tyson', time: K.at(K.WED), storage: { 'ml.kv': JSON.stringify(kv), 'ml.sessions': JSON.stringify(ses) } });
    await opening(D, 4);
    await D.waitFor('#importBtn');
    await D.step('import-banner');
    await D.tap('#importDismiss'); await D.waitFn(() => !document.getElementById('importBtn'));
    await D.step('import-not-now');
    await D.reload(); await D.waitFor('#importBtn'); await D.ff(1500);
    await D.step('import-banner-after-reload');
    await D.tap('#importBtn'); await D.waitFor('#importOk');
    await D.step('import-done');
    await D.tap('#importOk'); await D.waitFn(() => !document.getElementById('importOk'));
    await D.step('import-ok');

    /* --- 5. browser-only mode: no account, everything stays in this browser --- */
    const E = await L.open(L.world({}), { who: 'tyson', time: K.at(K.WED), db: false });
    await E.ff(1500);
    await E.step('browser-only-train');
    await E.tab('me'); await E.ff(600);
    await E.step('browser-only-me');
    await show(E, '[data-a="weigh-save"]');
    await E.fill('input[data-form="weigh"]', '188');
    await E.tap('[data-a="weigh-save"]'); await toastIs(E, 'Weigh-in logged: 188 lb.');
    await E.step('browser-only-weigh-in');
    await toastGone(E);
    await show(E, '[data-a="plan-set"][data-v="choice"]');
    await E.step('browser-only-two-phones-card');
    await E.reload(); await E.ff(1500);
    await E.tab('me'); await E.ff(600);
    // from a known place, whatever the browser restored (Version 43: the Workout card, as the Daily targets card used here is gone)
    await show(E, '#backupCard'); await show(E, '#workoutCard h3');
    await show(E, '[data-a="weigh-save"]');
    await E.step('browser-only-after-reload');
    await show(E, '#backupCard');
    await E.tap('[data-a="backup-all"]'); await noteIsOne(E, SAVED_ALL); await toastIs(E, 'Saved 3 files.');
    await E.step('browser-only-backup-saved');
    await toastGone(E);
  }
};
