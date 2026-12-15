// The Coach tab, for Tyson on the seeded account: how it opens (Me / Team, the Today bar, the hello with its
// suggestions), typing and sending with the keyboard up, "Coach is typing", one message for every tool the coach is
// given (the AI is the stand-in: each message's script runs the page's own tool functions), Undo on Done cards, the
// cards with Apply, a photo, the AI rate limited / failing upstream / declined, the Team chat on two phones, and the
// jump-to-latest button.
//
// The clock is held after boot (page.clock.pauseAt) and moves only with S.ff, so message times, ids and the prompt's
// "Right now it is" line are the same on every run. Every reply is held (window.__chatHold) while the clock moves on a
// second, so a message and its reply never share a millisecond (the chat sorts by time, then by id).
//
// Send is a mouse click (S.loc('#chatSend').click()), not a touch: with the composer focused the page cancels
// pointerdown on Send to keep the keyboard up, and Playwright's WebKit then never delivers the click of a touch tap
// (a real iPhone does; Chromium does). Everything else is a real tap.
const zlib = require('zlib');
const EXPECT_SEG_PINNED = false; // Version 40: false. The rebuild sets this to true (deliberate fix C1)

// a small real PNG (a colour gradient), made here
function png(w, h, rgb) {
  const tbl = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; tbl[n] = c >>> 0; }
  const crc = b => { let c = 0xffffffff; for (let n = 0; n < b.length; n++) c = tbl[(c ^ b[n]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = rgb[0]; raw[o + 1] = (rgb[1] + x * 3) & 255; raw[o + 2] = (rgb[2] + y * 3) & 255; }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
// counts writes that have started and not landed
function track(W) {
  if (W.__pend) return W.__pend;
  const st = { pend: 0 }, set0 = W.set, del0 = W.del;
  W.set = async (...a) => { st.pend++; try { return await set0(...a); } finally { st.pend--; } };
  W.del = async (...a) => { st.pend++; try { return await del0(...a); } finally { st.pend--; } };
  return (W.__pend = st);
}
function tools(S, W) {
  const pend = track(W), T = { longest: { name: '', bytes: 0 }, most: 0 };
  // The tab bar is left out of every step: a reply scrolls the chat to its end, and whether the bar shrinks to icons then
  // depends on how many scroll events the browser makes of it (the app forgives only the first one after its own scroll).
  S.volatile.push('#tabs');
  T.drain = async () => { for (let ok = 0; ok < 2;) { await S.wait(35); ok = pend.pend ? 0 : ok + 1; } };
  // (two frames first: a scroll the app just made has its scroll event before the clock moves, so the tab bar does not
  // take it for the person's own scroll and shrink)
  T.ff = async ms => { await S.wait(60); await S.ff(ms); await T.drain(); };
  T.quiet = async () => { let last = -1, same = 0; for (let k = 0; k < 60 && same < 3; k++) { await S.ff(400); await S.wait(40); const n = W.writes.length + pend.pend; same = n === last ? same + 1 : 0; last = n; } };
  T.greetings = async () => { for (let k = 0; k < 8 && await S.M(() => !!window.MorningLaps.state.ov); k++) { await S.tap('#ov:not([hidden]) [data-a="ov-close"]'); await S.ff(600); await S.wait(150); } };
  T.pause = async at => { await S.page.clock.pauseAt(at); await S.wait(60); };
  T.boot = async at => { await T.quiet(); await T.greetings(); await T.quiet(); await T.pause(at); };
  // a real tap, then a moment of the app's clock for what the tap started, and its writes
  T.tap = async (sel, ms) => { await S.tap(sel); await T.ff(ms == null ? 400 : ms); };
  // record a step; the tools sent to the AI since the last step must fit the service's limits (Version 26 broke on this)
  T.step = async (label, o) => {
    const rec = await S.step(label, o);
    (rec.ai || []).forEach(c => { if (c.kind !== 'chat' || !Array.isArray(c.tools)) return;
      if (c.tools.length > 16) throw new Error(label + ': ' + c.tools.length + ' tools sent to the coach (16 at most)');
      T.most = Math.max(T.most, c.tools.length);
      c.tools.forEach(t => { const n = Buffer.byteLength(String(t.description || ''), 'utf8'); if (n > T.longest.bytes) T.longest = { name: t.name, bytes: n }; if (n >= 1024) throw new Error(label + ': the description of ' + t.name + ' is ' + n + ' bytes (must be under 1024)'); }); });
    const rej = await S.M(() => window.__chatRejected || null); if (rej) throw new Error(label + ': the AI stand-in rejected tools: ' + rej.join(', '));
    return rec;
  };
  const asked = () => S.M(() => (window.__chatAsked || []).length);
  // put the stand-in's script and answer in place, hold the answer
  T.mock = (script, reply) => S.M(([s, r]) => { window.__chatScript = s; window.__chatText = r; window.__chatHold = true; }, [script || [], reply]);
  T.sendBtn = () => S.loc('#chatSend').click();
  // the held answer comes: a second later on the app's clock
  T.answer = async () => { await S.waitFor('#chatTyping'); await S.ff(1000); await S.M(() => window.__chatRelease && window.__chatRelease()); await S.waitFn(() => !document.querySelector('#chatTyping')); await T.ff(1600); };
  // one message: type it, send it, the reply lands
  T.say = async (text, script, reply) => {
    await T.ff(5000); await T.mock(script, reply);
    const n = await asked(); await S.fill('#chatText', text); await T.sendBtn();
    await S.waitFn(k => (window.__chatAsked || []).length > k, n); await T.answer();
  };
  return T;
}

module.exports = {
  name: '12-coach-chat',
  timeout: 300,
  async run(L) {
    const K = L.K, WED = K.WED, THU = K.plus(WED, 1), SAT = K.plus(WED, 3), T0 = +K.at(WED, '19:30');
    const W = L.world(K.seed({ docs: {
      // Jacquie walked this morning: something for the coach to cheer
      ['profiles/jacquie/sessions/' + WED]: { v: 2, date: WED, kind: 'activity', acts: [{ id: 'a-walk', a: 'walkeasy', name: 'Easy walk', min: 30, feel: 'good', hurt: false, note: '', mv: true, at: WED + 'T13:00:00Z' }], savedAt: WED + 'T13:00:00Z', updatedAt: WED + 'T13:00:00Z' }
    } }));
    const S = await L.open(W, { who: 'tyson', time: new Date(T0) });
    const T = tools(S, W), last = '#chatList .cmsg:last-of-type';
    await T.boot(new Date(T0 + 180000)); // 2:33 p.m.

    /* --- the tab as it opens --- */
    await S.tab('coach'); await T.ff(600);
    await T.step('coach-open');
    await T.tap('#coachPinBtn'); await S.waitFor('#coachToday');
    await T.step('today-card-open');
    await T.tap('#coachPinBtn'); await S.waitFn(() => !document.querySelector('#coachToday'));
    await T.tap('#coachPinOpen'); await S.waitFor('#pvSheet');
    await T.step('today-preview-sheet');
    await T.tap('#ov:not([hidden]) [data-a="ov-close"]', 600); await S.waitFn(() => !window.MorningLaps.state.ov);
    await T.tap('[data-a="rotate-no"]'); await S.waitFn(() => !document.querySelector('#rotate-dbcurl'));
    await T.step('suggestion-rotate-not-now');

    /* --- typing, the keyboard, "Coach is typing", the reply --- */
    await S.tap('#chatText'); await S.keyboard(300); await S.ff(300);
    await S.page.keyboard.type('How did my week go?');
    await T.step('typing-keyboard-up');
    // (Version 43: look_up has no food and no ideas any more; those two lookups left this script)
    await T.mock([{ tool: 'look_up', args: { what: 'weeks', weeks: 2 } }, { tool: 'look_up', args: { what: 'workouts', from: '2026-11-25', to: WED } }, { tool: 'look_up', args: { what: 'exercise', exercise: 'Chest press machine' } }, { tool: 'look_up', args: { what: 'plan', date: THU } }],
      'Solid so far: 1 of 3 lift days and 2 of 5 active days, 20 points. Chest press is up to 100 lb.\nMEMORY: Tyson asked how the week is going.');
    await T.sendBtn(); await S.waitFor('#chatTyping'); await T.drain();
    await T.step('coach-is-typing');
    await S.keyboard(0); await S.wait(150); // the keyboard goes down before the answer lands
    await T.answer();
    await T.step('reply-look-up');

    /* --- a suggestion chip sends at once --- */
    await T.ff(5000); await T.mock([{ tool: 'check_in', args: { feeling: 'sore' } }], 'Logged you as sore today. Easy movement only.\nMEMORY: Tyson is sore today.');
    await S.tap('#chatChips [data-text="I\'m sore"]'); await T.answer();
    await T.step('chip-sore-check-in-done');
    await T.tap(last + ' [data-a="auto-undo"]', 1600);
    await T.step('check-in-undone');

    /* --- one message per tool --- */
    // Version 43: find_food and save_food are gone, but get_day and log_it are not, so steps 010 to 013 keep their numbers
    // with a workout-only message (they were reply-find-food-get-day, done-logged-food-water-walk, done-edit-food-sheet and
    // logged-food-undone, with eggs and water). The walk, its Edit and its Undo run the same on Versions 40 to 43.
    await T.say('What did I do yesterday?', [{ tool: 'get_day', args: { date: 'yesterday' } }], 'Yesterday: a 25 minute Fitness+ run.\nMEMORY: Tyson asked about yesterday.');
    await T.step('reply-get-day');
    await T.say('I did a 20 minute easy walk', [{ tool: 'log_it', args: { entries: [{ type: 'activity', activity: 'walkeasy', minutes: 20 }] } }], 'Logged: a 20 minute easy walk.\nMEMORY: Tyson logged a walk.');
    await T.step('done-logged-walk');
    await T.tap(last + ' [data-a="auto-edit"][data-r="0"]'); await S.waitFor('#ov:not([hidden]) #actLog');
    await T.step('done-edit-walk-sheet');
    await T.tap('#ov:not([hidden]) [data-a="ov-close"]', 600); await S.waitFn(() => !window.MorningLaps.state.ov);
    await T.tap(last + ' [data-a="auto-undo"]', 1600); await S.waitFor(last + ' .donecard.undone');
    await T.step('logged-walk-undone');
    S.n++; // retired in Version 43: done-saved-food
    await T.say('Easy day tomorrow evening, legs on Saturday', [{ tool: 'plan_day', args: { date: THU, plan: 'recovery', when: 'pm' } }, { tool: 'plan_workout', args: { date: SAT, title: 'Leg day', exercises: [{ exercise: 'legcurl', sets: 3, reps: 10, weight: 60 }, { exercise: 'squat', sets: 3, reps: 8, weight: 150 }] } }], 'Recovery tomorrow evening, legs on Saturday.\nMEMORY: Tyson planned Thursday and Saturday.');
    await T.step('done-planned-day-and-workout');
    // today's workout changed, seen on the Today card, and put back
    await T.say('No legs today', [{ tool: 'change_today', args: { drop: ['legs'] } }], 'No legs today: back and arms instead. Legs moved to Friday.\nMEMORY: Tyson skipped legs.');
    await T.step('done-changed-today');
    await T.tap('#coachPinBtn'); await S.waitFor('#coachToday');
    await T.step('today-card-changed-workout');
    await T.tap('#coachPinBtn'); await S.waitFn(() => !document.querySelector('#coachToday'));
    await T.tap(last + ' [data-a="auto-undo"]', 1600); await S.waitFor(last + ' .donecard.undone');
    await T.step('changed-today-undone');
    // sore: the coach asks before it moves anything, and moves it on a yes
    await T.say('My legs are sore, leave them out', [{ tool: 'change_today', args: { drop: ['legs'], sore: true } }], 'Legs are out for today. Want legs on Friday instead?\nMEMORY: Tyson has sore legs.');
    await T.step('done-changed-today-sore-asks');
    await T.say('Yes, Friday', [{ tool: 'move_body_part', args: {} }], 'Legs are on Friday.\nMEMORY: Legs moved to Friday.');
    await T.step('done-moved-body-part');
    await T.say('The bench is taken', [{ tool: 'swap_exercise', args: { from: 'dbbench', when: 'today' } }], 'Chest press machine instead, today only.\nMEMORY: Bench was taken.');
    await T.step('done-swapped-exercise');
    await T.say('Start my workout and log 150 for 10 on squats', [{ tool: 'live_workout', args: { action: 'start' } }, { tool: 'live_workout', args: { action: 'sets', exercise: 'squat', sets: [{ weight: 150, reps: 10 }] } }], 'Tap Start when you are ready; I can log sets once it is running.\nMEMORY: Tyson asked to start.');
    await T.step('open-card-start-workout');
    await T.say('I am wiped and my left knee aches on stairs', [{ tool: 'check_in', args: { feeling: 'tired' } }, { tool: 'check_in', args: { pain: 'left knee aches on stairs', area: 'knee' } }], 'Checked you in as tired and noted the knee. Ease off anything that hurts it.\nMEMORY: Tyson is tired; left knee aches on stairs.');
    await T.step('done-check-in-and-pain-note');
    await T.tap('.memtag'); await S.waitFor('#memChg');
    await T.step('memory-updated-sheet');
    await T.tap('#ov:not([hidden]) .row [data-a="ov-close"]', 600); await S.waitFn(() => !window.MorningLaps.state.ov);
    await T.say('How do I do face pulls?', [{ tool: 'show_button', args: { screen: 'howto', exercise: 'facepull' } }, { tool: 'show_button', args: { screen: 'knows' } }, { tool: 'show_button', args: { screen: 'history', date: K.plus(WED, -5) } }, { tool: 'show_button', args: { screen: 'setting', setting: 'rest_big' } }], 'Pull the rope to eye level, elbows high and wide.\nMEMORY: Tyson asked about face pulls.');
    await T.step('open-cards-four-buttons');
    await T.tap(last + ' [data-a="v31-open"][data-c="0"]', 600); await S.waitFor('#guideSheet');
    await T.step('open-how-to-guide');
    await T.tap('#guideClose', 600); await S.waitFn(() => !document.querySelector('#guideSheet'));
    await T.tap(last + ' [data-a="v31-open"][data-c="2"]', 600); await S.waitFn(() => window.MorningLaps.state.tab === 'history');
    await T.step('open-history-day');
    await S.tab('coach'); await T.ff(600);
    await T.say('More tips, and 2 minutes rest on big lifts', [{ tool: 'change_setting', args: { setting: 'tips', value: 'more' } }, { tool: 'change_setting', args: { setting: 'rest_big', value: 120 } }], 'Two settings, each with Apply.\nMEMORY: Tyson asked for more tips and longer rests.');
    await T.step('apply-cards-settings');
    await T.tap(last + ' [data-a="v31-set"][data-c="1"]'); await S.waitFor(last + ' .setcard.done');
    await T.step('setting-applied');
    await T.tap('#toast [data-a="v31-set-undo"]'); await S.waitFn(s => !document.querySelector(s), last + ' .setcard.done');
    await T.step('setting-undone');
    await T.say('Cheer Jacquie for her walk', [{ tool: 'send_cheer', args: {} }], 'Cheer sent for her easy walk.\nMEMORY: Tyson cheered Jacquie.');
    await T.step('done-cheer-sent');
    await T.say('I hate lunges and I lift after work on Wednesdays', [{ tool: 'remember', args: { add: ['Doesn\'t like lunges', 'Lifts after work on Wednesdays'] } }], 'Noted, no lunges.\nMEMORY: Tyson dislikes lunges; lifts after work on Wednesdays.');
    await T.step('reply-memory-updated');
    // a delete is asked about first (Version 43: it was yesterday's chicken; now it is Monday's shoulder press sets from the
    // seed. A plan cannot stand in: a delete is only for today and earlier, and the plans made above are later days. Monday
    // keeps two lifts, so it is still a lift day.)
    await T.say('Delete Monday\'s shoulder press', [{ tool: 'log_it', args: { entries: [{ type: 'delete', what: 'lift', id: 'shoulderpress', date: K.plus(WED, -2) }] } }], 'Tap Log it if this looks right.\nMEMORY: Tyson asked to delete an entry.');
    await T.step('ask-card-delete');
    await T.tap(last + ' [data-a="log-go"]'); await S.waitFor(last + ' .lcconfirm');
    await T.step('ask-card-confirm');
    await T.tap(last + ' [data-a="log-go"][data-yes]', 1600); await S.waitFn(s => !document.querySelector(s), last + ' .lcconfirm');
    await T.step('ask-card-deleted');

    /* --- a photo with a message --- */
    await T.ff(5000);
    await S.page.setInputFiles('#chatPhoto', { name: 'machine.png', mimeType: 'image/png', buffer: png(64, 48, [200, 60, 40]) });
    await S.waitFor('#chatPhotoChip'); await T.ff(300);
    await T.step('photo-added');
    await T.say('What machine is this?', [], 'That is a leg press.\nMEMORY: Tyson sent a photo of a machine.');
    await T.step('photo-sent-reply');

    /* --- the AI rate limited, then asked again --- */
    await T.ff(5000); await S.M(() => { window.__sampleMode = 'rate'; window.__chatScript = []; window.__chatHold = false; });
    await S.fill('#chatText', 'Am I on track for Friday?'); await T.sendBtn(); await S.waitFor('#chatBusyNote'); await T.ff(600);
    await T.step('rate-limited');
    await S.M(() => { window.__sampleMode = 'ok'; window.__chatText = 'On track: two lift days to go.\nMEMORY: Tyson asked about Friday.'; window.__chatHold = true; });
    await S.tap('[data-a="chat-again"]'); await T.answer();
    await T.step('ask-again-reply');
    /* --- an upstream failure: one retry three seconds later --- */
    await T.ff(5000); await S.M(() => { window.__upstreamFails = 1; window.__chatText = 'Still here. Two lift days to go.\nMEMORY: Tyson checked in again.'; window.__chatHold = true; });
    await S.fill('#chatText', 'Still there?'); await T.sendBtn(); await S.waitFor('#chatTyping'); await S.ff(1000);
    await S.M(() => window.__chatRelease && window.__chatRelease());
    await S.waitFn(() => { const e = document.querySelector('#chatLive'); return !!e && /Trying again/.test(e.textContent); }); await T.drain();
    await T.step('upstream-failed-trying-again');
    await S.ff(3200); await S.waitFn(() => !document.querySelector('#chatTyping')); await T.ff(1600);
    await T.step('upstream-retry-reply');

    /* --- a long chat: the title goes to the top, the button jumps to the newest --- */
    await T.tap('#navTitle'); await S.waitFn(() => { const b = document.querySelector('#chatJump'); return !!b && !b.hidden; });
    await T.step('title-tap-top-jump-button');
    await T.tap('#chatJump'); await S.waitFn(() => document.querySelector('#chatJump').hidden);
    await T.step('jumped-to-latest');

    /* --- the Team chat, on two phones --- */
    await T.tap('[data-a="coach-seg"][data-v="team"]'); await S.waitFor('#coachChat[data-who="team"]');
    await T.step('team-chat-empty');
    await T.say('Plan a partner day for Saturday', [{ tool: 'get_week_stats', args: {} }, { tool: 'get_plans', args: { date: SAT } }, { tool: 'propose_together', args: { date: SAT, plans: { tyson: 'cardio', jacquie: 'good' }, when: 'am', note: 'Track, then whirlpool' } }], 'Saturday morning at the track, then the whirlpool?\nMEMORY: They are planning a partner day.');
    await T.step('team-reply-partner-day-card');
    const J = await L.open(W, { who: 'jacquie', time: new Date(T0 + 30 * 60000) });
    const TJ = tools(J, W);
    await TJ.boot(new Date(T0 + 33 * 60000)); // 3:03 p.m. on her phone
    await J.tab('coach'); await TJ.ff(600);
    await TJ.step('jacquie-coach-open');
    await TJ.tap('[data-a="coach-seg"][data-v="team"]'); await J.waitFor('#coachChat[data-who="team"] .togcard');
    await TJ.step('jacquie-team-chat');
    await TJ.tap('#chatList [data-a="chat-apply"]', 600); await J.waitFn(() => !document.querySelector('#chatList [data-a="chat-apply"]')); await TJ.drain();
    await TJ.step('jacquie-applied-for-her');
    await T.ff(400);
    await T.step('team-card-jacquie-applied');
    await T.tap('#chatList [data-a="chat-apply"]', 600); await S.waitFn(() => !document.querySelector('#chatList [data-a="chat-apply"]')); await T.drain();
    await T.step('team-card-applied-both');
    await TJ.ff(400);
    await TJ.step('jacquie-sees-both-applied');

    /* --- the AI declined: the chat turns off and the suggestions fold into one row --- */
    await T.tap('[data-a="coach-seg"][data-v="me"]'); await S.waitFor('#coachChat[data-who="tyson"]');
    await T.ff(5000); await S.M(() => { window.__sampleMode = 'declined'; window.__chatHold = false; });
    await S.fill('#chatText', 'And tomorrow?'); await T.sendBtn(); await S.waitFor('#chatOff'); await T.ff(600);
    await T.step('declined-chat-off');
    await T.tap('#coachSum summary'); await S.waitFor('#coachSum[open]');
    await T.step('suggestions-fold-open');
    /* --- the Me / Team switch with long chats (a second account: 34 messages of his own today, 16 in the Team chat) --- */
    const chatDocs = {}, stamp = i => new Date(Date.parse(WED + 'T14:00:00Z') + i * 120000).toISOString(), n2 = i => String(i).padStart(2, '0');
    for (let i = 0; i < 34; i++) chatDocs['profiles/tyson/chat/c' + n2(i)] = Object.assign({ v: 1, role: i % 2 ? 'me' : 'coach', text: i === 0 ? 'Good morning, Tyson. Today: Full Body A.' : i % 2 ? 'Question ' + (i + 1) / 2 + ': how should I pace the next set?' : 'Answer ' + i / 2 + ': keep two reps in the tank and rest the full two minutes.', at: stamp(i) }, i === 0 ? { hello: true } : {});
    for (let i = 0; i < 16; i++) chatDocs['teamchat/t' + n2(i)] = Object.assign({ v: 1, role: i % 2 ? 'coach' : 'me', text: i % 2 ? 'Team answer ' + (i + 1) / 2 + ': a walk together on Saturday morning works for both of you.' : 'Team message ' + (i / 2 + 1) + ': what can we do together this week?', at: stamp(i) }, i % 2 ? {} : { by: i % 4 ? 'jacquie' : 'tyson' });
    const W2 = L.world(K.seed({ docs: chatDocs }));
    const S2 = await L.open(W2, { who: 'tyson', time: new Date(T0) });
    const T2 = tools(S2, W2);
    await T2.boot(new Date(T0 + 180000));
    // where the switch is: its box, the viewport, the page's scroll, and whether a finger at its middle would reach it
    const seg = () => S2.M(() => { const e = document.getElementById('coachSeg'), r = e.getBoundingClientRect(), de = document.documentElement, x = r.left + r.width / 2, y = r.top + r.height / 2, hit = y >= 0 && y <= innerHeight ? document.elementFromPoint(x, y) : null;
      return { segTop: Math.round(r.top), segBottom: Math.round(r.bottom), viewport: innerHeight, scrollY: Math.round(scrollY), scrollMax: Math.round(de.scrollHeight - innerHeight), onScreen: r.top >= 0 && r.bottom <= innerHeight && !!hit && !!hit.closest('#coachSeg'), buttons: Array.from(e.querySelectorAll('button')).map(b => { const q = b.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height)]; }), who: document.getElementById('coachChat').dataset.who }; });
    const notes = {}, note = async (label, rec) => { const n = await seg(); rec.note = n; notes[label] = n;
      if (EXPECT_SEG_PINNED) { if (!n.onScreen) throw new Error(label + ': the Me / Team switch is not on screen: ' + JSON.stringify(n)); if (n.buttons.some(b => b[0] < 44 || b[1] < 44)) throw new Error(label + ': a Me / Team button is under 44 px: ' + JSON.stringify(n.buttons)); }
      return n; };
    await S2.tab('coach'); await T2.ff(600);
    const a1 = await note('long-chat-opens-at-newest', await T2.step('long-chat-opens-at-newest')); // (a) and (b)
    await S2.tap('#navTitle'); await T2.ff(400); // the title bar goes to the top of today's chat
    await note('long-chat-title-tap-top', await T2.step('long-chat-title-tap-top'));
    await S2.loc('#coachSeg').scrollIntoViewIfNeeded(); await T2.ff(400); // (c) up to the switch
    const m1 = await note('long-chat-at-switch', await T2.step('long-chat-at-switch'));
    await T2.tap('[data-a="coach-seg"][data-v="team"]'); await S2.waitFor('#coachChat[data-who="team"]');
    const t1 = await note('long-chat-team', await T2.step('long-chat-team'));
    await S2.loc('#coachSeg').scrollIntoViewIfNeeded(); await T2.ff(400);
    await T2.tap('[data-a="coach-seg"][data-v="me"]'); await S2.waitFor('#coachChat[data-who="tyson"]');
    const m2 = await note('long-chat-me-again', await T2.step('long-chat-me-again'));
    await S2.loc('#coachSeg').scrollIntoViewIfNeeded(); await T2.ff(400);
    await T2.tap('[data-a="coach-seg"][data-v="team"]'); await S2.waitFor('#coachChat[data-who="team"]');
    const t2 = await note('long-chat-team-again', await T2.step('long-chat-team-again'));
    if (EXPECT_SEG_PINNED) { // each chat comes back to where it was left
      if (Math.abs(m2.scrollY - m1.scrollY) > 2) throw new Error('his own chat came back at ' + m2.scrollY + ', left at ' + m1.scrollY);
      if (Math.abs(t2.scrollY - t1.scrollY) > 2) throw new Error('the Team chat came back at ' + t2.scrollY + ', left at ' + t1.scrollY);
    }
    if (process.env.ML_NOTE) console.log('12-coach-chat switch: ' + JSON.stringify(notes) + ' opensAtNewest=' + (a1.scrollMax - a1.scrollY < 4));
    L.note = 'tools: at most ' + T.most + ' per call; longest description ' + T.longest.name + ' ' + T.longest.bytes + ' bytes';
    if (process.env.ML_NOTE) console.log('12-coach-chat ' + L.note);
  }
};
