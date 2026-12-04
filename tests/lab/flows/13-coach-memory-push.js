// The coach's memory, the daily push and tone. One account, held clock, days moved with S.ff:
//   Wednesday  Tyson missed Tuesday's planned lift: the hello carries the push (tough love, earned). His first message
//              runs the one-time memory catch-up (his profile has no coachMemCaught) and saves notes; "What the coach
//              knows" (the book button): edit a note, delete a note, the Clear all question; the Memory updated sheet
//              and its Undo; the coach style in Me (Gentle, then back to Tough love).
//              Jacquie, same day, same situation (her Tuesday plan missed too): her hello and a reply in her gentle
//              style, and her coach style card.
//   Thursday   he trained on Wednesday: a hello with no push (not earned).
//   Friday     the coach planned rest: the rest-day hello; "I'm sore" checks him in as sore.
//   Sunday     6 p.m.: the Coach note for the week ahead (written on a tap, then "Use this plan"), and the coach's take
//              on a past day (Train, Wednesday's recap, "Coach's take").
// Send is a mouse click, as in 12-coach-chat (Playwright's WebKit drops a touch tap's click when pointerdown is cancelled).

function track(W) {
  if (W.__pend) return W.__pend;
  const st = { pend: 0 }, set0 = W.set, del0 = W.del;
  W.set = async (...a) => { st.pend++; try { return await set0(...a); } finally { st.pend--; } };
  W.del = async (...a) => { st.pend++; try { return await del0(...a); } finally { st.pend--; } };
  return (W.__pend = st);
}
function tools(S, W) {
  const pend = track(W), T = {};
  S.volatile.push('#tabs'); // the tab bar may or may not shrink when the chat scrolls itself to its end (see 12-coach-chat)
  T.drain = async () => { for (let ok = 0; ok < 2;) { await S.wait(35); ok = pend.pend ? 0 : ok + 1; } };
  T.ff = async ms => { await S.wait(60); await S.ff(ms); await T.drain(); };
  T.quiet = async () => { let last = -1, same = 0; for (let k = 0; k < 60 && same < 3; k++) { await S.ff(400); await S.wait(40); const n = W.writes.length + pend.pend; same = n === last ? same + 1 : 0; last = n; } };
  T.greetings = async () => { for (let k = 0; k < 8 && await S.M(() => !!window.MorningLaps.state.ov); k++) { await S.tap('#ov:not([hidden]) [data-a="ov-close"]'); await S.ff(600); await S.wait(150); } };
  T.pause = async at => { await S.page.clock.pauseAt(at); await S.wait(60); };
  T.boot = async at => { await T.quiet(); await T.greetings(); await T.quiet(); await T.pause(at); };
  T.tap = async (sel, ms) => { await S.tap(sel); await T.ff(ms == null ? 400 : ms); };
  // move the held clock to a time of day (UTC), then let the page notice the new day and close what greets it
  T.to = async at => { const now = await S.M(() => Date.now()); if (+at <= now) throw new Error('the clock is already past ' + at.toISOString()); await T.ff(+at - now); await T.ff(61000); await T.greetings(); await T.ff(1000); };
  T.mock = (script, reply) => S.M(([s, r]) => { window.__chatScript = s; window.__chatText = r; window.__chatHold = true; }, [script || [], reply]);
  T.answer = async () => { await S.waitFor('#chatTyping'); await S.ff(1000); await S.M(() => window.__chatRelease && window.__chatRelease()); await S.waitFn(() => !document.querySelector('#chatTyping')); await T.ff(1600); };
  T.say = async (text, script, reply) => {
    await T.ff(5000); await T.mock(script, reply);
    const n = await S.M(() => (window.__chatAsked || []).length); await S.fill('#chatText', text); await S.loc('#chatSend').click();
    await S.waitFn(k => (window.__chatAsked || []).length > k, n); await T.answer();
  };
  T.ovGone = () => S.waitFn(() => !window.MorningLaps.state.ov);
  return T;
}

module.exports = {
  name: '13-coach-memory-push',
  timeout: 300,
  async run(L) {
    const K = L.K, WED = K.WED, TUE = K.plus(WED, -1), THU = K.plus(WED, 1), FRI = K.plus(WED, 2), SUN = K.plus(WED, 4), T0 = +K.at(WED, '19:30');
    const W = L.world(K.seed({
      thisWeek: false, // nothing logged this week
      tProfile: { coachMemCaught: undefined }, // the one-time memory catch-up has not run for him
      docs: {
        ['profiles/tyson/plans/' + TUE]: { v: 1, date: TUE, plan: 'lift', at: '2026-12-07T23:00:00.000Z' }, // planned, and it did not happen
        ['profiles/jacquie/plans/' + TUE]: { v: 1, date: TUE, plan: 'cardio', at: '2026-12-07T23:00:00.000Z' },
        // what he told the coach before the memory existed
        'profiles/tyson/chat/c0': { v: 1, role: 'me', text: 'My left knee has been sore since Dec 2, so no lunges please. I lift after work on Wednesdays.', at: '2026-12-04T23:00:00.000Z' },
        'profiles/tyson/chat/c1': { v: 1, role: 'coach', text: 'Got it. We will keep the knee happy.', at: '2026-12-04T23:00:05.000Z', memory: 'Tyson has a sore left knee.' }
      }
    }));
    const S = await L.open(W, { who: 'tyson', time: new Date(T0) });
    const T = tools(S, W), last = '#chatList .cmsg:last-of-type';
    await T.boot(new Date(T0 + 180000)); // Wednesday 2:33 p.m.

    /* --- Wednesday: the push is earned --- */
    await S.tab('coach'); await T.ff(600);
    await S.step('wed-hello-push-earned');
    await T.tap('#coachPinBtn'); await S.waitFor('#coachToday');
    await S.step('wed-today-card');
    await T.tap('#coachPinBtn'); await S.waitFn(() => !document.querySelector('#coachToday'));
    // his first message: the catch-up reads his earlier messages and saves notes; the reply's MEMORY line is kept with it
    await T.say('Not feeling it today', [{ tool: 'remember', args: { add: ['Left knee sore since Dec 2', 'Doesn\'t like lunges', 'Lifts after work on Wednesdays'] } }],
      'Full Body A is waiting and it will not lift itself. Squats are light today for the knee.\nMEMORY: Tyson skipped Tuesday; left knee sore since Dec 2; no lunges; lifts after work on Wednesdays.');
    await S.step('wed-reply-memory-caught-up');
    await T.tap('.memtag'); await S.waitFor('#memChg');
    await S.step('memory-updated-sheet');
    await T.tap('#ov:not([hidden]) .row [data-a="ov-close"]', 600); await T.ovGone();

    /* --- What the coach knows --- */
    await T.tap('#coachKnowBtn', 600); await S.waitFor('#memList .memrow');
    await S.step('coach-knows-sheet');
    const row = t => '#memList .memrow:has(.memtext:text-is("' + t + '"))';
    await T.tap(row('Doesn\'t like lunges') + ' [data-a="mem-edit"]'); await S.waitFor('#memEd');
    await S.fill('#memEd', 'No lunges or step-ups'); await S.ff(200);
    await S.step('memory-note-editing');
    await T.tap('#memList [data-a="mem-save"]'); await S.waitFor(row('No lunges or step-ups'));
    await S.step('memory-note-edited');
    await T.tap(row('Lifts after work on Wednesdays') + ' [data-a="mem-del"]'); await S.waitFn(() => document.querySelectorAll('#memList .memrow').length === 2);
    await S.step('memory-note-deleted');
    await T.ff(3000);
    await T.tap('#memClear'); await S.waitFor('#memClearAsk');
    await S.step('memory-clear-all-asks');
    await T.tap('[data-a="mem-clear-no"]'); await S.waitFn(() => !document.querySelector('#memClearAsk'));
    await T.tap('#ovBack', 600); await T.ovGone();
    // a second remember, undone from its sheet
    await T.say('Also I skip dairy', [{ tool: 'remember', args: { add: ['Skips dairy'] } }], 'Noted.\nMEMORY: Tyson skips dairy; sore left knee; no lunges.');
    await S.step('wed-reply-remembered');
    await T.tap(last + ' ~ .memtag'); await S.waitFor('#memChg');
    await S.step('memory-update-sheet-second');
    await T.tap('#memUndo'); await T.ovGone(); // Undo puts the note back out and closes the sheet
    await S.step('memory-update-undone');
    await T.ff(3000);

    /* --- the coach style, in Me --- */
    await S.tab('me'); await T.ff(600);
    await S.loc('#coachStyleCard').scrollIntoViewIfNeeded(); await T.ff(300);
    await S.step('me-coach-style-tough');
    await T.tap('[data-a="coach-style"][data-v="gentle"]'); await S.waitFor('[data-a="coach-style"][data-v="gentle"].on');
    await S.step('me-coach-style-gentle');
    await T.ff(3000);
    await T.tap('[data-a="coach-style"][data-v="tough"]'); await S.waitFor('[data-a="coach-style"][data-v="tough"].on');
    await S.step('me-coach-style-tough-again');
    await T.ff(3000);

    /* --- Jacquie, the same Wednesday: gentle --- */
    const J = await L.open(W, { who: 'jacquie', time: new Date(T0) });
    const TJ = tools(J, W);
    await TJ.boot(new Date(T0 + 180000));
    await J.tab('coach'); await TJ.ff(600);
    await J.step('jacquie-wed-hello');
    await TJ.say('Not feeling it today', [], 'That is okay. A ten minute easy walk still counts, if you want it.\nMEMORY: Jacquie was not feeling it on Wednesday.');
    await J.step('jacquie-wed-reply');
    await TJ.tap('#coachPinBtn'); await J.waitFor('#coachToday'); // a tap off the message box: the keyboard goes, the tab bar is back
    await J.step('jacquie-today-card');
    await J.tab('me'); await TJ.ff(600);
    await J.loc('#coachStyleCard').scrollIntoViewIfNeeded(); await TJ.ff(300);
    await J.step('jacquie-me-coach-style');

    /* --- Thursday morning: he trained on Wednesday, so no push --- */
    await W.remote('sessions/' + WED, { v: 2, date: WED, kind: 'cardio', phase: 3, treadmill: { minutes: 25, title: 'Fitness+ run' }, savedAt: WED + 'T23:30:00Z', updatedAt: WED + 'T23:30:00Z' }); // logged that evening on his watch's app
    await S.tab('coach'); await T.ff(600);
    await T.to(K.at(THU, '14:00')); // 9 a.m.
    await S.waitFor('#chatHello');
    await S.step('thu-hello-no-push');

    /* --- Friday: the coach planned rest; then he is sore --- */
    await W.remote('profiles/tyson/plans/' + FRI, { v: 1, date: FRI, plan: 'rest', by: 'coach', at: THU + 'T15:00:00.000Z' });
    await T.to(K.at(FRI, '14:00'));
    await S.waitFor('#chatHello');
    await S.step('fri-hello-rest-day');
    await T.ff(5000); await T.mock([{ tool: 'check_in', args: { feeling: 'sore' } }], 'Rest is the plan, so rest. A short walk if the legs want it.\nMEMORY: Tyson was sore on Friday, a rest day.');
    await S.tap('#chatChips [data-text="I\'m sore"]'); await T.answer();
    await S.step('fri-sore-reply');

    /* --- Sunday 6 p.m.: the Coach note, then the coach's take on Wednesday --- */
    await T.to(K.at(SUN, '23:00'));
    await S.waitFor('#coachNote #noteWrite');
    await S.step('sun-coach-note-waiting');
    await S.M(() => { window.__mealReply = { well: 'Tyson, you got a run in on Wednesday and logged it.', fix: 'No lift days this week. Put the first one on Monday.', ahead: 'Three lifts with a day between them, cardio in the gaps.', plan: { mon: 'lift', tue: 'cardio', wed: 'lift', thu: 'recovery', fri: 'lift', sat: 'cardio', sun: 'rest' } }; });
    await T.tap('#noteWrite', 600); await S.waitFor('#noteLines');
    await S.step('sun-coach-note-written');
    await T.tap('#noteUse', 600); await S.waitFor('#noteFilled'); await T.drain();
    await S.step('sun-coach-note-plan-used');
    await T.ff(4000);
    await S.tab('train'); await T.ff(600);
    await T.tap('#dayStrip .dpill[data-date="' + WED + '"]', 600); await S.waitFor('#recap #recapTakeBtn');
    await S.step('recap-wednesday');
    await S.M(() => { window.__mealReply = { take: 'A 25 minute run on a day you did not feel like it. That is the habit. Next time, add the lift.' }; });
    await T.tap('#recapTakeBtn', 600); await S.waitFor('#recapTake'); await T.drain();
    await S.step('recap-coach-take');
  }
};
