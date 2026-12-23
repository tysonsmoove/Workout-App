// Version 45 checks: the new live workout look Tyson approved on Dec 21 (the rest screen, how each set felt, one Change
// button, the plates, the new figures, the machine photo beside How to). Every section uses the lab's account and phone
// (tests/lab/kit.js): iPhone 15, real taps, in WebKit and Chromium. Expected numbers are worked out in the comments.
//   A  the rest screen: on by default, what it says, its three colors, it waits on GO, the last set of a lift
//   B  how the set felt: easy, right, hard, the step it offers, Undo, what is saved, the finish screen, the coach
//   C  the Change button: its sheet, every row in it, the page for "Something hurts", closing it, the scroll it keeps
//   D  the plates beside the bar
//   E  the figures: one for every exercise and every machine for a walk or a ride, the muscles named, motion settings
//   F  the machine photo: a tile beside How to, full screen, taking one
//   G  Log Set is in view on every lift, on small phones too; a coach tip is solid; nothing runs off the side
//   H  the small pill is still there for whoever picks it, and the pill's card in Me > Workout
//   I  the finish screen: one card per lift, what went up
//   J  a swipe down closes a long coach chat, and the live workout's own sheets
//   K  the workout's own name: on the lift and rest screens, and on Train while it is minimized
//   L  while How to or Change is open nothing behind it takes a tap; a message never blocks what is under it
const { check, finish } = require('./helpers');
// Chromium runs the workout full screen, and a full-screen window cannot be resized
const size = async (S, v) => { await S.M(() => document.fullscreenElement ? document.exitFullscreen() : null); await S.page.setViewportSize(v); };
const K = require('./lab/kit');
const URL = process.env.ML_URL || 'http://127.0.0.1:8765/index.html';
const WED = K.WED, j = x => JSON.stringify(x);
const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
const engines = process.env.ML_BROWSER ? [process.env.ML_BROWSER] : ['webkit', 'chromium'];

// one phone in a live lift (Full Body A: squat first, 3 sets of 6 to 10, last time 145 lb × 10, 10, 10, so 150 lb today)
async function phone(engine, o) {
  o = o || {}; const extra = Object.assign({ ['profiles/tyson/plans/' + WED]: { v: 1, date: WED, plan: 'lift', at: K.at(WED, '12:00').toISOString() } }, o.docs);
  const W = K.world(K.seed({ settings: o.settings, tProfile: Object.assign({ tips: 'off' }, o.tProfile), docs: extra }));
  const S = await K.open(engine, W, { who: 'tyson', time: K.at(WED, '19:30'), url: URL, shots: false, timeout: 15000 }), h = { S, W };
  await S.page.route('**/_blob/**', r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="#456"/></svg>' }));
  h.ff = async ms => { await S.ff(ms); await S.wait(110); };
  h.greet = async () => { for (let k = 0, q = 0; k < 50 && q < 7; k++) { await h.ff(600); if (await S.M(() => !!window.MorningLaps.state.ov)) { q = 0; await S.tap('#ov:not([hidden]) [data-a="ov-close"]').catch(() => {}); } else q++; } };
  h.t = sel => S.M(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
  h.all = sel => S.M(s => Array.from(document.querySelectorAll(s)).map(e => e.textContent.replace(/\s+/g, ' ').trim()), sel);
  h.has = sel => S.M(s => !!document.querySelector(s), sel);
  h.draft = () => S.M(d => JSON.parse(JSON.stringify(window.MorningLaps.state.drafts[d] || null)), WED);
  h.slots = () => S.M(() => window.MorningLaps.wmSlots().map(x => x.key));
  h.color = () => S.M(() => document.getElementById('wm').dataset.rest);
  h.log = async () => { await S.tap('#wmLog'); await h.ff(700); };
  h.go = async () => { if (await h.has('#wmRestSkip')) { await S.tap('#wmRestSkip'); await h.ff(500); } };
  h.end = async () => { const t = S.trips.slice(); await S.close(); return t; };
  await h.greet(); await h.ff(9000); await h.greet();
  if (o.live !== false) { await S.tap('#planStart'); await S.waitFn(() => !!window.MorningLaps.wmState() && !document.getElementById('wm').hidden); await h.ff(3000); if (o.live !== 'warm') { await S.tap('#wm [data-a="wm-next"]'); await h.ff(800); } }
  return h;
}

const SECTIONS = {
  async A(B, open, C) {
    const h = await open(), S = h.S;
    C('A1 the squat starts at 150 lb × 10: 5 more than last time', (await h.t('#wmW')) === '150' && (await h.t('#wmR')) === '10', j([await h.t('#wmW'), await h.t('#wmR')]));
    await h.log(); // the rest for a big lift is 90 s
    C('A2 Log Set opens the full-screen rest without any setting', (await h.has('#wmRing')) && !(await h.has('#wmRestChip')) && !(await h.has('#wmLog')));
    C('A3 it says which set was logged', (await h.t('#wmRestSet')) === 'Set 1 logged: 150 lb × 10', await h.t('#wmRestSet'));
    C('A4 it counts down from the lift\'s own rest', /^1:(29|30)$/.test(await h.t('#wmRestTime')) && (await h.t('#wmRestOf')) === 'of 1:30', j([await h.t('#wmRestTime'), await h.t('#wmRestOf')]));
    C('A5 the next set is on it', /Next, set 2 of 3\s*150 lb × 10/.test(await h.t('#wmNextUp')) && (await h.t('#wmRestSkip')) === 'Start Set 2', j([await h.t('#wmNextUp'), await h.t('#wmRestSkip')]));
    await S.tap('#wmRestAdd'); await h.ff(200); C('A6 +15 adds 15 seconds', (await h.t('#wmRestOf')) === 'of 1:45', await h.t('#wmRestOf'));
    await S.tap('#wmRestLess'); await h.ff(200); C('A7 −15 takes them off', (await h.t('#wmRestOf')) === 'of 1:30', await h.t('#wmRestOf'));
    C('A8 plain while there is time', (await h.color()) === '' && (await h.t('#wmRestWord')) === 'Rest', j([await h.color(), await h.t('#wmRestWord')]));
    const lap = () => S.M(() => parseFloat(document.getElementById('wmRingFg').getAttribute('stroke-dasharray'))), f1 = await lap(); await h.ff(40000); const f2 = await lap();
    C('A9 the car goes round as the rest runs', f2 > f1 + 0.35 && f2 < 1, j([f1, f2]));
    for (let k = 0; k < 60 && (await h.color()) !== 'soon'; k++) await h.ff(1000);
    C('A10 yellow, "Get set", in the last 10 seconds', (await h.t('#wmRestWord')) === 'Get set' && /^0:(0\d|10)$/.test(await h.t('#wmRestTime')), j([await h.t('#wmRestWord'), await h.t('#wmRestTime')]));
    await h.ff(12000);
    C('A11 green, GO, at zero', (await h.color()) === 'go' && (await h.t('#wmRestTime')) === 'GO' && (await h.t('#wmRestWord')) === 'Green flag', j([await h.color(), await h.t('#wmRestTime')]));
    await h.ff(30000); C('A12 it waits there until tapped, and says how long over', (await h.has('#wmRing')) && /Set 2 is up · 0:\d\d over/.test(await h.t('#wmRestOf')), await h.t('#wmRestOf'));
    await h.go(); C('A13 Start Set 2 opens set 2', (await h.t('#wmLog')) === 'Log Set 2' && !(await h.has('#wmRing')), await h.t('#wmLog'));
    await h.log(); await h.go(); await h.log();
    const nm = await h.t('#wmNextUp b');
    C('A14 after a lift\'s last set the rest screen names the next lift and asks if it is taken', (await h.t('#wmRestSkip')) === 'Next Lift' && (await h.has('#wmNextTaken')) && !(await h.has('#wmBump')), j([nm, await h.t('#wmRestSkip')]));
    await h.go(); C('A15 Next Lift opens it', (await h.t('#wmName')) === nm && (await h.t('#wmLog')) === 'Log Set 1', j([nm, await h.t('#wmName')]));
    // a reload in the middle of a rest: it comes back where it was
    await h.log(); await S.reload(); await h.ff(1500); if (await h.has('#wmPill:not([hidden])')) { await S.tap('#wmPill'); await h.ff(600); }
    C('A16 a reload in the middle of a rest keeps the rest', (await h.has('#wmRing')) && /^1:|^0:/.test(await h.t('#wmRestTime')), j([await h.has('#wmRing'), await h.t('#wmRestTime')]));
    const trips = await h.end(); C('A17 no page errors', !trips.length, j(trips));
  },
  async B(B, open, C) {
    const h = await open(), S = h.S, press = () => S.M(() => Array.from(document.querySelectorAll('#wmFelt [aria-pressed="true"]')).map(b => b.dataset.f).join());
    await h.log(); // 10 reps, the top of 6 to 10: one step up (5 lb) is offered
    C('B1 a set at the top of its reps offers 5 lb more', (await h.t('#wmBump')) === '+5 lb' && /Top of your 6–10 reps/.test(await h.t('#wmNextUp')), await h.t('#wmNextUp'));
    C('B2 nothing is chosen for the person', (await press()) === '' && !(await h.draft()).setRate);
    await S.tap('#wmFelt [data-f="hard"]'); await h.ff(200);
    C('B3 Hard offers 5 lb less instead', (await press()) === 'hard' && (await h.t('#wmBump')) === '−5 lb', j([await press(), await h.t('#wmBump')]));
    C('B4 and changes no weight by itself', /150 lb × 10/.test(await h.t('#wmNextUp')), await h.t('#wmNextUp'));
    await S.tap('#wmBump'); await h.ff(200); C('B5 the step is taken with one tap: 145', /145 lb × 10/.test(await h.t('#wmNextUp')) && (await h.t('#wmBump')) === 'Undo', await h.t('#wmNextUp'));
    await S.tap('#wmBump'); await h.ff(200); C('B6 Undo puts 150 back', /150 lb × 10/.test(await h.t('#wmNextUp')) && (await h.t('#wmBump')) === '−5 lb', await h.t('#wmNextUp'));
    await S.tap('#wmBump'); await h.ff(200); await S.tap('#wmFelt [data-f="easy"]'); await h.ff(200);
    C('B7 changing the answer to Easy takes the step back and offers 5 more', /150 lb × 10/.test(await h.t('#wmNextUp')) && (await h.t('#wmBump')) === '+5 lb', await h.t('#wmNextUp'));
    await S.tap('#wmBump'); await h.ff(200); await h.go(); C('B8 the next set opens at the new weight', (await h.t('#wmW')) === '155', await h.t('#wmW'));
    C('B9 the answer is kept with the set', j((await h.draft()).setRate) === j({ squat: { 0: 'easy' } }), j((await h.draft()).setRate));
    await h.log(); await S.tap('#wmFelt [data-f="right"]'); await h.ff(200); C('B10 Right at the top of the reps offers no step', !(await h.has('#wmBump')), await h.t('#wmNextUp'));
    await S.tap('#wmFelt [data-f="right"]'); await h.ff(200); C('B11 a second tap clears it', (await press()) === '' && j((await h.draft()).setRate) === j({ squat: { 0: 'easy' } }), j((await h.draft()).setRate));
    await h.go(); C('B12 the step held for one set only: set 3 opens at what set 2 used', (await h.t('#wmW')) === '155', await h.t('#wmW'));
    await h.log(); await S.tap('#wmFelt [data-f="hard"]'); await h.ff(200);
    C('B13 the coach is told how the sets felt', /set 1 easy, set 3 hard/.test(await S.M(() => window.MorningLaps.liveContext(window.MorningLaps.state.pid))), (await S.M(() => window.MorningLaps.liveContext(window.MorningLaps.state.pid))).slice(0, 500));
    await S.tap('#wm [data-a="wm-finish"]').catch(() => {}); if (await h.has('#wmRestSkip')) { await h.go(); await S.tap('#wm [data-a="wm-finish"]'); } await h.ff(800);
    const on = () => S.M(() => Array.from(document.querySelectorAll('#wmRate .wm-raterow[data-k="squat"] [data-a="wm-rate"][aria-pressed="true"]')).map(b => b.dataset.f).join());
    C('B14 the finish screen starts from the last set\'s answer', (await on()) === 'hard', await on());
    await S.tap('#wmRate .wm-raterow[data-k="squat"] [data-f="right"]'); await h.ff(200); C('B15 and can be changed there', (await on()) === 'right', await on());
    await S.tap('#wmSave'); await h.ff(1500); const rec = h.W.store['sessions/' + WED];
    C('B16 both are saved: the rating chosen last, and how each set felt', rec && rec.rate && rec.rate.squat.f === 'right' && j(rec.setRate) === j({ squat: { 0: 'easy', 2: 'hard' } }), j(rec && [rec.rate, rec.setRate]));
    const trips = await h.end(); C('B17 no page errors', !trips.length, j(trips));
  },
  async C(B, open, C) {
    let h = await open(), S = h.S; const s0 = await h.slots(), openIt = async () => { await S.tap('#wmChange'); await h.ff(400); };
    C('C1 one Change button, and none of the four old ones', (await h.has('#wmChange')) && !(await S.M(() => Array.from(document.querySelectorAll('#wm button')).some(b => /^(Swap|Taken|Not feeling this|Not at my gym)/.test(b.textContent.trim())))));
    await openIt(); const rows = await h.all('#wmChangeSheet .wm-row b');
    C('C2 its sheet: other lifts first, then taken, hurts, not at this gym, skip', j(rows) === j(['The machine is taken', 'Something hurts or feels off', 'My gym doesn\'t have it', 'Skip it today']) && (await h.all('#wmSwaps .wm-opt')).length === 3, j(rows));
    C('C3 every choice names the lift and what it weighed last time', (await h.all('#wmSwaps .wm-opt')).every(t => /(new for you|bodyweight|last time|the planned one)$/.test(t)), j(await h.all('#wmSwaps .wm-opt')));
    C('C4 the choices all train one of the squat\'s muscles', await S.M(() => { const L = window.MorningLaps, m = k => [].concat(L.primaryMus(k)); return Array.from(document.querySelectorAll('#wmSwaps [data-to]')).every(b => m(b.dataset.to).some(x => m('squat').includes(x))); }));
    await S.tap('#wmChangeSheetX'); await h.ff(400); C('C5 × closes it and changes nothing', !(await h.has('.wm-sheet')) && j(await h.slots()) === j(s0));
    await openIt(); const to = await S.M(() => document.querySelector('#wmSwaps [data-to]').dataset.to); await S.tap('#wmSwaps [data-to="' + to + '"]'); await h.ff(600);
    C('C6 a tap on a lift swaps it, today only', (await h.slots())[0] === to && !(await h.has('.wm-sheet')) && (await h.draft()).swaps.squat === to, j(await h.slots()));
    await openIt(); await S.tap('#wmSwaps [data-to="squat"]').catch(async () => { await S.tap('#wmSwapMore'); await h.ff(300); await S.tap('#wmSwaps [data-to="squat"]'); }); await h.ff(600); C('C7 and back to the planned one', j(await h.slots()) === j(s0), j(await h.slots()));
    await openIt(); await S.tap('#wmComeBack'); await h.ff(600); C('C8 "taken": the next lift now, this one after all the others (the coach\'s extra lift, the calf raise, is always last)', (await h.slots()).filter(k => k !== 'calf').slice(-1)[0] === 'squat' && (await h.t('#wmName')) !== 'Barbell back squat', j(await h.slots()));
    C('C9 the taken machine is noted with its hour, for the coach', ((await h.draft()).taken || []).some(x => x.ex === 'squat' && x.at), j((await h.draft()).taken));
    await openIt(); await S.tap('#wmNotFeel'); await h.ff(400);
    C('C10 "Something hurts" has its own page with the coach on it, and a way back', (await h.has('#wmTellCoach')) && (await h.has('#wmNfBack')) && (await h.t('#wmChangeSheet h2, #wmChangeSheet h3')) === 'Something feels off', await h.t('#wmChangeSheet'));
    await S.tap('#wmNfBack'); await h.ff(300); C('C11 Back goes to the first page', (await h.has('#wmNotFeel')) && !(await h.has('#wmNfBack')));
    await S.tap('#wmNotFeel'); await h.ff(300); await S.tap('#wmTellCoach'); await h.ff(800); C('C12 "Tell the coach what hurts" opens the coach over the workout', await S.M(() => !!window.MorningLaps.state.ov && window.MorningLaps.state.ov.type === 'chat'));
    await S.tap('#ov:not([hidden]) [data-a="ov-close"]'); await h.ff(800); if (await h.has('#wmChangeSheetX')) { await S.tap('#wmChangeSheetX'); await h.ff(300); }
    const at = await h.t('#wmName'); await openIt(); await S.tap('#wmSkipIt'); await h.ff(600); C('C13 Skip it today goes on to the next lift', (await h.t('#wmName')) !== at, j([at, await h.t('#wmName')]));
    let trips = await h.end(); C('C14 no page errors', !trips.length, j(trips));
    // the sheet stays where it was scrolled when something in it redraws the screen
    h = await open({ docs: { ['profiles/tyson/plans/' + WED]: { v: 1, date: WED, plan: 'lift', by: 'coach', title: 'Arms', at: WED + 'T12:00:00Z', workout: [{ key: 'dbcurl', sets: 3, reps: 10, w: 25 }, { key: 'pushdown', sets: 3, reps: 10, w: 40 }] } } }); S = h.S; // a curl has four others to swap to
    await size(S, { width: 375, height: 460 }); await h.ff(300); await S.tap('#wmChange'); await h.ff(400);
    const more = await h.has('#wmSwapMore'); if (more) { await S.M(() => { document.querySelector('#wmChangeSheet .wm-sheetin').scrollTop = 60; }); const a = await S.M(() => document.querySelector('#wmChangeSheet .wm-sheetin').scrollTop); await S.M(() => document.querySelector('#wmSwapMore').click()); await h.ff(300); const b = await S.M(() => document.querySelector('#wmChangeSheet .wm-sheetin').scrollTop); C('C15 "more" shows every choice and the sheet stays where it was', a > 0 && b === a && !(await h.has('#wmSwapMore')) && (await h.all('#wmSwaps .wm-opt')).length > 3, j([a, b])); }
    else C('C15 "more" shows every choice and the sheet stays where it was', false, await h.t('#wmChangeSheet'));
    trips = await h.end(); C('C16 no page errors', !trips.length, j(trips));
  },
  async D(B, open, C) {
    const h = await open(), S = h.S;
    // a 45 lb bar: 150 is 105 on the plates, 52.5 a side
    C('D1 the squat shows what goes on each side: 150 lb is 45 + 5 + 2.5', (await h.t('#wmPlates')) === '45 + 5 + 2.5 on each side', await h.t('#wmPlates'));
    await S.tap('#wm [data-a="wm-w"][data-d="1"]'); await h.ff(200); // + moves a squat 10 lb: 160 is 115 on the plates, 57.5 a side
    const w = Number(await h.t('#wmW')); C('D2 it follows the weight', w === 160 && (await h.t('#wmPlates')) === '45 + 10 + 2.5 on each side', j([w, await h.t('#wmPlates')]));
    const p = await S.M(() => [45, 40, 135, 225, 47, 145, 315].map(x => window.MorningLaps.platesOf(x)));
    C('D3 the plates add up at every weight', j(p) === j([{ side: [], left: 0 }, null, { side: [45], left: 0 }, { side: [45, 45], left: 0 }, { side: [], left: 1 }, { side: [45, 5], left: 0 }, { side: [45, 45, 45], left: 0 }]), j(p));
    const bad = []; for (let i = 0; i < 9 && (await h.has('#wmNext')); i++) { await S.tap('#wmNext'); await h.ff(400); const r = await S.M(() => { const L = window.MorningLaps, k = L.wmSlots()[L.wmState().i].key; return [k, L.eqOf(k), !!document.getElementById('wmPlates')]; }); if ((r[1] === 'barbell') !== r[2]) bad.push(r); }
    C('D4 only barbell lifts show plates', !bad.length, j(bad)); const trips = await h.end(); C('D5 no page errors', !trips.length, j(trips));
  },
  async E(B, open, C) {
    let h = await open(), S = h.S;
    const no = await S.M(() => { const L = window.MorningLaps; return Object.keys(L.EX).filter(k => { try { return !/<svg/.test(L.fgSVG(k)); } catch (e) { return true; } }); });
    C('E1 every exercise in the app has a figure', !no.length, j(no));
    C('E2 the figure names the muscles that work', (await h.t('#wmDemo .figmus')) === 'Quads, Glutes', await h.t('#wmDemo .figmus'));
    C('E3 and lights them on the body', (await S.M(() => document.querySelectorAll('#wmDemo svg [class*="mus"], #wmDemo svg .on, #wmDemo svg [class*="lit"]').length)) > 0, await S.M(() => Array.from(new Set(Array.from(document.querySelectorAll('#wmDemo svg [class]')).map(e => e.getAttribute('class')))).join(' | ').slice(0, 300)));
    const pose = () => S.M(() => document.querySelector('#wmDemo svg').innerHTML), p1 = await pose(); await h.ff(700); const p2 = await pose(); C('E4 it moves', p1 !== p2);
    let trips = await h.end(); C('E5 no page errors', !trips.length, j(trips));
    h = await open({ tProfile: { motion: 'off' } }); S = h.S; const q1 = await S.M(() => document.querySelector('#wmDemo svg').innerHTML); await h.ff(1500); const q2 = await S.M(() => document.querySelector('#wmDemo svg').innerHTML); C('E6 with motion off it stands still', q1 === q2); trips = await h.end(); C('E7 no page errors', !trips.length, j(trips));
  },
  async F(B, open, C) {
    let h = await open(), S = h.S;
    C('F0 a page that cannot store photos offers no tile', !(await h.has('.wm-phototile')));
    await S.M(() => { const L = window.MorningLaps; L.caps.assets = { upload: async () => ({ id: 'ph0000000002' }), delete: async () => {} }; L.wmDraw(); }); await h.ff(200);
    C('F1 with no photo yet, a tile beside How to offers one', (await h.has('#wmPhotoAdd')) && !(await h.has('#wmPhotoTile')));
    const near = await S.M(() => { const a = document.querySelector('#wmDemo [data-a="wm-how"], #wmHowBtn, #wmDemo button').getBoundingClientRect(), b = document.getElementById('wmPhotoAdd').getBoundingClientRect(); return { same: Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < 3, size: [Math.round(b.width), Math.round(b.height)], apart: b.left >= a.right }; });
    C('F2 it is a full-size button in the same row, not on top of How to', near.same && near.apart && near.size[0] >= 44 && near.size[1] >= 44, j(near)); await h.end();
    h = await open({ tProfile: { gear: { squat: { photo: 'ph0000000001', note: 'Seat 4, pin 7, feet high and wide' } } } }); S = h.S;
    C('F3 with a photo saved the tile shows it', (await h.has('#wmPhotoTile')) && !(await h.has('#wmPhotoAdd')));
    C('F4 the person\'s own settings are on the lift', (await h.t('#wm .myset')) === 'My settings: Seat 4, pin 7, feet high and wide', await h.t('#wm .myset'));
    await S.tap('#wmPhotoTile'); await h.ff(600); const full = await S.M(() => { const f = document.querySelector('.wm-photofull'), i = f && f.querySelector('img'); if (!i) return null; const F = f.getBoundingClientRect(), I = i.getBoundingClientRect(); return { w: Math.round(F.width - innerWidth), h: Math.round(F.height - innerHeight), img: Math.round(I.height) }; });
    C('F5 a tap opens it full screen', full && full.w === 0 && full.h === 0 && full.img > 400, j(full));
    await S.tap('.wm-photofull [data-a="wm-photox"], .wm-photobar .wm-btn'); await h.ff(400); C('F6 × closes it, back on the lift', !(await h.has('.wm-photofull')) && (await h.has('#wmLog'))); const trips = await h.end(); C('F7 no page errors', !trips.length, j(trips));
  },
  async G(B, open, C) {
    const gear = {}; ['squat', 'dbbench', 'latpull', 'cablecurl', 'legcurl', 'calf', 'legraise'].forEach(k => { gear[k] = { photo: 'ph0000000001', note: 'Seat 4, pin 7, feet high and wide, slow on the way down' }; });
    for (const rv of ['full', 'pill']) {
      const h = await open({ tProfile: { gear, motion: 'off', workout: { restView: rv } } }), S = h.S, bad = [], sizes = [[393, 659], [390, 700], [375, 560]];
      const look = async tag => { for (const [w, y] of sizes) { await size(S, { width: w, height: y }); await S.wait(60); const r = await S.M(() => { const b = document.querySelector('#wm .wm-body'), l = document.querySelector('#wmLog'); if (!b || !l) return null; const B = b.getBoundingClientRect(), L = l.getBoundingClientRect(); return { over: Math.round(L.bottom - B.bottom), wide: b.scrollWidth - b.clientWidth, right: Math.round(L.right - innerWidth) }; }); if (!r || r.over > 0 || r.wide > 0 || r.right > 0) bad.push([tag, w + '×' + y, r]); } await size(S, { width: 393, height: 659 }); await S.wait(60); };
      for (let i = 0; i < 8; i++) { const nm = await h.t('#wmName'); await look(nm); await h.log(); await h.go(); await look(nm + ', set 2'); if (!(await h.has('#wmNext'))) break; await S.tap('#wmNext'); await h.ff(400); }
      C('G1 ' + rv + ' rest: Log Set is in view on every lift at three phone sizes, and nothing runs off the side', !bad.length, j(bad.slice(0, 6))); const trips = await h.end(); C('G2 ' + rv + ' rest: no page errors', !trips.length, j(trips));
    }
    const h = await open({ tProfile: { tips: 'some' } }), S = h.S; for (let k = 0; k < 8 && !(await h.has('.tipb:not([hidden])')); k++) await h.ff(500);
    const bg = await S.M(() => { const t = document.querySelector('.tipb:not([hidden])'); if (!t) return 'no tip'; const m = getComputedStyle(t).backgroundColor.match(/[\d.]+/g); return m.length < 4 ? 1 : Number(m[3]); }); C('G3 a coach tip over the workout is solid, so no text shows through it', bg === 1, String(bg));
    // V45-8: a tip never sits on a message with Undo (a swap's), and a new one waits for it to go
    const tips = () => S.M(() => { const b = document.getElementById('tipb'), t = document.getElementById('toast'); return { tip: b && !b.hidden ? b.textContent.trim() : '', msg: !t.hidden }; });
    await h.ff(8000); await S.tap('#wmChange'); await S.waitFor('#wmSwaps'); await S.tap('#wmSwaps [data-a="wm-swapto"]'); await S.waitFor('#toast.act:not([hidden])'); await S.M(() => window.MorningLaps.tipPush({ live: true, lvl: 'some', text: 'A tip for the test.' })); await h.ff(900);
    let tp = await tips(); C('G4 a coach tip does not come up over "Swapped to …  Undo"', tp.msg && !tp.tip, j(tp)); for (let k = 0; k < 14 && !(await tips()).tip; k++) await h.ff(1000);
    tp = await tips(); C('G5 it comes up once the message has gone', !tp.msg && tp.tip === 'A tip for the test.', j(tp)); const gt = await h.end(); C('G6 no page errors', !gt.length, j(gt));
  },
  async H(B, open, C) {
    const h = await open({ tProfile: { workout: { restView: 'pill' } } }), S = h.S; await h.log();
    C('H1 whoever picked the small pill still gets it, with set 2 ready under it', (await h.has('#wmRestChip')) && !(await h.has('#wmRing')) && (await h.t('#wmLog')) === 'Log Set 2', await h.t('#wmLog'));
    const m = await S.M(() => { const c = document.getElementById('wmRestChip').getBoundingClientRect(); return [Math.round(c.left), Math.round(innerWidth - c.right)]; }); C('H2 the pill keeps clear of the edge of the screen', m[0] >= 8 && m[1] >= 8, j(m));
    const trips = await h.end(); C('H3 no page errors', !trips.length, j(trips));
  },
  // CS1 (Tyson): a swipe down on a long coach chat over the workout closes the chat; inside the chat it scrolls to earlier messages
  async J(B, open, C) {
    const h = await open(), S = h.S, swipe = async (x, y, d) => { await S.M(([x0, y0, dy]) => { const el = document.elementFromPoint(x0, y0), ev = (n, y1) => { const e = new Event(n, { bubbles: true, cancelable: true }), t = [{ clientX: x0, clientY: y1, identifier: 1, target: el }]; Object.defineProperty(e, 'touches', { value: n === 'touchend' ? [] : t }); Object.defineProperty(e, 'changedTouches', { value: t }); el.dispatchEvent(e); }; ev('touchstart', y0); for (let i = 1; i <= 8; i++) ev('touchmove', y0 + dy * i / 8); ev('touchend', y0 + dy); }, [x, y, d]); await h.ff(600); };
    const box = sel => S.M(q => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height, top: r.top }; }, sel), openChat = async () => { await S.tap('#wm [data-a="chat-open"]'); await h.ff(700); await S.M(n => { const l = document.getElementById('chatList'); for (let i = 0; i < n; i++) { const p = document.createElement('p'); p.textContent = 'Message ' + i + ', long enough to take a line or two on the phone, so the chat is taller than its sheet.'; l.appendChild(p); } l.scrollTop = l.scrollHeight; }, 30); }, chat = () => S.M(() => { const o = window.MorningLaps.state.ov; return !!o && o.type === 'chat'; });
    await openChat(); const top = await S.M(() => document.getElementById('chatList').scrollTop); C('J1 the chat is long and scrolled down', top > 200 && (await chat()), String(top));
    const l = await box('#chatList'); await swipe(l.x, l.top + 60, 260); C('J2 a swipe inside the messages does not close it', await chat());
    const hd = await box('#chatSheet .ov-head'); await swipe(hd.x - 60, hd.y, 420); C('J3 a swipe down from its top edge closes it, however far it is scrolled', !(await chat()) && (await h.has('#wmLog')));
    await openChat(); const g = await box('#chatSheet .grab'); await swipe(g.x, g.y, 420); C('J4 from the grab handle too', !(await chat()));
    // the live workout's own sheets close the same way
    await S.tap('#wmChange'); await h.ff(400); let b = await box('#wmChangeSheet .wm-sheethead'); await swipe(b.x - 60, b.y, 300); C('J5 a swipe down closes Change', !(await h.has('#wmChangeSheet')) && (await h.has('#wmLog')));
    await S.tap('#wmHowBtn'); await h.ff(400); b = await box('#wmHowSheet .wm-sheethead'); await swipe(b.x - 60, b.y, 300); C('J6 and How to', !(await h.has('#wmHowSheet')) && (await h.has('#wmLog')));
    const trips = await h.end(); C('J7 no page errors', !trips.length, j(trips));
  },
  async K(B, open, C) {
    const h = await open({ docs: { ['profiles/tyson/plans/' + WED]: { v: 1, date: WED, plan: 'lift', by: 'coach', title: 'Quick pump', at: WED + 'T12:00:00Z', workout: [{ key: 'legpress', sets: 3, reps: 10, w: 200 }, { key: 'dbcurl', sets: 3, reps: 10, w: 25 }] } } }), S = h.S;
    C('K1 the name of the workout is on the lift screen', (await h.t('#wmWk')) === 'Quick pump', await h.t('#wmWk')); await h.log(); C('K2 and on the rest screen', (await h.t('#wmWk')) === 'Quick pump', await h.t('#wmWk')); await S.tap('#wmMin'); await h.ff(700);
    const row = await h.t('[data-row="draft"]'); C('K3 minimized, its draft on Train has the same name, not "Full Body A"', /Quick pump/.test(row || '') && !/Full Body/.test(row || ''), row); const trips = await h.end(); C('K4 no page errors', !trips.length, j(trips));
    const h2 = await open({ docs: { ['profiles/tyson/plans/' + WED]: { v: 1, date: WED, plan: 'lift', by: 'coach', title: 'Core', at: WED + 'T12:00:00Z', workout: [{ key: 'legraise', sets: 2, reps: 12 }, { key: 'dbcurl', sets: 2, reps: 10, w: 25 }] } } });
    const last = await h2.t('#wmLast'), why = await h2.t('#wmWhy'); C('K5 a first-time bodyweight lift says "First time." once', last === 'First time.' && !/First time/.test(why || '') , j([last, why])); const t2 = await h2.end(); C('K6 no page errors', !t2.length, j(t2));
  },
  async L(B, open, C) {
    const h = await open(), S = h.S;
    // what a finger finds at the middle of an element, and which controls behind an open sheet still take a tap
    const hit = sel => S.M(q => { const e = document.querySelector(q), r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (e === t || e.contains(t)); }, sel);
    const behind = () => S.M(() => Array.from(document.querySelectorAll('#wm button, #wm [data-a]')).filter(e => !e.closest('.wm-sheet') && getComputedStyle(e).pointerEvents !== 'none' && !e.closest('[inert]')).length);
    for (const [name, btn, sheet] of [['How to', '#wmHowBtn', '#wmHowSheet'], ['Change', '#wmChange', '#wmChangeSheet']]) {
      const b0 = await behind(); await S.tap(btn); await S.waitFor(sheet); await h.ff(500); const b1 = await behind();
      C('L1 ' + name + ': with the sheet open, nothing behind it takes a tap or is read out', b0 > 5 && b1 === 0, j([b0, b1]));
      await S.page.touchscreen.tap(196, 20); await S.waitFn(q => !document.querySelector(q), sheet).catch(() => {}); await h.ff(300); const b2 = await behind();
      C('L2 ' + name + ': a tap above the sheet closes it, and the screen takes taps again', !(await h.has(sheet)) && b2 === b0, j([b0, b2]));
    }
    // a swap puts a message with Undo over the figure
    await S.tap('#wmChange'); await S.waitFor('#wmSwaps'); await S.tap('#wmSwaps [data-a="wm-swapto"]'); await S.waitFor('#toast.act:not([hidden])'); await h.ff(500);
    const thr = await S.M(() => { const t = document.getElementById('toast'), r = t.getBoundingClientRect(), e = document.elementFromPoint(r.left + 14, r.top + r.height / 2); return !!e && !t.contains(e); });
    C('L3 a message over the live screen lets a tap through to what is under it', thr); C('L4 but its Undo takes the tap', await hit('#toast [data-a="swap-undo"]'));
    // V45-7: the figure under it still opens How to, from its middle; the swap stays
    // (with the longest name there is, which made the message two lines and put its Undo on the middle)
    const mid = await S.M(() => { document.querySelector('#toast span').firstChild.data = 'Swapped to Seated dumbbell shoulder press'; const r = document.querySelector('#wm .figtap').getBoundingClientRect(), t = document.getElementById('toast').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: Math.round(t.height), clear: t.right <= innerWidth && t.left >= 0 }; }), key0 = await S.M(() => window.MorningLaps.wmState().cur);
    await S.page.touchscreen.tap(mid.x, mid.y); await h.ff(600); C('L7 a tap on the middle of the figure opens How to and leaves the swap alone (V45-7)', (await h.has('#wmHowSheet')) && (await S.M(() => window.MorningLaps.wmState().cur)) === key0, j(mid)); C('L8 the message is one line across the screen', mid.h <= 50 && mid.clear, j(mid));
    await S.page.touchscreen.tap(196, 20); await S.waitFn(() => !document.querySelector('#wmHowSheet')).catch(() => {}); await h.ff(300);
    await S.tap('#toast [data-a="swap-undo"]'); await h.ff(500); C('L5 and undoes the swap', /undone/i.test(await h.t('#toast') || ''), await h.t('#toast')); const trips = await h.end(); C('L6 no page errors', !trips.length, j(trips));
  },
  async N(B, open, C) { // V45-9: the coach's line on the finish screen names the workout after this one
    const THU = '2026-12-10', wk = [{ key: 'legpress', sets: 3, reps: 10, w: 200 }, { key: 'latpull', sets: 3, reps: 10, w: 90 }];
    const line = async (two, plan) => { // finish with a set of one lift, or of two (two make it a lift day); plan: what tomorrow has planned
      const h = await open({ tProfile: { tips: 'some' }, docs: plan ? { ['profiles/tyson/plans/' + THU]: Object.assign({ v: 1, date: THU, plan: 'lift', at: K.at(WED, '12:00').toISOString() }, plan) } : {} }), S = h.S;
      await h.log(); await h.go(); if (two) { await S.tap('#wm [data-a="wm-next"]'); await h.ff(600); await h.log(); await h.go(); }
      await S.tap('#wm [data-a="wm-finish"]'); await h.ff(300);
      let tx = ''; for (let k = 0; k < 40 && !/ in \d+ min/.test(tx); k++) { tx = await S.M(() => { const b = document.getElementById('tipb'); return b && !b.hidden ? b.textContent.trim() : ''; }); if (!/ in \d+ min/.test(tx)) await h.ff(500); }
      const counts = await h.t('#wmCounts'); return { h, tx, counts }; };
    const [a, b, c, d] = await Promise.all([line(true), line(false), line(true, { by: 'coach', title: 'Easy Upper', workout: wk }), line(true, { no: ['legs'] })]);
    C('N1 after a Full Body A that counts, the next is Full Body B', a.counts === 'Counts as a lift day · Full Body A' && / Next: Full Body B\.$/.test(a.tx), j([a.counts, a.tx]));
    C('N2 one lift is not a lift day, so Full Body A is still next', a.tx !== b.tx && b.counts === 'Not a lift day yet · Full Body A' && / Next: Full Body A\.$/.test(b.tx), j([b.counts, b.tx]));
    C('N3 a workout the coach planned for tomorrow keeps its own name', / Next: Easy Upper\.$/.test(c.tx), c.tx);
    C('N4 a day with a body part left out: the right day, and what is left out', / Next: Full Body B · no legs\.$/.test(d.tx), d.tx);
    await a.h.S.tap('#wmSave'); await a.h.ff(1500); await a.h.S.tap('#wmDoneBtn'); await a.h.ff(800);
    C('N5 the app says the same once it is saved', /Next: Full Body B\./.test(await a.h.t('#dayLine') || ''), await a.h.t('#dayLine'));
    const trips = [].concat(...await Promise.all([a, b, c, d].map(x => x.h.end()))); C('N6 no page errors', !trips.length, j(trips));
  },
  async I(B, open, C) {
    const h = await open(), S = h.S; await h.log(); await h.go(); await h.log(); await h.go(); await S.tap('#wm [data-a="wm-finish"]'); await h.ff(900);
    const row = await h.t('#wmRate .wm-raterow[data-k="squat"]');
    C('I1 the finish screen has a card per lift with its picture and its sets', /Barbell back squat/.test(row) && /150 × 10, 150 × 10/.test(row) && (await S.M(() => !!document.querySelector('#wmRate .wm-raterow[data-k="squat"] svg'))), row);
    C('I2 it says what went up: 150 is 5 more than 145', /Up 5 lb from last time/.test(row), row);
    C('I3 only lifts with a set are on it', (await h.all('#wmRate .wm-raterow')).length === 1);
    await S.tap('#wmSave'); await h.ff(1500); C('I4 it saves', !!h.W.store['sessions/' + WED] && h.W.store['sessions/' + WED].ex.squat.reps.filter(x => x !== '' && x != null).length === 2, j((h.W.store['sessions/' + WED] || {}).ex));
    const trips = await h.end(); C('I5 no page errors', !trips.length, j(trips));
  }
};

(async () => {
  for (const en of engines) {
    const B = en === 'webkit' ? 'WK' : 'CR', opened = [];
    const open = async o => { const h = await phone(en, o); opened.push(h); return h; };
    for (const tag of Object.keys(SECTIONS)) {
      if (only && !only.includes(tag)) continue;
      try { await SECTIONS[tag](B, open, (name, ok, detail) => check(B + ' ' + name, ok, detail)); } catch (e) { if (process.env.ML_STACK) console.log(e.stack); check(B + ' ' + tag + ' ran to the end', false, String(e && e.message || e).split('\n').slice(0, 7).join(' ')); }
      for (const h of opened.splice(0)) await h.S.close().catch(() => {});
    }
  }
  await K.closeBrowsers(); process.exit(finish('v45') ? 1 : 0);
})();
