// Time boundaries, for Tyson on the seeded account.
// (a) Midnight with the page open: Wed Dec 9, 23:58. Train and Fuel, a water chip, then the phone is away past
//     midnight and comes back (the app moves "today" forward when it returns to the front): Fuel and Train again, and
//     a second water chip, which must land on Thursday. Version 43 tracks workouts only: the Fuel and water steps are
//     retired (their step numbers are kept), so the phone stays on Train through midnight.
// (b) A week boundary: Sun Dec 13, 23:58. Train and Compete, then the clock runs into Monday with the page in front (the
//     app's one-minute timer notices): the new week's targets are locked, Compete shows last week as provisional. Away
//     and back changes nothing more. Away until Wednesday: last week's final result pops up and is closed with a tap.
// (c) A fresh open on Mon Dec 14, 07:00, on a new account with the same seed: what the load itself writes and shows.

// ---- helpers the kit does not have ----
// The account has stopped writing: no new write for ms of real time (a new phone locks week targets and writes results on load).
const quiet = async (W, ms) => { let n = -1, t = Date.now(); for (;;) { if (W.writes.length !== n) { n = W.writes.length; t = Date.now(); } else if (Date.now() - t >= (ms || 500)) return; await new Promise(r => setTimeout(r, 50)); } };
// This week's targets are locked for both people: the first thing every version writes when a phone opens a week.
// Version 43 no longer keeps food in memory (the food subscriptions are gone): a phone opening a week first reads, by
// document, the food that weeks scored under the earlier rules still count, then writes. On a new phone in the lab that
// read takes most of a second with nothing written, so quiet() alone took it for the account being done. Version 40 to
// 42 lock the week at once, so this returns before quiet() would have.
const weekOf = S => S.M(() => { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
async function locked(S) {
  const ws = await weekOf(S), t = Date.now();
  while (!['tyson', 'jacquie'].every(p => S.W.store['profiles/' + p + '/weekgoals/' + ws])) {
    if (Date.now() - t > 15000) throw new Error('the week of ' + ws + ' was never locked');
    await new Promise(r => setTimeout(r, 50));
  }
}
// The pop-ups queued when the app opens (badges earned, final weekly results): record each, close it with its own button.
const popSig = () => { const o = window.MorningLaps.state.ov, r = document.getElementById('ov'), h = r && r.querySelector('h2'), e = r && r.querySelector('.eyebrow'); return o ? o.type + ' ' + (o.type === 'badge' ? (h ? h.textContent : '') : (e ? e.textContent : '')) : ''; };
async function popups(S, prefix, afterFirst) {
  await locked(S); await quiet(S.W);
  for (let i = 0; i < 8; i++) {
    const sig = await S.M(popSig); if (!sig) return;
    await S.step(prefix + '-' + sig.replace(/[^a-z0-9]+/gi, '-').toLowerCase());
    if (!i && afterFirst) await afterFirst();
    await S.tap('#ov [data-a="ov-close"]');
    await S.waitFn(([f, was]) => (0, eval)('(' + f + ')')() !== was, [popSig.toString(), sig]);
  }
}
// The app's clock runs on its own between steps, so a toast (2 to 5 s) or the minute timer could land on either side of
// a step. From a fixed moment on, each part holds the clock (page.clock.pauseAt) and moves it only with S.ff / S.away:
// every time stamp and every toast is then the same on every run. A machine too slow to get there in time stops the flow.
const now = S => S.M(() => Date.now());
const hold = async (S, iso, what) => { if ((await now(S)) >= Date.parse(iso)) throw new Error('17-midnight-week ' + what + ': the machine was too slow to reach ' + iso + ' in time; rerun'); await S.page.clock.pauseAt(new Date(iso)); };
const awayTo = async (S, iso) => { await S.away(Date.parse(iso) - (await now(S))); };
const dayLine = (S, text) => S.waitFn(t => document.getElementById('todayLine').textContent.indexOf(t) === 0, text);
const toastGone = S => S.waitFor('#toast', { state: 'hidden' });
// With the clock held: waits until the account has what the app writes next (has(W) is true). A Version 43 phone first
// reads, by document, the food that weeks scored under the earlier rules still count (see locked()), and in the lab the
// account answers a read 10 ms of the app's clock after it is asked. So when nothing has come after 1.5 s of real
// time, the app's clock moves on 10 ms. Version 40 to 42 write at once and never take that step.
async function until(S, has, what) {
  for (let i = 0; i <= 10; i++) {
    for (const t = Date.now(); Date.now() - t < 1500;) { if (has(S.W)) return; await new Promise(r => setTimeout(r, 50)); }
    if (i < 10) await S.ff(10);
  }
  throw new Error('17-midnight-week: ' + what + ' never came');
}

module.exports = {
  name: '17-midnight-week',
  timeout: 300,
  async run(L) {
    const K = L.K;

    /* --- (a) midnight, Wed Dec 9 to Thu Dec 10 --- */
    const WA = L.world(K.seed());
    const A = await L.open(WA, { who: 'tyson', time: K.at('2026-12-10', '04:58') }); // 23:58 on Wed Dec 9 in Indianapolis
    await popups(A, 'a-boot');
    await A.step('a-train-2358');
    A.n++; // retired in Version 43: a-fuel-2358
    // 23:58:50. The page has been open for under a minute, so the app's one-minute timer has not armed yet: only coming
    // back to the front moves the day.
    await hold(A, '2026-12-10T04:58:50Z', '(a)');
    A.n++; // retired in Version 43: a-water-before-midnight
    await A.away(130000); // away until 00:01:00 on Thu Dec 10, then back
    await dayLine(A, 'Thu Dec 10');
    await A.ff(400); await quiet(WA); // the phone's own settings are saved 0.3 s later
    A.n++; // retired in Version 43: a-fuel-after-midnight
    A.n++; // retired in Version 43: a-water-after-midnight
    // (Version 43: the phone never left Train, so there is no tab to come back from and no water toast to wait out)
    await A.step('a-train-after-midnight');
    await A.close();

    /* --- (b) the week turns, Sun Dec 13 to Mon Dec 14 --- */
    const WB = L.world(K.seed());
    const B = await L.open(WB, { who: 'tyson', time: K.at('2026-12-14', '04:58') }); // 23:58 on Sun Dec 13
    await popups(B, 'b-boot');
    await B.step('b-train-sunday');
    await B.tab('compete');
    await B.step('b-compete-sunday');
    await hold(B, '2026-12-14T04:59:30Z', '(b)'); // 23:59:30, past the timer's first minute: it is armed
    await B.ff(90000); // 00:01:00 on Mon Dec 14, the page in front: the timer redraws for the new day
    await B.ff(100); // and starts the new week right after
    await until(B, W => ['tyson', 'jacquie'].every(p => W.store['profiles/' + p + '/weekgoals/2026-12-14']), 'the lock of the week of Dec 14');
    await dayLine(B, 'Mon Dec 14'); await quiet(WB); await B.waitFor('#toast:not([hidden])');
    await popups(B, 'b-monday'); // Version 40 shows no pop-up here: last week stays provisional until Wednesday (a toast says so)
    await B.step('b-compete-monday');
    await B.ff(5300); await toastGone(B); await quiet(WB);
    await B.tab('train');
    await B.step('b-train-monday');
    await B.away(60000);
    await B.step('b-train-monday-after-away');
    await awayTo(B, '2026-12-16T05:01:00Z'); // away until 00:01 on Wed Dec 16: late entries are in, last week is final
    await dayLine(B, 'Wed Dec 16'); await B.ff(100); await until(B, W => !!W.store['results/2026-12-07'], 'the final result of the week of Dec 7'); await quiet(WB);
    await popups(B, 'b-wednesday');
    await B.ff(1000); await quiet(WB);
    await B.step('b-train-wednesday');
    await B.tab('compete');
    await B.step('b-compete-wednesday');
    await B.close();

    /* --- (c) a fresh open on Monday morning --- */
    const WC = L.world(K.seed());
    const C = await L.open(WC, { who: 'tyson', time: K.at('2026-12-14', '12:00') }); // 07:00 on Mon Dec 14
    await hold(C, '2026-12-14T12:00:04Z', '(c)'); // the load's toast (5.2 s) is still up, whenever in the first seconds it came
    await quiet(WC); await C.ff(100); await C.waitFor('#toast:not([hidden])');
    // The toast lies over the middle of the result pop-ups' button, so it is recorded on the first pop-up and then let
    // run out (it would be gone by itself 5.2 s after the load).
    await popups(C, 'c-boot', async () => { await C.ff(6000); await toastGone(C); await quiet(WC); });
    await C.step('c-train-monday-morning');
    await C.tab('compete');
    await C.step('c-compete-monday-morning');
  }
};
