// Activities and rest days. Tyson: the five check-in choices and what each one shows, a cardio session logged from the
// check-in, the Add sheet and each kind it offers, "Something else" with its search, filters, favorites and Surprise
// me, a Healthplex card, editing and removing an activity with Undo, an empty past day (a rest day on its own), and
// the Apple Health paste box, twice. Then Jacquie on a second phone on the same account: her pick-your-own Train, two
// activities (one with "Something hurt"), her rest day, and what Tyson's phone shows of it. Version 43 tracks workouts
// only: her Tuesday (food only) has no food recap any more, so that step is retired (its step number is kept).
//
// The clock: after each phone has started and its opening announcements are closed, that page's clock is stopped at a
// fixed time and only moves when the flow says so (pass), so toasts and debounced writes land in the same step on
// every run.

// the account has nothing in flight: every write the page started has reached the world
async function idle(S, checks) {
  const W = S.W; let n = -1, calm = 0;
  while (calm < (checks || 3)) {
    const pending = W.seq - W.writes.filter(w => w.op === 'set' || w.op === 'set-failed').length;
    if (!pending && W.writes.length === n) calm++; else { calm = 0; n = W.writes.length; }
    await S.wait(30);
  }
}
// The seeded account opens with what happened since this phone last looked (badges, final weeks). Each announcement
// is closed with its own button. Then the clock stops at `at`.
async function start(S, at) {
  await S.ff(1500);
  const shown = () => S.M(() => { const o = document.getElementById('ov'); return o && !o.hidden ? o.textContent : ''; });
  for (let i = 0, none = 0; i < 12 && none < 2; i++) {
    await idle(S, 10);
    const was = await shown();
    if (!was) { none++; await S.wait(300); continue; }
    none = 0;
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

const HEALTH = d => 'date: ' + d + '\nexercise: 42.000000\nsteps: 8,421\nactive: 512.3 kcal\nwater: 64 fl oz\nweight: 189.5 lb\n'; // the suites' sample (tests/app.test.js), with Tyson's weight

module.exports = {
  name: '05-activities-rest',
  timeout: 300,
  async run(L) {
    const K = L.K, W = L.world(K.seed({ jProfile: { move: { protect: ['knee'] } } })); // Jacquie goes easy on her knees
    const S = await L.open(W, { who: 'tyson', time: K.at(K.WED) });
    await start(S, K.at(K.WED, '19:32'));
    const TUE = K.plus(K.WED, -1), SUN = K.plus(K.WED, -3);
    const pick = async (P, c) => { await P.tap('[data-a="ci-pick"][data-v="' + c + '"]'); await P.waitFor('#checkin[data-open="' + c + '"] #ciPreview'); await P.pass(400); };
    const gone = async P => { await P.waitFn(() => !window.MorningLaps.state.ov); await P.pass(300); };
    // a sheet's Log button has been tapped: the sheet goes, and anything the log earned (a lead change, a badge) is
    // announced over the page. Each announcement is recorded, then closed with its own button.
    const logged = async (P, label) => {
      await P.waitFn(() => { const o = window.MorningLaps.state.ov; return !o || o.type !== 'act'; }); await P.pass(300);
      for (let i = 0; i < 4; i++) {
        const o = await P.M(() => { const v = window.MorningLaps.state.ov, el = document.getElementById('ov'); return v ? { type: v.type, text: el.textContent } : null; });
        if (!o) break;
        await P.snap(label + '-' + o.type + (i ? '-' + (i + 1) : ''));
        await P.tap('#ov [data-a="ov-close"]');
        await P.waitFn(t => { const el = document.getElementById('ov'); return !el || el.hidden || el.textContent !== t; }, o.text); await P.pass(300);
      }
    };
    const add = async (P, id) => { await P.tap('#addBtn'); await P.waitFor('#addGrid'); await P.pass(400); if (id) { await P.tap(id); await P.pass(400); } };

    /* --- the check-in: each choice and its preview --- */
    await S.snap('train-today');
    await pick(S, 'strong'); await S.snap('checkin-feeling-strong');
    await pick(S, 'short'); await S.snap('checkin-short-on-time');
    await pick(S, 'tired'); await S.snap('checkin-tired-just-want-to-move');
    await S.tap('[data-a="ci-opt"][data-v="hpswim"]'); await S.waitFor('[data-a="ci-opt"][data-v="hpswim"].on'); await S.pass(200);
    await S.snap('checkin-tired-lap-swim');
    await pick(S, 'sore'); await S.snap('checkin-sore-or-run-down');
    await S.tap('[data-a="ci-opt"][data-v="hppool"]'); await S.waitFor('[data-a="ci-opt"][data-v="hppool"].on'); await S.pass(200);
    await S.snap('checkin-sore-therapy-pool');
    await pick(S, 'rest'); await S.snap('checkin-not-going-today');
    await S.tap('#ciRestOk'); await S.waitFn(() => !document.getElementById('ciPreview')); await S.pass(300);
    await S.snap('checkin-got-it-folded');
    await S.tap('#ciExtra'); await S.ovIs('hpextra'); await S.pass(400);
    await S.snap('class-or-game-sheet');
    await S.tap('#ov [data-a="ov-close"]'); await gone(S);

    /* --- tired: "Log It" opens the short sheet; a track walk with laps --- */
    await pick(S, 'tired');
    await S.tap('#ciLog'); await S.ovIs('cilog'); await S.pass(400);
    await S.snap('cardio-log-sheet');
    await S.tap('[data-a="cilog-opt"][data-v="hptrack"]'); await S.waitFor('[data-a="cilog-opt"][data-v="hptrack"].on'); await S.pass(100);
    await S.fill('#cilogMin0', '20'); await S.fill('#cilogLaps0', '12'); await S.pass(100);
    await S.snap('cardio-log-track-walk-20-min-12-laps');
    // One tap on the button, straight from the laps field. (In WebKit this first tap is swallowed: leaving the field
    // rewrites the button's label under the finger. The step shows whichever happened; a second tap follows if needed.)
    await S.tap('#cilogSave'); await S.pass(300);
    await S.snap('cardio-log-button-tapped-once');
    if (await S.M(() => !!window.MorningLaps.state.ov)) { await S.tap('#cilogSave'); await S.pass(300); }
    await gone(S); await S.waitFor('#todayRows');
    await S.snap('cardio-logged-row-and-day-line');
    await S.pass(4000);

    /* --- the Add sheet and each kind --- */
    await add(S);
    await S.snap('add-sheet');
    await S.tap('#addLift'); await S.waitFor('#liftSheet'); await S.pass(400);
    await S.snap('add-lift-opens-the-lift-sheet');
    await S.tap('#liftClose'); await gone(S);
    await add(S, '#addCardio'); await S.ovIs('cilog');
    await S.snap('add-cardio-sheet');
    await S.tap('[data-a="cilog-back"]'); await S.ovIs('add'); await S.pass(400);
    await S.tap('#addRecovery'); await S.ovIs('cilog'); await S.pass(400);
    await S.snap('add-recovery-sheet');
    await S.fill('#cilogHeatMin', '10'); await S.tap('#cilogHeat [data-a="cilog-room"] >> nth=1'); await S.pass(200);
    await S.snap('recovery-stretch-and-steam-room');
    await S.tap('#cilogSave'); await gone(S);
    await S.snap('recovery-logged');
    await S.pass(4000);

    /* --- Something else: search, the whole menu, filters, a Healthplex card, the activity sheet --- */
    await add(S, '#addMore'); await S.ovIs('more');
    await S.snap('something-else-sheet');
    await S.type('#moreQ', 'yoga'); await S.waitFor('#moreHits'); await S.pass(100);
    await S.snap('something-else-search-yoga');
    await S.fill('#moreQ', ''); await S.waitFor('#moreQuick'); await S.pass(100);
    await S.tap('#moreAll'); await S.waitFor('#moreList [data-a="filter-quick"]'); await S.pass(200);
    await S.snap('menu-show-all');
    await S.tap('#moreList [data-a="filter"][data-cat="mobility"]'); await S.waitFor('[data-a="filter"][data-cat="mobility"].on'); await S.pass(200);
    await S.snap('menu-filter-stretch');
    await S.tap('[data-a="filter-quick"]'); await S.waitFor('[data-a="filter-quick"].on'); await S.pass(200);
    await S.snap('menu-filter-10-min-or-less');
    await S.tap('[data-a="filter-fav"]'); await S.waitFor('[data-a="filter-fav"].on'); await S.pass(200);
    await S.snap('menu-filter-favorites-none-yet');
    await S.tap('[data-a="filter-fav"]'); await S.pass(100); await S.tap('[data-a="filter-quick"]'); await S.pass(100);
    await S.tap('#moreList [data-a="filter"][data-cat="healthplex"]'); await S.waitFor('[data-a="filter"][data-cat="healthplex"].on'); await S.pass(200);
    await S.snap('menu-filter-healthplex');
    await S.tap('[data-a="hp-flip"][data-k="hppool"]'); await S.waitFor('[data-hpback="hppool"]'); await S.pass(400);
    await S.snap('healthplex-card-flipped');
    await S.tap('[data-hpback="hppool"] [data-a="act"]'); await S.ovIs('act'); await S.pass(400);
    await S.snap('activity-sheet');
    await S.tap('[data-a="act-min"][data-d="5"]'); await S.pass(100);
    await S.tap('[data-a="act-feel"][data-v="good"]'); await S.pass(100);
    await S.tap('[data-a="act-fav"]'); await S.waitFor('[data-a="act-fav"].on'); await S.pass(100);
    await S.type('#ov [data-ovf="note"]', 'Warm water, easy pace'); await S.pass(100);
    await S.snap('activity-minutes-feel-favorite-note');
    await S.tap('#actLog'); await gone(S);
    await S.snap('activity-logged');
    await S.pass(4000);
    await add(S, '#addMore'); await S.ovIs('more');
    await S.snap('something-else-with-a-favorite');
    await S.tap('[data-a="surprise"]'); await S.ovIs('act'); await S.pass(400);
    await S.snap('surprise-me');
    await S.tap('#ov [data-a="ov-close"]'); await gone(S);

    /* --- edit an activity, remove it, Undo --- */
    await S.tap('#todayRows [data-a="act-edit"]'); await S.ovIs('act'); await S.pass(400);
    await S.snap('activity-edit-sheet');
    await S.tap('[data-a="act-min"][data-d="5"]'); await S.pass(100);
    await S.tap('[data-a="act-feel"][data-v="tough"]'); await S.pass(100);
    await S.tap('#actLog'); await gone(S);
    await S.snap('activity-updated');
    await S.pass(4000);
    await S.tap('#todayRows [data-a="act-edit"]'); await S.ovIs('act'); await S.pass(400);
    await S.tap('#ov [data-a="act-del"]'); await gone(S); await S.waitFor('#toast [data-a="undo"]');
    await S.snap('activity-removed-undo-offered');
    await S.tap('#toast [data-a="undo"]'); await S.toastHas('Put back'); await S.pass(300);
    await S.snap('activity-put-back');
    await S.pass(3000);

    /* --- a past day with nothing logged is a rest day on its own --- */
    await S.tap('#monthBtn'); await S.waitFor('#monthSheet'); await S.pass(400);
    await S.snap('month-sheet');
    await S.tap('#monthGrid [data-date="' + SUN + '"]'); await S.waitFn(d => window.MorningLaps.state.selDate === d && !window.MorningLaps.state.ov, SUN); await S.pass(400);
    await S.snap('empty-past-day-counts-as-rest');
    await S.tap('#monthBtn'); await S.waitFor('#monthSheet'); await S.pass(400);
    await S.tap('#monthToday'); await S.waitFn(d => window.MorningLaps.state.selDate === d, K.WED); await S.pass(400);
    if (await S.M(() => !!window.MorningLaps.state.ov)) { await S.tap('#ov [data-a="ov-close"]'); await gone(S); }

    /* --- the Apple Health paste box: import, then the same paste again --- */
    await add(S, '#addGrid ~ .addfoot [data-a="health"]'); await S.ovIs('health');
    await S.snap('health-paste-box');
    await S.fill('#hkText', HEALTH(K.WED)); await S.waitFn(() => { const b = document.getElementById('hkGo'); return b && !b.disabled; }); await S.pass(100);
    await S.snap('health-paste-preview');
    await S.tap('#hkGo'); await gone(S); await S.toastHas('Imported');
    await S.snap('health-imported');
    await S.pass(4000);
    await add(S, '#addGrid ~ .addfoot [data-a="health"]'); await S.ovIs('health');
    await S.fill('#hkText', HEALTH(K.WED)); await S.waitFn(() => { const b = document.getElementById('hkGo'); return b && !b.disabled; }); await S.pass(100);
    await S.snap('health-same-paste-again-preview');
    await S.tap('#hkGo'); await gone(S); await S.waitFn(() => { const t = document.getElementById('toast'); return t && !t.hidden; });
    await S.snap('health-second-import-changes-nothing');
    await S.pass(4000);
    await S.snap('tyson-train-before-jacquie');

    /* --- Jacquie, on her own phone, same account --- */
    const J = await L.open(W, { who: 'jacquie', time: K.at(K.WED, '20:00') });
    await start(J, K.at(K.WED, '20:02'));
    await J.snap('jacquie-train');
    await pick(J, 'good'); await J.snap('jacquie-checkin-feeling-good');
    await pick(J, 'rest'); await J.snap('jacquie-checkin-not-today');
    await J.tap('#ciRestOk'); await J.waitFn(() => !document.getElementById('ciPreview')); await J.pass(300);
    await add(J);
    await J.snap('jacquie-add-sheet');
    await J.tap('#addMore'); await J.ovIs('more'); await J.pass(400);
    await J.snap('jacquie-activity-menu');
    await J.tap('#moreQuick [data-a="act"][data-k="chairyoga"]'); await J.ovIs('act'); await J.pass(400);
    await J.snap('jacquie-chair-yoga-sheet');
    await J.tap('[data-a="act-feel"][data-v="easy"]'); await J.pass(100);
    await J.tap('#actLog'); await logged(J, 'jacquie-first-activity'); await J.waitFor('#todayRows');
    await J.snap('jacquie-first-activity-logged');
    await J.pass(4000);
    await add(J, '#addMore'); await J.ovIs('more');
    await J.tap('#moreAll'); await J.waitFor('#moreList [data-a="filter-quick"]'); await J.pass(200);
    await J.snap('jacquie-whole-menu-go-easy-flags');
    await J.tap('#moreList [data-a="act"][data-k="walkbrisk"]'); await J.ovIs('act'); await J.pass(400);
    await J.snap('jacquie-brisk-walk-loads-a-protected-area');
    await J.tap('[data-a="act-hurt"]'); await J.waitFor('[data-a="act-hurt"].on'); await J.pass(100);
    await J.snap('jacquie-something-hurt');
    await J.tap('#actLog'); await logged(J, 'jacquie-second-activity');
    await J.snap('jacquie-second-activity-pain-noted');
    await J.pass(4000);
    await J.tap('#dayStrip [data-date="' + TUE + '"]'); await J.waitFn(d => window.MorningLaps.state.selDate === d, TUE); await J.pass(400);
    J.n++; // retired in Version 43: jacquie-yesterday-recap (her Tuesday has food only, and Version 43 shows no food recap)
    // Version 43: food no longer logs a day, so her Tuesday opens straight on the rest day. Versions 40 to 42 open its food
    // recap and get there with the recap's Edit.
    if (await J.has('#recapEdit')) await J.tap('#recapEdit');
    await J.waitFor('#restStatus'); await J.pass(300);
    await J.snap('jacquie-rest-day-on-its-own');

    /* --- Tyson's phone has heard about it --- */
    await S.pass(500);
    await S.snap('tyson-sees-jacquie-today');
  }
};
