// The checks for version 20: planning ahead. The Tomorrow section of the Today card, the night-before list, the week
// strip and its goal math, shared plans with Join, cheers, the patterns card, and the Sunday coach note.
// Headless browser, browser-only mode, seeded storage: two profiles with six weeks of history, plus check-in picks,
// protein, a deload, plans, long days and cheers. The clock is faked for weekday evenings before and after 5 p.m.,
// Sunday evening and Monday morning; claude.use("sample") is stubbed as available, null, declined and rate limited.
// Run: node tests/v20.test.js   (ML_ONLY=T,W runs just those sections)
const { chromium, check, retired, results, T, newPage, val, txt, has, fill, go, finish } = require('./helpers');
// Version 43: Morning Laps tracks workouts only. The protein line of the patterns card is gone, so its check is retired
// by name (retired()); the seeded food docs stay (old docs are harmless).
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

(async () => {
  const browser = await chromium.launch();
  let ctx, page; const consoleErrors = [];
  const ciOpen = async () => { if (await page.$('#ciFold')) { await page.click('#ciFold'); await page.waitForSelector('#checkin [data-a="ci-pick"]'); } }; // version 32: with a plan showing, the check-in is one row until tapped
  const open = async (opts) => {
    ({ ctx, page } = await newPage(browser, Object.assign({ time: at(WED), width: 390, height: 844 }, opts))); page.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) consoleErrors.push(m.text()); }); page.on('pageerror', e => consoleErrors.push('uncaught: ' + e.message));
    await settled(page); await page.clock.fastForward(2500); // past anything announced on opening
    await page.evaluate(() => { const f = window.MorningLaps.state.fxn; f.burst = 0; f.milestone = 0; window.__off = []; window.__maxY = 0; addEventListener('scroll', () => { window.__maxY = Math.max(window.__maxY, scrollY); }, { passive: true }); });
    return page;
  };
  const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
  const section = async (tag, fn) => {
    if (only && !only.includes(tag)) return;
    try { await fn(); } catch (e) {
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
  // version 26: the day's plan is one row that opens a list sheet
  const planOpen = async scope => { if (await has(page, '#planSheet')) return; await page.click(scope + ' [data-a="dayplan-open"]'); await page.waitForSelector('#planSheet'); };
  const planClose = async () => { if (!(await has(page, '#planSheet'))) return; await page.click('#planSheet [data-a="ov-close"]'); await page.waitForSelector('#planSheet', { state: 'detached' }); };
  // Version 43: the Fuel tab is gone (#fuel lands on Train), so the redraw goes through History instead
  const redraw = async () => { await go(page, 'history'); await go(page, 'train'); };
  const act = (date, a, name, min) => ({ id: 'a-' + a + '-' + date, a, name, min, feel: 'good', hurt: false, note: '', mv: true, at: date + 'T12:00:00Z' });
  // the seed with a little more in it: check-in picks, protein, a deload, plans and long days
  function rich(opt) {
    const docs = seedDocs(opt), S = docs.sessions, food = (pid, d, prot) => { docs.kv['profiles/' + pid + '/food/' + d] = { v: 1, date: d, items: [{ id: 'f' + d, meal: 'd', name: 'Dinner', qty: 1, n: [2000, prot] }], water: 0 }; };
    WEEKS.forEach((ws, i) => { [0, 2, 4].forEach(n => { const r = S[plus(ws, n)]; if (r && r.kind === 'strength') r.checkin = 'strong'; }); if (i >= 2) S[plus(ws, 3)].checkin = 'short'; // Thursdays, 4 of the 6 weeks
      if (i >= 2) { [0, 2, 4].forEach(n => food('tyson', plus(ws, n), 120)); food('tyson', plus(ws, 1), 40); } });
    S[FRI].deload = true; S[FRI].ex.squat.w = 130; // a deload session: lighter, and left out of the trend
    return docs;
  }

  // ---------- T: tonight, tomorrow ----------
  await section('T', async () => {
    for (const [name, time, open5] of [['at noon', NOON, false], ['at 4:59 p.m.', BEFORE5, false], ['at 5:01 p.m.', AFTER5, true]]) {
      await open({ me: 'tyson', time, init: local(rich()) });
      const s = await page.evaluate(() => { const t = document.getElementById('tomorrow'), card = document.getElementById('today'); return t ? { tag: t.tagName, open: t.tagName === 'DETAILS' ? t.open : true, inCard: card.contains(t), afterAdd: !!(document.getElementById('addBtn').compareDocumentPosition(t) & 4), line: (document.getElementById('tmrLine') || document.getElementById('tmrHead')).textContent, h: t.getBoundingClientRect().height } : null; });
      if (!open5) check('T ' + name + ' Tomorrow is one collapsed line in the Today card', s && s.tag === 'DETAILS' && !s.open && s.inCard && s.afterAdd && s.line === 'Tomorrow · Full Body A · about 45 min' && s.h < 60, JSON.stringify(s));
      else check('T ' + name + ' the Tomorrow section is open, under the rows', s && s.tag === 'DIV' && s.inCard && s.afterAdd && s.line === 'Tomorrow · Thu Dec 10' && s.h > 300, JSON.stringify(s));
      if (!open5 && time === NOON) { await page.click('#tomorrow summary'); await planOpen('#tomorrow'); const n6 = (await page.$$('#planSheet [data-a="dayplan-set"]')).length; await planClose(); check('T the collapsed line opens to the same plan row (its list sheet has the six plans) and the list', n6 === 6 && await has(page, '#nightList')); }
      await ctx.close();
    }
    await open({ me: 'tyson', time: EVENING, init: local(rich()) });
    await watchWrites(page);
    const sc0 = await scores(), ses0 = await sessionsRaw();
    await planOpen('#tomorrow'); // version 26: the plan is one row that opens a list sheet
    const t0 = await page.evaluate(() => ({ plan: document.getElementById('tmrPlan').textContent, morning: document.getElementById('tmrMorning').textContent, chips: Array.from(document.querySelectorAll('#planSheet [data-a="dayplan-set"]')).map(b => b.textContent.trim()), on: document.querySelectorAll('#planSheet [data-a="dayplan-set"].on').length, next: window.MorningLaps.DAYS[window.MorningLaps.nextDayKey('2026-12-10')].name }));
    check('T for the lifting program tomorrow shows the next lift and about how long', t0.plan === t0.next + ' · about 45 min not planned yet' && t0.next === 'Full Body A', JSON.stringify(t0));
    check('T one line for the morning, from the morning plan times', t0.morning === 'Healthplex opens 5:15 · up at 6:00 · lights out by 10:30 for 7.5 h', t0.morning);
    check('T his plan chips: Lift, Express, Cardio, Recovery, Rest, Long work day, none chosen yet', same(t0.chips, ['Lift', 'Express', 'Cardio', 'Recovery', 'Rest', 'Long work day']) && t0.on === 0, JSON.stringify(t0.chips));
    check('T showing the evening card wrote nothing', (await writes(page)).length === 0);
    await page.click('#planSheet [data-a="dayplan-set"][data-v="express"]'); await waitPlan('tyson', THU, 'express');
    const p1 = await planDoc('tyson', THU), t1 = await page.evaluate(() => ({ plan: document.getElementById('tmrPlan').textContent, on: Array.from(document.querySelectorAll('#planSheet [data-a="dayplan-set"].on')).map(b => b.dataset.v), when: document.querySelectorAll('#planSheet [data-a="dayplan-when"]').length }));
    check('T a tap on a chip saves the plan at profiles/<pid>/plans/<date>, and nothing else', same(Object.keys(p1).sort(), ['at', 'date', 'plan', 'v']) && p1.plan === 'express' && p1.date === THU && same(await writes(page), ['ml.kv']) && same(await sessionsRaw(), ses0), JSON.stringify(p1));
    check('T the section shows it: Express, about 25 min, planned', t1.plan === 'Express Full Body A · about 25 min planned' && same(t1.on, ['express']) && t1.when === 2, JSON.stringify(t1));
    await planClose();
    check('T choosing a plan changes no score, goal or badge', (await scores()) === sc0);
    // the checklist
    const n0 = await page.evaluate(() => ({ list: Array.from(document.querySelectorAll('#nightList .ntick')).map(b => b.lastElementChild.textContent), on: document.querySelectorAll('#nightList .ntick.on').length, towels: document.getElementById('nightTowels').textContent, roles: Array.from(document.querySelectorAll('#nightList .ntick')).every(b => b.getAttribute('role') === 'checkbox' && b.getAttribute('aria-checked') === 'false') }));
    check('T his night-before list starts with the seven defaults, none ticked, and the towel line under it', same(n0.list, ['Gym bag packed', 'Lock for the locker', 'Shoes', 'Water bottle', 'Pre-workout', 'Fitness+ warm-up picked', 'Lights out by 10:30']) && n0.on === 0 && n0.towels === 'Towels are provided at the Healthplex.' && n0.roles, JSON.stringify(n0));
    const w1 = (await writes(page)).length;
    await page.click('#nightList .ntick:nth-child(1)'); await page.click('#nightList .ntick:nth-child(4)');
    const n1 = await page.evaluate(() => ({ on: Array.from(document.querySelectorAll('#nightList .ntick.on')).map(b => b.lastElementChild.textContent), aria: document.querySelector('#nightList .ntick.on').getAttribute('aria-checked'), ls: JSON.parse(localStorage.getItem('ml.night')), prof: (JSON.parse(localStorage.getItem('ml.kv'))['profiles/tyson'] || {}).night }));
    check('T ticks are kept on this phone only: nothing is saved to the log', same(n1.on, ['Gym bag packed', 'Water bottle']) && n1.aria === 'true' && n1.ls.tyson.d === WED && n1.ls.tyson.on.length === 2 && n1.prof === undefined && (await writes(page)).length === w1, JSON.stringify(n1));
    await page.click('#nightEdit'); await page.waitForSelector('#nightText'); await fill(page, '#nightText', 'Gym bag packed\nLock for the locker\nBadge for work\n\n  Water bottle  '); await page.click('#nightSave');
    await page.waitForFunction(() => Array.isArray((JSON.parse(localStorage.getItem('ml.kv'))['profiles/tyson'] || {}).night));
    const n2 = await page.evaluate(() => ({ list: Array.from(document.querySelectorAll('#nightList .ntick')).map(b => b.lastElementChild.textContent), on: Array.from(document.querySelectorAll('#nightList .ntick.on')).map(b => b.lastElementChild.textContent), prof: JSON.parse(localStorage.getItem('ml.kv'))['profiles/tyson'].night, j: (JSON.parse(localStorage.getItem('ml.kv'))['profiles/jacquie'] || {}).night }));
    check('T the list is editable and saved on that person\'s profile; ticks on things still listed stay', same(n2.prof, ['Gym bag packed', 'Lock for the locker', 'Badge for work', 'Water bottle']) && same(n2.list, n2.prof) && same(n2.on, ['Gym bag packed', 'Water bottle']) && n2.j === undefined && (await scores()) === sc0, JSON.stringify(n2));
    // the next morning
    await page.clock.fastForward('12:00:00'); await redraw();
    await ciOpen(); const m = await page.evaluate(() => ({ today: window.MorningLaps.state.today, sug: Array.from(document.querySelectorAll('#checkin .cic')).map(c => [c.dataset.v, c.classList.contains('sug'), (c.querySelector('.chip') || {}).textContent || '', (c.querySelector('[data-ci-why]') || {}).textContent || '']).filter(x => x[1]), text: document.getElementById('checkin').textContent, ticks: document.querySelectorAll('.ntick.on').length, tmr: (document.getElementById('tmrLine') || {}).textContent }));
    check('T the next morning the check-in starts from the plan: Express is marked "Planned last night", with what was planned in place of the usual reason', m.today === THU && same(m.sug, [['short', true, 'Planned last night', 'Express Full Body A, about 25 min.']]) && !/Suggested/.test(m.text), JSON.stringify(m));
    await page.click('#tomorrow summary');
    check('T checklist ticks start fresh the next day', (await page.$$('#nightList .ntick.on')).length === 0 && (await page.$$('#nightList .ntick')).length === 4);
    await ciOpen(); for (const v of ['strong', 'tired', 'sore', 'rest', 'short']) { await page.click('[data-a="ci-pick"][data-v="' + v + '"]'); await page.waitForSelector('#ciPreview'); }
    check('T every choice can still be tapped: each opened its preview', (await txt(page, '#ciTitle')) === 'Express Full Body A' && (await scores()) !== '');
    await ctx.close();
    // a long work day never starts on a full lift
    const docsL = rich(); docsL.kv['profiles/tyson/plans/' + MON2] = { v: 1, date: MON2, plan: 'long', at: SUN + 'T23:30:00Z' }; docsL.kv['profiles/jacquie/plans/' + MON2] = { v: 1, date: MON2, plan: 'long', at: SUN + 'T23:30:00Z' };
    await open({ me: 'tyson', time: MON_7AM, init: local(docsL) });
    await ciOpen(); const lg = await page.evaluate(() => { const M = window.MorningLaps, base = M.checkinSuggest('tyson', '2026-12-14'), c = Array.from(document.querySelectorAll('#checkin .cic.sug')).map(x => [x.dataset.v, x.querySelector('.chip').textContent, x.querySelector('[data-ci-why]').textContent]);
      const sweep = []; for (let i = 0; i < 14; i++) { const d = new Date(Date.UTC(2026, 11, 14 + i)).toISOString().slice(0, 10); ['tyson', 'jacquie'].forEach(p => { M.state.data[p].plans[d] = { v: 1, date: d, plan: 'long', at: '2026-12-01T00:00:00Z' }; sweep.push(p + ':' + M.ciFrom(p, d).choice); }); }
      return { base: base.choice, c, sweep: Array.from(new Set(sweep)).sort(), tmr: M.planText('tyson', { plan: 'long' }, '2026-12-15') }; });
    check('T a long work day, where the usual suggestion was the full lift, starts on Express instead', lg.base === 'strong' && same(lg.c, [['short', 'Planned last night', 'Long work day: Express, about 25 min.']]), JSON.stringify(lg));
    check('T over two weeks of long days nobody is ever started on a full lift (him: Express or easy cardio; her: easy and short)', lg.sweep.every(x => !/:strong$|:good$/.test(x)) && lg.sweep.length >= 2 && /Express Full Body A, about 25 min, or 20 easy minutes/.test(lg.tmr.time), JSON.stringify(lg.sweep));
    await ctx.close();
    // Friday evening: tomorrow is a weekend
    await open({ me: 'tyson', time: FRI_EVE, init: local(rich()) });
    check('T before a weekend day the morning line uses the 7:00 opening', (await txt(page, '#tmrMorning')) === 'Healthplex opens 7:00 · up at 6:30 · lights out by 10:30 for 7.5 h');
    await ctx.close();
    // Jacquie
    await open({ me: 'jacquie', time: EVENING, init: local(rich()) });
    await planOpen('#tomorrow');
    const j = await page.evaluate(() => { const M = window.MorningLaps, sg = M.checkinSuggest('jacquie', '2026-12-10'), pv = M.ciPreview('jacquie', '2026-12-10', sg.choice); return { plan: document.getElementById('tmrPlan').textContent, pv: pv.title + ' · ' + pv.time, sg: sg.choice, chips: Array.from(document.querySelectorAll('#planSheet [data-a="dayplan-set"]')).map(b => b.dataset.v + ':' + b.textContent.trim()), list: Array.from(document.querySelectorAll('#nightList .ntick')).map(b => b.lastElementChild.textContent), towels: !!document.getElementById('nightTowels'), morning: (document.getElementById('tmrMorning') || {}).textContent }; });
    check('T for pick-your-own tomorrow shows the suggested session', j.sg === 'good' && j.plan === 'Track walk, then the machines · about 25 min not planned yet' && /about 25 min/.test(j.pv), JSON.stringify([j.plan, j.pv, j.sg]));
    check('T Jacquie\'s chips are her own check-in choices plus Rest and Long day, and her list has her four defaults', same(j.chips, ['good:Cardio + machines', 'low:Easy and short', 'sore:Stretch + heat', 'rest:Rest', 'long:Long day']) && same(j.list, ['Gym bag', 'Lock', 'Water bottle', 'Shoes']) && j.towels && j.morning === 'Healthplex opens 5:15', JSON.stringify(j));
    await page.click('#planSheet [data-a="dayplan-set"][data-v="low"]'); await waitPlan('jacquie', THU, 'low'); await planClose();
    await page.clock.fastForward('12:00:00'); await redraw();
    await ciOpen(); const jm = await page.evaluate(() => Array.from(document.querySelectorAll('#checkin .cic.sug')).map(c => [c.dataset.v, c.querySelector('.chip').textContent]));
    check('T her plan shows on her check-in the next morning as "Planned last night" too', same(jm, [['low', 'Planned last night']]), JSON.stringify(jm));
    await page.click('#tomorrow summary'); await planOpen('#tomorrow'); await page.click('#planSheet [data-a="dayplan-set"][data-v="sore"]'); await waitPlan('jacquie', '2026-12-11', 'sore'); await page.click('#planSheet [data-a="dayplan-set"][data-v="sore"]'); await waitPlan('jacquie', '2026-12-11', null);
    check('T a second tap on the chosen chip takes the plan away again', (await planDoc('jacquie', '2026-12-11')) === null && (await page.$$('#planSheet [data-a="dayplan-set"].on')).length === 0);
  });

  // ---------- W: your week ----------
  await section('W', async () => {
    const math = () => page.evaluate(() => { const M = window.MorningLaps, out = {}; ['tyson', 'jacquie'].forEach(p => { const m = M.weekMath(p), s = M.weekScore(p), g = M.weekGoals(p, '2026-12-07'); out[p] = { text: m.text, ok: m.active === s.active && m.lifts === s.lifts && m.goal === g.goal && m.activeLeft === Math.max(0, g.goal - s.active) && m.liftLeft === (g.plan === 'program' ? Math.max(0, g.liftGoal - s.lifts) : 0) && m.met === s.moveFull, m, locked: g.locked }; }); return out; });
    // Wednesday, nothing logged this week
    await open({ me: 'tyson', time: NOON, init: local(rich()) });
    await watchWrites(page); const sc0 = await scores(), ses0 = await sessionsRaw();
    await go(page, 'program'); await page.waitForSelector('#weekPlan');
    const a = await math(), st = () => page.$$eval('#weekStrip .wkday', els => els.map(e => e.dataset.day.slice(8) + ':' + e.dataset.st + ':' + (e.disabled ? 'off' : 'on') + ':' + e.querySelector('.wl').textContent));
    check('W the Program tab has a "This week" strip of 7 days with one line of goal math above it', (await txt(page, '#weekPlan h3')) === 'This week' && (await page.$$('#weekStrip .wkday')).length === 7 && (await page.evaluate(() => !!(document.getElementById('weekMath').compareDocumentPosition(document.getElementById('weekStrip')) & 4))) && (await txt(page, '#weekMath')) === a.tyson.text);
    check('W a fresh week on Wednesday: the math is the locked goal less what is logged, and names the open days', a.tyson.ok && a.tyson.locked && a.tyson.text === '3 lifts and 2 active days to go · Wed, Thu, Fri, Sat and Sun are open' && a.jacquie.ok && a.jacquie.text === '3 active days to go · Wed, Thu, Fri, Sat and Sun are open', JSON.stringify([a.tyson.text, a.jacquie.text, a.tyson.ok, a.jacquie.ok]));
    check('W past days are shown and cannot be planned; today and the days ahead are open', same(await st(), ['07:open:off:Nothing', '08:open:off:Nothing', '09:open:on:Open', '10:open:on:Open', '11:open:on:Open', '12:open:on:Open', '13:open:on:Open']), JSON.stringify(await st()));
    check('W showing the strip wrote nothing', (await writes(page)).length === 0);
    await wkPlan(page, SAT); await page.waitForSelector('#planSheet');
    check('W tapping a day opens its plan with the same chips', (await page.$$eval('#planSheet [data-a="dayplan-set"]', els => els.map(e => e.dataset.v))).join() === 'lift,express,cardio,recovery,rest,long' && (await txt(page, '#planSheet h2')) === 'Plan for Sat Dec 12');
    await page.click('#planSheet [data-a="dayplan-set"][data-v="lift"]'); await waitPlan('tyson', SAT, 'lift'); await page.click('#planSheet [data-a="ov-close"]');
    await wkPlan(page, THU); await page.click('#planSheet [data-a="dayplan-set"][data-v="long"]'); await waitPlan('tyson', THU, 'long'); await page.click('#planSheet .primary');
    const b = await math();
    check('W planned days show as planned, and the open days in the math shrink to match', same((await st()).slice(2), ['09:open:on:Open', '10:planned:on:long work day', '11:open:on:Open', '12:planned:on:Full Body A', '13:open:on:Open']) && b.tyson.text === '3 lifts and 2 active days to go · Wed, Fri and Sun are open' && b.tyson.ok, JSON.stringify([await st(), b.tyson.text]));
    check('W planning a day never writes a session: only the two plan documents were written, and no score moved', same(await sessionsRaw(), ses0) && same(await writes(page), ['ml.kv', 'ml.kv']) && (await scores()) === sc0 && (await ses(page, SAT)) === null);
    await wkPlan(page, SAT); await page.click('#planSheet [data-a="dayplan-set"][data-v="cardio"]'); await waitPlan('tyson', SAT, 'cardio'); await page.click('#planSheet [data-a="dayplan-act"][data-v="hpswim"]'); await page.waitForFunction(() => (JSON.parse(localStorage.getItem('ml.kv'))['profiles/tyson/plans/2026-12-12'] || {}).act === 'hpswim'); await page.click('#planSheet [data-a="dayplan-when"][data-v="pm"]'); await page.waitForFunction(() => (JSON.parse(localStorage.getItem('ml.kv'))['profiles/tyson/plans/2026-12-12'] || {}).when === 'pm');
    check('W a plan can be changed from the strip, down to what and when', (await txt(page, '#planNow')) === 'Lap swim · 20 to 30 min planned' && (await st())[5] === '12:planned:on:lap swim, evening');
    await ctx.close();
    // Wednesday with a lift on Monday and the treadmill on Tuesday
    const d2 = rich(); d2.sessions['2026-12-07'] = Object.assign({}, d2.sessions['2026-11-30'], { date: '2026-12-07', day: 'fba', savedAt: '2026-12-07T12:00:00Z', updatedAt: '2026-12-07T12:00:00Z', ex: { squat: { w: 145, reps: [8, 8, 8] }, dbbench: { w: 30, reps: [10, 10, 10] }, latpull: { w: 110, reps: [10, 10, 10] } }, planned: ['squat', 'dbbench', 'latpull'], plannedBase: ['squat', 'dbbench', 'latpull'] });
    d2.sessions['2026-12-08'] = { v: 2, date: '2026-12-08', kind: 'cardio', phase: 3, treadmill: { minutes: 25, title: '' }, savedAt: '2026-12-08T12:00:00Z', updatedAt: '2026-12-08T12:00:00Z' };
    d2.kv['profiles/tyson/plans/' + THU] = { v: 1, date: THU, plan: 'lift', at: WED + 'T01:00:00Z' };
    await open({ me: 'tyson', time: NOON, init: local(d2) }); await go(page, 'program');
    const c = await math();
    check('W with a lift and a treadmill day logged: "2 lifts and 1 active day to go", and the days that are neither done nor planned', c.tyson.ok && c.tyson.m.lifts === 1 && c.tyson.m.active === 2 && c.tyson.text === '2 lifts and 1 active day to go · Wed, Fri, Sat and Sun are open', JSON.stringify(c.tyson));
    check('W done days show what was logged', same((await st()).slice(0, 4), ['07:done:off:Full Body A', '08:done:off:Treadmill', '09:open:on:Open', '10:planned:on:Full Body B']), JSON.stringify(await st()));
    await ctx.close();
    // Sunday with everything still to do: out of reach
    await open({ me: 'tyson', time: SUN_4PM, init: local(rich()) }); await go(page, 'program');
    const e = await math(), cls = await page.$eval('#weekMath', el => el.className);
    check('W when the goal can\'t be reached any more it says so plainly and points to the team week', e.tyson.ok && e.tyson.m.cant && /^This week's goal can't be reached any more: 3 lifts and 2 active days to go, 1 day left\. The team week is /.test(e.tyson.text) && cls === 'banner', e.tyson.text);
    await ctx.close();
    // a week already met
    const d3 = rich(); ['2026-12-07', '2026-12-08', '2026-12-09'].forEach((d, i) => { d3.kv['profiles/jacquie/sessions/' + d] = { v: 2, date: d, kind: 'activity', acts: [act(d, 'walkeasy', 'Easy walk', 20)], savedAt: d + 'T12:00:00Z', updatedAt: d + 'T12:00:00Z' }; });
    await open({ me: 'jacquie', time: NOON, init: local(d3) }); await go(page, 'program'); await page.waitForSelector('#weekPlan');
    const f = await math();
    check('W Jacquie\'s Plan tab has the strip too; with her 3 active days logged the line says the goal is met', f.jacquie.ok && f.jacquie.m.met && f.jacquie.text === 'This week\'s goal is met: 3 active days.' && (await page.$$('#weekStrip .wkday.done')).length === 3 && (await page.$$eval('#planSheet, #weekStrip .wkday', x => x.length)) === 7, f.jacquie.text);
  });

  // ---------- J: shared plans and cheers ----------
  await section('J', async () => {
    const dj = rich(); dj.kv['profiles/jacquie/plans/' + THU] = { v: 1, date: THU, plan: 'good', when: 'pm', at: WED + 'T20:00:00Z' };
    dj.kv['profiles/jacquie/sessions/' + WED] = { v: 2, date: WED, kind: 'activity', acts: [act(WED, 'hptrack', 'Track walk', 20)], savedAt: WED + 'T15:00:00Z', updatedAt: WED + 'T15:00:00Z' };
    await open({ me: 'tyson', time: EVENING, init: local(dj) });
    await switchTo(page, 'jacquie'); await page.waitForTimeout(300); await switchTo(page, 'tyson'); await page.clock.fastForward(2500);
    await watchWrites(page); const sc0 = await scores(), ses0 = await sessionsRaw();
    const o0 = await page.evaluate(() => ({ line: document.getElementById('tmrOther').firstChild.textContent, join: !!document.getElementById('tmrOtherJoin') }));
    check('J the Tomorrow section shows the other person\'s plan in one line, with Join when it can be done together', o0.line === 'Jacquie: track walk, then the machines, evening' && o0.join, JSON.stringify(o0));
    await page.click('#tmrOtherJoin'); await page.waitForFunction(() => (JSON.parse(localStorage.getItem('ml.kv'))['profiles/jacquie/plans/2026-12-10'] || {}).with === 'tyson');
    const mine = await planDoc('tyson', THU), hers = await planDoc('jacquie', THU), o1 = await page.evaluate(() => ({ state: document.getElementById('tmrState').textContent, plan: document.getElementById('tmrPlan').textContent, chip: !!document.querySelector('#tmrOther [data-together]'), join: !!document.getElementById('tmrOtherJoin'), tog: [window.MorningLaps.together('tyson', '2026-12-10'), window.MorningLaps.together('jacquie', '2026-12-10')] }));
    check('J Join copies the plan for you: the same thing at the same time', mine.plan === 'cardio' && mine.act === 'hptrack' && mine.when === 'pm' && /^Track walk · 20 to 30 min/.test(o1.plan), JSON.stringify(mine));
    check('J and tags both plans as together; her plan is otherwise as she made it', mine.with === 'jacquie' && hers.with === 'tyson' && hers.plan === 'good' && hers.when === 'pm' && hers.at === WED + 'T20:00:00Z' && o1.state === 'planned together' && o1.chip && !o1.join && same(o1.tog, [true, true]), JSON.stringify([hers, o1]));
    check('J joining changed two plan documents and nothing else: no session, no score', same(await sessionsRaw(), ses0) && (await scores()) === sc0 && same(await writes(page), ['ml.kv', 'ml.kv']));
    await planOpen('#tomorrow');
    await page.click('#planSheet [data-a="dayplan-set"][data-v="lift"]'); await waitPlan('tyson', THU, 'lift'); await planClose();
    check('J changing your own plan drops the tag for both', !(await planDoc('tyson', THU)).with && same(await page.evaluate(() => [window.MorningLaps.together('tyson', '2026-12-10'), window.MorningLaps.together('jacquie', '2026-12-10')]), [false, false]) && await has(page, '#tmrOtherJoin'));
    // cheers
    const ot = await page.evaluate(() => ({ head: document.querySelector('#otherToday .eyebrow').textContent, rows: Array.from(document.querySelectorAll('#otherToday .orow')).map(r => r.querySelector('b').textContent + '|' + r.querySelector('.cheerbtn').textContent), under: !!(document.getElementById('today').compareDocumentPosition(document.getElementById('otherToday')) & 4) }));
    check('J under the Today card a small "Jacquie today" line lists what she logged, each with a cheer', ot.head === 'Jacquie today' && same(ot.rows, ['Track walk|👏 Cheer']) && ot.under, JSON.stringify(ot));
    const w0 = (await writes(page)).length;
    await page.click('#otherToday .cheerbtn'); await page.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem('ml.kv'))).some(k => k.indexOf('cheers/') === 0));
    const ck = await page.evaluate(() => { const all = JSON.parse(localStorage.getItem('ml.kv')), k = Object.keys(all).filter(x => x.indexOf('cheers/') === 0); return { keys: k, doc: all[k[0]], btn: document.querySelector('#otherToday .cheerbtn').textContent, pressed: document.querySelector('#otherToday .cheerbtn').getAttribute('aria-pressed'), mine: !!document.getElementById('cheerNews') }; });
    check('J a tap saves the cheer at cheers/<id> with from, to, date and item', ck.keys.length === 1 && ck.doc.from === 'tyson' && ck.doc.to === 'jacquie' && ck.doc.date === WED && ck.doc.item === 'a-hptrack-' + WED && ck.doc.what === 'track walk' && ck.btn === '👏 Cheered · take back' && ck.pressed === 'true' && (await writes(page)).length === w0 + 1, JSON.stringify(ck));
    check('J the sender never sees the cheer line on their own screen, and no score moved', !ck.mine && (await scores()) === sc0);
    await go(page, 'compete'); await page.waitForSelector('#compCheer');
    check('J Compete has the same list, showing the cheer as given', (await txt(page, '#compCheer .cheerbtn')) === '👏 Cheered · take back' && (await txt(page, '#compCheer .eyebrow')) === 'Jacquie today');
    const fx0 = await page.evaluate(() => window.MorningLaps.state.fxn.burst);
    await switchTo(page, 'jacquie'); await page.waitForTimeout(700); // the race lanes on Compete finish drawing for her
    await page.evaluate(() => { window.__anims = []; document.addEventListener('animationstart', e => window.__anims.push(e.animationName), true); });
    await go(page, 'train'); await page.waitForSelector('#cheerNews'); await page.waitForTimeout(300);
    const jn = await page.evaluate(() => ({ lines: Array.from(document.querySelectorAll('#cheerNews .cheerline')).map(p => p.textContent.trim()), inCard: document.getElementById('today').contains(document.getElementById('cheerNews')), burst: window.MorningLaps.state.fxn.burst, anims: window.__anims.filter(a => !/^ml(Fade|Rise)$/.test(a)), other: Array.from(document.querySelectorAll('#otherToday .orow, #otherToday [data-none]')).length }));
    check('J the other person sees "Tyson cheered your track walk" as a quiet line on her Today card: no particles', same(jn.lines, ['👏 Tyson cheered your track walk']) && jn.inCard && jn.burst === fx0 && jn.anims.length === 0, JSON.stringify(jn));
    await redraw(); check('J it stays for this visit', (await page.$$('#cheerNews .cheerline')).length === 1);
    await page.reload(); await settled(page);
    check('J and shows once: after a reload it is not shown again', !(await has(page, '#cheerNews')) && (await page.evaluate(() => (JSON.parse(localStorage.getItem('ml.cheersSeen')) || {}).jacquie.length)) === 1 && (await page.evaluate(() => window.MorningLaps.state.pid)) === 'jacquie');
    // taken back: gone for both
    await switchTo(page, 'tyson'); await go(page, 'train'); await page.click('#otherToday .cheerbtn'); await page.waitForFunction(() => !Object.keys(JSON.parse(localStorage.getItem('ml.kv'))).some(k => k.indexOf('cheers/') === 0));
    check('J a cheer can be taken back: the document is removed and his button is a plain Cheer again', (await txt(page, '#otherToday .cheerbtn')) === '👏 Cheer' && /taken back/.test(await txt(page, '#toast')));
    await page.evaluate(() => localStorage.removeItem('ml.cheersSeen')); await switchTo(page, 'jacquie'); await go(page, 'train'); await page.reload(); await settled(page);
    check('J and on her side, even on a phone that never showed it, there is nothing', !(await has(page, '#cheerNews')));
    await ctx.close();
    // what can and cannot be joined
    const dn = rich(); dn.kv['profiles/jacquie/plans/' + THU] = { v: 1, date: THU, plan: 'sore', at: WED + 'T20:00:00Z' }; dn.kv['profiles/tyson/plans/' + THU] = { v: 1, date: THU, plan: 'lift', at: WED + 'T20:00:00Z' };
    await open({ me: 'tyson', time: EVENING, init: local(dn) });
    check('J a plan that is not something for two has no Join: her stretch', (await page.evaluate(() => document.getElementById('tmrOther').firstChild.textContent)) === 'Jacquie: stretch, then heat' && !(await has(page, '#tmrOtherJoin')));
    await switchTo(page, 'jacquie'); await go(page, 'train');
    check('J nor his lift, seen from her side', (await page.evaluate(() => document.getElementById('tmrOther').firstChild.textContent)) === 'Tyson: Full Body A' && !(await has(page, '#tmrOtherJoin')));
    await planOpen('#tomorrow'); await page.click('#planSheet [data-a="dayplan-set"][data-v="low"]'); await waitPlan('jacquie', THU, 'low'); await planClose(); await switchTo(page, 'tyson'); await go(page, 'train');
    check('J the pool is something for two: her therapy pool walk can be joined', (await page.evaluate(() => document.getElementById('tmrOther').firstChild.textContent)) === 'Jacquie: therapy pool' && await has(page, '#tmrOtherJoin'));
    await page.click('#tmrOtherJoin'); await page.waitForFunction(() => (JSON.parse(localStorage.getItem('ml.kv'))['profiles/tyson/plans/2026-12-10'] || {}).with === 'jacquie');
    const pj = await planDoc('tyson', THU);
    check('J for him the pool lands under Recovery, with the therapy pool chosen', pj.plan === 'recovery' && pj.act === 'hppool' && (await page.evaluate(() => window.MorningLaps.together('tyson', '2026-12-10'))) === true, JSON.stringify(pj));
  });

  // ---------- P: your patterns ----------
  await section('P', async () => {
    await open({ me: 'tyson', time: NOON, init: local(rich()) });
    await watchWrites(page); await go(page, 'history'); await page.waitForSelector('#patterns');
    const p = await page.evaluate(() => ({ lines: Array.from(document.querySelectorAll('#patternList li')).map(l => l.dataset.pat + '|' + l.textContent), raw: window.MorningLaps.patternsFor('tyson'), head: document.querySelector('#patterns h3').textContent }));
    // the same numbers, counted here from the seed
    const exp = await page.evaluate(() => { const M = window.MorningLaps, wk = ['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'], add = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10), S = M.state.data.tyson.sessions;
      const cnt = [0, 1, 2, 3, 4, 5, 6].map(i => wk.filter(w => M.dayInfo('tyson', add(w, i)).active).length), thu = wk.filter(w => (S[add(w, 3)] || {}).checkin === 'short').length;
      const sq = Object.keys(S).sort().filter(d => d >= '2026-10-28' && S[d].ex && S[d].ex.squat && !S[d].deload).map(d => [d, S[d].ex.squat.w]);
      return { cnt, thu, sq }; }); // Version 43: the protein count (fuelParts) is gone with the protein line
    // Version 43: the protein pattern is gone, so the card has three lines: days, pick, lift
    check('P History has a "Your patterns" card with four lines', p.head === 'Your patterns' && p.lines.length === 3 && same(p.lines.map(l => l.split('|')[0]), ['days', 'pick', 'lift']), JSON.stringify(p.lines));
    check('P most and least reliable day match the seed: active Mon to Fri in all six weeks, never on a weekend', same(exp.cnt, [6, 6, 6, 6, 6, 0, 0]) && p.lines[0] === 'days|Most reliable day: Mondays, 6 of the last 6 weeks. Least: Sundays, 0 of 6.', JSON.stringify([exp.cnt, p.lines[0]]));
    check('P the usual check-in pick: "Short on time" on Thursdays, 4 times', exp.thu === 4 && p.lines[1] === 'pick|You pick "Short on time" most on Thursdays: 4 of the last 6.', p.lines[1]);
    check('P one strength trend for a main lift, with the deload session left out', same(exp.sq, [['2026-11-06', 105], ['2026-11-13', 115], ['2026-11-20', 125], ['2026-11-27', 135]]) && p.lines[2] === 'lift|Barbell back squat: 105 → 135 lb since Nov 6.', JSON.stringify([exp.sq, p.lines[2]]));
    retired('P protein: 12 days in range over 4 weeks is 3 days a week', 'Version 43: protein tracking and its pattern line are gone');
    check('P showing the card wrote nothing', (await writes(page)).length === 0);
    await switchTo(page, 'jacquie'); await go(page, 'history');
    const j = await page.$$eval('#patternList li', ls => ls.map(l => l.dataset.pat + '|' + l.textContent));
    check('P Jacquie\'s card is worked out from her own log: her days, and no lines the data does not support', same(j, ['days|Most reliable day: Mondays, 6 of the last 6 weeks. Least: Sundays, 0 of 6.']), JSON.stringify(j));
    await ctx.close();
    // under four weeks of history: nothing at all
    const few = rich(); Object.keys(few.sessions).forEach(d => { if (d < '2026-11-16') delete few.sessions[d]; }); Object.keys(few.kv).forEach(k => { const m = /\/(?:sessions|food)\/(\d{4}-\d\d-\d\d)$/.exec(k); if (m && m[1] < '2026-11-16') delete few.kv[k]; });
    await open({ me: 'tyson', time: NOON, init: local(few) }); await go(page, 'history');
    const n = await page.evaluate(() => ({ card: !!document.getElementById('patterns'), t: window.MorningLaps.patternsFor('tyson').length, j: window.MorningLaps.patternsFor('jacquie').length, first: Object.keys(window.MorningLaps.state.data.tyson.sessions).sort()[0] }));
    check('P with less than 4 weeks of history nothing shows, for either person', !n.card && n.t === 0 && n.j === 0 && n.first === '2026-11-16', JSON.stringify(n));
  });

  // ---------- N: the Sunday coach note ----------
  await section('N', async () => {
    const NOTE = { well: 'Tyson, you were active five days and got to the Healthplex before work.', fix: 'Two lift days, one short of the goal. Put the third on the plan early.', ahead: 'Three lifts with a day between them fits around the 9 a.m. start.', plan: { mon: 'lift', tue: 'lift', wed: 'lift', thu: 'cardio', fri: 'lift', sat: 'cardio', sun: 'party' } };
    const seedN = () => { const d = rich(); ['2026-12-07', '2026-12-09', '2026-12-11'].forEach(x => { d.sessions[x] = { v: 2, date: x, kind: 'cardio', phase: 3, checkin: 'tired', treadmill: { minutes: 25, title: '' }, savedAt: x + 'T12:00:00Z', updatedAt: x + 'T12:00:00Z' }; });
      d.kv['profiles/jacquie/sessions/2026-12-08'] = { v: 2, date: '2026-12-08', kind: 'activity', acts: [act('2026-12-08', 'walkeasy', 'Easy walk', 41)], savedAt: '2026-12-08T12:00:00Z', updatedAt: '2026-12-08T12:00:00Z' };
      d.kv['profiles/tyson/plans/2026-12-15'] = { v: 1, date: '2026-12-15', plan: 'long', at: '2026-12-12T20:00:00Z' }; d.kv['profiles/tyson/plans/2026-12-17'] = { v: 1, date: '2026-12-17', plan: 'rest', at: '2026-12-12T20:01:00Z' }; return d; };
    const init = (mode, docs) => 'window.__sampleMode=' + JSON.stringify(mode) + ';window.__mealReply=' + JSON.stringify(NOTE) + ';' + local(docs || seedN()) + STUB;
    // version 26: the coach note is on the Coach tab
    const card = async () => { await go(page, 'coach'); return page.evaluate(() => { const c = document.getElementById('coachNote'); return c ? { ws: c.dataset.ws, write: !!document.getElementById('noteWrite'), lines: Array.from(c.querySelectorAll('#noteLines li')).map(l => l.textContent), err: (document.getElementById('noteErr') || {}).textContent || '', inCard: document.getElementById('main').contains(c) && window.MorningLaps.state.tab === 'coach' } : null; }); };
    for (const [name, time, want] of [['Sunday at 4 p.m.', SUN_4PM, null], ['Sunday at 6 p.m.', SUN_6PM, MON2], ['Monday morning', MON_7AM, MON2], ['Tuesday morning', TUE_7AM, null]]) {
      await open({ me: 'tyson', time, init: init('ok') });
      const c = await card();
      check('N ' + name + ': ' + (want ? 'the Coach tab shows the Coach note for the week of Dec 14, waiting for a tap' : 'no Coach note'), want ? !!c && c.ws === want && c.write && c.inCard && c.lines.length === 0 : c === null, JSON.stringify(c));
      check('N ' + name + ': nothing was asked of Claude and nothing written just by showing it', (await page.evaluate(() => window.__asked.length)) === 0 && (await kv(page, 'profiles/tyson/notes/' + MON2)) === null);
      await ctx.close();
    }
    await open({ me: 'tyson', time: SUN_6PM, init: init('ok') });
    await watchWrites(page); const sc0 = await scores(), ses0 = await sessionsRaw();
    const facts = await page.evaluate(() => { const M = window.MorningLaps, s = M.weekScore('tyson', '2026-12-07'), j = M.weekScore('jacquie', '2026-12-07'), g = M.liveGoals('tyson'); return { active: s.active, lifts: s.lifts, minutes: s.minutes, jmin: j.minutes, goal: g.goal, liftGoal: g.liftGoal, prompt: M.notePrompt('tyson', '2026-12-14') }; });
    await go(page, 'coach'); await page.click('#noteWrite'); await page.waitForSelector('#noteLines');
    const asked = await page.evaluate(() => window.__asked.map(a => a.input)), doc = await kv(page, 'profiles/tyson/notes/' + MON2), c1 = await card();
    check('N a tap on "Write my note" asks once and shows three short lines: what went well, what to fix, the week ahead', asked.length === 1 && same(c1.lines, [NOTE.well, NOTE.fix, NOTE.ahead]) && !c1.write, JSON.stringify(c1));
    check('N it is stored at profiles/<pid>/notes/<monday>, with a plan chip for each day it gave a valid one for', doc && doc.ws === MON2 && doc.well === NOTE.well && same(doc.plan, { '2026-12-14': 'lift', '2026-12-15': 'lift', '2026-12-16': 'lift', '2026-12-17': 'cardio', '2026-12-18': 'lift', '2026-12-19': 'cardio' }) && same(await writes(page), ['ml.kv']), JSON.stringify(doc));
    const pr = asked[0];
    check('N the request holds that person\'s facts: his name, his week, his goals, his plans and long day', pr === facts.prompt && /Person: Tyson\./.test(pr) && pr.includes(facts.active + ' active days against a goal of ' + facts.goal) && pr.includes(facts.lifts + ' lift days against a goal of ' + facts.liftGoal) && pr.includes(facts.minutes + ' active minutes') && /Check-in picks: Tired, just want to move 3\./.test(pr) && /Days already planned: tue: long, thu: rest\. Open days: mon, wed, fri, sat, sun\./.test(pr) && facts.active === 3 && facts.minutes === 75, pr.slice(0, 700));
    check('N and only his: nothing of Jacquie\'s is in it', !/Jacquie/i.test(pr) && facts.jmin === 41 && !pr.includes('41 ') && !/Easy walk/i.test(pr));
    check('N it asks for JSON only, in plain friendly words with no hype, using the Healthplex and the 9 a.m. start where it helps', /Reply with JSON only/.test(pr) && /"well": "", "fix": "", "ahead": ""/.test(pr) && /No hype/.test(pr) && /Healthplex/.test(pr) && /9 a\.m\./.test(pr) && /Use only the facts above/.test(pr));
    // use this plan
    const use = await page.evaluate(() => ({ btn: document.getElementById('noteUse').textContent, off: document.getElementById('noteUse').disabled, plan: document.getElementById('notePlan').textContent }));
    check('N the note shows its plan and a "Use this plan" button', use.btn === 'Use this plan' && !use.off && use.plan === 'Mon lift · Tue lift · Wed lift · Thu cardio · Fri lift · Sat cardio', JSON.stringify(use));
    const before = { tue: await planDoc('tyson', '2026-12-15'), thu: await planDoc('tyson', '2026-12-17') };
    await page.click('#noteUse'); await page.waitForFunction(() => !!(JSON.parse(localStorage.getItem('ml.kv')))['profiles/tyson/plans/2026-12-19']);
    const after = await page.evaluate(() => { const all = JSON.parse(localStorage.getItem('ml.kv')), o = {}; Object.keys(all).filter(k => k.indexOf('profiles/tyson/plans/') === 0).sort().forEach(k => { o[k.slice(-5)] = all[k].plan + (all[k].by ? ':' + all[k].by : ''); }); return { o, toast: document.getElementById('toast').textContent, btn: (document.getElementById('noteFilled') || {}).textContent, off: !document.getElementById('noteUse'), j: Object.keys(all).filter(k => k.indexOf('profiles/jacquie/plans/') === 0).length }; });
    check('N "Use this plan" fills only the open days: Monday, Wednesday, Friday and Saturday', same(after.o, { '12-14': 'lift:coach', '12-15': 'long', '12-16': 'lift:coach', '12-17': 'rest', '12-18': 'lift:coach', '12-19': 'cardio:coach' }) && /4 open days planned/.test(after.toast) && after.j === 0, JSON.stringify(after));
    check('N it never overwrites a day already planned: the long day and the rest day are byte for byte what they were', same(await planDoc('tyson', '2026-12-15'), before.tue) && same(await planDoc('tyson', '2026-12-17'), before.thu) && after.off && after.btn === 'Every day has a plan or a log.'); // version 22: no dead button, just the line
    check('N the note and its plan changed no session and no score', same(await sessionsRaw(), ses0) && (await scores()) === sc0);
    // at most once a week
    await page.evaluate(() => document.querySelector('[data-a="note-write"]') ? 1 : 0);
    await page.reload(); await settled(page); await page.waitForSelector('#noteLines');
    const again = await page.evaluate(() => ({ asked: window.__asked.length, write: !!document.getElementById('noteWrite'), lines: document.querySelectorAll('#noteLines li').length }));
    check('N it is generated at most once per person per week: after a reload the stored note shows, with no button to write another and nothing asked', again.asked === 0 && !again.write && again.lines === 3 && same(await kv(page, 'profiles/tyson/notes/' + MON2), doc), JSON.stringify(again));
    await page.clock.fastForward('13:00:00'); await redraw();
    check('N on Monday morning it is the same note for the same week', (await card()).ws === MON2 && (await page.$$('#noteLines li')).length === 3 && (await page.evaluate(() => window.__asked.length)) === 0);
    // each person has their own
    await switchTo(page, 'jacquie'); await go(page, 'train');
    const jc = await card();
    check('N Jacquie has her own card, not his note', jc && jc.write && jc.lines.length === 0, JSON.stringify(jc));
    await page.evaluate(() => { window.__mealReply = { well: 'Jacquie, your walk went well.', fix: 'One active day. Aim for three.', ahead: 'Three easy days at the Healthplex.', plan: { mon: 'good', tue: 'rest', wed: 'low', thu: 'rest', fri: 'good', sat: 'lift', sun: 'rest' } }; });
    await go(page, 'coach'); await page.click('#noteWrite'); await page.waitForSelector('#noteLines');
    const jp = await page.evaluate(() => window.__asked[window.__asked.length - 1].input), jd = await kv(page, 'profiles/jacquie/notes/' + MON2);
    check('N her request holds her facts only, and her plan uses her own chips', /Person: Jacquie\./.test(jp) && !/Tyson/.test(jp) && jp.includes('41 active minutes') && !/lift day/.test(jp) && !/9 a\.m\./.test(jp) && jd.plan['2026-12-14'] === 'good' && jd.plan['2026-12-19'] === undefined && same(await kv(page, 'profiles/tyson/notes/' + MON2), doc), jp.slice(0, 400));
    await ctx.close();
    // sample is null, declined, rate limited
    await open({ me: 'tyson', time: SUN_6PM, init: init('null') });
    check('N when sample is null the card is hidden', (await card()) === null && (await page.evaluate(() => window.__uses.includes('sample'))) && (await go(page, 'train'), await has(page, '#tomorrow')));
    await ctx.close();
    await open({ me: 'tyson', time: SUN_6PM, init: init('declined') });
    await go(page, 'coach'); await page.click('#noteWrite'); await page.waitForFunction(() => !document.getElementById('coachNote'));
    check('N when the viewer declines, it says it couldn\'t be written and the card goes away; nothing is stored', /couldn't be written/.test(await txt(page, '#toast')) && (await kv(page, 'profiles/tyson/notes/' + MON2)) === null);
    await ctx.close();
    await open({ me: 'tyson', time: SUN_6PM, init: init('rate') });
    await go(page, 'coach'); await page.click('#noteWrite'); await page.waitForSelector('#noteErr');
    const rl = await card();
    check('N when rate limited, the card says it couldn\'t be written right now and stores nothing', /couldn't be written right now/.test(rl.err) && rl.write && (await kv(page, 'profiles/tyson/notes/' + MON2)) === null && (await page.evaluate(() => window.__asked.length)) === 1, JSON.stringify(rl));
    await page.evaluate(() => { window.__sampleMode = 'ok'; window.__mealReply = { well: 'ok' }; }); await go(page, 'coach'); await page.click('#noteWrite'); await page.waitForFunction(() => window.__asked.length === 2); await page.waitForSelector('#noteErr');
    check('N an answer that is not the three lines asked for is not stored either', (await kv(page, 'profiles/tyson/notes/' + MON2)) === null && /couldn't be written/.test((await card()).err));
  });

  // ---------- R: found in review ----------
  await section('R', async () => {
    // a planned option carries into a pick-your-own check-in
    const d1 = rich(); d1.kv['profiles/jacquie/plans/' + THU] = { v: 1, date: THU, plan: 'low', act: 'hpswim', with: 'tyson', at: WED + 'T23:00:00Z' }; d1.kv['profiles/tyson/plans/' + THU] = { v: 1, date: THU, plan: 'cardio', act: 'hpswim', with: 'jacquie', at: WED + 'T22:30:00Z' };
    await open({ me: 'jacquie', time: T(THU + 'T12:00:00Z'), init: local(d1) });
    await ciOpen(); const sug = await page.evaluate(() => Array.from(document.querySelectorAll('#checkin .cic.sug')).map(c => [c.dataset.v, c.querySelector('.chip').textContent, c.querySelector('[data-ci-why]').textContent]));
    await ciOpen(); await page.click('[data-a="ci-pick"][data-v="low"]'); await page.waitForSelector('#ciPreview');
    const pv = await page.evaluate(() => ({ moves: Array.from(document.querySelectorAll('#ciMoves li')).map(l => l.textContent), plain: window.MorningLaps.ciPreview('jacquie', '2026-12-10', 'low').moves, bike: window.MorningLaps.ciPreview('jacquie', '2026-12-10', 'good', 'hpbike').moves[0] }));
    check('R her joined lap swim is what her check-in opens on the next day, not the default pool walk', same(sug, [['low', 'Planned last night', 'Lap swim with Tyson.']]) && same(pv.moves, ['Lap swim, easy · 15 min']) && same(pv.plain, ['Therapy pool walk · 15 min']) && /^Recumbent bike/.test(pv.bike), JSON.stringify([sug, pv]));
    await page.click('#ciLog'); await page.waitForSelector('#cilogSave');
    check('R and "Log It" logs that activity', (await page.$eval('#cilogOpts0 .on', b => b.textContent)) === 'Lap swim, easy');
    await ctx.close();
    // a lift planned for today moves the rotation on for the days after it, until the evening
    const d2 = rich(); ['2026-12-09', '2026-12-10', '2026-12-11'].forEach(d => { d2.kv['profiles/tyson/plans/' + d] = { v: 1, date: d, plan: 'lift', at: '2026-12-08T23:00:00Z' }; });
    for (const [name, time, want] of [['in the morning', NOON, ['Full Body A', 'Full Body B', 'Full Body A']], ['in the evening, with today\'s lift not logged', EVENING, ['Full Body A', 'Full Body A', 'Full Body B']]]) {
      await open({ me: 'tyson', time, init: local(d2) });
      const got = await page.evaluate(() => ['2026-12-09', '2026-12-10', '2026-12-11'].map(d => window.MorningLaps.planText('tyson', { plan: 'lift' }, d).title));
      check('R three lifts planned in a row, ' + name + ': ' + want.join(', '), same(got, want), JSON.stringify(got));
      await ctx.close();
    }
    // colors of a ticked row and a given cheer; together needs the same time; stored documents that are not what they should be
    const d3 = rich(); d3.kv['profiles/jacquie/sessions/' + WED] = { v: 2, date: WED, kind: 'activity', acts: [act(WED, 'hptrack', 'Track walk', 20)], savedAt: WED + 'T15:00:00Z', updatedAt: WED + 'T15:00:00Z' };
    d3.kv['profiles/jacquie/plans/' + THU] = { v: 1, date: THU, plan: 'good', when: 'pm', at: WED + 'T20:00:00Z' };
    for (let i = 0; i < 5; i++) d3.kv['cheers/jacquie_' + WED + '_x' + i] = { v: 1, from: 'jacquie', to: 'tyson', date: WED, item: 'x' + i, what: 'thing ' + i, at: WED + 'T1' + i + ':00:00Z' };
    await open({ me: 'tyson', time: EVENING, init: local(d3) });
    const five = await page.evaluate(() => Array.from(document.querySelectorAll('#cheerNews .cheerline')).map(p => p.textContent.trim().slice(-7)));
    await page.waitForFunction(() => ((JSON.parse(localStorage.getItem('ml.cheersSeen') || '{}')).tyson || []).length === 5);
    check('R with five new cheers the last three are shown and all five are remembered as shown', same(five, ['thing 2', 'thing 3', 'thing 4']));
    await page.click('#nightList .ntick:nth-child(1)'); await page.click('#otherToday .cheerbtn'); await page.waitForFunction(() => document.querySelector('#otherToday .cheerbtn.on'));
    const col = await page.evaluate(() => { const t = getComputedStyle(document.querySelector('#nightList .ntick.on')), c = getComputedStyle(document.querySelector('#otherToday .cheerbtn.on')), lab = getComputedStyle(document.querySelector('#nightList .ntick.on').lastElementChild); return { tickBg: t.backgroundColor, label: lab.color, cheer: [c.color, c.backgroundColor], card: getComputedStyle(document.getElementById('today')).backgroundColor }; });
    check('R a ticked row keeps the card\'s background and a given cheer keeps readable text', /rgba\(0, 0, 0, 0\)|transparent/.test(col.tickBg) && col.label !== col.card && col.cheer[0] !== col.cheer[1], JSON.stringify(col));
    await page.click('#tmrOtherJoin'); await page.waitForFunction(() => window.MorningLaps.together('tyson', '2026-12-10'));
    await planOpen('#tomorrow');
    await page.click('#planSheet [data-a="dayplan-when"][data-v="am"]'); await page.waitForFunction(() => (JSON.parse(localStorage.getItem('ml.kv'))['profiles/tyson/plans/2026-12-10'] || {}).when === 'am'); await planClose();
    check('R after Join, moving your plan to the morning is no longer "together" for either of you', same(await page.evaluate(() => [window.MorningLaps.together('tyson', '2026-12-10'), window.MorningLaps.together('jacquie', '2026-12-10'), document.getElementById('tmrState').textContent]), [false, false, 'planned']));
    await go(page, 'program'); await wkPlan(page, SAT); await page.waitForSelector('#planSheet');
    await page.evaluate(() => { const M = window.MorningLaps; M.state.data.jacquie.plans['2026-12-12'] = { v: 1, date: '2026-12-12', plan: 'low', at: '2026-12-09T20:00:00Z' }; window.dispatchEvent(new HashChangeEvent('hashchange')); });
    check('R an open plan sheet follows a change made on the other phone', (await page.evaluate(() => (document.getElementById('planOther') || { firstChild: {} }).firstChild.textContent)) === 'Jacquie: therapy pool' && await has(page, '#planOtherJoin'));
    await ctx.close();
    const d4 = rich(); d4.kv['profiles/tyson/plans/' + MON2] = { v: 1, date: MON2, plan: 'cardio', when: 'constructor', at: 'garbage' }; d4.kv['profiles/jacquie/plans/' + MON2] = { v: 1, date: MON2, plan: 'nonsense', at: 5 };
    d4.kv['profiles/tyson/notes/' + MON2] = { v: 1, ws: MON2, well: 'a', fix: 'b', ahead: 'c', plan: { '2026-12-16': 5, 'x': 'lift', '2026-12-17': 'lift' }, at: 'x' }; d4.kv['cheers/odd'] = { v: 1, from: 'jacquie', to: 'tyson', date: 'no', item: '"', what: 7 };
    await open({ me: 'tyson', time: MON_7AM, init: 'window.__sampleMode="ok";' + local(d4) + STUB });
    await ciOpen(); const odd = await page.evaluate(() => ({ sug: Array.from(document.querySelectorAll('#checkin .cic.sug')).map(c => [c.dataset.v, c.querySelector('.chip').textContent]), note: (document.getElementById('notePlan') || {}).textContent, other: !!document.getElementById('tmrOther'), text: document.getElementById('main').textContent }));
    await go(page, 'coach'); Object.assign(odd, await page.evaluate(() => ({ note: (document.getElementById('notePlan') || {}).textContent, text2: document.getElementById('main').textContent }))); await go(page, 'train'); // version 26: the note is on the Coach tab
    check('R stored documents that are not what they should be never stop the page from drawing', same(odd.sug, [['tired', 'Planned']]) && odd.note === 'Thu lift' && !/undefined|NaN|function/.test(odd.text2) && !/undefined|NaN|function/.test(odd.text), JSON.stringify([odd.sug, odd.note]));
    // the note is not asked for before the log is loaded
    await ctx.close();
    await open({ me: 'tyson', time: SUN_6PM, init: 'window.__sampleMode="ok";window.__mealReply={"well":"a","fix":"b","ahead":"c","plan":{}};' + local(rich()) + STUB });
    await page.evaluate(() => { window.MorningLaps.state.ready = false; }); await go(page, 'coach'); await page.click('#noteWrite'); await page.waitForTimeout(200);
    check('R the coach note is not asked for while the log cannot be saved to', (await page.evaluate(() => window.__asked.length)) === 0 && /Still loading/.test(await txt(page, '#toast')) && await has(page, '#noteWrite'));
  });

  // ---------- S: smoke: every tab and every new card and sheet, both profiles, 390 px ----------
  await section('S', async () => {
    const ds = rich(); ds.kv['profiles/jacquie/plans/' + MON2] = { v: 1, date: MON2, plan: 'good', when: 'am', at: SUN + 'T20:00:00Z' }; ds.kv['profiles/tyson/plans/' + MON2] = { v: 1, date: MON2, plan: 'long', at: SUN + 'T20:00:00Z' };
    ds.kv['profiles/tyson/notes/' + MON2] = { v: 1, ws: MON2, well: 'A good week.', fix: 'Sleep earlier.', ahead: 'Three lifts.', plan: { '2026-12-16': 'lift', '2026-12-18': 'lift' }, at: SUN + 'T23:10:00Z' };
    ds.sessions[SUN] = { v: 2, date: SUN, kind: 'cardio', phase: 3, treadmill: { minutes: 25, title: '' }, savedAt: SUN + 'T15:00:00Z', updatedAt: SUN + 'T15:00:00Z' };
    ds.kv['profiles/jacquie/sessions/' + SUN] = { v: 2, date: SUN, kind: 'activity', acts: [act(SUN, 'hptrack', 'Track walk', 20)], savedAt: SUN + 'T15:00:00Z', updatedAt: SUN + 'T15:00:00Z' };
    ds.kv['cheers/jacquie_' + SUN + '_prog'] = { v: 1, from: 'jacquie', to: 'tyson', date: SUN, item: 'prog', what: 'treadmill workout', at: SUN + 'T16:00:00Z' };
    await open({ me: 'tyson', time: SUN_6PM, init: 'window.__sampleMode="ok";' + local(ds) + STUB });
    await switchTo(page, 'jacquie'); await page.waitForTimeout(300); await switchTo(page, 'tyson'); await page.waitForTimeout(500);
    await watchWrites(page);
    const bad = [], wide = [], seen = [], junk = t => /undefined|NaN|\[object/.test(t);
    const look = async (name, sel) => { const o = await page.evaluate(s => { const e = document.querySelector(s); return e ? { w: Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, e.scrollWidth - e.clientWidth), t: e.textContent } : null; }, sel); if (!o) { bad.push('missing:' + name); return; } seen.push(name); if (o.w > 0) wide.push(name + ':' + o.w); if (junk(o.t)) bad.push('text:' + name); };
    for (const who of ['tyson', 'jacquie']) { if (who === 'jacquie') await switchTo(page, 'jacquie');
      // Version 43: Fuel is gone
      for (const tab of ['train', 'program', 'history', /* Version 43: Fuel is gone */ 'compete', 'me']) { await go(page, tab); await look(who + ' ' + tab, '#main'); }
      await go(page, 'train'); await look(who + ' tomorrow', '#tomorrow[data-open]'); await look(who + ' night list', '#night'); await look(who + ' other today', '#otherToday'); await look(who + ' other plan line', '#tmrOther');
      await go(page, 'coach'); if (who === 'tyson') await look('coach note', '#coachNote #noteLines'); else await look('her coach note, not written', '#coachNote #noteWrite'); await go(page, 'train'); if (who === 'tyson') await look('cheer line', '#cheerNews');
      await page.click('#nightEdit'); await page.waitForSelector('#nightText'); await look(who + ' night sheet', '#ov .ov'); await page.click('#ov [data-a="ov-close"]'); await noOv();
      await go(page, 'program'); await look(who + ' week strip', '#weekPlan'); await page.click('.wkday[data-day="' + SUN + '"]:not([disabled]), .wkday.today:not([disabled])').catch(() => {});
      if (await has(page, '#planSheet')) { await look(who + ' plan sheet', '#planSheet'); await page.click('#planSheet [data-a="ov-close"]'); await noOv(); } else seen.push(who + ' plan sheet (today is done)');
      await go(page, 'history'); await look(who + ' patterns', '#patterns'); await go(page, 'compete'); await look(who + ' compete cheers', '#compCheer');
    }
    const w1 = await writes(page); await ctx.close();
    await open({ me: 'tyson', time: MON_7AM, init: 'window.__sampleMode="ok";' + local(ds) + STUB }); await watchWrites(page);
    if (await page.$('#ciFold')) await page.click('#ciFold'); // version 32: with a plan showing, the check-in is one row until tapped
    await ciOpen(); await look('monday check-in from a plan', '#checkin .cic.sug [data-planned]'); await look('monday tomorrow line', 'details#tomorrow'); await page.click('#tomorrow summary'); await look('monday tomorrow opened', '#tomorrow #nightList');
    await go(page, 'program'); await wkPlan(page, '2026-12-16'); await page.waitForSelector('#planSheet'); await look('monday plan sheet', '#planSheet'); await page.click('#planSheet [data-a="ov-close"]'); await noOv();
    await page.waitForTimeout(300);
    // Version 43: the Fuel tab is gone, one screen fewer for each profile (36 became 34)
    check('S smoke: every tab and every new card and sheet drew for both profiles, with nothing broken in the text (' + seen.length + ' screens)', bad.length === 0 && seen.length >= 34, bad.join(' ') + ' | ' + seen.length);
    check('S at 390 px wide nothing scrolls sideways', wide.length === 0, wide.join(' '));
    check('S nothing was written just from showing a screen', w1.length === 0 && (await writes(page)).length === 0, JSON.stringify([w1, await writes(page)]));
  });
  check('no console errors in any section', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

  await browser.close();
  process.exit(finish('version 20 checks') ? 1 : 0);
})();
