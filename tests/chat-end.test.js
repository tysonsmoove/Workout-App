// CS3 (docs/DELIBERATE-FIXES.md): the Coach tab ends at the newest message when an answer lands, in WebKit as in Chromium.
// On the lab's account and phone (tests/lab/kit.js), iPhone 15:
//   E  the person sent a message and did not move: "Coach is typing", then the whole answer, are in sight (a short answer,
//      a long one that comes in piece by piece, one with a card, and an error note)
//   B  the same with the keyboard up, where only a line or two fits, and after it goes
//   S  a note edited in "What the coach knows": the chat behind the sheet keeps still when Save takes the keyboard away,
//      and is at its newest message when the sheet closes
//   U  the person scrolled up to read while the coach was typing: the page stays there, and the down arrow gets its dot
const { check, finish } = require('./helpers');
const K = require('./lab/kit');
const URL = process.env.ML_URL || 'http://127.0.0.1:8765/index.html';
const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
const engines = process.env.ML_BROWSER ? [process.env.ML_BROWSER] : ['webkit', 'chromium'];
const j = x => JSON.stringify(x);
const LONG = Array.from({ length: 14 }, (_, i) => 'Line ' + (i + 1) + ' of a long answer, wide enough to wrap onto a second line on a phone.').join('\n');

function chat(n) {
  const out = {};
  for (let i = 0; i < n; i++) out['profiles/tyson/chat/m' + String(i).padStart(2, '0')] = { v: 1, role: i % 2 ? 'coach' : 'me', text: 'Message ' + i + '. A line long enough to wrap on a phone, so that the chat is taller than the screen.', at: new Date(K.at(K.WED, '08:00').getTime() + i * 60000).toISOString() };
  return out;
}
async function phone(engine) {
  const W = K.world(K.seed({ docs: () => chat(12), tProfile: { coachMem: { v: 1, notes: [{ id: 'n1', text: 'Left knee sore', at: K.at(K.WED, '08:00').toISOString(), up: K.at(K.WED, '08:00').toISOString() }] } } }));
  const S = await K.open(engine, W, { who: 'tyson', time: K.at(K.WED, '19:30'), url: URL, shots: false, timeout: 15000 }), h = { S };
  h.ff = async ms => { await S.ff(ms); await S.wait(110); };
  for (let k = 0, q = 0; k < 50 && q < 7; k++) { await h.ff(600); if (await S.M(() => !!window.MorningLaps.state.ov)) { q = 0; await S.tap('#ov:not([hidden]) [data-a="ov-close"]').catch(() => {}); } else q++; }
  await S.tap('#tabs [data-tab="coach"]'); await S.waitFor('#chatText'); await h.ff(1500);
  // how far the page is from its end, and whether the last message is above the message box
  h.where = () => S.M(() => { const l = document.getElementById('chatList').lastElementChild.getBoundingClientRect(), c = document.getElementById('composer').getBoundingClientRect(), jb = document.getElementById('chatJump'), d = document.getElementById('chatJumpDot');
    return { left: Math.round(document.documentElement.scrollHeight - innerHeight - scrollY), y: Math.round(scrollY), last: Math.round(l.bottom), box: Math.round(c.top), jump: !jb.hidden, dot: !!d && !jb.hidden && !d.hidden }; });
  h.send = async (text, reply, script) => {
    await h.ff(5000); await S.M(([s, r]) => { window.__chatScript = s; window.__chatText = r; window.__chatHold = true; window.__chatRelease = null; }, [script || [], reply]);
    await S.fill('#chatText', text); await S.loc('#chatSend').click(); await S.waitFor('#chatTyping'); await S.waitFn(() => !!window.__chatRelease); await h.ff(400);
  };
  h.land = async () => { await S.M(() => window.__chatRelease()); await S.waitFn(() => !document.querySelector('#chatTyping')); await h.ff(900); };
  return h;
}
const seen = r => r.left <= 2 && r.last <= r.box;
const SECTIONS = {
  async E(h, C) {
    await h.send('What did I do yesterday?', 'Yesterday: a 25 minute run.\nMEMORY: a'); let r = await h.where(); C('E1 "Coach is typing" is in sight after a message is sent', seen(r), j(r));
    await h.land(); r = await h.where(); C('E2 a short answer is in sight when it lands', seen(r) && !r.jump, j(r));
    await h.send('Tell me more', LONG + '\nMEMORY: b'); await h.land(); r = await h.where(); C('E3 a long answer ends in sight, with no down arrow', seen(r) && !r.jump, j(r));
    await h.send('I feel sore', 'Logged you as sore today. Easy movement only.\nMEMORY: c', [{ tool: 'check_in', args: { feeling: 'sore' } }]); await h.land(); r = await h.where(); C('E4 so does an answer that logged something and has a card', seen(r) && !r.jump, j(r));
    await h.send('And tomorrow?', 'A walk.\nMEMORY: d'); await h.land(); r = await h.where(); C('E5 and the one after it', seen(r) && !r.jump, j(r));
  },
  async B(h, C) {
    // the keyboard is up (300 px): between the Today bar and the message box there is room for a line or two
    const room = () => h.S.M(() => { const l = document.getElementById('chatList').lastElementChild.getBoundingClientRect(), p = document.getElementById('coachPin').getBoundingClientRect(), c = document.getElementById('composer').getBoundingClientRect(); return { top: Math.round(l.top), bottom: Math.round(l.bottom), pin: Math.round(p.bottom), box: Math.round(c.top), jump: !document.getElementById('chatJump').hidden, kbd: document.documentElement.classList.contains('kbd') }; });
    const up = async text => { await h.ff(5000); await h.S.tap('#chatText'); await h.S.keyboard(300); await h.ff(700); await h.S.page.keyboard.type(text); await h.ff(200); };
    const hold = r => h.S.M(t => { window.__chatScript = []; window.__chatText = t; window.__chatHold = true; window.__chatRelease = null; }, r);
    const inView = r => r.bottom <= r.box && (r.top >= r.pin - 1 || r.bottom > r.box - 40) && !r.jump;
    for (const [name, stay] of [['on a phone (the text box keeps the keyboard)', true], ['when Send takes the keyboard away', false]]) {
      await up('How did my week go?'); await hold('Solid so far: 1 of 3 lift days.\nMEMORY: a');
      if (stay) await h.S.M(() => document.getElementById('chatSend').click()); else await h.S.loc('#chatSend').click(); // a script's click leaves the text box in focus, as a tap on an iPhone does
      await h.S.waitFor('#chatTyping'); await h.S.waitFn(() => !!window.__chatRelease); await h.ff(500);
      let r = await room(); C('B1 keyboard up, ' + name + ': "Coach is typing" is in sight', inView(r) && r.top >= r.pin - 1, j(r));
      await h.land(); r = await room(); C('B2 and so is the answer', inView(r), j(r));
      await h.S.M(() => document.activeElement && document.activeElement.blur()); await h.S.keyboard(0); await h.ff(900); const z = await h.where(); C('B3 and it still is when the keyboard has gone', seen(z) && !z.jump, j(z));
    }
  },
  async S(h, C) {
    const S = h.S, y = () => S.M(() => Math.round(scrollY)), a = await h.where(); C('S1 the chat opens at its newest message', seen(a), j(a));
    await S.tap('#coachKnowBtn'); await S.waitFor('#memList [data-a="mem-edit"]'); await h.ff(600);
    for (const [name, btn, up] of [['Save', 'mem-save', 300], ['Cancel', 'mem-cancel', 300], ['Save, no keyboard on the screen', 'mem-save', 0], ['Cancel, no keyboard on the screen', 'mem-cancel', 0]]) {
      await S.tap('#memList [data-a="mem-edit"]'); await S.waitFor('#memEd'); await S.keyboard(up); await h.ff(700); await S.fill('#memEd', 'Left knee sore, no lunges'); await h.ff(300);
      const y0 = await y(); await S.tap('#memList [data-a="' + btn + '"]'); await S.waitFn(() => !document.querySelector('#memEd')); await S.keyboard(0); await h.ff(2500); const y1 = await y();
      C('S2 ' + name + ': the chat behind the sheet keeps still', Math.abs(y1 - y0) <= 1, j([y0, y1]));
    }
    await S.tap('#ov:not([hidden]) #ovBack, #ov:not([hidden]) [data-a="ov-close"]'); await S.waitFn(() => !window.MorningLaps.state.ov); await h.ff(600); let z = await h.where();
    C('S3 and it is at its newest message when the sheet has closed', seen(z) && !z.jump, j(z));
    await S.M(() => window.scrollTo(0, 60)); await S.wait(150); await S.tap('#coachKnowBtn'); await S.waitFor('#memList [data-a="mem-edit"]'); await h.ff(600); const u0 = await y();
    await S.tap('#memList [data-a="mem-edit"]'); await S.waitFor('#memEd'); await h.ff(600); await S.tap('#memList [data-a="mem-save"]'); await S.waitFn(() => !document.querySelector('#memEd')); await h.ff(2500);
    await S.tap('#ov:not([hidden]) #ovBack, #ov:not([hidden]) [data-a="ov-close"]'); await S.waitFn(() => !window.MorningLaps.state.ov); await h.ff(600); const u1 = await y();
    C('S4 scrolled up to read before the sheet: it is still there after', u0 < 200 && Math.abs(u1 - u0) <= 2, j([u0, u1]));
  },
  async U(h, C) {
    await h.send('Tell me a lot', LONG + '\nMEMORY: a'); await h.S.M(() => window.scrollTo(0, 60)); await h.S.wait(150); const a = await h.where(); await h.land(); const r = await h.where();
    C('U1 scrolled up while the coach types: the page stays there when the answer lands', Math.abs(r.y - a.y) <= 2, j([a, r])); C('U2 and the down arrow has its dot', r.jump && r.dot, j(r));
    await h.S.tap('#chatJump'); await h.ff(500); const z = await h.where(); C('U3 the arrow goes to the end of the answer', seen(z) && !z.jump, j(z));
  }
};

(async () => {
  for (const en of engines) {
    const B = en === 'webkit' ? 'WK' : 'CR';
    for (const tag of Object.keys(SECTIONS)) {
      if (only && !only.includes(tag)) continue; let h = null;
      try { h = await phone(en); await SECTIONS[tag](h, (name, ok, detail) => check(B + ' ' + name, ok, detail)); await h.S.checkTrips(); check(B + ' ' + tag + ' no page errors', !h.S.trips.length, j(h.S.trips).slice(0, 300)); }
      catch (e) { check(B + ' ' + tag + ' ran to the end', false, String(e && e.message || e).split('\n').slice(0, 5).join(' ')); }
      if (h) await h.S.close().catch(() => {});
    }
  }
  await K.closeBrowsers(); process.exit(finish('chat-end') ? 1 : 0);
})();
