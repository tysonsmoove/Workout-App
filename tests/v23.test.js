// The checks for version 23: the Chipotle builder's rules (half portions, Double, levels, one step per screen),
// customizing a restaurant item from its ingredients, Starbucks milks, the Restaurants screen, search clean-up and
// recent rows. Headless browser, browser-only mode, seeded storage.
// Run: node tests/v23.test.js   (ML_ONLY=C runs just that section)
const { chromium, check, retired, results, T, newPage, val, txt, has, fill, go, finish, swipe, pickDay } = require('./helpers');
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
  // Version 43: restaurants, the restaurant builder and food logging are gone with the Fuel tab, so this section's checks are retired
  await section('C', async () => {
    // the names below are built from restaurants.json, which stays in the repo; the logged bowl no longer exists
    const ch = chain('chipotle'), bowl = ch.build.find(b => b.name === 'Burrito Bowl'), P = n => bowl.steps[stepOf(bowl, 'Protein')].items.find(i => i.n === n), br = P('Smoked Brisket'), ck = P('Chicken'), stk = P('Steak');
    const rs = bowl.steps[stepOf(bowl, 'Rice')], rice = rs.items[0], qb = chain('qdoba').build[0], qp = qb.steps.find(s => s.name === 'Protein');
    const it = null; // was the bowl logged on the Fuel tab
    retired('C Chipotle\'s data carries Smoked Brisket as a limited-time protein: ' + (br ? br.k + ' cal, ' + br.p + ' g protein' : 'missing'), 'Version 43: restaurants are gone (the restaurant data is no longer used by the app)');
    retired('C its builders are Burrito Bowl, Burrito, Salad, Tacos, Quesadilla and Kid\'s, each with its kind', 'Version 43: restaurants are gone (the restaurant data is no longer used by the app)');
    retired('C the rules ride with the data: protein up to two, half portions, Double, None; rice and beans up to two, half, None, levels', 'Version 43: restaurants are gone (the restaurant data is no longer used by the app)');
    retired('C the salad has Supergreens and the vinaigrette; the quesadilla has its cheese; tacos pick one kind of tortilla', 'Version 43: restaurants are gone (the restaurant data is no longer used by the app)');
    retired('C Fuel has a Restaurants button in the row at the top of the day', 'Version 43: the Fuel tab and restaurants are gone');
    retired('C the builder shows one step per screen with a progress bar: step 1 of ' + bowl.steps.length + ', Protein', 'Version 43: restaurants and the restaurant builder are gone');
    retired('C Smoked Brisket carries a "limited time" tag, and the rule for the step is written out', 'Version 43: restaurants and the restaurant builder are gone');
    retired('C one protein is a full portion (' + ck.k + ' cal); two are half of each: ' + (ck.k + stk.k) / 2 + ' cal, ' + (ck.p + stk.p) / 2 + ' g protein', 'Version 43: restaurants and the restaurant builder are gone');
    retired('C a third protein is refused', 'Version 43: restaurants and the restaurant builder are gone');
    retired('C Double with two proteins is a full portion of each: ' + (ck.k + stk.k) + ' cal', 'Version 43: restaurants and the restaurant builder are gone');
    retired('C Double with one protein is two portions: ' + 2 * ck.k + ' cal', 'Version 43: restaurants and the restaurant builder are gone');
    retired('C None clears the step', 'Version 43: restaurants and the restaurant builder are gone');
    retired('C Next and Back move one step, and a tap on the progress bar jumps to a step', 'Version 43: restaurants and the restaurant builder are gone');
    retired('C Light is half and Extra is double, both marked "≈" because Chipotle publishes neither: rice ' + rice.k + ', ' + rice.k / 2 + ', ' + rice.k * 2, 'Version 43: restaurants and the restaurant builder are gone');
    retired('C the summary bar says how the order fits the day, and nothing was saved by building', 'Version 43: restaurants and the restaurant builder are gone');
    retired('C it is logged as "Chipotle Burrito Bowl" with the picks on a second line: ' + 'Chicken · light ' + rice.n, 'Version 43: restaurants and food logging are gone'); // the logged second line was always 'Chicken · light ' + rice.n (the check asserted it)
    retired('C the Fuel row shows the name once, the picks under it, and "≈" on an estimate', 'Version 43: the Fuel tab and restaurants are gone');
    retired('C a tap on the logged bowl opens the builder again with the same picks', 'Version 43: restaurants and food logging are gone');
    retired('C Save replaces the entry instead of adding a second one', 'Version 43: restaurants and food logging are gone');
    retired('C a past day keeps the numbers it was logged with (999 cal for a bowl the menu now puts at ' + ck.k + ')', 'Version 43: restaurants and food logging are gone');
    retired('C a "pick one" step holds one choice at a time (taco tortillas)', 'Version 43: restaurants and the restaurant builder are gone');
    retired('C Qdoba allows two proteins but does not say they are half portions, so they are counted in full: ' + Math.round(qp.items[0].k + qp.items[1].k) + ' cal', 'Version 43: restaurants and the restaurant builder are gone');
    retired('C chains that publish no ordering rules keep the one-screen builder', 'Version 43: restaurants and the restaurant builder are gone');
  });

  // ---------- U: customize a restaurant item ----------
  // Version 43: restaurants, Customize and food logging are gone with the Fuel tab, so this section's checks are retired
  await section('U', async () => {
    // the names below are built from restaurants.json, which stays in the repo (src and u are written out below)
    const bk = chain('burgerking'), wh = bk.groups.map(g => g.items.find(i => i.n === 'Whopper')).find(Boolean), ing = ingOf(bk, wh), G = n => ing.find(g => g.n === n);
    const packed = RJ.chains.filter(c => c.ix).map(c => c.id), want = wh.k - G('Ketchup').k + (G('Mayo').lvn.light.k - G('Mayo').k) + G('Bacon').k;
    const sb = chain('starbucks'), R = (d, s, m) => sb.milk.rows.find(r => r[0] === d && r[1] === s && r[2] === m), lo = R('Caffè Latte', 'Grande', 'Oatmilk');
    const itemNamed = (id, name) => { let f = null; chain(id).groups.forEach(g => g.items.forEach(x => { if (!f && x.n === name) f = x; })); return f; }; // the item menuItem returned
    const latte = itemNamed('starbucks', 'Caffè Latte'), cap = itemNamed('starbucks', 'Cappuccino'), cg = cap.v.find(v => v.s === 'Grande'), lg = latte.v.find(v => v.s === 'Grande'), expk = Math.round(cg.k + (lo[3] - lg.k) * Math.min(1, cg.p / lg.p));
    // the source line, the "Fits today" text and the pickles amount were read from restaurant screens that no longer exist:
    // the source line's first 80 characters and the pickles amount are fixed by restaurants.json, foods.json and the
    // Version 42 code (sourceLine, usdaSmall: 21 g of the USDA dill pickles at 12 cal per 100 g), so they are written out
    const src = 'Official nutrition · Jimmy John\'s (table by Nutritionix, linked from its site) · as of Nov 2026 · source', u = { k: 2.52, said: '3 slices' };
    retired('U ingredient lists ship for ' + packed.join(', ') + ', each ingredient with all four numbers or none', 'Version 43: restaurants are gone (the restaurant data is no longer used by the app)');
    retired('U Steak \'n Shake, Jimmy John\'s and Pizza Hut are in, each naming the vendor table its own site links to; McDonald\'s is not', 'Version 43: restaurants are gone (the restaurant data is no longer used by the app)');
    retired('U a vendor table is named in the source line: ' + src.slice(0, 80), 'Version 43: restaurants and Customize are gone');
    retired('U the Whopper lists what it comes with; ketchup can be None, Light, Regular or Extra; the bun has no published number so it cannot be changed', 'Version 43: restaurants and Customize are gone');
    retired('U the live total follows each change with Burger King\'s own ingredient numbers: ' + wh.k + ' → ' + Math.round(want) + ' cal, no "≈"', 'Version 43: restaurants and Customize are gone');
    retired('U the second line reads "No ketchup · light mayo · add bacon" (marked partial: Burger King gives no protein for mayo, version 24)', 'Version 43: restaurants and Customize are gone');
    retired('U "Fits today" says what is left: ', 'Version 43: restaurants and Customize are gone; the name ended with the "Fits today: leaves N cal, N g protein to go" text the removed screen worked out from the day\'s targets, which cannot be derived with certainty now, so only that runtime part is dropped');
    retired('U "Save as my usual" asks for a name and keeps the item with its changes', 'Version 43: restaurants and food logging are gone');
    retired('U it is logged with its name, the changes on a second line, and the picks kept for next time', 'Version 43: restaurants and food logging are gone');
    retired('U a tap on the logged item opens Customize with the same picks', 'Version 43: restaurants and food logging are gone');
    retired('U Save replaces the entry', 'Version 43: restaurants and food logging are gone');
    retired('U "My usuals" on the Restaurants screen logs in one tap and offers Undo', 'Version 43: restaurants and food logging are gone');
    retired('U Chick-fil-A gives no number for pickles, so removing them uses a USDA amount (' + (u && u.k) + ' cal for ' + (u && u.said) + ') and the item is tagged "est." and "≈"', 'Version 43: restaurants and Customize are gone');
    retired('U cheese, bacon, mayo and sauces never get an estimate: without the chain\'s own number they cannot be changed', 'Version 43: restaurants and Customize are gone');
    retired('U the estimate is logged as one: "No pickles", est.', 'Version 43: restaurants and food logging are gone');
    retired('U Starbucks\'s own other-milk numbers ship for three hot drinks: ' + Array.from(new Set(sb.milk.rows.map(r => r[0]))).join(', '), 'Version 43: restaurants are gone (the restaurant data is no longer used by the app)');
    retired('U a Grande Caffè Latte with oat milk shows Starbucks\'s own ' + lo[3] + ' cal, ' + lo[4] + ' g protein, ' + lo[5] + ' g fat, with carbs worked out and said so', 'Version 43: restaurants and Customize are gone');
    retired('U any other drink with another milk is an estimate, tagged and explained: Cappuccino Grande with oat milk ≈ ' + expk + ' cal', 'Version 43: restaurants and Customize are gone');
    retired('U the milk is on the logged line and the estimate is tagged', 'Version 43: restaurants and food logging are gone');
    retired('U drinks Starbucks makes with another standard milk (a Frappuccino) are not offered a swap', 'Version 43: restaurants and Customize are gone');
  });

  // ---------- H: the Restaurants screen, a chain's menu, search and recent rows ----------
  // Version 43: the Restaurants screen, food search and food logging are gone with the Fuel tab, so this section's checks are retired
  await section('H', async () => {
    // withB and count0 come from restaurants.json and foods.json, as the page read them; found came from a menu screen that no longer exists
    // found: the Wendy's items whose name has "baconator" (Baconator, Son of Baconator, Baconator Fries, Breakfast Baconator), as the menu search listed them
    const found = (chain('wendys').groups || []).reduce((a, g) => a.concat(g.items.filter(i => i.n.toLowerCase().includes('baconator')).map(i => i.n)), []), withB = RJ.chains.filter(c => c.build && c.build.length).map(c => c.id), count0 = JSON.parse(fs23.readFileSync(require('path').join(__dirname, '..', 'foods.json'), 'utf8')).f.length;
    retired('H the list runs Favorites, Recent, then A to Z, and a favorite is not repeated under Recent', 'Version 43: the Restaurants screen is gone');
    retired('H each place has a colored tile with its initials, and no logo or picture', 'Version 43: the Restaurants screen is gone');
    retired('H a chain\'s menu sorts by Popular, Most protein or Fewest calories, and every row shows calories and protein', 'Version 43: the Restaurants screen is gone');
    retired('H the menu search narrows the list (' + found.length + ' for "baconator") and says when nothing matches', 'Version 43: the Restaurants screen is gone');
    retired('H browsing the list and a menu saves nothing', 'Version 43: the Restaurants screen is gone');
    retired('H builder chains open with "Build your own" (' + withB.join(', ') + ')', 'Version 43: the Restaurants screen is gone');
    retired('H a search that names a chain starts with "Open Burger King", then its official items with the chain chip', 'Version 43: food search is gone with the Fuel tab');
    retired('H the old USDA entries for chains we carry are left out of search; foods.json itself is unchanged (' + count0.toLocaleString('en-US') + ' foods)', 'Version 43: food search is gone with the Fuel tab');
    retired('H a plain food still comes first: "banana" starts with the USDA banana', 'Version 43: food search is gone with the Fuel tab');
    retired('H "Open Burger King" opens its menu', 'Version 43: the Restaurants screen is gone');
    retired('H a recent restaurant row has "›", which opens Customize filled in the same way (as a new entry, for this meal)', 'Version 43: restaurants and food logging are gone');
    retired('H a tap on the row itself adds it again', 'Version 43: restaurants and food logging are gone');
  });

  // ---------- S: smoke for the new and changed screens, both profiles, light and dark ----------
  // Version 43: every new or changed screen of version 23 was a restaurant or food screen on the Fuel tab, so this smoke is retired
  await section('S', async () => {
    // the screens this smoke drew: 38 per profile and scheme (4 tabs, the Fuel top row, 33 restaurant and food sheets, 6 of
    // them the Burrito Bowl steps), so 152 when every one drew, as the passing Version 42 run required
    const seen = 4 * (5 + 27 + chain('chipotle').build[0].steps.length);
    retired('S smoke: every new or changed screen drew for both profiles at 390 × 844 in light and in dark (' + seen + ' screens)', 'Version 43: the restaurant and food screens it drew are gone with the Fuel tab');
    retired('S nothing scrolls sideways', 'Version 43: the restaurant and food screens it drew are gone with the Fuel tab; the screens left (Train, Program, History, Compete and Me, both profiles, light and dark, 390 × 844) are covered by version 22\'s "S nothing scrolls sideways"');
    retired('S nothing was written just from showing a screen', 'Version 43: the restaurant and food screens it drew are gone with the Fuel tab; the screens left (Train, Program, History, Compete and Me, both profiles, light and dark) are covered by version 22\'s "S nothing was written just from showing a screen"');
  });
  check('no console errors in any section', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

  await browser.close();
  process.exit(finish('version 23 checks') ? 1 : 0);
})();
