// The checks for version 21: a phone app's chrome (the week strip, the month view, day swipes, the glass tab bar,
// sheets that close on a swipe), sleep, Snap a meal, and restaurants.
// Headless browser, browser-only mode, seeded storage: two profiles with six weeks of history and six weeks of sleep.
// Swipes are real touch input sent through the browser. claude.use("sample") is stubbed as available, null, declined
// and rate limited, with a canned answer for each kind of photo (barcode, label, single, plate, menu, unknown).
// Run: node tests/v21.test.js   (ML_ONLY=D,B runs just those sections)
const { chromium, check, results, T, newPage, val, txt, has, fill, go, finish, swipe, pickDay } = require('./helpers');
const { wkPlan } = require('./helpers'); // version 35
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
  const ciOpen = async () => { if (await page.$('#ciFold')) { await page.click('#ciFold'); await page.waitForSelector('#checkin [data-a="ci-pick"]'); } }; // version 32: with a plan showing, the check-in is one row until tapped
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
  const pick = async c => { await ciOpen(); await page.click('[data-a="ci-pick"][data-v="' + c + '"]'); await page.waitForSelector('#ciPreview'); };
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

  // ---------- D: dates that feel like an app ----------
  await section('D', async () => {
    const d0 = rich(); d0.kv['profiles/tyson/plans/' + THU] = { v: 1, date: THU, plan: 'lift', at: WED + 'T15:00:00Z' }; d0.kv['profiles/tyson/plans/' + SAT] = { v: 1, date: SAT, plan: 'rest', at: WED + 'T15:00:00Z' };
    d0.kv['profiles/tyson/food/' + TUE] = { v: 1, date: TUE, items: [{ id: 'f1', meal: 'd', name: 'Dinner', qty: 1, unit: 'plate', n: [700, 40] }], water: 16 };
    await open({ me: 'tyson', time: NOON, init: local(d0) });
    const dateInputs = () => page.evaluate(() => Array.from(document.querySelectorAll('input[type=date]')).length);
    let di = await dateInputs();
    const st = await page.evaluate(() => { const el = document.getElementById('dayStrip'), cs = getComputedStyle(el.querySelector('.dpill.sel')), fg = getComputedStyle(document.documentElement).getPropertyValue('--fg');
      const probe = document.createElement('i'); probe.style.color = fg; document.body.appendChild(probe); const fgRgb = getComputedStyle(probe).color; probe.remove();
      return { weeks: Array.from(el.querySelectorAll('.wk')).map(w => w.dataset.ws), pills: el.querySelectorAll('.dpill').length, left: el.scrollLeft, w: el.clientWidth, month: document.getElementById('monthLabel').textContent,
        letters: Array.from(el.querySelector('.wk').querySelectorAll('.dl')).map(x => x.textContent).join(''), selBg: cs.backgroundColor, fgRgb, selDate: el.querySelector('.dpill.sel').dataset.date, todayW: getComputedStyle(el.querySelector('.dpill.today b')).fontWeight, otherW: getComputedStyle(el.querySelector('.dpill:not(.today) b')).fontWeight,
        inCard: !!document.querySelector('#today #dayStrip'), under: document.querySelector('#today .today-head').getBoundingClientRect().bottom <= document.getElementById('monthBtn').getBoundingClientRect().top + 1, dots: Array.from(el.querySelectorAll('.dpill')).map(p => [p.dataset.date, p.querySelector('.dot').className.replace('dot', '').trim()]) }; });
    check('D the week strip is in the Today card under its header, with the month and year above it', st.inCard && st.under && st.month === 'December 2026' && st.letters === 'MTWTFSS', JSON.stringify([st.inCard, st.under, st.month, st.letters]));
    check('D it reaches 8 weeks back and 1 week ahead, a week to a page, and opens on this week', st.weeks.length === 10 && st.weeks[0] === '2026-10-12' && st.weeks[9] === '2026-12-14' && st.pills === 70 && Math.abs(st.left - 8 * st.w) <= 1, JSON.stringify([st.weeks, st.left, st.w]));
    check('D today is bold and the selected day is a filled pill', Number(st.todayW) >= 700 && Number(st.otherW) < 700 && st.selBg === st.fgRgb && st.selDate === WED, JSON.stringify([st.todayW, st.otherW, st.selBg, st.fgRgb]));
    // version 34: a past day with nothing logged (from the start date on) is a rest day, with the rest dot
    const logged = new Set(Object.keys(d0.sessions)), rest = new Set(await page.evaluate(() => window.MorningLaps.autoRestDates('tyson')));
    const wrong = st.dots.filter(([d, c]) => ((logged.has(d) || rest.has(d)) !== /\bon\b/.test(c)) || (rest.has(d) && c !== 'on rest') || ((d === THU || d === SAT) !== (c === 'plan')));
    const nRest = st.dots.filter(x => rest.has(x[0])).length;
    check('D the dots match the seed: filled on every logged day, the rest dot on past empty days, a ring on the two planned days, nothing on open days', wrong.length === 0 && nRest > 0 && st.dots.filter(x => /\bon\b/.test(x[1])).length === 30 + nRest, JSON.stringify([nRest, wrong.slice(0, 5)]));
    // swipe the day
    await page.evaluate(() => { window.__keepRecap = true; }); // version 34: yesterday opens on its recap, and the slide is the recap's
    await swipeOn('#today .daybody', 0.8, 30, 0.2, 34);
    const y1 = await page.evaluate(() => ({ d: window.MorningLaps.state.selDate, t: document.getElementById('todayTitle').textContent, pill: !document.getElementById('todayPill').hidden, anim: getComputedStyle(document.querySelector('#today .daybody')).animationName, dur: getComputedStyle(document.querySelector('#today .daybody')).animationDuration }));
    check('D swiping left on Today shows yesterday, sliding the way the finger went in 200 ms', y1.d === TUE && y1.t === 'Yesterday' && y1.anim === 'dayL' && y1.dur === '0.2s', JSON.stringify(y1));
    const glass = await page.$eval('#todayPill', e => { const c = getComputedStyle(e); return [c.backdropFilter || c.webkitBackdropFilter, c.position, e.textContent]; });
    await page.evaluate(() => { window.__keepRecap = false; });
    check('D off today a small glass "Today" pill floats above the bar', y1.pill && /blur\(24px\)/.test(glass[0]) && glass[1] === 'fixed' && glass[2] === 'Today', JSON.stringify(glass));
    await swipeOn('#today .daybody', 0.2, 30, 0.8, 34);
    check('D swiping right comes back to today, and the pill goes', (await sel()) === WED && await page.$eval('#todayPill', e => e.hidden) && (await page.$eval('#today .daybody', e => getComputedStyle(e).animationName)) === 'dayR');
    await swipeOn('#today .daybody', 0.5, 20, 0.58, 260);
    check('D a mostly vertical swipe changes nothing', (await sel()) === WED);
    await page.click('#addBtn'); await page.waitForSelector('#addGrid'); await swipeOn('#ov .ov', 0.8, 60, 0.2, 64);
    check('D no day change while a sheet is open', (await sel()) === WED && (await ovType()) === 'add'); await closeSheet();
    await page.evaluate(() => { const i = document.createElement('input'); i.type = 'text'; i.id = 'tmpField'; document.querySelector('#today .daybody').appendChild(i); i.focus(); });
    await swipeOn('#today .daybody', 0.8, 30, 0.2, 34);
    check('D no day change while a text field has the cursor', (await sel()) === WED); await page.evaluate(() => { const i = document.getElementById('tmpField'); if (i) i.remove(); window.scrollTo(0, 0); }); /* focusing the field scrolled the page (version 25's Today card is taller) */
    await swipeOn('#today .daybody', 0.8, 30, 0.2, 34); await page.click('#todayPill'); await page.waitForFunction(d => window.MorningLaps.state.selDate === d, WED);
    check('D the Today pill returns to today', (await sel()) === WED && await page.$eval('#todayPill', e => e.hidden));
    // swipe the strip: a week at a time
    await swipeOn('#dayStrip', 0.15, 0.5, 0.9, 0.5, 220); await page.waitForTimeout(500);
    const s2 = await page.evaluate(() => { const el = document.getElementById('dayStrip'); return { left: el.scrollLeft, w: el.clientWidth, shown: window.MorningLaps.state.stripWs, sel: window.MorningLaps.state.selDate }; });
    check('D swiping the strip moves one whole week and snaps to it, without changing the day', Math.abs(s2.left - 7 * s2.w) <= 1 && s2.shown === '2026-11-30' && s2.sel === WED, JSON.stringify(s2));
    await page.click('#dayStrip [data-date="2026-12-02"]'); await page.waitForFunction(() => window.MorningLaps.state.selDate === '2026-12-02');
    check('D a tap on a day of that week selects it', (await txt(page, '#todayTitle')) === 'Wed Dec 2' && (await rows()).length === 1);
    await pickDay(page, '2026-10-12');
    check('D the strip reaches the Monday 8 weeks back', (await sel()) === '2026-10-12' && Math.abs(await page.$eval('#dayStrip', e => e.scrollLeft)) <= 1);
    // the month view
    await page.click('#todayPill'); await page.waitForFunction(d => window.MorningLaps.state.selDate === d, WED);
    await page.click('#monthBtn'); await page.waitForSelector('#monthSheet'); di += await dateInputs();
    const m1 = await page.evaluate(() => ({ title: document.getElementById('monthTitle').textContent, days: document.querySelectorAll('#monthGrid .dpill').length, head: Array.from(document.querySelectorAll('.mhead span')).map(s => s.textContent).join(''), lead: Array.from(document.getElementById('monthGrid').children).findIndex(c => c.matches('.dpill')),
      dots: Array.from(document.querySelectorAll('#monthGrid .dpill')).map(p => [p.dataset.date, p.querySelector('.dot').className.replace('dot', '').trim()]), off: Array.from(document.querySelectorAll('#monthGrid .dpill:disabled')).map(p => p.dataset.date) }));
    const mWrong = m1.dots.filter(([d, c]) => ((logged.has(d) || rest.has(d)) !== /\bon\b/.test(c)) || ((d === THU || d === SAT) !== (c === 'plan')));
    check('D the month label opens a month the app draws: December 2026, 31 days from a Tuesday, the same dots', m1.title === 'December 2026' && m1.days === 31 && m1.head === 'MTWTFSS' && m1.lead === 1 && mWrong.length === 0, JSON.stringify([m1.title, m1.days, m1.lead, mWrong.slice(0, 3)]));
    check('D days past next week cannot be picked', m1.off.length === 11 && m1.off[0] === '2026-12-21', JSON.stringify(m1.off.slice(0, 2)));
    await page.click('#monthPrev'); await page.waitForFunction(() => document.getElementById('monthTitle').textContent === 'November 2026');
    await swipeOn('#monthGrid', 0.2, 0.5, 0.8, 0.5); const mo = await txt(page, '#monthTitle'); await swipeOn('#monthGrid', 0.8, 0.5, 0.2, 0.5);
    check('D arrows and swipes move a month at a time', mo === 'October 2026' && (await txt(page, '#monthTitle')) === 'November 2026', mo);
    await page.click('#monthPrev'); await page.click('#monthGrid [data-date="2026-10-28"]'); await page.waitForFunction(() => window.MorningLaps.state.selDate === '2026-10-28' && !window.MorningLaps.state.ov);
    check('D a tap on a day 6 weeks back jumps to it, and the strip follows', (await txt(page, '#todayTitle')) === 'Wed Oct 28' && (await page.evaluate(() => { const el = document.getElementById('dayStrip'); return Math.round(el.scrollLeft / el.clientWidth); })) === 2 && (await rows()).length === 1);
    await pickDay(page, '2026-10-05');
    check('D an older day from the month view gets its own page at the front of the strip', (await page.$$eval('#dayStrip .wk', w => w.map(x => x.dataset.ws)))[0] === '2026-10-05' && (await sel()) === '2026-10-05');
    // a day ahead: only its plan
    await page.click('#todayPill'); await pickDay(page, SAT);
    const fut = await page.evaluate(() => ({ title: document.getElementById('todayTitle').textContent, plan: !!document.getElementById('futureDay'), head: document.querySelector('#futureDay .eyebrow').textContent, add: !!document.getElementById('addBtn'), ci: !!document.getElementById('checkin'), mode: !!document.querySelector('#today .modesw'), sleep: !!document.querySelector('#sleepAsk, #sleepAdd, #sleepLine'), row: !!document.querySelector('#futureDay [data-a="dayplan-open"]') }));
    // version 26: the plan is one row that opens a list sheet, instead of a wall of chips
    await page.click('#futureDay [data-a="dayplan-open"]'); await page.waitForSelector('#planSheet');
    Object.assign(fut, await page.evaluate(() => ({ chips: document.querySelectorAll('#planSheet [data-a="dayplan-set"]').length, on: (document.querySelector('#planSheet [data-a="dayplan-set"].on') || {}).textContent })));
    check('D a day ahead shows only its plan, under "Plan this day": its plan row and list, no Add, no check-in', fut.row && fut.plan && fut.head === 'Plan this day' && !fut.add && !fut.ci && !fut.mode && !fut.sleep && fut.chips === 6 && /Rest/.test(fut.on), JSON.stringify(fut));
    const sBefore = await sessionsRaw();
    await page.click('#planSheet [data-a="dayplan-set"][data-v="cardio"]'); await waitPlan('tyson', SAT, 'cardio'); await closeSheet();
    await page.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'add-open'; b.id = 'sneak'; document.body.appendChild(b); b.click(); b.remove(); });
    check('D planning it saves the plan and nothing else, and logging stays blocked for a day ahead', same(await sessionsRaw(), sBefore) && (await ovType()) === '' && /on the day/.test(await txt(page, '#toast')));
    await go(page, 'fuel');
    const ff = await page.evaluate(() => ({ strip: !!document.querySelector('#fuelDay #dayStrip'), msg: !!document.getElementById('fuelFuture'), add: document.querySelectorAll('[data-a="food-add"], [data-a="water"], [data-file="snap"]').length }));
    check('D Fuel on a day ahead offers nothing to log', ff.strip && ff.msg && ff.add === 0, JSON.stringify(ff));
    await pickDay(page, '2026-12-20'); await swipeOn('#fuelDay .daybody', 0.2, 0.5, 0.8, 0.5);
    check('D the last day of next week is as far ahead as a swipe goes', (await sel()) === '2026-12-20');
    // Fuel: the same strip and the same swipe
    await page.click('#todayPill'); await page.waitForFunction(d => window.MorningLaps.state.selDate === d, WED); di += await dateInputs();
    const fs = await page.evaluate(() => { const el = document.getElementById('dayStrip'); return { mode: el.dataset.mode, weeks: el.querySelectorAll('.wk').length, month: !!document.getElementById('monthBtn'), on: Array.from(el.querySelectorAll('.dpill')).filter(p => /\bon\b/.test(p.querySelector('.dot').className)).map(p => p.dataset.date) }; });
    const fed = Object.keys(d0.kv).filter(k => k.indexOf('profiles/tyson/food/') === 0).map(k => k.slice(-10)).sort();
    check('D Fuel has the same strip, with a dot on each day food was logged', fs.mode === 'fuel' && fs.weeks === 10 && fs.month && same(fs.on.sort(), fed), JSON.stringify([fs.on.length, fed.length]));
    await swipeOn('#fuelDay .daybody', 0.8, 120, 0.2, 120); // version 40: the Meal Preps row moves the day down, so 30% of it lands on the tab bar; swipe on the food itself
    check('D and the same swipe: left on Fuel shows yesterday\'s food', (await sel()) === TUE && /Dinner/.test(await txt(page, '#main')));
    await page.click('#monthBtn'); await page.waitForSelector('#monthSheet'); di += await dateInputs(); await closeSheet();
    await page.click('[data-a="food-add"]'); await page.waitForSelector('#foodQ'); di += await dateInputs(); await closeSheet();
    await go(page, 'train'); await page.click('#todayPill'); await page.click('#addBtn'); await page.waitForSelector('#addGrid'); di += await dateInputs(); await closeSheet();
    check('D there is no <input type="date"> anywhere in Train or Fuel, in the page or in their sheets', di === 0, String(di));
    // History's Edit jumps to that day
    await go(page, 'history'); await page.click('details[data-hdate="2026-11-02"] summary'); await page.click('[data-edit="2026-11-02"]'); await page.waitForSelector('#liftSheet');
    check('D History\'s Edit jumps to that day', (await sel()) === '2026-11-02' && (await page.evaluate(() => window.MorningLaps.state.tab)) === 'train' && /Nov 2/.test(await txt(page, '#liftDate')));
    await ctx.close();
    await open({ me: 'tyson', time: NOON, init: local(d0), reducedMotion: 'reduce' });
    await swipeOn('#today .daybody', 0.8, 30, 0.2, 34);
    check('D with Animations Off the day still changes, with no motion', (await sel()) === TUE && (await page.$eval('#today .daybody', e => getComputedStyle(e).animationName)) === 'none' && (await page.evaluate(() => document.documentElement.dataset.motion)) === 'off');
  });

  // ---------- B: the glass tab bar ----------
  await section('B', async () => {
    // contrast of the bar's text over the worst that can be under it, from the colors the page really uses
    const contrast = () => page.evaluate(() => {
      const rgba = s => { const m = /rgba?\(([^)]+)\)/.exec(s), p = m[1].split(/[,/ ]+/).filter(Boolean).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
      const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }, lum = r => 0.2126 * lin(r[0]) + 0.7152 * lin(r[1]) + 0.0722 * lin(r[2]);
      const over = (t, u) => t.c.map((v, i) => v * t.a + u[i] * (1 - t.a)), ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
      const nav = document.getElementById('tabs'), fill = rgba(getComputedStyle(nav).backgroundColor), bub = rgba(getComputedStyle(nav.querySelector('.tb-bub')).backgroundColor);
      const on = rgba(getComputedStyle(nav.querySelector('a.on')).color).c, off = rgba(getComputedStyle(nav.querySelector('a:not(.on)')).color).c, icon = rgba(getComputedStyle(nav.querySelector('a:not(.on) svg')).stroke).c, pill = rgba(getComputedStyle(document.getElementById('todayPill')).color).c;
      const worst = (ink, withBub) => Math.min.apply(null, [[0, 0, 0], [255, 255, 255], [128, 128, 128]].map(b => { const base = over(fill, b); return ratio(ink, withBub ? over(bub, base) : base); }));
      return { fill: fill.a, inactive: Math.round(worst(off, false) * 100) / 100, icon: Math.round(worst(icon, false) * 100) / 100, active: Math.round(worst(on, true) * 100) / 100, pill: Math.round(worst(pill, false) * 100) / 100, onIsAccentHue: getComputedStyle(nav.querySelector('a.on')).color !== getComputedStyle(nav.querySelector('a:not(.on)')).color };
    });
    await open({ me: 'tyson', time: NOON, init: local(rich()) });
    const g = await page.evaluate(() => { const n = document.getElementById('tabs'), r = n.getBoundingClientRect(), cs = getComputedStyle(n), sp = n.querySelector('a span');
      return { l: r.left, r: innerWidth - r.right, h: r.height, bottom: innerHeight - r.bottom, radius: parseFloat(cs.borderTopLeftRadius), pos: cs.position, bf: cs.backdropFilter || cs.webkitBackdropFilter, bg: cs.backgroundColor, shadow: cs.boxShadow, labels: Array.from(n.querySelectorAll('a span')).map(s => s.textContent), icon: n.querySelector('svg').getBoundingClientRect().width, font: parseFloat(getComputedStyle(sp).fontSize), top: !!document.querySelector('.wrap nav, header nav') }; });
    check('B a floating capsule at the bottom: 14 px in from each side, 64 px tall, fully round, above the bottom edge, and no tabs across the top', g.l === 14 && g.r === 14 && g.h === 64 && g.bottom >= 10 && g.radius >= 32 && g.pos === 'fixed' && !g.top && same(g.labels, ['Train', 'Fuel', 'Coach', 'Compete', 'Me']) /* version 26: Coach is the middle tab */, JSON.stringify(g));
    check('B glass: a see-through fill, blur(24px) saturate(180%), a light top edge, a hairline and a soft shadow', /blur\(24px\)/.test(g.bf) && /saturate\((1\.8|180%)\)/.test(g.bf) && /rgba\(255, 255, 255, 0\.72\)/.test(g.bg) && /inset/.test(g.shadow) && (g.shadow.match(/rgba?\(/g) || []).length >= 3, JSON.stringify([g.bf, g.bg, g.shadow]));
    check('B 24 px line icons with 11 to 12 px labels', g.icon === 24 && g.font >= 11 && g.font <= 12, JSON.stringify([g.icon, g.font]));
    const c1 = await contrast();
    check('B light mode: labels and icons hold 4.5:1 over black, grey or white beneath (inactive ' + c1.inactive + ', active ' + c1.active + ', Today pill ' + c1.pill + ')', c1.inactive >= 4.5 && c1.icon >= 4.5 && c1.active >= 4.5 && c1.pill >= 4.5 && c1.onIsAccentHue, JSON.stringify(c1));
    const seen = [];
    for (const tab of ['train', 'fuel', 'coach', 'compete', 'me']) { await page.click('#tabs a[data-tab="' + tab + '"]'); await page.waitForFunction(t => window.MorningLaps.state.tab === t, tab); await page.waitForTimeout(350);
      seen.push(await page.evaluate(t => { const n = document.getElementById('tabs'), a = n.querySelector('a.on'), b = n.querySelector('.tb-bub').getBoundingClientRect(), ar = a.getBoundingClientRect(); return [t, getComputedStyle(n).visibility, a.dataset.tab, Math.abs(b.left - ar.left) <= 1 && Math.abs(b.right - ar.right) <= 1, a.getAttribute('aria-current')]; }, tab)); }
    check('B the bar shows on all five tabs, with the tinted bubble behind the active one', seen.every(s => s[1] === 'visible' && s[2] === s[0] && s[3] && s[4] === 'page'), JSON.stringify(seen));
    const tr = await page.evaluate(() => { const b = document.querySelector('.tb-bub'), c = getComputedStyle(b); return [c.transitionDuration, c.transitionTimingFunction, c.transitionProperty]; });
    check('B the bubble slides in 250 ms with a plain ease in Subtle', tr[0] === '0.25s' && tr[1] === 'ease' && tr[2] === 'transform', JSON.stringify(tr));
    // each tab keeps its place
    await go(page, 'train'); await page.evaluate(() => scrollTo(0, 260)); await page.waitForTimeout(450); await page.click('#tabs a[data-tab="fuel"]'); await page.waitForFunction(() => window.MorningLaps.state.tab === 'fuel'); const fy0 = await page.evaluate(() => scrollY);
    await page.evaluate(() => scrollTo(0, 180)); await page.waitForTimeout(450); await page.click('#tabs a[data-tab="train"]'); await page.waitForFunction(() => window.MorningLaps.state.tab === 'train'); const ty = await page.evaluate(() => scrollY);
    await page.click('#tabs a[data-tab="fuel"]'); await page.waitForFunction(() => window.MorningLaps.state.tab === 'fuel');
    check('B tab changes keep each tab\'s scroll position', fy0 === 0 && ty === 260 && (await page.evaluate(() => scrollY)) === 180, JSON.stringify([fy0, ty, await page.evaluate(() => scrollY)]));
    // shrink on the way down, labels back on stopping
    await go(page, 'train'); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(450);
    await page.evaluate(() => { document.getElementById('main').insertAdjacentHTML('beforeend', '<div style="height:1400px"></div>'); });
    // measured inside the page, so the timing does not depend on the test harness: two scroll steps down, then a look 200 ms later
    const mini = await page.evaluate(() => new Promise(res => { const n = document.getElementById('tabs'); scrollTo(0, 60); setTimeout(() => { scrollTo(0, 130); setTimeout(() => res([n.classList.contains('mini'), n.getBoundingClientRect().height, getComputedStyle(n.querySelector('a span')).opacity]), 220); }, 50); }));
    await page.waitForTimeout(700);
    const back = await page.evaluate(() => { const n = document.getElementById('tabs'); return [n.classList.contains('mini'), n.getBoundingClientRect().height, getComputedStyle(n.querySelector('a span')).opacity]; });
    // version 33: like iOS, the bar stays small after the scrolling stops (version 21 brought the labels back on stopping)
    check('B scrolling down shrinks the bar to its icons; it stays small after stopping', mini[0] && mini[1] < 56 && Number(mini[2]) < 0.2 && back[0] && back[1] < 56 && Number(back[2]) < 0.2, JSON.stringify([mini, back]));
    // hides for a sheet, the guide and live mode
    await page.evaluate(() => scrollTo(0, 0)); const vis = () => page.evaluate(() => getComputedStyle(document.getElementById('tabs')).visibility);
    await page.click('#addBtn'); await page.waitForSelector('#addGrid'); const v1 = await vis(); await closeSheet();
    await page.click('#addBtn'); await page.click('#addLift'); await page.waitForSelector('#liftSheet'); await page.click('#liftSheet [data-a="guide-open"]'); await page.waitForSelector('#guideSheet'); const v2 = await vis(); await page.click('#guideClose'); await page.click('#liftClose'); await noOv();
    /* version 41: the switch is in the Add sheet */ await page.click('#addBtn'); await page.click('#ov [data-a="mode-set"][data-v="live"]'); await page.waitForSelector('#ov #modeSwitch button[data-v="live"][aria-pressed="true"]'); await page.click('#addRecovery'); await page.waitForFunction(() => !!window.MorningLaps.wmState());
    const v3 = await vis();
    check('B the bar hides while a sheet, the guide or live mode is open', v1 === 'hidden' && v2 === 'hidden' && v3 === 'hidden', JSON.stringify([v1, v2, v3]));
    await ctx.close();
    // nothing sits behind the bar at the end of any tab
    for (const who of ['tyson', 'jacquie']) {
      await open({ me: who, time: NOON, init: local(withSleep(rich())) });
      const res = [];
      for (const tab of ['train', 'program', 'history', 'fuel', 'compete', 'me']) { await go(page, tab); await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(700);
        res.push(await page.evaluate(t => { const m = document.getElementById('main'); let last = m.lastElementChild; while (last && last.lastElementChild && last.getBoundingClientRect().height === 0) last = last.previousElementSibling; const lb = m.getBoundingClientRect().bottom, bar = document.getElementById('tabs').getBoundingClientRect().top; return [t, Math.round(lb), Math.round(bar), lb <= bar]; }, tab)); }
      check('B at 390 × 844 the last thing on every tab is clear of the bar when scrolled to the bottom (' + who + ')', res.every(r => r[3]), JSON.stringify(res));
      await ctx.close();
    }
    await open({ me: 'tyson', time: NOON, init: local(rich()), scheme: 'dark' });
    const c2 = await contrast(), dbg = await page.$eval('#tabs', e => getComputedStyle(e).backgroundColor);
    check('B dark mode: a dark fill, and the same 4.5:1 over anything (inactive ' + c2.inactive + ', active ' + c2.active + ')', /rgba\(28, 28, 30, 0\.8\)/.test(dbg) && c2.inactive >= 4.5 && c2.icon >= 4.5 && c2.active >= 4.5 && c2.pill >= 4.5, JSON.stringify([dbg, c2]));
    await ctx.close();
    for (const hex of ['#FFD400', '#0A2A6B', '#7DF9FF']) { // a yellow, a very dark blue and a pale cyan as the person's own color
      for (const scheme of ['light', 'dark']) { await open({ me: 'tyson', time: NOON, init: local(rich({ tProfile: { skin: { custom: hex } } })), scheme }); const c = await contrast(); check('B a custom color ' + hex + ' in ' + scheme + ' mode still reads at 4.5:1 (active ' + c.active + ')', c.active >= 4.5 && c.inactive >= 4.5 && c.pill >= 4.5, JSON.stringify(c)); await ctx.close(); }
    }
    // where the blur is not there, a solid card
    await open({ me: 'tyson', time: NOON, init: '(function(){var o=CSS.supports.bind(CSS);CSS.supports=function(a,b){return /backdrop-filter/.test(String(a))?false:o.apply(null,arguments);};})();' + local(rich()) });
    const nb = await page.evaluate(() => { const n = getComputedStyle(document.getElementById('tabs')), card = getComputedStyle(document.querySelector('.card')).backgroundColor; return [document.documentElement.classList.contains('noglass'), n.backgroundColor, card, n.backdropFilter || n.webkitBackdropFilter]; });
    check('B without backdrop-filter the bar is a solid card color', nb[0] && nb[1] === nb[2] && nb[3] === 'none', JSON.stringify(nb)); await ctx.close();
    await open({ me: 'tyson', time: NOON, init: '(function(){var o=window.matchMedia.bind(window);window.matchMedia=function(q){var m=o(q);if(/reduced-transparency/.test(q))return {matches:true,media:q,addEventListener:function(){},removeEventListener:function(){},addListener:function(){},removeListener:function(){}};return m;};})();' + local(rich()) });
    const nt = await page.evaluate(() => { const n = getComputedStyle(document.getElementById('tabs')); return [document.documentElement.classList.contains('noglass'), n.backgroundColor === getComputedStyle(document.querySelector('.card')).backgroundColor, getComputedStyle(document.getElementById('todayPill')).backdropFilter]; });
    check('B the same solid fill with "reduce transparency" on, for the bar and the Today pill', nt[0] && nt[1] && nt[2] === 'none', JSON.stringify(nt)); await ctx.close();
    await open({ me: 'tyson', time: NOON, init: local(rich()), reducedMotion: 'reduce' });
    await page.evaluate(() => { document.getElementById('main').insertAdjacentHTML('beforeend', '<div style="height:1400px"></div>'); });
    const off = await page.evaluate(() => new Promise(res => { const n = document.getElementById('tabs'); scrollTo(0, 60); setTimeout(() => { scrollTo(0, 130); setTimeout(() => { const b = getComputedStyle(n.querySelector('.tb-bub')); res([n.classList.contains('mini'), n.getBoundingClientRect().height, b.transitionDuration, b.transitionProperty]); }, 150); }, 50); }));
    check('B with Animations Off there is no shrinking and no sliding', !off[0] && off[1] === 64 && (off[2] === '0s' || off[3] === 'none'), JSON.stringify(off));
    const hd = await page.evaluate(() => { const h = document.getElementById('navbar'), /* version 26: a slim top bar with the avatar, and a large title on the page */ line = document.getElementById('todayLine').getBoundingClientRect(), sn = document.querySelector('#main .subnav'), cs = getComputedStyle(sn); return { h1: document.getElementById('pageTitle').textContent, who: !!h.querySelector('#whoBtn .av'), whoW: h.querySelector('#whoBtn').getBoundingClientRect().width, strip: !!document.querySelector('#main #strip #myScore'), line: line.width <= 1 && line.height <= 1, height: h.getBoundingClientRect().height, seg: cs.display === 'grid' && sn.children.length === 3 && Array.from(sn.children).every(a => Math.abs(a.getBoundingClientRect().width - sn.children[0].getBoundingClientRect().width) < 1), segFirst: !Array.from(document.getElementById('main').children).some(c => c.id === 'today' && c.compareDocumentPosition(sn) & Node.DOCUMENT_POSITION_FOLLOWING) }; });
    check('B the top bar is the avatar, the page has its large title and the score line', hd.h1 === 'Train' && hd.who && hd.whoW <= 48 && hd.strip && hd.line && hd.height <= 80, JSON.stringify(hd));
    check('B Log, Program and History are a segmented control at the top of Train', hd.seg && hd.segFirst, JSON.stringify(hd));
  });

  // ---------- H: sheets and taps ----------
  await section('H', async () => {
    const dh = withSleep(rich()); dh.kv['profiles/tyson/sleep/' + WED] = { v: 1, date: WED, bed: '22:30', wake: '06:00', mins: 450, hours: 7.5, feel: 'ok', src: 'manual', at: WED + 'T11:00:00Z' };
    await open({ me: 'tyson', time: EVENING, init: 'window.__sampleMode="ok";' + local(dh) + STUB });
    const gone = () => page.evaluate(() => !window.MorningLaps.state.ov && !window.MorningLaps.state.guide);
    const down = async root => { const b = await box(root + ' .ov'); await swipe(page, b.x + b.w / 2, b.y + 14, b.x + b.w / 2 + 6, b.y + 14 + Math.max(260, b.h * 0.5), 240); await page.waitForTimeout(350); };
    const openers = [
      ['Add', async () => { await page.click('#addBtn'); await page.waitForSelector('#addGrid'); }],
      ['Something else', async () => { await page.click('#addBtn'); await page.click('#addMore'); await page.waitForSelector('#moreList'); }],
      ['month view', async () => { await page.click('#monthBtn'); await page.waitForSelector('#monthSheet'); }],
      ['night-before list', async () => { await page.click('#nightEdit'); await page.waitForSelector('#nightText'); }],
      ['sleep', async () => { await page.click('#sleepLine'); await page.waitForSelector('#sleepSheet'); }],
      ['profile chooser', async () => { await page.click('#whoBtn'); await page.waitForSelector('[data-a="who-pick"]'); }],
      ['day plan', async () => { await go(page, 'program'); await wkPlan(page, SAT); await page.waitForSelector('#planSheet'); }],
      ['Add food', async () => { await go(page, 'fuel'); await page.click('[data-a="food-add"]'); await page.waitForSelector('#foodQ'); }],
      ['Quick add', async () => { await page.click('[data-a="food-add"]'); await page.click('[data-a="food-quick"]'); await page.waitForSelector('[data-a="quick-save"]'); }],
      ['Describe it', async () => { await page.click('[data-a="food-add"]'); await page.click('[data-a="describe-open"]'); await page.waitForSelector('#descText'); }],
      ['Restaurants', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.waitForSelector('#restAll .fooditem'); }],
      ['a restaurant', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="wendys"]'); await page.waitForSelector('#restSheet .restgroup'); }],
      ['a builder', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="chipotle"]'); await page.click('[data-a="rest-build"][data-i="0"]'); await page.waitForSelector('#buildSheet'); }],
      ['Import from Health', async () => { await page.click('[data-a="health"]'); await page.waitForSelector('#hkText'); }],
    ];
    const res = [];
    for (const [name, fn] of openers) { await fn();
      if (await has(page, '#ov.push')) { // version 26: a drill-in page (restaurant, builder) slides in from the right and has Back at the top left instead of a grab handle
        const id = await page.evaluate(() => document.querySelector('#ov .ov').id), back = await has(page, '#ov.push #ovBack'); await page.click('#ovBack'); await page.waitForTimeout(350); res.push([name + ' (push page, Back)', back, !(await has(page, '#' + id))]); if (await page.evaluate(() => !!window.MorningLaps.state.ov)) await closeSheet(); continue; }
      const grab = await has(page, '#ov .ov > .grab'); await down('#ov'); res.push([name, grab, await gone()]); if (!(await gone())) await closeSheet(); }
    await go(page, 'train'); await page.click('#addBtn'); await page.click('#addLift'); await page.waitForSelector('#liftSheet'); await page.click('#liftSheet [data-a="guide-open"]'); await page.waitForSelector('#guideSheet');
    const gg = await has(page, '#gd .ov > .grab'); await down('#gd'); res.push(['the guide', gg, await page.evaluate(() => !window.MorningLaps.state.guide && !!window.MorningLaps.state.ov)]);
    check('H every bottom sheet has a grab handle and closes with a downward swipe (' + res.length + ' sheets)', res.every(r => r[1] && r[2]), JSON.stringify(res.filter(r => !(r[1] && r[2]))));
    // the lift sheet keeps what was typed
    await fill(page, '#r-squat-0', 9); await fill(page, '#r-squat-1', 8); await blur();
    const lg = await has(page, '#ov .ov > .grab'); await down('#ov');
    const kept = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('ml.drafts') || '{}')['2026-12-09']; return d && d.ex && d.ex.squat ? d.ex.squat.reps.slice(0, 2) : null; });
    await page.click('#today [data-a="lift-open"]'); await page.waitForSelector('#liftSheet');
    check('H a swiped-closed lift sheet keeps the typed sets', lg && same(kept, ['9', '8']) && (await val(page, '#r-squat-0')) === '9' && (await val(page, '#r-squat-1')) === '8', JSON.stringify(kept));
    await page.$eval('#liftSheet .ls-body', e => { e.scrollTop = 200; }); const lb = await box('#liftSheet .ls-body');
    await swipe(page, lb.x + lb.w / 2, lb.y + 60, lb.x + lb.w / 2, lb.y + 520, 240); await page.waitForTimeout(350);
    check('H never while its content is mid-scroll: the lift sheet stays open', (await ovType()) === 'lift');
    await page.click('#liftClose'); await noOv();
    await go(page, 'fuel'); await page.click('[data-a="food-add"]'); await page.waitForSelector('#foodQ'); await page.fill('#foodQ', 'chicken'); await page.waitForSelector('#foodRes .fooditem'); await blur(); await page.waitForFunction(() => window.MorningLaps.restDb.state === 'ready'); await page.waitForTimeout(450);
    await page.$eval('#ov .ov', e => { e.scrollTop = 160; }); const fb = await box('#ov .ov');
    await swipe(page, fb.x + fb.w / 2, fb.y + 300, fb.x + fb.w / 2, fb.y + 760, 240); await page.waitForTimeout(350); const mid = await ovType();
    await page.$eval('#ov .ov', e => { e.scrollTop = 0; }); await swipe(page, fb.x + fb.w / 2, fb.y + 300, fb.x + fb.w / 2, fb.y + 780, 240); await page.waitForTimeout(350);
    check('H Add food: a swipe with the list scrolled down scrolls, and from the top it closes', mid === 'food' && (await ovType()) === '', mid);
    await page.click('[data-a="food-add"]'); await page.waitForSelector('#foodQ'); const ab = await box('#ov .ov');
    await swipe(page, ab.x + ab.w / 2, ab.y + 14, ab.x + ab.w / 2, ab.y + 70, 500); await page.waitForTimeout(350);
    check('H a short, slow drag leaves the sheet open and puts it back', (await ovType()) === 'food' && (await page.$eval('#ov .ov', e => e.style.transform)) === '');
    await swipe(page, ab.x + ab.w / 2, ab.y + 14, ab.x + ab.w / 2, ab.y + 170, 48, 4); await page.waitForTimeout(350); // 156 px, under a quarter of the sheet, but fast
    check('H a quick flick closes it', (await ovType()) === '');
    await page.click('[data-a="food-add"]'); await page.waitForSelector('#foodQ'); await page.mouse.click(195, 8); await noOv();
    check('H a tap on the backdrop still closes', true);
    await go(page, 'train'); await page.$eval('#addBtn', e => e.scrollIntoView({ block: 'center' })); /* version 26: the large title puts it lower, under the tab bar at first */ const bb = await box('#addBtn'); await page.mouse.move(bb.x + bb.w / 2, bb.y + bb.h / 2); await page.mouse.down(); await page.waitForTimeout(160);
    const pr = await page.$eval('#addBtn', e => { const c = getComputedStyle(e); return [c.backgroundImage, c.transform]; });
    await page.mouse.move(2, 2); await page.mouse.up();
    check('H a pressed button changes its background and scales a little', /gradient/.test(pr[0]) && /matrix\(0\.975/.test(pr[1]), JSON.stringify(pr));
    await ctx.close();
    await open({ me: 'tyson', time: EVENING, init: local(dh), reducedMotion: 'reduce' });
    await page.$eval('#addBtn', e => e.scrollIntoView({ block: 'center' })); const b2 = await box('#addBtn'); await page.mouse.move(b2.x + b2.w / 2, b2.y + b2.h / 2); await page.mouse.down(); await page.waitForTimeout(120);
    const p2 = await page.$eval('#addBtn', e => { const c = getComputedStyle(e); return [c.backgroundImage, c.transform]; }); await page.mouse.move(2, 2); await page.mouse.up();
    check('H with Animations Off the press is the background change only', /gradient/.test(p2[0]) && p2[1] === 'none', JSON.stringify(p2));
    await page.click('#addBtn'); await page.waitForSelector('#addGrid'); await down('#ov');
    check('H and a sheet still closes on a swipe, without following the finger', (await ovType()) === '');
  });

  // ---------- Z: sleep ----------
  await section('Z', async () => {
    await open({ me: 'tyson', time: MORNING, init: local(rich()) });
    await watchWrites(page);
    const ask = await page.evaluate(() => ({ q: document.querySelector('#sleepAsk h3').textContent, bed: document.getElementById('sleepBed').textContent, wake: document.getElementById('sleepWake').textContent, total: document.getElementById('sleepTotal').textContent, feels: Array.from(document.querySelectorAll('#sleepAsk [data-a="sleep-feel"]')).map(b => b.textContent), save: !!document.getElementById('sleepSave'), inCard: !!document.querySelector('#today #sleepAsk') }));
    check('Z before noon the Today card asks "How\'d you sleep?", starting from the usual times: 10:30 pm to 6:00 am', ask.inCard && ask.q === 'How\'d you sleep?' && ask.bed === '10:30 pm' && ask.wake === '6:00 am' && ask.total === '7 h 30 m' && same(ask.feels, ['Rough', 'OK', 'Rested']) && ask.save, JSON.stringify(ask));
    await page.click('#sleepAsk [data-a="sleep-step"][data-f="bed"][data-d="15"]'); await page.click('#sleepAsk [data-a="sleep-step"][data-f="wake"][data-d="-15"]');
    check('Z the steppers move in 15-minute steps', (await txt(page, '#sleepBed')) === '10:45 pm' && (await txt(page, '#sleepWake')) === '5:45 am' && (await txt(page, '#sleepTotal')) === '7 h');
    check('Z showing the card and stepping wrote nothing', (await writes(page)).length === 0);
    const sc0 = await scores();
    // exact times in the sheet: 11:05 p.m. to 6:10 a.m.
    await page.click('#sleepAsk .stv'); await page.waitForSelector('#sleepSheet'); await page.fill('#sxBed', '23:05'); await page.fill('#sxWake', '06:10');
    const tot = await txt(page, '#sxTotal'); await page.click('#sleepSheet [data-a="sleep-feel"][data-v="rested"]'); await page.click('#sxSave'); await page.waitForSelector('#sleepLine');
    const doc = await kv(page, 'profiles/tyson/sleep/' + WED);
    check('Z 11:05 p.m. to 6:10 a.m. saves 7 h 5 m, at profiles/<pid>/sleep/<the morning>', tot === '7 h 5 m' && doc && doc.bed === '23:05' && doc.wake === '06:10' && doc.mins === 425 && Math.abs(doc.hours - 7.08) < 0.01 && doc.feel === 'rested' && doc.src === 'manual' && doc.date === WED, JSON.stringify(doc));
    check('Z once saved it is one line: "7 h 5 m · Rested"', /7 h 5 m · Rested/.test(await txt(page, '#sleepLine')) && !(await has(page, '#sleepAsk')), await txt(page, '#sleepLine'));
    check('Z saving sleep changed no score, goal or badge', (await scores()) === sc0 && same(await writes(page), ['ml.kv']), JSON.stringify(await writes(page)));
    await page.click('#sleepLine'); await page.waitForSelector('#sleepSheet'); await page.click('#sleepSheet [data-a="sleep-feel"][data-v="ok"]'); await page.click('#sxSave'); await noOv();
    check('Z tapping the line edits it', (await kv(page, 'profiles/tyson/sleep/' + WED)).feel === 'ok' && /7 h 5 m · OK/.test(await txt(page, '#sleepLine')));
    // a past day, through the week strip
    await pickDay(page, TUE); await page.click('#sleepAdd'); await page.waitForSelector('#sleepSheet'); await page.fill('#sxBed', '00:20'); await page.fill('#sxWake', '06:00'); await page.click('#sxSave'); await noOv();
    const tue = await kv(page, 'profiles/tyson/sleep/' + TUE);
    check('Z a past night is logged through the week strip (12:20 am to 6:00 am is 5 h 40 m)', tue && tue.mins === 340 && /5 h 40 m/.test(await txt(page, '#sleepLine')), JSON.stringify(tue));
    await pickDay(page, SAT); check('Z a day ahead has no sleep to log', !(await has(page, '#sleepAsk, #sleepAdd, #sleepLine')));
    // private: never on the other person's screens, never on Compete
    await page.click('#todayPill'); const mine = [];
    for (const tab of ['history', 'compete', 'me']) { await go(page, tab); mine.push(/5 h 40 m|7 h 5 m/.test(await txt(page, '#main'))); }
    await switchTo(page, 'jacquie'); const hers = [];
    for (const tab of ['train', 'program', 'history', 'fuel', 'compete', 'me']) { await go(page, tab); hers.push(/7 h 5 m|5 h 40 m|Slept/.test(await txt(page, '#main'))); }
    await go(page, 'train'); await pickDay(page, TUE); hers.push(/5 h 40 m/.test(await txt(page, '#main')));
    check('Z sleep never shows on the other profile\'s screens, or on Compete for either', hers.every(x => !x) && mine[1] === false, JSON.stringify([mine, hers]));
    check('Z her Me shows her own goal and her own hint, not his', (await txt(page, '#main')).length > 0 && (await (async () => { await go(page, 'me'); return txt(page, '#sleepGoalHint'); })()).startsWith('Lights out 11:00, up 6:30 = 7.5 h'), await txt(page, '#sleepGoalHint'));
    await ctx.close();
    // the check-in listens
    const d2 = rich(); d2.kv['profiles/tyson/sleep/' + MON2] = { v: 1, date: MON2, bed: '00:20', wake: '06:00', mins: 340, hours: 5.67, feel: 'rough', src: 'manual', at: MON2 + 'T11:00:00Z' };
    await open({ me: 'tyson', time: MON_7AM, init: local(rich()) });
    await ciOpen(); const base = await page.$$eval('#checkin .cic.sug', a => a.map(c => [c.dataset.v, c.querySelector('[data-ci-why]').textContent])); await ctx.close();
    await open({ me: 'tyson', time: MON_7AM, init: local(d2) });
    await ciOpen(); const short = await page.$$eval('#checkin .cic.sug', a => a.map(c => [c.dataset.v, c.querySelector('[data-ci-why]').textContent, c.querySelector('.chip').textContent]));
    check('Z after 5 h 40 m the check-in starts on Express, not the full lift, and says "Slept 5 h 40 m"', same(base.map(b => b[0]), ['strong']) && short.length === 1 && short[0][0] === 'short' && /^Slept 5 h 40 m/.test(short[0][1]) && short[0][2] === 'Suggested', JSON.stringify([base, short]));
    await pick('strong'); check('Z the person\'s own choice still wins: the full lift can be picked', /Push|Full Body/.test(await txt(page, '#ciTitle')), await txt(page, '#ciTitle'));
    await ctx.close();
    const d3 = rich(); d3.kv['profiles/jacquie/sleep/' + MON2] = { v: 1, date: MON2, bed: '01:00', wake: '06:30', mins: 330, hours: 5.5, feel: 'rough', src: 'manual', at: MON2 + 'T11:00:00Z' };
    d3.kv['profiles/tyson/plans/' + MON2] = { v: 1, date: MON2, plan: 'lift', at: SUN + 'T23:00:00Z' }; d3.kv['profiles/tyson/sleep/' + MON2] = d2.kv['profiles/tyson/sleep/' + MON2];
    await open({ me: 'jacquie', time: MON_7AM, init: local(d3) });
    await ciOpen(); const js = await page.$$eval('#checkin .cic.sug', a => a.map(c => [c.dataset.v, c.querySelector('[data-ci-why]').textContent]));
    await ciOpen(); await switchTo(page, 'tyson'); if (await page.$('#ciFold')) await page.click('#ciFold'); /* version 32: with a plan showing, the check-in is one row until tapped */ const ts = await page.$$eval('#checkin .cic.sug', a => a.map(c => [c.dataset.v, c.querySelector('[data-ci-why]').textContent, c.querySelector('.chip').textContent]));
    check('Z pick-your-own steps down to easy and short; a lift planned last night also yields to a short night', js[0][0] !== 'good' && /^Slept 5 h 30 m/.test(js[0][1]) && ts[0][0] === 'short' && /^Slept 5 h 40 m/.test(ts[0][1]), JSON.stringify([js, ts]));
    await ctx.close();
    // goal, hint, the night line
    await open({ me: 'tyson', time: EVENING, init: local(rich()) });
    const night = await txt(page, '#tmrMorning'); await go(page, 'me');
    const g0 = [await txt(page, '#sleepGoalVal'), await txt(page, '#sleepGoalHint')];
    check('Z the sleep goal is on Me, 7.5 hours to start, with "Lights out 10:30, up 6:00 = 7.5 h"', g0[0] === '7.5 h' && g0[1].startsWith('Lights out 10:30, up 6:00 = 7.5 h'), JSON.stringify(g0));
    check('Z the Tomorrow section\'s night line uses the goal: "lights out by 10:30 for 7.5 h"', /lights out by 10:30 for 7\.5 h$/.test(night), night);
    await page.click('[data-a="sleepgoal"][data-d="0.25"]'); await page.waitForFunction(() => document.getElementById('sleepGoalVal').textContent === '7.75 h'); await page.click('[data-a="sleepgoal"][data-d="0.25"]'); await page.waitForFunction(() => document.getElementById('sleepGoalVal').textContent === '8 h');
    await go(page, 'train');
    check('Z a goal of 8 hours moves lights out to 10:00', /lights out by 10:00 for 8 h$/.test(await txt(page, '#tmrMorning')) && (await kv(page, 'profiles/tyson')).sleepGoal === 8, await txt(page, '#tmrMorning'));
    await ctx.close();
    // Apple Health
    const d4 = rich(); d4.kv['profiles/tyson/sleep/' + TUE] = { v: 1, date: TUE, bed: '23:00', wake: '06:05', mins: 425, hours: 7.08, feel: 'ok', src: 'manual', at: TUE + 'T11:00:00Z' };
    await open({ me: 'tyson', time: NOON, init: local(d4) });
    const parsed = await page.evaluate(() => ['6h 30m', '7.2', '7h 12m', '7:12', '432 min', '7 hr 12 min', '0:45\n1:30\n4:00'].map(x => window.MorningLaps.parseHealthPaste('sleep: ' + x).vals.sleep));
    check('Z the parser reads hours ("7.2"), hours and minutes ("7h 12m", "7:12") and several samples added up', same(parsed, [390, 432, 432, 432, 432, 432, 375]), JSON.stringify(parsed));
    await page.click('#today [data-a="health"], #addBtn'); if (await has(page, '#addGrid')) await page.click('[data-a="health"]'); await page.waitForSelector('#hkText');
    await page.fill('#hkText', 'date: ' + WED + '\nsleep: 6h 30m'); await page.waitForSelector('#hkPreview .hkrow');
    const row1 = await page.$eval('#hkPreview .hkrow', r => [r.querySelector('b').textContent, !!r.querySelector('.tick.on')]);
    await page.click('#hkGo'); await noOv();
    const hk = await kv(page, 'profiles/tyson/sleep/' + WED);
    check('Z a Health paste of "sleep: 6h 30m" fills 6.5 hours for that morning', same(row1, ['Sleep: 6 h 30 m', true]) && hk && hk.mins === 390 && hk.hours === 6.5 && hk.src === 'health' && /6 h 30 m/.test(await txt(page, '#sleepLine')), JSON.stringify([row1, hk]));
    await page.click('#addBtn'); await page.click('[data-a="health"]'); await page.waitForSelector('#hkText'); await page.fill('#hkText', 'date: ' + TUE + '\nsleep: 6h 30m'); await page.waitForSelector('#hkPreview .hkrow');
    const row2 = await page.$eval('#hkPreview .hkrow', r => [r.querySelector('.tiny').textContent, !!r.querySelector('.tick.on'), !!r.querySelector('button.tick')]), goOff = await page.$eval('#hkGo', b => b.disabled);
    check('Z over an entry made by hand it asks first: the row starts unticked and nothing can be imported', /You logged 7 h 5 m by hand\. Tick this to replace it\./.test(row2[0]) && !row2[1] && row2[2] && goOff && (await kv(page, 'profiles/tyson/sleep/' + TUE)).mins === 425, JSON.stringify([row2, goOff]));
    await page.click('#hkPreview button.tick'); await page.click('#hkGo'); await noOv();
    check('Z ticked, it replaces the manual entry', (await kv(page, 'profiles/tyson/sleep/' + TUE)).mins === 390 && (await kv(page, 'profiles/tyson/sleep/' + TUE)).src === 'health');
    await ctx.close();
    // History, patterns, the badge
    const d5 = withSleep(rich()); [0, 1].forEach(n => { const d = plus('2026-12-07', n); d5.kv['profiles/tyson/sleep/' + d] = { v: 1, date: d, bed: '22:30', wake: '06:00', mins: 450, hours: 7.5, feel: 'ok', src: 'manual', at: d + 'T11:00:00Z' }; });
    await open({ me: 'tyson', time: NOON, init: local(d5) }); await watchWrites(page);
    await go(page, 'history'); await page.click('details[data-hdate="2026-12-04"] summary');
    const hrow = await txt(page, '[data-hsleep="2026-12-04"]'), rowsN = await page.$$eval('[data-hsleep]', a => a.length);
    check('Z History has a sleep row on each day with a night logged', /Slept 7 h 30 m · Rested · 10:30 pm to 6:00 am/.test(hrow) && rowsN === 30, hrow + ' | ' + rowsN);
    const pats = await page.$$eval('#patternList li', a => a.map(l => [l.dataset.pat, l.textContent]));
    const two = pats.find(p => p[0] === 'sleep2w'), fx = pats.find(p => p[0] === 'sleepfx');
    // last 14 days (Nov 26 to Dec 9): Thu Nov 26 380, Fri 450, then Mon to Fri 450 380 450 380 450, then Dec 7 and 8 at 450: 9 nights, 3,840 min
    check('Z the patterns card has a 2-week sleep line that matches the seed: 7 h 7 m over 9 nights, goal met 6 times', !!two && /7 h 7 m a night over 9 nights logged\. Goal of 7\.5 h met 6 times\./.test(two[1]), JSON.stringify(two));
    // 32 past nights: 20 of 450 (18 seeded lift mornings and Dec 7 and 8), 12 of 380; lifts followed 17 of the 20 long nights (Oct 30 was a treadmill day; Dec 7 and 8 have nothing) and none of the 12 short ones
    check('Z with 4 weeks of nights one pattern line the logs support: "You lift more after 7+ hours: 17 of 20 mornings, against 0 of 12 after less."', !!fx && fx[1] === 'You lift more after 7+ hours: 17 of 20 mornings, against 0 of 12 after less.', JSON.stringify(fx));
    await go(page, 'me');
    const badge = await page.evaluate(() => window.MorningLaps.badgesFor('tyson').find(b => b.id === 'rested'));
    check('Z no Well Rested badge at 3 goal nights in a week', badge && !badge.earned && badge.name === 'Well Rested' && /5 nights in one week/.test(badge.desc), JSON.stringify(badge));
    check('Z showing History, the patterns and Me wrote nothing', (await writes(page)).length === 0, JSON.stringify(await writes(page)));
    await ctx.close();
    const d6 = withSleep(rich()); [1, 3].forEach(n => { const d = plus('2026-11-30', n); d6.kv['profiles/tyson/sleep/' + d].mins = 450; d6.kv['profiles/tyson/sleep/' + d].bed = '22:30'; });
    await open({ me: 'tyson', time: NOON, init: local(d6) });
    const b2 = await page.evaluate(() => { const M = window.MorningLaps; return [M.badgesFor('tyson').find(b => b.id === 'rested').earned, M.badgesFor('jacquie').find(b => b.id === 'rested').earned]; });
    await go(page, 'compete'); const comp = await txt(page, '#main');
    check('Z five goal nights in one week earns Well Rested, and it stays off Compete', b2[0] === true && !/Well Rested|😴/.test(comp), JSON.stringify(b2));
    await ctx.close();
    await open({ me: 'tyson', time: NOON, init: local(rich()) });
    check('Z after noon the question is gone; a quiet "Add last night\'s sleep" stays', !(await has(page, '#sleepAsk')) && (await txt(page, '#sleepAdd')) === 'Add last night\'s sleep');
    await go(page, 'history'); check('Z with no sleep logged the patterns card has no sleep line', !(await has(page, '[data-pat="sleep2w"], [data-pat="sleepfx"]')));
  });

  // ---------- N: Snap a meal ----------
  await section('N', async () => {
    const PLATE = { kind: 'plate', items: [{ name: 'Grilled chicken breast', portion: 'about 5 oz', calories: 230, protein_g: 43, carbs_g: 0, fat_g: 5 }, { name: 'White rice', portion: '1 cup', calories: 205, protein_g: 4.3, carbs_g: 44.5, fat_g: 0.4 }] };
    const LABEL = { name: 'Protein Bar', serving: '1 bar (60 g)', calories: 210, protein_g: 20, carbs_g: 23, fat_g: 7, fiber_g: 3, sugars_g: 6, sat_fat_g: 2.5, sodium_mg: 180 };
    const MENU = { restaurant: 'Bazbeaux Pizza', items: [{ name: 'Margherita', portion: '2 slices', calories: 520, protein_g: 22, carbs_g: 60, fat_g: 20 }, { name: 'Quattro Formaggio', portion: '2 slices', calories: 640, protein_g: 28, carbs_g: 58, fat_g: 32 }, { name: 'Greek Salad', portion: '1 bowl', calories: 310, protein_g: 9, carbs_g: 14, fat_g: 24 }] };
    const dn = rich(); dn.kv['foods/chili1'] = { name: 'Canned chili', serving: '1 cup', n: [260, 17, 9, 28, 7, 5, 3.5, 0, 35, 890, null, null, null, null], barcode: '0012345678905', createdBy: 'tyson' };
    const pre = k => 'window.__sampleMode="ok";window.__snapReply=' + JSON.stringify(k) + ';window.__labelReply=' + JSON.stringify(LABEL) + ';window.__menuReply=' + JSON.stringify(MENU) + ';window.__mealReply=' + JSON.stringify(PLATE.items) + ';';
    const snapAt = (reply, time) => open({ me: 'tyson', time: time || NOON, init: pre(reply) + local(dn) + STUB });
    const snap = async (ph, selr) => { await page.setInputFiles(selr || '#fuelSnap #snapFile', ph); };
    await snapAt({ kind: 'single', food: 'banana', portion: '1 medium' }); await go(page, 'fuel'); await watchWrites(page);
    const btn = await page.evaluate(() => { const i = document.querySelector('#fuelSnap input'), l = i.closest('label'), first = document.querySelector('#fuelDay .card'); return { type: i.type, accept: i.accept, capture: i.getAttribute('capture'), text: l.textContent.trim(), top: first.contains(l), w: l.getBoundingClientRect().width, covers: i.getBoundingClientRect().width >= l.getBoundingClientRect().width - 2 }; });
    check('N "Snap a meal" is at the top of Fuel: a file input with accept="image/*" and capture="environment", so the camera opens on the tap', btn.type === 'file' && btn.accept === 'image/*' && btn.capture === 'environment' && /Snap a meal/i.test(btn.text) /* version 26: Title Case on buttons */ && btn.top && btn.covers && btn.w > 150, JSON.stringify(btn));
    await page.click('[data-a="food-add"][data-meal="d"]'); await page.waitForSelector('#foodQ');
    const inSheet = await page.evaluate(() => { const i = document.querySelector('#foodSnap input'), kids = Array.from(document.querySelector('#ov .ov').children).filter(c => !c.classList.contains('grab')); return [!!i && i.getAttribute('capture'), kids.indexOf(document.getElementById('foodSnap')), kids.indexOf(document.getElementById('foodQ').parentNode)]; });
    check('N and at the top of Add food, above the search', inSheet[0] === 'environment' && inSheet[1] === 1 && inSheet[2] > inSheet[1], JSON.stringify(inSheet)); await closeSheet();
    // one whole food: the numbers are the USDA's
    await snap(PH.plain); await page.waitForSelector('#snapMatch');
    const ban = await page.evaluate(() => { const M = window.MorningLaps, o = M.state.ov, usda = M.searchFoods('banana', 12).filter(f => !f.customId)[0]; return { type: o.type, name: o.food.name, src: o.food.src, usda: usda.name, per100: same2(o.food.per100, usda.per100), portion: o.food.portions[Number(o.pi)].label, n: document.querySelector('#factsBox .cal b').textContent, meal: o.meal, asked: window.__asked.length, img: window.__asked[0].images[0], prompt: /First decide what the photo shows/.test(window.__asked[0].input) };
      function same2(a, b) { return JSON.stringify(a) === JSON.stringify(b); } });
    check('N a banana photo maps to the USDA banana, with its portions and real numbers', ban.type === 'fooditem' && /^Banana/.test(ban.name) && ban.name === ban.usda && ban.per100 && /banana|medium/.test(ban.portion) && Number(ban.n) > 80 && Number(ban.n) < 130 && /SR Legacy|FNDDS/.test(ban.src), JSON.stringify(ban));
    check('N one prompt was sent with the photo shrunk to 1600 px, and the meal was picked by the clock (noon: lunch)', ban.asked === 1 && ban.prompt && Math.max(ban.img.w, ban.img.h) === 1600 && ban.img.type === 'image/jpeg' && ban.meal === 'l', JSON.stringify([ban.asked, ban.img, ban.meal]));
    check('N nothing is saved until Add is tapped', (await writes(page)).length === 0);
    await page.click('#foodAdd'); await noOv(); const day1 = await fuelOf('tyson', WED);
    check('N logged, it is a USDA item with no "est." tag', day1.items.length === 1 && /^Banana/.test(day1.items[0].name) && day1.items[0].src !== 'Estimate' && day1.items[0].meal === 'l' && !(await has(page, '#main .chip.est')), JSON.stringify(day1.items[0]));
    await ctx.close();
    // a plate
    await snapAt(PLATE, T(WED + 'T23:30:00Z')); await go(page, 'fuel'); await snap(PH.plain); await page.waitForSelector('#descList');
    const pl = await page.evaluate(() => ({ type: window.MorningLaps.state.ov.type, meal: window.MorningLaps.state.ov.meal, rows: document.querySelectorAll('#descList .estrow').length, port: Array.from(document.querySelectorAll('#descList .estrow:first-child .portx button')).map(b => b.textContent + (b.classList.contains('on') ? '*' : '')), note: document.getElementById('plateNote').textContent, seg: !!document.querySelector('#ov .seg [data-a="ov-meal"]'), inputs: document.querySelectorAll('#descList input[type=number]').length }));
    check('N a plate photo returns editable items with ½×, 1×, 1.5× and 2× on each, and the meal switch (6:30 p.m.: dinner)', pl.type === 'describe' && pl.meal === 'd' && pl.rows === 2 && same(pl.port, ['½×', '1×*', '1.5×', '2×']) && pl.seg && pl.inputs === 8, JSON.stringify(pl));
    check('N with the line about what photos cannot see', pl.note === 'Photos can\'t see oil, butter or sauces, and portions are hard to judge. Shoot the whole plate from a slight angle with a fork in the shot.', pl.note);
    await page.click('[data-a="est-mult"][data-i="0"][data-v="0.5"]');
    const half = await page.$$eval('#descList .estrow:first-child input[type=number]', a => a.map(i => i.value));
    await page.click('[data-a="est-mult"][data-i="0"][data-v="2"]'); const dbl = await page.$$eval('#descList .estrow:first-child input[type=number]', a => a.map(i => i.value));
    check('N ½× halves every number of the row and 2× doubles it', same(half, ['115', '21.5', '0', '2.5']) && same(dbl, ['460', '86', '0', '10']), JSON.stringify([half, dbl]));
    await page.fill('#descList .estrow:nth-child(2) [data-dk="kcal"]', '240'); await page.click('#descLog'); await noOv();
    const day2 = await fuelOf('tyson', WED);
    check('N editing works as in Describe it, and what is logged is tagged "est." wherever it is listed', day2.items.length === 2 && day2.items[0].n[0] === 460 && day2.items[1].n[0] === 240 && day2.items.every(i => i.src === 'Estimate' && i.meal === 'd') && (await page.$$eval('#main .fooditem .chip.est', a => a.length)) === 2, JSON.stringify(day2.items.map(i => [i.name, i.n[0], i.src])));
    await ctx.close();
    // a barcode and a label go to the exact flows
    await snapAt({ kind: 'barcode' }); await go(page, 'fuel'); await snap(PH.upca); await page.waitForFunction(() => window.MorningLaps.state.ov && window.MorningLaps.state.ov.type === 'fooditem', null, { timeout: 30000 });
    const bc = await page.evaluate(() => ({ name: window.MorningLaps.state.ov.food.name, src: window.MorningLaps.state.ov.food.src, asked: window.__asked.length }));
    check('N a barcode photo goes to the barcode flow with the same photo: the saved product opens, exact', bc.name === 'Canned chili' && bc.src === 'Yours' && bc.asked === 1, JSON.stringify(bc)); await closeSheet();
    await snap(PH.ean13); await page.waitForSelector('#scanMiss', { timeout: 30000 });
    check('N an unknown barcode lands on "New product", ready for the label', (await page.evaluate(() => window.MorningLaps.state.ov.code)) === '4006381333931' && /New product/.test(await txt(page, '#scanMiss')));
    await ctx.close();
    await snapAt({ kind: 'label' }); await go(page, 'fuel'); await snap(PH.plain); await page.waitForFunction(() => window.MorningLaps.state.ov && window.MorningLaps.state.ov.type === 'custom');
    const lab = await page.evaluate(() => { const o = window.MorningLaps.state.ov; return { name: o.name, serving: o.serving, kcal: o.kcal, p: o.p, na: o.na, fromLabel: o.fromLabel, asked: window.__asked.map(a => /Nutrition Facts/.test(a.input)) }; });
    check('N a label photo goes to the Nutrition Facts flow: the form is filled with what is printed', lab.name === 'Protein Bar' && lab.serving === '1 bar (60 g)' && lab.kcal === '210' && lab.p === '20' && lab.na === '180' && lab.fromLabel && same(lab.asked, [false, true]), JSON.stringify(lab));
    await ctx.close();
    await snapAt({ kind: 'menu' }); await go(page, 'fuel'); await snap(PH.plain); await page.waitForSelector('#restAddList');
    const mn = await page.evaluate(() => ({ type: window.MorningLaps.state.ov.type, mode: window.MorningLaps.state.ov.mode, rows: document.querySelectorAll('#restAddList .estrow').length, name: document.getElementById('restAddName').value }));
    check('N a menu photo goes to the menu reader', mn.type === 'restadd' && mn.mode === 'menu' && mn.rows === 3 && mn.name === 'Bazbeaux Pizza', JSON.stringify(mn));
    await ctx.close();
    await snapAt({ kind: 'unknown' }); await go(page, 'fuel'); await snap(PH.plain); await page.waitForSelector('#snapMsg');
    const un = await page.evaluate(() => [document.getElementById('snapMsg').textContent, !!document.getElementById('snapDescribe'), !!document.getElementById('snapSearch')]);
    await page.click('#snapDescribe'); await page.waitForSelector('#descText');
    check('N "unknown" says so and offers Describe it (and search)', /Couldn't tell what that photo shows/.test(un[0]) && un[1] && un[2] && (await ovType()) === 'describe', JSON.stringify(un));
    await ctx.close();
    // not available, declined, rate limited
    await open({ me: 'tyson', time: NOON, init: 'window.__sampleMode="null";' + local(dn) + STUB }); await go(page, 'fuel'); await page.waitForTimeout(400);
    const nul = [await has(page, '[data-file="snap"]')]; await page.click('[data-a="food-add"]'); await page.waitForSelector('#foodQ'); nul.push(await has(page, '[data-file="snap"]'));
    check('N with sample null the button is hidden, on Fuel and in Add food', same(nul, [false, false]), JSON.stringify(nul)); await ctx.close();
    await open({ me: 'tyson', time: NOON, init: 'window.__sampleMode="ok";window.__noImages=true;' + local(dn) + STUB }); await go(page, 'fuel'); await page.waitForTimeout(400);
    check('N with images unavailable the button is hidden too', !(await has(page, '[data-file="snap"]'))); await ctx.close();
    await open({ me: 'tyson', time: NOON, init: 'window.__sampleMode="ok";' + local(dn) + STUB }); await go(page, 'fuel'); await page.waitForSelector('#fuelSnap');
    await page.evaluate(() => { window.__sampleMode = 'rate'; }); await snap(PH.plain); await page.waitForSelector('#snapMsg');
    const rate = await page.evaluate(() => [document.getElementById('snapMsg').textContent, !!document.getElementById('snapDescribe'), !!document.getElementById('snapSearch')]);
    check('N rate limited: it says Claude is busy and offers Describe it and search', /busy right now/.test(rate[0]) && rate[1] && rate[2], JSON.stringify(rate));
    await page.click('#snapSearch'); await page.waitForSelector('#foodQ'); await closeSheet();
    await page.evaluate(() => { window.__sampleMode = 'declined'; }); await snap(PH.plain); await page.waitForSelector('#snapMsg');
    const dec = await page.evaluate(() => [document.getElementById('snapMsg').textContent, !!document.getElementById('snapSearch'), !!document.querySelector('#snapNext [data-file="snap"]')]);
    await closeSheet();
    check('N declined: it says Claude is not available here, offers search, and the button goes away', /not available here/.test(dec[0]) && dec[1] && !dec[2] && !(await has(page, '#fuelSnap input')), JSON.stringify(dec));
    check('N no food was logged by any of the refusals', !(await fuelOf('tyson', WED)));
  });

  // ---------- R: restaurants ----------
  await section('R', async () => {
    const fs = require('fs'), RJ = JSON.parse(fs.readFileSync(require('path').join(__dirname, '..', 'restaurants.json'), 'utf8')), chain = id => RJ.chains.find(c => c.id === id);
    const WANT = ['mcdonalds', 'chickfila', 'tacobell', 'wendys', 'burgerking', 'subway', 'jerseymikes', 'jimmyjohns', 'firehousesubs', 'pennstation', 'chipotle', 'qdoba', 'panera', 'fiveguys', 'culvers', 'steaknshake', 'portillos', 'raisingcanes', 'popeyes', 'kfc', 'wingstop', 'pandaexpress', 'arbys', 'sonic', 'dairyqueen', 'dominos', 'pizzahut', 'papajohns', 'noodles', 'starbucks', 'dunkin'];
    const okChain = c => /^https:\/\//.test(c.source) && /^20\d\d-(0[1-9]|1[0-2])$/.test(c.asOf) && c.groups.length > 0 && c.groups.every(g => g.items.every(it => (it.v || [it]).every(v => [v.k, v.p, v.c, v.f].every(x => typeof x === 'number' && x >= 0))));
    const have = RJ.chains.filter(c => WANT.includes(c.id) && okChain(c)).map(c => c.id), left = WANT.filter(id => !have.includes(id));
    check('R restaurants.json ships ' + have.length + ' of the 31 listed chains, each with numbers, a source link and an "as of" date (left out: ' + left.join(', ') + ')', have.length >= 25 && RJ.chains.length === have.length && !/nutritionix|fastfoodnutrition|fatsecret/.test(RJ.chains.map(c => c.source).join(' ')), JSON.stringify(left));
    const reqs = [];
    const dr = rich(); dr.kv['profiles/jacquie/food/' + TUE] = { v: 1, date: TUE, items: [{ id: 'j1', meal: 'l', name: 'Wisconsin Cheese Curds, Medium', qty: 1, unit: '1 serving', src: 'Official', rest: 'culvers', restName: 'Culver\'s', n: [490, 21, 24, 46] }], water: 0 };
    dr.kv['profiles/tyson'].restFavs = ['wendys'];
    await open({ me: 'tyson', time: NOON, init: 'window.__sampleMode="ok";window.__menuReply=' + JSON.stringify({ restaurant: 'Bazbeaux Pizza', items: [{ name: 'Margherita', portion: '2 slices', calories: 520, protein_g: 22, carbs_g: 60, fat_g: 20 }, { name: 'Quattro Formaggio', portion: '2 slices', calories: 640, protein_g: 28, carbs_g: 58, fat_g: 32 }, { name: 'Greek Salad', portion: '1 bowl', calories: 310, protein_g: 9, carbs_g: 14, fat_g: 24 }] }) + ';window.__mealReply=' + JSON.stringify([{ name: 'Pad Thai', portion: '1 plate', calories: 780, protein_g: 28, carbs_g: 98, fat_g: 30 }]) + ';' + local(dr) + STUB });
    page.on('request', r => { if (/restaurants\.json|foods\.json/.test(r.url())) reqs.push(r.url().split('/').pop()); });
    await page.reload(); await settled(page); await go(page, 'fuel'); await go(page, 'compete'); await go(page, 'me'); await go(page, 'train'); await go(page, 'fuel'); await page.waitForTimeout(400);
    const early = reqs.slice(), st0 = await page.evaluate(() => window.MorningLaps.restDb.state);
    await page.click('[data-a="food-add"][data-meal="l"]'); await page.waitForSelector('#foodQ'); await page.waitForFunction(() => window.MorningLaps.restDb.state === 'ready');
    check('R restaurants.json is not fetched on opening the app or any tab: only when Add food (search) or Restaurants opens, like foods.json', early.length === 0 && st0 === 'idle' && same(reqs.slice().sort(), ['foods.json', 'restaurants.json']), JSON.stringify([early, reqs]));
    // search
    const find = async q => { await page.fill('#foodQ', q); await page.waitForTimeout(250); return page.evaluate(() => ({ rest: Array.from(document.querySelectorAll('#foodRestHits .fooditem')).map(b => [b.querySelector('.fn').firstChild.textContent.trim(), b.querySelector('.chip.rest').textContent]), first: (document.querySelector('#foodRes .fooditem .fn') || {}).textContent })); };
    const curds = await find('cheese curds'), whop = await find('whopper'), mac = await find('big mac'), nana = await find('banana');
    check('R the food search finds "cheese curds" with the restaurant names', curds.rest.some(r => /Cheese Curds/.test(r[0]) && r[1] === 'Culver\'s') && curds.rest.length >= 2, JSON.stringify(curds.rest));
    check('R and "Whopper", labeled Burger King', whop.rest.length > 0 && whop.rest[0][1] === 'Burger King' && /Whopper/.test(whop.rest[0][0]), JSON.stringify(whop.rest));
    check('R "Big Mac" finds nothing from a restaurant: McDonald\'s is one of the chains left out of restaurants.json', !chain('mcdonalds') && !mac.rest.some(r => /Big Mac/i.test(r[0])), JSON.stringify(mac.rest));
    check('R a plain food still comes first: "banana" starts with the USDA banana, restaurant items after', /^Banana/.test(nana.first) && nana.rest.length > 0, JSON.stringify(nana));
    // the list
    await page.click('#foodRests'); await page.waitForSelector('#restAll .fooditem');
    const lst = await page.evaluate(() => ({ heads: Array.from(document.querySelectorAll('#restList .eyebrow')).map(e => e.textContent), recent: Array.from(document.querySelectorAll('#restRecent .fn')).map(e => e.textContent), favs: Array.from(document.querySelectorAll('#restFavs .fn')).map(e => e.textContent), all: Array.from(document.querySelectorAll('#restAll .fn')).map(e => e.textContent), sub: document.querySelector('#restAll .fq').textContent }));
    check('R "Restaurants" sits next to the search and lists favorites first, then places either of us logged from, then everything A to Z', same(lst.heads, ['Favorites', 'Recent', 'All, A to Z']) && same(lst.recent, ['Culver\'s']) && same(lst.favs, ['Wendy\'s']) && lst.all.length === have.length && same(lst.all, lst.all.slice().sort((a, b) => a.localeCompare(b))) && /^Official nutrition · as of /.test(lst.sub), JSON.stringify([lst.heads, lst.recent, lst.favs, lst.all.length]));
    await page.fill('#restQ', 'chi'); await page.waitForTimeout(150); const f1 = await page.evaluate(() => [Array.from(document.querySelectorAll('#restPlaces .fn')).map(e => e.textContent), document.querySelectorAll('#restHits .fooditem').length]);
    await page.fill('#restQ', 'frosty'); await page.waitForTimeout(150); const f2 = await page.evaluate(() => [document.querySelectorAll('#restPlaces .fooditem').length, Array.from(document.querySelectorAll('#restHits .fooditem .chip.rest')).map(e => e.textContent)]);
    check('R the search box filters restaurants and menu items', f1[0].includes('Chipotle') && f1[0].includes('Chick-fil-A') && f2[0] === 0 && f2[1].length > 0 && f2[1].every(x => x === 'Wendy\'s'), JSON.stringify([f1, f2]));
    // a chain page and an official item
    await page.fill('#restQ', ''); await page.waitForTimeout(150); await page.click('#restAll [data-a="place-open"][data-id="starbucks"]'); await page.waitForSelector('#restSheet .restgroup');
    const sb = chain('starbucks'), sbPage = await page.evaluate(() => ({ src: document.getElementById('restSource').textContent, link: document.querySelector('#restSource a').href, groups: Array.from(document.querySelectorAll('.restgroup > summary')).map(s => s.firstChild.textContent.trim()), note: (document.getElementById('restNote') || {}).textContent }));
    check('R a restaurant shows "Official nutrition · Starbucks · as of ' + sb.asOf + '" with its source, and its menu in the chain\'s own groups', sbPage.src.startsWith('Official nutrition · Starbucks · as of Nov 2026') && sbPage.link === sb.source && same(sbPage.groups, sb.groups.map(g => g.name)), JSON.stringify(sbPage));
    const gi = sb.groups.findIndex(g => g.items.some(i => i.n === 'Caffè Latte')), ii = sb.groups[gi].items.findIndex(i => i.n === 'Caffè Latte'), latte = sb.groups[gi].items[ii], gr = latte.v.find(v => v.s === 'Grande');
    await page.$eval('.restgroup[data-dk="rg' + gi + '"]', d => { d.open = true; }); await page.click('[data-a="rest-item"][data-g="' + gi + '"][data-i="' + ii + '"]'); await page.waitForSelector('#restVar');
    await page.selectOption('#restVar', String(latte.v.indexOf(gr))); await page.waitForTimeout(150);
    const lt = await page.evaluate(() => ({ opts: Array.from(document.querySelectorAll('#restVar option')).map(o => o.textContent), cal: document.querySelector('#factsBox .cal b').textContent, facts: document.getElementById('factsBox').textContent, src: document.getElementById('restItemSource').textContent }));
    check('R a Grande Caffè Latte shows Starbucks\'s published numbers for that size and its milk: ' + gr.m + ', ' + gr.k + ' cal, ' + gr.p + ' g protein', same(lt.opts, latte.v.map(v => v.s + ' · ' + v.m)) && Number(lt.cal) === gr.k && lt.facts.includes('Protein ' + gr.p + 'g') && lt.facts.includes('Sodium ' + gr.na + 'mg') && /Official nutrition · Starbucks · as of Nov 2026/.test(lt.src), JSON.stringify(lt.opts));
    check('R the menu file lists the Caffè Latte with 2% milk only, and the note on its page says other milks are published for three hot drinks and estimated elsewhere', !latte.v.some(v => /oat/i.test(v.m)) && /three hot drinks only/.test(sbPage.note), sbPage.note);
    const oat = sb.groups.map(g => g.items.find(i => /Oatmilk Shaken Espresso/.test(i.n))).find(Boolean), og = oat && oat.v.find(v => v.s === 'Grande');
    check('R a drink Starbucks does publish with oat milk carries it: ' + (oat ? oat.n + ', Grande, ' + og.m + ', ' + og.k + ' cal' : 'none'), !!og && /oat/i.test(og.m) && og.k > 0);
    // wrong? fix it for us
    await page.click('#restFix'); await page.waitForSelector('#restEditSave'); await page.fill('[data-ovf="ek"]', '205'); await page.click('#restEditSave'); await page.waitForSelector('#restAdd');
    const fixDoc = await kv(page, 'restaurants/fix-starbucks'), after = await page.evaluate(() => ({ cal: document.querySelector('#factsBox .cal b').textContent, src: document.getElementById('restItemSource').textContent, file: window.MorningLaps.chainOf('starbucks').groups.map(g => g.items.find(i => i.n === 'Caffè Latte')).find(Boolean).v.find(v => v.s === 'Grande').k }));
    check('R "Wrong? Fix it for us" saves our own numbers beside the place, and restaurants.json is untouched', after.cal === '205' && /Our own numbers/.test(after.src) && after.file === gr.k && fixDoc && fixDoc.chain === 'starbucks' && Object.keys(fixDoc.fixes).length === 1 && Object.values(fixDoc.fixes)[0].k === 205 && Object.values(fixDoc.fixes)[0].by === 'tyson', JSON.stringify([after, fixDoc]));
    await page.click('#restAdd'); await noOv();
    const logged = (await fuelOf('tyson', WED)).items[0];
    check('R a logged restaurant item carries the restaurant\'s name and its source', logged.restName === 'Starbucks' && logged.rest === 'starbucks' && logged.src === 'Ours' && logged.n[0] === 205 && /Caffè Latte, Grande/.test(logged.name) && (await txt(page, '#main .fooditem .chip.rest')) === 'Starbucks', JSON.stringify(logged));
    // a Chipotle bowl, by ingredient
    const ch = chain('chipotle'), bowl = ch.build[0], picks = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [4, 0], [4, 2]].filter(([s, i]) => bowl.steps[s] && bowl.steps[s].items[i]);
    const want = picks.reduce((t, [s, i]) => { const x = bowl.steps[s].items[i]; ['k', 'p', 'c', 'f', 'na'].forEach(k => { t[k] += x[k] || 0; }); return t; }, { k: 0, p: 0, c: 0, f: 0, na: 0 });
    await page.click('[data-a="food-add"][data-meal="l"]'); await page.click('#foodRests'); await page.click('#restAll [data-a="place-open"][data-id="chipotle"]'); await page.waitForSelector('#restBuilders');
    check('R Chipotle is a build-your-own chain: its page opens with the builders (' + ch.build.map(b => b.name).join(', ') + ')', (await page.$$eval('#restBuilders button', a => a.map(b => b.textContent))).join() === ch.build.map(b => b.name).join());
    await page.click('[data-a="rest-build"][data-i="0"]'); await page.waitForSelector('#buildSheet');
    for (const [s, i] of picks) { await page.click('[data-a="rb-step"][data-i="' + s + '"]'); await page.click('[data-a="rb-pick"][data-s="' + s + '"][data-i="' + i + '"]'); }
    const total = await txt(page, '#rbTotal'), sumApp = await page.evaluate(() => { const M = window.MorningLaps, o = M.state.ov; return M.buildSum(M.chainOf('chipotle').build[0], o.pick); });
    await page.click('[data-a="rb-step"][data-i="0"]'); await page.click('[data-a="rb-pick"][data-s="0"][data-i="1"]'); await page.click('[data-a="rb-pick"][data-s="0"][data-i="2"]'); const one = await page.evaluate(() => Object.keys(window.MorningLaps.state.ov.pick).filter(k => k.indexOf('0:') === 0).sort()); await page.click('[data-a="rb-pick"][data-s="0"][data-i="1"]');
    await page.click('#rbAdd'); await noOv(); const bl = (await fuelOf('tyson', WED)).items[1];
    check('R a Chipotle bowl built from ' + picks.length + ' ingredients equals the sum of its parts: ' + Math.round(want.k) + ' cal, ' + want.p + ' g protein', sumApp.k === want.k && sumApp.p === want.p && sumApp.c === want.c && sumApp.f === want.f && sumApp.na === want.na && total.startsWith(Math.round(want.k).toLocaleString('en-US') + ' cal') && bl.n[0] === Math.round(want.k) && Math.abs(bl.n[1] - want.p) < 0.06 && Math.abs(bl.n[3] - want.c) < 0.06 && Math.abs(bl.n[2] - want.f) < 0.06 && bl.n[9] === Math.round(want.na) && bl.src === 'Official' && bl.restName === 'Chipotle', JSON.stringify([want, sumApp, bl.n.slice(0, 4), total]));
    check('R a "pick up to two" step holds two choices at most', same(one, ['0:0', '0:1']), JSON.stringify(one));
    const sub6 = chain('subway').build.find(b => /6-inch/.test(b.name)), foot = chain('subway').build.find(b => /footlong/i.test(b.name)), pen = chain('pennstation').build.find(b => /Regular/.test(b.name)), meat = pen.steps.find(s => s.name === 'Meat');
    check('R the other builder chains add up the same way: Subway (a footlong is twice the 6-inch, as Subway says), Qdoba and Penn Station by ingredient', !!sub6 && !!foot && foot.steps[0].items[0].k === 2 * sub6.steps[0].items[0].k && chain('qdoba').build.length >= 2 && !!meat && meat.items.some(i => /4 oz/.test(i.serv || '')) && !chain('jerseymikes').build, JSON.stringify([foot && foot.steps[0].items[0], meat && meat.items[0]]));
    // my usual
    await page.click('[data-a="food-add"][data-meal="d"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="chipotle"]'); await page.waitForSelector('#usualSave');
    const ci2 = ch.groups.findIndex(g => g.items.length > 1); await page.$eval('.restgroup[data-dk="rg' + ci2 + '"]', d => { d.open = true; }); await page.click('[data-a="rest-item"][data-g="' + ci2 + '"][data-i="0"]'); await page.waitForSelector('#restAdd'); await page.click('#restAdd'); await noOv();
    await page.click('[data-a="food-add"][data-meal="d"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="chipotle"]'); await page.waitForSelector('#usualSave');
    const ub = await txt(page, '#usualSave'); await page.click('#usualSave'); await page.waitForSelector('#restUsuals .usualbtn');
    const meals = await page.evaluate(() => { const kvs = JSON.parse(localStorage.getItem('ml.kv')); return Object.keys(kvs).filter(k => k.indexOf('profiles/tyson/meals/') === 0).map(k => kvs[k]); });
    check('R "Save as my usual" keeps the day\'s order from that place for one person: "Tyson\'s usual · Chipotle"', /Save today's 2 items as my usual/.test(ub) && meals.length === 1 && meals[0].name === 'Tyson\'s usual · Chipotle' && meals[0].rest === 'chipotle' && meals[0].items.length === 2 && (await txt(page, '#restUsuals .usualbtn')).startsWith('Tyson\'s usual · Chipotle'), JSON.stringify([ub, meals.map(m => [m.name, m.items.length])]));
    await closeSheet(); await pickDay(page, TUE); await page.click('[data-a="food-add"][data-meal="l"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="chipotle"]'); await page.waitForSelector('#restUsuals .usualbtn');
    await page.click('#restUsuals .usualbtn'); await noOv(); const tueFood = await fuelOf('tyson', TUE);
    check('R "My usual" logs every item in one tap', tueFood.items.length === 2 && tueFood.items.every(i => i.meal === 'l' && i.restName === 'Chipotle') && tueFood.items[0].n[0] === bl.n[0], JSON.stringify(tueFood.items.map(i => [i.name.slice(0, 20), i.meal, i.n[0]])));
    await page.click('[data-a="food-add"][data-meal="l"]'); await page.waitForSelector('#myMeals');
    check('R the usual is a saved meal too, so it is under My meals', /Tyson's usual · Chipotle/.test(await txt(page, '#myMeals'))); await closeSheet(); await page.click('#todayPill');
    // a place of ours, from a photo of its menu
    await page.click('[data-a="food-add"][data-meal="d"]'); await page.click('#foodRests'); await page.click('#restNewBtn'); await page.waitForSelector('#restName'); await page.fill('#restName', 'Bazbeaux Pizza'); await page.fill('[data-ovf="city"]', 'Indianapolis'); await page.click('#restNewSave'); await page.waitForSelector('#restAddTools');
    const rid = await page.evaluate(() => window.MorningLaps.state.ov.id), rdoc = await kv(page, 'restaurants/' + rid);
    check('R "Add a restaurant" saves a name and a city in the shared collection restaurants/<id>', rdoc && rdoc.name === 'Bazbeaux Pizza' && rdoc.city === 'Indianapolis' && same(rdoc.items, []) && rdoc.createdBy === 'tyson' && /^r[a-z0-9]+$/.test(rid), JSON.stringify(rdoc));
    check('R three ways to add to its menu: snap the menu, snap a plate, describe it', (await page.$$eval('#restAddTools .filebtn, #restAddTools button', a => a.map(b => b.textContent.trim()))).slice(0, 3).join() === 'Snap the menu,Snap a plate,Describe it');
    await page.setInputFiles('#restmenuFile', PH.plain); await page.waitForSelector('#restAddList');
    const pk = await page.evaluate(() => ({ rows: document.querySelectorAll('#restAddList .estrow').length, kept: document.querySelectorAll('#restAddList .tick.on').length, save: document.getElementById('restAddSave').disabled, prompt: /photo of a restaurant menu/.test(window.__asked[window.__asked.length - 1].input), img: window.__asked[window.__asked.length - 1].images.length }));
    await page.click('[data-a="restadd-tick"][data-i="0"]'); await page.click('[data-a="restadd-tick"][data-i="2"]'); const sv = await txt(page, '#restAddSave'); await page.click('#restAddSave'); await page.waitForSelector('#restItems');
    const menu = (await kv(page, 'restaurants/' + rid)).items, tags = await page.$$eval('#restItems .fooditem', a => a.map(b => [b.querySelector('.fn').firstChild.textContent.trim(), !!b.querySelector('.chip.est')]));
    check('R from a menu photo Claude lists the items, nothing is kept until we pick, and only the picked ones are saved, all tagged "est."', pk.rows === 3 && pk.kept === 0 && pk.save && pk.prompt && pk.img === 1 && sv === 'Save 2 items, est.' && same(menu.map(x => [x.n, x.k, x.checked]), [['Margherita', 520, false], ['Greek Salad', 310, false]]) && same(tags, [['Margherita', true], ['Greek Salad', true]]), JSON.stringify([pk, menu.map(x => x.n), tags]));
    await page.click('[data-a="rest-describe"]'); await page.waitForSelector('#restAddText'); await page.fill('#restAddText', 'pad thai with chicken'); await page.click('#restAddGo'); await page.waitForSelector('#restAddList'); await page.click('[data-a="restadd-all"]'); await page.click('#restAddSave'); await page.waitForSelector('#restItems');
    await page.setInputFiles('#restplateFile', PH.plain); await page.waitForSelector('#restAddList'); await page.click('[data-a="restadd-all"]'); await page.click('#restAddSave'); await page.waitForSelector('#restItems');
    const m3 = (await kv(page, 'restaurants/' + rid)).items;
    check('R describing a dish and snapping a plate add to the same menu, tagged "est."', m3.length === 4 && m3.slice(2).every(x => x.n === 'Pad Thai' && x.checked === false) && (await page.$$eval('#restItems .chip.est', a => a.length)) === 4, JSON.stringify(m3.map(x => x.n)));
    // log an estimate, then correct and check it
    await page.click('#restItems [data-a="rest-litem"]'); await page.waitForSelector('#restAdd'); await page.click('#restAdd'); await noOv();
    const est = (await fuelOf('tyson', WED)).items.slice(-1)[0];
    check('R a logged item of ours says where it is from and that it is an estimate', est.name === 'Margherita' && est.src === 'Estimate' && est.restName === 'Bazbeaux Pizza' && (await page.$$eval('#main .fooditem', a => a.filter(b => /Margherita/.test(b.textContent)).map(b => [!!b.querySelector('.chip.est'), b.querySelector('.chip.rest').textContent]))).join() === 'true,Bazbeaux Pizza', JSON.stringify(est));
    await switchTo(page, 'jacquie'); await go(page, 'fuel'); await page.click('[data-a="food-add"][data-meal="d"]'); await page.click('#foodRests'); await page.waitForSelector('#restAll .fooditem');
    const herList = await page.evaluate(() => [Array.from(document.querySelectorAll('#restRecent .fn')).map(e => e.textContent), Array.from(document.querySelectorAll('#restAll .fn')).map(e => e.textContent).includes('Bazbeaux Pizza'), document.querySelectorAll('#restFavs .fooditem').length]);
    await page.click('#restAll [data-a="place-open"][data-id="' + rid + '"]'); await page.click('#restItems [data-a="rest-litem"]'); await page.click('#restFix'); await page.waitForSelector('#restEditSave');
    await page.fill('[data-ovf="en"]', 'Margherita, 12 inch'); await page.fill('[data-ovf="ek"]', '880'); await page.click('#restChecked'); await page.click('#restEditSave'); await page.waitForSelector('#restAdd');
    const fixed = (await kv(page, 'restaurants/' + rid)).items[0]; await page.click('[data-a="food-back"]'); await page.waitForSelector('#restItems');
    const tag2 = await page.$$eval('#restItems .fooditem:first-child .chip', a => a.map(c => c.textContent));
    check('R the place is shared: the other person sees it, with recent places from either of us, and her own favorites only', herList[0].includes('Bazbeaux Pizza') && herList[0].includes('Culver\'s') && herList[1] && herList[2] === 0, JSON.stringify(herList));
    check('R either of us can rename an item, fix its numbers and mark it checked, which drops the "est." tag', fixed.n === 'Margherita, 12 inch' && fixed.k === 880 && fixed.checked === true && fixed.by === 'jacquie' && same(tag2, ['checked']), JSON.stringify([fixed, tag2]));
    await page.click('#restItems [data-a="rest-litem"]'); await page.waitForSelector('#restAdd'); await page.click('#restAdd'); await noOv();
    const chk = (await fuelOf('jacquie', WED)).items[0];
    check('R logged after that, it carries no "est." tag', chk.src === 'Checked' && chk.n[0] === 880 && !(await has(page, '#main .chip.est')) && (await txt(page, '#main .chip.rest')) === 'Bazbeaux Pizza', JSON.stringify(chk));
    await page.click('[data-a="food-add"][data-meal="d"]'); await page.waitForSelector('#foodQ'); const mine2 = await find('margherita');
    check('R the food search finds our own places\' items too', mine2.rest.some(r => r[0] === 'Margherita, 12 inch' && r[1] === 'Bazbeaux Pizza'), JSON.stringify(mine2.rest));
    const bk = await page.evaluate(() => Object.keys(window.MorningLaps.backupDocs()).filter(k => k.indexOf('restaurants/') === 0).length);
    check('R the backup holds the places we added and our fixes', bk === 2, String(bk));
  });

  // ---------- S: smoke ----------
  await section('S', async () => {
    const ds = withSleep(rich()); ds.kv['profiles/tyson/sleep/' + WED] = { v: 1, date: WED, bed: '22:30', wake: '06:00', mins: 450, hours: 7.5, feel: 'ok', src: 'manual', at: WED + 'T11:00:00Z' };
    ds.kv['restaurants/rbaz'] = { v: 1, name: 'Bazbeaux Pizza', city: 'Indianapolis', items: [{ id: 'i1', n: 'Margherita', serv: '2 slices', k: 520, p: 22, c: 60, f: 20, checked: false }], createdBy: 'tyson', createdAt: TUE + 'T20:00:00Z' };
    ds.kv['profiles/tyson/plans/' + THU] = { v: 1, date: THU, plan: 'lift', at: WED + 'T15:00:00Z' };
    await open({ me: 'tyson', time: EVENING, init: 'window.__sampleMode="ok";' + local(ds) + STUB });
    await switchTo(page, 'jacquie'); await page.waitForTimeout(300); await switchTo(page, 'tyson'); await page.waitForTimeout(500);
    await watchWrites(page);
    const bad = [], wide = [], seen = [], junk = t => /undefined|NaN|\[object/.test(t);
    const look = async (name, s) => { const o = await page.evaluate(q => { const e = document.querySelector(q); return e ? { w: Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, e.scrollWidth - e.clientWidth), t: e.textContent, vw: innerWidth, vh: innerHeight } : null; }, s); if (!o) { bad.push('missing:' + name); return; } seen.push(name); if (o.w > 0 && !/strip$/.test(name)) wide.push(name + ':' + o.w); if (junk(o.t)) bad.push('text:' + name); if (o.vw !== 390 || o.vh !== 844) bad.push('size:' + name); };
    const sheet = async (name, fn, s) => { try { await fn(); await look(name, s || '#ov .ov'); } catch (e) { bad.push('open:' + name + ' ' + String(e.message).split('\n')[0]); } if (await page.evaluate(() => !!window.MorningLaps.state.guide)) await page.click('#guideClose'); for (let i = 0; i < 4 && (await ovType()); i++) await page.evaluate(() => { const b = document.querySelector('#ov [data-a="ov-close"]'); if (b) b.click(); else document.getElementById('ov').click(); }); };
    for (const who of ['tyson', 'jacquie']) { if (who === 'jacquie') await switchTo(page, 'jacquie');
      for (const tab of ['train', 'program', 'history', 'fuel', 'compete', 'me']) { await go(page, tab); await look(who + ' ' + tab, '#main'); }
      await go(page, 'train'); await look(who + ' week strip', '#dayStrip'); await look(who + ' tab bar', '#tabs'); await look(who + ' tomorrow', '#tomorrow');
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
      await pickDay(page, TUE); await page.waitForTimeout(320); await look(who + ' yesterday', '#today'); await look(who + ' Today pill', '#todayPill'); await page.click('#todayPill'); await page.waitForFunction(d => window.MorningLaps.state.selDate === d, WED);
      await go(page, 'program'); await sheet(who + ' plan sheet', async () => { await wkPlan(page, SAT); await page.waitForSelector('#planSheet'); });
      await go(page, 'history'); await look(who + ' patterns with sleep', '#patterns [data-pat="sleep2w"]');
      await go(page, 'me'); await look(who + ' sleep goal', '#sleepCard');
      await go(page, 'fuel'); await look(who + ' Fuel strip', '#fuelDay #dayStrip'); await look(who + ' Snap a meal', '#fuelSnap');
      await sheet(who + ' Add food', async () => { await page.click('[data-a="food-add"]'); await page.waitForSelector('#foodQ'); await page.waitForFunction(() => window.MorningLaps.restDb.state === 'ready' && window.MorningLaps.foodCount() > 0); await page.fill('#foodQ', 'chicken sandwich'); await page.waitForSelector('#foodRestHits'); });
      await sheet(who + ' Quick add', async () => { await page.click('[data-a="food-add"]'); await page.click('[data-a="food-quick"]'); await page.waitForSelector('[data-a="quick-save"]'); });
      await sheet(who + ' Describe it', async () => { await page.click('[data-a="food-add"]'); await page.click('[data-a="describe-open"]'); await page.waitForSelector('#descText'); });
      await sheet(who + ' Create a food', async () => { await page.click('[data-a="food-add"]'); await page.click('[data-a="food-custom"]'); await page.waitForSelector('[data-a="custom-save"]'); });
      await sheet(who + ' Restaurants', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.waitForSelector('#restAll .fooditem'); });
      await sheet(who + ' a chain', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="culvers"]'); await page.waitForSelector('#restSheet .restgroup'); });
      await sheet(who + ' a chain item', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="culvers"]'); await page.$eval('.restgroup', d => { d.open = true; }); await page.click('[data-a="rest-item"]'); await page.waitForSelector('#restAdd'); });
      await sheet(who + ' fix it for us', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="culvers"]'); await page.$eval('.restgroup', d => { d.open = true; }); await page.click('[data-a="rest-item"]'); await page.click('#restFix'); await page.waitForSelector('#restEditSave'); });
      await sheet(who + ' a builder', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="qdoba"]'); await page.click('[data-a="rest-build"]'); await page.waitForSelector('#buildSheet'); });
      await sheet(who + ' a place of ours', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="rbaz"]'); await page.waitForSelector('#restItems'); });
      await sheet(who + ' an item of ours', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="rbaz"]'); await page.click('[data-a="rest-litem"]'); await page.waitForSelector('#restAdd'); });
      await sheet(who + ' add a restaurant', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.click('#restNewBtn'); await page.waitForSelector('#restName'); });
      await sheet(who + ' type an item in', async () => { await page.click('[data-a="food-add"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="rbaz"]'); await page.click('[data-a="rest-hand"]'); await page.waitForSelector('#restAddList'); });
    }
    const w1 = await writes(page);
    // live mode: a session opened, looked at, and left without saving
    await switchTo(page, 'tyson'); await go(page, 'train'); const w2a = (await writes(page)).length;
    /* version 41: the switch is in the Add sheet */ await page.click('#addBtn'); await page.click('#ov [data-a="mode-set"][data-v="live"]'); await page.waitForSelector('#ov #modeSwitch button[data-v="live"][aria-pressed="true"]'); await page.click('#ov [data-a="ov-close"]'); await page.waitForTimeout(200);
    const live = [];
    for (const [name, btn] of [['recovery', '#addRecovery'], ['lift', '#addLift']]) { await page.click('#addBtn'); await page.click(btn); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await look('live ' + name, '#wm'); live.push(await page.evaluate(() => getComputedStyle(document.getElementById('tabs')).visibility));
      await page.evaluate(() => { const q = document.querySelector('#wm [data-a="wm-quit"], #wm [data-a="wm-close"], #wm .xbtn'); if (q) q.click(); }); await page.waitForTimeout(250); await page.evaluate(() => { const q = document.querySelector('#wmQuitDrop, #wmQuitKeep'); if (q) q.click(); }); await page.waitForFunction(() => !window.MorningLaps.wmState(), null, { timeout: 5000 }).catch(() => bad.push('live ' + name + ' did not close')); }
    await page.waitForTimeout(300);
    check('S smoke: every tab, sheet and live-mode screen drew for both profiles at 390 × 844, with nothing broken in the text (' + seen.length + ' screens)', bad.length === 0 && seen.length >= 80 && live.every(v => v === 'hidden'), bad.join(' ') + ' | ' + seen.length);
    check('S nothing scrolls sideways (the week strip is the one thing that is meant to)', wide.length === 0, wide.join(' '));
    check('S nothing was written just from showing a screen', w1.length === 0, JSON.stringify(w1));
  });
  // ---------- V: found in review ----------
  await section('V', async () => {
    const dv = withSleep(rich()); dv.kv['restaurants/rbaz'] = { v: 1, name: 'Bazbeaux Pizza', city: 'Indianapolis', items: [{ id: 'i1', n: 'Margherita', serv: '2 slices', k: 520, p: 22, c: 60, f: 20, checked: false }], createdBy: 'tyson', createdAt: TUE + 'T20:00:00Z' };
    const many = { restaurant: null, items: Array.from({ length: 27 }, (x, i) => ({ name: 'Dish ' + (i + 1), portion: '1 plate', calories: 300 + i, protein_g: 10, carbs_g: 30, fat_g: 12 })) };
    await open({ me: 'tyson', time: NOON, init: 'window.__sampleMode="ok";window.__menuReply=' + JSON.stringify(many) + ';' + local(dv) + STUB });
    // a typed quantity, then one tap on Add
    await go(page, 'fuel'); await page.click('[data-a="food-add"][data-meal="l"]'); await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="wendys"]'); await page.waitForSelector('#restSheet .restgroup'); await page.$eval('.restgroup', d => { d.open = true; }); await page.click('[data-a="rest-item"]'); await page.waitForSelector('#restAdd');
    const one = await page.evaluate(() => Number(document.querySelector('#factsBox .cal b').textContent.replace(/,/g, '')));
    await page.fill('#restQty', '2'); const lab = await txt(page, '#restAdd'), chip = await page.$$eval('#ov [data-a="rest-qty"].on', a => a.map(b => b.textContent)); await page.click('#restAdd'); await noOv();
    const it = (await fuelOf('tyson', WED)).items;
    check('V a typed "How many", then one tap on Add: logged once, doubled', it.length === 1 && it[0].qty === 2 && it[0].n[0] === 2 * one && lab.includes((2 * one).toLocaleString('en-US')) && same(chip, ['2×']), JSON.stringify([it.map(i => [i.qty, i.n[0]]), one, lab, chip]));
    // one camera input id per place it is drawn
    await page.click('[data-a="food-add"][data-meal="l"]'); await page.waitForSelector('#foodQ');
    const ids = await page.evaluate(() => { const c = {}; document.querySelectorAll('[id]').forEach(e => { c[e.id] = (c[e.id] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
    check('V no element id is on the page twice with Add food open', ids.length === 0, ids.join(' '));
    // a long menu keeps all of its items
    await page.click('#foodRests'); await page.click('[data-a="place-open"][data-id="rbaz"]'); await page.waitForSelector('#restAddTools'); await page.setInputFiles('#restmenuFile', PH.plain); await page.waitForSelector('#restAddList');
    check('V a menu of 27 dishes lists all 27', (await page.$$eval('#restAddList .estrow', a => a.length)) === 27); await closeSheet();
    // the backup holds only the sleep of the person making it
    const bk = await page.evaluate(() => Object.keys(window.MorningLaps.backupDocs()).filter(k => /\/sleep\//.test(k)).map(k => k.split('/')[1]));
    check('V a backup holds the nights of the person making it and nobody else\'s', bk.length === 30 && bk.every(p => p === 'tyson'), JSON.stringify([bk.length, bk.filter(p => p !== 'tyson').length]));
    check('V "7h12m", "7hr12min" and "7h30" read as hours and minutes', same(await page.evaluate(() => ['7h12m', '7hr12min', '7h30', '1h05', '7h'].map(x => window.MorningLaps.parseHealthPaste('sleep: ' + x).vals.sleep)), [432, 432, 450, 65, 420]));
    // History's Edit: the strip follows to that week, even after the strip was swiped
    await go(page, 'train'); await swipeOn('#dayStrip', 0.15, 0.5, 0.9, 0.5, 220); await page.waitForTimeout(500);
    await go(page, 'history'); await page.click('details[data-hdate="2026-11-18"] summary'); await page.click('[data-edit="2026-11-18"]'); await page.waitForSelector('#liftSheet');
    // the lift sheet, scrolled down, does not close on a drag that starts on its head
    await page.$eval('#liftSheet .ls-body', e => { e.scrollTop = 150; }); const hb = await box('#liftSheet .ls-head');
    await swipe(page, hb.x + 80, hb.y + hb.h / 2, hb.x + 84, hb.y + 520, 240); await page.waitForTimeout(350); const stay = await ovType();
    await page.$eval('#liftSheet .ls-body', e => { e.scrollTop = 0; }); await swipe(page, hb.x + 80, hb.y + hb.h / 2, hb.x + 84, hb.y + 520, 240); await page.waitForTimeout(350);
    check('V the lift sheet scrolled down stays open on a drag from its head, and closes once it is back at the top', stay === 'lift' && (await ovType()) === '', JSON.stringify([stay, await ovType(), await page.evaluate(() => { const sh = document.querySelector('#ov .ov'); return sh ? { scrolls: Array.from(sh.querySelectorAll('*')).filter(n => n.scrollTop > 0).map(n => n.className + ':' + n.scrollTop), cls: document.getElementById('ov').className, tr: sh.style.transform, hb: (() => { const r = sh.querySelector('.ls-head').getBoundingClientRect(); return [r.top, r.height]; })(), at: (() => { const r = sh.querySelector('.ls-head').getBoundingClientRect(), e = document.elementFromPoint(r.left + 80, r.top + r.height / 2); return e ? e.tagName + '#' + e.id + '.' + e.className : null; })(), tip: !!document.getElementById('tipb') && document.getElementById('tipb').className } : null; })]));
    const sw = await page.evaluate(() => { const el = document.getElementById('dayStrip'), w = Array.from(el.querySelectorAll('.wk')), i = Math.round(el.scrollLeft / el.clientWidth); return [w[i].dataset.ws, document.getElementById('monthLabel').textContent, (el.querySelector('.dpill.sel') || { dataset: {} }).dataset.date]; });
    check('V after History\'s Edit the strip and the month label are on that day\'s week', same(sw, ['2026-11-16', 'November 2026', '2026-11-18']), JSON.stringify(sw));
    await page.click('#monthBtn'); await page.waitForSelector('#monthSheet'); check('V and the month view opens on that month', (await txt(page, '#monthTitle')) === 'November 2026');
    await ctx.close();
    // the chain list fails to load: one message, no loop
    await open({ me: 'tyson', time: NOON, init: local(dv) }); let hits = 0;
    await page.route('**/restaurants.json', r => { hits++; r.abort(); });
    await go(page, 'fuel'); await page.click('[data-a="food-add"][data-meal="l"]'); await page.click('#foodRests'); await page.waitForSelector('#restError'); await page.click('[data-a="place-open"][data-id="rbaz"]'); await page.waitForSelector('#restItems');
    const h1 = hits; await page.waitForTimeout(1500); const el1 = await page.$('#restItems'); await page.waitForTimeout(600);
    check('V when restaurants.json cannot load, places we added still open, and nothing fetches or redraws in a loop', hits === h1 && hits <= 3 && (await el1.evaluate(e => e.isConnected)) && consoleErrors.filter(e => !/restaurants\.json|ERR_FAILED|Failed to load resource/.test(e)).length === consoleErrors.filter(e => !/restaurants\.json|ERR_FAILED|Failed to load resource/.test(e)).length, String(hits));
    for (let i = consoleErrors.length - 1; i >= 0; i--) if (/restaurants\.json|ERR_FAILED|Failed to load resource/.test(consoleErrors[i])) consoleErrors.splice(i, 1); // the refused download is this check's own doing
  });
  check('no console errors in any section', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

  await browser.close();
  process.exit(finish('version 21 checks') ? 1 : 0);
})();
