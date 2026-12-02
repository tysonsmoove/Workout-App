// The checks for version 23: the Chipotle builder's rules (half portions, Double, levels, one step per screen),
// customizing a restaurant item from its ingredients, Starbucks milks, the Restaurants screen, search clean-up and
// recent rows. Headless browser, browser-only mode, seeded storage.
// Run: node tests/v23.test.js   (ML_ONLY=C runs just that section)
const { chromium, check, results, T, newPage, val, txt, has, fill, go, finish, swipe, pickDay } = require('./helpers');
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

  // ---------- shared by the version 23 sections ----------
  const fs23 = require('fs'), RJ = JSON.parse(fs23.readFileSync(require('path').join(__dirname, '..', 'restaurants.json'), 'utf8')), chain = id => RJ.chains.find(c => c.id === id);
  const ready = () => page.waitForFunction(() => window.MorningLaps.restDb.state === 'ready');
  const hub = async () => { await go(page, 'fuel'); await page.click('#fuelRests'); await page.waitForSelector('#restAll .fooditem'); };
  const place = async id => { await hub(); await page.click('#restAll [data-a="place-open"][data-id="' + id + '"]'); await page.waitForSelector('#menuList'); };
  const builder = async (id, name) => { await place(id); const bi = chain(id).build.findIndex(b => b.name === name); await page.click('[data-a="rest-build"][data-i="' + bi + '"]'); await page.waitForSelector('#buildSheet'); return chain(id).build[bi]; };
  const stepOf = (b, name) => b.steps.findIndex(s => s.name === name), itemOf = (b, sname, iname) => b.steps[stepOf(b, sname)].items.findIndex(i => i.n === iname);
  const bpick = async (b, sname, iname) => { const s = stepOf(b, sname), i = itemOf(b, sname, iname); await page.click('[data-a="rb-step"][data-i="' + s + '"]'); await page.click('[data-a="rb-pick"][data-s="' + s + '"][data-i="' + i + '"]'); };
  const total = async () => { const t = await txt(page, '#rbTotal'), m = /^(≈ )?([\d,]+) cal · ([\d.]+) g protein/.exec(t); return m ? { est: !!m[1], k: Number(m[2].replace(/,/g, '')), p: Number(m[3]), t } : { t }; };
  const menuItem = async (id, name) => { await place(id); await page.fill('#menuQ', name); await page.waitForSelector('#menuFlat'); const c = chain(id); let gi = -1, ii = -1; c.groups.forEach((g, a) => g.items.forEach((it, b) => { if (gi < 0 && it.n === name) { gi = a; ii = b; } })); await page.click('#menuFlat [data-a="rest-item"][data-g="' + gi + '"][data-i="' + ii + '"]'); await page.waitForSelector('#restItemSheet'); return c.groups[gi].items[ii]; };
  const ingOf = (c, x) => { const a = []; for (let i = 0; i + 1 < x.ing.length; i += 2) a.push(Object.assign({}, c.ix[x.ing[i]], { on: !!x.ing[i + 1] })); return a; };
  const lv = async (name, level) => { await page.evaluate(([n, l]) => { const o = window.MorningLaps.state.ov, M = window.MorningLaps, p = M.chainPick(M.chainOf(o.rid), o.gi, o.ii, o.vi), ing = p.v.ing || p.it.ing, i = ing.findIndex(g => g.n === n); const b = document.querySelector('#ov [data-a="ing-lv"][data-i="' + i + '"][data-v="' + l + '"]'); if (!b) throw new Error('no level ' + l + ' for ' + n); b.click(); }, [name, level]); };
  const addCal = async () => { const t = await txt(page, '#restAdd'), m = /(≈ )?([\d,]+) cal$/.exec(t); return { est: !!(m && m[1]), k: m ? Number(m[2].replace(/,/g, '')) : NaN, t }; };

  // ---------- C: the Chipotle builder and its rules ----------
  await section('C', async () => {
    const ch = chain('chipotle'), bowl = ch.build.find(b => b.name === 'Burrito Bowl'), P = n => bowl.steps[stepOf(bowl, 'Protein')].items.find(i => i.n === n), br = P('Smoked Brisket'), ck = P('Chicken'), stk = P('Steak');
    check('C Chipotle\'s data carries Smoked Brisket as a limited-time protein: ' + (br ? br.k + ' cal, ' + br.p + ' g protein' : 'missing'), !!br && br.lt === true && br.k === 360 && br.p === 22 && /chipotle\.com/.test(br.note || ''), JSON.stringify(br));
    const kinds = ch.build.map(b => b.kind), ps = bowl.steps[stepOf(bowl, 'Protein')], rs = bowl.steps[stepOf(bowl, 'Rice')], bs = bowl.steps[stepOf(bowl, 'Beans')];
    check('C its builders are Burrito Bowl, Burrito, Salad, Tacos, Quesadilla and Kid\'s, each with its kind', ['bowl', 'burrito', 'salad', 'tacos', 'quesadilla', 'kids'].every(k => kinds.includes(k)), kinds.join());
    check('C the rules ride with the data: protein up to two, half portions, Double, None; rice and beans up to two, half, None, levels', ps.max === 2 && ps.half && ps.double && ps.none && rs.max === 2 && rs.half && rs.none && rs.lv && bs.max === 2 && bs.half && bs.none && bs.lv, JSON.stringify([ps.max, ps.half, ps.double, rs.max, rs.lv]));
    const salad = ch.build.find(b => b.kind === 'salad'), ques = ch.build.find(b => b.kind === 'quesadilla'), tacos = ch.build.find(b => b.kind === 'tacos');
    check('C the salad has Supergreens and the vinaigrette; the quesadilla has its cheese; tacos pick one kind of tortilla', salad.steps.some(s => s.items.some(i => /Supergreens/i.test(i.n))) && salad.steps.some(s => s.items.some(i => /Vinaigrette/i.test(i.n))) && ques.steps.some(s => /Cheese/.test(s.name) && s.items.length === 1 && s.items[0].k > 0) && tacos.steps[0].max === 1 && tacos.steps[0].items.length === 2, JSON.stringify([salad.steps[0].items.map(i => i.n), ques.steps.map(s => s.name), tacos.steps[0]]));
    const d = rich(); d.kv['profiles/tyson/food/' + TUE] = { v: 1, date: TUE, water: 0, items: [{ id: 'old1', meal: 'l', name: 'Chipotle Burrito Bowl', sub: 'Chicken', qty: 1, unit: 'burrito bowl', grams: null, src: 'Official', rest: 'chipotle', restName: 'Chipotle', n: [999, 77, 9, 9, null, null, null, null, null, 99], rb: { b: 'Burrito Bowl', pick: { 'Protein|Chicken': 'reg' }, dbl: [] } }] };
    await open({ me: 'tyson', time: NOON, init: local(d) });
    await go(page, 'fuel');
    const row = await page.evaluate(() => { const r = document.getElementById('fuelRests'), s = document.querySelector('#fuelSnap'); return { has: !!r, inRow: !!(s && s.contains(r)), text: r && r.textContent }; });
    check('C Fuel has a Restaurants button in the row at the top of the day', row.has && row.inRow && row.text === 'Restaurants', JSON.stringify(row));
    await builder('chipotle', 'Burrito Bowl'); await watchWrites(page);
    const first = await page.evaluate(() => ({ segs: document.querySelectorAll('#rbProg button').length, steps: document.querySelectorAll('#rbOpts').length, name: document.getElementById('rbStepName').textContent, sub: document.querySelector('#buildSheet .ovhead, #buildSheet header, #buildSheet').textContent, lt: Array.from(document.querySelectorAll('#rbOpts .bopt')).filter(e => /limited time/.test(e.textContent)).map(e => e.querySelector('.fn').textContent), rule: document.getElementById('rbRule').textContent, cur: document.querySelector('#rbProg button[aria-current="step"] span').textContent }));
    check('C the builder shows one step per screen with a progress bar: step 1 of ' + bowl.steps.length + ', Protein', first.segs === bowl.steps.length && first.steps === 1 && first.name === 'Protein' && first.cur === 'Protein' && new RegExp('step 1 of ' + bowl.steps.length).test(first.sub), JSON.stringify([first.segs, first.steps, first.name]));
    check('C Smoked Brisket carries a "limited time" tag, and the rule for the step is written out', first.lt.length === 1 && /Smoked Brisket/.test(first.lt[0]) && /up to two/.test(first.rule) && /half a portion of each/.test(first.rule) && /Double/.test(first.rule), JSON.stringify(first));
    await bpick(bowl, 'Protein', 'Chicken'); const t1 = await total();
    await bpick(bowl, 'Protein', 'Steak'); const t2 = await total();
    check('C one protein is a full portion (' + ck.k + ' cal); two are half of each: ' + (ck.k + stk.k) / 2 + ' cal, ' + (ck.p + stk.p) / 2 + ' g protein', t1.k === ck.k && t1.p === ck.p && t2.k === Math.round((ck.k + stk.k) / 2) && Math.abs(t2.p - (ck.p + stk.p) / 2) < 0.06 && !t2.est, JSON.stringify([t1, t2]));
    await bpick(bowl, 'Protein', 'Barbacoa'); const t3 = await total(), msg = await txt(page, '#toast');
    check('C a third protein is refused', t3.k === t2.k && /Up to two/.test(msg), JSON.stringify([t3, msg]));
    await page.click('#rbDouble'); const t4 = await total();
    check('C Double with two proteins is a full portion of each: ' + (ck.k + stk.k) + ' cal', t4.k === ck.k + stk.k && t4.p === ck.p + stk.p, JSON.stringify(t4));
    await page.click('[data-a="rb-pick"][data-s="' + stepOf(bowl, 'Protein') + '"][data-i="' + itemOf(bowl, 'Protein', 'Steak') + '"]'); const t5 = await total();
    check('C Double with one protein is two portions: ' + 2 * ck.k + ' cal', t5.k === 2 * ck.k && t5.p === 2 * ck.p, JSON.stringify(t5));
    await page.click('#rbDouble'); await page.click('#rbNone'); const t6 = await total();
    check('C None clears the step', /Nothing picked yet/.test(t6.t) && (await page.evaluate(() => Object.keys(window.MorningLaps.state.ov.pick).length)) === 0, t6.t);
    await bpick(bowl, 'Protein', 'Chicken'); await page.click('#rbNext'); const n2 = await txt(page, '#rbStepName'); await page.click('#rbBack'); const n1 = await txt(page, '#rbStepName');
    await page.click('[data-a="rb-step"][data-i="' + stepOf(bowl, 'Toppings & Salsas') + '"]'); const n4 = await txt(page, '#rbStepName');
    check('C Next and Back move one step, and a tap on the progress bar jumps to a step', n2 === 'Rice' && n1 === 'Protein' && n4 === 'Toppings & Salsas', JSON.stringify([n2, n1, n4]));
    const rice = rs.items[0]; await bpick(bowl, 'Rice', rice.n); const r1 = await total();
    await page.click('[data-a="rb-lv"][data-v="light"]'); const r2 = await total(); await page.click('[data-a="rb-lv"][data-v="extra"]'); const r3 = await total();
    check('C Light is half and Extra is double, both marked "≈" because Chipotle publishes neither: rice ' + rice.k + ', ' + rice.k / 2 + ', ' + rice.k * 2, r1.k === ck.k + rice.k && !r1.est && r2.k === ck.k + rice.k / 2 && r2.est && r3.k === ck.k + rice.k * 2 && r3.est, JSON.stringify([r1, r2, r3]));
    await page.click('[data-a="rb-lv"][data-v="light"]');
    const fit = await txt(page, '#rbFit'), w0 = await writes(page);
    check('C the summary bar says how the order fits the day, and nothing was saved by building', /^Fits today: leaves [\d,]+ cal, \d+ g protein to go$/.test(fit) && w0.length === 0, fit + ' ' + JSON.stringify(w0));
    const calc = await page.evaluate(() => { const M = window.MorningLaps, o = M.state.ov; return M.buildCalc(M.chainOf('chipotle').build[o.bi], o.pick, o.dbl); });
    await page.click('#rbAdd'); await noOv(); const it = (await fuelOf('tyson', WED)).items[0];
    check('C it is logged as "Chipotle Burrito Bowl" with the picks on a second line: ' + (it && it.sub), it.name === 'Chipotle Burrito Bowl' && it.sub === 'Chicken · light ' + rice.n && it.est === true && it.n[0] === Math.round(calc.k) && Math.abs(it.n[1] - calc.p) < 0.06 && it.rb && it.rb.b === 'Burrito Bowl' && it.rb.pick['Rice|' + rice.n] === 'light', JSON.stringify(it));
    const shown = await page.evaluate(() => { const b = document.querySelector('#main [data-a="food-item"]'); return [b.querySelector('.fn').textContent.trim(), b.querySelector('.fsub').textContent, b.querySelector('.fk').textContent]; });
    check('C the Fuel row shows the name once, the picks under it, and "≈" on an estimate', shown[0].replace(/\s*est\.$/, '') === 'Chipotle Burrito Bowl' && shown[1] === it.sub && /^≈ /.test(shown[2]), JSON.stringify(shown));
    await page.click('#main [data-a="food-item"]'); await page.waitForSelector('#buildSheet'); const re = await page.evaluate(() => { const o = window.MorningLaps.state.ov; return { pick: o.pick, edit: o.editId, btn: document.getElementById('rbAdd').textContent, rm: !!document.getElementById('rbRemove') }; });
    check('C a tap on the logged bowl opens the builder again with the same picks', re.edit === it.id && Object.keys(re.pick).length === 2 && /^Save changes/.test(re.btn) && re.rm, JSON.stringify(re));
    await bpick(bowl, 'Beans', bs.items[0].n); await page.click('#rbAdd'); await noOv(); const day2 = await fuelOf('tyson', WED);
    check('C Save replaces the entry instead of adding a second one', day2.items.length === 1 && day2.items[0].id === it.id && day2.items[0].n[0] === Math.round(calc.k + bs.items[0].k) && /Beans/.test(day2.items[0].sub), JSON.stringify(day2.items.map(i => [i.id, i.n[0], i.sub])));
    await pickDay(page, TUE); await watchWrites(page); const past = await page.evaluate(() => document.querySelector('#main [data-a="food-item"] .fk').textContent), pastDoc = await fuelOf('tyson', TUE);
    check('C a past day keeps the numbers it was logged with (999 cal for a bowl the menu now puts at ' + ck.k + ')', past === '999' && pastDoc.items[0].n[0] === 999 && (await writes(page)).length === 0, past);
    await page.click('#todayPill'); await page.waitForFunction(dd => window.MorningLaps.state.selDate === dd, WED);
    const tb = await builder('chipotle', 'Tacos'); await page.click('[data-a="rb-pick"][data-s="0"][data-i="0"]'); await page.click('[data-a="rb-pick"][data-s="0"][data-i="1"]'); const one = await page.evaluate(() => Object.keys(window.MorningLaps.state.ov.pick));
    check('C a "pick one" step holds one choice at a time (taco tortillas)', same(one, ['0:1']) && tb.steps[0].max === 1, JSON.stringify(one)); await closeSheet();
    const qb = chain('qdoba').build[0], qp = qb.steps.find(s => s.name === 'Protein'); await builder('qdoba', qb.name); await bpick(qb, 'Protein', qp.items[0].n); await bpick(qb, 'Protein', qp.items[1].n); const q2 = await total();
    check('C Qdoba allows two proteins but does not say they are half portions, so they are counted in full: ' + Math.round(qp.items[0].k + qp.items[1].k) + ' cal', qp.max === 2 && !qp.half && q2.k === Math.round(qp.items[0].k + qp.items[1].k), JSON.stringify(q2)); await closeSheet();
    await builder('subway', chain('subway').build[0].name); const sub1 = await page.evaluate(() => [document.querySelectorAll('#buildSheet .bstep').length, !!document.getElementById('rbProg')]);
    check('C chains that publish no ordering rules keep the one-screen builder', sub1[0] === chain('subway').build[0].steps.length && !sub1[1], JSON.stringify(sub1)); await closeSheet();
  });

  // ---------- U: customize a restaurant item ----------
  await section('U', async () => {
    const bk = chain('burgerking'), wh = bk.groups.map(g => g.items.find(i => i.n === 'Whopper')).find(Boolean), ing = ingOf(bk, wh), G = n => ing.find(g => g.n === n);
    const packed = RJ.chains.filter(c => c.ix).map(c => c.id), bad = []; RJ.chains.forEach(c => (c.ix || []).forEach(g => { const has = ['k', 'p', 'c', 'f'].filter(k => typeof g[k] === 'number').length; if (has !== 0 && has !== 4) bad.push(c.id + ':' + g.n); }));
    check('U ingredient lists ship for ' + packed.join(', ') + ', each ingredient with all four numbers or none', same(packed.sort(), ['burgerking', 'chickfila', 'tacobell', 'wendys']) && bad.length === 0 && RJ.v === 2, bad.join());
    check('U Steak \'n Shake, Jimmy John\'s and Pizza Hut are in, each naming the vendor table its own site links to; McDonald\'s is not', ['steaknshake', 'jimmyjohns', 'pizzahut'].every(id => chain(id) && chain(id).vendor && /^https:\/\//.test(chain(id).source)) && !chain('mcdonalds'), JSON.stringify(['steaknshake', 'jimmyjohns', 'pizzahut'].map(id => chain(id) && chain(id).vendor)));
    await open({ me: 'tyson', time: NOON, init: local(rich()) });
    await place('jimmyjohns'); const src = await txt(page, '#restSource'); await closeSheet();
    check('U a vendor table is named in the source line: ' + src.slice(0, 80), /Jimmy John's \(table by Nutritionix, linked from its site\)/.test(src), src);
    await menuItem('burgerking', 'Whopper'); await watchWrites(page);
    const rows = await page.evaluate(() => Array.from(document.querySelectorAll('#ingOn .ingrow')).map(r => [r.querySelector('.in').textContent.trim(), Array.from(r.querySelectorAll('[data-a="ing-lv"]')).map(b => b.textContent.trim()).join('/'), /included/.test(r.textContent)]));
    const bun = rows.find(r => /Bun/.test(r[0])), ket = rows.find(r => /^Ketchup/.test(r[0])), base = await addCal();
    check('U the Whopper lists what it comes with; ketchup can be None, Light, Regular or Extra; the bun has no published number so it cannot be changed', rows.length === ing.filter(g => g.on).length && bun && bun[1] === '' && bun[2] && ket && ket[1] === 'None/Light/Regular/Extra' && base.k === wh.k && !base.est, JSON.stringify(rows.slice(0, 4)));
    await lv('Ketchup', 'none'); const a1 = await addCal();
    await lv('Mayo', 'light'); const a2 = await addCal();
    await lv('Bacon', 'reg'); const a3 = await addCal(), line = await txt(page, '#custLine'), want = wh.k - G('Ketchup').k + (G('Mayo').lvn.light.k - G('Mayo').k) + G('Bacon').k;
    check('U the live total follows each change with Burger King\'s own ingredient numbers: ' + wh.k + ' → ' + Math.round(want) + ' cal, no "≈"', a1.k === Math.round(wh.k - G('Ketchup').k) && a2.k === Math.round(wh.k - G('Ketchup').k + G('Mayo').lvn.light.k - G('Mayo').k) && a3.k === Math.round(want) && !a3.est, JSON.stringify([a1, a2, a3]));
    const pure = await page.evaluate(() => { const M = window.MorningLaps, o = M.state.ov, p = M.chainPick(M.chainOf(o.rid), o.gi, o.ii, o.vi); return M.custSum(p.vals, p.it.ing, o.mods); });
    check('U the second line reads "No ketchup · light mayo · add bacon" (marked partial: Burger King gives no protein for mayo, version 24)', /partial$/.test(line.trim()) && line.trim().replace(/\s*partial$/, '') === 'No ketchup · light mayo · add bacon' && same(pure.words, ['No ketchup', 'light mayo', 'add bacon']) && !pure.est, line);
    const fit = await txt(page, '#restFit'); check('U "Fits today" says what is left: ' + fit, /^Fits today: leaves [\d,]+ cal, \d+ g protein to go$/.test(fit) && (await writes(page)).length === 0, fit);
    await page.click('#usualOne'); await page.waitForSelector('#usualName'); const sug = await val(page, '#usualName'); await page.fill('#usualName', 'My Whopper'); await page.click('#usualOneSave'); await page.waitForSelector('#usualOne');
    const meals = await page.evaluate(() => { const kvs = JSON.parse(localStorage.getItem('ml.kv')); return Object.keys(kvs).filter(k => k.indexOf('profiles/tyson/meals/') === 0).map(k => kvs[k]); });
    check('U "Save as my usual" asks for a name and keeps the item with its changes', sug === 'Whopper, my way' && meals.length === 1 && meals[0].name === 'My Whopper' && meals[0].usual && meals[0].custom && meals[0].rest === 'burgerking' && meals[0].items.length === 1 && meals[0].items[0].rc.mods.Ketchup === 'none' && meals[0].items[0].n[0] === Math.round(want), JSON.stringify(meals));
    await page.click('#restAdd'); await noOv(); const it = (await fuelOf('tyson', WED)).items[0];
    check('U it is logged with its name, the changes on a second line, and the picks kept for next time', it.name === 'Whopper' && it.sub === 'No ketchup · light mayo · add bacon' && it.est === undefined && it.n[0] === Math.round(want) && it.src === 'Official' && same(it.rc, { g: bk.groups.find(g => g.items.includes(wh)).name, n: 'Whopper', v: '', mods: { Ketchup: 'none', Mayo: 'light', Bacon: 'reg' } }), JSON.stringify(it));
    await page.click('#main [data-a="food-item"]'); await page.waitForSelector('#restItemSheet'); const re = await page.evaluate(() => { const o = window.MorningLaps.state.ov; return { mods: o.mods, edit: o.editId, btn: document.getElementById('restAdd').textContent, on: Array.from(document.querySelectorAll('#ov [data-a="ing-lv"].on')).filter(b => /Ketchup|Mayo|Bacon/.test(b.closest('.ingrow').textContent)).map(b => b.textContent.trim()) }; });
    check('U a tap on the logged item opens Customize with the same picks', re.edit === it.id && same(re.mods, it.rc.mods) && /^Save changes/.test(re.btn) && same(re.on.sort(), ['Light', 'None', 'Regular']), JSON.stringify(re));
    await lv('Ketchup', 'reg'); await page.click('#restAdd'); await noOv(); const d2 = await fuelOf('tyson', WED);
    check('U Save replaces the entry', d2.items.length === 1 && d2.items[0].id === it.id && d2.items[0].sub === 'light mayo · add bacon' && d2.items[0].n[0] === Math.round(want + G('Ketchup').k), JSON.stringify(d2.items.map(i => [i.sub, i.n[0]])));
    // the one-tap usual, with Undo
    await hub(); const us = await txt(page, '#hubUsuals .usualbtn'); await page.click('#hubUsuals .usualbtn'); await page.waitForSelector('#toast .undo'); const d3 = await fuelOf('tyson', WED), tt = await txt(page, '#toast');
    await page.click('#toast .undo'); await page.waitForFunction(() => /Put back/.test(document.getElementById('toast').textContent)); const d4 = await fuelOf('tyson', WED); await closeSheet();
    check('U "My usuals" on the Restaurants screen logs in one tap and offers Undo', /^My Whopper · /.test(us) && d3.items.length === 2 && d3.items[1].sub === 'No ketchup · light mayo · add bacon' && /^Added My Whopper to Lunch/.test(tt) && d4.items.length === 1, JSON.stringify([us, tt, d3.items.length, d4.items.length]));
    // a small topping with no chain number: a USDA amount, tagged
    const cf = chain('chickfila'), cs = cf.groups.map(g => g.items.find(i => i.n === 'Chick-fil-A Chicken Sandwich')).find(Boolean);
    await page.click('[data-a="food-add"][data-meal="d"]'); await page.waitForSelector('#foodQ'); await page.waitForFunction(() => window.MorningLaps.foodCount() > 0); await closeSheet();
    await menuItem('chickfila', 'Chick-fil-A Chicken Sandwich'); const u = await page.evaluate(() => window.MorningLaps.usdaSmall('Pickles')); const p0 = await addCal(); await lv('Pickles', 'none'); const p1 = await addCal(), prow = await page.evaluate(() => Array.from(document.querySelectorAll('#ingOn .ingrow')).find(r => /^Pickles/.test(r.textContent)).textContent);
    check('U Chick-fil-A gives no number for pickles, so removing them uses a USDA amount (' + (u && u.k) + ' cal for ' + (u && u.said) + ') and the item is tagged "est." and "≈"', !!u && u.k > 0 && u.k < 10 && p0.k === cs.k && !p0.est && p1.est && p1.k === Math.round(cs.k - u.k) && /est\./.test(prow) && /≈/.test(prow), JSON.stringify([u, p0, p1, prow]));
    const fixed = await page.evaluate(() => Array.from(document.querySelectorAll('#ingOn .ingrow')).filter(r => !r.querySelector('[data-a="ing-lv"]')).map(r => r.querySelector('.in').textContent.trim()));
    const none = await page.evaluate(() => ['Bacon', 'American Cheese', 'Mayo', 'Special Sauce', 'Bun'].map(n => window.MorningLaps.usdaSmall(n)));
    check('U cheese, bacon, mayo and sauces never get an estimate: without the chain\'s own number they cannot be changed', none.every(x => x === null) && fixed.every(n => !/Pickles|Lettuce|Tomato/.test(n)), JSON.stringify([none, fixed]));
    await page.click('#restAdd'); await noOv(); const pk = (await fuelOf('tyson', WED)).items.slice(-1)[0];
    check('U the estimate is logged as one: "No pickles", est.', pk.sub === 'No pickles' && pk.est === true && (await page.evaluate(() => Array.from(document.querySelectorAll('#main [data-a="food-item"]')).some(b => /No pickles/.test(b.textContent) && /est\./.test(b.textContent) && /≈/.test(b.textContent)))), JSON.stringify(pk));
    // Starbucks milks
    const sb = chain('starbucks'), R = (d, s, m) => sb.milk.rows.find(r => r[0] === d && r[1] === s && r[2] === m), lo = R('Caffè Latte', 'Grande', 'Oatmilk');
    check('U Starbucks\'s own other-milk numbers ship for three hot drinks: ' + Array.from(new Set(sb.milk.rows.map(r => r[0]))).join(', '), same(Array.from(new Set(sb.milk.rows.map(r => r[0]))).sort(), ['Caffè Latte', 'Caffè Mocha', 'Caramel Macchiato']) && sb.milk.rows.length === 54 && !!lo, String(sb.milk.rows.length));
    const latte = await menuItem('starbucks', 'Caffè Latte'); await page.selectOption('#restVar', String(latte.v.findIndex(v => v.s === 'Grande'))); await page.waitForTimeout(100); await page.selectOption('#restMilk', 'Oatmilk'); await page.waitForSelector('#milkNote');
    const l1 = await addCal(), ln = await txt(page, '#milkNote'), lf = await txt(page, '#factsBox');
    check('U a Grande Caffè Latte with oat milk shows Starbucks\'s own ' + lo[3] + ' cal, ' + lo[4] + ' g protein, ' + lo[5] + ' g fat, with carbs worked out and said so', l1.k === lo[3] && !l1.est && lf.includes('Protein ' + lo[4] + 'g') && lf.includes('Total Fat ' + lo[5] + 'g') && /Starbucks' own/.test(ln) && /carbs are worked out/.test(ln), JSON.stringify([l1, ln]));
    await closeSheet(); const cap = await menuItem('starbucks', 'Cappuccino'); await page.selectOption('#restVar', String(cap.v.findIndex(v => v.s === 'Grande'))); await page.waitForTimeout(100); await page.selectOption('#restMilk', 'Oatmilk'); await page.waitForSelector('#milkNote');
    const c1 = await addCal(), cn = await txt(page, '#milkNote'), cg = cap.v.find(v => v.s === 'Grande'), lg = latte.v.find(v => v.s === 'Grande'), expk = Math.round(cg.k + (lo[3] - lg.k) * Math.min(1, cg.p / lg.p)), opt = await page.evaluate(() => Array.from(document.querySelectorAll('#restMilk option')).map(o => o.textContent));
    check('U any other drink with another milk is an estimate, tagged and explained: Cappuccino Grande with oat milk ≈ ' + expk + ' cal', c1.est && c1.k === expk && /An estimate/.test(cn) && /Caffè Latte of the same size/.test(cn) && opt.filter(t => /est\.$/.test(t)).length === 6 && opt.length === 7, JSON.stringify([c1, opt]));
    await page.click('#restAdd'); await noOv(); const cl = (await fuelOf('tyson', WED)).items.slice(-1)[0];
    check('U the milk is on the logged line and the estimate is tagged', cl.sub === 'Oatmilk' && cl.est === true && cl.rc.milk === 'Oatmilk' && cl.n[0] === expk, JSON.stringify(cl));
    const fr = chain('starbucks').groups.map(g => g.items.find(i => /Frappuccino/.test(i.n))).find(Boolean); await menuItem('starbucks', fr.n);
    check('U drinks Starbucks makes with another standard milk (a Frappuccino) are not offered a swap', !(await has(page, '#restMilk'))); await closeSheet();
  });

  // ---------- H: the Restaurants screen, a chain's menu, search and recent rows ----------
  await section('H', async () => {
    const d = rich(); d.kv['profiles/tyson'].restFavs = ['wendys', 'culvers'];
    d.kv['profiles/jacquie/food/' + TUE] = { v: 1, date: TUE, items: [{ id: 'j1', meal: 'l', name: 'Wisconsin Cheese Curds, Medium', qty: 1, unit: '1 serving', src: 'Official', rest: 'culvers', restName: 'Culver\'s', n: [490, 21, 24, 46] }, { id: 'j2', meal: 'l', name: 'Original Recipe Chicken Breast', qty: 1, unit: '1 piece', src: 'Official', rest: 'kfc', restName: 'KFC', n: [390, 39, 21, 11] }], water: 0 };
    await open({ me: 'tyson', time: NOON, init: local(d) });
    await hub(); await watchWrites(page);
    const lst = await page.evaluate(() => ({ heads: Array.from(document.querySelectorAll('#restList .eyebrow')).map(e => e.textContent), favs: Array.from(document.querySelectorAll('#restFavs .fn')).map(e => e.textContent), rec: Array.from(document.querySelectorAll('#restRecent .fn')).map(e => e.textContent), all: Array.from(document.querySelectorAll('#restAll .fn')).map(e => e.textContent), tiles: Array.from(document.querySelectorAll('#restAll .mono')).map(e => e.textContent), imgs: document.querySelectorAll('#restList img, #restList svg').length, bg: new Set(Array.from(document.querySelectorAll('#restAll .mono')).map(e => e.style.background)).size }));
    check('H the list runs Favorites, Recent, then A to Z, and a favorite is not repeated under Recent', same(lst.heads, ['Favorites', 'Recent', 'All, A to Z']) && same(lst.favs, ['Wendy\'s', 'Culver\'s']) && same(lst.rec, ['KFC']) && lst.all.length === RJ.chains.length && same(lst.all, lst.all.slice().sort((a, b) => a.localeCompare(b))), JSON.stringify([lst.heads, lst.favs, lst.rec]));
    check('H each place has a colored tile with its initials, and no logo or picture', lst.tiles.length === lst.all.length && lst.tiles.every(t => /^[A-Z0-9]{1,2}$/.test(t)) && lst.imgs === 0 && lst.bg > 10 && lst.tiles[lst.all.indexOf('Burger King')] === 'BK', JSON.stringify(lst.tiles.slice(0, 6)));
    await page.click('#restAll [data-a="place-open"][data-id="wendys"]'); await page.waitForSelector('#menuList .fooditem');
    const m0 = await page.evaluate(() => ({ sorts: Array.from(document.querySelectorAll('#menuSort button')).map(b => b.textContent), groups: document.querySelectorAll('#menuList .restgroup').length, row: document.querySelector('#menuList .fooditem .fq').textContent }));
    await page.click('[data-a="menu-sort"][data-v="prot"]'); const prot = await page.$$eval('#menuFlat .fooditem .fq', a => a.map(e => parseFloat(e.textContent)));
    await page.click('[data-a="menu-sort"][data-v="cal"]'); const cal = await page.$$eval('#menuFlat .fooditem .fk', a => a.map(e => Number(e.textContent.replace(/,/g, ''))));
    const n = chain('wendys').groups.reduce((t, g) => t + g.items.length, 0), sorted = (a, dir) => a.every((x, i) => i === 0 || (dir > 0 ? a[i - 1] <= x : a[i - 1] >= x));
    check('H a chain\'s menu sorts by Popular, Most protein or Fewest calories, and every row shows calories and protein', same(m0.sorts, ['Popular', 'Most protein', 'Fewest calories']) && m0.groups === chain('wendys').groups.length && /g protein/.test(m0.row) && prot.length === n && sorted(prot, -1) && cal.length === n && sorted(cal, 1), JSON.stringify([m0, prot.slice(0, 3), cal.slice(0, 3)]));
    await page.fill('#menuQ', 'baconator'); await page.waitForFunction(() => document.querySelectorAll('#menuFlat .fooditem').length < 20); const found = await page.$$eval('#menuFlat .fooditem .fn', a => a.map(e => e.textContent));
    await page.fill('#menuQ', 'zzzz'); await page.waitForSelector('#menuNone');
    check('H the menu search narrows the list (' + found.length + ' for "baconator") and says when nothing matches', found.length > 0 && found.every(t => /baconator/i.test(t)), JSON.stringify(found));
    check('H browsing the list and a menu saves nothing', (await writes(page)).length === 0); await closeSheet();
    const withB = await page.evaluate(() => window.MorningLaps.restDb.chains.filter(c => c.build && c.build.length).map(c => c.id));
    await place('chipotle'); const bb = await page.evaluate(() => [document.querySelector('#restSheet .eyebrow').textContent, document.querySelectorAll('#restBuilders button').length]); await closeSheet();
    check('H builder chains open with "Build your own" (' + withB.join(', ') + ')', bb[0] === 'Build your own' && bb[1] === chain('chipotle').build.length && withB.includes('qdoba') && withB.includes('subway'), JSON.stringify(bb));
    // search clean-up
    await page.click('[data-a="food-add"][data-meal="d"]'); await page.waitForSelector('#foodQ'); await page.waitForFunction(() => window.MorningLaps.restDb.state === 'ready' && window.MorningLaps.foodCount() > 0); const count0 = await page.evaluate(() => window.MorningLaps.foodCount());
    await page.fill('#foodQ', 'burger king'); await page.waitForSelector('#chainOpen');
    const s1 = await page.evaluate(() => { const box = document.getElementById('foodRes'), kids = Array.from(box.children); return { open: document.querySelector('#chainOpen .fn').textContent, firstIsOpen: kids[0].id === 'chainOpen', rest: Array.from(document.querySelectorAll('#foodRestHits .fooditem')).map(b => b.querySelector('.chip.rest').textContent), usda: Array.from(box.querySelectorAll('[data-a="food-pick"] .fn')).map(e => e.textContent).filter(t => /burger king/i.test(t)), order: kids.map(k => k.id || k.className).slice(0, 4) }; });
    check('H a search that names a chain starts with "Open Burger King", then its official items with the chain chip', s1.open === 'Open Burger King' && s1.firstIsOpen && s1.rest.length > 0 && s1.rest.every(t => t === 'Burger King'), JSON.stringify(s1));
    const hidden = await page.evaluate(() => { const M = window.MorningLaps; return [M.chainNamed('burger king, whopper, with cheese'), M.chainNamed('cheeseburger (burger king)'), M.chainNamed('beverages, wendy\'s, tea, ready-to-drink, unsweetened'), M.chainNamed('chipotle dip, light'), M.chainNamed('mcdonald\'s, big mac'), M.chainNamed('banana, raw')]; });
    check('H the old USDA entries for chains we carry are left out of search; foods.json itself is unchanged (' + count0.toLocaleString('en-US') + ' foods)', s1.usda.length === 0 && same(hidden, [true, true, true, false, false, false]) && (await page.evaluate(() => window.MorningLaps.foodCount())) === count0, JSON.stringify([s1.usda, hidden]));
    await page.fill('#foodQ', 'banana'); await page.waitForFunction(() => !document.getElementById('chainOpen') && document.querySelector('#foodRes [data-a="food-pick"]')); const nana = await page.evaluate(() => document.querySelector('#foodRes .fooditem .fn').textContent);
    check('H a plain food still comes first: "banana" starts with the USDA banana', /^Banana/.test(nana), nana);
    await page.fill('#foodQ', 'burger king'); await page.waitForSelector('#chainOpen'); await page.click('#chainOpen [data-a="chain-open"]'); await page.waitForSelector('#menuList .fooditem'); const opened = await page.evaluate(() => window.MorningLaps.state.ov.id); await closeSheet();
    check('H "Open Burger King" opens its menu', opened === 'burgerking');
    // recent rows
    await menuItem('burgerking', 'Whopper'); await lv('Ketchup', 'none'); await page.click('#restAdd'); await noOv();
    await page.click('[data-a="food-add"][data-meal="d"]'); await page.waitForSelector('#recentRows');
    const rr = await page.evaluate(() => { const r = document.querySelector('#recentRows .mealrow'); return r ? { name: r.querySelector('.fn').textContent, sub: r.querySelector('.fq').textContent, open: r.querySelector('[data-a="food-again-open"]').textContent, label: r.querySelector('[data-a="food-again-open"]').getAttribute('aria-label') } : null; });
    await page.click('#recentRows [data-a="food-again-open"]'); await page.waitForSelector('#restItemSheet'); const pre = await page.evaluate(() => { const o = window.MorningLaps.state.ov; return { mods: o.mods, edit: o.editId || null, meal: o.meal, btn: document.getElementById('restAdd').textContent }; });
    check('H a recent restaurant row has "›", which opens Customize filled in the same way (as a new entry, for this meal)', rr && /^Whopper/.test(rr.name) && rr.sub === 'No ketchup' && rr.open === '›' && /Customize Whopper/.test(rr.label) && same(pre.mods, { Ketchup: 'none' }) && pre.edit === null && pre.meal === 'd' && /^Add to Dinner/.test(pre.btn), JSON.stringify([rr, pre]));
    await page.click('[data-a="food-back"]'); await page.waitForSelector('#recentRows'); await page.click('#recentRows [data-a="food-again"]'); await noOv(); const fin = await fuelOf('tyson', WED);
    check('H a tap on the row itself adds it again', fin.items.length === 2 && fin.items[1].meal === 'd' && fin.items[1].sub === 'No ketchup' && fin.items[1].n[0] === fin.items[0].n[0] && fin.items[1].id !== fin.items[0].id, JSON.stringify(fin.items.map(i => [i.meal, i.sub, i.n[0]])));
  });

  // ---------- S: smoke for the new and changed screens, both profiles, light and dark ----------
  await section('S', async () => {
    const ds = rich(); ds.kv['profiles/tyson'].restFavs = ['wendys'];
    ['tyson', 'jacquie'].forEach(p => { ds.kv['profiles/' + p + '/food/' + WED] = { v: 1, date: WED, water: 0, items: [{ id: p + '1', meal: 'l', name: 'Chipotle Burrito Bowl', sub: '½ Chicken · ½ Steak · light Cilantro-Lime White Rice', est: true, qty: 1, unit: 'burrito bowl', grams: null, src: 'Official', rest: 'chipotle', restName: 'Chipotle', n: [270, 27, 8, 21, null, null, null, null, null, 500], rb: { b: 'Burrito Bowl', pick: { 'Protein|Chicken': 'reg', 'Protein|Steak': 'reg', 'Rice|Cilantro-Lime White Rice': 'light' }, dbl: [] } }, { id: p + '2', meal: 'l', name: 'Whopper', sub: 'No ketchup · add bacon', qty: 1, unit: '1 serving', grams: null, src: 'Official', rest: 'burgerking', restName: 'Burger King', n: [758, 38, 47, 53, null, null, null, null, null, 1360], rc: { g: 'Flame Grilled Burgers', n: 'Whopper', v: '', mods: { Ketchup: 'none', Bacon: 'reg' } } }] };
      ds.kv['profiles/' + p + '/meals/u1'] = { v: 1, name: 'My Whopper', rest: 'burgerking', usual: true, custom: true, items: [{ name: 'Whopper', sub: 'No ketchup', qty: 1, unit: '1 serving', grams: null, src: 'Official', rest: 'burgerking', restName: 'Burger King', n: [695, 34, 42, 53], rc: { g: 'Flame Grilled Burgers', n: 'Whopper', v: '', mods: { Ketchup: 'none' } } }], createdAt: TUE + 'T12:00:00Z' }; });
    const all = { seen: [], bad: [], wide: [], w: [] }, bowl = chain('chipotle').build[0];
    for (const scheme of ['light', 'dark']) {
      await open({ me: 'tyson', time: NOON, scheme, init: 'window.__sampleMode="ok";' + local(ds) + STUB });
      await switchTo(page, 'jacquie'); await page.waitForTimeout(300); await switchTo(page, 'tyson'); await page.waitForTimeout(400); await watchWrites(page);
      const junk = t => /undefined|NaN|\[object/.test(t);
      const look = async (name, s) => { const o = await page.evaluate(q => { const e = document.querySelector(q); return e ? { w: Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, e.scrollWidth - e.clientWidth), t: e.textContent, vw: innerWidth, vh: innerHeight, dark: getComputedStyle(document.documentElement).getPropertyValue('--dk').trim() } : null; }, s); const n = scheme + ' ' + name; if (!o) { all.bad.push('missing:' + n); return; } all.seen.push(n); if (o.w > 0) all.wide.push(n + ':' + o.w); if (junk(o.t)) all.bad.push('text:' + n); if (o.vw !== 390 || o.vh !== 844) all.bad.push('size:' + n); if ((o.dark === '1') !== (scheme === 'dark')) all.bad.push('scheme:' + n); };
      const sheet = async (name, fn) => { try { await fn(); await look(name, '#ov .ov'); } catch (e) { all.bad.push('open:' + scheme + ' ' + name + ' ' + String(e.message).split('\n')[0]); } for (let i = 0; i < 4 && (await ovType()); i++) await page.evaluate(() => { const b = document.querySelector('#ov [data-a="ov-close"]'); if (b) b.click(); else document.getElementById('ov').click(); }); };
      for (const who of ['tyson', 'jacquie']) { if (who === 'jacquie') await switchTo(page, 'jacquie');
        for (const tab of ['train', 'fuel', 'compete', 'me']) { await go(page, tab); await look(who + ' ' + tab, '#main'); }
        await go(page, 'fuel'); await look(who + ' Fuel top row', '#fuelSnap');
        await sheet(who + ' Restaurants', hub);
        await sheet(who + ' Restaurants search', async () => { await hub(); await page.fill('#restQ', 'chi'); await page.waitForSelector('#restPlaces'); });
        for (const id of ['chipotle', 'burgerking', 'starbucks', 'jimmyjohns', 'tacobell']) await sheet(who + ' menu ' + id, () => place(id));
        for (const s of ['prot', 'cal']) await sheet(who + ' menu sorted ' + s, async () => { await place('tacobell'); await page.click('[data-a="menu-sort"][data-v="' + s + '"]'); await page.waitForSelector('#menuFlat'); });
        for (let si = 0; si < bowl.steps.length; si++) await sheet(who + ' bowl step ' + (si + 1), async () => { await builder('chipotle', 'Burrito Bowl'); await page.click('[data-a="rb-step"][data-i="' + si + '"]'); await page.click('[data-a="rb-pick"][data-s="' + si + '"][data-i="0"]'); if (bowl.steps[si].lv) await page.click('[data-a="rb-lv"][data-v="extra"]'); });
        for (const b of ['Burrito', 'Salad', 'Tacos', 'Quesadilla', 'Kid\'s build your own']) await sheet(who + ' builder ' + b, () => builder('chipotle', b));
        await sheet(who + ' Qdoba builder', () => builder('qdoba', chain('qdoba').build[0].name));
        await sheet(who + ' Subway builder', () => builder('subway', chain('subway').build[0].name));
        await sheet(who + ' Customize Whopper', async () => { await menuItem('burgerking', 'Whopper'); await lv('Ketchup', 'none'); await lv('Bacon', 'extra'); });
        await sheet(who + ' Customize, name for a usual', async () => { await menuItem('burgerking', 'Whopper'); await page.click('#usualOne'); await page.waitForSelector('#usualName'); });
        await sheet(who + ' Customize a taco', async () => { const t = chain('tacobell').groups[0].items.find(i => i.ing); await menuItem('tacobell', t.n); });
        await sheet(who + ' Customize Wendy\'s', async () => { const t = chain('wendys').groups.map(g => g.items.find(i => i.ing)).find(Boolean); await menuItem('wendys', t.n); });
        await sheet(who + ' Customize Chick-fil-A', () => menuItem('chickfila', 'Chick-fil-A Chicken Sandwich'));
        await sheet(who + ' latte with oat milk', async () => { await menuItem('starbucks', 'Caffè Latte'); await page.selectOption('#restMilk', 'Oatmilk'); await page.waitForSelector('#milkNote'); });
        await sheet(who + ' cappuccino with almond milk', async () => { await menuItem('starbucks', 'Cappuccino'); await page.selectOption('#restMilk', 'Almondmilk'); await page.waitForSelector('#milkNote'); });
        await sheet(who + ' logged bowl reopened', async () => { await go(page, 'fuel'); await page.click('#main [data-a="food-item"][data-id="' + who + '1"]'); await page.waitForSelector('#buildSheet'); });
        await sheet(who + ' logged Whopper reopened', async () => { await go(page, 'fuel'); await page.click('#main [data-a="food-item"][data-id="' + who + '2"]'); await page.waitForSelector('#restItemSheet'); });
        await sheet(who + ' Add food, recent rows', async () => { await go(page, 'fuel'); await page.click('[data-a="food-add"]'); await page.waitForSelector('#recentRows .openit'); if (process.env.ML_DUMP) console.log(await page.evaluate(() => document.querySelector('#ov .ov').textContent.match(/.{0,60}(undefined|NaN|\[object).{0,40}/g))); });
        await sheet(who + ' Add food, chain search', async () => { await go(page, 'fuel'); await page.click('[data-a="food-add"]'); await page.waitForSelector('#foodQ'); await ready(); await page.fill('#foodQ', 'wendys'); await page.waitForSelector('#chainOpen'); });
      }
      all.w = all.w.concat(await writes(page));
      await ctx.close();
    }
    check('S smoke: every new or changed screen drew for both profiles at 390 × 844 in light and in dark (' + all.seen.length + ' screens)', all.bad.length === 0 && all.seen.length >= 150, all.bad.join(' ') + ' | ' + all.seen.length);
    check('S nothing scrolls sideways', all.wide.length === 0, all.wide.join(' '));
    check('S nothing was written just from showing a screen', all.w.length === 0, JSON.stringify(all.w));
  });
  check('no console errors in any section', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

  await browser.close();
  process.exit(finish('version 23 checks') ? 1 : 0);
})();
