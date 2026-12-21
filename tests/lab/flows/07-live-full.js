// The live workout ("workout mode", the full-screen #wm) from start to finish, as Tyson at the gym: the preview, Start,
// the warm-up, every exercise of Full Body A (sets logged with the suggested weight, a changed weight, changed reps,
// the number pad), the rest timer (to its end, nudged, skipped), a set changed after the fact, How to, Taken (come
// back to it, then "Still taken" and a swap for now), Swap from the live screen (and Undo), a skipped exercise,
// Not feeling this, the finish screen (volume, minutes, ratings in place), Save, the saved day on Train, and the day's
// recap the next morning. A second short run skips the warm-up and leaves.
//
// The clock: every set that starts a rest writes the elapsed milliseconds into the draft (d.wm.ms), so a clock that
// runs on its own can never give the same writes twice. After the page has loaded, the flow stops the page's clock
// (page.clock.pauseAt) and time moves only with S.ff. Nothing on screen changes on its own after that, so the clock,
// the rest countdown and the figure are recorded as they are (no masks).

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

// Version 42 made the small rest pill the default. This flow tests the full rest screen (the ring, +15 s, Skip, Start
// now, the countdown), so Tyson has chosen Full screen under Me > Workout (workout.restView). Versions before 42 do not
// read that setting, so every version runs this flow the same way; the pill is covered by 18-live-resume and v42.test.js.
// Version 45 made "Full rest screen" the start after an exercise's last set too; this flow keeps "Go to next exercise"
// (workout.after), and 08-live-interrupts has the rest screen before the next lift.
module.exports = {
  name: '07-live-full',
  timeout: 300,
  async run(L) {
    const K = L.K, T0 = K.at(K.WED, '19:30').getTime();
    // Wednesday, a lift planned for today (the plan sheet's "Lift"), the program's Full Body A
    const W = L.world(K.seed({ tProfile: { workout: { restView: 'full', after: 'next' } }, docs: { ['profiles/tyson/plans/' + K.WED]: { v: 1, date: K.WED, plan: 'lift', at: K.at(K.WED, '12:00').toISOString() } } }));
    const S = await L.open(W, { who: 'tyson', time: K.at(K.WED, '19:30') });
    const T = tools(S, W);
    await T.quiet(); await T.greetings(); await T.quiet();
    await T.pause(new Date(T0 + 180000)); // 2:33 p.m.; from here the clock moves only with T.ff
    await T.step('train-planned-lift');

    /* --- the preview, Start, the warm-up --- */
    await S.tap('#planRowTitle'); await S.waitFor('#pvSheet');
    await T.step('preview');
    await S.tap('#pvStart'); await S.waitFn(() => !!window.MorningLaps.wmState() && !document.getElementById('wm').hidden);
    await T.ff(1600);
    await T.step('warm-up');
    await S.tap('#wm [data-a="wm-warm"][data-d="1"]'); await S.tap('#wm [data-a="wm-warm"][data-d="1"]'); await S.tap('#wm [data-a="wm-warm"][data-d="1"]'); await S.tap('#wm [data-a="wm-warm"][data-d="-1"]');
    await S.waitFn(() => document.getElementById('wmWarm').textContent === '7');
    await T.step('warm-up-7-minutes');
    await S.tap('#wmWarmLog'); await S.waitFn(() => window.MorningLaps.wmState().i === 0);
    await T.ff(1600);
    await T.step('lift-1-first-up');

    /* --- lift 1, the squat: three sets, three ways of resting --- */
    await T.log(); await T.view('rest');                      // set 1 as suggested (150 lb x 10)
    await T.ff(1600);
    await T.step('set-1-rest-next-up');
    await S.tap('#wmRestAdd'); await S.waitFn(() => /^1:4/.test(document.getElementById('wmRestTime').textContent));
    await T.ff(1600);
    await T.step('rest-plus-15');
    await S.tap('#wmRestLess'); await T.ff(80000);
    await T.step('rest-last-seconds');
    await T.ff(8000); await T.restOver();                     // the countdown runs out on its own: set 2 slides in (version 45: green, GO, until it is tapped)
    await T.step('rest-over-go-set-2');
    await T.skipRest();
    await S.tap('#wm [data-a="wm-w"][data-d="1"]'); await S.tap('#wm [data-a="wm-r"][data-d="-1"]'); await S.tap('#wm [data-a="wm-r"][data-d="-1"]');
    await T.step('set-2-heavier-fewer-reps');
    await T.log(); await T.view('rest'); await T.ff(1600);
    await T.step('set-2-rest');
    await S.tap('#wmRestSkip'); await T.view('main'); await T.ff(1600);
    await T.step('rest-skipped-set-3');
    await T.pad('#wmW', '152.5');
    await T.step('number-pad-weight');
    await S.tap('#wmPadOk'); await S.waitFn(() => !document.getElementById('wmPad'));
    await T.pad('#wmR', '9'); await S.tap('#wmPadOk'); await S.waitFn(() => !document.getElementById('wmPad'));
    await T.step('set-3-typed-152-5-x-9');
    await T.log(); await S.waitFn(() => window.MorningLaps.wmState().i === 1); await T.ff(1600);
    await T.step('lift-2-rest-chip');

    /* --- back to the squat: a logged set changed --- */
    await S.tap('#wm [data-a="wm-prev"]'); await S.waitFor('#wmDone');
    await T.step('lift-1-all-sets-logged');
    await S.tap('#wmPips [data-a="wm-pip"][data-i="1"]'); await S.waitFor('#wmDel');
    await T.step('set-2-opened-to-change');
    await S.tap('#wm [data-a="wm-r"][data-d="1"]'); await S.tap('#wmLog'); await S.waitFor('#wmDone'); await T.ff(1600);
    await T.step('set-2-updated-9-reps');
    await S.tap('#wmNext'); await S.waitFn(() => window.MorningLaps.wmState().i === 1);

    /* --- lift 2, the dumbbell bench: How to, the figure, three sets --- */
    await S.tap('#wmHowBtn'); await S.waitFor('#wmHow');
    await T.step('how-to-open');
    const play = (await S.has('#wmHowSheet') ? '#wmHowSheet' : '#wmDemo') + ' [data-a="fig-play"]'; // version 45: the figure's controls are in the sheet
    await S.tap(play); await S.waitFn(q => document.querySelector(q).getAttribute('aria-pressed') === 'false', play);
    await T.step('figure-paused');
    await S.tap(play);
    await T.shut('#wmHowSheetX', '#wmHowBtn', '#wmHow');
    await S.tap('#wm [data-a="wm-w"][data-d="-1"]'); await S.tap('#wm [data-a="wm-r"][data-d="1"]'); await S.tap('#wm [data-a="wm-r"][data-d="1"]');
    await T.step('lift-2-lighter-10-reps');
    await T.log(); await T.view('rest'); await T.ff(1600);
    await T.step('lift-2-set-1-rest');
    const start = await S.has('#wmStartNow') ? '#wmStartNow' : '#wmRestSkip'; // version 45: one button ends a rest
    await S.tap(start); await T.view('main');
    await T.log(); await T.view('rest'); await T.ff(91000); await T.restOver(); await T.skipRest(); // a full rest
    await T.step('lift-2-set-3-after-full-rest');
    await T.log(); await S.waitFn(() => window.MorningLaps.wmState().i === 2); await T.ff(1600);
    await T.step('lift-3-lat-pulldown');

    /* --- lift 3, the lat pulldown: the machine is taken --- */
    await S.tap('#wmRestChip [data-a="wm-restskip"]'); await S.waitFn(() => !document.getElementById('wmRestChip'));
    if (await S.has('#wmTaken')) { await S.tap('#wmTaken'); await S.waitFor('#wmTakenBox'); } else { await S.tap('#wmChange'); await S.waitFor('#wmChangeSheet'); }
    await T.ff(600);
    await T.step('taken-swap-or-come-back');
    await S.tap('#wmComeBack'); await S.waitFn(() => !document.querySelector('#wmTakenBox, #wmChangeSheet')); await T.ff(1600);
    await T.step('come-back-to-it-next-lift');

    /* --- the shoulder press: Swap from the live screen, Undo, swap again --- */
    await S.tap('#wm [data-a="wm-swap"]'); await S.waitFor('#wmSwaps');
    await T.step('swap-list');
    await S.tap('#wmSwaps [data-a="wm-swapto"]'); await S.waitFor('#toast.act:not([hidden])'); await T.ff(1600);
    await T.step('swapped-undo-under-the-tip');             // the coach's tip from "Taken" is still up, on top of the Undo message
    if (await S.M(() => { const t = document.getElementById('tipb'); return !!t && !t.hidden; })) { await S.tap('#tipb [data-a="tip-act"][data-i="1"]'); await S.waitFn(() => document.getElementById('tipb').hidden); } // version 45: no tip, the sheet lists the best swap first
    await T.step('swapped-with-undo');
    await S.tap('#toast [data-a="swap-undo"]'); await S.waitFn(() => /undone/.test(document.getElementById('toast').textContent)); await T.ff(1600);
    await T.step('swap-undone');
    await S.tap('#wm [data-a="wm-swap"]'); await S.waitFor('#wmSwaps');
    await S.tap('#wmSwaps [data-a="wm-swapto"]'); await S.waitFor('#toast.act:not([hidden])'); await T.ff(11000);
    await T.step('swapped-again');
    await T.log(); await T.skipRest();
    await T.log(); await S.waitFn(() => !!document.getElementById('wmParkAsk')); await T.ff(1600);
    await T.step('parked-machine-open-now');

    /* --- "Still taken": a swap for now --- */
    await S.tap('#wmParkAsk [data-a="wm-parkstill"]'); await S.waitFor('#wmTakenBox, #wmChangeSheet'); await T.ff(9000);
    await T.step('still-taken-skip-or-swap');
    await S.tap('#wm [data-a="wm-takeswap"]'); await S.waitFn(() => !document.querySelector('#wmTakenBox, #wmChangeSheet')); await T.ff(11000);
    await T.step('taken-swapped-for-now');
    await T.log(); await T.skipRest(start); await T.log(); await T.skipRest(); await T.log(); await T.ff(1600);
    await T.step('after-the-swapped-lift');

    /* --- the leg curl is skipped; leg raises (bodyweight); the coach's extra lift --- */
    await S.tap('#wmNext'); await S.waitFn(() => /leg raises/i.test(document.querySelector('#wm #wmName').textContent));
    await T.step('lift-skipped-bodyweight-next');
    await S.tap('#wm [data-a="wm-r"][data-d="1"]'); await T.log(); await T.skipRest();
    await T.log(); await S.waitFn(() => /calf/i.test(document.querySelector('#wm #wmName').textContent)); await T.ff(1600);
    await T.step('last-lift-the-extra-one');
    if (await S.has('#wmChange')) { await S.tap('#wmChange'); await S.waitFor('#wmChangeSheet'); await S.tap('#wmNotFeel'); await S.waitFor('#wmTellCoach'); }
    else { await S.tap('#wmNotFeel'); await S.waitFor('#wm .wm-taken#wmNotFeel'); }
    await T.step('not-feeling-this');
    await S.tap('#wm [data-a="wm-nfx"]'); if (await S.has('#wmChangeSheetX')) await S.tap('#wmChangeSheetX'); await S.waitFn(() => !document.querySelector('#wm .wm-taken, #wmChangeSheet'));
    await T.log(); await T.skipRest(); await T.log(); await T.skipRest(); await T.log(); await S.waitFor('#wmDone'); await T.ff(1600);
    await T.step('last-set-of-the-last-lift');

    /* --- Finish: the stats, the ratings in place, Save --- */
    await S.tap('#wmFinish'); await T.view('finish'); await T.ff(1600);
    await T.step('finish-line');
    await S.tap('#wmVolBtn'); await S.waitFor('#wmVol');
    await T.step('finish-volume-open');
    await S.tap('#wmVolBtn'); await S.waitFn(() => !document.getElementById('wmVol'));
    await S.tap('#wm [data-a="wm-fmin"][data-d="1"]'); await S.tap('#wm [data-a="wm-fmin"][data-d="1"]');
    await T.step('finish-minutes-changed');
    const rows = await S.M(() => Array.from(document.querySelectorAll('#wm .wm-raterow')).map(r => r.dataset.k));
    const rate = (k, a, v) => '#wm .wm-raterow[data-k="' + k + '"] [data-a="' + a + '"][data-' + (a === 'wm-rate' ? 'f' : 't') + '="' + v + '"]';
    await S.tap(rate(rows[0], 'wm-rate', 'right')); await S.waitFor(rate(rows[0], 'wm-rate', 'right') + '.on');
    await T.step('rate-row-1-right');
    await S.tap(rate(rows[2], 'wm-rate', 'hard')); await S.waitFor(rate(rows[2], 'wm-rate', 'hard') + '.on');
    await T.step('rate-row-3-too-hard');
    await S.tap(rate(rows[0], 'wm-thumb', '1')); await S.waitFor(rate(rows[0], 'wm-thumb', '1') + '.on');
    await S.tap(rate(rows[1], 'wm-rate', 'easy')); await S.waitFor(rate(rows[1], 'wm-rate', 'easy') + '.on');
    await S.tap(rate(rows[1], 'wm-thumb', '-1')); await S.waitFor(rate(rows[1], 'wm-thumb', '-1') + '.on');
    await T.step('rate-thumbs-and-row-2');
    await S.tap(rate(rows[2], 'wm-rate', 'hard')); await S.waitFn(sel => !document.querySelector(sel + '.on'), rate(rows[2], 'wm-rate', 'hard'));
    await S.tap(rate(rows[rows.length - 1], 'wm-rate', 'right')); await S.waitFor(rate(rows[rows.length - 1], 'wm-rate', 'right') + '.on'); await T.ff(1600);
    await T.step('rate-row-3-cleared-last-row-right');
    await S.tap('#wmSave'); await S.waitFor('#wmDoneBtn'); await T.ff(1600);
    await T.step('saved');
    await S.tap('#wmDoneBtn'); await S.waitFn(() => !window.MorningLaps.wmState()); await T.ff(2600);
    await T.step('train-saved-day');

    /* --- the next morning: yesterday opens on its recap --- */
    await S.away(16 * 3600000); await T.ff(1600); // 6:37 a.m. on Thursday
    await T.step('next-morning');
    await S.tap('#dayStrip .dpill[data-date="' + K.WED + '"]'); await S.waitFor('#recap'); await T.ff(600);
    await T.step('yesterday-recap');

    /* --- a second, short run: the warm-up skipped, then out again with nothing logged --- */
    const W2 = L.world(K.seed({ tProfile: { workout: { restView: 'full', after: 'next' } }, docs: { ['profiles/tyson/plans/' + K.WED]: { v: 1, date: K.WED, plan: 'lift', at: K.at(K.WED, '12:00').toISOString() } } }));
    const S2 = await L.open(W2, { who: 'tyson', time: K.at(K.WED, '19:30') });
    const T2 = tools(S2, W2);
    await T2.quiet(); await T2.greetings(); await T2.quiet();
    await T2.pause(new Date(T0 + 180000));
    await S2.tap('#planStart'); await S2.waitFn(() => !!window.MorningLaps.wmState() && !document.getElementById('wm').hidden); await T2.ff(1600);
    await T2.step('start-from-the-plan-row');
    await S2.tap('#wm .wm-nav [data-a="wm-next"]'); await S2.waitFn(() => window.MorningLaps.wmState().i === 0); await T2.ff(1600);
    await T2.step('warm-up-skipped');
    await S2.tap('#wm [data-a="wm-quit"]'); await T2.view('quit');
    await T2.step('end-early-nothing-logged');
    await S2.tap('#wmQuitKeep'); await S2.waitFn(() => !window.MorningLaps.wmState()); await T2.ff(1600);
    await T2.step('left-nothing-kept');
  }
};
