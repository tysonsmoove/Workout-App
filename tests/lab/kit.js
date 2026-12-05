// The Morning Laps test lab: shared tools for the parity flows (Phase 0) and the iPhone lab (Phase 1).
//
//   world(seed)                 an account database held in Node, shared by every page opened on it (two phones, one log).
//                               It survives page reloads and new browser contexts the way the real account does.
//                               Every snapshot a page gets is a deep-frozen copy, as in the real runtime.
//   open(engine, world, opts)   one phone: WebKit or Chromium with the iPhone 15 profile (touch, real taps, the artifact's
//                               own wrapper with its real meta viewport), a fixed clock, seeded randomness, tripwires.
//   S.step(label)               settle, then record a screenshot, the visible text, the visible markup and the database
//                               writes since the last step.
//
// Tripwires (S.trips): window error, unhandledrejection, console.error, and the Version 37 safety banner.
const fs = require('fs'), path = require('path');
const { chromium, webkit, devices } = require('playwright');
const H = require('../helpers');

const T = iso => new Date(iso);
const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const plus = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const UID = { tyson: 'u-tyson', jacquie: 'u-jacquie' };
const URL = process.env.ML_URL || 'http://127.0.0.1:8765/index.html';

/* ---------- the world: one account database, in Node ---------- */
function world(seed) {
  const W = {
    store: clone(seed || {}), writes: [], pages: new Set(), label: 'boot',
    failSet: null,     // (who, path, n) => code string to reject with, or falsy to let the write through
    setDelay: 20,      // ms a write takes
    seq: 0
  };
  W.push = async (path, except) => { // tell every other page about a change
    const has = path in W.store, data = has ? JSON.stringify(W.store[path]) : null;
    await Promise.all([...W.pages].filter(p => p !== except).map(p => p.evaluate(([a, b, c]) => window.__labPush && window.__labPush(a, b, c), [path, has, data]).catch(() => {})));
  };
  W.set = async (who, path, json, page) => {
    const n = ++W.seq, code = W.failSet && W.failSet(who, path, n);
    if (W.setDelay) await new Promise(r => setTimeout(r, W.setDelay));
    if (code) { W.writes.push({ step: W.label, who, op: 'set-failed', path, code }); return { fail: code }; }
    W.store[path] = JSON.parse(json); W.writes.push({ step: W.label, who, op: 'set', path, data: JSON.parse(json) });
    W.push(path, page); return {};
  };
  W.del = async (who, path, page) => {
    const code = W.failSet && W.failSet(who, path, ++W.seq);
    if (code) { W.writes.push({ step: W.label, who, op: 'delete-failed', path, code }); return { fail: code }; }
    delete W.store[path]; W.writes.push({ step: W.label, who, op: 'delete', path }); W.push(path, page); return {};
  };
  // a write from somewhere else (the other phone in another app, a restore): every page hears about it
  W.remote = async (path, data) => { if (data == null) delete W.store[path]; else W.store[path] = clone(data); await W.push(path, null); };
  W.snapshot = () => clone(W.store);
  W.restore = snap => { Object.keys(W.store).forEach(k => delete W.store[k]); Object.assign(W.store, clone(snap)); };
  return W;
}

// Runs in the page before the app: claude.use('db') and claude.use('user') backed by the world in Node.
// Same timing as tests/helpers.js fakeDb: first snapshots after window.__snapDelay (10 ms), a write takes 20 ms and
// its own snapshot arrives before the write resolves.
function dbStub() {
  const first = window.__snapDelay || 10, meta = { fromCache: false, hasPendingWrites: false };
  let store = null; const cols = [], docs = {}, errs = [];
  const boot = window.__labDump().then(s => { store = JSON.parse(s); window.__store = store; });
  const freeze = v => { if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
  const snapOf = p => ({ id: p.split('/').pop(), exists: p in store, data: () => (store[p] === undefined ? undefined : freeze(JSON.parse(JSON.stringify(store[p])))), metadata: meta });
  const inCol = c => Object.keys(store).filter(k => k.indexOf(c + '/') === 0 && k.slice(c.length + 1).indexOf('/') < 0);
  const colSnap = c => ({ docs: inCol(c).sort().map(snapOf), metadata: meta });
  const notify = p => { // only the listeners the path touches, as the real database does
    cols.forEach(x => { if (p.indexOf(x.c + '/') === 0 && p.slice(x.c.length + 1).indexOf('/') < 0) x.fn(colSnap(x.c)); });
    (docs[p] || []).forEach(fn => fn(snapOf(p)));
  };
  window.__labPush = (p, has, json) => { if (!store) return; if (has) store[p] = JSON.parse(json); else delete store[p]; notify(p); };
  window.__failListen = () => errs.forEach(fn => fn({ code: 'unavailable', message: 'test' }));
  const err = code => ({ code, message: 'lab: ' + code });
  const db = {
    doc: p => ({
      set: async d => { const json = JSON.stringify(d); const r = JSON.parse(await window.__labSet(p, json)); if (r.fail) throw err(r.fail); store[p] = JSON.parse(json); notify(p); },
      delete: async () => { const r = JSON.parse(await window.__labDel(p)); if (r.fail) throw err(r.fail); delete store[p]; notify(p); },
      onSnapshot: (fn, e) => { (docs[p] = docs[p] || []).push(fn); if (e) errs.push(e); boot.then(() => setTimeout(() => fn(snapOf(p)), first)); return () => {}; }
    }),
    collection: c => ({ onSnapshot: (fn, e) => { cols.push({ c, fn }); if (e) errs.push(e); boot.then(() => setTimeout(() => fn(colSnap(c)), first)); return () => {}; } })
  };
  const user = { can: async () => true, id: async () => window.__uid };
  window.claude = { use: async n => (n === 'db' ? (window.__noDb ? null : db) : n === 'user' && window.__uid ? user : null) };
}
// Runs in the page before the app: seeded Math.random and crypto.getRandomValues, the tripwires, a tap tracker.
function pageInit(seed) {
  let a = seed >>> 0;
  const rnd = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  Math.random = rnd;
  try { const g = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = arr => { if (window.__realRandom) return g(arr); for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(rnd() * 256); return arr; }; } catch (e) { /* no crypto here */ }
  window.__trips = [];
  const trip = (kind, msg) => window.__trips.push({ kind, msg: String(msg).slice(0, 600), at: Date.now() });
  window.addEventListener('error', e => trip('error', (e.error && e.error.stack) || e.message));
  window.addEventListener('unhandledrejection', e => { const r = e.reason; trip('unhandledrejection', (r && (r.stack || r.message || JSON.stringify(r))) || r); });
  const ce = console.error.bind(console); console.error = (...xs) => { trip('console.error', xs.map(x => (x && x.stack) || (typeof x === 'object' ? JSON.stringify(x) : x)).join(' ')); ce(...xs); };
}

/* ---------- one phone ---------- */
const ENGINES = { webkit, chromium };
const browsers = {};
async function browser(engine) { return browsers[engine] || (browsers[engine] = await ENGINES[engine].launch()); }
async function closeBrowsers() { await Promise.all(Object.keys(browsers).map(k => browsers[k].close().catch(() => {}))); Object.keys(browsers).forEach(k => delete browsers[k]); }

// The parts of the screen that change on their own (clocks, timers, canvases): masked in screenshots, and left out of
// the text and markup snapshots.
const VOLATILE = ['[data-volatile]'];
// animation names that mean "still arriving"; a step waits for them to finish
const SETTLE_MS = 2500;

async function open(engine, W, opts) {
  opts = opts || {};
  const who = opts.who === undefined ? 'tyson' : opts.who, br = await browser(engine);
  const S = { engine, W, who, trips: [], steps: [], volatile: VOLATILE.slice(), outDir: opts.outDir || null, flow: opts.flow || 'flow', shots: opts.shots !== false, n: 0, opts };
  const dev = Object.assign({}, devices['iPhone 15']); delete dev.defaultBrowserType;
  S.ctx = await br.newContext(Object.assign(dev, { colorScheme: opts.scheme || 'light', reducedMotion: opts.reducedMotion || 'no-preference', timezoneId: 'America/Indiana/Indianapolis', locale: 'en-US' }, opts.context));
  if (opts.storage) await S.ctx.addInitScript(kv => { if (!sessionStorage.getItem('__labSeeded')) { sessionStorage.setItem('__labSeeded', '1'); Object.keys(kv).forEach(k => localStorage.setItem(k, kv[k])); } }, opts.storage);
  const wire = async page => {
    if (opts.timeout) page.setDefaultTimeout(opts.timeout); else page.setDefaultTimeout(Number(process.env.ML_TIMEOUT) || 15000);
    await page.clock.install({ time: opts.time || T('2026-12-09T19:30:00Z') }); // Wed Dec 9, 14:30 in Indianapolis
    await page.exposeFunction('__labDump', () => JSON.stringify(W.store));
    await page.exposeFunction('__labSet', async (p, json) => JSON.stringify(await W.set(S.who, p, json, page)));
    await page.exposeFunction('__labDel', async p => JSON.stringify(await W.del(S.who, p, page)));
    await page.addInitScript(pageInit, opts.seed || 20261209);
    await page.addInitScript(([me, uid, extra]) => { if (me && !localStorage.getItem('ml.me')) localStorage.setItem('ml.me', JSON.stringify(me)); window.__uid = uid; Object.assign(window, extra || {}); }, [opts.me === undefined ? who : opts.me, opts.uid === undefined ? UID[who] || 'u-' + who : opts.uid, opts.globals || null]);
    await page.addInitScript(() => { window.addEventListener('scroll', () => { window.__labScrollAt = window.scrollY; }, { capture: true, passive: true }); }); // what the page has been told about its scroll position (see settle)
    if (opts.db !== false) await page.addInitScript(dbStub);
    if (opts.caps !== false) await page.addInitScript(H.capStub);
    if (opts.init) await page.addInitScript(opts.init);
    page.on('pageerror', e => S.trips.push({ kind: 'pageerror', msg: String(e && e.stack || e).slice(0, 600), step: W.label }));
    page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/i.test(m.text())) S.trips.push({ kind: 'console.error', msg: m.text().slice(0, 600), step: W.label }); });
    W.pages.add(page); page.on('close', () => W.pages.delete(page));
  };
  S.page = await S.ctx.newPage(); await wire(S.page);
  S.M = (fn, arg) => S.page.evaluate(fn, arg);
  S.goto = async () => { await S.page.goto(opts.url || URL); await S.page.waitForSelector(opts.ready || (opts.me === null ? '#ov:not([hidden]) [data-a="who-pick"], html:not(.nopid) #main .card' : '#main .card')); if (opts.me !== null && opts.waitReady !== false) await S.page.waitForFunction(() => window.MorningLaps && window.MorningLaps.state.ready, null, { timeout: 12000 }).catch(() => {}); };
  S.ff = ms => S.page.clock.fastForward(ms);
  // stop the clock: from here time moves only with S.ff, so a slow machine cannot run a toast out before a step
  S.hold = async () => { await S.page.clock.pauseAt(new Date(await S.page.evaluate(() => Date.now()) + 1000)); };
  S.wait = ms => S.page.waitForTimeout(ms);
  // wait until nothing is sliding in: no running finite CSS animation or transition, two frames drawn, fonts in
  S.settle = async () => {
    const t0 = Date.now();
    for (;;) {
      const busy = await S.page.evaluate(() => { const an = document.getAnimations ? document.getAnimations() : []; if (document.querySelector('button:active, a:active, summary:active, label:active, input:active, [data-a]:active, [role="button"]:active')) return true; /* a touch's pressed look lingers a moment after the finger lifts. Only controls count: when the tapped button is redrawn mid-tap, Chromium leaves its plain containers :active until the next touch, and they have no pressed look */ if (Array.prototype.some.call(document.querySelectorAll('link[rel="stylesheet"]'), l => !l.sheet)) return true; /* a font's style sheet is still on its way (picking a font in Me adds one) */ void document.body.offsetWidth; if (document.fonts && document.fonts.status === 'loading') return true; if (Math.abs((window.__labScrollAt || 0) - window.scrollY) > 1) return true; /* the page has moved and its scroll event has not arrived yet (the nav bar's look hangs on it) */ return an.some(a => { if (a.playState !== 'running') return false; const tm = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null; return !tm || tm.iterations !== Infinity; }); }).catch(() => false);
      if (!busy || Date.now() - t0 > SETTLE_MS) break;
      await new Promise(r => setTimeout(r, 50));
    }
    await S.page.evaluate(() => (document.fonts && document.fonts.ready ? document.fonts.ready.then(() => 1) : 1)).catch(() => {});
    await new Promise(r => setTimeout(r, 60));
  };
  // real taps: a touch through the browser's own input pipeline, on what a locator resolves to
  S.loc = sel => (typeof sel === 'string' ? S.page.locator(sel).first() : sel);
  S.tap = async (sel, o) => { await S.loc(sel).tap(o); };
  S.tapXY = (x, y) => S.page.touchscreen.tap(x, y);
  S.fill = async (sel, v) => { await S.loc(sel).fill(String(v)); };
  S.type = async (sel, v) => { await S.loc(sel).tap(); await S.page.keyboard.type(String(v)); };
  S.has = sel => S.page.$(sel).then(Boolean);
  S.visible = sel => S.loc(sel).isVisible().catch(() => false);
  S.waitFor = (sel, o) => S.page.waitForSelector(sel, o);
  S.waitFn = (fn, arg, o) => S.page.waitForFunction(fn, arg, o);
  S.tab = async t => { await S.tap('#tabs a[data-tab="' + t + '"]'); await S.page.waitForFunction(x => window.MorningLaps.state.tab === x && !!document.querySelector('#tabs a.on[data-tab="' + x + '"]'), t); };
  S.hash = async t => { await S.page.evaluate(x => { location.hash = x; }, t); await S.page.waitForFunction(x => window.MorningLaps.state.tab === x, t); };
  // the page goes to the background (another app) for ms of clock time, then comes back
  S.setVisible = vis => S.page.evaluate(v => { window.__vis = v; if (!window.__visHooked) { window.__visHooked = true; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__vis }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__vis === 'hidden' }); } if (v === 'visible') { delete document.visibilityState; delete document.hidden; window.__visHooked = false; } document.dispatchEvent(new Event('visibilitychange')); if (v === 'hidden') window.dispatchEvent(new Event('pagehide')); else { window.dispatchEvent(new Event('pageshow')); window.dispatchEvent(new Event('focus')); } }, vis ? 'visible' : 'hidden');
  S.away = async ms => { await S.setVisible(false); await S.ff(ms); await S.setVisible(true); await S.wait(120); };
  // the keyboard opens over the page: the visual viewport shrinks by px (0 closes it)
  S.keyboard = px => S.page.evaluate(h => { const vv = window.visualViewport; if (!vv) return false; if (!window.__vvH) { window.__vvH = vv.height; Object.defineProperty(vv, 'height', { configurable: true, get: () => window.__vvH - (window.__kb || 0) }); } window.__kb = h; vv.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('resize')); return true; }, px);
  // iOS reloads the page in the background: same phone storage unless wipe, same account
  S.reload = async o => { if (o && o.wipe) await S.page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) { /* none */ } }); await S.page.reload(); await S.page.waitForSelector(o && o.ready || '#main .card, #ov:not([hidden]) .ov, #wm:not([hidden])'); await S.page.waitForFunction(() => window.MorningLaps && window.MorningLaps.state.ready, null, { timeout: 12000 }).catch(() => {}); };
  S.sheetTop = () => S.page.evaluate(() => { document.querySelectorAll('#ov, #ov *').forEach(e => { if (e.scrollTop) e.scrollTop = 0; }); });
  S.pageTrips = () => S.page.evaluate(() => (window.__trips || []).splice(0)).catch(() => []);
  S.banner = () => S.page.evaluate(() => { const e = document.getElementById('errBar'), f = document.getElementById('wmFail'); return (e && !e.hidden ? 'errBar: ' + e.textContent.trim().slice(0, 200) : '') + (f ? ' wmFail: ' + f.textContent.trim().slice(0, 200) : ''); }).catch(() => '');
  S.checkTrips = async label => {
    (await S.pageTrips()).forEach(t => S.trips.push(Object.assign(t, { step: label || W.label })));
    const b = await S.banner(); if (b.trim()) S.trips.push({ kind: 'banner', msg: b.trim(), step: label || W.label });
  };
  // what is on screen: the text a person can read, and the markup that draws it
  S.screen = extra => S.page.evaluate(vol => {
    const skip = el => vol.some(s => { try { return el.matches(s); } catch (e) { return false; } });
    const shown = el => { if (el.hidden) return false; const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden'; };
    // a closed <details> shows its summary and nothing else
    const kids = el => el.tagName === 'DETAILS' && !el.open ? Array.from(el.childNodes).filter(c => c.nodeType === 1 && c.tagName === 'SUMMARY') : Array.from(el.childNodes);
    const text = [], roots = [document.querySelector('.wrap'), document.getElementById('ov'), document.getElementById('gd'), document.getElementById('wm'), document.getElementById('todayPill'), document.getElementById('wmPill'), document.getElementById('tabs'), document.getElementById('toast'), document.getElementById('tipb'), document.getElementById('errBar')].filter(Boolean);
    const walkText = el => {
      if (el.nodeType === 3) { const t = el.nodeValue.replace(/\s+/g, ' ').trim(); if (t) text.push(t); return; }
      if (el.nodeType !== 1 || !shown(el) || skip(el) || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') { text.push('[' + (el.type || el.tagName.toLowerCase()) + (el.type === 'checkbox' || el.type === 'radio' ? (el.checked ? ' on' : ' off') : ' "' + (el.tagName === 'SELECT' ? (el.selectedOptions[0] || {}).textContent || '' : el.value) + '"' + (el.placeholder ? ' ph "' + el.placeholder + '"' : '')) + ']'); return; }
      if (el.tagName === 'svg' || el.tagName === 'SVG' || el.tagName === 'CANVAS') return;
      kids(el).forEach(walkText);
    };
    const strip = el => { // markup without what the lab itself or time adds
      if (el.nodeType === 3) return el.nodeValue.replace(/\s+/g, ' ');
      if (el.nodeType !== 1 || !shown(el)) return '';
      if (skip(el)) return '<' + el.tagName.toLowerCase() + ' volatile>';
      const at = Array.from(el.attributes).filter(a => !/^(style)$/.test(a.name) || el.tagName !== 'HTML').map(a => a.name + '="' + a.value + '"').sort().join(' ');
      if (el.tagName === 'svg' || el.tagName === 'SVG') return '<svg ' + at + '>';
      return '<' + el.tagName.toLowerCase() + (at ? ' ' + at : '') + '>' + kids(el).map(strip).join('') + '</' + el.tagName.toLowerCase() + '>';
    };
    roots.forEach(walkText);
    const M = window.MorningLaps, st = M && M.state;
    return { text, html: roots.map(strip).join('\n'), tab: st ? st.tab : '', ov: st && st.ov ? st.ov.type : '', hash: location.hash, root: document.documentElement.className + ' | ' + ['data-font', 'data-shape', 'data-backdrop', 'data-motion', 'data-fx'].map(k => document.documentElement.getAttribute(k)).join(','), scroll: Math.round(window.scrollY) };
  }, S.volatile.concat(extra || []));
  S.step = async (label, o) => {
    o = o || {}; const i = ++S.n, id = String(i).padStart(3, '0') + '-' + label.replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 60);
    await S.settle();
    const rec = Object.assign({ i, label, id }, await S.screen(o.mask));
    rec.writes = W.writes.filter(w => !w.__seen); rec.writes.forEach(w => { Object.defineProperty(w, '__seen', { value: true, enumerable: false }); });
    rec.writes = rec.writes.map(w => Object.assign({}, w));
    // what was asked of the AI since the last step: the coach's prompt, its tools (names, descriptions, schemas), the estimates' prompts
    rec.ai = await S.page.evaluate(() => { const n = window.__labAiSeen || (window.__labAiSeen = { chat: 0, ask: 0 }), chat = (window.__chatAsked || []).slice(n.chat), ask = (window.__asked || []).slice(n.ask); n.chat += chat.length; n.ask += ask.length;
      return chat.map(c => ({ kind: 'chat', input: c.input, system: c.system, tools: c.toolDefs || c.tools, images: (c.images || []).length })).concat(ask.map(a => ({ kind: 'json', input: a.input, images: (a.images || []).length, mode: a.mode }))); }).catch(() => []);
    if (S.outDir && S.shots && o.shot !== false) {
      const file = path.join(S.outDir, S.flow + '.' + id + '.png');
      const mask = S.volatile.concat(o.mask || []).map(s => S.page.locator(s));
      await S.page.screenshot({ path: file, mask, maskColor: '#ff00ff', animations: 'disabled', caret: 'hide', fullPage: !!o.fullPage }).catch(e => { rec.shotError = String(e.message).split('\n')[0]; });
      rec.shot = path.basename(file);
    }
    await S.checkTrips(label);
    S.steps.push(rec); W.label = label;
    if (S.onStep) await S.onStep(rec, o);
    return rec;
  };
  S.close = async () => { await S.checkTrips('close').catch(() => {}); W.pages.delete(S.page); await S.ctx.close().catch(() => {}); };
  if (opts.goto !== false) await S.goto();
  return S;
}

/* ---------- comparing two recordings ---------- */
// Values that differ between two runs of the same build for no reason a person would see: the time of day inside a
// timestamp, ids made from the clock, elapsed seconds.
function canonWrites(writes) {
  const ids = new Map();
  const idOf = tok => { if (!ids.has(tok)) ids.set(tok, '<id' + (ids.size + 1) + '>'); return ids.get(tok); };
  const fix = (v, key) => {
    if (typeof v === 'string') {
      return v.replace(/(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g, '$1T<time>Z').replace(/\bm[h-z](?=[0-9a-z]*\d)[0-9a-z]{8,13}\b/g, idOf);
    }
    if (typeof v === 'number') { if (v > 1.7e12 && v < 1.9e12) return '<ms>'; return v; }
    if (Array.isArray(v)) return v.map(x => fix(x));
    if (v && typeof v === 'object') { const o = {}; Object.keys(v).sort().forEach(k => { o[fix(k)] = fix(v[k], k); }); return o; }
    return v;
  };
  return writes.map(w => fix({ step: w.step, who: w.who, op: w.op, path: w.path, data: w.data, code: w.code }));
}
const canonText = t => t.map(x => x.replace(/\bm[h-z](?=[0-9a-z]*\d)[0-9a-z]{8,13}\b/g, '<id>'));

/* ---------- seed: six weeks of Tyson's lifting and Jacquie's activities (the version 26 seed, as an account log) ---------- */
const HP = 'Indianapolis Healthplex';
const WEEKS = ['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'];
const FRI = '2026-12-04', WED = '2026-12-09';
const at = (d, hhmmZ) => T(d + 'T' + (hhmmZ || '19:30') + ':00Z');
function seed(opt) {
  opt = opt || {};
  const reps = (n, c) => Array.from({ length: c || 3 }, () => n);
  const SETS = (day, i) => day === 'push' ? { chestpress: { w: 70 + 5 * i, reps: reps(12) }, inclinedb: { w: 25 + 5 * Math.floor(i / 2), reps: reps(10) }, shoulderpress: { w: 50, reps: reps(10) } }
    : day === 'pull' ? { latpull: { w: 80 + 5 * i, reps: reps(12) }, seatedrow: { w: 80 + 5 * i, reps: reps(10) }, dbcurl: { w: 20, reps: reps(11) } }
    : { squat: { w: 95 + 10 * i, reps: reps(10) }, dbrdl: { w: 30 + 5 * i, reps: reps(12) }, legcurl: { w: 60, reps: reps(12) } };
  const lift = (date, day, phase, ex) => ({ v: 2, date, kind: 'strength', day, phase, planned: Object.keys(ex), plannedBase: Object.keys(ex), swaps: {}, ex, qualifies: true, complete: true, treadmill: { minutes: 20, title: '' }, savedAt: date + 'T12:00:00Z', updatedAt: date + 'T12:00:00Z' });
  const tread = (date, phase) => ({ v: 2, date, kind: 'cardio', phase, treadmill: { minutes: 25, title: 'Fitness+ run' }, savedAt: date + 'T12:00:00Z', updatedAt: date + 'T12:00:00Z' });
  const act = (date, a, name, min) => ({ id: 'a-' + a + '-' + date, a, name, min, feel: 'good', hurt: false, note: '', mv: true, at: date + 'T12:00:00Z' });
  const day = (date, acts) => ({ v: 2, date, kind: 'activity', acts, savedAt: date + 'T12:00:00Z', updatedAt: date + 'T12:00:00Z' });
  const s = {};
  WEEKS.forEach((ws, i) => { const ph = i < 2 ? 1 : i === 2 ? 2 : 3, d = n => plus(ws, n);
    s['sessions/' + d(0)] = lift(d(0), 'push', ph, SETS('push', i)); s['sessions/' + d(1)] = tread(d(1), ph); s['sessions/' + d(2)] = lift(d(2), 'pull', ph, SETS('pull', i)); s['sessions/' + d(3)] = tread(d(3), ph);
    s['sessions/' + d(4)] = i === 0 ? tread(d(4), ph) : lift(d(4), 'legs', ph, SETS('legs', i));
    s['profiles/jacquie/sessions/' + d(0)] = day(d(0), [act(d(0), 'walkeasy', 'Easy walk', 20)]);
    s['profiles/jacquie/sessions/' + d(2)] = day(d(2), [act(d(2), 'chairyoga', 'Chair yoga', 20)]);
  });
  s['profiles/jacquie'] = Object.assign({ name: 'Jacquie', place: HP, placeSince: '2026-11-01', body: { sex: 'f', age: 30, heightIn: 64, weightLb: 150, activity: 'light', pace: 'maintain' }, coachMemCaught: '2026-12-01T00:00:00.000Z' }, opt.jProfile);
  s['profiles/tyson'] = Object.assign({ name: 'Tyson', place: HP, placeSince: '2026-11-01', body: { sex: 'm', age: 34, heightIn: 70, weightLb: 190, activity: 'light', pace: 'maintain' }, coachMemCaught: '2026-12-01T00:00:00.000Z' }, opt.tProfile);
  s['comp/settings'] = { start: '2026-10-26', stakes: '' };
  s['profiles/tyson/food/' + plus(WED, -1)] = { v: 1, date: plus(WED, -1), items: [{ id: 'f1', meal: 'l', name: 'Grilled chicken breast', qty: 1, unit: 'serving', n: [280, 52, 0, 6] }], water: 40 };
  s['profiles/jacquie/food/' + plus(WED, -1)] = { v: 1, date: plus(WED, -1), items: [{ id: 'j1', meal: 'l', name: 'JacquieOnly protein bar', qty: 1, unit: 'bar', n: [200, 30, 20, 7] }], water: 20 };
  s['settings/program'] = Object.assign({ startDate: '2026-10-26', goal: 5, maxed: {}, swaps: {}, split: 'full' }, opt.settings);
  // this week up to (not including) the day the flow starts on, unless the flow asks for an empty week
  if (opt.thisWeek !== false) { const ws = '2026-12-07'; s['sessions/' + ws] = lift(ws, 'push', 3, SETS('push', 6)); s['sessions/' + plus(ws, 1)] = tread(plus(ws, 1), 3); s['profiles/jacquie/sessions/' + ws] = day(ws, [act(ws, 'walkeasy', 'Easy walk', 25)]); }
  if (opt.docs) Object.assign(s, typeof opt.docs === 'function' ? opt.docs(s) : opt.docs);
  return s;
}

module.exports = { world, open, browser, closeBrowsers, seed, canonWrites, canonText, clone, plus, T, at, UID, URL, WEEKS, FRI, WED, HP, VOLATILE, H };
