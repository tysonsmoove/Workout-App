// A lift log typed in by hand: Tyson on the seeded account, a Wednesday morning, never in live mode.
// The sleep question on the Today card, the check-in's "Log It", every exercise of the day typed with the shortcuts
// (Use N lb, Same as last time, Repeat for all sets), the rest timer in the sheet's foot, the exercise menu (swap for
// today, Not at my gym, Can't go higher, Add a set, details), a stalled lift, notes, Save, the saved day on Train, an
// edit, an unsaved draft and its write to the account, a draft left on a past day, Remove and Undo.
//
// The clock: after the page has started and the opening announcements are closed, the page's clock is stopped at a
// fixed time and only moves when the flow says so (pass). Nothing counts down or times out between two steps on its
// own, so the rest timer, the toasts and the 1.5 s draft write land in the same step on every run.

// the account has nothing in flight: every write the page started has reached the world
async function idle(S, checks) {
  const W = S.W; let n = -1, calm = 0;
  while (calm < (checks || 3)) {
    const pending = W.seq - W.writes.filter(w => w.op === 'set' || w.op === 'set-failed').length;
    if (!pending && W.writes.length === n) calm++; else { calm = 0; n = W.writes.length; }
    await S.wait(30);
  }
}
// The seeded account opens with what happened since this phone last looked: two badges and two final weeks. Each is
// closed with its own button. Then the clock stops at `at`.
async function start(S, at) {
  await S.ff(1500);
  await S.waitFor('#ov:not([hidden]) [data-a="ov-close"]');
  for (let i = 0; i < 8; i++) {
    await idle(S, 10);
    const was = await S.M(() => { const o = document.getElementById('ov'); return o && !o.hidden ? o.textContent : ''; });
    if (!was) break;
    await S.tap('#ov [data-a="ov-close"]');
    await S.waitFn(t => { const o = document.getElementById('ov'); return !o || o.hidden || o.textContent !== t; }, was);
  }
  await S.page.clock.pauseAt(at);
  // A sheet slides in and the tab bar changes size in real time, whatever the page's clock says. A tap or a focus that
  // lands while something is still moving scrolls the page to a different place, so every touch waits for stillness.
  const still = async () => {
    for (let i = 0; i < 60; i++) {
      const busy = await S.M(() => (document.getAnimations ? document.getAnimations() : []).some(a => { if (a.playState !== 'running') return false; const tm = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null; return !tm || tm.iterations !== Infinity; })).catch(() => false);
      if (!busy) return;
      await S.wait(40);
    }
  };
  const tap = S.tap, fill = S.fill, type = S.type;
  S.tap = async (sel, o) => { await still(); return tap(sel, o); };
  S.fill = async (sel, v) => { await still(); return fill(sel, v); };
  S.type = async (sel, v) => { await still(); return type(sel, v); };
  S.pass = async ms => { await S.page.clock.runFor(ms); await idle(S, 2); }; // ms of the app's clock, every timer in between fired in order
  // A write that finishes late redraws the screen in real time. One more quarter second of the app's clock after the
  // account is quiet lets whatever follows a redraw (the rest bar's next tick) happen before the step is taken.
  S.snap = async (label, o) => { await idle(S); await S.page.clock.runFor(260); await idle(S, 2); return S.step(label, o); };
  S.ovIs = type => S.waitFn(t => { const o = window.MorningLaps.state.ov; return (o ? o.type : '') === t; }, type);
  S.toastHas = text => S.waitFn(t => { const el = document.getElementById('toast'); return !!el && !el.hidden && el.textContent.indexOf(t) >= 0; }, text);
}

module.exports = {
  name: '04-lift-log',
  timeout: 240,
  async run(L) {
    const K = L.K, W = L.world(K.seed());
    const S = await L.open(W, { who: 'tyson', time: K.at(K.WED, '13:00') }); // 8:00 a.m. in Indianapolis: the sleep question is on the card
    await start(S, K.at(K.WED, '13:02'));
    const TUE = K.plus(K.WED, -1);
    const openLift = async () => { await S.tap('#today [data-a="lift-open"]'); await S.waitFor('#liftSheet'); await S.pass(400); };
    const liftGone = async () => { await S.waitFn(() => !window.MorningLaps.state.ov && !document.getElementById('liftSheet')); await S.pass(300); };
    const menu = async (key, act) => { await S.tap('[data-menu="' + key + '"]'); await S.waitFor('.menu[data-menufor="' + key + '"]'); if (act) { await S.tap('.menu [data-act="' + act + '"]'); await S.pass(300); } };
    const restLeft = () => S.M(() => { const b = document.getElementById('rest'), t = document.getElementById('restTime'); if (!b || b.hidden || !t) return 0; const m = /(\d+):(\d+)/.exec(t.textContent); return m ? Number(m[1]) * 60 + Number(m[2]) : 0; });

    /* --- the Today card in the morning, and last night's sleep --- */
    await S.snap('train-morning');
    await S.tap('#sleepAsk [data-a="sleep-step"][data-f="bed"][data-d="-15"]'); await S.pass(100);
    await S.tap('#sleepAsk [data-a="sleep-feel"]'); await S.pass(100);
    await S.snap('sleep-card-earlier-bed-and-feel');
    await S.tap('#sleepAsk [data-a="sleep-open"]'); await S.waitFor('#sleepSheet'); await S.pass(400);
    await S.snap('sleep-sheet');
    await S.fill('#sxWake', '06:10'); await S.pass(100);
    await S.tap('#sleepSheet [data-a="sleep-step"][data-f="bed"][data-d="15"]'); await S.pass(100);
    await S.snap('sleep-sheet-times-set');
    await S.tap('#sxSave'); await S.waitFor('#sleepLine'); await S.toastHas('Sleep saved'); await S.pass(300);
    await S.snap('sleep-saved');
    await S.pass(3000);

    /* --- the check-in, then "Log It": the lift sheet --- */
    await S.tap('[data-a="ci-pick"][data-v="strong"]'); await S.waitFor('#ciPreview'); await S.pass(400);
    await S.snap('checkin-feeling-strong');
    await S.tap('#ciLog'); await S.waitFor('#liftSheet'); await S.pass(400);
    await S.snap('lift-sheet-open');
    await S.type('#tmMin', '8'); await S.type('#tmTitle', 'Track laps'); await S.pass(100);
    await S.snap('warmup-minutes-and-title');

    /* --- squat: the suggested weight, two sets typed, the rest timer, Repeat for all sets --- */
    await S.tap('[data-usew="squat"]'); await S.pass(100);
    await S.snap('squat-use-suggested-weight');
    await S.page.keyboard.type('8'); await S.tap('#r-squat-1'); await S.pass(300); // leaving set 1 starts the rest timer
    await S.waitFor('#rest:not([hidden])');
    await S.snap('squat-set-1-rest-timer-starts');
    await S.keyboard(290); await S.page.keyboard.type('8'); await S.pass(100);
    await S.snap('squat-set-2-keyboard-up');
    await S.keyboard(0); await S.pass(30000);
    await S.snap('rest-timer-30-seconds-on');
    await S.tap('#rest [data-a="timer-add"]'); await S.pass(100);
    await S.snap('rest-plus-15-tapped');
    await S.tap('[data-repeat="squat"]'); await S.pass(300);
    await S.snap('squat-repeat-for-all-sets');
    await S.tap('[data-collapse="squat"]'); await S.pass(100);
    await S.snap('squat-collapsed');

    /* --- the exercise menu: swap for today --- */
    await menu('dbbench');
    await S.snap('menu-open');
    await S.tap('.menu [data-act="swap"]'); await S.pass(100); await S.waitFor('.menu [data-act="swapto"]');
    await S.snap('menu-swap-choices');
    await S.tap('.menu [data-act="swapto"][data-to="chestpress"]'); await S.waitFor('[data-ex="chestpress"]'); await S.pass(300);
    await S.snap('swapped-for-today');
    await S.type('#w-chestpress', '105'); await S.type('#r-chestpress-0', '12'); await S.type('#r-chestpress-1', '11'); await S.type('#r-chestpress-2', '10');
    await S.tap('#notes'); await S.pass(300);
    await S.snap('chest-press-typed-counts-as-lift-day');

    /* --- Same as last time --- */
    await S.tap('[data-same="latpull"]'); await S.pass(300);
    await S.snap('lat-pulldown-same-as-last-time');

    /* --- Not at my gym, then the stalled lift it brings in --- */
    await menu('dbshoulder');
    await S.snap('menu-not-at-my-gym');
    await S.tap('.menu [data-act="notgym"]'); await S.waitFor('[data-ex="shoulderpress"]'); await S.toastHas('replaces'); await S.pass(300);
    await S.snap('not-at-my-gym-stand-in');
    await S.pass(5000);
    await S.tap('[data-a="stall-open"][data-key="shoulderpress"]'); await S.waitFor('[data-stall="shoulderpress"]'); await S.pass(100);
    await S.snap('stalled-lift-fix-open');
    await S.tap('[data-a="stall-reset"][data-key="shoulderpress"]'); await S.toastHas('Reset'); await S.pass(300);
    await S.snap('stalled-lift-reset');
    await S.pass(4000);
    await S.tap('[data-usew="shoulderpress"]'); await S.pass(100); await S.page.keyboard.type('10');
    await S.tap('[data-repeat="shoulderpress"]'); await S.pass(300);
    await S.snap('shoulder-press-reset-weight-logged');

    /* --- leg curl: dismiss the stall, hold the weight, add a set --- */
    await S.tap('[data-a="stall-open"][data-key="legcurl"]'); await S.waitFor('[data-stall="legcurl"]'); await S.pass(100);
    await S.tap('[data-a="stall-x"][data-key="legcurl"]'); await S.waitFn(() => !document.querySelector('[data-stall-line="legcurl"]')); await S.pass(300);
    await S.snap('stalled-lift-dismissed');
    await menu('legcurl', 'hold'); await S.waitFor('[data-hold="legcurl"]');
    await S.snap('cant-go-higher-holding-weight');
    await menu('legcurl', 'addset'); await S.waitFor('#r-legcurl-2');
    await S.snap('add-a-set');
    await S.tap('[data-same="legcurl"]'); await S.pass(300);
    await S.snap('leg-curl-same-as-last-time');

    /* --- leg raises: bodyweight, details, then the timer runs out --- */
    await menu('legraise', 'details'); await S.waitFor('#details-legraise');
    await S.snap('exercise-details');
    await S.type('#r-legraise-0', '12'); await S.tap('[data-repeat="legraise"]'); await S.pass(300);
    await S.snap('every-lift-logged');
    const left = await restLeft();
    if (left) { await S.pass(left * 1000); await S.waitFor('#rest.done'); }
    await S.snap('rest-over');
    await S.pass(8500);
    await S.type('#notes', 'Felt strong'); await S.pass(100);
    await S.tap('.sessopts summary'); await S.waitFor('.sessopts[open]'); await S.pass(100);
    await S.snap('notes-and-session-options');
    await S.pass(1600); // the draft reaches the account 1.5 s after the last key
    await S.snap('draft-written-to-account');

    /* --- Save --- */
    await S.tap('#saveBtn'); await liftGone(); await S.toastHas('saved');
    await S.snap('saved-toast-and-row');
    await S.pass(4000);
    await S.snap('train-after-save');

    /* --- the saved day again: one set edited, saved again --- */
    await openLift();
    await S.snap('saved-day-reopened');
    await S.fill('#r-squat-2', '9'); await S.tap('#notes'); await S.pass(300);
    await S.snap('one-set-edited-unsaved-changes');
    await S.tap('#saveBtn'); await liftGone(); await S.toastHas('saved');
    await S.snap('update-saved');
    await S.pass(4000);

    /* --- an unsaved draft: typed, closed without saving, written to the account, back on reopening --- */
    await openLift();
    await S.fill('#r-chestpress-2', '11'); await S.fill('#notes', 'Felt strong, squat moved well'); await S.pass(100);
    await S.snap('draft-typed-not-saved');
    await S.tap('#liftClose'); await liftGone();
    await S.snap('closed-without-saving-unsaved-changes');
    await S.pass(1600);
    await S.snap('draft-reaches-the-account');
    await openLift();
    await S.snap('reopened-draft-is-back');
    await S.tap('#saveBtn'); await liftGone(); await S.toastHas('saved');
    await S.snap('draft-saved');
    await S.pass(4000);

    /* --- a draft left on a past day: the quiet note, Discard --- */
    await S.tap('#dayStrip [data-date="' + TUE + '"]'); await S.waitFn(d => window.MorningLaps.state.selDate === d, TUE); await S.pass(400);
    await S.snap('yesterday-recap');
    await S.tap('#recapEdit'); await S.waitFor('#todayRows'); await S.pass(300);
    await S.snap('yesterday-edit-treadmill-row');
    await openLift();
    await S.fill('#tmMin', '30'); await S.pass(100);
    await S.snap('yesterday-sheet-minutes-changed');
    await S.tap('#liftClose'); await liftGone(); await S.waitFor('#draftNote');
    await S.snap('past-day-draft-note');
    await S.tap('#draftDiscard'); await S.waitFn(() => !document.getElementById('draftNote')); await S.toastHas('Draft discarded'); await S.pass(300);
    await S.snap('past-day-draft-discarded');
    await S.pass(3000);
    await S.tap('#dayStrip [data-date="' + K.WED + '"]'); await S.waitFn(d => window.MorningLaps.state.selDate === d, K.WED); await S.pass(400);

    /* --- Remove, and Undo from the toast --- */
    await openLift();
    await S.tap('#delBtn'); await S.waitFor('#delBtn.danger'); await S.pass(100);
    await S.snap('remove-asks-again');
    await S.tap('#delBtn'); await liftGone(); await S.waitFor('#toast [data-a="undo"]');
    await S.snap('removed-undo-offered');
    await S.tap('#toast [data-a="undo"]'); await S.toastHas('Put back'); await S.waitFor('#todayRows'); await S.pass(300);
    await S.snap('undo-put-back');
    await S.pass(3000);
    await S.snap('train-at-the-end');
  }
};
