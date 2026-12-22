// Version 44 checks: the bugs of the Dec 21 review (V44-1 to V44-33 in docs/DELIBERATE-FIXES.md) and the coach upgrades
// Tyson asked for on Dec 21 (the model and effort it answers with, the live numbers it is told, the live questions, and a
// photo that never reached it). Every section uses the lab's account and phone (tests/lab/kit.js): iPhone 15, real taps, in
// WebKit and Chromium. Expected numbers are worked out in the comments, never read back from the app.
//   A  coach, live: bad sets refused, sets past the maximum refused, two swaps and one Undo, a swap then a rebuild, Undo all
//      keeps sets logged since, park and Undo
//   B  coach, any day: sleep on the waking day, "sore from Monday" stays today, unknown exercises and wild weights named,
//      a plan on a coming day undone and cancelled, a check-in's memory note undone, muscle names
//   C  coach replies: the profile switched before the answer, a reply cut short, a photo that failed, model and effort
//   D  what the coach is told during a lift, and the questions it suggests
//   E  live: each set's own weight, delete, first-time reps, the climb, the bump, 0 reps, Finish and Back
//   F  live: "too easy" from the last session only, mixed weights in Last and History, assisted lifts
//   G  live: stretches count time spent, a second run adds up, after midnight, adding to a saved workout, tips
const { check, finish } = require('./helpers');
const K = require('./lab/kit');
const URL = process.env.ML_URL || 'http://127.0.0.1:8765/index.html';
const WED = K.WED, YES = '2026-12-08', THU = '2026-12-10', FRI = '2026-12-11', j = x => JSON.stringify(x);
const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
const engines = process.env.ML_BROWSER ? [process.env.ML_BROWSER] : ['webkit', 'chromium'];
const plan = d => ({ v: 1, date: d, plan: 'lift', at: K.at(d, '12:00').toISOString() });

// one phone on the lab's account. o: docs (object, or a function of the seed's sessions), who, day, hh, W, live ('lift' or 'warm')
async function phone(engine, o) {
  o = o || {}; const day = o.day || WED, extra = o.docs;
  const W = o.W || K.world(K.seed({ settings: o.settings, tProfile: Object.assign({ workout: { restView: 'pill' } }, o.tProfile), jProfile: Object.assign({ workout: { restView: 'pill' } }, o.jProfile), // version 45 made the full-screen rest the default; these checks use the small pill
    docs: s => Object.assign(o.noPlan ? {} : { ['profiles/tyson/plans/' + day]: plan(day) }, typeof extra === 'function' ? extra(s) : extra || {}) }));
  const S = await K.open(engine, W, { who: o.who || 'tyson', time: K.at(day, o.hh || '19:30'), url: URL, shots: false, timeout: 15000 });
  const h = { S, W };
  h.ff = async ms => { await S.ff(ms); await S.wait(110); };
  h.greet = async () => { for (let k = 0, q = 0; k < 50 && q < 7; k++) { await h.ff(600); if (await S.M(() => !!window.MorningLaps.state.ov)) { q = 0; await S.tap('#ov:not([hidden]) [data-a="ov-close"]').catch(() => {}); } else q++; } };
  h.t = sel => S.M(s => { const e = document.querySelectorAll(s); return e.length ? e[e.length - 1].textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
  h.live = () => S.M(() => { const g = s => { const e = document.querySelector('#wm ' + s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }; return { name: g('#wmName'), target: g('#wmTarget'), last: g('#wmLast'), why: g('#wmWhy'), W: g('#wmW'), R: g('#wmR'), pips: [...document.querySelectorAll('#wm .wm-pip')].map(x => x.textContent.replace(/\s+/g, ' ').trim()).join(' ') }; });
  h.draft = d => S.M(x => JSON.parse(JSON.stringify(window.MorningLaps.state.drafts[x] || null)), d || day);
  h.slots = () => S.M(() => window.MorningLaps.wmSlots().map(x => x.key));
  h.log = async () => { await S.tap('#wmLog'); await h.ff(900); };
  h.pad = async (f, v) => { await S.tap(f); await S.waitFor('#wmPad'); for (const c of String(v)) await S.tap('#wmPad [data-k="' + c + '"]'); await S.tap('#wmPadOk'); await h.ff(150); };
  h.pr = () => S.M(() => { const e = document.querySelector('.prfx'); return e ? e.textContent : null; });
  h.sess = d => W.store[(o.who === 'jacquie' ? 'profiles/jacquie/' : '') + 'sessions/' + (d || day)];
  h.to = async key => { for (let i = 0; i < 12; i++) { if (await S.M(k => { const L = window.MorningLaps, w = L.wmState(), p = L.wmSlots()[w.i]; return !!p && p.key === k; }, key)) return true; await S.tap('#wmNext'); await h.ff(600); } return false; };
  // the coach: S.send runs a script of tool calls through the page's own tools and answers with the text given
  h.openChat = async () => { if (h.isLive) { if (!(await S.M(() => !!window.MorningLaps.state.ov && window.MorningLaps.state.ov.type === 'chat'))) { await S.tap('#wm [data-a="chat-open"]'); await h.ff(600); } } else if (!(await S.M(() => location.hash === '#coach'))) { await h.greet(); await S.tab('coach'); await h.ff(900); } };
  h.p = () => (h.isLive ? '#ov ' : '');
  h.send = async (text, script, reply, mid) => {
    await h.openChat(); await S.M(([s, r]) => { window.__chatScript = s; window.__chatText = r; window.__chatToolOut = null; }, [script || [], (reply || 'Okay.') + '\nMEMORY: x']);
    await S.fill(h.p() + '#chatText', text); await S.loc(h.p() + '#chatSend').click(); if (mid) await mid(); for (let i = 0; i < 7; i++) await h.ff(400);
    return S.M(() => { const L = window.MorningLaps, m = L.chatMsgs(L.state.pid).slice(-1)[0], a = (window.__chatAsked || []).slice(-1)[0]; return JSON.parse(JSON.stringify({ tool: window.__chatToolOut, last: m, input: a ? a.input : '', rows: ((m && m.cards) || []).map(c => (c.rows || []).map(x => x.text)).flat() })); });
  };
  h.undo = async () => { await S.page.locator(h.p() + '.donecard [data-a="auto-undo"]').last().click(); for (let i = 0; i < 3; i++) await h.ff(400); const ask = await h.t('#autoAsk'); return ask; };
  h.undoAll = async () => { await S.page.locator('[data-a="auto-undo"][data-yes="all"]').last().click(); for (let i = 0; i < 3; i++) await h.ff(400); };
  h.chips = () => S.M(p => Array.from(document.querySelectorAll(p + '#chatChips button')).map(b => b.textContent.trim()), h.p());
  h.shut = async () => { await S.tap('#ov:not([hidden]) [data-a="ov-close"]').catch(() => {}); await h.ff(800); };
  h.end = async () => { const t = S.trips.slice(); await S.close(); return t; };
  await h.greet(); if (o.live) { await h.ff(9000); await h.greet(); await S.tap('#planStart'); await S.waitFn(() => !!window.MorningLaps.wmState() && !document.getElementById('wm').hidden); await h.ff(3000); h.isLive = true; if (o.live !== 'warm') { await S.tap('#wm [data-a="wm-next"]'); await h.ff(1000); } }
  return h;
}
const err = x => String((x && x.error) || '');

const SECTIONS = {
  async A(B, open, C) {
    let h = await open({ live: true }), S = h.S;
    const all = await h.slots(); // Full Body A: squat first, dumbbell bench and lat pulldown in it
    C('A1 the seed workout has the lifts this section uses', ['squat', 'dbbench', 'latpull'].every(k => all.includes(k)), j(all));
    // V44-1: each of these used to be saved, and then the whole workout could not be
    const set = (sets, ex) => ({ tool: 'live_workout', args: { action: 'sets', exercise: ex || 'dbbench', sets } });
    let r = await h.send('bench', [set([{ reps: 10 }]), set([{ weight: -30, reps: 10 }]), set([{ weight: 30, reps: 0 }]), set([{ weight: 30 }]), set([]), { tool: 'live_workout', args: { action: 'sets', exercise: 'dbbench' } }]);
    C('A2 sets with no weight, a minus weight, 0 or no reps, or none at all are refused (V44-1)', r.tool.length === 6 && r.tool.every(x => err(x)), j(r.tool));
    C('A3 and nothing of them is in the workout', !(((await h.draft()).ex.dbbench || {}).reps || []).some(x => x !== '' && x != null), j((await h.draft()).ex.dbbench));
    r = await h.send('squat: 3 sets of 10 at 150', [set([{ weight: 150, reps: 10 }, { weight: 150, reps: 10 }, { weight: 150, reps: 10 }], 'squat')]);
    C('A4 good sets are logged', (await h.draft()).ex.squat.reps.filter(x => Number(x) === 10).length === 3, j((await h.draft()).ex.squat));
    r = await h.send('and 3 more', [set([{ weight: 150, reps: 10 }, { weight: 150, reps: 10 }, { weight: 150, reps: 10 }], 'squat')]);
    C('A5 3 logged and 3 more is over the 5 the app keeps: refused, with the count (V44-31)', /3 of 5 sets/.test(err(r.tool[0])) && (await h.draft()).ex.squat.reps.filter(x => x !== '' && x != null).length === 3, j(r.tool));
    // V44-3: two swaps in one message, one Undo
    const before = await h.slots();
    r = await h.send('swap both', [{ tool: 'swap_exercise', args: { from: 'latpull', to: 'seatedrow', when: 'today' } }, { tool: 'swap_exercise', args: { from: 'dbbench', to: 'chestpress', when: 'today' } }]);
    let now = await h.slots(); C('A6 both swaps are in the workout', now.includes('seatedrow') && now.includes('chestpress') && !now.includes('latpull') && !now.includes('dbbench'), j(now));
    let ask = await h.undo(); C('A7 Undo does not claim something changed since (V44-3)', !ask, ask);
    C('A8 and the list is exactly as it was', j(await h.slots()) === j(before), j(await h.slots()));
    r = await h.send('what now?', []); C('A9 the coach is told the card was undone, not applied (V44-9)', /undone/i.test(r.input) && !/seated[^\n]*\(applied\)/i.test(r.input));
    let trips = await h.end(); C('A10 no page errors', !trips.length, j(trips));

    // V44-2 on a lift with sets logged; park and Undo
    h = await open({ live: true }); S = h.S; await h.log(); const b2 = await h.slots();
    await h.send('swap this one', [{ tool: 'swap_exercise', args: { from: 'current', to: 'legpress', when: 'today' } }]); C('A11 the swap is made', (await h.slots()).includes('legpress'), j(await h.slots()));
    await h.undo(); let d = await h.draft(); C('A12 Undo after a logged set: the leg press is gone and the squat keeps its set and its 3 sets (V44-2)', j(await h.slots()) === j(b2) && Number(d.ex.squat.reps[0]) > 0 && !(d.cut && d.cut.squat), j([await h.slots(), d.cut, d.ex.squat]));
    await h.send('bench later', [{ tool: 'live_workout', args: { action: 'park', exercise: 'dbbench' } }]); const parked = j(await h.slots()); await h.undo(); C('A13 "come back to it later" and Undo: back in its place', parked !== j(b2) && j(await h.slots()) === j(b2) && !(((await h.draft()).park || []).length), parked);
    await h.end();

    // V44-6 and V44-25
    h = await open({ live: true }); S = h.S;
    await h.send('swap bench, no shoulders', [{ tool: 'swap_exercise', args: { from: 'dbbench', to: 'chestpress', when: 'today' } }, { tool: 'change_today', args: { drop: ['shoulders'] } }]);
    now = await h.slots(); C('A14 a swap and "no shoulders" in one message: the swap stays (V44-6)', now.includes('chestpress') && !now.includes('dbbench') && !now.some(k => /shoulder|lateral/.test(k)), j(now));
    await h.shut(); await h.to('chestpress'); await h.pad('#wmW', 100); await h.log(); await h.ff(95000); await h.log(); await h.openChat();
    ask = await h.undo(); if (ask) await h.undoAll(); d = await h.draft(); const n = Object.values(d.ex).reduce((a, e) => a + e.reps.filter(x => x !== '' && x != null).length, 0);
    C('A15 Undo all, after 2 more sets were logged: both sets are kept (V44-25)', n === 2, j(d.ex)); await h.end();
  },
  async B(B, open, C) {
    let h = await open({ docs: { ['profiles/tyson/sleep/' + YES]: { v: 1, date: YES, bed: '22:00', wake: '06:00', mins: 480, hours: 8, feel: 'good', src: 'manual', at: YES + 'T12:00:00.000Z' } } }), S = h.S;
    let r = await h.send('I slept 11 to 6 last night', [{ tool: 'log_it', args: { entries: [{ type: 'sleep', date: WED, bed: '23:00', wake: '06:00' }] } }]);
    let sl = await S.M(() => JSON.parse(JSON.stringify(window.MorningLaps.state.data.tyson.sleep)));
    C('B1 last night is saved on the morning they woke, and the night before stays (V44-5)', sl[WED] && sl[WED].bed === '23:00' && sl[YES] && sl[YES].bed === '22:00', j(sl));
    const acts = dd => ((h.sess(dd) || {}).acts || []).map(a => a.name + ' ' + a.min).join(', ');
    r = await h.send('My legs are sore from Monday. Just did 20 minutes on the bike', [{ tool: 'log_it', args: { entries: [{ type: 'activity', activity: 'bike', minutes: 20, date: 'today' }] } }]);
    C('B2 "sore from Monday. Just did 20 minutes on the bike" is today\'s ride (V44-4)', /20/.test(acts(WED)) && !/20/.test(acts('2026-12-07')) && !/20/.test(acts(YES)), j([acts(WED), acts(YES), acts('2026-12-07'), r.tool]));
    r = await h.send('Biked 25 minutes. Plan legs for Friday', [{ tool: 'log_it', args: { entries: [{ type: 'activity', activity: 'bike', minutes: 25, date: WED }] } }, { tool: 'plan_day', args: { date: FRI, plan: 'lift' } }]);
    C('B3 a ride today and a plan for the coming Friday (Dec 11) in one message', /25/.test(acts(WED)) && (h.W.store['profiles/tyson/plans/' + FRI] || {}).plan === 'lift' && !r.tool.some(err), j([r.tool, acts(WED)]));
    r = await h.send('Take Friday off the plan', [{ tool: 'log_it', args: { entries: [{ type: 'delete', what: 'plan', date: FRI }] } }]);
    const asked = !r.tool.some(err) && (h.W.store['profiles/tyson/plans/' + FRI] || {}).plan === 'lift'; await S.page.locator('#chatList [data-a="log-go"]').last().click(); await h.ff(400); await S.page.locator('#chatList button', { hasText: 'Delete and log' }).last().click(); for (let i = 0; i < 4; i++) await h.ff(400);
    C('B4 a plan on a coming day can be cancelled: the card asks first, then does it (V44-26)', asked && !(h.W.store['profiles/tyson/plans/' + FRI] || {}).plan, j([r.tool, h.W.store['profiles/tyson/plans/' + FRI]]));
    r = await h.send('Plan legs tomorrow', [{ tool: 'plan_workout', args: { date: THU, title: 'Leg day', exercises: [{ exercise: 'Leg press', sets: 3, reps: 12, weight: 150 }, { exercise: 'Zorbo lift', sets: 3, reps: 8, weight: 135 }] } }]);
    C('B5 an exercise the app does not know is named back to the coach (V44-7)', /Zorbo lift/.test(j(r.tool)), j(r.tool));
    r = await h.send('Plan arms Friday', [{ tool: 'plan_workout', args: { date: FRI, title: 'Arms', exercises: [{ exercise: 'Hammer curl', sets: 3, reps: 10, weight: 99999 }] } }]);
    C('B6 a weight no one lifts is refused', !!err(r.tool[0]) && !JSON.stringify(h.W.store['profiles/tyson/plans/' + FRI] || {}).includes('99999'), j(r.tool));
    r = await h.send('wiped, and my knee hurts', [{ tool: 'check_in', args: { feeling: 'tired', pain: 'my knee hurts', area: 'knee' } }]);
    const notes = () => S.M(() => JSON.stringify(window.MorningLaps.memNotes('tyson'))); const with1 = await notes(); let ask = await h.undo(); if (ask) await h.undoAll();
    C('B7 Undo of a check-in takes its memory note too (V44-10)', /knee/.test(with1) && !/knee/.test(await notes()), [with1, await notes()].join(' | '));
    r = await h.send('hi', []); C('B8 "Calves are under their weekly sets", not "Calves is" (V44-12)', !/(Calves|Quads|Hamstrings|Glutes|Biceps|Triceps|Shoulders) is under/.test(r.input), (r.input.match(/[^\n.]* is under[^\n.]*/) || [''])[0]);
    const days = await S.M(() => { const f = window.MorningLaps.textDays; return ['Just did 20 minutes on the bike', 'I walked yesterday', 'Did legs on Monday'].map(t => JSON.stringify(f(t))); });
    C('B9 a day that is said still counts: yesterday, Monday', days[1].includes(YES) && days[2].includes('2026-12-07'), j(days));
    const trips = await h.end(); C('B10 no page errors', !trips.length, j(trips));
  },
  async C(B, open, C) {
    let h = await open({}), S = h.S;
    // the options the coach's call is made with, a cut reply, and a reply held after its tools ran
    const wrap = () => S.M(() => { const L = window.MorningLaps, old = L.caps.sample, w = async (i, o) => { const { model, modelTier, effort, tools } = o || {}; if (tools) (window.__opts = window.__opts || []).push({ model, modelTier, effort }); const r = await old(i, o); if (window.__holdAfter) await new Promise(res => { window.__rel = res; }); return window.__cut ? { ...r, truncated: true } : r; }; Object.assign(w, old); L.caps.sample = w; });
    await wrap(); let r = await h.send('hello', []);
    const o = await S.M(() => window.__opts.slice(-1)[0]); C('C1 the coach asks for a named model at medium effort, and the default tier when it cannot be used (Tyson, Dec 21)', /^claude-opus-/.test(o.model || '') && o.effort === 'medium' && o.modelTier === 'default', j(o));
    await S.M(() => { window.__cut = true; }); r = await h.send('Tell me a lot', [], 'Here is the first half of a long');
    C('C2 a reply cut off at the length limit says so, with a button for the rest (V44-11)', /That reply was cut short/.test(await h.t('.chatcut') || '') && await S.has('.chatcut button'), await h.t('.chatcut'));
    await S.M(() => { window.__cut = false; window.__chatText = 'Here is the rest.\nMEMORY: x'; }); await S.tap('.chatcut button'); for (let i = 0; i < 7; i++) await h.ff(400);
    C('C3 the button gets another reply, and the line goes once that is not the last one', /Here is the rest/.test(await h.t('#chatList')) && !(await S.has('.chatcut button')), (await h.t('#chatList')).slice(-200));
    // V43-L6: a photo that never got there
    const png = require('fs').readFileSync(require('path').join(__dirname, 'lab', 'flows', '..', '..', '..', 'package.json')) && Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    await S.page.setInputFiles('#chatPhoto', { name: 'machine.png', mimeType: 'image/png', buffer: png }); await S.waitFor('#chatPhotoChip'); await S.M(() => { window.__sampleMode = 'badimage'; });
    await h.send('What machine is this?', []); await S.M(() => { window.__sampleMode = 'ok'; });
    if (await S.has('#chatPhotoChip [data-a="chat-photo-x"], #chatPhotoChip button')) await S.tap('#chatPhotoChip button');
    r = await h.send('So how do I use it?', []); C('C4 after a photo that could not be sent, the coach is told it never saw it (V43-L6)', /could not be sent: you never saw it/.test(r.input) && !/What machine is this\?[^\n]*\[sent a photo with/.test(r.input), (r.input.match(/[^\n]*What machine is this[^\n]*/g) || []).join(' || ').slice(0, 500));
    // V44-8: the profile switched after the tools ran and before the reply
    const st = j(h.W.store['sessions/' + WED] || null);
    await S.M(() => { window.__holdAfter = true; window.__chatScript = [{ tool: 'log_it', args: { entries: [{ type: 'activity', activity: 'bike', minutes: 20, date: 'today' }] } }]; window.__chatText = 'Logged 20 minutes on the bike.\nMEMORY: x'; });
    await S.fill('#chatText', '20 min on the bike'); await S.loc('#chatSend').click(); await h.ff(600);
    await S.tap('#whoBtn'); await h.ff(800); await S.tap('#ov [data-a="who-pick"][data-pid="jacquie"]'); await h.ff(800); await S.M(() => { window.__holdAfter = false; window.__rel(); }); for (let i = 0; i < 6; i++) await h.ff(400);
    const last = await S.M(() => window.MorningLaps.chatMsgs('tyson').slice(-1)[0].text); C('C5 the profile switched before the reply: the chat ends by saying nothing was saved, and nothing was (V44-8)', /Nothing was saved: the profile was switched before the reply came back\.$/.test(last.trim()) && j(h.W.store['sessions/' + WED] || null) === st, last);
    const trips = await h.end(); C('C6 no page errors', !trips.length, j(trips));
  },
  async D(B, open, C) {
    let h = await open({ live: 'warm' }), S = h.S, r;
    const lv = x => (x.input.match(/WORKOUT IN PROGRESS[^\n]*/) || [''])[0];
    await S.tap('#wmMin'); await h.ff(700); await S.tab('coach'); await h.ff(900); h.isLive = false; C('D1 on the warm-up the questions are about starting', j(await h.chips()) === j(['What\'s my first lift?', 'How long should I warm up?', 'Make it shorter today', 'I\'m sore']), j(await h.chips()));
    await S.tap('#wmPill'); await h.ff(700); h.isLive = true; await S.tap('#wm [data-a="wm-next"]'); await h.ff(1000); await h.openChat();
    C('D2 a lift with nothing logged: its starting weight and how to do it', (await h.chips()).includes('What weight should I start at?') && (await h.chips()).includes('Swap this one') && !(await h.chips()).includes('What should I do today?'), j(await h.chips()));
    r = await h.send('What weight should I start at?', []); // seed: squat 145 × 10/10/10 last time, so 150 today
    C('D3 the coach is told the target, the next set and last time', /Current exercise: Barbell back squat/.test(lv(r)) && /Next set on their screen: 150 lb × 10/.test(lv(r)) && /Last time \(Fri Dec 4\): 145 × 10\/10\/10/.test(lv(r)) && /Not resting/.test(lv(r)), lv(r));
    C('D4 and never that nothing is happening today', !/nothing logged yet/.test(r.input.split('--- EARLIER')[0].match(/Tyson logged today[^\n]*/)[0]) && /running right now/.test(r.input), (r.input.match(/Tyson logged today[^\n]*/) || [''])[0]);
    await h.shut(); await h.log(); await h.openChat();
    C('D5 after a set, the questions are about the next one', j(await h.chips()) === j(['What weight next?', 'That felt too hard', 'That felt too easy', 'Swap this one', 'My lower back is tight']), j(await h.chips()));
    r = await h.send('What weight next?', []); C('D6 the set just done with its weight, and the rest left', /Barbell back squat 150 × 10 \(1 of 3 sets logged\)/.test(lv(r)) && /Resting now: [01]:\d\d left of/.test(lv(r)) && /set 2 of 3 next/.test(lv(r)), lv(r));
    C('D7 what is left, with each target', /Exercises left: [^.]*Dumbbell bench press 3 × 8–12 at 30 lb each hand/.test(lv(r)), lv(r));
    await h.shut(); await h.ff(95000); await h.pad('#wmW', 160); await h.log(); await h.ff(95000); await h.log(); await h.openChat();
    r = await h.send('What\'s next?', []); C('D8 sets at different weights are told one by one', /Barbell back squat 150×10, 160×10, 160×10 lb \(3 of 3 sets logged\)/.test(lv(r)), lv(r));
    await h.shut(); if (await S.M(() => { const L = window.MorningLaps; return L.wmSlots()[L.wmState().i].key !== 'squat'; })) { await S.tap('#wm [data-a="wm-prev"]'); await h.ff(600); }
    await h.openChat(); C('D9 a lift that is done: what is next, or one more set', (await h.chips()).includes('What\'s next?') && (await h.chips()).includes('Should I do one more set?'), j(await h.chips()));
    let trips = await h.end(); C('D10 no page errors', !trips.length, j(trips));
    h = await open({}); await h.openChat(); C('D11 with no workout running the questions are the everyday ones', (await h.chips())[0] === 'What should I do today?', j(await h.chips())); await h.end();
  },
  async E(B, open, C) {
    let h = await open({ live: true }), S = h.S, l = await h.live(); // squat: 145 × 10/10/10 last time, so 150 × 10
    C('E1 the first set opens at the target', l.W === '150' && l.R === '10', j(l));
    await h.log(); await h.ff(95000); await S.tap('#wm [data-a="wm-w"][data-d="1"]'); const up = Number((await h.live()).W); await h.log(); await h.ff(95000);
    await S.tap('#wm .wm-pip[data-i="0"]'); await h.ff(300); l = await h.live(); C('E2 a tap on set 1 opens at its own weight, not the last one used (V44-15)', up > 150 && l.W === '150', j([up, l.W]));
    await S.tap('#wm [data-a="wm-r"][data-d="-1"]'); await h.log(); let e = (await h.draft()).ex.squat; const w = i => Number((e.ws && e.ws[i] !== '' && e.ws[i] != null ? e.ws[i] : e.w));
    C('E3 fixing its reps leaves every weight alone', Number(e.reps[0]) === 9 && w(0) === 150 && w(1) === up, j(e));
    await h.end();

    // V44-14: 150 × 10 twice, 250 by mistake, deleted
    h = await open({ live: true, docs: { ['profiles/tyson/plans/' + FRI]: plan(FRI) } }); S = h.S;
    await h.log(); await h.ff(95000); await h.log(); await h.ff(95000); await h.pad('#wmW', 250); await h.log();
    if (await S.M(() => { const L = window.MorningLaps; return L.wmSlots()[L.wmState().i].key !== 'squat'; })) { await S.tap('#wm [data-a="wm-prev"]'); await h.ff(500); }
    await S.tap('#wm .wm-pip[data-i="2"]'); await h.ff(200); await S.tap('#wmDel'); await h.ff(300); await S.tap('#wmFinish'); await h.ff(1200);
    C('E4 a set deleted: the finish screen says 145 to 150, not 250 (V44-14)', /150 × 10, 150 × 10/.test(await h.t('#wmRate .wm-raterow[data-k="squat"]') || '') && /Up 5 lb from last time/.test(await h.t('#wmRate .wm-raterow[data-k="squat"]') || '') && !/250/.test(await h.t('#wmRate') || ''), await h.t('#wmRate .wm-raterow[data-k="squat"]'));
    await S.tap('#wmSave'); await h.ff(1500); const sq = h.sess().ex.squat; C('E5 and 150 is what is saved', sq.w === 150 && !j(sq).includes('250'), j(sq));
    const W = h.W; await h.end(); h = await open({ W, day: FRI, live: true, noPlan: true }); C('E6 so Friday asks for 150 again (2 of 3 sets logged is no step up)', await h.to('squat') && (await h.live()).W === '150', j(await h.live())); await h.end();

    // V44-13, V44-21, V44-17
    h = await open({ live: true }); S = h.S; await h.to('dbbench'); l = await h.live();
    C('E7 a lift never done before starts at the reps the plan asks for: 30 lb × 12 (V44-13)', l.W === '30' && l.R === '12' && /First time/.test(l.last), j(l));
    await S.tap('#wm [data-a="wm-prev"]'); await h.ff(600); await h.pad('#wmW', 200); await h.pad('#wmR', 0); await S.tap('#wmLog'); await S.wait(200);
    C('E8 a set with 0 reps is no record (V44-21)', !(await h.pr()), await h.pr()); await h.ff(4 * 60000);
    await S.tap('#wmFinish'); await h.ff(1200); const m1 = Number(await h.t('#wmFinMin')); await S.tap('#wm [data-a="wm-unfinish"]'); await h.ff(500);
    await h.pad('#wmW', 150); await h.pad('#wmR', 10); await h.log(); await h.ff(20 * 60000); await S.tap('#wm [data-a="wm-quit"]'); await h.ff(400); await S.tap('#wmQuitSave'); await h.ff(1500);
    C('E9 Finish, Back, 20 more minutes, then Save: the clock\'s minutes, not the first Finish\'s (V44-17)', m1 < 10 && h.sess().liveMin >= m1 + 20, j([m1, h.sess().liveMin])); await h.end();

    // V44-17: the rest timer survives Finish and Back
    h = await open({ live: true }); S = h.S; await h.log(); await h.ff(5000); await S.tap('#wmFinish'); await h.ff(900); await S.tap('#wm [data-a="wm-unfinish"]'); await h.ff(600);
    C('E10 Finish then Back keeps the rest running (V44-24)', await S.M(() => { const r = window.MorningLaps.wmState().rest; return !!r && r.end > Date.now(); }), await h.t('#wmRestChip')); await h.end();

    // V44-19: someone who ramps: 125, 135, 145 the last three times
    const ramp = s => { const x = {}; ['2026-11-20', '2026-11-27', '2026-12-04'].forEach(d => { const r = JSON.parse(j(s['sessions/' + d])); r.ex.squat = { w: 145, reps: [10, 8, 8], ws: [125, 135, 145], eq: 'barbell' }; x['sessions/' + d] = r; }); return x; };
    h = await open({ live: true, docs: ramp }); S = h.S; await h.pad('#wmW', 155); await h.log(); const s2 = Number((await h.live()).W);
    C('E11 155 on set 1 of a climbing lift: set 2 is above it, never back at the old ladder (V44-19)', s2 >= 155, String(s2)); await h.end();

    // V44-27: a tip's "+N lb next set" is for one set
    h = await open({ live: true, tProfile: { tips: 'more' } }); S = h.S; await h.ff(12000); await S.wait(300); await h.pad('#wmW', 140); await h.log(); await h.ff(500);
    const has = await S.has('#tipb [data-a="tip-act"]'); C('E12 the tip offers a step up', has, await h.t('#tipb'));
    if (has) { await S.tap('#tipb [data-a="tip-act"][data-i="0"]'); await h.ff(500); const set2 = Number((await h.live()).W); await h.ff(95000); await h.pad('#wmW', 135); await h.log(); await h.ff(95000); C('E13 it raises set 2 only: 135 in set 2 is where set 3 starts', set2 > 140 && (await h.live()).W === '135', j([set2, (await h.live()).W])); }
    const trips = await h.end(); C('E14 no page errors', !trips.length, j(trips));
  },
  async F(B, open, C) {
    const rate = (stale) => s => { const x = {}, a = JSON.parse(j(s['sessions/2026-11-27'])), b = JSON.parse(j(s['sessions/2026-12-04'])); a.rate = { squat: { f: 'easy' } }; if (stale) b.ex.squat.reps = [7, 5, 5]; else { b.ex.squat.reps = [10, 9, 8]; b.rate = { squat: { f: 'easy' } }; } x['sessions/2026-11-27'] = a; x['sessions/2026-12-04'] = b; return x; };
    let h = await open({ live: true, docs: rate(false) }), l = await h.live();
    C('F1 rated too easy last time: the target, the stepper and the reason all say 150 (V44-18)', /150 lb/.test(l.target) && l.W === '150' && /too easy last time/.test(l.why), j(l)); await h.end();
    h = await open({ live: true, docs: rate(true) }); l = await h.live();
    C('F2 rated easy two sessions ago, reps missed since: 145 everywhere, no step up', /145 lb/.test(l.target) && l.W === '145' && !/too easy/.test(l.why), j(l)); await h.end();
    // V44-20 and V44-21: 115 × 10, 135 × 8, 145 × 6; the assisted pull-up machine at 60, 70, 80 (less help is harder)
    const mix = s => { const r = JSON.parse(j(s['sessions/2026-12-04'])); r.ex.squat = { w: 145, reps: [10, 8, 6], ws: [115, 135, 145], eq: 'barbell' }; r.ex.assistpull = { w: 80, reps: [10, 10, 10], ws: [60, 70, 80], eq: 'machine' }; return { 'sessions/2026-12-04': r }; };
    h = await open({ live: true, docs: mix, settings: { swaps: { latpull: 'assistpull' } } }); const S = h.S; l = await h.live();
    C('F3 "Last" gives each set its own weight, and set 1 starts at set 1\'s (V44-20)', /115 × 10 \/ 135 × 8 \/ 145 × 6 lb/.test(l.last) && l.W === '115', j(l));
    C('F4 the assisted pull-up machine is in this workout', await h.to('assistpull'), j(await h.slots())); l = await h.live(); C('F5 its line too', /60 × 10 \/ 70 × 10 \/ 80 × 10 lb/.test(l.last), l.last);
    await h.pad('#wmW', 75); await S.tap('#wmLog'); await S.wait(200); C('F6 more help than last time is no record (V44-21)', !(await h.pr()), await h.pr()); await h.end();
    h = await open({ docs: mix }); await h.S.tap('#trainSeg [data-v="history"], [data-a="train-seg"][data-v="history"]').catch(async () => { await h.S.M(() => { location.hash = 'history'; }); }); await h.ff(900);
    const txt = await h.S.M(() => document.querySelector('#main').textContent.replace(/\s+/g, ' ')); C('F7 History never says all three sets were at 145', !/145 lb × 10 \/ 8 \/ 6/.test(txt), (txt.match(/.{40}145 lb × 10.{40}/) || [''])[0]);
    const trips = await h.end(); C('F8 no page errors', !trips.length, j(trips));
  },
  async G(B, open, C) {
    // V44-22: 16 stretches tapped through in seconds
    let h = await open({ who: 'jacquie', jProfile: { mode: 'live', trainMode: 'live', logMode: 'live' }, noPlan: true }), S = h.S; await h.ff(9000); await h.greet();
    await S.tap('#addBtn'); await S.waitFor('#addGrid'); await S.tap('#addRecovery'); await h.ff(3500); await S.tap('#wmToggle'); await h.ff(2000);
    let n = 0; for (; n < 40 && await S.has('#wmStretchNext'); n++) { await S.tap('#wmStretchNext'); await h.ff(300); }
    if (await S.has('#wmNext')) { await S.tap('#wmNext'); await h.ff(500); } await S.tap('#wmFinish'); await h.ff(1200); const mins = await S.M(() => Array.from(document.querySelectorAll('#wm input')).map(x => x.value));
    C('G1 tapping through every stretch in seconds is not 10 minutes (V44-22)', n >= 10 && mins.every(v => v === '' || Number(v) <= 1), j([n, mins])); await h.end();
    // V44-16: 25 min saved, then 12 more on the treadmill, live
    h = await open({ tProfile: { trainMode: 'live' }, noPlan: true, docs: { ['sessions/' + WED]: { v: 2, date: WED, kind: 'cardio', phase: 3, treadmill: { minutes: 25, title: 'Fitness+ run' }, savedAt: WED + 'T12:00:00Z', updatedAt: WED + 'T12:00:00Z' } } }); S = h.S; await h.ff(9000); await h.greet();
    await S.tap('#addBtn'); await S.waitFor('#addGrid'); await S.tap('#addCardio'); await h.ff(400); await S.tap('#addCardioList [data-k="treadmill"]'); await h.ff(3500); await S.tap('#wmToggle'); await h.ff(12 * 60000);
    await S.tap('#wmFinish'); await h.ff(1200); await S.tap('#wmSave'); await h.ff(1500); C('G2 a second run the same day: 25 + 12 = 37 minutes, title kept (V44-16)', h.sess().treadmill.minutes === 37 && h.sess().treadmill.title === 'Fitness+ run', j(h.sess().treadmill)); await h.end();
    // V44-23: 11:45 pm, a set, past midnight, a reload
    h = await open({ day: THU, hh: '04:45', docs: { ['profiles/tyson/plans/' + WED]: plan(WED) }, live: true, noPlan: true }); S = h.S; await h.log(); await h.ff(16 * 60000); await S.reload(); await h.ff(3000); await h.greet(); await h.ff(1500);
    const pill = await S.M(() => { const p = document.getElementById('wmPill'); return p && !p.hidden ? p.textContent : ''; }); C('G3 a reload after midnight: the workout is still there (V44-23)', /squat/i.test(pill) && await S.M(() => window.MorningLaps.state.selDate) === THU, pill); await h.end();
    // V44-24 and V44-28: add to a saved workout whose 5 min warm-up was inside its 35 min clock
    const ex = { squat: { w: 150, reps: [10, 10, 10], eq: 'barbell' }, dbbench: { w: 30, reps: [10, 10, 10], eq: 'dumbbell' }, latpull: { w: 110, reps: [10, 10, 10], eq: 'machine' } }, list = ['squat', 'dbbench', 'latpull', 'dbshoulder', 'legcurl', 'legraise'];
    const saved = { v: 2, date: WED, kind: 'strength', day: 'fba', phase: 3, planned: list, plannedBase: list, swaps: {}, ex, qualifies: true, complete: false, liveMin: 35, liveTm: true, treadmill: { minutes: 5, title: '' }, notes: '', savedAt: WED + 'T15:00:00Z', updatedAt: WED + 'T15:00:00Z', progAt: WED + 'T15:00:00Z' };
    h = await open({ tProfile: { trainMode: 'live' }, noPlan: true, docs: { ['sessions/' + WED]: saved } }); S = h.S; await h.ff(9000); await h.greet();
    await S.tap('#addBtn'); await S.waitFor('#addGrid'); await S.tap('#addLift'); await h.ff(700); await S.tap('#liveAddTo'); await h.ff(3500);
    if (await S.has('#wm [data-a="wm-next"]') && !(await S.has('#wmLog'))) { await S.tap('#wm [data-a="wm-next"]'); await h.ff(700); } for (let i = 0; i < 6 && !(await S.has('#wmLog')); i++) { await S.tap('#wmNext'); await h.ff(600); }
    await h.log(); await h.ff(10 * 60000); await S.tap('#wmFinish'); await h.ff(1500); const sum = await h.t('#wmSummary') + ' | ' + await h.t('#wmMinLabel'); // 9 sets saved + 1 now
    C('G4 adding to a saved workout: the finish screen says which minutes are new (V44-24)', /10 ?sets/.test(sum) && /New minutes, 3[05] already saved/.test(sum), sum); await S.tap('#wmSave'); await h.ff(1500);
    // 35 on the clock held the 5 min warm-up: 30 of lifting + 10 now = 40, and the 5 on their own
    C('G5 the 9 sets and the 5-minute warm-up stay, the minutes add up', h.sess().ex.squat.reps.length === 3 && h.sess().treadmill.minutes === 5 && h.sess().liveMin === 40 && !h.sess().liveTm, j([h.sess().liveMin, h.sess().liveTm, h.sess().treadmill])); await h.end();
    h = await open({ tProfile: { trainMode: 'live' }, noPlan: true, docs: { ['sessions/' + WED]: saved } }); S = h.S; await h.ff(9000); await h.greet();
    await S.tap('#addBtn'); await S.waitFor('#addGrid'); await S.tap('#addCardio'); await h.ff(400); await S.tap('#addCardioList [data-k="treadmill"]'); await h.ff(3500); await S.tap('#wmToggle'); await h.ff(12 * 60000); await S.tap('#wmFinish'); await h.ff(1200); await S.tap('#wmSave'); await h.ff(1500);
    // the clock's 35 min held the 5 min warm-up; now the warm-up is counted with the run (5 + 12 = 17) and the lift keeps 30: 47 in all
    C('G6 a run added to it: 35 + 12 = 47 minutes in all, none lost, none twice (V44-28)', h.sess().treadmill.minutes === 17 && h.sess().liveMin === 30 && !h.sess().liveTm, j([h.sess().treadmill, h.sess().liveMin, h.sess().liveTm])); await h.end();
    // V44-24: a workout the coach planned keeps its name, and the circuit note has no stray colon
    h = await open({ live: true, docs: { ['profiles/tyson/plans/' + WED]: { v: 1, date: WED, plan: 'lift', by: 'coach', title: 'Quick pump', at: WED + 'T12:00:00Z', workout: [{ key: 'hammercurl', sets: 3, reps: 10, w: 25 }, { key: 'legpress', sets: 3, reps: 10, w: 200 }] } }, noPlan: true });
    C('G7 a workout the coach planned keeps its name while it runs (V44-24)', /Quick pump/.test(await h.S.M(() => document.querySelector('#wm').textContent)), (await h.S.M(() => document.querySelector('#wm').textContent.replace(/\s+/g, ' '))).slice(0, 200));
    const trips = await h.end(); C('G8 no page errors', !trips.length, j(trips));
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
  await K.closeBrowsers(); process.exit(finish('v44') ? 1 : 0);
})();
