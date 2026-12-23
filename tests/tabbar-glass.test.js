// The glass tab bar (docs/DELIBERATE-FIXES.md, GN1): the bubble moves under a finger. On the lab's account and phone
// (tests/lab/kit.js), iPhone 15, WebKit and Chromium, with the browser's own pointer input (Chromium also with real touch).
const { check, finish, swipe } = require('./helpers');
const K = require('./lab/kit');
const URL = process.env.ML_URL || 'http://127.0.0.1:8765/index.html';
const engines = process.env.ML_BROWSER ? [process.env.ML_BROWSER] : ['webkit', 'chromium'];
const j = x => JSON.stringify(x);

async function phone(engine, opt) {
  const W = K.world(K.seed({ docs: { ['profiles/tyson/plans/' + K.WED]: { v: 1, date: K.WED, plan: 'lift', at: K.at(K.WED, '12:00').toISOString() } } }));
  const S = await K.open(engine, W, Object.assign({ who: 'tyson', time: K.at(K.WED, '19:30'), url: URL, shots: false, timeout: 15000 }, opt)), m = S.page.mouse, h = { S };
  h.frames = async n => { for (let i = 0; i < n; i++) await S.ff(16); };
  h.idle = async () => { for (let i = 0; i < 90 && await S.M(() => document.getElementById('tabs').classList.contains('slide')); i++) await S.ff(32); await S.ff(400); await S.wait(380); };
  h.greet = async () => { for (let k = 0, q = 0; k < 50 && q < 7; k++) { await S.ff(600); await S.wait(110); if (await S.M(() => !!window.MorningLaps.state.ov)) { q = 0; await S.tap('#ov:not([hidden]) [data-a="ov-close"]').catch(() => {}); } else q++; } };
  h.tab = () => S.M(() => window.MorningLaps.state.tab);
  h.mid = t => S.M(x => { const r = document.querySelector('#tabs a[data-tab="' + x + '"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, t);
  h.look = () => S.M(() => { const n = document.getElementById('tabs'), c = r => r.left + r.width / 2, b = n.querySelector('.tb-bub').getBoundingClientRect(), on = n.querySelector('a.on'), near = Array.from(n.querySelectorAll('.tb-lens > .tb-copy > div')).find(d => Math.abs(c(d.getBoundingClientRect()) - c(b)) < 20), u = near && near.textContent;
    return { slide: n.classList.contains('slide'), left: b.left, right: b.right, x: c(b), h: b.height, barL: n.getBoundingClientRect().left, barR: n.getBoundingClientRect().right, on: on.dataset.tab, onX: c(on.getBoundingClientRect()), under: u || '', cut: Array.from(n.querySelectorAll('a')).filter(a => getComputedStyle(a).clipPath !== 'none').map(a => a.dataset.tab).join(), style: n.getAttribute('style'), near: Array.from(n.querySelectorAll('a')).filter(a => a.getAttribute('style')).length }; });
  h.rest = s => !s.slide && Math.abs(s.x - s.onX) <= 1 && !s.near && !s.under && !/--bx|--up/.test(s.style);
  h.drag = async (from, to, o = {}) => { const a = await h.mid(from), b = await h.mid(to); await m.move(a.x, a.y); await m.down(); for (let i = 1; i <= 10; i++) { await m.move(a.x + (b.x - a.x) * i / 10, a.y + (o.dy || 0) * i / 10); await h.frames(1); } await h.frames(25); if (!o.hold) { await m.up(); await h.idle(); } return b; };
  await h.greet(); return h;
}
async function run(engine) {
  const E = engine === 'webkit' ? 'WK' : 'CR', ok = (n, c, d) => check(E + ' ' + n, c, d);
  { const h = await phone(engine), S = h.S, m = S.page.mouse;
    let b = await h.drag('train', 'compete', { hold: true }), s = await h.look();
    ok('S the bubble sits under the finger, risen, with the tab beneath it in the active color', s.slide && Math.abs(s.x - b.x) <= 2 && s.h > 58 && s.h > 64 && s.under === 'Compete' && /compete/.test(s.cut) && !/train/.test(s.cut), j([b, s]));
    ok('S nothing opens until the finger lets go', (await h.tab()) === 'train');
    await m.up(); await h.idle(); s = await h.look();
    ok('S letting go opens that tab and the bubble settles exactly on it', (await h.tab()) === 'compete' && h.rest(s), j(s));
    await h.drag('compete', 'me', { dy: -160 }); ok('S sliding up off the bar keeps hold of the bubble', (await h.tab()) === 'me' && h.rest(await h.look()));
    await h.drag('me', 'train', { hold: true }); await m.move(1, 700); await h.frames(30); s = await h.look();
    ok('S past the end the bubble gives a little and stays with the bar', s.slide && s.left >= s.barL - 20, j(s)); await m.up(); await h.idle(); ok('S and Train opens', (await h.tab()) === 'train');
    await S.tap('#tabs a[data-tab="coach"]'); await h.idle(); ok('T a tap right after a slide still works', (await h.tab()) === 'coach' && h.rest(await h.look()));
    // back to where it started: nothing changes
    { const a = await h.mid('coach'), c = await h.mid('me'); await m.move(a.x, a.y); await m.down(); await m.move(c.x, a.y); await h.frames(12); await m.move(a.x, a.y); await h.frames(30); await m.up(); await h.idle(); ok('S sliding away and back changes nothing', (await h.tab()) === 'coach' && h.rest(await h.look())); }
    // Train comes back to the section it was on
    await S.tap('#tabs a[data-tab="train"]'); await h.idle(); await S.tap('.subnav a[href="#history"]'); await S.waitFn(() => window.MorningLaps.state.tab === 'history');
    await h.drag('train', 'me'); await h.drag('me', 'train'); ok('S sliding back to Train opens the section it was on', (await h.tab()) === 'history', await h.tab());
    // a slow press on the tab you are on goes to the top, as a tap does
    await S.M(() => window.scrollTo(0, 400)); await S.ff(300); await S.wait(200); const y0 = await S.M(() => scrollY), t = await h.mid('train'); await m.move(t.x, t.y); await m.down(); await S.ff(200); await h.frames(10); await m.up(); await h.idle(); await S.wait(900);
    const y1 = await S.M(() => scrollY); ok('T a slow press on the tab you are on scrolls to the top', y0 > 100 && y1 === 0, j([y0, y1]));
    // the system takes the touch away
    await h.drag('train', 'compete', { hold: true }); await S.M(() => document.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, isPrimary: true, pointerId: 1, pointerType: 'mouse' }))); await h.idle();
    s = await h.look(); ok('S an interrupted slide puts the bubble back and opens nothing', (await h.tab()) === 'history' && h.rest(s), j(s)); await m.up(); await h.idle(); ok('S and the late release opens nothing', (await h.tab()) === 'history');
    if (engine === 'chromium') { const a = await h.mid('train'), c = await h.mid('coach'), sy = await S.M(() => scrollY); await swipe(S.page, a.x, a.y, c.x, c.y - 30, 200, 10); await h.idle(); ok('S a real touch slide opens the tab and does not scroll the page', (await h.tab()) === 'coach' && sy === 0, j([await h.tab(), sy])); }
    ok('no errors', !S.trips.length, j(S.trips)); await S.page.close(); }
  { const h = await phone(engine, { reducedMotion: 'reduce' }), S = h.S, off = await S.M(() => document.documentElement.dataset.motion);
    const b = await h.drag('train', 'compete', { hold: true }), s = await h.look();
    ok('R with Animations Off the bubble is exactly under the finger and nothing grows', off === 'off' && s.slide && Math.abs(s.x - b.x) <= 1 && s.h <= 55, j([off, b, s]));
    await S.page.mouse.up(); await S.wait(150); await S.ff(50); ok('R and it lands at once', (await h.tab()) === 'compete' && h.rest(await h.look()), j(await h.look()));
    ok('R no errors', !S.trips.length, j(S.trips)); await S.page.close(); }
}
(async () => { await Promise.all(engines.map(e => run(e).catch(x => check(e + ' ran to the end', false, x.message)))); await K.closeBrowsers(); process.exit(finish('tabbar-glass') ? 1 : 0); })();
