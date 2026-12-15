// The checks for version 22: the tab bar kept on the visible part of the screen (with the app in a cross-origin
// frame whose bottom is cut off), the Chipotle builder's rules, the Customize sheet, the restaurants hub, and the
// small fixes from review. Headless browser, browser-only mode, seeded storage.
// Run: node tests/v22.test.js   (ML_ONLY=K runs just that section)
const { chromium, check, results, T, newPage, val, txt, has, fill, go, finish, swipe, pickDay } = require('./helpers');
const { wkPlan } = require('./helpers'); // version 35
const { URL: APP_URL } = require('./helpers'); // Version 42: the frame loads the page under test (ML_URL), not whatever is on :8765
const kv = (page, path) => page.evaluate(p => (JSON.parse(localStorage.getItem('ml.kv') || '{}'))[p] || null, path);
const ses = (page, d) => page.evaluate(x => (JSON.parse(localStorage.getItem('ml.sessions') || '{}'))[x] || null, d);
const ML = (page, fn, arg) => page.evaluate(fn, arg);
const settled = page => page.waitForFunction(() => window.MorningLaps.state.ready && !!(JSON.parse(localStorage.getItem('ml.kv') || '{}'))['profiles/jacquie/weekgoals/' + (function () { const s = window.MorningLaps.state.today, d = new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8))); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); })()]);
const switchTo = async (page, pid) => { await page.click('#whoBtn'); await page.click('[data-a="who-pick"][data-pid="' + pid + '"]'); await page.waitForFunction(p => window.MorningLaps.state.pid === p && document.getElementById('ov').hidden, pid); };
const plus = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const watchWrites = page => page.evaluate(() => { window.__w = []; if (window.__wOn) return; window.__wOn = true; const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k) { if (k === 'ml.kv' || k === 'ml.sessions' || k === 'ml.settings') window.__w.push(k); return set.apply(this, arguments); }; });
const writes = page => page.evaluate(() => window.__w.slice());
const HP = 'Indianapolis Healthplex';
// what version 17's screens saved for the same inputs (captured from the version 17 build, ids and timestamps aside)
const GOLD = {
  "lift.checkin": {"v":2,"date":"2026-12-09","phase":3,"checkin":"strong","treadmill":{"minutes":5,"title":""},"notes":"felt good","kind":"strength","day":"fba","ex":{"squat":{"w":155,"reps":[10,10,10]},"dbbench":{"w":30,"reps":[10,10,10]},"latpull":{"w":110,"reps":[10,10,10]},"dbshoulder":{"w":20,"reps":[10,10]},"legcurl":{"w":60,"reps":[10,10]},"legraise":{"reps":[10,10]}},"planned":["squat","dbbench","latpull","dbshoulder","legcurl","legraise"],"plannedBase":["squat","dbbench","latpull","dbshoulder","legcurl","legraise"],"swaps":{},"qualifyOverride":null,"qualifies":true,"complete":true},
  "lift.plain": {"v":2,"date":"2026-12-09","phase":3,"treadmill":{"minutes":5,"title":""},"notes":"felt good","kind":"strength","day":"fba","ex":{"squat":{"w":155,"reps":[10,10,10]},"dbbench":{"w":30,"reps":[10,10,10]},"latpull":{"w":110,"reps":[10,10,10]},"dbshoulder":{"w":20,"reps":[10,10]},"legcurl":{"w":60,"reps":[10,10]},"legraise":{"reps":[10,10]}},"planned":["squat","dbbench","latpull","dbshoulder","legcurl","legraise"],"plannedBase":["squat","dbbench","latpull","dbshoulder","legcurl","legraise"],"swaps":{},"qualifyOverride":null,"qualifies":true,"complete":true},
  "cardio.checkin": {"v":2,"date":"2026-12-09","kind":"activity","acts":[{"a":"hptrack","name":"Track walk","min":32,"feel":null,"hurt":false,"note":"16 laps (2.0 mi)","mv":true}],"checkin":"tired"},
  "cardio.plain": {"v":2,"date":"2026-12-09","kind":"activity","acts":[{"a":"hptrack","name":"Track walk","min":32,"feel":null,"hurt":false,"note":"16 laps (2.0 mi)","mv":true}]},
  "swim.checkin": {"v":2,"date":"2026-12-09","kind":"activity","acts":[{"a":"hpswim","name":"Lap swim, easy","min":20,"feel":null,"hurt":false,"note":"8 lengths (200 yd)","mv":true}],"checkin":"tired"},
  "treadmill.checkin": {"v":2,"date":"2026-12-09","phase":3,"checkin":"tired","treadmill":{"minutes":22,"title":""},"notes":"","kind":"cardio"},
  "treadmill.plain": {"v":2,"date":"2026-12-09","phase":3,"treadmill":{"minutes":22,"title":""},"notes":"","kind":"cardio"},
  "recovery.checkin": {"v":2,"date":"2026-12-09","kind":"activity","acts":[{"a":"stretchfull","name":"Gentle full-body stretch","min":10,"feel":null,"hurt":false,"note":"","mv":true},{"a":"hpsauna","name":"Dry sauna","min":12,"feel":null,"hurt":false,"note":"","mv":false}],"checkin":"sore"},
  "recovery.plain": {"v":2,"date":"2026-12-09","kind":"activity","acts":[{"a":"stretchfull","name":"Gentle full-body stretch","min":10,"feel":null,"hurt":false,"note":"","mv":true},{"a":"hpsauna","name":"Dry sauna","min":12,"feel":null,"hurt":false,"note":"","mv":false}]},
  "rest.plain": {"v":2,"date":"2026-12-09","phase":3,"kind":"rest","notes":""},
  "rest.checkin": {"v":2,"date":"2026-12-09","phase":3,"checkin":"rest","kind":"rest","notes":""},
  "j.circuit": {"v":2,"date":"2026-12-09","kind":"activity","acts":[{"a":"hpcircuit","name":"Light machine circuit","min":15,"feel":null,"hurt":false,"note":"","mv":true}]},
  "j.walk": {"v":2,"date":"2026-12-09","kind":"activity","acts":[{"a":"walkeasy","name":"Easy walk","min":20,"feel":"good","hurt":false,"note":"around the block","mv":true}]},
  "j.good.checkin": {"v":2,"date":"2026-12-09","kind":"activity","acts":[{"a":"hptrack","name":"Track walk + Light machine circuit","min":25,"feel":null,"hurt":false,"note":"Track walk 10 min, 6 laps (0.75 mi) · Light machine circuit 15 min","mv":true}],"checkin":"good"},
  "j.sore.checkin": {"v":2,"date":"2026-12-09","kind":"activity","acts":[{"a":"stretchfull","name":"Gentle full-body stretch","min":8,"feel":null,"hurt":false,"note":"","mv":true},{"a":"hpwhirl","name":"Whirlpool","min":10,"feel":null,"hurt":false,"note":"","mv":false}],"checkin":"sore"},
  "j.rest.plain": {"v":2,"date":"2026-12-09","kind":"rest","notes":""},
  "j.rest.checkin": {"v":2,"date":"2026-12-09","kind":"rest","notes":"","checkin":"rest"},
};
const strip = r => { if (!r) return r; const c = JSON.parse(JSON.stringify(r)); ['savedAt', 'updatedAt', 'progAt'].forEach(k => delete c[k]); (c.acts || []).forEach(a => { delete a.id; delete a.at; }); return c; };

/* ---------- the seed: Mon Oct 26 through Fri Dec 4, "today" Wed Dec 9 ---------- */
const WEEKS = ['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'];
const reps = (n, c) => Array.from({ length: c || 3 }, () => n);
const SETS = (day, i) => day === 'push' ? { chestpress: { w: 70 + 5 * i, reps: reps(12) }, inclinedb: { w: 25 + 5 * Math.floor(i / 2), reps: reps(10) }, shoulderpress: { w: 50, reps: reps(10) } }
  : day === 'pull' ? { latpull: { w: 80 + 5 * i, reps: reps(12) }, seatedrow: { w: 80 + 5 * i, reps: reps(10) }, dbcurl: { w: 20, reps: reps(11) } }
  : { squat: { w: 95 + 10 * i, reps: reps(10) }, dbrdl: { w: 30 + 5 * i, reps: reps(12) }, legcurl: { w: 60, reps: reps(12) } };
const lift = (date, day, phase, ex, extra) => Object.assign({ v: 2, date, kind: 'strength', day, phase, planned: Object.keys(ex), plannedBase: Object.keys(ex), swaps: {}, ex, qualifies: true, complete: true, treadmill: { minutes: 20, title: '' }, savedAt: date + 'T12:00:00Z', updatedAt: date + 'T12:00:00Z' }, extra);
const tread = (date, phase) => ({ v: 2, date, kind: 'cardio', phase, treadmill: { minutes: 25, title: 'Fitness+ run' }, savedAt: date + 'T12:00:00Z', updatedAt: date + 'T12:00:00Z' });
const act = (date, a, name, min) => ({ id: 'a-' + a + '-' + date, a, name, min, feel: 'good', hurt: false, note: '', mv: true, at: date + 'T12:00:00Z' });
const day = (date, acts) => ({ v: 2, date, kind: 'activity', acts, savedAt: date + 'T12:00:00Z', updatedAt: date + 'T12:00:00Z' });
// opt.tProfile / opt.jProfile: extra profile fields. opt.jGym: Jacquie's gym ('' for none). opt.drafts: Tyson's drafts on this phone.
function seedDocs(opt) {
  opt = opt || {};
  const sessions = {}, kv = {};
  WEEKS.forEach((ws, i) => { const ph = i < 2 ? 1 : i === 2 ? 2 : 3, d = n => plus(ws, n);
    sessions[d(0)] = lift(d(0), 'push', ph, SETS('push', i)); sessions[d(1)] = tread(d(1), ph); sessions[d(2)] = lift(d(2), 'pull', ph, SETS('pull', i)); sessions[d(3)] = tread(d(3), ph);
    sessions[d(4)] = i === 0 ? tread(d(4), ph) : lift(d(4), 'legs', ph, SETS('legs', i));
    kv['profiles/jacquie/sessions/' + d(0)] = day(d(0), [act(d(0), 'walkeasy', 'Easy walk', 20)]);
    kv['profiles/jacquie/sessions/' + d(2)] = day(d(2), [act(d(2), 'chairyoga', 'Chair yoga', 20)]);
    kv['profiles/jacquie/sessions/' + d(4)] = day(d(4), [act(d(4), 'walkeasy', 'Easy walk', 20)]);
  });
  kv['profiles/jacquie'] = Object.assign({ name: 'Jacquie', place: opt.jGym == null ? HP : opt.jGym, placeSince: '2026-11-01', body: { sex: 'f', age: 30, heightIn: 64, weightLb: 150, activity: 'light', pace: 'maintain' } }, opt.jProfile);
  kv['profiles/tyson'] = Object.assign({ name: 'Tyson', place: HP, placeSince: '2026-11-01' }, opt.tProfile);
  kv['comp/settings'] = { start: '2026-10-26', stakes: '' };
  return { sessions, settings: Object.assign({ startDate: '2026-10-26', goal: 5, maxed: {}, swaps: {}, split: 'full' }, opt.settings), kv, drafts: opt.drafts || null };
}
const local = docs => 'if(!localStorage.getItem("seeded")){localStorage.setItem("seeded","1");localStorage.setItem("ml.sessions",' + JSON.stringify(JSON.stringify(docs.sessions)) + ');localStorage.setItem("ml.settings",' +
  JSON.stringify(JSON.stringify(docs.settings)) + ');localStorage.setItem("ml.kv",' + JSON.stringify(JSON.stringify(docs.kv)) + ');' + (docs.drafts ? 'localStorage.setItem("ml.drafts",' + JSON.stringify(JSON.stringify(docs.drafts)) + ');' : '') + '}';
const at = d => T(d + 'T17:00:00Z');
const FRI = '2026-12-04', TUE = '2026-12-08', WED = '2026-12-09';
const FULLA = [['squat', 3], ['dbbench', 3], ['latpull', 3], ['dbshoulder', 2], ['legcurl', 2], ['legraise', 2]];

/* ---------- barcode photos, drawn in a blank page ---------- */
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const P13 = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const PE = ['EEEOOO', 'EEOEOO', 'EEOOEO', 'EEOOOE', 'EOEEOO', 'EOOEEO', 'EOOOEE', 'EOEOEO', 'EOEOOE', 'EOOEOE']; // UPC-E, number system 0
const ean13 = d => { const par = P13[+d[0]]; let s = '101'; for (let i = 1; i <= 6; i++) s += (par[i - 1] === 'L' ? L : G)[+d[i]]; s += '01010'; for (let i = 7; i <= 12; i++) s += R[+d[i]]; return s + '101'; };
const upca = d => ean13('0' + d); // a UPC-A symbol is an EAN-13 with a leading 0
const ean8 = d => '101' + [0, 1, 2, 3].map(i => L[+d[i]]).join('') + '01010' + [4, 5, 6, 7].map(i => R[+d[i]]).join('') + '101';
const upce = d => { const par = PE[+d[7]]; let s = '101'; for (let i = 0; i < 6; i++) s += ((par[i] === 'O') === (d[0] === '0') ? L : G)[+d[1 + i]]; return s + '010101'; }; // number system 1 swaps odd and even
function drawPhoto(o) { // runs in the page: a package label on a table, photographed
  const W = o.W || 1200, H = o.H || 900, m = o.module || 4, quiet = 12, barH = o.barH || 220;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#b9b2a6'; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W / 2, H / 2); g.rotate((o.angle || 0) * Math.PI / 180 + (o.turn ? Math.PI / 2 : 0));
  if (o.bits) {
    const bw = (o.bits.length + 2 * quiet) * m, bh = barH + 90;
    g.fillStyle = '#fbfaf6'; g.fillRect(-bw / 2 - 40, -bh / 2 - 40, bw + 80, bh + 80);
    g.fillStyle = '#16130f'; let x = -bw / 2 + quiet * m;
    for (const b of o.bits) { if (b === '1') g.fillRect(x, -bh / 2, m, barH); x += m; }
    g.font = Math.round(m * 9) + 'px monospace'; g.textAlign = 'center'; g.fillText(o.text || '', 0, -bh / 2 + barH + m * 11);
  } else { // a nutrition label, or a plate: the stub does not read it
    g.fillStyle = '#fbfaf6'; g.fillRect(-W * 0.35, -H * 0.4, W * 0.7, H * 0.8); g.fillStyle = '#16130f'; g.font = 'bold ' + Math.round(H / 14) + 'px sans-serif'; g.textAlign = 'center';
    (o.lines || ['Nutrition Facts', 'Serving size 2/3 cup (55 g)', 'Calories 230']).forEach((t, i) => g.fillText(t, 0, -H * 0.25 + i * H / 9));
  }
  g.restore();
  if (!o.blur) return c.toDataURL(o.jpeg ? 'image/jpeg' : 'image/png', 0.9);
  const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const g2 = c2.getContext('2d'); g2.filter = 'blur(' + o.blur + 'px)'; g2.drawImage(c, 0, 0);
  return c2.toDataURL('image/png');
}

(async () => {
  const browser = await chromium.launch();
  let ctx, page; const consoleErrors = [];
  // photos for Snap a meal: a plain one (the stub decides what it "shows") and two real barcodes for the reader
  const gen = await (await browser.newContext()).newPage();
  const photo = async (name, o) => { const url = await gen.evaluate(drawPhoto, o), jpeg = url.startsWith('data:image/jpeg'); return { name: name + (jpeg ? '.jpg' : '.png'), mimeType: jpeg ? 'image/jpeg' : 'image/png', buffer: Buffer.from(url.split(',')[1], 'base64') }; };
  const PH = { plain: await photo('plate', { W: 2400, H: 1800, lines: ['lunch'], jpeg: true }), upca: await photo('upca', { bits: upca('012345678905'), text: '0 12345 67890 5', angle: 3 }), ean13: await photo('ean13', { bits: ean13('4006381333931'), text: '4 006381 333931', angle: -2 }) };
  const open = async (opts) => {
    ({ ctx, page } = await newPage(browser, Object.assign({ time: at(WED), width: 390, height: 844 }, opts))); page.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) consoleErrors.push(m.text()); }); page.on('pageerror', e => consoleErrors.push('uncaught: ' + e.message));
    await settled(page); await page.clock.fastForward(2500); // past anything announced on opening
    await page.evaluate(() => { const f = window.MorningLaps.state.fxn; f.burst = 0; f.milestone = 0; window.__off = []; window.__maxY = 0; addEventListener('scroll', () => { window.__maxY = Math.max(window.__maxY, scrollY); }, { passive: true }); });
    return page;
  };
  const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
  const section = async (tag, fn) => {
    if (only && !only.includes(tag)) return;
    try { await fn(); } catch (e) { if (process.env.ML_STACK) console.log(e.stack);
      let where = ''; try { where = ' [wm: ' + JSON.stringify(await page.evaluate(() => { const w = window.MorningLaps.wmState(); return w ? [w.view, w.plan.kind] : null; })) + '; sheet: ' + (await page.evaluate(() => { const o = window.MorningLaps.state.ov; return o ? o.type : ''; })) + '; after: ' + (results.length ? results[results.length - 1].name : 'start') + ']'; } catch (e2) { /* page gone */ }
      check(tag + ' ran to the end', false, String(e && e.message || e).split('\n')[0] + where);
    }
    try { if (ctx) await ctx.close(); } catch (e) { /* already closed */ }
  };
  // tap: the target must already be fully on screen (inside the viewport, and inside the sheet's own scroll area when it
  // has one), so a flow made of taps needs no scrolling. What was off screen is collected in window.__off.
  const tap = async sel => {
    await page.waitForSelector(sel);
    const off = await page.evaluate(s => { const el = document.querySelector(s), r = el.getBoundingClientRect(), b = el.closest('.ls-body'), c = b ? b.getBoundingClientRect() : { top: 0, bottom: innerHeight };
      const out = r.top < Math.max(0, c.top) - 1 || r.bottom > Math.min(innerHeight, c.bottom) + 1 || r.left < -1 || r.right > innerWidth + 1; if (out) window.__off.push(s + ' ' + Math.round(r.top) + '..' + Math.round(r.bottom)); el.click(); return out; }, sel);
    return !off;
  };
  const offs = () => page.evaluate(() => ({ off: window.__off.slice(), maxY: window.__maxY, y: scrollY }));
  const ovType = () => page.evaluate(() => { const o = window.MorningLaps.state.ov; return o ? o.type : ''; });
  const noOv = () => page.waitForFunction(() => !window.MorningLaps.state.ov);
  const wmv = () => page.evaluate(() => { const w = window.MorningLaps.wmState(); return w ? w.view : null; });
  const waitView = v => page.waitForFunction(x => { const w = window.MorningLaps.wmState(); return (w ? w.view : null) === x; }, v);
  const fxn = () => page.evaluate(() => Object.assign({}, window.MorningLaps.state.fxn));
  const pick = async c => { await page.click('[data-a="ci-pick"][data-v="' + c + '"]'); await page.waitForSelector('#ciPreview'); };
  const rows = () => page.$$eval('#todayRows .trow', els => els.map(e => e.querySelector('.tr-t b').textContent + ' | ' + e.querySelector('.tr-t .tiny').textContent));
  const inView = sel => page.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.width > 0; }, sel);
  const pageH = () => page.evaluate(() => document.documentElement.scrollHeight);
  const blur = () => page.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
  // type a full Full Body A into the lift sheet (inside the sheet the body scrolls; the page does not)
  const typeLift = async (extra) => {
    await fill(page, '#tmMin', 5);
    for (const [k, n] of FULLA) { if (k !== 'legraise') await page.click('[data-usew="' + k + '"]'); for (let i = 0; i < n; i++) await fill(page, '#r-' + k + '-' + i, 10); }
    if (extra) await extra();
    await fill(page, '#notes', 'felt good'); await blur();
  };
  const saveLift = async kind => { await page.click('#saveBtn'); await page.waitForFunction(([d, k]) => { const r = (JSON.parse(localStorage.getItem('ml.sessions') || '{}'))[d]; return r && r.kind === k && !window.MorningLaps.state.ov; }, [WED, kind || 'strength']); };
  const savedAct = (pid, n) => page.waitForFunction(([p, d, k]) => { const r = p === 'tyson' ? (JSON.parse(localStorage.getItem('ml.sessions') || '{}'))[d] : (JSON.parse(localStorage.getItem('ml.kv') || '{}'))['profiles/jacquie/sessions/' + d]; return r && (r.acts || []).length >= k && !window.MorningLaps.state.ov; }, [pid, WED, n]);
  const recOf = (pid, d) => pid === 'tyson' ? ses(page, d || WED) : kv(page, 'profiles/jacquie/sessions/' + (d || WED));

  const STUB = ';(' + require('./helpers').capStub.toString() + ')();';
  const THU = '2026-12-10', SAT = '2026-12-12', SUN = '2026-12-13', MON2 = '2026-12-14';
  // Indianapolis is five hours behind UTC in December
  const NOON = T(WED + 'T17:00:00Z'), BEFORE5 = T(WED + 'T21:59:00Z'), AFTER5 = T(WED + 'T22:01:00Z'), EVENING = T(THU + 'T00:00:00Z'), FRI_EVE = T(SAT + 'T00:00:00Z');
  const SUN_4PM = T(SUN + 'T21:00:00Z'), SUN_6PM = T(SUN + 'T23:00:00Z'), MON_7AM = T(MON2 + 'T12:00:00Z'), TUE_7AM = T('2026-12-15T12:00:00Z');
  const scores = () => page.evaluate(() => { const M = window.MorningLaps; return JSON.stringify([M.weekScore('tyson'), M.weekScore('jacquie'), M.liveGoals('tyson'), M.liveGoals('jacquie'), ['tyson', 'jacquie'].map(p => M.badgesFor(p).filter(b => b.earned).map(b => b.id)), M.compWeeks()]); });
  const sessionsRaw = () => page.evaluate(() => [localStorage.getItem('ml.sessions'), JSON.stringify(Object.keys(JSON.parse(localStorage.getItem('ml.kv') || '{}')).filter(k => /\/sessions\//.test(k)).sort().map(k => [k, JSON.parse(localStorage.getItem('ml.kv'))[k]]))]);
  const planDoc = (pid, d) => kv(page, 'profiles/' + pid + '/plans/' + d);
  const waitPlan = (pid, d, v) => page.waitForFunction(([p, x, w]) => { const k = (JSON.parse(localStorage.getItem('ml.kv') || '{}'))['profiles/' + p + '/plans/' + x]; return w == null ? !k : !!k && k.plan === w; }, [pid, d, v]);
  const redraw = async () => { await go(page, 'fuel'); await go(page, 'train'); };
  const act = (date, a, name, min) => ({ id: 'a-' + a + '-' + date, a, name, min, feel: 'good', hurt: false, note: '', mv: true, at: date + 'T12:00:00Z' });
  // the seed with a little more in it: check-in picks, protein, a deload, plans and long days
  function rich(opt) {
    const docs = seedDocs(opt), S = docs.sessions, food = (pid, d, prot) => { docs.kv['profiles/' + pid + '/food/' + d] = { v: 1, date: d, items: [{ id: 'f' + d, meal: 'd', name: 'Dinner', qty: 1, n: [2000, prot] }], water: 0 }; };
    WEEKS.forEach((ws, i) => { [0, 2, 4].forEach(n => { const r = S[plus(ws, n)]; if (r && r.kind === 'strength') r.checkin = 'strong'; }); if (i >= 2) S[plus(ws, 3)].checkin = 'short'; // Thursdays, 4 of the 6 weeks
      if (i >= 2) { [0, 2, 4].forEach(n => food('tyson', plus(ws, n), 120)); food('tyson', plus(ws, 1), 40); } });
    S[FRI].deload = true; S[FRI].ex.squat.w = 130; // a deload session: lighter, and left out of the trend
    return docs;
  }

  const MORNING = T(WED + 'T12:30:00Z'); // 7:30 a.m. in Indianapolis
  const sel = () => page.evaluate(() => window.MorningLaps.state.selDate);
  const box = s => page.$eval(s, e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const closeSheet = async () => { await page.evaluate(() => { const b = document.querySelector('#ov [data-a="ov-close"]'); if (b) b.click(); else window.MorningLaps.state.ov && document.getElementById('ov').click(); }); await noOv(); };
  const swipeOn = async (s, fx, fy, tx, ty, ms) => { const b = await box(s); await swipe(page, b.x + b.w * fx, b.y + (fy <= 1 ? b.h * fy : fy), b.x + b.w * tx, b.y + (ty <= 1 ? b.h * ty : ty), ms || 160); await page.waitForTimeout(380); };
  const fuelOf = (pid, d) => kv(page, 'profiles/' + pid + '/food/' + d);
  // sleep for the seed: 7 h 30 m before a lift morning, 6 h 20 m before a treadmill morning; Jacquie a steady 7 h 45 m
  function withSleep(docs) {
    WEEKS.forEach(ws => { [0, 1, 2, 3, 4].forEach(n => { const d = plus(ws, n), long = n % 2 === 0;
      docs.kv['profiles/tyson/sleep/' + d] = { v: 1, date: d, bed: long ? '22:30' : '23:40', wake: '06:00', mins: long ? 450 : 380, hours: long ? 7.5 : 6.33, feel: long ? 'rested' : 'ok', src: 'manual', at: d + 'T11:00:00Z' };
      docs.kv['profiles/jacquie/sleep/' + d] = { v: 1, date: d, bed: '22:45', wake: '06:30', mins: 465, hours: 7.75, feel: 'rested', src: 'manual', at: d + 'T11:30:00Z' }; }); });
    return docs;
  }

  // ---------- K: the tab bar stays on the part of the screen that can be seen ----------
  await section('K', async () => {
    await open({ me: 'tyson', time: NOON, init: local(rich()) });
    const unit = await page.evaluate(() => { const f = window.MorningLaps.dockOffset; return [
      f({ innerHeight: 844, vvTop: 0, vvHeight: 844, ioBottom: 844 }), f({ innerHeight: 844, vvTop: 0, vvHeight: 844, ioBottom: 754 }), f({ innerHeight: 844, vvTop: 0, vvHeight: 500, ioBottom: 844 }),
      f({ innerHeight: 844, vvTop: 60, vvHeight: 784, ioBottom: NaN }), f({ innerHeight: 844, vvTop: 60, vvHeight: 700, ioBottom: 800 }), f({ innerHeight: 844, vvTop: NaN, vvHeight: NaN, ioBottom: NaN }),
      f({ innerHeight: 844, vvTop: 0, vvHeight: 900, ioBottom: 900 }), f({ innerHeight: 844, vvTop: 0, vvHeight: 844, ioBottom: 0 }), f({ innerHeight: 0 }), f({ innerHeight: 844, vvTop: 0, vvHeight: 844, ioBottom: 753.6 }), f(null)]; });
    check('K dockOffset: the smaller of the two visible bottoms, never below 0, innerHeight when neither is known', same(unit, [0, 90, 344, 0, 84, 0, 0, 0, 0, 90, 0]), JSON.stringify(unit));
    const b0 = await page.evaluate(() => { const r = document.getElementById('tabs').getBoundingClientRect(); return [innerHeight - r.bottom, getComputedStyle(document.documentElement).getPropertyValue('--lift'), !!document.getElementById('dockSentinel')]; });
    check('K with nothing cut off the bar sits 12 px from the bottom, as before', b0[0] === 12 && (b0[1] === '' || b0[1].trim() === '0px') && b0[2], JSON.stringify(b0));
    // shrink rules
    await page.evaluate(() => { document.getElementById('main').insertAdjacentHTML('beforeend', '<div style="height:1600px"></div>'); });
    const sh = await page.evaluate(() => new Promise(res => { const n = document.getElementById('tabs'), out = []; scrollTo(0, 200); setTimeout(() => { scrollTo(0, 320); setTimeout(() => { out.push(n.classList.contains('mini')); scrollTo(0, 316); setTimeout(() => { out.push(n.classList.contains('mini')); scrollTo(0, 500); setTimeout(() => { scrollTo(0, 620); setTimeout(() => { out.push(n.classList.contains('mini')); setTimeout(() => { out.push(n.classList.contains('mini')); res(out); }, 950); }, 60); }, 60); }, 60); }, 60); }, 60); }));
    // version 33: it stays small after stopping, like iOS (version 22 opened it again within a second)
    check('K the bar shrinks on the way down, is full again on any scroll up, and stays small after stopping', same(sh, [true, false, true, true]), JSON.stringify(sh));
    await page.evaluate(() => new Promise(res => { scrollTo(0, 700); setTimeout(() => { scrollTo(0, 820); setTimeout(res, 60); }, 60); }));
    const wasMini = await page.$eval('#tabs', n => n.classList.contains('mini')); await page.click('#tabs a[data-tab="fuel"]'); await page.waitForFunction(() => window.MorningLaps.state.tab === 'fuel');
    check('K a tap on the shrunk bar switches tabs on the first tap', wasMini && (await page.evaluate(() => window.MorningLaps.state.tab)) === 'fuel');
    await go(page, 'train'); await page.evaluate(() => { document.getElementById('main').insertAdjacentHTML('beforeend', '<div style="height:1600px"></div>'); });
    const topFull = await page.evaluate(() => new Promise(res => { const n = document.getElementById('tabs'); scrollTo(0, 200); setTimeout(() => { scrollTo(0, 300); setTimeout(() => { scrollTo(0, 0); setTimeout(() => res(n.classList.contains('mini')), 80); }, 60); }, 60); }));
    check('K and it is full size at the top of the page', topFull === false);
    // the way out: the bar under the header
    await go(page, 'me'); await watchWrites(page);
    const card = await page.evaluate(() => Array.from(document.querySelectorAll('#tabPosCard button')).map(b => b.textContent + (b.classList.contains('on') ? '*' : '')));
    await page.click('[data-a="tabpos"][data-v="top"]'); await page.waitForFunction(() => document.documentElement.classList.contains('tabtop')); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(150);
    const tp = await page.evaluate(() => { const n = document.getElementById('tabs'), r = n.getBoundingClientRect(), h = document.getElementById('navbar').getBoundingClientRect(), /* version 26: the slim top bar */ m = document.getElementById('main').getBoundingClientRect(), cs = getComputedStyle(n);
      return { pos: cs.position, underHeader: r.top >= h.bottom - 1, aboveMain: r.bottom <= m.top + 1, glass: /blur/.test(cs.backdropFilter || cs.webkitBackdropFilter || ''), h: r.height, ls: localStorage.getItem('ml.tabpos'), prev: n.previousElementSibling.tagName, tabs: n.querySelectorAll('a').length, pad: parseFloat(getComputedStyle(document.querySelector('.wrap')).paddingBottom) }; });
    check('K Me has "Tab bar position: Bottom (default) / Top"', same(card, ['Bottom (default)*', 'Top']), JSON.stringify(card));
    check('K Top puts the same glass capsule under the header, in the flow of the page, covering nothing', tp.pos === 'sticky' && tp.underHeader && tp.aboveMain && tp.glass && tp.h === 64 && tp.prev === 'HEADER' && tp.tabs === 5 /* version 26: Coach is a tab */ && tp.pad < 40, JSON.stringify(tp));
    check('K the choice is kept on this phone only: nothing was saved to the log', tp.ls === '"top"' && (await writes(page)).length === 0, JSON.stringify(await writes(page)));
    await page.click('#tabs a[data-tab="fuel"]'); await page.waitForFunction(() => window.MorningLaps.state.tab === 'fuel'); await page.reload(); await page.waitForSelector('#main .card');
    const kept = await page.evaluate(() => { const n = document.getElementById('tabs'), r = n.getBoundingClientRect(), first = document.querySelector('#main > *').getBoundingClientRect(); return [document.documentElement.classList.contains('tabtop'), r.bottom <= first.top + 1, n.querySelector('a.on').dataset.tab]; });
    check('K it survives a reload, and the tabs still work from the top', kept[0] && kept[1], JSON.stringify(kept));
    await go(page, 'me'); await page.click('[data-a="tabpos"][data-v="bottom"]'); await page.waitForFunction(() => !document.documentElement.classList.contains('tabtop'));
    const back = await page.evaluate(() => { const n = document.getElementById('tabs'), r = n.getBoundingClientRect(); return [getComputedStyle(n).position, innerHeight - r.bottom, n.nextElementSibling.id]; });
    check('K Bottom puts it back', same(back, ['fixed', 12, 'toast']), JSON.stringify(back));
    await ctx.close();
    // a frame taller than what can be seen: the app in a cross-origin iframe whose bottom 90 px are cut off
    // Version 42: the iframe loads the page under test (ML_URL); a fixed :8765 loaded whichever page another server had there
    const http = require('http'), appOrigin = new (require('url').URL)(APP_URL).origin, appPort = new (require('url').URL)(APP_URL).port;
    const harness = h => '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;overflow:hidden}#box{width:390px;height:' + h + 'px;overflow:hidden;position:relative}iframe{width:390px;height:844px;border:0;display:block}</style></head><body><div id="box"><iframe id="app" src="' + APP_URL + '"></iframe></div></body></html>';
    const srv = http.createServer((q, r) => { const h = /h=(\d+)/.exec(q.url); r.writeHead(200, { 'content-type': 'text/html' }); r.end(harness(h ? Number(h[1]) : 754)); });
    await new Promise(res => srv.listen(8766, '127.0.0.1', res));
    try {
      for (const cut of [90, 0]) for (const who of ['tyson', 'jacquie']) {
        const c2 = await browser.newContext({ viewport: { width: 390, height: 844 - cut }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); const p2 = await c2.newPage(); const errs = [];
        p2.on('pageerror', e => errs.push(e.message)); p2.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) errs.push(m.text()); });
        await p2.addInitScript(([w, seed, port]) => { if (location.port !== port) return; if (!localStorage.getItem('ml.me')) localStorage.setItem('ml.me', JSON.stringify(w)); (0, eval)(seed);
          window.addEventListener('DOMContentLoaded', () => { const ov = document.getElementById('ov'); if (!ov) return; const sweep = () => { if (!ov.classList.contains('center')) return; const b = ov.querySelector('[data-a="ov-close"]'); if (b) b.click(); }; new MutationObserver(sweep).observe(ov, { childList: true, attributes: true }); sweep(); }); }, [who, local(rich()), appPort]); // announcements are closed as they come, as the other suites do
        await p2.goto('http://localhost:8766/?h=' + (844 - cut));
        const fr = p2.frames().find(f => f.url().startsWith(appOrigin + '/')); await fr.waitForSelector('#main .card'); await fr.waitForFunction(() => window.MorningLaps.state.ready); await p2.waitForTimeout(3200); await fr.waitForFunction(() => !window.MorningLaps.state.ov);
        const vis = 844 - cut;
        const where = () => fr.evaluate(v => { const n = document.getElementById('tabs'); return { ih: innerHeight, lift: window.MorningLaps.dock.lift, bar: [Math.round(n.getBoundingClientRect().top), Math.round(n.getBoundingClientRect().bottom)], tabs: Array.from(n.querySelectorAll('a')).map(a => { const r = a.getBoundingClientRect(); return r.top >= 0 && r.bottom <= v && (r.height > 30 || (n.classList.contains('mini') && r.height > 20)); }) /* version 33: at the bottom of the page the bar stays small (icons), still fully in view */, shown: getComputedStyle(n).visibility }; }, vis);
        const steps = {};
        steps.load = await where();
        await fr.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await p2.waitForTimeout(900); steps.bottom = await where();
        steps.clear = await fr.evaluate(() => document.getElementById('main').getBoundingClientRect().bottom <= document.getElementById('tabs').getBoundingClientRect().top);
        await fr.evaluate(() => { scrollTo(0, 0); location.hash = 'fuel'; }); await fr.waitForSelector('#fuelDay'); await fr.evaluate(() => document.querySelector('[data-a="food-add"]').click()); await fr.waitForSelector('#foodQ'); await fr.focus('#foodQ'); await p2.waitForTimeout(450); /* version 26: the sheet slides up in about a quarter second */
        steps.sheet = await fr.evaluate(v => { const s = document.querySelector('#ov .ov').getBoundingClientRect(); return s.bottom <= v + 1 && getComputedStyle(document.getElementById('tabs')).visibility === 'hidden'; }, vis);
        await fr.evaluate(() => document.activeElement.blur()); await p2.waitForTimeout(300); await fr.evaluate(() => { document.querySelector('#ov [data-a="ov-close"]').click(); }); await fr.waitForFunction(() => !window.MorningLaps.state.ov); await p2.waitForTimeout(2300);
        steps.after = await where();
        await fr.click('#tabs a[data-tab="compete"]'); await fr.waitForFunction(() => window.MorningLaps.state.tab === 'compete'); steps.tapped = true;
        await fr.evaluate(() => { location.hash = 'train'; }); await fr.waitForSelector('#addBtn'); await fr.evaluate(() => document.getElementById('addBtn').click()); await fr.waitForSelector('#addGrid'); await fr.evaluate(() => { document.querySelector('#ov [data-a="ov-close"]').click(); }); await fr.waitForFunction(() => !window.MorningLaps.state.ov); await p2.waitForTimeout(500);
        steps.afterSheet = await where();
        const ok = ['load', 'bottom', 'after', 'afterSheet'].every(k => steps[k].ih === 844 && steps[k].lift === cut && steps[k].tabs.length === 5 && steps[k].tabs.every(Boolean) && steps[k].bar[1] === vis - 12 && steps[k].shown === 'visible');
        check(cut ? 'K in a cross-origin frame with its bottom 90 px cut off, every tab button is fully in view on load, at the bottom of the page, after the food search was focused and blurred, and after a sheet (' + who + ')'
          : 'K the same frame with nothing cut off: the bar is 12 px from the bottom throughout (' + who + ')', ok && steps.clear && steps.sheet && steps.tapped && errs.length === 0, JSON.stringify([steps, errs.slice(0, 2)]));
        if (cut && who === 'tyson') { await p2.setViewportSize({ width: 390, height: 844 }); await p2.evaluate(() => { document.getElementById('box').style.height = '844px'; }); await p2.waitForTimeout(600); const grown = await where();
          await p2.evaluate(() => { document.getElementById('box').style.height = '700px'; }); await p2.waitForTimeout(600); const cut2 = await fr.evaluate(() => { const n = document.getElementById('tabs').getBoundingClientRect(); return [window.MorningLaps.dock.lift, Math.round(n.bottom)]; });
          check('K when the visible part changes the bar follows: back down when all 844 px show, up again when 144 px are cut', grown.lift === 0 && grown.bar[1] === 832 && same(cut2, [144, 688]), JSON.stringify([grown, cut2])); }
        await c2.close();
      }
    } finally { await new Promise(res => srv.close(res)); }
    // the keyboard: a visual viewport that is shorter than the frame, then one left shifted after the keyboard closed
    await open({ me: 'tyson', time: NOON, init: '(function(){var vv={offsetTop:0,height:innerHeight,width:innerWidth,l:{},addEventListener:function(t,f){(this.l[t]=this.l[t]||[]).push(f);},removeEventListener:function(){}};window.__vv=vv;try{Object.defineProperty(window,"visualViewport",{configurable:true,get:function(){return vv;}});}catch(e){}})();' + local(rich()) });
    const fire = () => page.evaluate(() => { (window.__vv.l.resize || []).forEach(f => f()); });
    await go(page, 'fuel'); await page.evaluate(() => { window.__vv.height = 500; }); await fire();
    const kb1 = await page.evaluate(() => { const n = document.getElementById('tabs').getBoundingClientRect(); return [window.MorningLaps.dock.lift, Math.round(n.bottom), document.documentElement.classList.contains('kbd')]; });
    check('K a shorter visual viewport lifts the bar by the difference', same(kb1, [344, 488, false]), JSON.stringify(kb1));
    await page.evaluate(() => { const i = document.createElement('input'); i.id = 'kbField'; i.type = 'text'; document.getElementById('main').prepend(i); i.focus(); }); await page.waitForTimeout(100);
    check('K while a field has the keyboard, the bar steps aside instead of sitting on top of it', await page.evaluate(() => document.documentElement.classList.contains('kbd') && getComputedStyle(document.getElementById('tabs')).visibility === 'hidden'));
    await page.evaluate(() => { window.__scrolls = 0; const o = window.scrollTo.bind(window); window.scrollTo = function () { window.__scrolls++; window.__vv.offsetTop = 0; (window.__vv.l.scroll || []).forEach(f => f()); return o.apply(null, arguments); }; window.__vv.height = innerHeight; window.__vv.offsetTop = 47; document.getElementById('kbField').blur(); document.getElementById('kbField').remove(); });
    await page.waitForTimeout(2300);
    const kb2 = await page.evaluate(() => { const n = document.getElementById('tabs').getBoundingClientRect(); return [window.__scrolls >= 1, window.__vv.offsetTop, window.MorningLaps.dock.lift, innerHeight - Math.round(n.bottom), document.documentElement.classList.contains('kbd')]; });
    check('K after the keyboard closes with the viewport left shifted, the page is nudged (scrollTo to where it is) and the bar is back in place', same(kb2, [true, 0, 0, 12, false]), JSON.stringify(kb2));
  });

  // ---------- F: small fixes from review ----------
  await section('F', async () => {
    const MON0 = '2026-11-30', TUE0 = '2026-12-01', M10 = T(MON0 + 'T15:00:00Z');
    const note = plan => ({ v: 1, ws: MON0, well: 'Tyson, a steady week with three lifts.', fix: 'Tyson, get to bed by 10:30.', ahead: 'Three lifts and two easy days, Tyson.', plan, at: '2026-11-30T00:10:00Z' });
    const base = () => { const d = rich(); Object.keys(d.sessions).forEach(k => { if (k >= MON0) delete d.sessions[k]; }); Object.keys(d.kv).forEach(k => { if (/\/(sessions|food)\/2026-1[12]-(30|0[1-9])$/.test(k) && k.slice(-10) >= MON0) delete d.kv[k]; }); return d; };
    // 1: the label over a week that spans two months
    const d1 = base(); d1.kv['profiles/tyson/notes/' + MON0] = note({ [MON0]: 'express', [TUE0]: 'recovery', '2026-12-02': 'lift' });
    await open({ me: 'tyson', time: M10, init: local(d1) }); await watchWrites(page);
    const lab = await page.evaluate(() => { const M = window.MorningLaps; return [document.getElementById('monthLabel').textContent, M.weekLabel('2026-12-07'), M.weekLabel('2026-12-28'), M.weekLabel('2026-10-26')]; });
    check('F1 a week that spans two months says both: "Nov – Dec 2026"', same(lab, ['Nov – Dec 2026', 'December 2026', 'Dec 2026 – Jan 2027', 'Oct – Nov 2026']), JSON.stringify(lab));
    // 2: Tomorrow follows the week plan, saved or still in the coach note
    const t1 = await page.evaluate(() => [document.getElementById('tmrLine').textContent, document.getElementById('tmrState').textContent]);
    check('F2 Tomorrow follows the week plan: "Tue recovery" in the note shows Recovery, not the next lift', /^Tomorrow · Recovery/.test(t1[0]) && !/Full Body/.test(t1[0]) && t1[1] === 'from your coach note', JSON.stringify(t1));
    // 3: today's planned item is the first row
    const pr = await page.evaluate(() => { const r = document.getElementById('planRow'), body = document.querySelector('#today .daybody'); return { title: document.getElementById('planRowTitle').textContent, sub: document.getElementById('planRowSub').textContent, btns: Array.from(r.querySelectorAll('button:not(#planRowOpen)' /* version 35: the row itself opens the preview */)).map(b => b.textContent), open: !!r.querySelector('#planRowOpen[data-a="pv-open"]'), first: body.firstElementChild === r }; });
    check('F3 today\'s plan is the first row of the Today card: "Planned · Express lift" with Start Workout, "Already done? Log it" and Not today (version 41)', pr.title === 'Planned · Express lift' && /^Express Full Body A · about 25 min/.test(pr.sub) && same(pr.btns, ['Start Workout', 'Already done? Log it', 'Not today']) && pr.open && pr.first, JSON.stringify(pr));
    check('F3 showing it wrote nothing', (await writes(page)).length === 0);
    // 5: the name once
    await go(page, 'coach'); const nl = await page.$$eval('#noteLines li', a => a.map(l => l.textContent)); await go(page, 'train'); // version 26: the note is on the Coach tab
    check('F5 the coach note uses the name at most once', nl.join(' ').split('Tyson').length - 1 === 1 && nl[1] === 'Get to bed by 10:30.' && nl[2] === 'Three lifts and two easy days.', JSON.stringify(nl));
    const unit = await page.evaluate(() => { const f = window.MorningLaps.noteOneName; return [f(['Good week, Tyson.', 'Tyson, sleep.', 'Rest, Tyson, then lift.'], 'Tyson'), f(['A week.', 'Sleep.', 'Lift.'], 'Tyson'), f(['Tyson: one', 'two', 'three'], 'Tyson')]; });
    check('F5 wherever the name sits in a line', same(unit, [['Good week, Tyson.', 'Sleep.', 'Rest, then lift.'], ['A week.', 'Sleep.', 'Lift.'], ['Tyson: one', 'Two', 'Three']]), JSON.stringify(unit));
    await page.click('#planLog'); await page.waitForSelector('#liftSheet');
    check('F3 Log it opens the lift log for the planned Express lift', (await txt(page, '#liftTitle')) === 'Full Body A' && (await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('ml.drafts') || '{}')['2026-11-30']; return d && d.checkin; })) === 'short', await txt(page, '#liftTitle'));
    await page.click('#liftClose'); await noOv();
    await page.click('#planStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState());
    check('F3 Start opens the live session', (await page.evaluate(() => window.MorningLaps.wmState().plan.kind)) === 'lift');
    await ctx.close();
    await open({ me: 'tyson', time: M10, init: local(d1) }); await watchWrites(page);
    await page.click('#planSkip'); await page.waitForFunction(() => !document.getElementById('planRow'));
    const sk = [(await writes(page)).length, await page.evaluate(() => localStorage.getItem('ml.planskip')), await has(page, '#checkin')]; await page.reload(); await page.waitForSelector('#main .card');
    check('F3 Not today takes the row away for the day, on this phone, and changes no plan', sk[0] === 0 && /2026-11-30/.test(sk[1]) && sk[2] && !(await has(page, '#planRow')), JSON.stringify(sk));
    await ctx.close();
    const d3 = base(); d3.kv['profiles/tyson/plans/' + MON0] = { v: 1, date: MON0, plan: 'cardio', at: '2026-11-29T23:00:00Z' }; d3.kv['profiles/tyson/plans/' + TUE0] = { v: 1, date: TUE0, plan: 'lift', at: '2026-11-29T23:00:00Z' };
    d3.sessions[MON0] = { v: 2, date: MON0, kind: 'cardio', phase: 3, treadmill: { minutes: 25, title: '' }, savedAt: MON0 + 'T13:00:00Z', updatedAt: MON0 + 'T13:00:00Z' };
    await open({ me: 'tyson', time: M10, init: local(d3) });
    const t3 = await page.evaluate(() => [document.getElementById('tmrLine').textContent, !!document.getElementById('planRow')]);
    check('F2 the next lift shows when the plan says lift; F3 a logged day has no planned row', /^Tomorrow · Full Body [AB] · about 45 min/.test(t3[0]) && t3[1] === false, JSON.stringify(t3));
    await ctx.close();
    const d4 = base(); d4.kv['profiles/jacquie/plans/' + MON0] = { v: 1, date: MON0, plan: 'rest', at: '2026-11-29T23:00:00Z' };
    await open({ me: 'jacquie', time: M10, init: local(d4) });
    const jr = await page.evaluate(() => [document.getElementById('planRowTitle').textContent, Array.from(document.querySelectorAll('#planRow button')).map(b => b.textContent), (document.getElementById('planRestNote') || {}).textContent]);
    // version 34: a day with nothing logged is a rest day on its own, so there is nothing to log and nothing is written
    check('F3 a planned rest day says there is nothing to log, with "Log activity" (version 41: its own main action) and "Not today", and writes nothing', same(jr, ['Planned · Rest day', ['Log activity', 'Not today'], 'Nothing to log. A day with nothing logged is a rest day on its own.']) && !(await kv(page, 'profiles/jacquie/sessions/' + MON0)), JSON.stringify(jr));
    await ctx.close();
    // 4: no dead button
    const d5 = base(); d5.kv['profiles/tyson/notes/' + MON0] = note({ [MON0]: 'express', [TUE0]: 'recovery' }); [0, 1, 2, 3, 4, 5, 6].forEach(i => { const d = plus(MON0, i); d5.kv['profiles/tyson/plans/' + d] = { v: 1, date: d, plan: 'rest', at: '2026-11-29T23:00:00Z' }; });
    await open({ me: 'tyson', time: M10, init: local(d5) });
    await go(page, 'coach'); // version 26: the note is on the Coach tab
    check('F4 with nothing open to fill there is no button, only "Every day has a plan or a log."', !(await has(page, '#noteUse')) && (await txt(page, '#noteFilled')) === 'Every day has a plan or a log.' && !/Nothing open to fill/.test(await txt(page, '#main')));
    await ctx.close();
    await open({ me: 'tyson', time: M10, init: local(d1) }); await go(page, 'coach'); // version 26: the note is on the Coach tab
    check('F4 with open days the button is "Use this plan"', (await txt(page, '#noteUse')) === 'Use this plan' && !(await page.$eval('#noteUse', b => b.disabled)));
    // 7: the Fuel footer
    await go(page, 'fuel');
    check('F7 the Fuel footer credits the chains too', /Restaurant numbers: each chain's published nutrition, dated on its menu\./.test(await txt(page, '#main')) && /U\.S\. Department of Agriculture/.test(await txt(page, '#main')));
    await ctx.close();
    // 6: the provisional toast says which week it is about
    await open({ me: 'tyson', time: T('2026-12-07T15:00:00Z'), init: local(rich()) });
    const toast = await page.evaluate(() => document.getElementById('toast').textContent);
    check('F6 the provisional score toast starts with "Last week:"', /^Last week: provisional, .*(leads|tied).*late entries count through Tuesday/.test(toast), toast);
  });

  // ---------- S: smoke, both profiles, light and dark ----------
  await section('S', async () => {
    const ds = withSleep(rich()); ds.kv['profiles/tyson/sleep/' + WED] = { v: 1, date: WED, bed: '22:30', wake: '06:00', mins: 450, hours: 7.5, feel: 'ok', src: 'manual', at: WED + 'T11:00:00Z' };
    ds.kv['restaurants/rbaz'] = { v: 1, name: 'Bazbeaux Pizza', city: 'Indianapolis', items: [{ id: 'i1', n: 'Margherita', serv: '2 slices', k: 520, p: 22, c: 60, f: 20, checked: false }], createdBy: 'tyson', createdAt: TUE + 'T20:00:00Z' };
    ['tyson', 'jacquie'].forEach(p => { ds.kv['profiles/' + p + '/plans/' + WED] = { v: 1, date: WED, plan: p === 'tyson' ? 'express' : 'good', at: TUE + 'T23:00:00Z' }; ds.kv['profiles/' + p + '/plans/' + THU] = { v: 1, date: THU, plan: p === 'tyson' ? 'lift' : 'low', at: WED + 'T15:00:00Z' }; });
    delete ds.sessions[WED]; delete ds.kv['profiles/jacquie/sessions/' + WED];
    const all = { seen: [], bad: [], wide: [], w: [] };
    for (const scheme of ['light', 'dark']) {
      await open({ me: 'tyson', time: EVENING, scheme, init: 'window.__sampleMode="ok";' + local(ds) + STUB });
      await switchTo(page, 'jacquie'); await page.waitForTimeout(300); await switchTo(page, 'tyson'); await page.waitForTimeout(500);
      await watchWrites(page);
      const junk = t => /undefined|NaN|\[object/.test(t);
      const look = async (name, s) => { const o = await page.evaluate(q => { const e = document.querySelector(q); return e ? { w: Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, e.scrollWidth - e.clientWidth), t: e.textContent, vw: innerWidth, vh: innerHeight, dark: getComputedStyle(document.documentElement).getPropertyValue('--dk').trim() } : null; }, s); const n = scheme + ' ' + name; if (!o) { all.bad.push('missing:' + n); return; } all.seen.push(n); if (o.w > 0 && !/strip$/.test(name)) all.wide.push(n + ':' + o.w); if (junk(o.t)) all.bad.push('text:' + n); if (o.vw !== 390 || o.vh !== 844) all.bad.push('size:' + n); if ((o.dark === '1') !== (scheme === 'dark')) all.bad.push('theme:' + n); };
      const sheet = async (name, fn, s) => { try { await fn(); await look(name, s || '#ov .ov'); } catch (e) { all.bad.push('open:' + scheme + ' ' + name + ' ' + String(e.message).split('\n')[0]); } if (await page.evaluate(() => !!window.MorningLaps.state.guide)) await page.click('#guideClose'); for (let i = 0; i < 4 && (await ovType()); i++) await page.evaluate(() => { const b = document.querySelector('#ov [data-a="ov-close"]'); if (b) b.click(); else document.getElementById('ov').click(); }); };
      for (const who of ['tyson', 'jacquie']) { if (who === 'jacquie') await switchTo(page, 'jacquie');
        for (const tab of ['train', 'program', 'history', 'fuel', 'compete', 'me']) { await go(page, tab); await look(who + ' ' + tab, '#main'); }
        await go(page, 'train'); await look(who + ' planned row', '#planRow'); await look(who + ' week strip', '#dayStrip'); await look(who + ' tab bar', '#tabs'); await look(who + ' tomorrow', '#tomorrow');
        await sheet(who + ' month view', async () => { await page.click('#monthBtn'); await page.waitForSelector('#monthSheet'); });
        await sheet(who + ' Add', async () => { await page.click('#addBtn'); await page.waitForSelector('#addGrid'); });
        await sheet(who + ' Something else', async () => { await page.click('#addBtn'); await page.click('#addMore'); await page.waitForSelector('#moreList'); });
        await sheet(who + ' cardio log', async () => { await page.click('#addBtn'); await page.click('#addCardio'); await page.waitForSelector('#cilogSave'); });
        await sheet(who + ' Import from Health', async () => { await page.click('#addBtn'); await page.click('[data-a="health"]'); await page.waitForSelector('#hkText'); });
        await sheet(who + ' night list', async () => { await page.click('#nightEdit'); await page.waitForSelector('#nightText'); });
        await sheet(who + ' sleep sheet', async () => { await page.click('#sleepLine, #sleepAdd'); await page.waitForSelector('#sleepSheet'); });
        await sheet(who + ' profile chooser', async () => { await page.click('#whoBtn'); await page.waitForSelector('[data-a="who-pick"]'); });
        if (who === 'tyson') { await sheet('lift sheet', async () => { await page.click('#addBtn'); await page.click('#addLift'); await page.waitForSelector('#liftSheet'); });
          await sheet('guide', async () => { await page.click('#addBtn'); await page.click('#addLift'); await page.waitForSelector('#liftSheet'); await page.click('#liftSheet [data-a="guide-open"]'); await page.waitForSelector('#guideSheet'); }, '#guideSheet'); }
        await pickDay(page, SAT); await look(who + ' a day ahead', '#futureDay'); await page.click('#todayPill'); await page.waitForFunction(d => window.MorningLaps.state.selDate === d, WED);
        await go(page, 'program'); await sheet(who + ' plan sheet', async () => { await wkPlan(page, SAT); await page.waitForSelector('#planSheet'); });
        await go(page, 'me'); await look(who + ' sleep goal', '#sleepCard'); await look(who + ' tab bar position', '#tabPosCard');
        await go(page, 'fuel'); await look(who + ' Fuel strip', '#fuelDay #dayStrip');
        await sheet(who + ' Add food', async () => { await page.click('[data-a="food-add"]'); await page.waitForSelector('#foodQ'); await page.waitForFunction(() => window.MorningLaps.restDb.state === 'ready' && window.MorningLaps.foodCount() > 0); await page.fill('#foodQ', 'chicken sandwich'); await page.waitForSelector('#foodRestHits'); });
        await sheet(who + ' Quick add', async () => { await page.click('[data-a="food-add"]'); await page.click('[data-a="food-quick"]'); await page.waitForSelector('[data-a="quick-save"]'); });
        await sheet(who + ' Describe it', async () => { await page.click('[data-a="food-add"]'); await page.click('[data-a="describe-open"]'); await page.waitForSelector('#descText'); });
        await sheet(who + ' Restaurants', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.waitForSelector('#restAll .fooditem'); });
        await sheet(who + ' a chain', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="culvers"]'); await page.waitForSelector('#restSheet .restgroup'); });
        await sheet(who + ' a chain item', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="culvers"]'); await page.$eval('.restgroup', d => { d.open = true; }); await page.click('[data-a="rest-item"]'); await page.waitForSelector('#restAdd'); });
        await sheet(who + ' a builder', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="qdoba"]'); await page.click('[data-a="rest-build"]'); await page.waitForSelector('#buildSheet'); });
        await sheet(who + ' a place of ours', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="rbaz"]'); await page.waitForSelector('#restItems'); });
      }
      all.w = all.w.concat(await writes(page));
      // the bar under the header, both profiles
      await go(page, 'me'); await page.click('[data-a="tabpos"][data-v="top"]'); await page.waitForFunction(() => document.documentElement.classList.contains('tabtop'));
      for (const tab of ['train', 'fuel', 'compete', 'me']) { await page.evaluate(() => scrollTo(0, 0)); await page.click('#tabs a[data-tab="' + tab + '"]'); await page.waitForFunction(t => window.MorningLaps.state.tab === t || (t === 'train' && ['program', 'history'].includes(window.MorningLaps.state.tab)), tab); await look('bar on top, ' + tab, '#main'); } // version 26: Train opens the Train page you were last on
      all.w = all.w.concat(await writes(page));
      await page.click('[data-a="tabpos"][data-v="bottom"]');
      // live mode
      await switchTo(page, 'tyson'); await go(page, 'train'); await page.click('#planStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await look('live lift from the planned row', '#wm');
      await ctx.close();
    }
    check('S smoke: every tab, sheet, the planned row, the bar on top and live mode drew for both profiles at 390 × 844 in light and in dark (' + all.seen.length + ' screens)', all.bad.length === 0 && all.seen.length >= 130, all.bad.join(' ') + ' | ' + all.seen.length);
    check('S nothing scrolls sideways', all.wide.length === 0, all.wide.join(' '));
    check('S nothing was written just from showing a screen', all.w.length === 0, JSON.stringify(all.w));
  });
  check('no console errors in any section', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

  await browser.close();
  process.exit(finish('version 22 checks') ? 1 : 0);
})();
