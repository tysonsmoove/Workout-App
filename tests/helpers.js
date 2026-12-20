// Shared Playwright helpers for the Morning Laps test suites.
// Serve a doctype-wrapped copy of index.html plus foods.json on http://127.0.0.1:8765 before running.
const { chromium } = require('playwright');
const URL = process.env.ML_URL || 'http://127.0.0.1:8765/index.html';
const results = [];
function check(name, cond, detail) { results.push({ name, ok: !!cond, detail: detail || '' }); if (!cond) console.log('FAIL', name, detail == null ? '' : detail); }
const T = iso => new Date(iso);

// me: profile preselected on this "phone" (null = show the chooser). Celebration pop-ups are closed automatically
// and their titles collected in window.__seen, unless window.__keepOv is set.
// Version 18 moved the typed-in lift log into a sheet, the 7-day strip into the date sheet and the activity menu into
// "Something else". Suites written before that reach for those controls as if they were on the page. With `legacy`
// on (those suites set module.exports.legacyDefault), a call that names one of them opens the sheet it lives in
// first, and a call that names something on the page behind an open lift sheet closes the sheet first. The version
// 18 suite runs with it off and goes through the real buttons.
const LIFT_SEL = /#(w-|r-|tmMin|tmTitle|notes\b|saveBtn|delBtn|kindSeg|statusLine|whyLine|savenote|saveStatus|savebar|countAs|discardDraft|logForm|wmStart|moreLifts|liftSheet|details-|rest\b|restTime|restLabel)|\[data-(menu|usew|same|repeat|collapse|expand|field|prog|sum|last|hold|kind|act=|menufor|optional|ex[=\]])|\.ex\b|\.menu\b|\.menubtn|\.exrx|\.sessopts|\.exlast|\.exhold|\.exprog|\.logrow|\.savebar|\.collapsed-sum|data-a="(stall|timer)|\.sess \.status|#liftDate|\.stall|data-stall/;
const DAY_SEL = /a^/; // version 21: the week strip is on the page, so no sheet has to be opened to reach a day
const ADD_SEL = /data-a="health"|#add(Rest|Lift|Cardio|Recovery|More|Grid)\b/;
const MENU_SEL = /\.act\b|\.acts\b|data-a="(act|surprise|filter|filter-quick|filter-fav|hp-flip|hp-start)"|data-hpback|data-pain|data-tag/;
async function ensure(page, sel, opts) {
  if (!page.__legacy || typeof sel !== 'string' || (opts && (opts.state === 'detached' || opts.state === 'hidden'))) return;
  const lift = LIFT_SEL.test(sel), day = DAY_SEL.test(sel), menu = MENU_SEL.test(sel), add = ADD_SEL.test(sel);
  // a tab change is drawn a moment after the tap that asked for it
  await page.__raw.waitForFunction(() => { const M = window.MorningLaps, h = (location.hash || '#train').slice(1); return !M || M.state.tab === (['train', 'program', 'history', 'fuel', 'coach', 'compete', 'me'].includes(h) ? h : 'train'); }, null, { timeout: 2000 }).catch(() => {});
  const st = await page.evaluate(q => { const M = window.MorningLaps; if (!M || !M.state.pid || !M.state.ready && !document.getElementById('today')) return null; const el = (() => { try { return document.querySelector(q); } catch (e) { return null; } })(), ov = document.getElementById('ov');
    return { tab: M.state.tab, ov: M.state.ov ? M.state.ov.type : '', wm: !!M.wmState(), plan: M.P(M.state.pid).plan, behind: !!(el && !ov.contains(el) && !document.getElementById('toast').contains(el) && !document.getElementById('wm').contains(el)) }; }, sel).catch(() => null);
  if (!st || st.wm) return;
  // the sheets this adapter opens (and the Add sheet on the way to one): any of them can be closed to reach another
  const mine = ['lift', 'day', 'more', 'add'].includes(st.ov), want = lift && st.plan === 'program' ? 'lift' : day ? 'day' : menu ? 'more' : add ? 'add' : '';
  const close = async () => { await page.__raw.evaluate(() => { const b = document.querySelector('#ov [data-a="ov-close"]'); if (b) b.click(); }); await page.__raw.waitForFunction(() => !window.MorningLaps.state.ov); };
  if (st.tab !== 'train') return;
  if (!want) { if (mine && st.behind) await close(); return; }
  if (st.ov === want || (st.ov && !mine)) return;
  if (st.ov) await close();
  if (want === 'lift') { await page.__raw.evaluate(() => window.MorningLaps.openLift()); await page.__raw.waitForSelector('#liftSheet'); if (page.__settle) await page.__settle(); }
  else if (want === 'add') { await page.__raw.click('#addBtn'); await page.__raw.waitForSelector('#addGrid'); }
  else { await page.__raw.click('#addBtn'); await page.__raw.click('#addMore'); await page.__raw.click('#moreAll'); await page.__raw.waitForSelector('#moreList .acts'); }
  if (page.__settle) await page.__settle();
}
function adapt(page) { // wrap the calls that take a selector first
  const raw = {}; page.__raw = raw;
  ['click', 'fill', 'focus', 'press', 'type', 'tap', 'hover', 'check', 'uncheck', 'selectOption', 'dispatchEvent', 'textContent', 'inputValue', 'getAttribute', 'isVisible', '$', '$$', '$eval', '$$eval', 'waitForSelector', 'evaluate', 'waitForFunction', 'reload', 'waitForTimeout'].forEach(k => { raw[k] = page[k].bind(page); });
  ['click', 'fill', 'focus', 'press', 'type', 'tap', 'hover', 'check', 'uncheck', 'selectOption', 'dispatchEvent', 'textContent', 'inputValue', 'getAttribute', 'isVisible', '$', '$$', '$eval', '$$eval'].forEach(k => { page[k] = async (sel, ...a) => { await ensure(page, sel); return raw[k](sel, ...a); }; });
  page.waitForSelector = async (sel, o) => { await ensure(page, sel, o); return raw.waitForSelector(sel, o); };
}
// Open the lift sheet (if it is not open) the way a person does: the day's row, or Add, then Lift.
async function liftSheet(page) {
  const p = page.__raw || page;
  if (await p.$('#liftSheet')) return;
  if (await p.$('#today [data-a="lift-open"]')) await p.click('#today [data-a="lift-open"]'); else { await p.click('#addBtn'); await p.click('#addLift'); }
  await p.waitForSelector('#liftSheet');
}
// A lift, treadmill or rest entry has been saved for the selected day (and its sheet has closed). how: 'synced' or 'local'.
const savedWait = (page, how) => (page.__raw || page).waitForFunction(h => { const M = window.MorningLaps, st = M.state.status[M.state.selDate]; return !M.state.ov && !!st && (h ? st.s === h : st.s === 'synced' || st.s === 'local'); }, how || null);
// Switch Train or Fuel to another day: a pill of the week strip when the strip reaches that day, otherwise the month view.
async function pickDay(page, iso) {
  const p = page.__raw || page;
  if (await p.$('#liftSheet')) { await p.click('#liftClose'); await p.waitForSelector('#liftSheet', { state: 'detached' }); }
  if (await p.$('#dayStrip [data-date="' + iso + '"]')) await p.click('#dayStrip [data-date="' + iso + '"]');
  else {
    await p.click('#monthBtn'); await p.waitForSelector('#monthSheet');
    for (let i = 0; i < 30 && !(await p.$('#monthGrid [data-date="' + iso + '"]')); i++) {
      const dir = await p.evaluate(d => (d.slice(0, 7) < window.MorningLaps.state.ov.ym ? '#monthPrev' : '#monthNext'), iso);
      await p.click(dir);
    }
    await p.click('#monthGrid [data-date="' + iso + '"]');
  }
  await p.waitForFunction(d => window.MorningLaps.state.selDate === d && !window.MorningLaps.state.ov, iso);
}
// A real touch swipe from one point to another, through the browser's own input pipeline.
async function swipe(page, x1, y1, x2, y2, ms = 160, steps = 8) {
  const cdp = page.__cdp || (page.__cdp = await page.context().newCDPSession(page)), wait = ms2 => new Promise(r => setTimeout(r, ms2));
  const pt = (x, y) => [{ x: Math.round(x), y: Math.round(y), id: 1, radiusX: 4, radiusY: 4, force: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(x1, y1) });
  for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps) }); await wait(ms / steps); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function newPage(browser, { time, width = 390, height = 844, init, me = 'tyson', scheme = 'light', reducedMotion = 'no-preference', legacy = module.exports.legacyDefault, device } = {}) {
  const ctx = await browser.newContext(device ? Object.assign({}, require('playwright').devices[device], { colorScheme: scheme, reducedMotion }) : { viewport: { width, height }, isMobile: width < 900, hasTouch: width < 900, deviceScaleFactor: 2, colorScheme: scheme, reducedMotion }); // version 37: a named device (e.g. 'iPhone 15', for WebKit)
  const page = await ctx.newPage();
  if (process.env.ML_TIMEOUT) page.setDefaultTimeout(Number(process.env.ML_TIMEOUT));
  await page.clock.install({ time: time || T('2026-11-03T12:00:00Z') }); // Tue Nov 3, 07:00 Indianapolis
  await page.addInitScript(who => {
    if (who && !localStorage.getItem('ml.me')) localStorage.setItem('ml.me', JSON.stringify(who));
    window.__seen = [];
    window.addEventListener('DOMContentLoaded', () => {
      const ov = document.getElementById('ov'); if (!ov) return;
      const sweep = () => {
        if (window.__keepOv || !ov.classList.contains('center')) return;
        const b = ov.querySelector('[data-a="ov-close"]'), h = ov.querySelector('h2');
        if (b) { window.__seen.push(h ? h.textContent : ''); b.click(); }
      };
      new MutationObserver(sweep).observe(ov, { childList: true, attributes: true });
      sweep(); // one may already be showing by the time the page finishes loading
      // version 34: a past day opens on its recap; the suites written before it go straight to the editor, as a tap on
      // Edit does (window.__keepRecap keeps the recap, for the suites that check it)
      const main = document.getElementById('main');
      if (main) new MutationObserver(() => { const e = !window.__keepRecap && document.getElementById('recapEdit'); if (!e) return; const f = document.activeElement && document.activeElement.id; e.click(); const x = f && document.getElementById(f); if (x && document.activeElement !== x) x.focus(); }).observe(main, { childList: true, subtree: true }); // the focus stays where it was
    });
  }, me);
  if (init) await page.addInitScript(init);
  page.on('pageerror', e => check('no page error', false, e.message));
  page.__legacy = !!legacy; if (legacy) adapt(page);
  // version 26: sheets slide up and live-mode cards slide across (about a quarter second). A measurement waits for the slide to land, as an eye would.
  { const ev = page.evaluate.bind(page), busy = () => ev(() => !!document.getAnimations && document.getAnimations().some(a => /^(sheetUp|pushIn|cardIn[RL]S?|cardOut[RL])$/.test(a.animationName || '') && a.playState === 'running')).catch(() => false);
    const settle = async () => { for (let i = 0; i < 20 && await busy(); i++) await new Promise(r => setTimeout(r, 40)); };
    ['evaluate', '$eval', '$$eval', 'click', 'fill', 'focus', 'type', 'tap', 'check', 'uncheck', 'selectOption'].forEach(k => { const f = page[k]; page[k] = async (...a) => { await settle(); const r = await f.apply(page, a); return r; }; });
    page.__settle = settle; }
  await page.goto(URL);
  // with no profile on this phone the page stays hidden until one is picked, so wait for the chooser instead
  await page.waitForSelector(me ? '#main .card' : '#ov:not([hidden]) [data-a="who-pick"], html:not(.nopid) #main .card');
  return { ctx, page };
}
const val = (page, sel) => page.$eval(sel, el => el.value);
const txt = (page, sel) => page.$eval(sel, el => el.textContent.trim());
const has = (page, sel) => page.$(sel).then(Boolean);
const fill = (page, sel, v) => page.fill(sel, String(v));
async function toastText(page) { await page.waitForSelector('#toast:not([hidden])', { timeout: 4000 }); return txt(page, '#toast'); }
// resolves once the app has routed to the tab and drawn it (the hash alone changes before the redraw)
const go = (page, tab) => page.evaluate(t => { location.hash = t; }, tab).then(() => page.waitForFunction(t => location.hash === '#' + t && window.MorningLaps && window.MorningLaps.state.tab === t && !!document.querySelector('#tabs a.on'), tab));
const cssVar = (page, name) => page.evaluate(n => document.documentElement.style.getPropertyValue(n).trim(), name);
const score = (page, pid) => page.evaluate(p => window.MorningLaps.weekScore(p), pid);
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// An in-memory stand-in for the artifact database, keyed by full document path.
// window.__snapDelay (set before this runs) makes the first snapshots arrive late; window.__failListen() breaks the listeners.
// window.__uid (set before this runs) signs the visitor in as that account, which gives them a private data/users/<uid>/ corner.
function fakeDb() {
  const store = {}, cols = [], docs = {}, errs = [], first = window.__snapDelay || 10; window.__failSet = false; window.__store = store;
  window.__failListen = () => errs.forEach(fn => fn({ code: 'unavailable', message: 'test' }));
  const meta = { fromCache: false, hasPendingWrites: false };
  // version 38: like the real runtime, every snapshot hands back read-only data (a deep-frozen copy), never the stored object.
  // window.__thawDb = true (set before this runs) hands back plain writable objects, as before.
  const freeze = v => { if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
  const snapOf = p => ({ id: p.split('/').pop(), exists: p in store, data: () => (store[p] === undefined ? undefined : window.__thawDb ? store[p] : freeze(JSON.parse(JSON.stringify(store[p])))), metadata: meta });
  const inCol = c => Object.keys(store).filter(k => k.indexOf(c + '/') === 0 && k.slice(c.length + 1).indexOf('/') < 0);
  const colSnap = c => ({ docs: inCol(c).sort().map(snapOf), metadata: meta });
  const notify = () => { cols.forEach(x => x.fn(colSnap(x.c))); Object.keys(docs).forEach(p => docs[p].forEach(fn => fn(snapOf(p)))); };
  window.__remoteSet = (p, d) => { store[p] = d; notify(); }; // a write arriving from the other phone
  window.claude = { use: async n => n === 'db' ? {
    doc: p => ({
      set: async d => { await new Promise(r => setTimeout(r, 20)); if (window.__failSet) throw { code: 'unavailable', message: 'test' }; store[p] = JSON.parse(JSON.stringify(d)); notify(); },
      delete: async () => { delete store[p]; notify(); },
      onSnapshot: (fn, err) => { (docs[p] = docs[p] || []).push(fn); if (err) errs.push(err); setTimeout(() => fn(snapOf(p)), first); return () => {}; }
    }),
    collection: c => ({ onSnapshot: (fn, err) => { cols.push({ c, fn }); if (err) errs.push(err); setTimeout(() => fn(colSnap(c)), first); return () => {}; } })
  } : n === 'user' && window.__uid ? { can: async () => true, id: async () => window.__uid } : null };
}
// Stand-ins for the two optional capabilities, "sample" (ask Claude) and "downloads" (save a file). Run it after
// fakeDb() for an account-mode page; on its own the page stays in browser-only mode, because claude.use("db") is null.
// window.__sampleMode / window.__dlMode (set before this runs, or changed later): 'ok', 'null' (read when the app
// asks for the capability, at load), 'declined', 'rate'. sample also takes 'fail' and 'fenced' (the answer wrapped in other text); downloads also takes 'gone'.
// window.__asked collects every call to Claude (prompt, and the size of each photo sent); window.__saved every file saved.
function capStub() {
  window.__sampleMode = window.__sampleMode || 'ok'; window.__dlMode = window.__dlMode || 'ok';
  window.__asked = []; window.__saved = []; window.__uses = [];
  // which canned answer a prompt gets: the photo sorter, the menu reader, the label reader, or the meal estimate
  const reply = input => (/First decide what the photo shows/.test(input) ? window.__snapReply : /photo of a restaurant menu/.test(input) ? window.__menuReply : /Nutrition Facts/.test(input) ? window.__labelReply : window.__mealReply);
  const ask = async (input, opts) => {
    const list = opts && opts.images ? [].concat(Array.from(opts.images)) : [], imgs = [];
    for (const b of list) { const bm = await createImageBitmap(b); imgs.push({ w: bm.width, h: bm.height, type: b.type, size: b.size }); }
    window.__asked.push({ input: String(input), images: imgs, mode: window.__sampleMode });
    if (window.__sampleMode === 'declined') throw { code: 'not_granted', message: 'the viewer said no' };
    if (window.__sampleMode === 'rate') throw { code: 'rate_limited', message: 'slow down' };
    if (window.__sampleMode === 'fail') throw { code: 'invalid_json', message: 'not JSON', text: 'sorry' };
    if (window.__sampleMode === 'fenced') throw { code: 'invalid_json', message: 'not JSON', text: 'Here is the estimate:\n```json\n' + JSON.stringify(reply(input)) + '\n```' };
    if (list.length && window.__noImages) throw { code: 'images_unavailable', message: 'no images here' };
    return JSON.parse(JSON.stringify(reply(input)));
  };
  // the coach chat (version 25): a call with tools. Records the prompt, the tool names and the options; runs the steps of
  // window.__chatScript (each { tool, args }) through the page's own tool functions; answers window.__chatText.
  const chat = async (input, opts) => {
    (window.__chatAsked = window.__chatAsked || []).push({ input: String(input), tools: opts.tools.map(t => t.name), toolDefs: opts.tools.map(t => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })) /* the lab compares these between builds */, system: opts.system, cache: opts.cache, images: opts.images ? Array.from(opts.images).map(b => ({ type: b.type, size: b.size })) : [] }); // version 31: a photo sent with the message
    if (window.__sampleMode === 'declined') throw { code: 'not_granted', message: 'the viewer said no' };
    if (window.__sampleMode === 'rate') throw { code: 'rate_limited', message: 'slow down' };
    if (window.__sampleMode === 'badimage' && opts.images && opts.images.length) throw { code: 'invalid_request', message: 'the image could not be read' }; // version 43: a failure the photo itself causes
    // version 27: the contract's rules for page tools, checked the way the service does: one bad tool fails the whole call
    const descMax = window.__toolDescMax || 1024, enc = x => new TextEncoder().encode(String(x)).length, names = new Set();
    for (const t of opts.tools) {
      const bad = !/^[A-Za-z0-9_-]{1,128}$/.test(t.name || '') ? 'name' : names.has(t.name) ? 'repeated name' : !t.description || enc(t.description) > descMax ? 'description over ' + descMax + ' bytes'
        : t.inputSchema && (t.inputSchema.type !== 'object' || enc(JSON.stringify(t.inputSchema)) > 4096) ? 'inputSchema over 4096 bytes or not an object' : typeof t.execute !== 'function' ? 'execute' : '';
      names.add(t.name);
      if (bad) { (window.__chatRejected = window.__chatRejected || []).push(t.name); throw { code: 'invalid_request', message: 'tools[' + t.name + ']: ' + bad }; }
    }
    if (opts.tools.length > 16) throw { code: 'invalid_request', message: 'more than 16 tools' };
    if (window.__chatHold) await new Promise(r => { window.__chatRelease = () => { window.__chatHold = false; r(); }; }); // version 28: hold the answer, to see "Coach is typing"
    window.__chatCalls = (window.__chatCalls || 0) + 1; (window.__chatCallAt = window.__chatCallAt || []).push(Date.now());
    if (window.__upstreamFails > 0) { window.__upstreamFails--; throw { code: 'upstream_error', message: 'connection reset' }; }
    const out = []; for (const st of (window.__chatScript || [])) { const t = opts.tools.find(x => x.name === st.tool); if (!t) { out.push({ missing: st.tool }); continue; } try { out.push(await t.execute(st.args || {})); } catch (e) { out.push({ error: String(e && e.message || e) }); } }
    window.__chatToolOut = out;
    const text = window.__chatText || 'Coach here. Keep going.\nMEMORY: They asked for help.';
    if (opts.onText) opts.onText({ text, delta: text });
    return { text, truncated: false };
  };
  const sample = async (input, opts) => (opts && opts.tools ? chat(input, opts) : { text: JSON.stringify(await ask(input, opts)), truncated: false });
  sample.json = ask;
  sample.limits = async () => Object.assign(window.__noImages ? {} : { images: { maxCount: 4, maxInputBytes: 4000000, mediaTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] } }, { maxPromptBytes: 262144, tools: { maxCount: 16 } });
  const downloads = { save: async req => {
    window.__dlTries = (window.__dlTries || 0) + 1;
    if (window.__dlMode === 'declined') throw { code: 'declined', message: 'the viewer said no' };
    if (window.__dlMode === 'rate') throw { code: 'rate_limited', message: 'wait' };
    if (window.__dlMode === 'gone') throw { code: 'unavailable', message: 'not here' };
    window.__saved.push({ filename: req.filename, data: typeof req.data === 'string' ? req.data : await new Response(req.data).text() });
    return { status: 'saved' };
  } };
  // Stored photos. window.__assetMode: unset or 'null' (this viewer is not given the ability), 'ok', or an error code
  // that every upload rejects with. What was uploaded and deleted is kept in window.__assets and window.__assetDel.
  window.__assets = window.__assets || {}; window.__assetDel = window.__assetDel || []; window.__assetUp = window.__assetUp || [];
  const assets = {
    upload: async (blob, opts) => {
      const m = window.__assetMode; if (m && m !== 'ok') throw { code: m, message: 'test' };
      const bm = await createImageBitmap(blob), id = Array.from({ length: 32 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
      window.__assets[id] = { type: (opts && opts.type) || blob.type, size: blob.size, w: bm.width, h: bm.height }; window.__assetUp.push(id);
      return { id, url: '/_blob/' + id, sizeBytes: blob.size, contentType: (opts && opts.type) || blob.type };
    },
    list: async () => ({ assets: Object.keys(window.__assets).map(id => ({ id, url: '/_blob/' + id, contentType: window.__assets[id].type, sizeBytes: window.__assets[id].size, createdAt: '2026-12-09T00:00:00Z' })), usage: { files: Object.keys(window.__assets).length, bytes: 0, maxFiles: 100, maxBytes: 1e9 } }),
    delete: async ref => { const id = String(ref).replace(/^.*\//, ''), had = id in window.__assets; if (window.__assetDelFail) throw { code: window.__assetDelFail, message: 'test' }; delete window.__assets[id]; window.__assetDel.push(id); return { deleted: had }; }
  };
  const prev = window.claude && window.claude.use;
  window.claude = { use: async n => {
    window.__uses.push(n);
    if (n === 'sample') return window.__sampleMode === 'null' ? null : sample;
    if (n === 'downloads') return window.__dlMode === 'null' ? null : downloads;
    if (n === 'assets') return !window.__assetMode || window.__assetMode === 'null' ? null : assets;
    return prev ? prev(n) : null;
  } };
}
// Version 43: Morning Laps tracks workouts only. A check of something that version removed (the Fuel tab, food and water
// logging, nutrition targets, the coach's food side) is retired in its suite with retired(name, why) instead of being
// run. Every retired check is printed with the suite's result, and tests/RETIRED-V43.md lists them all.
const retiredChecks = [];
function retired(name, why) { retiredChecks.push({ name, why: why || '' }); }
function finish(label) {
  const fails = results.filter(r => !r.ok);
  console.log('\n' + label + ': ' + results.length + ' checks, ' + fails.length + ' failed' + (retiredChecks.length ? ', ' + retiredChecks.length + ' retired in Version 43' : ''));
  fails.forEach(f => console.log(' - ' + f.name + ' ' + f.detail));
  retiredChecks.forEach(r => console.log(' retired: ' + r.name + (r.why ? ' (' + r.why + ')' : '')));
  return fails.length;
}
// Version 26: an open History day is a full-screen page, so a different day is opened after going back from this one
async function hiOpen(page, sel) {
  await page.evaluate(s => { const t = document.querySelector(s); const d = t && t.closest('details'); document.querySelectorAll('details.hi[open]').forEach(x => { if (x !== d) x.open = false; }); }, sel);
  await page.click(sel);
}
// Version 35: the Program tab's sections are screens of their own (Exercise guide, Your gym, Morning plan, How it works,
// Program days, Default swaps, Goals and rest timer): open one from its row, and close it again
async function pgOpen(page, k) {
  if (k === 'split') { await pgClose(page); if (!(await page.$('#pgSplitSheet'))) { await page.click('#pgSplitBtn'); await page.waitForSelector('#pgSplitSheet #splitCard'); } return; }
  if (await page.$('#pgSheet[data-pg="' + k + '"]')) return;
  await pgClose(page);
  await page.waitForSelector('[data-a="pg-open"][data-k="' + k + '"]'); await page.click('[data-a="pg-open"][data-k="' + k + '"]'); await page.waitForSelector('#pgSheet[data-pg="' + k + '"]');
}
async function pgClose(page) {
  if (await page.$('#pgSheet')) { await page.click('#ovBack'); await page.waitForFunction(() => !document.getElementById('pgSheet')); }
  if (await page.$('#pgSplitSheet')) { await page.click('#pgSplitSheet [data-a="ov-close"]'); await page.waitForFunction(() => !document.getElementById('pgSplitSheet')); }
}
// Version 35: a planned lift day in the week strip opens its workout preview; "Plan for this day" opens the plan sheet
async function wkPlan(page, d) {
  await page.click('.wkday[data-day="' + d + '"]'); await page.waitForSelector('#planSheet, #pvSheet');
  if (await page.$('#pvSheet')) { await page.click('#pvPlan'); await page.waitForSelector('#planSheet'); }
}
module.exports = { retired, retiredChecks, wkPlan, pgOpen, pgClose, hiOpen, chromium, URL, results, check, T, newPage, val, txt, has, fill, toastText, go, cssVar, score, overflow, fakeDb, capStub, finish, liftSheet, pickDay, swipe, savedWait, legacyDefault: false };
