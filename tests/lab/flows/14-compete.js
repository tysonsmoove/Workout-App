// The Compete tab for Tyson on the seeded account, and what feeds it (src/75-ui-compete.js, src/30-score.js).
// Tuesday: the first open closes the old weeks (final results, with what was on the line), last week is still
// provisional. The phone is left overnight: on Wednesday last week turns final. Then every part of the tab: the week
// card, stakes, the score breakdown, "Jacquie today" and a cheer, the team week, the shared countdown, ways to gain,
// how scoring stays fair, the season tally, past weeks and the IOUs (paid / not paid).
//
// The account is K.seed() with: what was on the line for three past weeks; the week of Nov 16 changed so Jacquie won
// it (Tyson logged one day, Jacquie three); a third active day for Jacquie in the weeks of Nov 23 and Nov 30 (two team
// weeks). Jacquie's Tuesday and Wednesday entries arrive from her phone during the flow (W.remote).
//
// Helper the kit does not have: quiet() waits until the account has stopped receiving writes.
const quiet = async S => { let n = -1, same = 0; while (same < 3) { await S.wait(100); const m = S.W.writes.length; same = m === n ? same + 1 : 0; n = m; } };
const show = (S, sel) => S.loc(sel).scrollIntoViewIfNeeded();
const toastIs = (S, t) => S.waitFn(x => { const e = document.getElementById('toast'); return !e.hidden && e.textContent.indexOf(x) >= 0; }, t);
const toastGone = async S => { await S.ff(3200); await S.waitFn(() => document.getElementById('toast').hidden); };
// the start-of-visit news comes one sheet at a time: record each, then close it with its own button
const news = async (S, labels) => {
  for (const label of labels) {
    await S.waitFn(() => !!window.MorningLaps.state.ov && !!document.querySelector('#ov [data-a="ov-close"]'));
    await S.step(label);
    const sig = await S.M(() => document.getElementById('ov').textContent);
    await S.tap('#ov [data-a="ov-close"]');
    await S.waitFn(s => !window.MorningLaps.state.ov || document.getElementById('ov').textContent !== s, sig);
  }
};
const act = (date, a, name, min) => ({ v: 2, date, kind: 'activity', acts: [{ id: 'a-' + a + '-' + date, a, name, min, feel: 'good', hurt: false, note: '', mv: true, at: date + 'T12:00:00Z' }], savedAt: date + 'T12:00:00Z', updatedAt: date + 'T12:00:00Z' });

module.exports = {
  name: '14-compete',
  timeout: 240,
  async run(L) {
    const K = L.K, TUE = K.plus(K.WED, -1);
    const W = L.world(K.seed({ docs: s => {
      ['2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20'].forEach(d => { delete s['sessions/' + d]; });
      return {
        'profiles/jacquie/sessions/2026-11-20': act('2026-11-20', 'walkeasy', 'Easy walk', 30),
        'profiles/jacquie/sessions/2026-11-27': act('2026-11-27', 'walkeasy', 'Easy walk', 30),
        'profiles/jacquie/sessions/2026-12-04': act('2026-12-04', 'walkeasy', 'Easy walk', 30),
        'comp/settings': { start: '2026-10-26', stakes: '', stakesBy: { '2026-11-16': 'Loser washes the car', '2026-11-23': 'Loser cooks Sunday dinner', '2026-11-30': 'Loser buys coffee' } }
      };
    } }));
    const S = await L.open(W, { who: 'tyson', time: K.at(TUE) });

    /* --- Tuesday: the first open stores the results of the weeks whose late-entry window has passed --- */
    await quiet(S); await S.ff(1500); await quiet(S);
    await S.ff(6000); // past the "Last week: provisional" message and the sweep (both run on the clock while the app is still writing)
    await news(S, ['badge-checkered-flag', 'badge-podium-regular', 'final-result-week-of-nov-16', 'final-result-week-of-nov-23']);
    await S.waitFn(() => !window.MorningLaps.state.ov); await quiet(S); await S.ff(1200);
    await S.tab('compete'); await S.ff(600);
    await S.step('tuesday-compete-last-week-provisional');
    await show(S, '#seasonCard');
    await S.step('tuesday-season-provisional-week');

    /* --- left overnight: Wednesday, last week is final --- */
    await S.away(24 * 3600 * 1000);
    await S.waitFn(() => { const o = window.MorningLaps.state.ov; return !!o && o.type === 'weekwin'; }); await quiet(S); await S.ff(1200);
    await news(S, ['wednesday-final-result-last-week']);
    await S.waitFn(() => !window.MorningLaps.state.ov); await quiet(S); await S.ff(1200);
    await show(S, '#recapCard');
    await S.step('compete-last-week-final');

    /* --- the week card: what is on the line --- */
    await show(S, '#leadLine');
    await S.step('week-card');
    await S.tap('[data-a="stakes-edit"]'); await S.waitFor('#stakesIn');
    await S.step('stakes-form');
    await S.fill('#stakesIn', 'Loser cooks Sunday dinner'); await S.tap('[data-a="stakes-save"]'); await S.waitFn(() => /Loser cooks Sunday dinner/.test((document.getElementById('stakesLine') || {}).textContent || '')); await quiet(S);
    await S.step('stakes-saved');
    await S.tap('[data-a="stakes-edit"]'); await S.waitFor('#stakesIn');
    await S.step('stakes-change-form');
    await S.fill('#stakesIn', 'Loser plans date night'); await S.tap('[data-a="stakes-save"]'); await S.waitFn(() => /Loser plans date night/.test((document.getElementById('stakesLine') || {}).textContent || '')); await quiet(S);
    await S.step('stakes-changed');

    /* --- the score breakdown, and Jacquie today: a cheer --- */
    await show(S, '#main .mini');
    await S.step('score-breakdown');
    await show(S, '#compCheer');
    await S.step('jacquie-today-nothing-yet');
    await W.remote('profiles/jacquie/sessions/' + K.WED, act(K.WED, 'chairyoga', 'Chair yoga', 20)); // Jacquie logs on her phone
    await S.waitFor('#compCheer [data-a="cheer"]'); await S.waitFor('#tipb:not([hidden]) #tipText'); // the coach tip "Jacquie just logged today" (6 s)
    await S.step('jacquie-today-logged');
    await S.ff(7000); await S.waitFn(() => { const t = document.getElementById('tipb'); return !t || t.hidden; });
    await S.tap('#compCheer [data-a="cheer"]'); await toastIs(S, 'Cheer sent to Jacquie.'); await quiet(S);
    await S.step('cheer-sent');
    await toastGone(S);
    await S.tap('#compCheer [data-a="cheer"]'); await toastIs(S, 'Cheer taken back.'); await quiet(S);
    await S.step('cheer-taken-back');
    await toastGone(S);
    await S.tap('#compCheer [data-a="cheer"]'); await toastIs(S, 'Cheer sent to Jacquie.'); await quiet(S); await toastGone(S);
    await S.step('cheer-sent-again');

    /* --- the team week and the shared countdown --- */
    await show(S, '#teamCard');
    await S.step('team-week');
    await W.remote('profiles/jacquie/sessions/' + TUE, act(TUE, 'walkeasy', 'Easy walk', 30)); // a late entry from Jacquie: her third active day
    await S.waitFn(() => /1 of 2 locked in/.test(document.getElementById('teamLock').textContent));
    await S.step('team-week-jacquie-locked-in');
    await S.tap('[data-a="cd-edit"]'); await S.waitFor('#cdForm');
    await show(S, '#cdForm');
    await S.step('countdown-form');
    await S.tap('[data-a="cd-save"]'); await toastIs(S, 'Pick the date');
    await S.step('countdown-needs-a-date');
    await toastGone(S);
    await S.fill('#cdForm input[type="date"]', '2027-06-12'); await S.tap('[data-a="cd-save"]'); await S.waitFor('#cdLine'); await quiet(S);
    await S.step('countdown-saved');
    await S.tap('[data-a="cd-edit"]'); await S.waitFor('#cdForm');
    await S.step('countdown-change-form');
    await S.fill('#cdForm input[data-k="label"]', 'Chicago trip'); await S.fill('#cdForm input[type="date"]', '2026-12-19');
    await S.tap('[data-a="cd-save"]'); await S.waitFn(() => /Chicago trip/.test((document.getElementById('cdLine') || {}).textContent || '')); await quiet(S);
    await S.step('countdown-changed');
    await S.tap('[data-a="cd-edit"]'); await S.waitFor('#cdForm'); await S.tap('[data-a="cd-cancel"]'); await S.waitFor('#cdLine');
    await S.step('countdown-change-cancelled');
    await S.tap('[data-a="cd-edit"]'); await S.waitFor('#cdForm'); await S.tap('[data-a="cd-clear"]'); await S.waitFn(() => !document.getElementById('cdLine') && !document.getElementById('cdForm')); await quiet(S);
    await S.step('countdown-removed');

    /* --- ways to gain today: each one opens the tab where it is logged --- */
    await show(S, '#planLine');
    await S.step('ways-to-gain');
    await S.tap('#main a.tip[href="#train"]'); await S.waitFn(() => window.MorningLaps.state.tab === 'train'); await S.ff(600);
    await S.step('gain-tip-opens-train');
    await S.tab('compete'); await S.ff(600);
    await S.tap('#main a.tip[href="#fuel"]'); await S.waitFn(() => window.MorningLaps.state.tab === 'fuel'); await S.ff(600);
    await S.step('gain-tip-opens-fuel');
    await S.tab('compete'); await S.ff(600);

    /* --- how scoring stays fair --- */
    await S.tap('details[data-dk="fair"] summary'); await S.waitFor('details[data-dk="fair"][open]');
    await show(S, '#fairRules');
    await S.step('how-scoring-stays-fair-open', { mask: ['#tabs'] }); // C2: the tab bar shrinks at random
    await S.tap('details[data-dk="fair"] summary'); await S.waitFn(() => !document.querySelector('details[data-dk="fair"]').open);
    await S.step('how-scoring-stays-fair-closed');

    /* --- the season: the tally, past weeks, and what is still owed --- */
    await show(S, '#seasonCard');
    await S.step('season');
    await S.tap('.iou[data-iou="2026-11-30"] [data-a="iou-toggle"]'); await S.waitFor('.iou.paid[data-iou="2026-11-30"]'); await quiet(S);
    await S.step('iou-marked-paid');
    await S.tap('.iou[data-iou="2026-11-30"] [data-a="iou-toggle"]'); await S.waitFn(() => !document.querySelector('.iou.paid[data-iou="2026-11-30"]')); await quiet(S);
    await S.step('iou-marked-not-paid');
    await S.tap('.iou[data-iou="2026-11-16"] [data-a="iou-toggle"]'); await S.waitFor('.iou.paid[data-iou="2026-11-16"]'); await quiet(S);
    await S.step('iou-tyson-paid-his');
    await show(S, '#main .weeks');
    await S.step('past-weeks');
  }
};
