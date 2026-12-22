// CS1 (docs/DELIBERATE-FIXES.md): closing the coach chat sheet over a live workout, with a chat longer than the sheet.
// Tyson's three rules, Dec 21, each on the lab's account and phone (tests/lab/kit.js), iPhone 15, WebKit and Chromium:
//   H  a swipe down from the handle or the title bar closes the sheet wherever the chat is scrolled
//   M  a swipe down on the messages scrolls the chat; it closes the sheet only if the chat was at its very top at the start
//   X  the × closes the sheet wherever the chat is scrolled
// Chromium gets real touch input. Playwright cannot swipe in WebKit, so there the page is sent the same touch events, and
// "scrolls" means the app left every move to the browser (none was cancelled) and the sheet did not follow the finger.
const { check, finish, swipe } = require('./helpers');
const K = require('./lab/kit');
const URL = process.env.ML_URL || 'http://127.0.0.1:8765/index.html';
const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
const engines = process.env.ML_BROWSER ? [process.env.ML_BROWSER] : ['webkit', 'chromium'];
const j = x => JSON.stringify(x);

function chat() { // 40 messages: several times the height of the sheet
  const out = {};
  for (let i = 0; i < 40; i++) {
    const at = K.at(K.WED, '08:00').getTime() + i * 60000, id = 'm' + String(i).padStart(2, '0');
    out['profiles/tyson/chat/' + id] = { v: 1, role: i % 2 ? 'coach' : 'user', text: 'Message ' + i + '. A line long enough to wrap on a phone, so that the whole chat is much taller than the sheet it is in.', at: new Date(at).toISOString(), by: 'tyson' };
  }
  return out;
}
async function phone(engine) {
  const plan = { v: 1, date: K.WED, plan: 'lift', at: K.at(K.WED, '12:00').toISOString() };
  const W = K.world(K.seed({ docs: () => Object.assign({ ['profiles/tyson/plans/' + K.WED]: plan }, chat()) }));
  const S = await K.open(engine, W, { who: 'tyson', time: K.at(K.WED, '19:30'), url: URL, shots: false, timeout: 15000 });
  const h = { S };
  h.ff = async ms => { await S.ff(ms); await S.wait(110); };
  h.greet = async () => { for (let k = 0, q = 0; k < 50 && q < 7; k++) { await h.ff(600); if (await S.M(() => !!window.MorningLaps.state.ov)) { q = 0; await S.tap('#ov:not([hidden]) [data-a="ov-close"]').catch(() => {}); } else q++; } };
  h.isOpen = () => S.M(() => !!(window.MorningLaps.state.ov && window.MorningLaps.state.ov.type === 'chat'));
  h.live = () => S.M(() => !!window.MorningLaps.wmState() && !document.getElementById('wm').hidden);
  h.top = () => S.M(() => { const l = document.querySelector('#ov #chatList'); return l ? Math.round(l.scrollTop) : -1; });
  // where: 'top', 'middle' or 'end' of the chat
  h.open = async where => {
    if (!(await h.isOpen())) await S.tap('#wm [data-a="chat-open"]');
    await S.waitFor('#ov #chatList'); await h.ff(700); await S.settle(); // the sheet has finished sliding in
    await S.waitFn(() => { const r = document.querySelector('#chatSheet').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; });
    await S.M(w => { const l = document.querySelector('#ov #chatList'), max = l.scrollHeight - l.clientHeight; l.scrollTop = w === 'top' ? 0 : w === 'middle' ? Math.round(max / 2) : max; }, where);
    await S.wait(120);
    return S.M(() => { const l = document.querySelector('#ov #chatList'); return { top: Math.round(l.scrollTop), max: l.scrollHeight - l.clientHeight }; });
  };
  h.at = sel => S.M(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }, sel);
  // a finger from (x, y) straight down by dy; gives how many moves the app took from the browser, and the sheet's furthest shift
  h.swipe = async (x, y, dy) => {
    await S.M(() => {
      const w = window.__sw = { taken: 0, shift: 0 };
      if (window.__swOn) return; window.__swOn = true;
      window.addEventListener('touchmove', e => { const s = window.__sw, sh = document.querySelector('#chatSheet'); if (e.defaultPrevented) s.taken++; const m = sh && /translateY\(([\d.]+)px\)/.exec(sh.style.transform); if (m) s.shift = Math.max(s.shift, Number(m[1])); }, { passive: true });
      return w;
    });
    if (engine === 'chromium') await swipe(S.page, x, y, x, y + dy, 240, 12);
    else await S.M(async ([x0, y0, d]) => {
      const el = document.elementFromPoint(x0, y0), wait = ms => new Promise(r => { const c = new MessageChannel(), t = performance.now(); c.port1.onmessage = () => (performance.now() - t >= ms ? r() : c.port2.postMessage(0)); c.port2.postMessage(0); });
      const send = (type, y) => { const t = { identifier: 1, target: el, clientX: x0, clientY: y, pageX: x0, pageY: y, screenX: x0, screenY: y }; let ev;
        try { const T = new Touch(t); ev = new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [T], targetTouches: type === 'touchend' ? [] : [T], changedTouches: [T] }); }
        catch (e) { ev = new Event(type, { bubbles: true, cancelable: true }); Object.defineProperty(ev, 'touches', { value: type === 'touchend' ? [] : [t] }); Object.defineProperty(ev, 'changedTouches', { value: [t] }); }
        el.dispatchEvent(ev); };
      send('touchstart', y0); for (let i = 1; i <= 12; i++) { send('touchmove', y0 + d * i / 12); await wait(20); } send('touchend', y0 + d);
    }, [x, y, dy]);
    await S.wait(150); const r = await S.M(() => window.__sw); await h.ff(400); return Object.assign(r, { open: await h.isOpen(), top: await h.top() });
  };
  await h.greet(); await h.ff(9000); await h.greet(); await S.tap('#planStart'); await S.waitFn(() => !!window.MorningLaps.wmState() && !document.getElementById('wm').hidden); await h.ff(3000);
  await S.tap('#wm [data-a="wm-next"]'); await h.ff(1000);
  return h;
}

const PLACES = ['top', 'middle', 'end'];
const SECTIONS = {
  async H(h, C) {
    for (const where of PLACES) {
      for (const [name, sel, fy] of [['the handle', '#chatSheet > .grab', 0.5], ['the title', '#chatSheet .ov-head h2', 0.5], ['the strip above the handle', '#chatSheet', 0]]) {
        const p = await h.open(where), b = await h.at(sel), r = await h.swipe(b.x + Math.min(b.w / 2, 60), b.y + (fy ? b.h * fy : 3), 420);
        C('H chat at its ' + where + ' (' + p.top + ' of ' + p.max + '): a swipe down from ' + name + ' closes it, and the workout stays', p.max > 600 && !r.open && (await h.live()), j(r));
      }
    }
    await h.open('end'); const b = await h.at('#chatSheet .ov-head h2'), r = await h.swipe(b.x + 20, b.y + 8, 30);
    C('H a short pull on the title bar (30 px) does not close it, and the sheet goes back', r.open && r.shift > 0 && !(await h.S.M(() => document.querySelector('#chatSheet').style.transform)), j(r));
  },
  async M(h, C) {
    for (const where of ['middle', 'end']) {
      const p = await h.open(where), b = await h.at('#ov #chatList'), r = await h.swipe(b.x + b.w / 2, b.y + 40, 300);
      C('M chat at its ' + where + ': a swipe down on the messages does not close the sheet or move it, and is left to the browser', r.open && r.shift === 0 && r.taken === 0, j(r));
      if (h.S.engine === 'chromium') C('M and the chat scrolls back to earlier messages', r.top < p.top - 100, p.top + ' to ' + r.top);
    }
    // the chat reaches its top during the swipe: it was not there at the start, so the sheet stays
    await h.open('top'); await h.S.M(() => { document.querySelector('#ov #chatList').scrollTop = 60; });
    let b = await h.at('#ov #chatList'), r = await h.swipe(b.x + b.w / 2, b.y + 40, 420);
    C('M a swipe that starts 60 px from the top keeps the sheet open, even past the top', r.open && r.shift === 0, j(r));
    await h.open('top'); b = await h.at('#ov #chatList'); r = await h.swipe(b.x + b.w / 2, b.y + 40, 420);
    C('M a swipe that starts with the chat at its very top closes the sheet, and the workout stays', !r.open && (await h.live()), j(r));
  },
  async X(h, C) {
    for (const where of PLACES) {
      await h.open(where); await h.S.tap('#chatSheet [data-a="ov-close"]'); await h.ff(500);
      C('X chat at its ' + where + ': the × closes it, and the workout stays', !(await h.isOpen()) && (await h.live()));
    }
    await h.open('end'); const b = await h.at('#ov #chatList'); await h.swipe(b.x + b.w / 2, b.y + 40, 200); await h.S.tap('#chatSheet [data-a="ov-close"]'); await h.ff(500);
    C('X the × closes it right after the messages were scrolled', !(await h.isOpen()));
  }
};

(async () => {
  for (const en of engines) {
    const B = en === 'webkit' ? 'WK' : 'CR'; let h = null;
    for (const tag of Object.keys(SECTIONS)) {
      if (only && !only.includes(tag)) continue;
      try { h = await phone(en); await SECTIONS[tag](h, (name, ok, detail) => check(B + ' ' + name, ok, detail)); await h.S.checkTrips(); check(B + ' ' + tag + ' no page errors', !h.S.trips.length, j(h.S.trips).slice(0, 300)); }
      catch (e) { check(B + ' ' + tag + ' ran to the end', false, String(e && e.message || e).split('\n').slice(0, 5).join(' ')); }
      if (h) await h.S.close().catch(() => {}); h = null;
    }
  }
  await K.closeBrowsers(); process.exit(finish('chat-sheet') ? 1 : 0);
})();
