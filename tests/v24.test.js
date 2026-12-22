// The checks for version 24: the bugs from the Dec 1 workout (a run kept as its own entry, minutes from the live clock,
// total volume, the week strip), haptics and the keyboard, rest lengths, "Next up", minimize, Machine taken, the coach
// that learns from history, and Burger King's missing nutrients. Headless browser, browser-only mode, seeded storage.
// Run: node tests/v24.test.js   (ML_ONLY=Z runs just that section)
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
  // Version 42 made the small rest pill the default. These checks are about the full rest screen after a set, so Tyson and
  // Jacquie have chosen Full screen under Me > Workout (workout.restView). Versions before 42 do not read that setting;
  // the pill is checked by v42.test.js and flow 18.
  kv['profiles/jacquie'] = Object.assign({ name: 'Jacquie', workout: { restView: 'full' }, place: opt.jGym == null ? HP : opt.jGym, placeSince: '2026-11-01', body: { sex: 'f', age: 30, heightIn: 64, weightLb: 150, activity: 'light', pace: 'maintain' } }, opt.jProfile);
  kv['profiles/tyson'] = Object.assign({ name: 'Tyson', workout: { restView: 'full' }, place: HP, placeSince: '2026-11-01' }, opt.tProfile);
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

  // ---------- shared by the version 24 sections ----------
  const noDay = (d, date, pids) => { (pids || ['tyson', 'jacquie']).forEach(p => { if (p === 'tyson') delete d.sessions[date]; else delete d.kv['profiles/' + p + '/sessions/' + date]; }); return d; };
  const liveLift = async () => { await go(page, 'train'); await page.click('#addBtn'); await page.click('#addLift'); await page.waitForSelector('#liftSheet'); if (!(await page.$('#wmStart'))) { await page.click('#kindSeg [data-kind]:not([data-kind="cardio"]):not([data-kind="rest"])'); await page.waitForSelector('#wmStart'); } await page.click('#wmStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState() && window.MorningLaps.wmState().view !== 'start'); };
  const wmS = () => page.evaluate(() => { const w = window.MorningLaps.wmState(); return w ? { view: w.view, i: w.i, mini: !!w.mini, rest: w.rest ? { total: w.rest.total, chip: !!w.rest.chip, end: w.rest.end, key: w.rest.key } : null, restDone: w.restDone || null } : null; });
  const toLift = async () => { if ((await wmS()).i < 0) { await page.click(await page.$('#wmWarmSkip') ? '#wmWarmSkip' : '[data-a="wm-next"]'); } await page.waitForSelector('#wmLog'); };
  const logSet = async () => { await page.click('#wmLog'); await page.waitForTimeout(60); const s = await wmS(); if (s.view === 'rest') { await page.click('#wmRestSkip'); await waitView('main'); } };
  const finishSave = async extra => { await page.click('#wmFinish'); await waitView('finish'); if (extra) await extra(); await page.click('#wmSave'); await page.waitForSelector('#wmDoneBtn'); await page.click('#wmDoneBtn'); await page.waitForFunction(() => !window.MorningLaps.wmState()); };
  const tapPill = async () => { const hit = await page.evaluate(() => { const p = document.getElementById('wmPill'), r = p.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); const ok = !p.hidden && !!e && p.contains(e); if (ok) p.click(); return ok; }); if (!hit) throw new Error('the pill is covered or hidden'); }; // a tap where it is: the pill is on top at its own centre
  const rowsNow = () => page.$$eval('#todayRows .trow', els => els.map(e => e.querySelector('.tr-t b').textContent + ' | ' + e.querySelector('.tr-t .tiny').textContent));
  const logRun = async min => { await go(page, 'train'); await page.click('#addBtn'); await page.click('#addCardio'); await page.waitForSelector('#cilogSave'); const t = await page.$('[data-a="cilog-opt"][data-v="treadmill"]'); if (t) await t.click(); await page.fill('#cilogMin0', String(min)); await page.click('#cilogSave'); await noOv(); };

  // ---------- Z: tonight's bugs ----------
  await section('Z', async () => {
    // 1. a run logged with Log it, then a live lift: both are there, the run as its own row
    await open({ me: 'tyson', time: NOON, init: local(noDay(rich(), WED)) });
    await logRun(20);
    const r0 = await ses(page, WED), rows0 = await rowsNow();
    check('Z a run logged with Log it is saved as its own treadmill day', r0 && r0.kind === 'cardio' && r0.treadmill && r0.treadmill.minutes === 20 && rows0.length === 1 && /^Treadmill \| 20 min/.test(rows0[0]), JSON.stringify([r0 && r0.treadmill, rows0]));
    await liveLift();
    const warm = await page.evaluate(() => { const w = window.MorningLaps.wmState(); return [w.tmBefore, w.i, !!document.getElementById('wmLog')]; });
    check('Z live mode does not take the run over as its warm-up: it knows the 20-minute run is already logged and opens on the first lift', warm[0] === 20 && warm[1] === 0 && warm[2], JSON.stringify(warm));
    await toLift(); for (let i = 0; i < 3; i++) await logSet();
    await page.clock.fastForward(37 * 60000);
    await page.click('#wmFinish'); await waitView('finish');
    const fm = await page.evaluate(() => document.getElementById('wmFinMin').textContent);
    await page.click('[data-a="wm-fmin"][data-d="1"]'); const fm2 = await page.evaluate(() => document.getElementById('wmFinMin').textContent);
    check('Z the Finish line shows the minutes of the live clock (37), with − and + to correct them', fm === '37' && fm2 === '38', JSON.stringify([fm, fm2]));
    await page.click('#wmVolBtn'); const vol = await page.evaluate(() => Array.from(document.querySelectorAll('#wmVol > div')).map(d => d.textContent));
    check('Z the pounds moved open the math for each exercise', vol.length >= 1 && vol.every(t => / = [\d,]+$/.test(t)) && (await txt(page, '#wmVolBtn')).includes('lb moved') && /^Total volume, weight times reps: /.test(await page.getAttribute('#wmVolBtn', 'aria-label')), JSON.stringify(vol));
    await page.click('#wmSave'); await page.waitForSelector('#wmDoneBtn'); await page.click('#wmDoneBtn'); await page.waitForFunction(() => !window.MorningLaps.wmState());
    const r1 = await ses(page, WED), rows1 = await rowsNow(), n1 = await page.evaluate(d => { const M = window.MorningLaps, n = M.normalize(JSON.parse(localStorage.getItem('ml.sessions'))[d]); return { prog: n.progMin, lift: n.liftMin, apart: n.tmApart }; }, WED);
    check('Z after the live lift both are there: the run (20 min) and the lift with its clock minutes (38)', r1.treadmill.minutes === 20 && r1.treadmill.solo && Object.keys(r1.ex).length >= 1 && r1.liveMin === 38 && !r1.liveTm && rows1.length === 2 && /^Treadmill \| 20 min/.test(rows1[0]) && / 38 min · /.test(rows1[1]) && n1.prog === 58 && n1.apart, JSON.stringify([rows1, n1, r1.liveMin]));
    // 2. a run logged while the live workout is open (minimized), then finish
    await open({ me: 'tyson', time: NOON, init: local(noDay(rich(), WED)) });
    await liveLift(); await toLift(); await logSet();
    await page.click('#wmMin'); await page.waitForFunction(() => document.getElementById('wm').hidden && !document.getElementById('wmPill').hidden);
    await logRun(25);
    await tapPill(); await page.waitForFunction(() => !document.getElementById('wm').hidden); await toLift(); await logSet();
    await finishSave();
    const r2 = await ses(page, WED), rows2 = await rowsNow(), sets2 = r2 && r2.ex ? Object.values(r2.ex).reduce((t, e) => t + e.reps.filter(x => x != null).length, 0) : 0;
    check('Z a run logged while the live workout is open survives the live save, and so do the sets before and after it', r2.treadmill && r2.treadmill.minutes === 25 && r2.treadmill.solo && sets2 === 2 && rows2.length === 2, JSON.stringify([r2.treadmill, sets2, rows2]));
    // 3. the other phone saves a run while the live workout is open: the live save does not put back its stale copy
    await open({ me: 'tyson', time: NOON, init: local(noDay(rich(), WED)) });
    await liveLift(); await page.click('[data-a="wm-next"]'); await page.waitForSelector('#wmLog'); await logSet();
    await page.evaluate(d => { const now = new Date().toISOString(); window.MorningLaps._applyRemote('sessions/' + d, { v: 2, date: d, phase: 3, kind: 'cardio', treadmill: { minutes: 15, title: '', solo: true }, savedAt: now, updatedAt: now }); }, WED);
    await logSet(); await finishSave();
    const r3 = await ses(page, WED);
    check('Z a run saved on the other phone during the workout is kept: the save only adds the lift', r3.treadmill && r3.treadmill.minutes === 15 && r3.treadmill.solo && r3.ex && Object.keys(r3.ex).length >= 1, JSON.stringify([r3.treadmill, r3.ex && Object.keys(r3.ex)]));
    // Jacquie, live on the track, while her other phone logs a swim
    const dj = noDay(rich(), WED); dj.kv['profiles/jacquie'].trainMode = 'live';
    await open({ me: 'jacquie', time: NOON, init: local(dj) });
    await go(page, 'train'); await page.click('[data-a="ci-pick"][data-v="good"]'); await page.click('#ciStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState() && window.MorningLaps.wmState().view === 'main');
    await page.evaluate(d => { const now = new Date().toISOString(); window.MorningLaps._applyRemote('profiles/jacquie/sessions/' + d, { v: 2, date: d, kind: 'activity', acts: [{ id: 'other1', a: 'hpswim', name: 'Lap swim, easy', min: 18, feel: null, hurt: false, note: '', mv: true, at: now }], savedAt: now, updatedAt: now }); }, WED);
    await page.clock.fastForward(12 * 60000);
    await page.click('#wmFinish'); await waitView('finish'); for (const el of await page.$$('#wm [data-wmf="min"]')) await el.fill('12'); await page.click('#wmSave'); await page.waitForFunction(() => { const w = window.MorningLaps.wmState(); return !w || w.saved; });
    const rj = await kv(page, 'profiles/jacquie/sessions/' + WED);
    check('Z Jacquie: an activity her other phone logged during a live session is still there after the live save', rj && rj.acts && rj.acts.some(a => a.id === 'other1') && rj.acts.length >= 2, JSON.stringify(rj && rj.acts.map(a => a.name)));
    // 4. the week strip after a live save, and the Today pill while another week is up
    await open({ me: 'tyson', time: NOON, init: local(noDay(rich(), WED)) });
    await liveLift(); await toLift(); await logSet(); await finishSave();
    const st = await page.evaluate(w => { const M = window.MorningLaps, el = document.getElementById('dayStrip'), pg = el.querySelector('.wk[data-ws="' + w + '"]'); return { ws: M.state.stripWs, left: el.scrollLeft, want: pg.offsetLeft - el.offsetLeft, sel: M.state.selDate, pill: document.getElementById('todayPill').hidden }; }, '2026-12-07');
    check('Z after a live save the strip shows the week of the selected day, with no week left over from before', st.ws === null && Math.abs(st.left - st.want) <= 1 && st.sel === WED && st.pill, JSON.stringify(st));
    await page.evaluate(() => { const el = document.getElementById('dayStrip'); el.scrollLeft += el.clientWidth; });
    await page.waitForTimeout(250); const st2 = await page.evaluate(w => { const M = window.MorningLaps, el = document.getElementById('dayStrip'), pg = el.querySelector('.wk[data-ws="' + w + '"]'); return { ws: M.state.stripWs, left: el.scrollLeft, want: pg.offsetLeft - el.offsetLeft }; }, '2026-12-07');
    check('Z a scroll the page makes by itself never moves the strip to another week', st2.ws === null && Math.abs(st2.left - st2.want) <= 1, JSON.stringify(st2));
    const sr = await page.evaluate(() => { const r = document.getElementById('dayStrip').getBoundingClientRect(); return { x: r.left, y: r.top + r.height / 2, w: r.width }; });
    await swipe(page, sr.x + sr.w * 0.9, sr.y, sr.x + sr.w * 0.15, sr.y, 220); await page.waitForTimeout(500);
    const st3 = await page.evaluate(() => ({ ws: window.MorningLaps.state.stripWs, pill: document.getElementById('todayPill').hidden, sel: window.MorningLaps.state.selDate }));
    if (st3.ws && st3.ws !== '2026-12-07') { check('Z while another week is showing, the Today pill is up (today still selected)', !st3.pill && st3.sel === WED, JSON.stringify(st3));
      await page.click('#todayPill'); await page.waitForTimeout(200); const st4 = await page.evaluate(() => ({ ws: window.MorningLaps.state.stripWs, pill: document.getElementById('todayPill').hidden }));
      check('Z the Today pill brings the strip back to this week', !st4.ws && st4.pill, JSON.stringify(st4)); }
    else check('Z swiping the strip moves to another week (needed for the pill check)', false, JSON.stringify(st3));
    // 5. volume: one rule for dumbbells (both of them), shown in the math
    const v = await page.evaluate(() => window.MorningLaps.volumeOf({ legpress: { w: 180, reps: [10, 10, 10] }, dbbench: { w: 30, reps: [10, 10, 8] }, latpull: { w: 100, reps: [10, 8, 6], ws: [90, 100, 110] }, legraise: { reps: [12, 12] } }));
    check('Z volume: weight × reps added up; dumbbells count both; per-set weights set by set; bodyweight adds nothing', v.total === 5400 + 1680 + 2360 && v.lines.find(l => l.key === 'legpress').text === '3 × 10 × 180 = 5,400' && v.lines.find(l => l.key === 'dbbench').text === '3 × (10 + 10 + 8) × 30 × 2 dumbbells = 1,680' && /10 × 90 \+ 8 × 100 \+ 6 × 110 = 2,360/.test(v.lines.find(l => l.key === 'latpull').text) && !v.lines.some(l => l.key === 'legraise'), JSON.stringify(v));
    // an old record reads as before: no liveMin, the 3-minutes-a-set estimate, and a short warm-up stays in the lift row
    const old = await page.evaluate(() => { const M = window.MorningLaps; const a = M.normalize({ v: 2, date: '2026-12-01', kind: 'strength', day: 'fba', qualifies: true, treadmill: { minutes: 20, title: '' }, ex: { legpress: { w: 140, reps: [10, 10, 10] }, chestpress: { w: 140, reps: [10, 8, 4] }, latpull: { w: 100, reps: [8, 8, 8] }, shoulderpress: { w: 75, reps: [8, 8] }, legcurl: { w: 100, reps: [10, 12] }, legraise: { reps: [10, null] } } });
      const b = M.normalize({ v: 2, date: '2026-12-02', kind: 'strength', day: 'fba', qualifies: true, treadmill: { minutes: 5, title: '' }, ex: { legpress: { w: 140, reps: [10, 10, 10] } } }); return [a.progMin, a.liftMin, a.tmApart, b.progMin, b.tmApart]; });
    check('Z an old full-body day: minutes read as before (20 + 14 sets × 3 = 62), and 20 treadmill minutes show as their own row; a 5-minute warm-up does not', same(old, [62, 42, true, 14, false]), JSON.stringify(old));
  });

  // ---------- H: haptics and the keyboard ----------
  await section('H', async () => {
    await open({ me: 'tyson', time: NOON, init: local(noDay(rich(), WED)) + 'navigator.vibrate=function(){(window.__vib=window.__vib||[]).push(Date.now());return true;};' });
    await liveLift(); await toLift();
    await page.evaluate(() => { window.__buzz = []; window.__vib = []; });
    await page.click('#wmLog'); const sRest = await wmS();
    const ae = await page.evaluate(() => { const a = document.activeElement; return a ? a.tagName : ''; });
    check('H after a set in live mode nothing holds the keyboard', !/INPUT|TEXTAREA|SELECT/.test(ae), ae);
    check('H live mode has no typing fields: weight and reps are buttons with a number pad', (await page.$$('#wm input, #wm textarea')).length === 0, String((await page.$$('#wm input')).length));
    const len = sRest.rest.total * 1000;
    await page.clock.fastForward(len - 12000); const b1 = await page.evaluate(() => window.__buzz.slice());
    await page.clock.fastForward(3000); const b2 = await page.evaluate(() => window.__buzz.slice());
    await page.clock.fastForward(10000); const b3 = await page.evaluate(() => window.__buzz.slice()), vib = await page.evaluate(() => window.__vib.length);
    check('H during a rest: no tap until 10 seconds left, one at 10, one at 0, nothing else', b1.length === 0 && same(b2, ['10s']) && same(b3, ['10s', '0']) && vib === 2, JSON.stringify([b1, b2, b3, vib]));
    // Haptics: Off
    await page.click('#wmMin'); await go(page, 'me'); await page.click('[data-a="wk-set"][data-k="haptics"][data-v="0"]'); await page.waitForFunction(() => window.MorningLaps.wkSet().haptics === false);
    await tapPill(); await page.waitForFunction(() => !document.getElementById('wm').hidden); await page.evaluate(() => { window.__vib = []; });
    if ((await wmS()).view === 'rest') { await page.click('#wmRestSkip'); await waitView('main'); } // version 45: the rest screen waits on green
    await page.click('#wmLog'); const s2 = await wmS(); await page.clock.fastForward(s2.rest ? s2.rest.total * 1000 + 1000 : 1000); const vib2 = await page.evaluate(() => window.__vib.length);
    check('H with Haptics Off nothing vibrates', vib2 === 0 && (await page.evaluate(() => (window.MorningLaps.state.data.tyson.profile.workout || {}).haptics)) === false, String(vib2));
    // the number pad
    await page.evaluate(() => { const w = window.MorningLaps.wmState(); if (w.view === 'rest') document.getElementById('wmRestSkip').click(); }); await waitView('main');
    if (await page.$('#wmW')) { await page.click('#wmW'); await page.waitForSelector('#wmPad'); for (const k of ['1', '6', '5']) await page.click('[data-a="wm-padkey"][data-k="' + k + '"]'); await page.click('#wmPadOk');
      check('H the number pad sets the weight without a keyboard', (await txt(page, '#wmW')) === '165' && !(await page.$('#wmPad')), await txt(page, '#wmW')); }
    // the lift sheet: a saved set lets go of its field
    await page.click('[data-a="wm-quit"]'); await page.click('#wmQuitKeep'); await page.waitForFunction(() => !window.MorningLaps.wmState());
    await go(page, 'train'); await page.click('#addBtn'); await page.click('#addLift'); await page.waitForSelector('#liftSheet');
    const f = await page.$('#liftSheet input[data-field="rep"]'); const fid = await f.evaluate(e => e.id);
    await f.focus(); await page.keyboard.type('10'); await f.evaluate(e => e.dispatchEvent(new Event('change', { bubbles: true }))); await page.waitForTimeout(400);
    const ae2 = await page.evaluate(() => (document.activeElement ? document.activeElement.tagName + '#' + document.activeElement.id : ''));
    check('H in the lift sheet a saved set lets go of its field (no "Undo Typing" when the phone moves)', !/^INPUT/.test(ae2), fid + ' ' + ae2);
  });

  // ---------- R: rest timer lengths ----------
  await section('R', async () => {
    const d = noDay(rich(), WED); Object.keys(d.sessions).forEach(k => { const r = d.sessions[k]; if (r.ex) r.rest = Object.fromEntries(Object.keys(r.ex).map(x => [x, 45])); }); // three sessions in a row at 45 s for every lift
    await open({ me: 'tyson', time: NOON, init: local(d) });
    await go(page, 'me'); const card = await page.evaluate(() => ['big', 'small', 'core'].map(c => document.getElementById('wkRest-' + c).textContent));
    check('R Me > Workout: rest for big lifts 1:30, machines and smaller lifts 1:00, core and stretches 30 s', same(card, ['1:30', '1:00', '30 s']), JSON.stringify(card));
    const cats = await page.evaluate(() => { const M = window.MorningLaps; return ['squat', 'chestpress', 'latpull', 'pushdown', 'legext', 'crunch'].map(k => M.restCat(k) + ':' + M.restLen(k)); });
    check('R squat, bench, press, row, deadlift, pulldown are big lifts; machines and smaller lifts 60 s; core 30 s', same(cats, ['big:90', 'big:90', 'big:90', 'small:60', 'small:60', 'core:30']), JSON.stringify(cats));
    await page.click('[data-a="wk-rest"][data-c="big"][data-d="15"]'); await page.waitForFunction(() => document.getElementById('wkRest-big').textContent === '1:45');
    for (let i = 0; i < 8; i++) await page.click('[data-a="wk-rest"][data-c="core"][data-d="-15"]');
    const lim = await page.evaluate(() => [window.MorningLaps.wkSet().big, window.MorningLaps.wkSet().core]);
    check('R each one moves in 15-second steps, from 30 s to 3:00, and is saved on the profile', same(lim, [105, 30]), JSON.stringify(lim));
    await liveLift(); await toLift(); await page.click('#wmLog'); const s = await wmS();
    check('R the live rest uses it: ' + (s.rest && s.rest.key) + ' rests ' + (s.rest && s.rest.total) + ' s', s.view === 'rest' && s.rest.total === (await page.evaluate(k => window.MorningLaps.restLen(k), s.rest.key)), JSON.stringify(s));
    const ask = await page.evaluate(() => { const a = document.getElementById('restAsk'); return a ? a.textContent : ''; });
    check('R three sessions in a row at the same changed rest: it asks once ("Make 45 s your rest for …?")', /^Make 45 s your rest for /.test(ask), ask);
    await page.click('#restAsk [data-yes="1"]'); await page.waitForFunction(k => window.MorningLaps.restLen(k) === 45, s.rest.key);
    check('R Yes makes it that exercise\'s rest, and it is not asked again', !(await page.$('#restAsk')) && (await page.evaluate(k => window.MorningLaps.wkSet().restEx[k], s.rest.key)) === 45);
    const t0 = await page.evaluate(() => window.MorningLaps.wmState().rest.end);
    await page.click('#wmRestLess'); const t1 = await page.evaluate(() => window.MorningLaps.wmState().rest.end); await page.click('#wmRestAdd'); await page.click('#wmRestAdd'); const t2 = await page.evaluate(() => window.MorningLaps.wmState().rest.end);
    check('R the rest screen has −15, +15 and Skip', Math.round((t0 - t1) / 1000) === 15 && Math.round((t2 - t1) / 1000) === 30 && !!(await page.$('#wmRestSkip')), JSON.stringify([t0 - t1, t2 - t1]));
    await page.click('#wmRestSkip'); await waitView('main');
    await page.click('#wmMin'); await go(page, 'me'); await page.click('[data-a="wk-set"][data-k="auto"][data-v="0"]'); await page.waitForFunction(() => window.MorningLaps.wkSet().auto === false); await tapPill();
    await page.waitForSelector('#wmLog'); await page.click('#wmLog'); await page.waitForTimeout(80); const s2 = await wmS();
    check('R "Start rest automatically after a set: Off": no rest starts', s2.view === 'main' && !s2.rest, JSON.stringify(s2));
  });

  // ---------- N: next up, the next exercise, minimize ----------
  await section('N', async () => {
    await open({ me: 'tyson', time: NOON, init: local(noDay(rich(), WED)) });
    await liveLift(); await toLift();
    const name0 = await page.evaluate(() => { const w = window.MorningLaps.wmState(); return document.getElementById('wmName').textContent; });
    await page.click('#wmLog'); await waitView('rest');
    const nu = await page.evaluate(() => ({ t: document.getElementById('wmNextUp').textContent, first: document.querySelector('#wm .wm-body').firstElementChild.id, ring: document.getElementById('wmRing').getBoundingClientRect().width }));
    check('R/N the rest screen (version 45): the countdown inside the oval, then the next set with its weight × reps', nu.first !== 'wmNextUp' && /^Next, set 2 of \d+\d+(\.\d)? lb( each)? × \d+/.test(nu.t) && nu.ring >= 300, JSON.stringify(nu));
    await page.click('#wmRestSkip'); await waitView('main');
    // the last set of an exercise: straight to the next exercise, with a small countdown
    await page.click('#wmMin'); await go(page, 'me'); await page.click('[data-a="wk-set"][data-k="after"][data-v="next"]'); await page.waitForFunction(() => window.MorningLaps.wkSet().after === 'next'); await tapPill(); // version 45: the full rest screen is what a person starts with here too
    let guard = 0; while (guard++ < 8) { const s = await page.evaluate(() => { const b = document.getElementById('wmLog'); return b ? b.textContent : ''; }); await page.click('#wmLog'); await page.waitForTimeout(60); const w = await wmS(); if (w.view === 'rest') { await page.click('#wmRestSkip'); await waitView('main'); } else break; }
    const after = await page.evaluate(() => ({ chip: !!document.getElementById('wmRestChip'), name: document.getElementById('wmName').textContent, rest: window.MorningLaps.wmState().rest }));
    check('N after an exercise\'s last set it goes straight to the next exercise, with a small rest countdown', after.chip && after.rest && after.rest.chip && after.name !== name0, JSON.stringify(after));
    // minimize: a pill above the tab bar; the app works underneath
    await page.click('#wmMin'); await page.waitForFunction(() => !document.getElementById('wmPill').hidden);
    const pill = await page.evaluate(() => { const p = document.getElementById('wmPill'), r = p.getBoundingClientRect(), t = document.getElementById('tabs').getBoundingClientRect(); return { t: p.textContent, above: r.bottom <= t.top + 1, w: r.width }; });
    check('N Minimize: a pill above the tab bar with the exercise, the set and the rest countdown', pill.above && /Set \d+ of \d+/.test(pill.t) && /rest \d+:\d\d/.test(pill.t), JSON.stringify(pill));
    // Version 43: water logging is gone with the Fuel tab, so the save made under the pill is a Me setting (Animations),
    // put back as it was right after
    const m0 = ((await kv(page, 'profiles/tyson')) || {}).motion, m1 = m0 === 'off' ? 'full' : 'off';
    await go(page, 'me'); await page.click('[data-a="motion-set"][data-v="' + m1 + '"]');
    await page.waitForFunction(v => ((JSON.parse(localStorage.getItem('ml.kv') || '{}'))['profiles/tyson'] || {}).motion === v, m1, { timeout: 3000 }).catch(() => {});
    const saved = ((await kv(page, 'profiles/tyson')) || {}).motion;
    await page.click('[data-a="motion-set"][data-v="' + (['subtle', 'full', 'off'].includes(m0) ? m0 : 'subtle') + '"]'); await page.waitForTimeout(150);
    await go(page, 'compete'); const comp = await page.evaluate(() => !!document.querySelector('#main .vs'));
    check('N the rest of the app works underneath: water logs, Compete opens', saved === m1 && comp, JSON.stringify([saved, comp]));
    const endBefore = (await wmS()).rest.end;
    await page.reload(); await settled(page); await page.waitForFunction(() => !!window.MorningLaps.wmState());
    const back = await wmS();
    check('N a reload brings the workout back as the pill, with the rest timer where it was', back.mini && back.rest && back.rest.end === endBefore && !(await page.evaluate(() => document.getElementById('wmPill').hidden)), JSON.stringify(back));
    await page.clock.fastForward((await page.evaluate(e => e - Date.now(), back.rest.end)) + 40000);
    await tapPill(); await page.waitForFunction(() => !document.getElementById('wm').hidden);
    const done = await page.evaluate(() => { const c = document.getElementById('wmRestChip'); return c ? c.textContent : ''; });
    check('N coming back after the rest ran out: "Rest done 0:40 ago"', /^Rest done 0:4\d ago$/.test(done), done);
    // setting: full rest screen after an exercise's last set
    await page.click('#wmMin'); await go(page, 'me'); await page.click('[data-a="wk-set"][data-k="after"][data-v="rest"]'); await page.waitForFunction(() => window.MorningLaps.wkSet().after === 'rest'); await tapPill();
    guard = 0; while (guard++ < 8) { await page.click('#wmLog'); await page.waitForTimeout(60); const w = await wmS(); const nx = await page.evaluate(() => { const e = document.getElementById('wmNextUp'); return e ? e.textContent : ''; }); if (w.view === 'rest' && /^Next (machine|lift)/.test(nx)) break; if (w.view === 'rest') { await page.click('#wmRestSkip'); await waitView('main'); } }
    const nx = await page.evaluate(() => ({ t: document.getElementById('wmNextUp').textContent, taken: !!document.getElementById('wmNextTaken') }));
    check('N "Full rest screen": after the last set, "Next machine" (or lift) with its sets × reps, its weight and Taken?', /^Next (machine|lift)/.test(nx.t) && /\d × \d+–\d+, \d+/.test(nx.t) && nx.taken, JSON.stringify(nx));
  });

  // ---------- T: machine taken ----------
  await section('T', async () => {
    await open({ me: 'tyson', time: NOON, init: local(noDay(rich(), WED)) });
    await liveLift(); await toLift();
    const cur = () => page.evaluate(() => { const M = window.MorningLaps; return M.wmSlots()[M.wmState().i].key; });
    // version 45: one Change button. Its stand-ins, then "The machine is taken", "Something hurts or feels off" and the rest
    const k0 = await cur(); await page.click('#wmChange'); await page.waitForSelector('#wmChangeSheet');
    const opts = await page.$$eval('#wmSwaps [data-a="wm-swapto"]', a => a.map(b => [b.dataset.to, b.querySelector('span').textContent]));
    const done = await page.evaluate(ks => ks.map(k => window.MorningLaps.state.data.tyson.sessions && Object.values(window.MorningLaps.state.data.tyson.sessions).filter(r => r.ex && r.ex[k]).length), opts.map(o => o[0]));
    check('T Change offers up to 3 swaps for the same muscles, ones done before first, each with the last weight or "new for you"', opts.length >= 1 && opts.length <= 3 && opts.every(o => /lb (each )?last time|new for you|bodyweight/.test(o[1])) && done.every((n, i) => i === 0 || n <= done[i - 1] || done[i - 1] > 0), JSON.stringify([opts, done]));
    await page.click('#wmComeBack'); const after = { name: await cur(), park: await page.evaluate(() => window.MorningLaps.state.drafts[window.MorningLaps.state.selDate].park) };
    check('T "The machine is taken" goes to the next lift and moves this one later in today\'s order', after.name !== k0 && same(after.park, [k0]), JSON.stringify(after));
    let guard = 0; while (guard++ < 8 && !(await page.$('#wmParkAsk'))) { await page.click('#wmLog'); await page.waitForTimeout(60); const w = await wmS(); if (w.view === 'rest') { await page.click('#wmRestSkip'); await waitView('main'); } }
    const askT = await page.evaluate(() => { const a = document.getElementById('wmParkAsk'); return a ? a.textContent : ''; });
    check('T when the exercise ends and a parked one waits: "… open now?" with Do it now and Still taken', /open now\?Do it nowStill taken$/.test(askT), askT);
    await page.click('#wmParkAsk [data-a="wm-parknow"]'); const now = await cur();
    check('T Do it now goes to it', now === k0, now);
    await finishSave(); const r = await ses(page, WED);
    check('T each Taken tap is saved with the session: exercise and time', Array.isArray(r.taken) && r.taken.length === 1 && r.taken[0].ex === k0 && /T\d\d:\d\d/.test(r.taken[0].at), JSON.stringify(r.taken));
  });

  // ---------- C: the coach, from seeded histories ----------
  await section('C', async () => {
    const d = noDay(rich(), WED), S = d.sessions, days = Object.keys(S).filter(k => S[k].kind === 'strength').sort();
    // a person who swaps the dumbbell presses for the machine, ramps the pulldown, and hits the top of the range on the chest press
    days.forEach(k => { const r = S[k]; ['dbbench', 'inclinedb'].forEach(x => { if (r.ex[x]) { if (!r.ex.chestpress) r.ex.chestpress = r.ex[x]; delete r.ex[x]; r.swaps = Object.assign({}, r.swaps, { [x]: 'chestpress' }); } }); });
    days.slice(-3).forEach(k => { S[k].ex.latpull = { w: 110, reps: [10, 10, 10], ws: [90, 100, 110] }; });
    const two = days.filter(k => !S[k].deload).slice(-2); // the weight rule reads past deload days
    two.forEach(k => { S[k].ex.latpull = { w: 110, reps: [10, 10, 10], ws: [90, 100, 110] }; S[k].ex.chestpress = { w: 140, reps: [12, 12, 12] }; S[k].ex.dbcurl = { w: 25, reps: [12, 12, 12] }; S[k].rate = { dbcurl: { t: -1 } }; S[k].taken = [{ ex: 'legpress', at: k + 'T23:05:00Z' }]; });
    await open({ me: 'tyson', time: NOON, init: local(d) });
    const L = await page.evaluate(() => { const M = window.MorningLaps, L = M.coachLearn('tyson'); return { eq: M.coachEq('tyson', 'press'), away: L.away.press, pat: L.pattern.latpull, out: L.out.dbcurl, busy: L.busy, pick: M.coachPick('tyson', 'dbbench'), pickCurl: M.coachPick('tyson', 'dbcurl') }; });
    check('C a person who picks machines gets machines: the dumbbell bench slot becomes the chest press machine', L.eq && L.eq.eq === 'machine' && L.pick === 'chestpress', JSON.stringify(L));
    const rx = await page.evaluate(w => window.MorningLaps.coachRx('tyson', 'latpull', w), WED);
    check('C a ramping pattern gets ramped sets, and says why', L.pat.p === 'ramp' && rx.pattern === 'ramp' && rx.sets.length >= 2 && rx.sets.every((s, i) => i === 0 || s.w > rx.sets[i - 1].w) && rx.why.some(w => /ramp up/.test(w)), JSON.stringify(rx));
    const up = await page.evaluate(w => [window.MorningLaps.coachRx('tyson', 'chestpress', w), window.MorningLaps.suggest('dbcurl', w), window.MorningLaps.suggest('squat', '2099-01-01')], WED);
    check('C reps at the top of the range on every set: up by the equipment\'s smallest step (one plate on the machine, 5 lb dumbbells)', up[0].w === 145 && up[0].why[0] === '3 × 12 at 140 the last two times, so 145 today.' && up[1].w === 30, JSON.stringify([up[0].w, up[0].why[0], up[1].w, up[1].why]));
    check('C two thumbs-down: the exercise is left out for 4 weeks and its slot gets another', !!L.out && L.out > WED && L.pickCurl && L.pickCurl !== 'dbcurl', JSON.stringify([L.out, L.pickCurl]));
    const ord = await page.evaluate(() => window.MorningLaps.coachOrder('tyson', [{ base: 'chestpress', key: 'chestpress' }, { base: 'legpress', key: 'legpress' }, { base: 'latpull', key: 'latpull' }], 18));
    check('C a machine taken twice around 6 pm is put first at that time', L.busy.some(b => b.key === 'legpress' && Math.abs(b.hour - 18) <= 1) && ord[0] === 'legpress', JSON.stringify([L.busy, ord]));
    // the page, and a correction that wins
    await go(page, 'coach'); await page.click('#coachKnowBtn'); await page.waitForSelector('#coachKnow');
    const pg = await page.evaluate(() => ['ckEq', 'ckTrend', 'ckMus', 'ckWeak', 'ckBusy', 'ckNext'].map(id => !!document.getElementById(id)).concat([document.querySelectorAll('#ckNext .cknext').length, document.querySelectorAll('#ckNext li .tiny').length]));
    check('C "What the coach knows": equipment, main-lift trends, weekly sets per muscle, weak spots, busy machines, next two workouts with Why lines', same(pg.slice(0, 7), [true, true, true, true, true, true, 2]) && pg[7] >= 4, JSON.stringify(pg));
    await page.evaluate(() => { window.__w = []; }); await watchWrites(page); await page.click('[data-a="ck-eq"][data-m="press"][data-v="dumbbell"]'); await page.waitForFunction(() => ((window.MorningLaps.state.data.tyson.profile.coachFix || {}).eq || {}).press === 'dumbbell');
    const fix = await page.evaluate(() => [window.MorningLaps.coachEq('tyson', 'press'), window.MorningLaps.coachPick('tyson', 'chestpress')]);
    check('C a correction ("I prefer dumbbells for chest") is saved and wins over what was learned', fix[0].eq === 'dumbbell' && fix[0].fixed && fix[1] === 'dbbench', JSON.stringify(fix));
    const w0 = await writes(page); check('C nothing was written by learning or by opening the coach\'s page, apart from the correction tapped (one profile save)', w0.length === 1 && w0[0] === 'ml.kv', JSON.stringify(w0));
    await closeSheet();
    // ratings after a workout
    const d2 = noDay(rich(), WED); await open({ me: 'tyson', time: NOON, init: local(d2) });
    await liveLift(); await toLift(); await logSet(); await page.click('#wmFinish'); await waitView('finish');
    const rk = await page.evaluate(() => document.querySelector('#wmRate .wm-raterow').dataset.k);
    await page.click('#wmRate [data-a="wm-rate"][data-f="easy"]'); await page.click('#wmRate [data-a="wm-thumb"][data-t="1"]');
    await page.click('#wmSave'); await page.waitForSelector('#wmDoneBtn'); await page.click('#wmDoneBtn'); const rr = await ses(page, WED);
    check('C after a workout: an optional rating per exercise (Too easy / Right / Too hard, thumbs), saved with the session', rr.rate && same(rr.rate[rk], { f: 'easy', t: 1 }), JSON.stringify(rr.rate));
    // Jacquie: suggestions from her own history; she still chooses
    await switchTo(page, 'jacquie'); const jn = await page.evaluate(w => window.MorningLaps.coachNext('jacquie', w), WED);
    check('C Jacquie gets two suggestions from her own activities, with why', jn.length === 2 && jn.every(x => x.why.length >= 1) && jn[0].key && jn[0].key !== jn[1].key, JSON.stringify(jn));
  });

  // ---------- B: Burger King, a missing nutrient is not a zero ----------
  // Version 43: restaurants and food logging are gone, so this section's checks are retired
  await section('B', async () => {
    retired('B a change to an ingredient whose number Burger King leaves out is marked partial, and says which nutrient', 'Version 43: restaurants and food logging are gone');
    retired('B the logged item keeps the mark, and the Fuel row shows it', 'Version 43: restaurants, food logging and the Fuel tab are gone');
  });

  // ---------- S: smoke for the new and changed screens, both profiles, light and dark ----------
  await section('S', async () => {
    const all = { seen: [], bad: [], wide: [], w: [] };
    for (const scheme of ['light', 'dark']) {
      await open({ me: 'tyson', time: NOON, scheme, init: local(noDay(rich(), WED)) });
      const junk = t => /undefined|NaN|\[object/.test(t);
      const look = async (name, s) => { const o = await page.evaluate(q => { const e = document.querySelector(q); return e ? { w: Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, e.scrollWidth - e.clientWidth), t: e.textContent, vw: innerWidth, vh: innerHeight, dark: getComputedStyle(document.documentElement).getPropertyValue('--dk').trim() } : null; }, s); const n = scheme + ' ' + name; if (!o) { all.bad.push('missing:' + n); return; } all.seen.push(n); if (o.w > 0) all.wide.push(n + ':' + o.w); if (junk(o.t)) all.bad.push('text:' + n); if (o.vw !== 390 || o.vh !== 844) all.bad.push('size:' + n); if ((o.dark === '1') !== (scheme === 'dark')) all.bad.push('scheme:' + n); };
      for (const who of ['tyson', 'jacquie']) {
        if (who === 'jacquie') await switchTo(page, 'jacquie');
        await go(page, 'me'); await look(who + ' Me, workout card', '#workoutCard');
        await go(page, 'coach'); await page.click('#coachKnowBtn'); await page.waitForSelector('#coachKnow'); await look(who + ' what the coach knows', '#coachKnow'); await closeSheet();
        await go(page, 'coach'); await look(who + ' coach card', '#coach');
      }
      await switchTo(page, 'tyson'); await watchWrites(page);
      await liveLift(); await toLift(); await look('live exercise', '#wm');
      await page.click('#wmChange'); await page.waitForSelector('#wmChangeSheet'); await look('live change', '#wm');
      await page.click('#wmNotFeel'); await page.waitForSelector('#wmTellCoach'); await look('live something feels off', '#wm'); await page.click('#wmNfBack'); await page.click('#wmChangeSheetX');
      if (await page.$('#wmW')) { await page.click('#wmW'); await page.waitForSelector('#wmPad'); await look('live number pad', '#wm'); await page.click('[data-a="wm-padx"]'); }
      await page.click('#wmLog'); await waitView('rest'); await look('live rest, next up', '#wm');
      // Version 43: the Fuel tab is gone, so the pill is looked at over Compete instead
      await page.click('#wmMin'); await go(page, 'compete'); await look('pill over Compete', '#wmPill'); await look('Compete under the pill', '#main'); await tapPill();
      await page.click('#wmRestSkip'); await waitView('main'); await page.click('#wmFinish'); await waitView('finish'); await page.click('#wmVolBtn'); await look('finish line, volume, ratings', '#wm');
      all.w = all.w.concat(await writes(page));
      await ctx.close();
    }
    check('S smoke: every new or changed screen drew for both profiles at 390 × 844 in light and in dark (' + all.seen.length + ' screens)', all.bad.length === 0 && all.seen.length >= 28, all.bad.join(' ') + ' | ' + all.seen.length);
    check('S nothing scrolls sideways', all.wide.length === 0, all.wide.join(' '));
  });
  check('no console errors in any section', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

  await browser.close();
  process.exit(finish('version 24 checks') ? 1 : 0);
})();
