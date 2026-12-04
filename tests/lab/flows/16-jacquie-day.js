// Jacquie's day, on her phone, with Tyson's phone open on the same account (two sessions; hers is the first).
// Her Train tab on pick-your-own (the check-in, a walk and a stretch from Add to Today with minutes and how it felt),
// cheers both ways, her plan for tomorrow and Join on Tyson's track walk, her Fuel (water chips, a food by search,
// Copy from yesterday), last night's sleep, her Coach tab (the gentle hello, one message with a canned answer), her
// Compete tab after Tyson logs water on his phone, and her look on Me (a change that must not touch Tyson's phone).
module.exports = {
  name: '16-jacquie-day',
  timeout: 300,
  async run(L) {
    const K = L.K, WED = K.WED, THU = K.plus(WED, 1);
    // Tyson ran on the treadmill this morning and planned a track walk for tomorrow morning
    const W = L.world(K.seed({ docs: {
      ['sessions/' + WED]: { v: 2, date: WED, kind: 'cardio', phase: 3, treadmill: { minutes: 25, title: 'Fitness+ run' }, savedAt: WED + 'T12:00:00Z', updatedAt: WED + 'T12:00:00Z' },
      ['profiles/tyson/plans/' + THU]: { v: 1, date: THU, plan: 'cardio', act: 'hptrack', when: 'am', at: WED + 'T12:00:00Z' }
    } }));

    /* ---- helpers (kit gaps: see the report). The clock is stopped after the page has loaded and moves only with ff,
       so toasts and coach tips stay for as long as the flow says and the ids made from the clock are the same every run. */
    let pend = 0; const set0 = W.set, del0 = W.del;
    W.set = async (...a) => { pend++; try { return await set0(...a); } finally { pend--; } };
    W.del = async (...a) => { pend++; try { return await del0(...a); } finally { pend--; } };
    const drain = async P => { for (let ok = 0; ok < 2;) { await P.wait(35); ok = pend ? 0 : ok + 1; } }; // every write that has started has landed
    const go = async (P, ms) => { await drain(P); await P.ff(ms || 400); await drain(P); };             // after a tap: writes land, timers run
    const tap = async (P, sel) => { await P.tap(sel); await go(P); };
    const toastOn = (P, re) => P.waitFn(s => { const t = document.getElementById('toast'); return !!t && !t.hidden && new RegExp(s).test(t.textContent); }, re);
    const toastOff = async P => { await go(P, 9000); await P.waitFn(() => { const t = document.getElementById('toast'); return !t || t.hidden; }); };
    const noOv = P => P.waitFn(() => !window.MorningLaps.state.ov && document.getElementById('ov').hidden);
    const sees = (P, sel, re) => P.waitFn(([s, r]) => { const e = document.querySelector(s); return !!e && new RegExp(r).test(e.textContent); }, [sel, re]);
    const quiet = async P => { let last = -1, same = 0; for (let k = 0; k < 80 && same < 3; k++) { await P.ff(400); await P.wait(60); const n = W.writes.length + pend; same = n === last ? same + 1 : 0; last = n; } };
    // the cards that greet a fresh phone (last week's result, badges): closed with their own buttons
    const greet = async (P, label) => { for (let n = 1; n < 9 && await P.M(() => !!window.MorningLaps.state.ov); n++) { if (label) await P.step(label + '-' + n); await P.tap('#ov:not([hidden]) [data-a="ov-close"]'); await P.ff(600); await P.wait(150); } };
    const boot = async (P, label, at) => { await quiet(P); await greet(P, label); await quiet(P); await P.page.clock.pauseAt(at); await P.wait(60); };
    // a badge or a lead change that a log earns: recorded, then closed
    const cards = async (P, label) => { await go(P, 600); for (let n = 1; n < 6 && await P.M(() => { const o = window.MorningLaps.state.ov; return !!o && ['badge', 'lead'].includes(o.type); }); n++) { await P.step(label + '-card-' + n); await tap(P, '#ov:not([hidden]) [data-a="ov-close"]'); await go(P, 600); } };

    const dbg = async (P, root) => console.log(JSON.stringify(await P.M(r => Array.from(document.querySelectorAll((r || '#ov') + ' [data-a]')).filter(e => e.offsetParent).map(e => e.dataset.a + ':' + JSON.stringify(Object.assign({}, e.dataset)).replace(/"a":"[^"]*",?/, '') + ' ' + (e.id || '') + ' ' + e.textContent.trim().slice(0, 24)), root)).slice(0, 3000));
    const J = await L.open(W, { who: 'jacquie', time: K.at(WED) });
    await boot(J, 'greeting', K.at(WED, '19:33'));
    const S = await L.open(W, { who: 'tyson', time: K.at(WED) });
    await boot(S, '', K.at(WED, '19:33'));

    /* ---- Train: pick-your-own ---- */
    await J.step('train');
    await S.step('tyson-train-jacquie-nothing-yet');
    // the check-in
    await tap(J, '#checkin [data-a="ci-pick"][data-v="good"]'); await J.waitFor('#ciPreview');
    await J.step('checkin-feeling-good');
    await tap(J, '#ciPreview [data-a="ci-back"]'); await J.waitFn(() => !document.getElementById('ciPreview'));
    await tap(J, '#checkin [data-a="ci-pick"][data-v="low"]'); await J.waitFor('#ciPreview');
    await J.step('checkin-low-energy');
    await tap(J, '#ciLog'); await J.waitFor('#cilogSave');
    await J.step('checkin-log-it-sheet');
    await J.fill('#cilogMin0', '12');
    await J.step('checkin-minutes-typed');
    await tap(J, '#ov h2');
    await tap(J, '#cilogSave'); await noOv(J).catch(() => {}); await cards(J, 'checkin');
    await J.step('checkin-logged');
    await toastOff(J);
    // a walk, from Add to Today
    await tap(J, '#addBtn'); await J.waitFor('#addGrid');
    await J.step('add-to-today-sheet');
    await tap(J, '#addMore'); await J.waitFor('#ov [data-a="act"][data-k="walkeasy"]');
    await J.step('something-else-list');
    await tap(J, '#ov [data-a="act"][data-k="walkeasy"]'); await J.waitFor('#actLog');
    await J.step('walk-sheet');
    await tap(J, '#ov [data-a="act-min"][data-d="5"]'); await tap(J, '#ov [data-a="act-feel"][data-v="good"]'); await J.waitFor('#ov [data-a="act-feel"][data-v="good"].on');
    await J.step('walk-25-min-just-right');
    await tap(J, '#actLog'); await toastOn(J, 'easy walk logged'); await cards(J, 'walk');
    await J.step('walk-logged');
    await toastOff(J);
    // a stretch
    await tap(J, '#addBtn'); await J.waitFor('#addGrid');
    await tap(J, '#addMore'); await J.waitFor('#ov [data-a="filter"][data-cat="mobility"]');
    await tap(J, '#ov [data-a="filter"][data-cat="mobility"]'); await J.waitFor('#ov [data-a="act"][data-k="stretchfull"]');
    await J.step('stretch-list');
    await tap(J, '#ov [data-a="act"][data-k="stretchfull"]'); await J.waitFor('#actLog');
    await tap(J, '#ov [data-a="act-min"][data-d="-5"]'); await tap(J, '#ov [data-a="act-feel"][data-v="easy"]'); await J.waitFor('#ov [data-a="act-feel"][data-v="easy"].on');
    await J.fill('#ov [data-ovf="note"]', 'Hips felt tight');
    await J.step('stretch-sheet-filled');
    await tap(J, '#ov h2');
    await tap(J, '#actLog'); await toastOn(J, 'stretch logged'); await cards(J, 'stretch');
    await J.step('stretch-logged');
    await toastOff(J);
    await J.step('train-after-logging');

    /* ---- cheers, both ways ---- */
    await sees(S, '#main .othertoday', 'Easy walk');
    await S.step('tyson-sees-jacquie-today');
    await tap(S, '#main .othertoday .orow:has-text("Easy walk") [data-a="cheer"]'); await toastOn(S, 'Cheer sent to Jacquie');
    await S.step('tyson-cheers-her-walk');
    await toastOff(S);
    await J.waitFor('#cheerNews');
    await J.step('jacquie-sees-the-cheer');
    await tap(J, '#main .othertoday [data-a="cheer"]'); await toastOn(J, 'Cheer sent to Tyson');
    await J.step('jacquie-cheers-his-treadmill');
    await toastOff(J);
    await S.waitFor('#cheerNews');
    await S.step('tyson-sees-her-cheer');

    /* ---- tomorrow: Join Tyson's track walk, then her own plan sheet ---- */
    for (const sel of ['#main [data-a="dayplan-open"]', '#main [data-a="dayplan-join"]']) { const t0 = Date.now(); const r = await J.loc(sel).tap({ trial: true, timeout: 3000 }).then(() => 'ok', e => 'FAIL'); console.log(sel, r, Date.now() - t0); }
    await J.ff(100); { const t0 = Date.now(); const r = await J.loc('#main [data-a="dayplan-join"]').tap({ trial: true, timeout: 3000 }).then(() => 'ok', e => 'FAIL'); console.log('after ff', r, Date.now() - t0); }
    await tap(J, '#main [data-a="dayplan-join"]'); await toastOn(J, 'Planned together with Tyson');
    await J.step('joined-tysons-track-walk');
    await toastOff(J);
    await S.waitFor('#main [data-together]');
    await S.step('tyson-sees-together');
    await tap(J, '#main [data-a="dayplan-open"]'); await J.waitFor('#planSheet');
    await J.step('plan-sheet-tomorrow');
    await tap(J, '#planSheet [data-a="dayplan-when"][data-v="pm"]'); await J.waitFor('#planSheet [data-a="dayplan-when"][data-v="pm"].on');
    await J.step('plan-evening-no-longer-together');
    await tap(J, '#planSheet [data-a="dayplan-when"][data-v="am"]'); await J.waitFor('#planSheet [data-a="dayplan-when"][data-v="am"].on');
    await J.step('plan-morning-again');
    await dbg(J);
  }
};
