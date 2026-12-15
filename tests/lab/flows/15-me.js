// Me, everything except the look: the profile card and Switch, badges, gym, workout settings (rest timer, auto rest,
// haptics, sound), sleep goal, coach style and tips, the passcode sheet, tab bar position, daily targets (body numbers,
// doctor's numbers), weigh-ins, Apple Health, reminders, and workout style.
// (Backup, the Dec 1 restore, the import banner and browser-only mode are in 15-me-backup.)
const toastIs = (S, text) => S.waitFn(t => { const e = document.getElementById('toast'); return !!e && !e.hidden && e.textContent.indexOf(t) >= 0; }, text);
// a toast leaves on the app's own clock: move the clock past it, so the next step never catches it half gone
const toastGone = async S => { await S.ff(6000); await S.waitFn(() => { const e = document.getElementById('toast'); return !e || e.hidden; }); };
// a scroll, the way a thumb would bring a card into view; then the page's own scroll handler has run (the title bar)
const show = async (S, sel) => { await S.loc(sel).scrollIntoViewIfNeeded(); await S.waitFn(() => { const n = document.getElementById('navbar'); return !n || n.classList.contains('scrolled') === (window.scrollY > 34); }); await S.wait(80); };
const textIs = (S, sel, text) => S.waitFn(([s, t]) => { const e = document.querySelector(s); return !!e && e.textContent.trim() === t; }, [sel, text]);
const pressed = (S, sel) => S.waitFor(sel + '[aria-pressed="true"]');
const ovClosed = S => S.waitFn(() => !window.MorningLaps.state.ov && document.getElementById('ov').hidden);
// On opening, the seeded account closes its finished weeks and announces them: n sheets, one after another (for Tyson
// two badges and two week results). Each is closed with its own button; then the phone's prefs write (0.3 s) lands.
const ovSig = S => S.M(() => { const o = document.getElementById('ov'); return o.hidden ? '' : o.dataset.type + '|' + o.textContent; });
async function opening(S, n, each) {
  for (let i = 0; i < n; i++) {
    await S.waitFor('#ov:not([hidden]) .ov [data-a="ov-close"]');
    const sig = await ovSig(S);
    if (each) await each(i);
    await S.tap('#ov [data-a="ov-close"]');
    await S.waitFn(was => { const o = document.getElementById('ov'); return (o.hidden ? '' : o.dataset.type + '|' + o.textContent) !== was; }, sig);
  }
  await ovClosed(S); await S.ff(1500);
}

module.exports = {
  name: '15-me',
  timeout: 240,
  async run(L) {
    const K = L.K;
    // two earlier weigh-ins, so the Weigh-ins card has a trend line from the start. Rest timer: Full screen (Version 42
    // made the small pill the default and shows "After an exercise's last set" only with Full screen; this flow sets it
    // to the full rest screen below). Versions before 42 do not read workout.restView.
    const W = L.world(K.seed({ tProfile: { weighIns: { '2026-11-18': 192.5, '2026-12-02': 190 }, workout: { restView: 'full' } } }));
    const S = await L.open(W, { who: 'tyson', time: K.at(K.WED) });
    await opening(S, 4);
    await S.tab('me'); await S.ff(600);
    await S.step('me-top');

    /* the profile card */
    await S.tap('#main [data-a="who"]'); await S.waitFor('#ov:not([hidden]) [data-a="who-pick"]');
    await S.step('switch-sheet');
    await S.tap('#ov [data-a="ov-close"]'); await ovClosed(S);

    /* badges */
    await show(S, '#badgeCount');
    await S.tap('#main .badge:not(.locked)'); await S.waitFor('#ov:not([hidden]) .ov');
    await S.step('badge-earned');
    await S.tap('#ov [data-a="ov-close"]'); await ovClosed(S);
    await S.tap('#main .badge.locked'); await S.waitFor('#ov:not([hidden]) .ov');
    await S.step('badge-locked');
    await S.tap('#ov [data-a="ov-close"]'); await ovClosed(S);
    await show(S, '#main .badge[data-id]:last-child');
    await S.step('badges-rest');

    /* gym */
    await show(S, '#gymCard');
    await S.step('gym-card');
    await S.fill('#gymCard input[data-k="place"]', 'Avon Anytime Fitness');
    await S.tap('[data-a="gym-save"]'); await toastIs(S, 'Gym set to Avon Anytime Fitness.'); await S.waitFor('#gymHp');
    await S.step('gym-saved');
    await toastGone(S);
    await S.tap('#gymHp'); await toastIs(S, 'Gym set to Indianapolis Healthplex.');
    await S.step('gym-healthplex');
    await toastGone(S);

    /* workout settings */
    await show(S, '#workoutCard');
    await S.step('workout-card');
    await S.tap('[data-a="wk-rest"][data-c="big"][data-d="15"]'); await textIs(S, '#wkRest-big', '1:45');
    await S.step('rest-big-longer');
    await S.tap('[data-a="wk-rest"][data-c="small"][data-d="-15"]'); await textIs(S, '#wkRest-small', '45 s');
    await S.tap('[data-a="wk-rest"][data-c="core"][data-d="15"]'); await textIs(S, '#wkRest-core', '45 s');
    await S.step('rest-small-shorter-core-longer');
    await S.tap('[data-a="wk-set"][data-k="auto"][data-v="0"]'); await pressed(S, '[data-a="wk-set"][data-k="auto"][data-v="0"]');
    await S.step('auto-rest-off');
    await S.tap('[data-a="wk-set"][data-k="after"][data-v="rest"]'); await pressed(S, '[data-a="wk-set"][data-k="after"][data-v="rest"]');
    await S.step('after-last-set-full-rest');
    await S.tap('[data-a="wk-set"][data-k="haptics"][data-v="0"]'); await pressed(S, '[data-a="wk-set"][data-k="haptics"][data-v="0"]');
    await S.tap('[data-a="wk-set"][data-k="sound"][data-v="1"]'); await pressed(S, '[data-a="wk-set"][data-k="sound"][data-v="1"]');
    await S.step('haptics-off-sound-on');

    /* sleep goal */
    await S.tap('[data-a="sleepgoal"][data-d="0.25"]'); await S.waitFn(() => /7\.75|7 h 45|7:45/.test(document.getElementById('sleepGoalVal').textContent));
    await S.step('sleep-goal-up');
    await S.tap('[data-a="sleepgoal"][data-d="-0.25"]'); await S.waitFn(() => /7\.5|7 h 30|7:30/.test(document.getElementById('sleepGoalVal').textContent));
    await S.tap('[data-a="sleepgoal"][data-d="-0.25"]'); await S.waitFn(() => /7\.25|7 h 15|7:15/.test(document.getElementById('sleepGoalVal').textContent));
    await S.step('sleep-goal-down');

    /* coach */
    await S.tap('[data-a="coach-style"][data-v="balanced"]'); await toastIs(S, 'Coach style: Balanced.');
    await S.step('coach-style-balanced');
    await toastGone(S);
    await S.tap('[data-a="coach-style"][data-v="gentle"]'); await toastIs(S, 'Coach style: Gentle.');
    await S.step('coach-style-gentle');
    await toastGone(S);
    await S.tap('[data-a="tips-set"][data-v="more"]'); await toastIs(S, 'Coach tips: More.');
    await S.step('coach-tips-more');
    await toastGone(S);
    await S.tap('[data-a="tips-set"][data-v="off"]'); await toastIs(S, 'Coach tips: Off.');
    await S.step('coach-tips-off');
    await toastGone(S);

    /* passcode: the set-up sheet opens and is closed again without a code */
    await S.tap('[data-a="lock-kind"][data-v="4"]'); await S.waitFor('#ov:not([hidden]) .ov');
    await S.step('passcode-sheet');
    await S.tap('#ov [data-a="ov-close"]'); await ovClosed(S);

    /* tab bar position (kept on this phone) */
    await S.tap('[data-a="tabpos"][data-v="top"]'); await S.waitFor('html.tabtop [data-a="tabpos"][data-v="top"][aria-pressed="true"]');
    await S.step('tab-bar-top');
    await S.tap('[data-a="tabpos"][data-v="bottom"]'); await S.waitFor('html:not(.tabtop) [data-a="tabpos"][data-v="bottom"][aria-pressed="true"]');
    await S.step('tab-bar-bottom');

    /* daily targets: body numbers */
    await show(S, '#bodyCard h3');
    await S.step('targets-card');
    await S.tap('#bodyCard [data-a="form-set"][data-k="sex"][data-v="f"]'); await pressed(S, '#bodyCard [data-a="form-set"][data-v="f"]');
    await S.step('targets-sex-female-unsaved');
    await S.tap('#bodyCard [data-a="form-set"][data-k="sex"][data-v="m"]'); await pressed(S, '#bodyCard [data-a="form-set"][data-v="m"]');
    await S.fill('#bodyCard input[data-k="age"]', '12');
    await S.tap('[data-a="body-save"]'); await toastIs(S, 'The estimate is for adults');
    await S.step('targets-age-refused');
    await toastGone(S);
    await S.fill('#bodyCard input[data-k="age"]', '35');
    await S.fill('#bodyCard input[data-k="lb"]', '186');
    await S.fill('#bodyCard input[data-k="ft"]', '5');
    await S.fill('#bodyCard input[data-k="inch"]', '11');
    await S.loc('#bodyCard select[data-k="activity"]').selectOption('mod');
    await S.loc('#bodyCard select[data-k="pace"]').selectOption('lose05');
    await show(S, '[data-a="body-save"]');
    await S.step('targets-edited');
    await S.tap('[data-a="body-save"]'); await toastIs(S, 'Targets set:'); await S.waitFor('#lockedTargets.banner');
    await S.step('targets-saved');
    await toastGone(S);
    await show(S, '#bodyCard h3');
    await S.step('targets-next-monday');

    /* the doctor's numbers replace the estimate */
    await S.fill('#bodyCard input[data-k="dkcal"]', '7000');
    await S.tap('[data-a="body-save"]'); await toastIs(S, 'Doctor\'s calories: 800 to 6,000');
    await S.step('doctor-calories-refused');
    await toastGone(S);
    await S.fill('#bodyCard input[data-k="dkcal"]', '2200');
    await S.fill('#bodyCard input[data-k="dwater"]', '96');
    await S.fill('#bodyCard input[data-k="dprotein"]', '150');
    await S.tap('[data-a="body-save"]'); await toastIs(S, 'Targets set: 2,200 calories and 96 oz'); await S.waitFor('#bodyCard .chip.good');
    await S.step('doctor-saved');
    await toastGone(S);
    await show(S, '#bodyCard h3');
    await S.step('targets-from-doctor');
    await S.fill('#bodyCard input[data-k="dkcal"]', '');
    await S.fill('#bodyCard input[data-k="dwater"]', '');
    await S.fill('#bodyCard input[data-k="dprotein"]', '');
    await S.tap('[data-a="body-save"]'); await toastIs(S, 'Targets set:');
    await S.step('doctor-cleared');
    await toastGone(S);

    /* weigh-ins */
    await show(S, '[data-a="weigh-save"]');
    await S.step('weigh-ins-card');
    await S.fill('input[data-form="weigh"]', '40');
    await S.tap('[data-a="weigh-save"]'); await toastIs(S, 'Enter a weight from 60 to 700 lb.');
    await S.step('weigh-in-refused');
    await toastGone(S);
    await S.fill('input[data-form="weigh"]', '184.5');
    await S.tap('[data-a="weigh-save"]'); await toastIs(S, 'Weigh-in logged: 184.5 lb.');
    await S.step('weigh-in-logged');
    await toastGone(S);

    /* Apple Health */
    await show(S, '#healthCard');
    await S.tap('#healthCard summary'); await S.waitFor('#healthCard details[open]');
    await show(S, '#healthCard summary');
    await S.step('health-shortcut-steps');
    await show(S, '#healthCard details > div > :last-child');
    await S.step('health-shortcut-steps-end');
    await S.tap('#healthCard summary'); await S.waitFn(() => !document.querySelector('#healthCard details').open);
    await S.tap('#healthCard [data-a="health"]'); await S.waitFor('#ov:not([hidden]) .ov');
    await S.step('health-import-sheet');
    await S.tap('#ov [data-a="ov-close"], #ovBack'); await ovClosed(S);

    /* reminders */
    await show(S, '#remCard');
    await S.step('reminders-card');
    await S.fill('#remCard input[data-k="morning"]', '05:45');
    await S.fill('#remCard input[data-k="water"]', '15:15');
    await S.tap('[data-a="rem-save"]'); await toastIs(S, 'Steps updated: 5:45 AM on weekdays, water check at 3:15 PM.');
    await S.step('reminders-saved');
    await toastGone(S);
    await S.tap('#remCard summary'); await S.waitFor('#remCard details[open]');
    await show(S, '#remCard summary');
    await S.step('reminder-steps', { mask: ['#barCheck'] }); // the bar check line reads the window height: 852 or 659 in Chromium, by run
    await show(S, '#remSteps > p');
    await S.step('reminder-steps-end');
    await S.tap('#remCard summary'); await S.waitFn(() => !document.querySelector('#remCard details').open);
    // Version 40: the open steps made the page 508 px wide (fix E7), and Chromium then reports a taller window. Wait until
    // the page is its own width again and the bar check line has caught up, so the next step does not depend on timing.
    await S.waitFn(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && / lift 0$/.test(document.getElementById('barCheck').textContent));

    /* workout style */
    await show(S, '[data-a="plan-set"][data-v="choice"]');
    await S.step('workout-style');
    await S.tap('[data-a="plan-set"][data-v="choice"]'); await toastIs(S, 'Pick-your-own on.'); await S.waitFor('#planLock');
    await S.step('pick-your-own');
    await toastGone(S);
    await S.tab('train'); await S.ff(600);
    await S.step('train-pick-your-own');
    // the app's own scroll back to Me's place is marked for 150 ms on the app's clock: its scroll event lands before the clock moves
    // on, as it does on a phone (at random it came after the fast-forward, and the bar shrank: Version 41 lab fix)
    await S.tab('me'); await S.waitFn(() => Math.abs((window.__labScrollAt || 0) - window.scrollY) <= 1); await S.ff(600);
    await S.step('me-top-pick-your-own');
    await show(S, '[data-a="plan-set"][data-v="program"]');
    await S.tap('[data-a="plan-set"][data-v="program"]'); await toastIs(S, 'Lifting program on.'); await S.waitFn(() => !document.getElementById('planLock'));
    await S.step('lifting-program-again');
    await toastGone(S);
    await S.step('two-phones-one-log');
  }
};
