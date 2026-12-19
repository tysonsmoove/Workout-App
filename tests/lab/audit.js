#!/usr/bin/env node
// The tap auditor. It replays the flows in tests/lab/flows/ and, on every screen and sheet they reach, taps every
// visible control with a real touch. Each tap must:
//   - not throw, reject, log console.error or raise the safety banner               (tripwire)
//   - do something: navigate, open something, change the screen or write             (dead)
//   - if it did not navigate: leave every scroll position where it was, within 1 px  (scroll)
//     A scrolling area that holds the tapped control may scroll when that keeps the control where it was on the
//     screen, within 1 px (content came or went above it: Log Set under the rest pill). Not for a control that is
//     fixed or sticky (it stays put while the content under it jumps). Tyson, Dec 19.
//   - if it did not navigate and nothing scrolled: leave the tapped control where it was on the screen, within 1 px;
//     a control that only grows or shrinks, or hides itself, has not moved            (moved)
//   - not have the element under the finger replaced between touch and click         (midtap)
//   - if it did not navigate: leave the tapped element in the page, not a new copy   (replaced)
// Before each tap the control is scrolled into view and the page settles. A control whose centre is then off the
// screen (the week strip goes back to its week unless a finger moved it) is scrolled into view again and tapped at
// once, without a settle, as every control was before Dec 19. Known gaps: that tap races the strip's 90 ms return to
// its week, and nothing checks that the finger landed on the control rather than on what the strip put there (both as
// before Dec 19); since the Dec 19 settle, a control clipped by a scrolling area while its centre is on the screen is
// not scrolled again.
//
// A flow is replayed as many times as needed: one replay audits one screen (a tap that leaves the screen is undone
// with Close / Back / the tab bar when that is possible; when it is not, the next replay carries on).
// Controls are audited once per kind of screen (layer + action + value), at most CAP times for rows of a list.
// All the flows of one run share that count (side by side with -j, or one after another), so a control is audited by
// whichever flow reaches it first, and which one that is can change from run to run. The baseline is therefore made
// from audits of all the flows together and of one flow at a time.
//
// Usage: node tests/lab/audit.js [--engine webkit|chromium|both] [-j N] [--out FILE.json] [--max-replays N] [flow ...]
//
// The baseline (tests/lab/audit-baseline.json): the findings of the reference version (Version 40), counted per control
// (kind | screen | action | value | id). The audit fails only on findings that are new or more frequent than that
// baseline; the ones Version 40 already has are listed as "in the baseline" and do not fail.
// Make it from audits of the reference version: node tests/lab/audit.js --make-baseline OUT --from AUDIT.json ... --name N --ref REF
// (each --from adds an audit; a count is the most seen in any one of them: see makeBaseline)
const fs = require('fs'), path = require('path');
const K = require('./kit');
const CAP = 2;
class Stop extends Error {}
function args(argv) { const a = { engines: ['webkit'], jobs: 3, names: [], out: null, maxReplays: 250, url: null, quiet: false, makeBaseline: null, from: [], bname: '', bref: '', baseline: path.join(__dirname, 'audit-baseline.json') }; for (let i = 0; i < argv.length; i++) { const x = argv[i]; if (x === '--engine') { const e = argv[++i]; a.engines = e === 'both' ? ['webkit', 'chromium'] : [e]; } else if (x === '-j') a.jobs = Number(argv[++i]); else if (x === '--out') a.out = argv[++i]; else if (x === '--max-replays') a.maxReplays = Number(argv[++i]); else if (x === '--url') a.url = argv[++i]; else if (x === '--quiet') a.quiet = true; else if (x === '--make-baseline') a.makeBaseline = argv[++i]; else if (x === '--from') a.from.push(argv[++i]); else if (x === '--name') a.bname = argv[++i]; else if (x === '--ref') a.bref = argv[++i]; else if (x === '--baseline') a.baseline = argv[++i]; else a.names.push(x); } return a; }

// ---- in the page ----
// The layer a person can touch right now, its controls, and where everything is scrolled to.
function pageLook() {
  const vis = el => { if (!el || el.hidden) return false; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none' || Number(cs.opacity) === 0) return false; const d = el.closest('details:not([open])'); if (d && !(el.closest('summary') && el.closest('summary').parentElement === d)) return false; if (el.checkVisibility && !el.checkVisibility()) return false; const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const M = window.MorningLaps, st = M && M.state, wm = M && M.wmState && M.wmState();
  const ov = document.getElementById('ov'), gd = document.getElementById('gd'), wmEl = document.getElementById('wm');
  const ovOn = ov && !ov.hidden, gdOn = gd && !gd.hidden, wmOn = wmEl && !wmEl.hidden;
  const sub = el => { const x = el && el.querySelector('[data-pg], [data-view], [data-step]'); return x ? (x.dataset.pg || x.dataset.view || x.dataset.step || '') : ''; };
  let layer, roots;
  if (gdOn) { layer = 'guide'; roots = [gd]; }
  else if (ovOn) { layer = 'sheet:' + (ov.dataset.type || '') + (sub(ov) ? '/' + sub(ov) : ''); roots = [ov]; }
  else if (wmOn && document.getElementById('wmPad')) { layer = 'live:pad'; roots = [document.getElementById('wmPad')]; } // the number pad sits over the live screen
  else if (wmOn) { layer = 'live:' + (wm ? wm.view || '' : '') + (wm && wm.warm ? '/warm' : ''); roots = [wmEl]; }
  else if (document.querySelector('details.hi[open] > .hbody')) { layer = 'tab:history/day'; roots = [document.querySelector('details.hi[open] > .hbody'), document.getElementById('tabs')]; } // an open History day is its own page over the list
  else { layer = 'tab:' + (st ? st.tab : ''); roots = [document.querySelector('.wrap'), document.getElementById('tabs'), document.getElementById('todayPill'), document.getElementById('wmPill'), document.getElementById('toast')].filter(Boolean); }
  const sig = layer + '|' + (st && st.pid || '');
  const vw = window.innerWidth, vh = window.innerHeight, out = [];
  const sel = 'button, a[href], [data-a], [data-date], [data-menu], [data-act], [role="button"], [role="switch"], [role="tab"], [role="menuitem"], summary, input[type="checkbox"], input[type="radio"], label.remsw, label.sw';
  let n = 0;
  document.querySelectorAll('[data-lab-i]').forEach(el => el.removeAttribute('data-lab-i')); // numbers from an earlier look (the page behind a sheet) must not answer for this one
  roots.forEach(root => root.querySelectorAll(sel).forEach(el => {
    if (el.disabled || el.getAttribute('aria-disabled') === 'true' || !vis(el)) return;
    if (el.matches('input[type="file"], a[target="_blank"], a[href^="http"], a[href^="mailto"], a[href^="tel:"]') || el.querySelector('input[type="file"]')) return; // these leave the page or open a picker
    const inner = el.querySelector(sel); if (inner && !el.matches('[data-a], button, a, summary')) return; // a wrapper around the real control
    const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh * 6) return;
    const a = el.dataset.a || (el.dataset.date ? 'date' : el.dataset.menu ? 'menu' : el.dataset.act ? 'act:' + el.dataset.act : el.tagName.toLowerCase() + (el.type ? ':' + el.type : ''));
    const val = el.dataset.v || el.dataset.k || el.dataset.tab || '';
    el.setAttribute('data-lab-i', String(++n));
    out.push({ i: n, a, val, id: el.id || '', text: (el.textContent || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40), on: el.classList.contains('on') || el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-current') === 'true' || el.getAttribute('aria-current') === 'page' || el.checked === true || (el.tagName === 'A' && (el.getAttribute('href') || '').charAt(0) === '#' && el.getAttribute('href') === location.hash), tag: el.tagName.toLowerCase() });
  }));
  return { sig, layer, controls: out };
}
// bring the control to the middle of the screen; the page's own scroll handlers run before pageArm measures anything
// (except for a control pageArm has to scroll into view again: see the header)
function pageShow(i) { const el = document.querySelector('[data-lab-i="' + i + '"]'); if (el) el.scrollIntoView({ block: 'center', inline: 'nearest' }); return !!el; }
// arm the watchers for one tap; returns nothing. window.__labTap collects what happened.
function pageArm(i) {
  const el = document.querySelector('[data-lab-i="' + i + '"]'); if (!el) return null;
  let r = el.getBoundingClientRect();
  // the page put it back off the screen while it settled (the week strip returns to its week unless a finger moved it):
  // bring it into view again and tap it straight away, as a person who just swiped there would
  const off = q => q.left + q.width / 2 < 0 || q.left + q.width / 2 > innerWidth || q.top + q.height / 2 < 0 || q.top + q.height / 2 > innerHeight;
  if (off(r)) { el.scrollIntoView({ block: 'center', inline: 'nearest' }); r = el.getBoundingClientRect(); }
  const x = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 1), y = Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 1);
  const top = document.elementFromPoint(x, y);
  if (!top || !(el === top || el.contains(top) || top.contains(el))) return { covered: (top ? top.tagName + '#' + top.id + '.' + String(top.className).slice(0, 40) : 'nothing') };
  const scrollers = [{ el: null, top: window.scrollY, left: window.scrollX, name: 'window' }];
  document.querySelectorAll('#main *, #ov *, #gd *, #wm *').forEach(s => { if ((s.scrollHeight > s.clientHeight + 1 || s.scrollWidth > s.clientWidth + 1) && /(auto|scroll)/.test(getComputedStyle(s).overflowY + getComputedStyle(s).overflowX)) scrollers.push({ el: s, top: s.scrollTop, left: s.scrollLeft, name: s.tagName.toLowerCase() + (s.id ? '#' + s.id : '') + (s.className ? '.' + String(s.className).split(' ')[0] : '') }); });
  const T = window.__labTap = { el, top, scrollers, r0: { t: r.top, b: r.bottom, l: r.left, r: r.right }, touchTarget: null, clickTarget: null, touchConnectedAtClick: null, clicked: false, muts: 0, x, y };
  const once = (type, fn) => { const h = e => { document.removeEventListener(type, h, true); fn(e); }; document.addEventListener(type, h, true); T['off_' + type] = () => document.removeEventListener(type, h, true); };
  once('touchstart', e => { T.touchTarget = e.target; });
  once('click', e => { T.clicked = true; T.clickTarget = e.target; T.touchConnectedAtClick = T.touchTarget ? T.touchTarget.isConnected : null; });
  T.mo = new MutationObserver(l => { T.muts += l.length; }); T.mo.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
  T.html = document.body.innerHTML.length + ':' + (document.activeElement ? document.activeElement.tagName + document.activeElement.id : '');
  return { x, y };
}
function pageAfter() {
  const T = window.__labTap; if (!T) return null;
  if (T.mo) T.mo.disconnect(); ['touchstart', 'click'].forEach(k => T['off_' + k] && T['off_' + k]());
  const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  // how far the tapped control moved on the screen: a move of the whole box (both edges the same way), not a change of size
  const shift = (a0, b0, a1, b1) => { const da = a1 - a0, db = b1 - b0; return da * db > 0 ? Math.sign(da) * Math.min(Math.abs(da), Math.abs(db)) : 0; };
  // a control that hid itself (display: none) has no box: it went, it did not move
  let moved = null, kept = false;
  if (T.el.isConnected && T.el.getClientRects().length) {
    const r1 = T.el.getBoundingClientRect(); moved = { dy: shift(T.r0.t, T.r0.b, r1.top, r1.bottom), dx: shift(T.r0.l, T.r0.r, r1.left, r1.right) };
    const still = (a0, b0, a1, b1) => Math.min(Math.abs(a1 - a0), Math.abs(b1 - b0)) <= 1; // an edge on each axis stayed where it was (a control that grew while the area scrolled did not)
    kept = still(T.r0.t, T.r0.b, r1.top, r1.bottom) && still(T.r0.l, T.r0.r, r1.left, r1.right);
  }
  // the control scrolls with this area: it is inside it, with nothing fixed or sticky in between (that would stay put while the area scrolls)
  const rides = area => { if (area && !area.contains(T.el)) return false; for (let a = T.el; a && a !== area && a !== document.documentElement; a = a.parentElement) { const p = getComputedStyle(a).position; if (p === 'fixed' || p === 'sticky') return false; } return true; };
  const scroll = T.scrollers.map(s => s.el ? (s.el.isConnected ? { name: s.name, dy: s.el.scrollTop - s.top, dx: s.el.scrollLeft - s.left, keptInPlace: kept && rides(s.el) } : { name: s.name, gone: true }) : { name: 'window', dy: window.scrollY - s.top, dx: window.scrollX - s.left, clamped: window.scrollY < s.top && window.scrollY >= maxY - 1, keptInPlace: kept && rides(null) });
  const r = { moved, clicked: T.clicked, sameTarget: !T.clicked || !T.touchTarget || T.clickTarget === T.touchTarget || T.touchTarget.contains(T.clickTarget) || (T.clickTarget && T.clickTarget.contains(T.touchTarget)), touchConnectedAtClick: T.touchConnectedAtClick, elConnected: T.el.isConnected, muts: T.muts, scroll, htmlChanged: T.html !== document.body.innerHTML.length + ':' + (document.activeElement ? document.activeElement.tagName + document.activeElement.id : '') };
  window.__labTap = null; return r;
}

// ---- in Node ----
async function auditScreen(S, reg, findings, where) {
  const look = async () => S.page.evaluate(pageLook).catch(() => null);
  let L = await look(); if (!L) return { did: 0, left: false };
  const home = L.sig; let did = 0;
  const keyOf = c => home.split('|')[0] + '|' + c.a + '|' + c.val; // per kind of screen, action and value
  const pending = () => L.controls.filter(c => (reg[keyOf(c)] || 0) < (c.id ? 1 : CAP));
  for (let guard = 0; guard < 80; guard++) {
    const todo = pending(); if (!todo.length) return { did, left: false };
    const c = todo[0]; reg[keyOf(c)] = (reg[keyOf(c)] || 0) + 1; did++;
    const what = { flow: where.flow, step: where.step, screen: home, action: c.a, value: c.val, id: c.id, text: c.text };
    const writes0 = S.W.writes.length; await S.pageTrips();
    await S.page.evaluate(pageShow, c.i).catch(() => null); await S.settle(); // a scroll's handlers can change the page (the Coach pin folds): not the tap's doing
    let arm = await S.page.evaluate(pageArm, c.i).catch(() => null);
    if (!arm) { L = await look(); if (!L || L.sig !== home) return { did, left: true }; continue; }
    if (arm.covered) { await S.wait(450); await S.settle(); arm = await S.page.evaluate(pageArm, c.i).catch(() => null); if (!arm) continue; }
    if (arm.covered && process.env.ML_AUDIT_DEBUG) console.log('COVERED', JSON.stringify(what), JSON.stringify(await S.page.evaluate(i => { const el = document.querySelector('[data-lab-i="' + i + '"]'), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, y), tr = t && t.getBoundingClientRect(); return { r: [r.left, r.top, r.width, r.height], y: scrollY, max: document.documentElement.scrollHeight - innerHeight, top: t && t.outerHTML.slice(0, 200), tr: tr && [tr.left, tr.top, tr.width, tr.height], el: el.outerHTML.slice(0, 200), par: el.parentElement.outerHTML.slice(0, 300) }; }, c.i)));
    if (arm.covered) { findings.push(Object.assign({ kind: 'covered', detail: 'under ' + arm.covered }, what)); continue; }
    await S.page.touchscreen.tap(arm.x, arm.y);
    await S.wait(180); await S.ff(450); await S.settle();
    const after = await S.page.evaluate(pageAfter).catch(() => null);
    const trips = await S.pageTrips(), banner = await S.banner();
    trips.forEach(t => findings.push(Object.assign({ kind: 'tripwire', detail: t.kind + ': ' + t.msg.slice(0, 300) }, what)));
    if (banner.trim()) findings.push(Object.assign({ kind: 'tripwire', detail: 'banner: ' + banner.trim() }, what));
    const L2 = await look(); const navigated = !L2 || L2.sig !== home, wrote = S.W.writes.length > writes0;
    if (after) {
      if (!after.clicked && !navigated && !after.muts && !wrote) findings.push(Object.assign({ kind: 'dead', detail: c.on ? 'already selected (allowed)' : 'the tap produced no click and nothing changed', allowed: !!c.on }, what));
      else if (!navigated && !after.muts && !wrote && !after.htmlChanged) findings.push(Object.assign({ kind: 'dead', detail: c.on ? 'already selected (allowed)' : 'nothing changed', allowed: !!c.on }, what));
      if (after.clicked && (after.touchConnectedAtClick === false || !after.sameTarget)) findings.push(Object.assign({ kind: 'midtap', detail: 'the element under the finger was replaced between touch and click' }, what));
      if (!navigated) {
        const retab = (c.tag === 'a' && c.on) || c.a === 'chat-jump' || c.a === 'chat-send'; // the current tab tapped again goes to the top, and the chat goes to its newest message: both on purpose
        const scrolled = after.scroll.filter(s => !s.gone && !s.clamped && !(retab && s.name === 'window') && (Math.abs(s.dy) > 1 || Math.abs(s.dx) > 1));
        const moved = scrolled.filter(s => !s.keptInPlace); // a scroll that kept the tapped control where it was on the screen is not one
        if (moved.length) findings.push(Object.assign({ kind: 'scroll', detail: moved.map(s => s.name + ' moved ' + Math.round(s.dy) + ' px' + (s.dx ? ' / ' + Math.round(s.dx) + ' px across' : '')).join('; ') }, what));
        else if (!after.scroll.some(s => !s.gone && (Math.abs(s.dy) > 1 || Math.abs(s.dx) > 1)) && after.moved && (Math.abs(after.moved.dy) > 1 || Math.abs(after.moved.dx) > 1)) findings.push(Object.assign({ kind: 'moved', detail: 'the tapped control moved on the screen: ' + [Math.abs(after.moved.dy) > 1 ? Math.round(after.moved.dy) + ' px' : '', Math.abs(after.moved.dx) > 1 ? Math.round(after.moved.dx) + ' px across' : ''].filter(Boolean).join(' / ') }, what));
        if (!after.elConnected) findings.push(Object.assign({ kind: 'replaced', detail: 'the tapped element was taken out of the page (a redraw made a new copy, or the row was removed)' }, what));
        const gone = after.scroll.filter(s => s.gone); if (gone.length && after.elConnected) findings.push(Object.assign({ kind: 'replaced', detail: 'a scrolling area was rebuilt: ' + gone.map(s => s.name).join(', ') }, what));
      }
    }
    if (!navigated) { L = L2; continue; }
    // the tap left this screen: try to come back the way a person would
    let back = false;
    if (L2) {
      const lay = L2.sig.split('|')[0];
      const tryTap = async sel => { const el = await S.page.$(sel); if (!el || !(await el.isVisible().catch(() => false))) return false; await el.tap({ timeout: 1500 }).catch(() => {}); await S.wait(150); await S.ff(400); await S.settle(); const L3 = await look(); if (L3 && L3.sig === home) { L = L3; return true; } return false; };
      if (lay.indexOf('sheet:') === 0 || lay === 'guide') back = await tryTap('#gd:not([hidden]) [data-a="guide-close"], #gd:not([hidden]) .xbtn') || await tryTap('#ov:not([hidden]) [data-a="ov-close"]') || await tryTap('#ov:not([hidden]) #ovBack') || await tryTap('#ov:not([hidden]) .xbtn');
      else if (lay === 'tab:history/day') back = await tryTap('details.hi[open] [data-a="hist-back"]');
      else if (lay === 'live:pad') back = await tryTap('#wmPad [data-a="wm-padx"]');
      else if (lay.indexOf('tab:') === 0 && home.indexOf('tab:') === 0) back = await tryTap('#tabs a[data-tab="' + home.split('|')[0].slice(4) + '"]');
    }
    await S.pageTrips();
    if (!back) return { did, left: true };
  }
  return { did, left: false };
}
async function auditFlow(file, engine, o, reg, findings) {
  const flow = require(path.join(__dirname, 'flows', file)), name = flow.name || file.replace(/\.js$/, '');
  let replays = 0, taps = 0, lastError = null;
  for (; replays < o.maxReplays; replays++) {
    const sessions = []; let audited = false, err = null;
    const L = { K, engine, name, audit: true,
      world: seed => K.world(seed),
      open: async (W, opts) => { const S = await K.open(engine, W, Object.assign({ shots: false, flow: name, url: o.url || undefined }, opts)); sessions.push(S);
        S.onStep = async (rec, so) => { if (audited || (so && so.audit === false)) return; const r = await auditScreen(S, reg, findings, { flow: name, step: rec.id }); taps += r.did; if (r.did) { audited = true; throw new Stop(); } };
        return S; } };
    const limit = (flow.timeout || 240) * 1000; let timer;
    try { await Promise.race([flow.run(L), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('flow timed out')), limit); })]); }
    catch (e) { if (!(e instanceof Stop)) err = String(e && e.message || e).split('\n')[0]; }
    clearTimeout(timer);
    for (const S of sessions) await S.close().catch(() => {});
    if (err) { lastError = err; if (!audited) break; }
    if (!audited) break; // a whole replay with nothing left to tap
  }
  if (replays >= o.maxReplays) findings.push({ kind: 'incomplete', detail: 'still finding controls after ' + o.maxReplays + ' replays: raise --max-replays', flow: name, step: '', screen: '', action: '', value: '', id: '', text: '' }); // never a silent stop
  return { flow: name, engine, replays, taps, error: lastError };
}
// one control, for the baseline: what kind of finding, on which screen, which action and value, which id
const ctlKey = f => [f.kind, f.screen, f.action, f.value, f.id].join(' | ');
const countKeys = findings => { const m = {}; findings.filter(f => !f.allowed).forEach(f => { const k = ctlKey(f); m[k] = (m[k] || 0) + 1; }); return m; };
// findings over the baseline: a control with more findings of a kind than the reference version had
function overBaseline(findings, base) {
  const seen = {}, over = [];
  findings.filter(f => !f.allowed).forEach(f => { const k = ctlKey(f); seen[k] = (seen[k] || 0) + 1; if (!base || seen[k] > (base[k] || 0)) over.push(f); });
  return over;
}
function makeBaseline(a) {
  const out = { name: a.bname, ref: a.bref, note: 'Findings of ' + a.bname + ' (' + a.bref + '), counted per control: kind | screen | action | value | id. The tap check fails only on findings that are new or more frequent than this.' };
  // Several audits make one baseline: a count is the most seen in any one of them (an audit of all the flows together,
  // or of one flow at a time with its own count of taps), so every count is one a real run of the reference version
  // showed. Counts are not added up across audits: the taps on a control are shared by its kinds of finding, both
  // profiles and the flows, and a later tap can depend on an earlier one by the same flow (open, then close).
  const most = {};
  a.from.forEach(file => { const j = JSON.parse(fs.readFileSync(file, 'utf8')); Object.keys(j).forEach(e => {
    const m = countKeys(j[e].findings), t = most[e] = most[e] || {};
    Object.keys(m).forEach(k => { t[k] = Math.max(t[k] || 0, m[k]); });
  }); });
  Object.keys(most).forEach(e => { out[e] = Object.keys(most[e]).sort().reduce((o, k) => { o[k] = most[e][k]; return o; }, {}); });
  fs.writeFileSync(a.makeBaseline, JSON.stringify(out, null, 1) + '\n'); console.log('baseline written: ' + a.makeBaseline);
}
async function main(a) {
  const files = fs.readdirSync(path.join(__dirname, 'flows')).filter(f => /\.js$/.test(f)).sort().filter(f => !a.names.length || a.names.some(n => f.indexOf(n) === 0));
  const result = {};
  for (const engine of a.engines) {
    const reg = {}, findings = [], rows = [], q = files.slice();
    await Promise.all(Array.from({ length: a.jobs }, async () => { while (q.length) { const r = await auditFlow(q.shift(), engine, a, reg, findings); rows.push(r); if (!a.quiet) console.log((r.error ? 'note' : 'ok  ') + ' ' + engine.padEnd(8) + ' ' + r.flow.padEnd(28) + String(r.taps).padStart(5) + ' taps in ' + String(r.replays + 1).padStart(3) + ' replays' + (r.error ? '  (last replay ended: ' + r.error + ')' : '')); } }));
    const by = {}; findings.filter(f => !f.allowed).forEach(f => { by[f.kind] = (by[f.kind] || 0) + 1; });
    const baseFile = a.baseline && fs.existsSync(a.baseline) ? JSON.parse(fs.readFileSync(a.baseline, 'utf8')) : null, base = baseFile ? baseFile[engine] || {} : null;
    const over = overBaseline(findings, base).map(f => Object.assign({ overBaseline: true }, f)), overBy = {}; over.forEach(f => { overBy[f.kind] = (overBy[f.kind] || 0) + 1; });
    result[engine] = { taps: rows.reduce((n, r) => n + r.taps, 0), controls: Object.keys(reg).length, findings, by, over, overBy, baseline: baseFile ? baseFile.name : null, rows };
    console.log('\ntap audit (' + engine + '): ' + result[engine].taps + ' taps on ' + result[engine].controls + ' kinds of control; tripwire ' + (by.tripwire || 0) + ', dead ' + (by.dead || 0) + ', scroll ' + (by.scroll || 0) + ', moved ' + (by.moved || 0) + ', midtap ' + (by.midtap || 0) + ', replaced ' + (by.replaced || 0) + ', covered ' + (by.covered || 0) + (by.incomplete ? ', NOT COMPLETE in ' + by.incomplete + ' flow(s)' : ''));
    if (baseFile) { console.log('  over the ' + baseFile.name + ' baseline: ' + (over.length ? JSON.stringify(overBy) : 'none') + ' (the other ' + (findings.filter(f => !f.allowed).length - over.length) + ' are in the baseline)'); over.forEach(f => console.log('  NEW ' + f.kind + ' | ' + f.screen + ' | ' + f.action + ' | ' + f.value + ' | ' + f.id + ' | ' + f.text + ' @ ' + f.flow + ' ' + f.step + ' :: ' + f.detail)); }
  }
  await K.closeBrowsers();
  if (a.out) fs.writeFileSync(a.out, JSON.stringify(result, null, 1));
  return result;
}
module.exports = { main, args, ctlKey, overBaseline };
if (require.main === module) { const a = args(process.argv.slice(2)); if (a.makeBaseline) makeBaseline(a); else main(a).then(r => { const bad = Object.values(r).some(e => e.over.length || e.by.incomplete); process.exit(bad ? 1 : 0); }).catch(e => { console.error(e); process.exit(2); }); }
