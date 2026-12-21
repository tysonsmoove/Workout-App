// Everything that interrupts a live workout: an iOS background reload on the warm-up screen and in the middle of an
// exercise (the phone's storage wiped, the account keeps the draft), a plain reload, minimize to the pill and back,
// another tab while minimized (Coach; the Fuel tab and its water steps were retired in Version 43), eleven minutes in
// another app, "End early?" (back, keep it and leave, resume from Today, save what's logged), and a second run that is
// discarded.
//
// The clock is stopped after the page has loaded (see 07-live-full.js): time moves only with S.ff, so the elapsed
// clock, the rest countdown and the pill are recorded as they are.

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
  // Version 45: at zero the full rest screen turns green and waits for the tap; before, it went back to the lift by itself
  T.restOver = () => S.waitFn(() => { const w = window.MorningLaps.wmState(); return !!w && (w.view === 'main' || document.getElementById('wm').dataset.rest === 'go'); });
  // Version 45: How to, and Change (one button for Swap, Taken and Not feeling this), are sheets with a ×; before, the
  // same button closed what it opened
  T.shut = async (x, btn, gone) => { await S.tap(await S.has(x) ? x : btn); await S.waitFn(q => !document.querySelector(q), gone); };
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

// Version 42 made the small rest pill the default. This flow tests the full rest screen (the ring, +15 s, Skip, Start
// now, the countdown), so Tyson has chosen Full screen under Me > Workout (workout.restView). Versions before 42 do not
// read that setting, so every version runs this flow the same way; the pill is covered by 18-live-resume and v42.test.js.
// The rest screen before the next lift (workout.after 'rest', what version 45 starts with) is chosen here for every version.
module.exports = {
  name: '08-live-interrupts',
  timeout: 300,
  async run(L) {
    const K = L.K, T0 = K.at(K.WED, '19:30').getTime();
    const seed = () => K.seed({ tProfile: { workout: { restView: 'full', after: 'rest' } }, docs: { ['profiles/tyson/plans/' + K.WED]: { v: 1, date: K.WED, plan: 'lift', at: K.at(K.WED, '12:00').toISOString() } } });
    const W = L.world(seed());
    const S = await L.open(W, { who: 'tyson', time: K.at(K.WED, '19:30') });
    const T = tools(S, W), clock = { now: T0 + 180000 };
    await T.quiet(); await T.greetings(); await T.quiet();
    await T.pause(new Date(clock.now));
    const ff0 = S.ff; S.ff = async ms => { clock.now += ms; return ff0(ms); }; // the flow knows what time it is
    const reload = reloader(S, T, clock);
    // the tab bar shrinks to the current tab when the page is scrolled down: a tap opens it, then the tab is tapped
    const tab = async t => { if (await S.M(() => document.getElementById('tabs').classList.contains('mini'))) { await S.tap('#tabs a.on'); await S.waitFn(() => !document.getElementById('tabs').classList.contains('mini')); await S.wait(350); }
      await S.M(() => { if (!window.__syOn) { window.__syOn = true; window.addEventListener('scroll', () => { window.__sy = window.scrollY; }, { passive: true }); } window.__sy = window.scrollY; });
      await S.tab(t); await S.waitFn(() => window.__sy === window.scrollY); };
    // ^ with the clock held, wait until the browser has delivered the scroll event of the tab's own scroll (the chat opens
    // at its newest message) before the flow moves the clock. The bar ignores the app's own scroll for 150 ms of the
    // page's clock; WebKit once delivered that event after the next ff(600) and shrank the bar (Version 43 lab).
    // after a reload the workout is either back as the pill, or offered on Today ("Resume Workout")
    const back = async () => { const pill = await S.M(() => !document.getElementById('wmPill').hidden); await S.tap(pill ? '#wmPill' : '#wmResume'); await S.waitFn(() => !!window.MorningLaps.wmState() && !document.getElementById('wm').hidden); return pill; };

    /* --- Start; iOS reloads the page on the warm-up screen --- */
    await S.tap('#planStart'); await S.waitFn(() => !!window.MorningLaps.wmState() && !document.getElementById('wm').hidden); await T.ff(1600);
    await S.tap('#wm [data-a="wm-warm"][data-d="1"]'); await T.ff(1600);
    await T.step('warm-up-6-minutes');
    await reload({ wipe: true });
    await T.step('reloaded-on-the-warm-up');
    await back();
    await T.step('warm-up-back-after-reload');
    await S.tap('#wmWarmLog'); await S.waitFn(() => window.MorningLaps.wmState().i === 0); await T.ff(1600);
    await T.log(); await T.view('rest'); await T.ff(1600);
    await T.step('set-1-resting');

    /* --- minimize in the middle of a rest; the app underneath --- */
    await S.tap('#wmMin'); await S.waitFn(() => !document.getElementById('wmPill').hidden); await T.ff(1600);
    await T.step('minimized-pill-on-train');
    S.n++; // retired in Version 43: fuel-with-the-pill
    S.n++; // retired in Version 43: fuel-water-logged
    await tab('coach'); await T.ff(600);
    await T.step('coach-with-the-pill');
    await tab('train'); await T.ff(600);
    await S.tap('#wmPill'); await S.waitFn(() => !document.getElementById('wm').hidden);
    await T.step('restored-from-the-pill');
    await T.ff(100000); await T.restOver();                   // the rest runs out (version 45: it waits on green for the tap)
    await T.step('rest-over-back-on-the-lift');
    await T.skipRest();

    /* --- eleven minutes in another app, then every button --- */
    await S.away(11 * 60000); await T.drain();
    await T.step('back-after-11-minutes');
    await S.tap('#wm [data-a="wm-w"][data-d="1"]'); await S.tap('#wm [data-a="wm-w"][data-d="-1"]'); await S.tap('#wm [data-a="wm-r"][data-d="-1"]');
    await S.waitFn(() => document.getElementById('wmR').textContent === '9');
    await T.log(); await T.view('rest'); await T.ff(1600);
    await T.step('set-2-logged-after-away');
    await S.tap('#wmRestSkip'); await T.view('main');
    await S.tap('#wm [data-a="wm-swap"]'); await S.waitFor('#wmSwaps');
    await T.step('swap-list-after-away');
    await T.shut('#wmChangeSheetX', '#wm [data-a="wm-swap"]', '#wmSwaps');
    await S.tap('#wmNext'); await S.waitFn(() => window.MorningLaps.wmState().i === 1);
    await T.step('skipped-ahead-after-away');
    await S.tap('#wm [data-a="wm-prev"]'); await S.waitFn(() => window.MorningLaps.wmState().i === 0); await T.ff(1600);

    /* --- iOS reloads the page in the middle of the exercise: the phone's storage is gone, the account has the draft --- */
    await reload({ wipe: true });
    await T.step('reloaded-mid-exercise');
    await back();
    await T.step('mid-exercise-back-after-reload');
    await T.log(); await T.view('rest'); await T.ff(1600);
    await T.step('set-3-logged-after-reload');                // the rest screen before the next lift

    /* --- a plain reload (the phone kept its storage) --- */
    await reload();
    await T.step('reloaded-storage-kept');
    await back();
    await T.step('back-after-plain-reload');
    await T.skipRest(); await S.waitFn(() => window.MorningLaps.wmState().i === 1);
    await T.log(); await T.view('rest'); await T.ff(1600);

    /* --- End early? --- */
    await S.tap('#wm [data-a="wm-quit"]'); await T.view('quit');
    await T.step('end-early');
    await S.tap('#wmQuitBack'); await T.view('rest');
    await T.step('back-to-the-workout');
    await S.tap('#wm [data-a="wm-quit"]'); await T.view('quit');
    await S.tap('#wmQuitKeep'); await S.waitFn(() => !window.MorningLaps.wmState()); await T.ff(1600);
    await T.step('kept-and-left');
    await S.tap('#wmResume'); await S.waitFn(() => !!window.MorningLaps.wmState() && !document.getElementById('wm').hidden); await T.ff(1600);
    await T.step('resumed-later');
    await S.tap('#wm [data-a="wm-quit"]'); await T.view('quit');
    await S.tap('#wmQuitSave'); await S.waitFor('#wmDoneBtn'); await T.ff(1600);
    await T.step('ended-early-saved');
    await S.tap('#wmDoneBtn'); await S.waitFn(() => !window.MorningLaps.wmState()); await T.ff(2600);
    await T.step('train-after-ending-early');

    /* --- a second run: a set is logged, then the workout is discarded (two taps) --- */
    const W2 = L.world(seed());
    const S2 = await L.open(W2, { who: 'tyson', time: K.at(K.WED, '19:30') });
    const T2 = tools(S2, W2);
    await T2.quiet(); await T2.greetings(); await T2.quiet();
    await T2.pause(new Date(T0 + 180000));
    await S2.tap('#planStart'); await S2.waitFn(() => !!window.MorningLaps.wmState() && !document.getElementById('wm').hidden); await T2.ff(1600);
    await S2.tap('#wmWarmLog'); await S2.waitFn(() => window.MorningLaps.wmState().i === 0); await T2.ff(1600);
    await T2.log(); await T2.view('rest'); await T2.ff(1600);
    await T2.step('one-set-logged');
    await S2.tap('#wm [data-a="wm-quit"]'); await T2.view('quit');
    await S2.tap('#wmQuitDrop'); await S2.waitFn(() => /Tap again/.test(document.getElementById('wmQuitDrop').textContent));
    await T2.step('discard-asks-again');
    await S2.tap('#wmQuitDrop'); await S2.waitFn(() => !window.MorningLaps.wmState()); await T2.ff(1600);
    await T2.step('discarded');
    await T2.ff(2600);
    await T2.step('train-after-discard');
  }
};
