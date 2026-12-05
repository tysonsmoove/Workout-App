// A week in the life: Tyson and Jacquie on two phones, one account, Mon Dec 7 to Sun Dec 13, 2026, and the turn into
// the next week. Both pages stay open the whole week; each morning the phone comes back from the background on the
// next day (S.away), the way the app is really used.
//   Mon  Tyson: a lift from the Workout Preview, every set logged live, saved; water; a food by search.
//        Jacquie: an easy walk, water, one message to the coach. Tyson sees her walk and cheers it.
//   Tue  Tyson: check-in "tired", Log It (minutes typed); water; yesterday's lunch copied. Jacquie: not today (rest), water, Compete.
//   Wed  Tyson: a planned lift, two sets, 12 minutes in another app mid-workout, one more set, Finish, Save; water; a food.
//        Jacquie: chair yoga, a food by search.
//   Thu  Tyson: one message to the coach (the stand-in runs a look_up), water, Compete. Jacquie: her look on Me (preset, font, backdrop), a walk.
//   Fri  Tyson: a planned lift, the warm-up skipped, every set, saved; water. Jacquie: check-in "low", Log It; water; Compete.
//   Sat  Tyson: not going today, a food, water, Compete. Jacquie: a walk, a food.
//   Sun  Jacquie: a walk in the afternoon, Compete. Tyson: water at 11:53 p.m., Compete, then the clock runs past midnight
//        with the page in front (Mon Dec 14: the new week). Jacquie opens on Monday morning. Both phones come back on
//        Wed Dec 16, when last week is final (Version 40 keeps it provisional until then, see 17-midnight-week.js).
//
// The clock: stopped after boot and after every day turn (page.clock.pauseAt at a fixed time); in between it moves
// only by fixed amounts (go, toastOff), so ids, time stamps and toasts are the same on every run.
// Helpers are copied from 16-jacquie-day.js (two phones, writes drained) and 07-live-full.js (the live workout).

module.exports = {
  name: '20-week',
  timeout: 600,
  async run(L) {
    const K = L.K, MON = '2026-12-07', D = n => K.plus(MON, n), TUE = D(1), WED = D(2), FRI = D(4);
    const plan = d => ({ v: 1, date: d, plan: 'lift', at: K.at(d, '11:00').toISOString() });
    // an empty current week; Tyson has planned his three lifts (the plan sheet's "Lift")
    const W = L.world(K.seed({ thisWeek: false, docs: {
      ['profiles/tyson/plans/' + MON]: plan(MON), ['profiles/tyson/plans/' + WED]: plan(WED), ['profiles/tyson/plans/' + FRI]: plan(FRI)
    } }));

    /* ---- helpers ---- */
    const nap = ms => new Promise(r => setTimeout(r, ms));
    let pend = 0; const set0 = W.set, del0 = W.del;
    W.set = async (...a) => { pend++; try { return await set0(...a); } finally { pend--; } };
    W.del = async (...a) => { pend++; try { return await del0(...a); } finally { pend--; } };
    const drain = async P => { for (let ok = 0; ok < 2;) { await P.wait(35); ok = pend ? 0 : ok + 1; } };  // every write that has started has landed
    const go = async (P, ms) => { await drain(P); await P.ff(ms || 400); await drain(P); };              // after a tap: writes land, timers run
    // the account is still: no write on its way and no new one for half a second of real time (the clock does not move)
    const calm = async () => { let n = -1, t = Date.now(); for (;;) { const m = W.writes.length; if (pend || m !== n) { n = m; t = Date.now(); } else if (Date.now() - t >= 500) return; await nap(50); } };
    // Node-side wait on the account itself
    const until = async (fn, what) => { const end = Date.now() + 15000; for (;;) { if (fn()) return; if (Date.now() > end) throw new Error('20-week: timed out waiting for ' + what); await nap(40); } };
    // two phones in one browser: the one that is touched comes to the front first (a page in the back draws no frames in WebKit, and a tap waits for one)
    let front = null; const toFront = async P => { if (front !== P) { front = P; await P.page.bringToFront(); } };
    const tap = async (P, sel) => { await toFront(P); await P.tap(sel); await go(P); };
    const fill = async (P, sel, v) => { await toFront(P); await P.fill(sel, v); };
    const tabTo = async (P, t) => { await toFront(P); await P.tab(t); await go(P, 600); };
    const toastOn = (P, re) => P.waitFn(s => { const t = document.getElementById('toast'); return !!t && !t.hidden && new RegExp(s).test(t.textContent); }, re);
    const toastOff = async P => { await go(P, 9000); await P.waitFn(() => { const t = document.getElementById('toast'); return !t || t.hidden; }, null, { timeout: 3000 }).catch(() => {}); }; // a toast that stays (late Sunday) is recorded as it is
    const noOv = P => P.waitFn(() => !window.MorningLaps.state.ov && document.getElementById('ov').hidden);
    const sees = (P, sel, re) => P.waitFn(([s, r]) => { const e = document.querySelector(s); return !!e && new RegExp(r).test(e.textContent); }, [sel, re]);
    const nowOf = P => P.M(() => Date.now());
    const dayLine = (P, text) => P.waitFn(t => { const x = document.getElementById('todayLine').textContent; return x === t || x.indexOf(t + ' ') === 0; }, text);
    // boot only (the clock still runs there): the account has stopped writing
    const quiet = async P => { let last = -1, same = 0; for (let k = 0; k < 80 && same < 3; k++) { await P.ff(400); await P.wait(60); const n = W.writes.length + pend; same = n === last ? same + 1 : 0; last = n; } };
    // the cards that greet a phone (last week's result, badges): recorded when a label is given, closed with their own buttons
    const greet = async (P, label) => { for (let n = 1; n < 9 && await P.M(() => !!window.MorningLaps.state.ov); n++) { if (label) await P.step(label + '-' + n); await P.tap('#ov:not([hidden]) [data-a="ov-close"]'); await P.ff(600); await P.wait(150); await calm(); } };
    const boot = async (P, at) => { await quiet(P); await greet(P, ''); await quiet(P); await P.page.clock.pauseAt(at); await P.wait(60); };
    // a badge, a lead change or a week's result that a log earns (on either phone): recorded, then closed
    const cards = async (P, label) => { await go(P, 600); for (let n = 1; n < 6 && await P.M(() => { const o = window.MorningLaps.state.ov; return !!o && ['badge', 'lead', 'weekwin'].includes(o.type); }); n++) { await P.step(label + '-card-' + n); await tap(P, '#ov:not([hidden]) [data-a="ov-close"]'); await go(P, 600); } };
    // this phone is picked up: whatever the other phone's logs put on it is closed first
    const pick = async (P, label) => { await toFront(P); await cards(P, label + '-news'); };
    // the phone was in another app until `iso` (a later day): the app moves to that day when it comes back. Then the
    // clock is set three minutes on, so every toast of the return has gone.
    const turn = async (P, iso, dayText, label) => {
      await toFront(P); await drain(P);
      await P.away(Date.parse(iso) - (await nowOf(P)));
      await dayLine(P, dayText);
      await calm(); await P.ff(1500); await calm(); await P.ff(6000); await calm();
      await greet(P, label); await calm();
      await P.page.clock.pauseAt(new Date(Date.parse(iso) + 180000)); await P.wait(60); await calm();
    };

    // --- the live workout (07-live-full.js) ---
    const wmOpen = P => P.waitFn(() => !!window.MorningLaps.wmState() && !document.getElementById('wm').hidden);
    const wm = P => P.M(() => { const w = window.MorningLaps.wmState(); return w ? { view: w.view, i: w.i } : null; });
    const view = (P, v) => P.waitFn(x => { const w = window.MorningLaps.wmState(); return !!w && w.view === x; }, v);
    const wmCalm = P => P.waitFn(() => !document.querySelector('#wm .cardin-r, #wm .cardin-l, #wm .restin, #wm .wm-ghost'), null, { timeout: 3000 }).catch(() => {});
    const wstep = async (P, label) => { await wmCalm(P); return P.step(label); };
    // Log Set: the tap, then whatever the app shows next (the rest screen, the next exercise, or "All sets logged")
    const logSet = async P => {
      const before = await P.M(() => document.querySelectorAll('#wm .wm-pip.on').length + '|' + window.MorningLaps.wmState().i + '|' + window.MorningLaps.wmState().view);
      await toFront(P); await P.tap('#wmLog');
      await P.waitFn(b => { const w = window.MorningLaps.wmState(); return !!w && (document.querySelectorAll('#wm .wm-pip.on').length + '|' + w.i + '|' + w.view) !== b; }, before);
      await go(P);
    };
    const skipRest = async P => { if ((await wm(P)).view === 'rest') { await tap(P, '#wmRestSkip'); await view(P, 'main'); } };
    // every set of every lift, as suggested, each rest skipped; ends on the last lift's "All sets logged"
    const liftAll = async (P, label) => {
      let shown = false;
      for (let k = 0; k < 60; k++) {
        if (await P.has('#wm #wmDone')) return;
        if (!(await P.has('#wm #wmLog'))) throw new Error('20-week ' + label + ': no Log Set button and not done, after ' + k + ' sets: ' + JSON.stringify(await wm(P)));
        await logSet(P);
        if (!shown && (await wm(P)).view === 'rest') { shown = true; await go(P, 1600); await wstep(P, label + '-first-rest'); }
        await skipRest(P);
      }
      throw new Error('20-week ' + label + ': 60 sets logged and the workout is not done');
    };
    const finishSave = async (P, label) => {
      await tap(P, '#wmFinish'); await view(P, 'finish'); await go(P, 1600);
      await wstep(P, label + '-finish');
      await tap(P, '#wmSave'); await P.waitFor('#wmDoneBtn'); await go(P, 1600);
      await wstep(P, label + '-saved');
      await tap(P, '#wmDoneBtn'); await P.waitFn(() => !window.MorningLaps.wmState()); await go(P, 2600); await cards(P, label);
      await P.step(label + '-train-after');
      await toastOff(P);
    };

    // --- Fuel ---
    const water = async (P, oz, label) => {
      const was = await P.M(() => document.getElementById('waterNow').textContent);
      await tap(P, '#main [data-a="water"][data-oz="' + oz + '"]');
      await P.waitFn(t => document.getElementById('waterNow').textContent !== t, was); await cards(P, label);
      await P.step(label); await toastOff(P);
    };
    const food = async (P, meal, q, label) => {
      await tap(P, '#main [data-a="food-add"][data-meal="' + meal + '"]'); await P.waitFor('#foodQ');
      await fill(P, '#foodQ', q); await go(P, 800); await P.waitFor('#foodRes button');
      await P.step(label + '-search');
      await tap(P, '#foodRes [data-a="food-pick"][data-i="0"]'); await P.waitFor('#ov #foodAdd');
      await tap(P, '#foodAdd'); await toastOn(P, 'Added to'); await cards(P, label);
      await P.step(label + '-added'); await toastOff(P);
    };
    // --- Train: an activity from Add to Today; the check-in ---
    const activity = async (P, key, label) => {
      await tap(P, '#addBtn'); await P.waitFor('#addGrid');
      await tap(P, '#addMore'); await P.waitFor('#ov [data-a="act"][data-k="' + key + '"]');
      await tap(P, '#ov [data-a="act"][data-k="' + key + '"]'); await P.waitFor('#actLog');
      await tap(P, '#ov [data-a="act-feel"][data-v="good"]'); await P.waitFor('#ov [data-a="act-feel"][data-v="good"].on');
      await P.step(label + '-sheet');
      await tap(P, '#actLog'); await toastOn(P, 'logged'); await cards(P, label);
      await P.step(label + '-logged'); await toastOff(P);
    };
    const checkin = async (P, v, label) => { await tap(P, '#main [data-a="ci-pick"][data-v="' + v + '"]'); await P.waitFor('#ciPreview'); await P.step(label); };
    // "Log It" from the check-in: minutes typed, Save (WebKit can swallow the first tap after a field: tapped again if the sheet is still up)
    const logIt = async (P, minutes, label) => {
      await tap(P, '#ciLog'); await P.waitFor('#cilogSave');
      await fill(P, '#cilogMin0', minutes);
      await P.step(label + '-sheet');
      await tap(P, '#ov h2');
      await tap(P, '#cilogSave'); await go(P, 300);
      if (await P.M(() => (window.MorningLaps.state.ov || {}).type === 'cilog')) { await tap(P, '#cilogSave'); await go(P, 300); }
      await cards(P, label); await noOv(P);
      await P.step(label + '-logged'); await toastOff(P);
    };
    const restDay = async (P, label) => { await checkin(P, 'rest', label); await tap(P, '#ciRestOk'); await P.waitFn(() => !document.getElementById('ciPreview')); await P.step(label + '-got-it'); };
    // --- Coach: one message, the stand-in's script and answer ---
    const say = async (P, text, script, reply, re, label) => {
      await tabTo(P, 'coach');
      await P.M(([s, r]) => { window.__chatScript = s; window.__chatText = r; }, [script, reply]);
      const n = await P.M(() => (window.__chatAsked || []).length);
      await fill(P, '#chatText', text);
      await P.step(label + '-typed');
      // the keyboard goes away first: with the box focused, Send keeps the focus and Playwright's WebKit then drops the click (see 16-jacquie-day.js)
      await tap(P, '#coachSeg [data-a="coach-seg"][data-v="me"]'); await P.waitFn(() => document.activeElement.id !== 'chatText');
      await tap(P, '#chatSend'); await P.waitFn(k => (window.__chatAsked || []).length > k, n); await go(P, 1500);
      await P.waitFn(r => new RegExp(r).test(document.getElementById('main').textContent), re);
      await P.step(label + '-answered');
    };
    const compete = async (P, label) => { await tabTo(P, 'compete'); await P.step(label); };

    /* ---- Monday Dec 7, 1:03 p.m. ---- */
    const S = await L.open(W, { who: 'tyson', time: K.at(MON, '18:00') });
    await boot(S, K.at(MON, '18:03'));
    const J = await L.open(W, { who: 'jacquie', time: K.at(MON, '18:00') });
    await boot(J, K.at(MON, '18:03'));

    await pick(S, 'mon-tyson');
    await S.step('mon-tyson-train-lift-planned');
    await tap(S, '#planRowTitle'); await S.waitFor('#pvSheet');
    await S.step('mon-preview');
    await tap(S, '#pvStart'); await wmOpen(S); await go(S, 1600);
    await wstep(S, 'mon-warm-up');
    await tap(S, '#wmWarmLog'); await S.waitFn(() => window.MorningLaps.wmState().i === 0); await go(S, 1600);
    await wstep(S, 'mon-lift-1');
    await liftAll(S, 'mon-lift');
    await wstep(S, 'mon-all-sets-logged');
    await finishSave(S, 'mon-lift');
    await tabTo(S, 'fuel');
    await S.step('mon-tyson-fuel');
    await water(S, '16.9', 'mon-tyson-water-bottle');
    await food(S, 'l', 'banana', 'mon-tyson-banana');
    await tabTo(S, 'train');

    await pick(J, 'mon-jacquie');
    await J.step('mon-jacquie-train');
    await activity(J, 'walkeasy', 'mon-jacquie-walk');
    await tabTo(J, 'fuel');
    await water(J, '8', 'mon-jacquie-water-8');
    await say(J, 'Walked 20 minutes today. Is that enough for a Monday?', [],
      'Yes, Jacquie. A 20 minute easy walk is a good Monday. If you feel like more tomorrow, add five minutes. No need to push.\nMEMORY: Jacquie walked 20 minutes on Dec 7.',
      'No need to push', 'mon-jacquie-coach');
    await tabTo(J, 'train');

    await pick(S, 'mon-tyson-later');
    await sees(S, '#main .othertoday', 'Easy walk');
    await S.step('mon-tyson-sees-her-walk');
    await tap(S, '#main .othertoday .orow:has-text("Easy walk") [data-a="cheer"]'); await toastOn(S, 'Cheer sent to Jacquie');
    await S.step('mon-tyson-cheers-her-walk');
    await toastOff(S);

    /* ---- Tuesday Dec 8 ---- */
    await turn(S, TUE + 'T18:00:00Z', 'Tue Dec 8', 'tue-tyson-news');
    await tabTo(S, 'train');
    await S.step('tue-tyson-train');
    await checkin(S, 'tired', 'tue-tyson-checkin-tired');
    await logIt(S, '25', 'tue-tyson-cardio');
    await tabTo(S, 'fuel');
    await water(S, '24', 'tue-tyson-water-24');
    await tap(S, '#main [data-a="meal-copy"][data-meal="l"]');
    await until(() => ((W.store['profiles/tyson/food/' + TUE] || {}).items || []).length > 0, "yesterday's lunch copied to Tuesday");
    await cards(S, 'tue-tyson-copy');
    await S.step('tue-tyson-lunch-copied-from-monday');
    await toastOff(S);

    await turn(J, TUE + 'T18:00:00Z', 'Tue Dec 8', 'tue-jacquie-news');
    await tabTo(J, 'train');
    await restDay(J, 'tue-jacquie-not-today');
    await tabTo(J, 'fuel');
    await water(J, '12', 'tue-jacquie-water-12');
    await compete(J, 'tue-jacquie-compete');

    /* ---- Wednesday Dec 9: 12 minutes in another app in the middle of the lift ---- */
    await turn(S, WED + 'T18:00:00Z', 'Wed Dec 9', 'wed-tyson-news');
    await tabTo(S, 'train');
    await S.step('wed-tyson-train-lift-planned');
    await tap(S, '#planStart'); await wmOpen(S); await go(S, 1600);
    await tap(S, '#wmWarmLog'); await S.waitFn(() => window.MorningLaps.wmState().i === 0); await go(S, 1600);
    await logSet(S); await skipRest(S); await logSet(S); await skipRest(S); await go(S, 1600);
    await wstep(S, 'wed-two-sets-logged');
    await S.away(12 * 60000); await drain(S);
    await wstep(S, 'wed-back-after-12-minutes');
    await tap(S, '#wm [data-a="wm-r"][data-d="1"]'); await tap(S, '#wm [data-a="wm-r"][data-d="-1"]');
    await logSet(S); await skipRest(S); await go(S, 1600);
    await wstep(S, 'wed-set-logged-after-away');
    await finishSave(S, 'wed-lift');
    await tabTo(S, 'fuel');
    await water(S, '16.9', 'wed-tyson-water-bottle');
    await food(S, 'l', 'chicken', 'wed-tyson-chicken');

    await turn(J, WED + 'T18:00:00Z', 'Wed Dec 9', 'wed-jacquie-news');
    await tabTo(J, 'train');
    await activity(J, 'chairyoga', 'wed-jacquie-chair-yoga');
    await tabTo(J, 'fuel');
    await food(J, 'l', 'banana', 'wed-jacquie-banana');

    /* ---- Thursday Dec 10 ---- */
    await turn(S, D(3) + 'T18:00:00Z', 'Thu Dec 10', 'thu-tyson-news');
    await say(S, 'How is my week going?', [{ tool: 'look_up', args: { what: 'weeks', weeks: 2 } }],
      'Two lifts and a cardio day so far, Tyson. One more lift on Friday locks the week.\nMEMORY: Tyson asked how the week is going on Dec 10.',
      'locks the week', 'thu-tyson-coach');
    await tabTo(S, 'fuel');
    await water(S, '32', 'thu-tyson-water-32');
    await compete(S, 'thu-tyson-compete');

    await turn(J, D(3) + 'T18:00:00Z', 'Thu Dec 10', 'thu-jacquie-news');
    await tabTo(J, 'me');
    await J.step('thu-jacquie-me');
    await tap(J, '#lookCard [data-a="skin-preset"][data-v="lilac"]'); await J.waitFor('#lookCard [data-a="skin-preset"][data-v="lilac"].on');
    await J.settle();
    await J.step('thu-jacquie-look-lilac');
    await tap(J, '#lookCard [data-a="skin-set"][data-k="font"][data-v="soft"]'); await go(J, 500);
    await J.settle(); // the web font is in before the next tap
    await tap(J, '#lookCard [data-a="skin-set"][data-k="backdrop"][data-v="dots"]'); await go(J, 500);
    await J.settle();
    await J.step('thu-jacquie-look-soft-headings-dots');
    await tabTo(J, 'train');
    await activity(J, 'walkeasy', 'thu-jacquie-walk');
    await S.step('thu-tyson-phone-keeps-his-own-look');

    /* ---- Friday Dec 11 ---- */
    await turn(S, FRI + 'T18:00:00Z', 'Fri Dec 11', 'fri-tyson-news');
    await tabTo(S, 'train');
    await S.step('fri-tyson-train-lift-planned');
    await tap(S, '#planStart'); await wmOpen(S); await go(S, 1600);
    await tap(S, '#wm .wm-nav [data-a="wm-next"]'); await S.waitFn(() => window.MorningLaps.wmState().i === 0); await go(S, 1600);
    await wstep(S, 'fri-warm-up-skipped-lift-1');
    await liftAll(S, 'fri-lift');
    await finishSave(S, 'fri-lift');
    await tabTo(S, 'fuel');
    await water(S, '24', 'fri-tyson-water-24');

    await turn(J, FRI + 'T18:00:00Z', 'Fri Dec 11', 'fri-jacquie-news');
    await tabTo(J, 'train');
    await checkin(J, 'low', 'fri-jacquie-checkin-low-energy');
    await logIt(J, '12', 'fri-jacquie-checkin');
    await tabTo(J, 'fuel');
    await water(J, '16.9', 'fri-jacquie-water-bottle');
    await compete(J, 'fri-jacquie-compete');

    /* ---- Saturday Dec 12 ---- */
    await turn(S, D(5) + 'T18:00:00Z', 'Sat Dec 12', 'sat-tyson-news');
    await tabTo(S, 'train');
    await restDay(S, 'sat-tyson-not-going-today');
    await tabTo(S, 'fuel');
    await food(S, 'l', 'banana', 'sat-tyson-banana');
    await water(S, '12', 'sat-tyson-water-12');
    await compete(S, 'sat-tyson-compete');

    await turn(J, D(5) + 'T18:00:00Z', 'Sat Dec 12', 'sat-jacquie-news');
    await tabTo(J, 'train');
    await activity(J, 'walkeasy', 'sat-jacquie-walk');
    await tabTo(J, 'fuel');
    await food(J, 'l', 'chicken', 'sat-jacquie-chicken');

    /* ---- Sunday Dec 13, and the turn of the week ---- */
    await turn(J, D(6) + 'T19:00:00Z', 'Sun Dec 13', 'sun-jacquie-news');
    await tabTo(J, 'train');
    await activity(J, 'walkeasy', 'sun-jacquie-walk');
    await compete(J, 'sun-jacquie-compete');

    await turn(S, '2026-12-14T04:50:00Z', 'Sun Dec 13', 'sun-tyson-news'); // 11:50 p.m. on Sunday; the clock stops at 11:53
    await tabTo(S, 'fuel');
    await water(S, '8', 'sun-tyson-late-water');
    await compete(S, 'sun-tyson-compete-before-midnight');
    // midnight with the page in front: the app's one-minute timer notices the new day and starts the new week
    await toFront(S); await drain(S);
    await S.ff(Date.parse('2026-12-14T05:01:00Z') - (await nowOf(S))); await S.ff(100);
    await dayLine(S, 'Mon Dec 14'); await calm();
    await greet(S, 'mon14-tyson-news'); // Version 40 shows no sheet here: last week stays provisional until Wednesday (a toast says so)
    await S.step('mon14-tyson-compete-new-week');
    await toastOff(S); await calm();
    await tabTo(S, 'train');
    await S.step('mon14-tyson-train-new-week-strip');

    await turn(J, '2026-12-14T12:00:00Z', 'Mon Dec 14', 'mon14-jacquie-news'); // 7 a.m. on Monday
    await tabTo(J, 'train');
    await J.step('mon14-jacquie-train-new-week');
    await compete(J, 'mon14-jacquie-compete-last-week-provisional');

    // Wednesday Dec 16: late entries are in, last week is final. The result sheets are recorded by turn (wed16-…-final-1, -2)
    await turn(S, '2026-12-16T05:01:00Z', 'Wed Dec 16', 'wed16-tyson-final');
    await S.step('wed16-tyson-train');
    await compete(S, 'wed16-tyson-compete-last-week-final');
    await turn(J, '2026-12-16T12:00:00Z', 'Wed Dec 16', 'wed16-jacquie-final');
    await compete(J, 'wed16-jacquie-compete-last-week-final');

    // the week on the account: nothing the two of them logged is missing (thrown, so a lost day cannot pass as a recording)
    const need = [
      ['sessions/' + MON, 'Tyson Monday lift'], ['sessions/' + TUE, 'Tyson Tuesday cardio'], ['sessions/' + WED, 'Tyson Wednesday lift'], ['sessions/' + FRI, 'Tyson Friday lift'],
      ['profiles/jacquie/sessions/' + MON, 'Jacquie Monday walk'], ['profiles/jacquie/sessions/' + WED, 'Jacquie Wednesday chair yoga'], ['profiles/jacquie/sessions/' + D(3), 'Jacquie Thursday walk'],
      ['profiles/jacquie/sessions/' + FRI, 'Jacquie Friday check-in'], ['profiles/jacquie/sessions/' + D(5), 'Jacquie Saturday walk'], ['profiles/jacquie/sessions/' + D(6), 'Jacquie Sunday walk'],
      ['profiles/tyson/food/' + MON, 'Tyson Monday food'], ['profiles/tyson/food/' + D(6), 'Tyson Sunday late water'], ['profiles/jacquie/food/' + MON, 'Jacquie Monday water']
    ].filter(x => !(x[0] in W.store)).map(x => x[1] + ' (' + x[0] + ')');
    if (need.length) throw new Error('20-week: missing on the account at the end of the week: ' + need.join('; '));
  }
};
