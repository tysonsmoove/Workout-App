// A permanent check on "leave, reload, Resume" in the live workout (the area that broke at the gym).
// 1. A timed session (check-in "tired": the track walk): 16 laps in 16:00, End early > Keep it and leave, then Resume
//    after a plain reload, after eleven minutes in another app, and after a reload with the phone's storage wiped.
// 2. A lift: two sets logged, Keep it and leave, reload, Resume.
// The flow THROWS when what comes back is not exactly what was left (laps, miles, stage time; sets and exercise).
// The clock is stopped after the page has loaded (see 07-live-full.js): time moves only with S.ff.

// ---- helpers (the kit has none of these) ----
// the account's writes that are still on their way (a write takes 20 ms in the lab)
function track(W) {
  const st = { pend: 0 }, set0 = W.set, del0 = W.del;
  W.set = async (...a) => { st.pend++; try { return await set0(...a); } finally { st.pend--; } };
  W.del = async (...a) => { st.pend++; try { return await del0(...a); } finally { st.pend--; } };
  return st;
}
function tools(S, W) {
  const pend = track(W);
  const T = {};
  // every write that has started has landed
  T.drain = async () => { for (let ok = 0; ok < 2;) { await S.wait(35); ok = pend.pend ? 0 : ok + 1; } };
  // move the app's clock, then let the writes it caused land (a draft goes to the account 1.5 s after the last change)
  T.ff = async ms => { await S.ff(ms); await T.drain(); };
  // a fresh load locks past weeks' targets one write at a time: wait until the account is quiet
  T.quiet = async () => { let last = -1, same = 0; for (let k = 0; k < 60 && same < 3; k++) { await S.ff(400); await S.wait(40); const n = W.writes.length + pend.pend; same = n === last ? same + 1 : 0; last = n; } };
  // the badges and last week's result that greet this seed: closed the way a person closes them
  T.greetings = async () => { for (let k = 0; k < 8 && await S.M(() => !!window.MorningLaps.state.ov); k++) { await S.tap('#ov:not([hidden]) [data-a="ov-close"]'); await S.ff(600); await S.wait(150); } };
  // stop the clock at a known time: from here time moves only with S.ff
  T.pause = async at => { await S.page.clock.pauseAt(at); await S.wait(60); };
  // a card that has just slid in keeps its animation class until the animation's end event: wait for that, then record
  T.calm = () => S.waitFn(() => !document.querySelector('#wm .cardin-r, #wm .cardin-l, #wm .restin, #wm .wm-ghost'), null, { timeout: 3000 }).catch(() => {});
  T.step = async (label, o) => { await T.calm(); return S.step(label, o); };
  T.wm = () => S.M(() => { const w = window.MorningLaps.wmState(); return w ? { view: w.view, i: w.i, mini: !!w.mini, rest: !!w.rest, pad: !!w.pad } : null; });
  T.view = v => S.waitFn(x => { const w = window.MorningLaps.wmState(); return !!w && w.view === x; }, v);
  T.name = () => S.M(() => { const e = document.querySelector('#wm #wmName'); return e ? e.textContent : ''; });
  // Log Set: the tap, then whatever the app shows next (the rest screen, the next exercise, or "All sets logged")
  T.log = async () => {
    // Version 42: not while a card is still sliding in. The screen keeps its scroll across Log Set now, so where a tap
    // during the slide left it (the tap scrolls Log Set into view, and that depends on the slide's progress) would show
    // in later steps; before, the next draw went back to the top.
    await T.calm();
    const before = await S.M(() => document.querySelectorAll('#wm .wm-pip.on').length + '|' + window.MorningLaps.wmState().i + '|' + window.MorningLaps.wmState().view);
    await S.tap('#wmLog');
    await S.waitFn(b => { const w = window.MorningLaps.wmState(); return !!w && (document.querySelectorAll('#wm .wm-pip.on').length + '|' + w.i + '|' + w.view) !== b; }, before);
  };
  // out of a rest screen with Skip, when one is showing
  T.skipRest = async sel => { if ((await T.wm()).view === 'rest') { await S.tap(sel || '#wmRestSkip'); await T.view('main'); } };
  // the number pad: type a value, Done
  T.pad = async (field, digits) => {
    await S.tap(field); await S.waitFor('#wmPad');
    for (const k of String(digits)) await S.tap('#wmPad [data-a="wm-padkey"][data-k="' + k + '"]');
    await S.waitFn(v => (document.getElementById('wmPadVal') || {}).textContent === v, String(digits));
  };
  return T;
}

// iOS reloads the page. The clock stays stopped across a reload, so the load is driven with small steps of time, and
// the clock is then set to a known time (30 s after the reload began).
function reloader(S, T, clock) {
  return async o => {
    const t0 = clock.now; let done = false, loaded = false, err = null;
    S.page.once('load', () => { loaded = true; });
    const p = S.reload(o).then(() => { done = true; }, e => { err = e; done = true; });
    while (!done) { if (loaded) await S.page.clock.fastForward(100).catch(() => {}); await S.wait(40); }
    await p; if (err) throw err;
    clock.now = t0 + 30000; await T.pause(new Date(clock.now));
    await T.quiet();
  };
}

// After any reload or time away, a workout that is live (not left with "Keep it and leave") must come back the same
// way: as the pill. Version 40 does not in one case (a reload in the middle of an exercise after the app had been in
// the background earlier in the same page: only the "Resume Workout" offer on Today), so that case is recorded, not
// asserted. Version 40: false. The rebuild sets this to true (deliberate fix): every reload case then asserts the pill.
const EXPECT_PILL_ALWAYS = false;

// what must be on screen: throws with the actual values when it is not
async function expectScreen(S, what, want) {
  const got = await S.M(ids => { const o = {}; ids.forEach(id => { const e = document.querySelector('#wm ' + id); o[id] = e ? e.textContent.trim() : null; }); return o; }, Object.keys(want));
  const bad = Object.keys(want).filter(k => got[k] !== want[k]);
  if (bad.length) throw new Error(what + ': expected ' + JSON.stringify(want) + ', got ' + JSON.stringify(got));
}
const liftScreen = S => S.M(() => ({ name: (document.querySelector('#wm #wmName') || {}).textContent || null, sets: Array.from(document.querySelectorAll('#wm #wmPips .wm-pip')).map(p => (p.classList.contains('on') ? (p.querySelector('b') || p).textContent.replace(/^.*× /, '').replace(/ reps$/, '') : '-')).join('/'), w: (document.getElementById('wmW') || {}).textContent || null, log: (document.getElementById('wmLog') || {}).textContent || null }));

module.exports = {
  name: '18-live-resume',
  timeout: 300,
  async run(L) {
    const K = L.K, T0 = K.at(K.WED, '19:30').getTime();
    const boot = async seed => {
      const W = L.world(seed), S = await L.open(W, { who: 'tyson', time: K.at(K.WED, '19:30') });
      const T = tools(S, W), clock = { now: T0 + 180000 };
      await T.quiet(); await T.greetings(); await T.quiet();
      await T.pause(new Date(clock.now));
      const ff0 = S.ff; S.ff = async ms => { clock.now += ms; return ff0(ms); };
      const leave = async () => { await S.tap('#wm [data-a="wm-quit"]'); await T.view('quit'); await S.tap('#wmQuitKeep'); await S.waitFn(() => !window.MorningLaps.wmState()); await T.ff(1600); await S.waitFor('#wmResume'); };
      const resume = async () => { await S.tap('#wmResume'); await S.waitFn(() => { const w = window.MorningLaps.wmState(); return !!w && w.view === 'main' && !document.getElementById('wm').hidden; }); };
      return { W, S, T, reload: reloader(S, T, clock), leave, resume };
    };

    /* --- 1. the timed session: a track walk --- */
    const A = await boot(K.seed({})), S = A.S, T = A.T;
    const WALK = { '#wmLaps': '16', '#wmMiles': '2.0', '#wmStageTime': '16:00' };
    await S.tap('#main [data-a="ci-pick"][data-v="tired"]'); await S.waitFor('#ciStart');
    await T.step('check-in-tired');
    await S.tap('#ciStart'); await S.waitFn(() => { const w = window.MorningLaps.wmState(); return !!w && w.view === 'main' && !document.getElementById('wm').hidden; });
    await expectScreen(S, 'the track walk at the start', { '#wmName': 'Track walk', '#wmStageTime': '0:00', '#wmLaps': '0' });
    await T.step('track-walk-start');
    for (let i = 0; i < 8; i++) await S.tap('#wmLap');
    await S.waitFn(() => document.getElementById('wmLaps').textContent === '8');
    await T.ff(16 * 60000);
    for (let i = 0; i < 8; i++) await S.tap('#wmLap');
    await S.waitFn(() => document.getElementById('wmLaps').textContent === '16');
    await expectScreen(S, '16 laps walked', Object.assign({ '#wmPace': '8:00' }, WALK));
    await T.step('16-laps-16-minutes');
    await A.leave();
    await T.step('left-resume-offered');
    await A.reload();
    await S.waitFor('#wmResume');
    await T.step('reloaded-resume-offered');
    await A.resume(); await expectScreen(S, 'Resume after a reload', WALK);
    await T.step('resumed-after-reload');
    await A.leave();
    await S.away(11 * 60000); await T.drain();
    await T.step('back-after-11-minutes');
    await A.resume(); await expectScreen(S, 'Resume after 11 minutes away', WALK);
    await T.step('resumed-after-11-minutes');
    await A.leave();
    await A.reload({ wipe: true });                           // the phone's storage is gone: only the account is left
    if (await S.has('#wmResume')) {
      await T.step('wiped-resume-offered');
      await A.resume(); await expectScreen(S, 'Resume after a reload with the storage wiped', WALK);
      await T.step('resumed-after-wipe');
    } else await T.step('wiped-no-resume-offered');           // Version 40: a timed session lives on the phone only (ml.wm)

    /* --- 2. the lift: two sets, leave, reload, Resume --- */
    const B = await boot(K.seed({ tProfile: { workout: { restView: 'pill' } }, docs: { ['profiles/tyson/plans/' + K.WED]: { v: 1, date: K.WED, plan: 'lift', at: K.at(K.WED, '12:00').toISOString() } } })), S2 = B.S, T2 = B.T;
    await S2.tap('#planStart'); await S2.waitFn(() => !!window.MorningLaps.wmState() && !document.getElementById('wm').hidden); await T2.ff(1600);
    await S2.tap('#wmWarmLog'); await S2.waitFn(() => window.MorningLaps.wmState().i === 0); await T2.ff(1600);
    await T2.log(); await T2.skipRest(); await T2.log(); await T2.skipRest(); await T2.ff(1600);
    const left = await liftScreen(S2);
    if (left.sets !== '10/10/-' || left.log !== 'Log Set 3') throw new Error('two sets logged: got ' + JSON.stringify(left));
    await T2.step('two-sets-logged');
    await B.leave();
    await T2.step('lift-left-resume-offered');
    for (const wipe of [false, true]) {
      await B.reload(wipe ? { wipe: true } : undefined);
      await S2.waitFor('#wmResume');
      await T2.step('lift-reloaded' + (wipe ? '-wiped' : ''));
      await B.resume();
      const back = await liftScreen(S2);
      if (JSON.stringify(back) !== JSON.stringify(left)) throw new Error('Resume a lift after a reload' + (wipe ? ' (storage wiped)' : '') + ': expected ' + JSON.stringify(left) + ', got ' + JSON.stringify(back));
      await T2.step('lift-resumed' + (wipe ? '-after-wipe' : '-after-reload'));
      if (!wipe) await B.leave();
    }
    await T2.log(); await S2.waitFn(() => window.MorningLaps.wmState().i === 1); await T2.ff(1600);
    await T2.step('set-3-logged-after-resume');

    /* --- 3. a live lift (never left) and a reload: the pill, every time --- */
    const C = await boot(K.seed({ tProfile: { workout: { restView: 'pill' } }, docs: { ['profiles/tyson/plans/' + K.WED]: { v: 1, date: K.WED, plan: 'lift', at: K.at(K.WED, '12:00').toISOString() } } })), S3 = C.S, T3 = C.T;
    await S3.tap('#planStart'); await S3.waitFn(() => !!window.MorningLaps.wmState() && !document.getElementById('wm').hidden); await T3.ff(1600);
    await S3.tap('#wmWarmLog'); await S3.waitFn(() => window.MorningLaps.wmState().i === 0); await T3.ff(1600);
    // Version 42: the rest after a set is the small pill on the exercise screen by default (picked in this account's
    // settings since Version 45, where the full screen is the default; versions before 42 have no such setting). This part is about the
    // workout coming back after a reload, not the rest, so the rest is ended the same way on every version: Skip on the
    // rest screen (before Version 42), or the pill's × (Version 42).
    await T3.log(); await T3.skipRest();
    if (await S3.has('#wmRestChip [data-a="wm-restskip"]')) { await S3.tap('#wmRestChip [data-a="wm-restskip"]'); await S3.waitFn(() => !document.querySelector('#wmRestChip [data-a="wm-restskip"]')); }
    await T3.ff(1600);
    const live = await liftScreen(S3);
    await T3.step('live-one-set-logged');
    const comeBack = async (what, label, assertPill) => {
      const pill = await S3.M(() => !document.getElementById('wmPill').hidden), offer = await S3.has('#wmResume');
      await T3.step(label);
      if (!pill && (assertPill || EXPECT_PILL_ALWAYS)) throw new Error(what + ': expected the live workout back as the pill, got ' + JSON.stringify({ pill, resumeOfferOnToday: offer }));
      if (!pill && !offer) throw new Error(what + ': the live workout is gone (no pill, no Resume Workout)');
      await S3.tap(pill ? '#wmPill' : '#wmResume'); await S3.waitFn(() => { const w = window.MorningLaps.wmState(); return !!w && w.view === 'main' && !document.getElementById('wm').hidden; });
      const got = await liftScreen(S3);
      if (JSON.stringify(got) !== JSON.stringify(live)) throw new Error(what + ': expected ' + JSON.stringify(live) + ', got ' + JSON.stringify(got));
      await T3.step(label + '-opened');
    };
    await C.reload({ wipe: true });
    await comeBack('a reload mid-exercise', 'live-reloaded', true);
    await T3.ff(1600);
    await S3.away(11 * 60000); await T3.drain();
    await T3.step('live-back-after-11-minutes');
    await T3.ff(1600);
    await C.reload({ wipe: true });
    await comeBack('a reload mid-exercise after an earlier time away', 'live-reloaded-after-away', false); // Version 40: the Today offer only
  }
};
