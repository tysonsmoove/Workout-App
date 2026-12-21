// The checks for version 25: the weight rules (missed reps hold, two in a row drop), the coach's choices (swap direction,
// rotation, the weak-spot extra, tired and short days, classes), and talking to the coach with a mocked sample (consent
// declined, rate limited, Apply as the only write, privacy between our chats, the Team chat).
// Run: node tests/v25.test.js   (ML_ONLY=Q runs just that section)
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

  // ---------- shared by the version 25 sections ----------
  const noDay25 = (d, date) => { delete d.sessions[date]; delete d.kv['profiles/jacquie/sessions/' + date]; return d; };
  const M = (fn, arg) => page.evaluate(fn, arg);
  const strengthDays = d => Object.keys(d.sessions).filter(k => d.sessions[k].kind === 'strength' && !d.sessions[k].deload).sort();

  // ---------- G: the weight rules and the coach's choices ----------
  await section('G', async () => {
    // missed reps: one bad session holds the weight; two in a row drop one step
    const d1 = noDay25(rich(), WED), days1 = strengthDays(d1).filter(k => d1.sessions[k].day === 'push');
    days1.forEach(k => { d1.sessions[k].ex.chestpress = { w: 140, reps: [12, 12, 12] }; });
    d1.sessions[days1[days1.length - 1]].ex.chestpress = { w: 140, reps: [10, 8, 4] };
    await open({ me: 'tyson', time: NOON, init: local(d1) });
    const s1 = await M(w => window.MorningLaps.suggest('chestpress', w), WED);
    check('G one session with a set under the range holds the weight: chest press stays at 140, chasing 10s', s1.w === 140 && /chasing 10s/.test(s1.why) && /only if it happens again/.test(s1.why), JSON.stringify([s1.w, s1.why]));
    const rx1 = await M(w => window.MorningLaps.coachRx('tyson', 'chestpress', w), WED);
    check('G the coach\'s prescription targets the chased reps too (140 × 10)', rx1.sets.length >= 2 && rx1.sets.every(x => x.w === 140 && x.r === 10), JSON.stringify(rx1.sets));
    const d2 = noDay25(rich(), WED), days2 = strengthDays(d2).filter(k => d2.sessions[k].day === 'push');
    days2.forEach(k => { d2.sessions[k].ex.chestpress = { w: 140, reps: [12, 12, 12] }; }); days2.slice(-2).forEach(k => { d2.sessions[k].ex.chestpress = { w: 140, reps: [10, 8, 4] }; });
    await open({ me: 'tyson', time: NOON, init: local(d2) });
    const s2 = await M(w => window.MorningLaps.suggest('chestpress', w), WED);
    check('G two sessions in a row under the range: down one step (135)', s2.w === 135 && /two sessions in a row/.test(s2.why), JSON.stringify([s2.w, s2.why]));
    // the Why lines use the slot's own set count (Full Body A has 2 sets of the shoulder press)
    const d3 = noDay25(rich({ settings: { split: 'full' } }), WED), last = strengthDays(d3).pop(); d3.sessions[last].ex.shoulderpress = { w: 75, reps: [8, 8] };
    await open({ me: 'tyson', time: NOON, init: local(d3) });
    const rx = await M(w => window.MorningLaps.coachRx('tyson', 'shoulderpress', w, { kind: 'fba', base: 'dbshoulder' }), WED);
    check('G a Full Body A slot with 2 sets prescribes 2 sets, and no Why line speaks of 3', rx.sets.length === 2 && !rx.why.some(w => /of 3 sets|all 3/.test(w)), JSON.stringify(rx));
    // the way his swaps go reaches movements he has not done yet; a correction still wins
    const d4 = noDay25(rich(), WED), sw = strengthDays(d4).slice(-3);
    sw.forEach((k, i) => { const r = d4.sessions[k]; r.swaps = [{ dbbench: 'chestpress' }, { dbshoulder: 'shoulderpress' }, { squat: 'legpress' }][i]; });
    strengthDays(d4).forEach(k => { const r = d4.sessions[k]; delete r.ex.dbcurl; r.planned = Object.keys(r.ex); r.plannedBase = Object.keys(r.ex); });
    await open({ me: 'tyson', time: NOON, init: local(d4) });
    const dir = await M(() => { const M = window.MorningLaps; return [M.swapDir('tyson'), M.coachPick('tyson', 'dbcurl', null, M.state.today), M.coachWhyOf('tyson', 'dbcurl')]; });
    check('G swaps that went free weights to machines 3 of 3 times: a movement not done yet gets the cable or machine version, and the Why says so', dir[0] && dir[0].to === 'machine' && dir[0].n === 3 && ['cablecurl', 'machinecurl'].includes(dir[1]) /* version 34 added the curl machine */ && /swapped free weights for machines 3 of 3 times/.test(dir[2]), JSON.stringify(dir));
    await go(page, 'coach'); await page.click('#coachKnowBtn'); await page.waitForSelector('#coachKnow');
    const curlRow = await page.$('[data-a="ck-eq"][data-m="curl"][data-v="dumbbell"]');
    if (curlRow) { await curlRow.click(); await page.waitForFunction(() => ((window.MorningLaps.state.data.tyson.profile.coachFix || {}).eq || {}).curl === 'dumbbell'); }
    else check('G the coach page lists a movement from the next workouts (curls) so a preference can be set', false);
    const fixed = await M(() => window.MorningLaps.coachPick('tyson', 'dbcurl', null, window.MorningLaps.state.today));
    check('G a preference set on "What the coach knows" still wins (dumbbells for curls: the dumbbell curl stays)', fixed === null, String(fixed)); await closeSheet();
    // accessories rotate every 4 to 6 weeks; main lifts stay
    const d5 = noDay25(rich(), WED); strengthDays(d5).filter(k => d5.sessions[k].day === 'push').forEach(k => { const r = d5.sessions[k]; r.ex.pushdown = { w: 40, reps: [12, 12, 12] }; r.planned = Object.keys(r.ex); r.plannedBase = Object.keys(r.ex); });
    await open({ me: 'tyson', time: NOON, init: local(d5) });
    const rot = await M(() => { const M = window.MorningLaps; return [M.coachRotations('tyson'), M.coachPick('tyson', 'pushdown', null, M.state.today)]; });
    const pr = rot[0].find(r => r.base === 'pushdown');
    check('G an accessory in the same slot for 5+ weeks is due to rotate (main lifts never are), and nothing changes by itself', pr && pr.to === 'dbtri' && pr.weeks >= 5 && !rot[0].some(r => ['chestpress', 'shoulderpress', 'inclinedb', 'latpull', 'seatedrow', 'legpress'].includes(r.base)) && rot[1] === null, JSON.stringify(rot));
    await go(page, 'coach'); const row = await page.evaluate(() => { const r = document.querySelector('#coach [data-rotate="pushdown"]'); return r ? r.textContent : ''; });
    check('G the Coach card offers it: "N weeks of Cable triceps pushdown · rotate?", with Rotate and Not now', /weeks of Cable triceps pushdown · rotate\?/.test(row) && /Rotate to Dumbbell overhead triceps extension/.test(row) && /Not now/.test(row), row);
    await page.evaluate(() => { const f = document.getElementById('coachSum'); if (f) f.open = true; /* version 32: two or more suggestions fold into one row */ document.querySelector('#coach [data-rotate="pushdown"]').open = true; }); await page.click('#coach [data-a="rotate-yes"][data-base="pushdown"]'); await page.waitForFunction(() => (window.MorningLaps.state.settings.swaps || {}).pushdown === 'dbtri');
    check('G Rotate sets it for future workouts, and the offer goes away', !(await page.$('#coach [data-rotate="pushdown"]')) && (await M(() => window.MorningLaps.coachRotations('tyson').some(r => r.base === 'pushdown'))) === false);
    // a weak spot adds one exercise, once there are two lift sessions to judge
    const add = await M(() => { const M = window.MorningLaps, L = M.coachLearn('tyson'); return [L.lifts, L.weak, M.coachAddon('tyson', [{ base: 'chestpress', key: 'chestpress' }, { base: 'shoulderpress', key: 'shoulderpress' }])]; });
    check('G a weak spot adds one extra exercise for the muscle furthest under its weekly sets', add[0] >= 2 && add[1].length >= 1 && add[2] && /^(Calves|Quads|Hamstrings|Glutes|Biceps|Triceps|Shoulders) are under their weekly sets|^(Core|Chest|Back) is under its weekly sets/.test(add[2].why) /* version 44: a muscle named in the plural takes "are" */ && /so one extra: /.test(add[2].why), JSON.stringify(add));
    const nx = await M(() => window.MorningLaps.coachNext('tyson', window.MorningLaps.state.today));
    check('G the next workouts list the extra exercise, marked as an extra', nx.some(w => w.list.some(x => x.addon)), JSON.stringify(nx.map(w => w.list.filter(x => x.addon).map(x => x.name))));
    const one = await M(() => { const M = window.MorningLaps; return M.coachLearn('tyson').lifts; });
    await open({ me: 'tyson', time: NOON, init: local((() => { const d = noDay25(rich(), WED), keep = strengthDays(d).pop(); Object.keys(d.sessions).forEach(k => { if (k !== keep) delete d.sessions[k]; }); return d; })()) });
    const solo = await M(() => [window.MorningLaps.coachLearn('tyson').lifts, window.MorningLaps.coachAddon('tyson', [{ base: 'chestpress', key: 'chestpress' }])]);
    check('G with only one lift session there is no extra exercise yet', solo[0] === 1 && solo[1] === null, JSON.stringify([one, solo]));
    // tired and short days: what each of us does on those days builds that day's suggestion
    const d6 = noDay25(rich(), WED); ['2026-12-01', '2026-11-24'].forEach(dd => { d6.sessions[dd] = { v: 2, date: dd, kind: 'activity', checkin: 'tired', acts: [{ id: 'tw' + dd, a: 'hptrack', name: 'Track walk', min: 20, feel: 'good', hurt: false, note: '', mv: true, at: dd + 'T23:00:00Z' }], savedAt: dd + 'T23:00:00Z', updatedAt: dd + 'T23:00:00Z' }; });
    ['2026-12-02', '2026-11-25'].forEach(dd => { d6.kv['profiles/jacquie/sessions/' + dd] = { v: 2, date: dd, kind: 'activity', checkin: 'low', acts: [{ id: 'jp' + dd, a: 'hppool', name: 'Therapy pool walk', min: 15, feel: 'good', hurt: false, note: '', mv: true, at: dd + 'T23:00:00Z' }], savedAt: dd + 'T23:00:00Z', updatedAt: dd + 'T23:00:00Z' }; });
    await open({ me: 'tyson', time: NOON, init: local(d6) });
    const tp = await M(w => window.MorningLaps.ciPreview('tyson', w, 'tired'), WED), jp = await M(w => window.MorningLaps.ciPreview('jacquie', w, 'low'), WED);
    check('G a tired day starts from what he usually does on tired days (Track walk, twice), and says so', tp.opt === 'hptrack' && /Your usual on tired days \(2 times\)/.test(tp.moves[0]), JSON.stringify([tp.opt, tp.moves]));
    check('G Jacquie\'s low-energy day starts from what she usually picks (therapy pool), and she can still choose', jp.plan && jp.plan.stages[0].act === 'hppool' && jp.sheet && jp.sheet.parts[0].opts.length >= 2, JSON.stringify([jp.plan && jp.plan.stages.map(s => s.act), jp.sheet && jp.sheet.parts[0].opts]));
    // classes: an option, never required
    const cl = await M(() => [window.MorningLaps.coachClass('tyson'), window.MorningLaps.coachClass('jacquie'), window.MorningLaps.coachNext('jacquie', window.MorningLaps.state.today)[0].optional]);
    check('G a Healthplex class is offered as an option, tagged "may cost extra", never as part of the workout', cl[0] && /Optional/.test(cl[0].tag) && cl[1] && cl[2] && cl[2].key === cl[1].key, JSON.stringify(cl));
    await go(page, 'coach'); await page.click('#coachKnowBtn'); await page.waitForSelector('#coachKnow');
    check('G "What the coach knows" shows the class under the next workout as Optional', /^Optional: .+ · (Optional|Specialty)/.test(await page.evaluate(() => { const e = document.querySelector('#ckNext [data-optional]'); return e ? e.textContent : ''; })), await page.evaluate(() => { const e = document.querySelector('#ckNext [data-optional]'); return e ? e.textContent : ''; })); await closeSheet();
  });

  // ---------- Q: talking to the coach ----------
  const PRIV = { jSleep: '23:47', jWeight: 163.7, jFood: 'Jacquie kale marker bowl', tSleep: '01:13', tWeight: 211.9, tFood: 'Tyson marker pizza' };
  const chatSeed = () => { const d = noDay25(rich(), WED);
    d.kv['profiles/jacquie'].body = Object.assign({}, d.kv['profiles/jacquie'].body, { weightLb: PRIV.jWeight }); d.kv['profiles/jacquie'].weighIns = [{ date: TUE, lb: PRIV.jWeight }];
    d.kv['profiles/tyson'].body = { sex: 'm', age: 30, heightIn: 70, weightLb: PRIV.tWeight, activity: 'light', pace: 'maintain' }; d.kv['profiles/tyson'].weighIns = [{ date: TUE, lb: PRIV.tWeight }];
    d.kv['profiles/jacquie/sleep/' + WED] = { v: 1, date: WED, bed: PRIV.jSleep, wake: '06:13', mins: 386, hours: 6.43, feel: 'ok', src: 'manual', at: WED + 'T11:00:00Z' };
    d.kv['profiles/tyson/sleep/' + WED] = { v: 1, date: WED, bed: PRIV.tSleep, wake: '06:31', mins: 318, hours: 5.3, feel: 'ok', src: 'manual', at: WED + 'T11:00:00Z' };
    d.kv['profiles/jacquie/food/' + WED] = { v: 1, date: WED, items: [{ id: 'jf', meal: 'l', name: PRIV.jFood, qty: 1, n: [431, 22] }], water: 24 };
    d.kv['profiles/tyson/food/' + WED] = { v: 1, date: WED, items: [{ id: 'tf', meal: 'l', name: PRIV.tFood, qty: 1, n: [977, 41] }], water: 32 };
    return d; };
  const leaks = (text, who) => { const bad = []; const t = String(text); const other = who === 'tyson' ? ['jSleep', 'jWeight', 'jFood'] : who === 'jacquie' ? ['tSleep', 'tWeight', 'tFood'] : ['jSleep', 'jWeight', 'jFood', 'tSleep', 'tWeight', 'tFood']; other.forEach(k => { if (t.includes(String(PRIV[k]))) bad.push(k); }); return bad; };
  // version 26: the chat is the Coach tab (Me or Team at the top); from live mode it is still a sheet (#coachChat)
  const openChat = async who => { await go(page, 'coach'); await page.click('#coachSeg [data-v="' + (who === 'team' ? 'team' : 'me') + '"]'); await page.waitForFunction(w => { const c = document.getElementById('coachChat'); return c && c.dataset.who === w; }, who === 'team' ? 'team' : 'tyson').catch(() => {}); await page.waitForSelector('#coachChat'); };
  const kvKeys = pre => page.evaluate(p => Object.keys(JSON.parse(localStorage.getItem('ml.kv') || '{}')).filter(k => k.indexOf(p) === 0), pre);
  await section('Q', async () => {
    const STUBQ = ';(' + require('./helpers').capStub.toString() + ')();';
    // consent denied: the chat hides with a short note
    await open({ me: 'tyson', time: NOON, init: 'window.__sampleMode="declined";' + local(chatSeed()) + STUBQ });
    await openChat('me'); const chips = await page.$$eval('#chatChips button', a => a.map(b => b.textContent));
    check('Q the Coach card opens a chat with five quick starts', same(chips, ['What should I do today?', 'A machine is taken', 'I\'m sore', 'Make tomorrow easier', 'How am I doing this month?']), JSON.stringify(chips));
    await page.click('#chatChips button'); await page.waitForSelector('#chatOff');
    const den = await page.evaluate(() => ({ asked: (window.__chatAsked || []).length, box: !!document.getElementById('chatText'), coach: Object.values(window.MorningLaps.state.data.tyson.chat).filter(m => m.role === 'coach' && !m.hello).length })); // version 29: the morning hello is saved with their first message
    check('Q consent declined: the chat hides behind a short note and nothing is asked again', den.asked === 1 && !den.box && den.coach === 0 && /The coach can't answer right now/.test(await txt(page, '#chatOff')), JSON.stringify(den));
    // rate limited: "Try again in a minute", once
    await open({ me: 'tyson', time: NOON, init: 'window.__sampleMode="rate";' + local(chatSeed()) + STUBQ });
    await openChat('me'); await page.fill('#chatText', 'Is 140 right for chest press?'); await page.click('#chatSend'); await page.waitForSelector('#chatBusyNote'); await page.waitForTimeout(1500);
    const rl = await page.evaluate(() => ({ asked: window.__chatAsked.length, note: document.getElementById('chatBusyNote').textContent }));
    check('Q rate limited: "Try again in a minute", and no retry loop', rl.asked === 1 && /^Try again in a minute\./.test(rl.note), JSON.stringify(rl));
    // a reply, with lookups and proposals; only Apply writes the change
    const tmr = THU;
    await open({ me: 'tyson', time: NOON, init: 'window.__sampleMode="ok";window.__chatText="Chest press: 140 again, chase 10s. I put an easier day on Thursday.\\nMEMORY: Tyson asked about tomorrow; easier Thursday proposed.";window.__chatScript=' + JSON.stringify([{ tool: 'look_up', args: { what: 'workouts', from: '2026-11-25', to: WED } }, { tool: 'look_up', args: { what: 'exercise', exercise: 'Chest press machine' } }, { tool: 'look_up', args: { what: 'food', date: WED } }, { tool: 'look_up', args: { what: 'plan', date: tmr } }, { tool: 'plan_day', args: { date: tmr, plan: 'recovery' } }, { tool: 'swap_exercise', args: { from: 'chestpress', to: 'dbbench', when: 'always' } }, { tool: 'plan_workout', args: { date: tmr, title: 'Light day', exercises: [{ exercise: 'legpress', sets: 2, reps: 12, weight: 120 }] } }]) + ';' + local(chatSeed()) + STUBQ });
    await openChat('me'); await watchWrites(page); const planBefore = await kv(page, 'profiles/tyson/plans/' + tmr), swBefore = await page.evaluate(() => JSON.stringify(window.MorningLaps.state.data.tyson.settings.swaps || {}));
    await page.click('#chatChips button[data-text="Make tomorrow easier"]'); await page.waitForSelector('#coachChat .cmsg.coach .ccard');
    const after = await page.evaluate(() => ({ asked: window.__chatAsked[0], out: window.__chatToolOut, msgs: Object.values(window.MorningLaps.state.data.tyson.chat).filter(m => !m.hello).sort((a, b) => a.at < b.at ? -1 : 1), done: (document.querySelector('#coachChat .donecard') || {}).textContent || '', cards: document.querySelectorAll('#coachChat .ccard [data-a="chat-apply"]').length }));
    const w1 = await writes(page), planMid = await kv(page, 'profiles/tyson/plans/' + tmr), swMid = await page.evaluate(() => JSON.stringify(window.MorningLaps.state.data.tyson.settings.swaps || {}));
    check('Q each message is one fresh call with cache: false and the coach\'s tools (lookups, grouped in look_up since version 31, and proposals)', after.asked.cache === false && ['look_up', 'plan_day', 'swap_exercise', 'plan_workout'].every(t => after.asked.tools.includes(t)), JSON.stringify(after.asked.tools));
    check('Q the call carries goals and targets, what the coach knows, the last 4 weeks, today and tomorrow, both scores and Healthplex facts', ['Goals this week:', 'Weekly hard sets', 'Last 4 weeks', 'Today: ', 'Tomorrow: ', 'points this week', '8 laps make a mile', '5:15 a.m. to 10 p.m.', 'Make tomorrow easier'].every(s => after.asked.input.includes(s)), after.asked.input.slice(0, 300));
    // Version 43: look_up has no food any more, so the food lookup (the third) is refused with an error and carries no food
    check('Q the lookups answer from his own log: workouts, an exercise\'s history, his own food, a day\'s plan', Array.isArray(after.out[0].days) && after.out[0].days.length > 0 && after.out[1].exercise === 'Chest press machine' && typeof after.out[2].error === 'string' && !JSON.stringify(after.out[2]).includes(PRIV.tFood) && typeof after.out[3].plan === 'string', JSON.stringify(after.out.slice(0, 4)).slice(0, 300));
    check('Q the reply is saved in his chat with the coach\'s running summary; version 33: the "from now on" swap is applied in the send too, so no card waits for Apply', after.msgs.length === 2 && after.msgs[0].role === 'me' && after.msgs[1].role === 'coach' && /^Chest press: 140 again/.test(after.msgs[1].text) && /easier Thursday/.test(after.msgs[1].memory) && after.cards === 0 && !after.msgs[1].text.includes('MEMORY'), JSON.stringify(after.msgs.map(m => [m.role, m.text.slice(0, 30), m.memory])));
    // version 29: the coach saves the day's plan and the workout as part of the send; version 33: a swap "from now on" is saved in the send as well (settings), with Undo
    check('Q the send saves Thursday\'s plan (the workout, after the easier day) and the swap from now on', !same(planMid, planBefore) && planMid && planMid.by === 'coach' && swMid !== swBefore && JSON.parse(swMid).chestpress === 'dbbench' && w1.every(k => k === 'ml.kv' || k === 'ml.settings'), JSON.stringify([w1, planMid]));
    check('Q a Done card lists all three changes with Undo', /Planned/.test(after.done) && (after.done.match(/Planned/g) || []).length === 2 && /from now on/.test(after.done) && !!(await page.$('#coachChat .donecard [data-a="auto-undo"]')), after.done);
    const p2 = await kv(page, 'profiles/tyson/plans/' + tmr);
    check('Q a swap applies to future workouts; a proposed workout is saved as that day\'s plan', p2.plan === 'lift' && p2.workout.length === 1 && p2.workout[0].key === 'legpress' && p2.workout[0].w === 120, JSON.stringify(p2));
    // privacy: each person's context has none of the other person's sleep, weight or food; the Team chat has none at all
    const ctx = await page.evaluate(() => ({ t: window.MorningLaps.chatContext('tyson'), j: window.MorningLaps.chatContext('jacquie'), team: window.MorningLaps.chatContext('team'), tt: window.MorningLaps.chatTools('team', []).map(x => x.name) }));
    check('Q Tyson\'s chat never carries Jacquie\'s sleep, weight or food', leaks(ctx.t, 'tyson').length === 0 && leaks(after.asked.input, 'tyson').length === 0, JSON.stringify(leaks(ctx.t, 'tyson')));
    check('Q Jacquie\'s chat never carries Tyson\'s sleep, weight or food', leaks(ctx.j, 'jacquie').length === 0, JSON.stringify(leaks(ctx.j, 'jacquie')));
    check('Q the Team chat carries shared stats only: no one\'s sleep, weight or food, and no food lookup', leaks(ctx.team, 'team').length === 0 && !ctx.tt.includes('get_food') && same(ctx.tt, ['get_week_stats', 'get_plans', 'propose_together']) && /points this week/.test(ctx.team), JSON.stringify([leaks(ctx.team, 'team'), ctx.tt]));
    // the Team chat: shared, both read it; a partner day is applied by each of us for our own plan (version 31)
    await closeSheet();
    await page.evaluate(() => { window.__chatAsked = []; window.__chatText = 'Saturday at 9: track for you both, then the whirlpool.\nMEMORY: partner Saturday proposed.'; window.__chatScript = [{ tool: 'get_week_stats', args: {} }, { tool: 'propose_together', args: { date: '2026-12-12', plans: { tyson: 'cardio', jacquie: 'good' }, when: 'am', note: 'Track, then whirlpool' } }]; });
    await openChat('team'); await page.fill('#chatText', 'Partner day Saturday?'); await page.click('#chatSend'); await page.waitForSelector('#coachChat .ccard[data-kind="together"]');
    const tm = await page.evaluate(() => ({ docs: Object.values(window.MorningLaps.state.teamchat), input: window.__chatAsked[0].input }));
    check('Q the Team chat is saved in shared data (teamchat), with who wrote each message', tm.docs.length === 2 && tm.docs.some(m => m.role === 'me' && m.by === 'tyson') && (await kvKeys('teamchat/')).length === 2 && (await kvKeys('profiles/tyson/chat/')).length === 3 /* version 29: his message, the reply, and the morning hello saved with it */, JSON.stringify(tm.docs.map(m => [m.role, m.by])));
    check('Q the Team chat\'s call holds shared stats only', leaks(tm.input, 'team').length === 0, JSON.stringify(leaks(tm.input, 'team')));
    await page.click('#coachChat .ccard[data-kind="together"] [data-a="chat-apply"]'); await page.waitForFunction(() => window.MorningLaps.state.data.tyson.plans['2026-12-12']);
    const mine = await page.evaluate(() => [window.MorningLaps.state.data.tyson.plans['2026-12-12'], window.MorningLaps.state.data.jacquie.plans['2026-12-12'] || null]);
    check('Q a partner day: his Apply saves his own plan only; hers waits for her Apply (version 31)', mine[0].plan === 'cardio' && mine[0].with === 'jacquie' && mine[1] === null, JSON.stringify(mine));
    await closeSheet(); await switchTo(page, 'jacquie'); await openChat('team');
    await page.click('#coachChat .ccard[data-kind="together"] [data-a="chat-apply"]'); await page.waitForFunction(() => window.MorningLaps.state.data.jacquie.plans['2026-12-12']);
    const both = await page.evaluate(() => [window.MorningLaps.state.data.tyson.plans['2026-12-12'], window.MorningLaps.state.data.jacquie.plans['2026-12-12']]);
    check('Q a partner day: once each of us has tapped Apply, both plans are saved, together', both[0].plan === 'cardio' && both[1].plan === 'good' && both[0].with === 'jacquie' && both[1].with === 'tyson', JSON.stringify(both));
    check('Q Jacquie sees the same Team chat', (await page.$$('#coachChat .cmsg')).length === 2); await closeSheet();
    await openChat('me');
    check('Q her own chat is separate: Tyson\'s messages are not in it', (await page.$$('#coachChat .cmsg:not(.hellomsg)')).length === 0 /* version 29: only her own morning hello shows */); await closeSheet();
    // from live mode
    await switchTo(page, 'tyson'); await go(page, 'train'); await page.click('#addBtn'); await page.click('#addLift'); await page.waitForSelector('#liftSheet'); if (!(await page.$('#wmStart'))) await page.click('#kindSeg [data-kind]:not([data-kind="cardio"]):not([data-kind="rest"])'); await page.click('#wmStart');
    await page.waitForFunction(() => window.MorningLaps.wmState() && window.MorningLaps.wmState().view !== 'start'); if (!(await page.$('#wmAsk'))) await page.click('[data-a="wm-next"]'); await page.waitForSelector('#wmAsk');
    await page.click('#wmAsk'); await page.waitForSelector('#chatSheet');
    // version 26: the chat opens as a sheet over the full workout, which keeps running underneath (v26 F checks the same)
    const lv = await page.evaluate(() => ({ live: !!window.MorningLaps.wmState(), wm: !document.getElementById('wm').hidden, tab: window.MorningLaps.state.tab }));
    check('Q "Ask the coach" in live mode keeps the workout running and opens the chat over it', lv.live && lv.wm && lv.tab !== 'coach', JSON.stringify(lv));
  });

  // ---------- S: smoke, both profiles, light and dark ----------
  await section('S', async () => {
    const all = { seen: [], bad: [], wide: [] };
    for (const scheme of ['light', 'dark']) {
      await open({ me: 'tyson', time: NOON, scheme, init: 'window.__sampleMode="ok";window.__chatText="Track walk, 20 minutes. Then the whirlpool.\\nMEMORY: x";window.__chatScript=' + JSON.stringify([{ tool: 'propose_plan', args: { date: THU, plan: 'recovery' } }]) + ';' + local(chatSeed()) + ';(' + require('./helpers').capStub.toString() + ')();' });
      const look = async (name, s) => { const o = await page.evaluate(q => { const e = document.querySelector(q); return e ? { w: Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, e.scrollWidth - e.clientWidth), t: e.textContent, dark: getComputedStyle(document.documentElement).getPropertyValue('--dk').trim() } : null; }, s); const n = scheme + ' ' + name; if (!o) { all.bad.push('missing:' + n); return; } all.seen.push(n); if (o.w > 0) all.wide.push(n + ':' + o.w); if (/undefined|NaN|\[object/.test(o.t)) all.bad.push('text:' + n); if ((o.dark === '1') !== (scheme === 'dark')) all.bad.push('scheme:' + n); if (process.env.ML_SHOTS) await page.screenshot({ path: process.env.ML_SHOTS + '/' + n.replace(/[^a-z0-9]+/gi, '-') + '.png' }); };
      for (const who of ['tyson', 'jacquie']) {
        if (who === 'jacquie') await switchTo(page, 'jacquie');
        await go(page, 'coach'); await look(who + ' coach card', '#coach');
        if (await page.$('[data-a="ci-pick"][data-v="tired"]')) { await page.click('[data-a="ci-pick"][data-v="tired"]'); await page.waitForSelector('#ciPreview'); await look(who + ' tired preview', '#checkin'); await page.click('[data-a="ci-back"]'); await page.waitForSelector('#ciPreview', { state: 'detached' }); }
        await openChat('me'); await look(who + ' empty chat', '#coachChat'); await page.click('#chatChips button'); await page.waitForSelector('#coachChat .cmsg.coach'); await look(who + ' chat with a reply and a card', '#coachChat');
        await openChat('team'); await look(who + ' team chat', '#coachChat');
        await openChat('me'); await page.click('#coachKnowBtn'); /* version 26: the row sits on the Me side of the Coach tab */ await page.waitForSelector('#coachKnow'); await look(who + ' what the coach knows', '#coachKnow'); await closeSheet();
      }
      await ctx.close();
    }
    check('S smoke: the chat, team chat and coach screens drew for both profiles at 390 × 844 in light and in dark (' + all.seen.length + ' screens)', all.bad.length === 0 && all.seen.length >= 20, all.bad.join(' ') + ' | ' + all.seen.length);
    check('S nothing scrolls sideways', all.wide.length === 0, all.wide.join(' '));
  });
  check('no console errors in any section', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

  await browser.close();
  process.exit(finish('version 25 checks') ? 1 : 0);
})();
