// Train navigation for Tyson on the seeded account: the pop-ups a new phone shows first, the week strip (taps, a touch
// drag to another week, a swipe on the day), the month view, the Today pill, the Tomorrow section and its plan sheet,
// the Program tab (the week strip, a planned lift day's preview, every row and its screen, one exercise guide sheet,
// the split sheet), History (the list, a past day, Edit, its recap, back), and a second phone after 5 p.m. for the
// open Tomorrow section and tonight's list.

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
async function popups(S, prefix) {
  await locked(S); await quiet(S.W);
  for (let i = 0; i < 8; i++) {
    const sig = await S.M(popSig); if (!sig) return;
    await S.step(prefix + '-' + sig.replace(/[^a-z0-9]+/gi, '-').toLowerCase());
    await S.tap('#ov [data-a="ov-close"]');
    await S.waitFn(([f, was]) => (0, eval)('(' + f + ')')() !== was, [popSig.toString(), sig]);
  }
}
// A finger drag from (x1, y1) to (x2, y2). Chromium: real touch input. WebKit has no touch-drag input in Playwright, so
// the touch events are dispatched on the element under the finger, and a sideways scroller under it is scrolled by the
// distance dragged (the browser's own scroll snap then settles it).
async function drag(S, sel, x1, y1, x2, y2, ms) {
  const steps = 8, gap = (ms || 200) / steps;
  if (S.engine === 'chromium') {
    const cdp = S.cdp || (S.cdp = await S.ctx.newCDPSession(S.page)), pt = (x, y) => [{ x: Math.round(x), y: Math.round(y), id: 1, radiusX: 4, radiusY: 4, force: 1 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(x1, y1) });
    for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps) }); await S.wait(gap); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return;
  }
  const loc = S.loc(sel), pt = (x, y) => [{ identifier: 1, clientX: Math.round(x), clientY: Math.round(y) }];
  await loc.dispatchEvent('touchstart', { touches: pt(x1, y1), targetTouches: pt(x1, y1), changedTouches: pt(x1, y1) });
  for (let i = 1; i <= steps; i++) { const p = pt(x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps); await loc.dispatchEvent('touchmove', { touches: p, targetTouches: p, changedTouches: p }); await S.wait(gap); }
  await loc.evaluate((el, dx) => { for (let n = el; n && n.nodeType === 1; n = n.parentNode) { const cs = getComputedStyle(n); if (/(auto|scroll)/.test(cs.overflowX) && n.scrollWidth > n.clientWidth + 1) { n.scrollBy({ left: -dx }); return; } } }, x2 - x1);
  await loc.dispatchEvent('touchend', { touches: [], targetTouches: [], changedTouches: pt(x2, y2) });
}
const box = async (S, sel) => S.loc(sel).boundingBox();

module.exports = {
  name: '03-train-nav',
  timeout: 300,
  async run(L) {
    const K = L.K, W = L.world(K.seed());
    const MON = K.plus(K.WED, -2), TUE = K.plus(K.WED, -1), THU = K.plus(K.WED, 1), FRI = K.plus(K.WED, 2);
    const S = await L.open(W, { who: 'tyson', time: K.at(K.WED) }); // Wed Dec 9, 2:30 p.m.
    const selIs = d => S.waitFn(x => window.MorningLaps.state.selDate === x && !window.MorningLaps.state.ov, d);
    const ovGone = () => S.waitFn(() => !window.MorningLaps.state.ov && document.getElementById('ov').hidden);
    const sub = async t => { await S.tap('.subnav a[href="#' + t + '"]'); await S.waitFn(x => window.MorningLaps.state.tab === x && !!document.querySelector('.subnav a.on[href="#' + x + '"]'), t); };
    const pill = d => '#dayStrip .dpill[data-date="' + d + '"]';
    // The guide's figure plays on its own. (A per-step mask only covers the screenshot, so these are volatile for the whole flow.)
    S.volatile.push('#guideSheet .figs', '#guideSheet .figphase', '#guideSheet .figlegend', '#guideSheet .figscrub');
    const monthIs = m => S.waitFn(x => { const e = document.getElementById('monthTitle'); return !!e && e.textContent === x; }, m);

    /* --- a new phone on this account: badges and the last final results, one pop-up at a time --- */
    await popups(S, 'boot');
    await S.step('train-log');

    /* --- the week strip --- */
    await S.tap(pill(MON)); await selIs(MON); await S.waitFor('#recap'); await S.waitFor('#todayPill:not([hidden])');
    await S.step('strip-mon-recap-today-pill');
    await S.tap(pill(TUE)); await selIs(TUE); await S.waitFor('#recap');
    await S.step('strip-tue-recap');
    await S.tap(pill(THU)); await selIs(THU); await S.waitFor('#futureDay');
    await S.step('strip-thu-ahead');
    await S.tap('#todayPill'); await selIs(K.WED); await S.waitFor('#todayPill', { state: 'hidden' });
    await S.step('today-pill-back');
    // a drag on the strip: one week back, the day stays selected, the Today pill shows
    // The strip stamps the time of the touch into its markup (data-touch), so the clock is held at a fixed minute for
    // the drag, then let go: the stamp is the same on every run.
    let b = await box(S, '#dayStrip');
    await S.page.clock.pauseAt(K.at(K.WED, '19:40'));
    await drag(S, '#dayStrip', b.x + b.width * 0.15, b.y + b.height / 2, b.x + b.width * 0.9, b.y + b.height / 2, 220);
    await S.wait(700); // the scroll comes to rest on the week (real time: the clock is held)
    await S.ff(200); // the strip reads where it stopped 90 ms after the last scroll
    await S.page.clock.resume();
    await S.waitFn(() => document.getElementById('monthLabel').textContent === 'Nov – Dec 2026' && !document.getElementById('todayPill').hidden);
    await S.waitFn(() => { const el = document.getElementById('dayStrip'), w = el.querySelector('.wk[data-ws="2026-11-30"]'); return Math.abs(el.scrollLeft - (w.offsetLeft - el.offsetLeft)) <= 1; });
    await S.step('strip-dragged-to-last-week');
    await S.tap(pill('2026-12-02')); await selIs('2026-12-02'); await S.waitFor('#recap');
    await S.step('strip-last-week-wed');
    // a sideways swipe on the day itself: one day over
    b = await box(S, '#recap');
    await drag(S, '#recap', b.x + b.width * 0.8, b.y + 30, b.x + b.width * 0.2, b.y + 34, 160);
    await S.waitFn(() => window.MorningLaps.state.selDate !== '2026-12-02');
    await S.step('day-swiped');
    // a finger needs a moment between a fast swipe and the next tap: in Chromium a tap straight after the swipe only
    // stops the swipe's fling and sends no click, so the tap audit's replays ended here at random (Version 41 lab fix)
    await S.wait(400);
    await S.tap('#todayPill'); await selIs(K.WED); await S.waitFor('#todayPill', { state: 'hidden' });
    await S.step('today-pill-back-from-last-week');

    /* --- the month view --- */
    await S.tap('#monthBtn'); await S.waitFor('#monthSheet'); await monthIs('December 2026');
    await S.step('month-december');
    await S.tap('#monthPrev'); await monthIs('November 2026');
    await S.step('month-november');
    await S.tap('#monthPrev'); await monthIs('October 2026');
    await S.step('month-october');
    await S.tap('#monthNext'); await monthIs('November 2026');
    await S.step('month-november-again');
    await S.tap('#monthGrid [data-date="2026-11-18"]'); await selIs('2026-11-18'); await S.waitFor('#recap');
    await S.step('month-picked-nov-18');
    await S.tap('#monthBtn'); await S.waitFor('#monthSheet'); await monthIs('November 2026');
    await S.step('month-open-on-nov-18');
    await S.tap('#monthToday'); await selIs(K.WED);
    await S.step('month-today-button');

    /* --- Tomorrow, before 5 p.m.: one line that opens; the plan sheet --- */
    await S.tap('#tomorrow > summary'); await S.waitFor('#tomorrow[open] #planRow-' + THU);
    await S.step('tomorrow-open');
    await S.tap('#planRow-' + THU); await S.waitFor('#planSheet');
    await S.step('plan-sheet-tomorrow');
    await S.tap('#planSheet [data-a="dayplan-set"][data-v="lift"]'); await S.waitFor('#planSheet [data-a="dayplan-set"][data-v="lift"].on');
    await S.step('plan-tomorrow-lift');
    await S.tap('#planSheet [data-a="dayplan-when"][data-v="am"]'); await S.waitFor('#planSheet [data-a="dayplan-when"][data-v="am"].on');
    await S.step('plan-tomorrow-morning');
    await S.tap('#planSheet .primary[data-a="ov-close"]'); await ovGone();
    await S.step('tomorrow-planned');

    /* --- Program --- */
    await sub('program');
    await S.step('program');
    // the week strip: an open day opens the plan sheet; once it is a planned lift day it opens the workout preview
    await S.tap('.wkday[data-day="' + FRI + '"]'); await S.waitFor('#planSheet');
    await S.step('program-fri-plan-sheet');
    await S.tap('#planSheet [data-a="dayplan-set"][data-v="lift"]'); await S.waitFor('#planSheet [data-a="dayplan-set"][data-v="lift"].on');
    await S.step('program-fri-lift');
    await S.tap('#planSheet .primary[data-a="ov-close"]'); await ovGone(); await S.waitFor('.wkday.planned[data-day="' + FRI + '"]');
    await S.step('program-fri-planned');
    await S.tap('.wkday[data-day="' + FRI + '"]'); await S.waitFor('#pvSheet #pvList');
    await S.step('preview-open');
    await S.tap('#pvSheet .ov-head [data-a="ov-close"]'); await ovGone();
    await S.step('preview-closed');
    await S.tap('.wkday[data-day="' + FRI + '"]'); await S.waitFor('#pvSheet #pvPlan');
    await S.tap('#pvPlan'); await S.waitFor('#planSheet');
    await S.step('preview-plan-for-this-day');
    await S.tap('#planSheet .primary[data-a="ov-close"]'); await S.waitFn(() => !document.getElementById('planSheet'));
    await S.step('plan-sheet-done');
    if (await S.M(() => !!window.MorningLaps.state.ov)) { await S.tap('#ov .ov-head [data-a="ov-close"]'); await ovGone(); }
    // every row and its screen, and Back from each
    const pg = async (k, label) => { await S.tap('[data-a="pg-open"][data-k="' + k + '"]'); await S.waitFor('#pgSheet[data-pg="' + k + '"]'); await S.step(label); };
    const back = async label => { await S.tap('#ovBack'); await S.waitFn(() => !document.getElementById('pgSheet')); await ovGone(); if (label) await S.step(label); };
    await pg('guide', 'pg-exercise-guide');
    await S.tap('#pgSheet details.glgroup[data-group="fba"] > summary'); await S.waitFor('#pgSheet details.glgroup[data-group="fba"][open] [data-a="guide-open"][data-k="squat"]');
    await S.step('guide-group-full-body-a');
    await S.tap('#pgSheet [data-a="guide-open"][data-k="squat"]'); await S.waitFor('#guideSheet[data-guide="squat"] .fig');
    await S.step('guide-squat'); // the figure plays on its own: its drawing, phase label, legend and slider are volatile (see the top of run)
    await S.tap('#guideClose'); await S.waitFn(() => document.getElementById('gd').hidden);
    await S.step('guide-closed');
    await back('pg-back-to-program');
    await pg('gym', 'pg-your-gym'); await back();
    await pg('morning', 'pg-morning-plan'); await back();
    await pg('how', 'pg-how-it-works'); await back();
    await pg('days', 'pg-program-days'); await back();
    await pg('swaps', 'pg-default-swaps'); await back();
    await pg('goals', 'pg-goals-and-rest-timer'); await back('pg-back-from-goals');
    await S.tap('#pgSplitBtn'); await S.waitFor('#pgSplitSheet #splitCard');
    await S.step('split-sheet');
    await S.tap('#pgSplitSheet .primary[data-a="ov-close"]'); await ovGone();
    await S.step('split-sheet-done');

    /* --- History --- */
    await sub('history');
    await S.step('history');
    // the tab bar brings Train back to the section it was on; a second tap on Train goes to Log
    // (Version 43: the Fuel tab is gone, so the other tab visited here is Me)
    await S.tab('me'); await S.tap('#tabs a[data-tab="train"]'); await S.waitFn(() => window.MorningLaps.state.tab === 'history' && !!document.querySelector('.subnav a.on[href="#history"]'));
    await S.step('train-tab-returns-to-history');
    const day = 'details.hi[data-hdate="' + MON + '"]';
    await S.tap(day + ' > summary'); await S.waitFor(day + '[open] [data-a="hist-back"]');
    await S.step('history-day');
    // Version 40: the page's own "History" button sits under the (see-through) top bar once a tab has been switched, so
    // a tap on it lands on the bar. Recorded as it is; a swipe from the left edge goes back.
    b = await box(S, day + ' [data-a="hist-back"]');
    await S.tapXY(b.x + b.width / 2, b.y + b.height / 2);
    await S.step('history-day-back-button-tapped');
    const edgeBack = async d => { await drag(S, d + ' > .hbody', 10, 420, 240, 424, 200); await S.waitFn(s => !document.querySelector(s).open, d); };
    await edgeBack(day);
    await S.step('history-day-edge-swipe-back');
    const rest = 'details.hi.autorest[data-hdate="2026-12-06"]';
    await S.tap(rest + ' > summary'); await S.waitFor(rest + '[open] [data-a="hist-add"]');
    await S.step('history-rest-day');
    await edgeBack(rest);
    await S.tap(day + ' > summary'); await S.waitFor(day + '[open] [data-edit]');
    await S.tap(day + ' [data-edit="' + MON + '"]'); await S.waitFn(d => window.MorningLaps.state.tab === 'train' && window.MorningLaps.state.selDate === d, MON); await S.waitFor('#liftSheet');
    await S.step('history-edit-opens-the-log');
    await S.tap('#liftClose'); await ovGone(); await S.waitFor('#recap');
    await S.step('recap');
    await S.tap('#recapEdit'); await S.waitFor('#todayRows');
    await S.step('recap-edit');
    await S.tap('#todayPill'); await selIs(K.WED); await S.waitFor('#todayPill', { state: 'hidden' });
    await S.step('back-to-today');

    /* --- the same account on a second phone at 6:30 p.m.: Tomorrow is open, tonight's list ticks --- */
    const E = await L.open(W, { who: 'tyson', time: K.at(K.WED, '23:30') });
    await popups(E, 'evening');
    await E.waitFor('#tomorrow[data-open="1"] #nightList');
    await E.step('evening-train');
    const tick = async k => { await E.tap('[data-a="night-tick"][data-k="' + k + '"]'); };
    await tick('Gym bag packed'); await E.waitFor('[data-a="night-tick"][data-k="Gym bag packed"].on');
    await E.step('tonight-first-tick');
    await tick('Shoes'); await E.waitFor('[data-a="night-tick"][data-k="Shoes"].on');
    await tick('Water bottle'); await E.waitFor('[data-a="night-tick"][data-k="Water bottle"].on');
    await E.step('tonight-three-ticked');
    await tick('Shoes'); await E.waitFn(() => !document.querySelector('[data-a="night-tick"][data-k="Shoes"]').classList.contains('on'));
    await E.step('tonight-one-unticked');
    await E.tap('#nightEdit'); await E.waitFor('#nightText');
    await E.step('tonight-edit-list');
    await E.tap('#ov .ov-head [data-a="ov-close"]'); await E.waitFn(() => !window.MorningLaps.state.ov && document.getElementById('ov').hidden);
    await E.tap('#planRow-' + THU); await E.waitFor('#planSheet');
    await E.step('evening-plan-sheet');
    await E.tap('#planSheet .primary[data-a="ov-close"]'); await E.waitFn(() => !window.MorningLaps.state.ov && document.getElementById('ov').hidden);
    await E.step('evening-plan-sheet-done');
  }
};
