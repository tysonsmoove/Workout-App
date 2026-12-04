// The Workout Preview (version 35, src/89-v35.js OV.pv; version 36 drag), for Tyson.
//   A  a lift the coach planned for today (profiles/tyson/plans/<today> with its own `workout` list and no: ['legs'],
//      the shape tests/v39.test.js and tests/v40.test.js seed) and a lift planned for Friday: the Today card's plan row,
//      every part of the sheet, the how-to, Edit (swap, sets, reps, weight, move, remove), Undo, drag by the grip,
//      Ask the coach, the plan sheet, close by the button and by a swipe, a day ahead from the week strip, Start.
//   B  no plan document: the preview is built from the program (legs included); the first change makes the plan document.
//   C  a sore-legs day (plan: 'lift', no: ['legs'], no list of its own): the program's day with legs left out.
// The preview has no "add an exercise" control in Version 40, so there is no step for it.
const WK = ['shoulderpress', 'chestpress', 'seatedrow', 'cablelat', 'facepull', 'cablecurl', 'pushdown', 'latpull'];
const ANNOUNCE = ['badge', 'weekwin', 'lead'];

// The seed's history earns two badges and two week results the first time a phone opens it. They belong to another
// flow: wait for the first one, then tap each away.
async function arrive(S) {
  const ov = () => S.M(() => { const o = window.MorningLaps.state.ov; return o ? JSON.stringify(o) : ''; });
  await S.waitFn(a => { const o = window.MorningLaps.state.ov; return !!o && a.includes(o.type); }, ANNOUNCE);
  for (let quiet = 0; quiet < 2;) {
    const o = await ov(); if (!o) { quiet++; await S.wait(200); continue; }
    quiet = 0; await S.tap('#ov [data-a="ov-close"]');
    await S.waitFn(p => { const x = window.MorningLaps.state.ov; return (x ? JSON.stringify(x) : '') !== p; }, o);
  }
  await S.ff(2500); // the sweep is over, prefs are saved
  for (let n = -1; n !== S.W.writes.length;) { n = S.W.writes.length; await S.wait(250); } // the opening writes have all landed
}

// A finger that stays down and moves. Playwright's WebKit can tap but has no drag (and no CDP), so the same pointer and
// touch events a finger sends are dispatched at the element under the point, in both engines.
function finger(S) {
  const send = (type, x, y) => S.M(([type, x, y]) => {
    const f = window.__finger || (window.__finger = { el: null });
    if (type === 'down') f.el = document.elementFromPoint(x, y);
    const el = f.el; if (!el) return false;
    const pe = n => el.dispatchEvent(new PointerEvent(n, { bubbles: true, cancelable: true, composed: true, pointerId: 11, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: n === 'pointermove' ? -1 : 0, buttons: n === 'pointerup' ? 0 : 1 }));
    // WebKit builds a touch with document.createTouch and takes only a TouchList; Chromium has the constructor and takes arrays
    const old = typeof document.createTouch === 'function', px = x + window.scrollX, py = y + window.scrollY;
    const t = old ? document.createTouch(window, el, 11, px, py, x, y) : new Touch({ identifier: 11, target: el, clientX: x, clientY: y, pageX: px, pageY: py, radiusX: 4, radiusY: 4, force: 1 });
    const list = on => (old ? (on ? document.createTouchList(t) : document.createTouchList()) : on ? [t] : []);
    const te = (n, on) => el.dispatchEvent(new TouchEvent(n, { bubbles: true, cancelable: true, composed: true, touches: list(on), targetTouches: list(on), changedTouches: list(true) }));
    if (type === 'down') { pe('pointerdown'); te('touchstart', true); } else if (type === 'move') { pe('pointermove'); te('touchmove', true); } else { pe('pointerup'); te('touchend', false); f.el = null; }
    return true;
  }, [type, x, y]);
  return { down: (x, y) => send('down', x, y), move: (x, y) => send('move', x, y), up: (x, y) => send('up', x, y) };
}
// drag row `from` of the preview by its grip to where row `to` is; `mid` records a step while the finger is still down
async function dragRow(S, from, to, mid) {
  const F = finger(S);
  const p = await S.M(([a, b]) => { const rs = document.querySelectorAll('#pvList .pvrow'), g = rs[a].querySelector('.pvgrip').getBoundingClientRect(), ra = rs[a].getBoundingClientRect(), rb = rs[b].getBoundingClientRect(); return { x: Math.round(g.left + g.width / 2), y: Math.round(g.top + g.height / 2), dy: Math.round((rb.top + rb.height / 2) - (ra.top + ra.height / 2)) + (b > a ? 12 : -12) }; }, [from, to]);
  await F.down(p.x, p.y);
  for (let s = 1; s <= 8; s++) { await F.move(p.x, p.y + Math.round(p.dy * s / 8)); await S.wait(30); }
  await S.waitFor('#pvList.dragging .pvrow.drag');
  if (mid) await S.step(mid);
  await F.up(p.x, p.y + p.dy);
}
// swipe a sheet down from a point on `sel` (its title), by `dist` px; `mid` records a step halfway, finger still down
async function swipeDown(S, sel, dist, mid) {
  const F = finger(S);
  const p = await S.M(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: Math.round(r.left + Math.min(60, r.width / 2)), y: Math.round(r.top + r.height / 2) }; }, sel);
  await F.down(p.x, p.y);
  for (let s = 1; s <= 8; s++) { await F.move(p.x, p.y + Math.round(dist * s / 8)); await S.wait(20); if (mid && s === 4) await S.step(mid); }
  await F.up(p.x, p.y + dist);
}

module.exports = {
  name: '06-preview',
  timeout: 300,
  async run(L) {
    const K = L.K, WED = K.WED, FRI = K.plus(WED, 2), PLAN = d => 'profiles/tyson/plans/' + d;
    const people = { tProfile: { tips: 'off', plan: 'program' }, jProfile: { tips: 'off' } };
    const pvOpen = S => S.waitFn(() => { const o = window.MorningLaps.state.ov; return !!o && o.type === 'pv' && !!document.getElementById('pvSheet'); });
    const noOv = S => S.waitFn(() => !window.MorningLaps.state.ov && document.getElementById('ov').hidden);
    const row = k => '#pvList .pvrow[data-key="' + k + '"]';
    const keys = S => S.M(() => Array.from(document.querySelectorAll('#pvList .pvrow')).map(r => r.dataset.key).join(','));
    const toastHas = (S, re) => S.waitFn(src => { const t = document.getElementById('toast'); return !!t && !t.hidden && new RegExp(src).test(t.textContent); }, re);
    // a change is saved when its toast shows; then the app's clock passes the 1.5 s after which a draft would be written
    const saved = async (S, re, label) => { await toastHas(S, re); await S.ff(1600); await S.wait(80); await S.step(label); };
    const undo = async (S, label) => { await S.tap('#toast [data-a="pv-undo"]'); await toastHas(S, 'Put back'); await S.step(label); await S.ff(2600); await S.wait(60); };
    const toastGone = async S => { await S.ff(6500); await S.waitFn(() => document.getElementById('toast').hidden); };
    // what moves on its own: the how-to's figure (drawing, phase line, scrubber), the chat's time line, the live clock,
    // and the minimized workout's pill (its text and its aria-label carry the elapsed time)
    const MOVING = ['#gd .fig .figs', '#gd .fig .figinfo', '#gd .fig .figscrub', '.ctime', '#wmClock', '#wmPill'];
    const phone = async W => { const S = await L.open(W, { who: 'tyson', time: K.at(WED, '19:30') }); S.volatile.push(...MOVING); await arrive(S); return S; };

    /* ---------- A: a lift the coach planned for today, no legs; Friday planned as a lift ---------- */
    const WA = L.world(K.seed(Object.assign({}, people, { docs: {
      [PLAN(WED)]: { date: WED, no: ['legs'], plan: 'lift', v: 1, workout: WK.map(key => ({ key, reps: null, sets: null, w: null })) },
      [PLAN(FRI)]: { v: 1, date: FRI, plan: 'lift', at: WED + 'T12:00:00.000Z' }
    } })));
    const S = await phone(WA);
    await S.step('a-train-plan-row');

    // open from the Today card's plan row
    await S.tap('#planRowTitle'); await pvOpen(S);
    await S.step('a-preview-open');
    await S.loc('#pvNote').scrollIntoViewIfNeeded();
    await S.step('a-preview-bottom');
    await S.loc('#pvWarm').scrollIntoViewIfNeeded();

    // an exercise's name opens its how-to over the preview
    await S.tap(row('shoulderpress') + ' .pvmain'); await S.waitFor('#gd:not([hidden]) #guideClose');
    await S.step('a-how-to');
    await S.tap('#guideClose'); await S.waitFn(() => document.getElementById('gd').hidden); await pvOpen(S);
    await S.step('a-how-to-closed');

    // Edit: the steppers, Move up / Move down / Remove, the swap list
    await S.tap(row('chestpress') + ' [data-a="pv-edit"]'); await S.waitFor('#pvEdit #pvSwaps [data-a="pv-swap"]');
    await S.step('a-edit-open');
    const swapTo = await S.M(() => document.querySelector('#pvSwaps [data-a="pv-swap"]').dataset.to);
    await S.tap('#pvSwaps [data-a="pv-swap"][data-to="' + swapTo + '"]'); await S.waitFor(row(swapTo));
    await saved(S, 'instead of', 'a-swap-picked');
    await undo(S, 'a-swap-undone');

    // sets, reps, weight
    const stepBtn = (f, d) => '#pvEdit [data-a="pv-step"][data-f="' + f + '"][data-d="' + d + '"]';
    await S.tap(stepBtn('sets', 1)); await S.waitFn(() => document.getElementById('pv_sets').textContent === '4');
    await saved(S, 'Chest press', 'a-sets-up');
    await S.tap(stepBtn('reps', 1)); await S.waitFn(() => document.getElementById('pv_reps').textContent === '12');
    await saved(S, '4 × 12', 'a-reps-up');
    await S.tap(stepBtn('reps', -1)); await S.waitFn(() => document.getElementById('pv_reps').textContent === '11');
    await saved(S, '4 × 11', 'a-reps-down');
    const w0 = Number(await S.M(() => document.getElementById('pv_w').textContent));
    await S.tap(stepBtn('w', 1)); await S.waitFn(w => Number(document.getElementById('pv_w').textContent) > w, w0);
    await saved(S, '@ ' + (w0 + 5) + ' lb', 'a-weight-up');
    await S.tap(stepBtn('w', -1)); await S.waitFn(w => Number(document.getElementById('pv_w').textContent) === w, w0);
    await saved(S, '@ ' + w0 + ' lb', 'a-weight-down');
    await undo(S, 'a-weight-undone');

    // Move down, Move up, Remove, each with Undo in the toast
    await S.tap('#pvEdit [data-a="pv-move"][data-d="1"]'); await S.waitFn(() => document.querySelector('#pvList .pvrow:nth-child(3)').dataset.key === 'chestpress');
    await saved(S, 'moved to 3 of 8', 'a-move-down');
    await S.tap('#pvEdit [data-a="pv-move"][data-d="-1"]'); await S.waitFn(() => document.querySelector('#pvList .pvrow:nth-child(2)').dataset.key === 'chestpress');
    await saved(S, 'moved to 2 of 8', 'a-move-up');
    await S.tap('#pvRemove'); await S.waitFn(() => !document.querySelector('#pvList .pvrow[data-key="chestpress"]'));
    await saved(S, 'removed', 'a-removed');
    await undo(S, 'a-remove-undone');

    // drag by the grip: down two places, then another row up
    await S.loc('#pvWarm').scrollIntoViewIfNeeded();
    const k0 = (await keys(S)).split(',');
    await dragRow(S, 0, 2, 'a-drag-finger-down'); await S.waitFn(k => document.querySelector('#pvList .pvrow:nth-child(3)').dataset.key === k && !document.querySelector('#pvList.dragging'), k0[0]);
    await saved(S, 'moved to 3 of 8', 'a-drag-dropped');
    await undo(S, 'a-drag-undone');
    await dragRow(S, 3, 1); await S.waitFn(k => document.querySelector('#pvList .pvrow:nth-child(2)').dataset.key === k && !document.querySelector('#pvList.dragging'), k0[3]);
    await saved(S, 'moved to 2 of 8', 'a-drag-up-dropped');
    await toastGone(S);

    // Ask the coach: the chat over the preview; closing it goes back to the preview
    await S.tap('#pvAsk'); await S.waitFn(() => (window.MorningLaps.state.ov || {}).type === 'chat');
    await S.ff(1200);
    await S.step('a-ask-the-coach');
    await S.tap('#ov .xbtn[data-a="ov-close"], #ov [data-a="ov-close"]'); await pvOpen(S);
    await S.step('a-ask-closed');

    // the plan sheet in the preview's place, and back
    await S.tap('#pvPlan'); await S.waitFor('#planSheet');
    await S.step('a-plan-sheet');
    await S.tap('#planSheet .xbtn'); await noOv(S);
    await S.step('a-plan-sheet-closed');
    await S.tap('#planRowTitle'); await pvOpen(S);
    await S.step('a-preview-again');

    // close by the button, then by a swipe down on the sheet's title
    await S.tap('#pvSheet .xbtn'); await noOv(S);
    await S.step('a-closed-by-button');
    await S.tap('#planRowTitle'); await pvOpen(S); await S.settle(); await S.wait(250);
    await swipeDown(S, '#pvSheet .ov-head h2', 340, 'a-swipe-finger-down'); await noOv(S);
    await S.step('a-closed-by-swipe');

    // a planned day in the week strip (Program tab): the same preview without Start
    await S.tap('.subnav a[href="#program"]'); await S.waitFor('#weekStrip .wkday[data-day="' + FRI + '"]');
    await S.step('a-program-week-strip');
    await S.tap('#weekStrip .wkday[data-day="' + FRI + '"]'); await pvOpen(S);
    await S.step('a-friday-preview');
    await S.tap('#pvList .pvrow:nth-child(1) [data-a="pv-edit"]'); await S.waitFor('#pvEdit');
    await S.step('a-friday-edit-open');
    await S.tap(stepBtn('sets', -1)); await S.waitFn(() => document.getElementById('pv_sets').textContent === '2');
    await saved(S, ': 2 × ', 'a-friday-sets-down');
    await undo(S, 'a-friday-undone');
    await S.tap('#pvPlan'); await S.waitFor('#planSheet');
    await S.step('a-friday-plan-sheet');
    await S.tap('#planSheet [data-a="ov-close"].primary'); await noOv(S);
    await S.step('a-friday-plan-sheet-done');

    // today in the week strip opens today's preview; Start: the first live screen, then End early and Leave
    await S.tap('#weekStrip .wkday.today'); await pvOpen(S);
    await S.step('a-today-from-week-strip');
    // the live workout saves its elapsed milliseconds in the draft: from here the clock only moves by S.ff, so they are the same on every run
    await S.page.clock.pauseAt(K.at(WED, '19:45'));
    await S.tap('#pvStart'); await S.waitFn(() => !!window.MorningLaps.wmState() && !document.getElementById('wm').hidden);
    await S.ff(3000); await S.wait(200);
    await S.step('a-live-first-screen');
    // minimized, the preview is locked and its button goes back to the workout
    await S.tap('#wmMin'); await S.waitFn(() => { const w = window.MorningLaps.wmState(); return !!w && w.mini && document.getElementById('wm').hidden; });
    await S.ff(1600); await S.wait(80);
    await S.step('a-live-minimized');
    await S.tap('#nextUp0'); await pvOpen(S); await S.waitFor('#pvLocked');
    await S.step('a-preview-while-live');
    await S.tap('#pvStart'); await S.waitFn(() => { const w = window.MorningLaps.wmState(); return !!w && !w.mini && !document.getElementById('wm').hidden && !window.MorningLaps.state.ov; });
    await S.ff(1600); await S.wait(80);
    await S.step('a-live-back');
    await S.tap('#wm [data-a="wm-quit"]'); await S.waitFor('#wmQuitKeep');
    await S.step('a-live-end-early');
    await S.tap('#wmQuitKeep'); await S.waitFn(() => !window.MorningLaps.wmState() && document.getElementById('wm').hidden);
    await S.ff(2500); await S.wait(120);
    await S.step('a-live-left');
    await S.close();

    /* ---------- B: nothing planned: the preview is built from the program ---------- */
    const WB = L.world(K.seed(people));
    const B = await phone(WB);
    await B.step('b-train-nothing-planned');
    await B.tap('.subnav a[href="#program"]'); await B.waitFor('#nextUp0');
    await B.step('b-program-next-up');
    await B.tap('#nextUp0'); await pvOpen(B);
    await B.step('b-preview-from-program');
    await B.loc('#pvNote').scrollIntoViewIfNeeded();
    await B.step('b-preview-bottom');
    await B.loc('#pvWarm').scrollIntoViewIfNeeded();
    await B.tap('#pvList .pvrow:nth-child(1) [data-a="pv-edit"]'); await B.waitFor('#pvEdit');
    await B.step('b-edit-open');
    const b0 = (await keys(B)).split(',')[0];
    await B.tap('#pvRemove'); await B.waitFn(k => !document.querySelector('#pvList .pvrow[data-key="' + k + '"]'), b0);
    await saved(B, 'removed', 'b-removed-plan-made');
    await undo(B, 'b-remove-undone');
    await B.tap('#pvSheet .xbtn'); await noOv(B);
    await B.step('b-closed');
    await B.close();

    /* ---------- C: sore legs: today's plan says no legs, with no list of its own ---------- */
    const WC = L.world(K.seed(Object.assign({}, people, { docs: { [PLAN(WED)]: { date: WED, no: ['legs'], plan: 'lift', v: 1 } } })));
    const C = await phone(WC);
    await C.step('c-train-no-legs');
    await C.tap('#planRowTitle'); await pvOpen(C);
    await C.step('c-preview-no-legs');
    await C.tap('#pvList .pvrow:nth-child(1) [data-a="pv-edit"]'); await C.waitFor('#pvEdit');
    await C.step('c-edit-open');
    await C.tap('#pvEdit [data-a="pv-move"][data-d="1"]'); await toastHas(C, 'moved to 2 of');
    await saved(C, 'moved to 2 of', 'c-move-down');
    await C.tap('#pvPlan'); await C.waitFor('#planSheet');
    await C.step('c-plan-sheet');
    await C.tap('#planSheet .xbtn'); await noOv(C);
    await C.step('c-plan-sheet-closed');
    // the Coach tab's Today bar opens the same preview
    await C.tab('coach'); await C.waitFor('#coachPinOpen'); await C.ff(1200);
    await C.step('c-coach-tab');
    await C.tap('#coachPinOpen'); await pvOpen(C);
    await C.step('c-preview-from-coach-bar');
    await C.tap('#pvSheet [data-a="ov-close"]'); await noOv(C);
    await C.step('c-closed');
  }
};
