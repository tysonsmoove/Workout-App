// Version 36 checks: dragging an exercise in the Workout Preview (D) and the floating Today pill (P).
// D uses real touch input (CDP Input.dispatchTouchEvent) on an iPhone-sized page (390 x 844, touch, the test server's
// meta viewport), and checks with elementFromPoint that each touch really lands where it is meant to.
// P measures the pill at rest and with :active forced (CDP CSS.forcePseudoState), with motion Subtle and Full.
// The seed is the version 26 suite's own (Wed Dec 9).
// Run: node tests/v36.test.js   (ML_ONLY=D runs just that section)
const fs = require('fs');
const { chromium, check, retired, T, newPage, go, finish, fakeDb, capStub, pickDay } = require('./helpers');
// Version 43: the Fuel tab is gone, so the Today pill checks on Fuel are retired by name (retired()); Train keeps them all.
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, local, STUB, WED, at, plus } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, STUB, WED, at, plus };')(T, fakeDb, capStub);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const TUE = plus(WED, -1);

(async () => {
  const browser = await chromium.launch();
  let ctx, page, cdp; const consoleErrors = [];
  const watch = p => { p.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) consoleErrors.push(m.text()); }); p.on('pageerror', e => consoleErrors.push(e.message)); };
  const ready = async () => { await page.waitForFunction(() => window.MorningLaps && (window.MorningLaps.state.ready || window.MorningLaps.state.storage === 'local')); await page.clock.fastForward(2500); };
  const open = async opts => { ({ ctx, page } = await newPage(browser, Object.assign({ time: at(WED) }, opts))); watch(page); cdp = await ctx.newCDPSession(page); await ready(); return page; };
  const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
  const section = async (tag, fn) => {
    if (only && !only.includes(tag)) return;
    try { await fn(); } catch (e) { if (process.env.ML_STACK) console.log(e.stack); check(tag + ' ran to the end', false, String(e && e.message || e).split('\n')[0]); }
    try { if (ctx) await ctx.close(); } catch (e) { /* already closed */ }
  };
  const M = (f, a) => page.evaluate(f, a);
  const seed = (opt, fn) => local(seedDocs(Object.assign({ tProfile: { tips: 'off', plan: 'program' }, jProfile: { tips: 'off' }, today: fn || (() => ({})) }, opt)));
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const hitAt = (x, y, sel) => M(([x, y, s]) => { const e = document.elementFromPoint(x, y); return !!(e && e.closest(s)); }, [x, y, sel]);

  /* ---------- D: drag to reorder in the Workout Preview ---------- */
  await section('D', async () => {
    const wedLift = seed({}, kv => { kv['profiles/tyson/plans/' + WED] = { v: 1, date: WED, plan: 'lift', at: at(WED) }; return {}; });
    await open({ me: 'tyson', init: wedLift + STUB });
    const vp = await M(() => ({ w: innerWidth, h: innerHeight, meta: (document.querySelector('meta[name=viewport]') || {}).content || '', touch: navigator.maxTouchPoints }));
    check('D the page is iPhone-sized, with a meta viewport and touch', vp.w === 390 && vp.h === 844 && /width=device-width/.test(vp.meta) && vp.touch > 0, JSON.stringify(vp));
    const keys = () => M(() => Array.from(document.querySelectorAll('#pvList .pvrow')).map(r => r.dataset.key));
    const sheetState = () => M(() => { const s = document.getElementById('pvSheet'), o = window.MorningLaps.state.ov; return { open: !!s && !!o && o.type === 'pv', tf: s ? s.style.transform : null }; });
    const scroller = () => M(() => { const s = document.getElementById('pvSheet'), b = s && s.querySelector('.pvbody'); return b && b.scrollHeight > b.clientHeight + 1 ? '#pvSheet .pvbody' : '#pvSheet'; });
    const openPv = async () => { await go(page, 'train'); await page.waitForSelector('#planRowOpen'); await page.click('#planRowTitle'); await page.waitForSelector('#pvSheet'); await page.waitForTimeout(450); };
    const gripAt = i => M(i => { const g = document.querySelectorAll('#pvList .pvrow')[i].querySelector('.pvgrip').getBoundingClientRect(); return { x: g.left + g.width / 2, y: g.top + g.height / 2 }; }, i);
    const midOf = i => M(i => { const r = document.querySelectorAll('#pvList .pvrow')[i].getBoundingClientRect(); return r.top + r.height / 2; }, i);
    const overlap = () => M(() => { // the rows not being dragged, as drawn (transforms included): none overlaps the next
      const rs = Array.from(document.querySelectorAll('#pvList .pvrow:not(.drag)')).map(r => r.getBoundingClientRect()).sort((a, b) => a.top - b.top);
      for (let k = 1; k < rs.length; k++) if (rs[k].top < rs[k - 1].bottom - 0.5) return Math.round(rs[k - 1].bottom - rs[k].top); return 0; });
    // a drag by touch, in steps; records the sheet and any overlap at every step
    const drag = async (i, toY, opts = {}) => {
      const g = await gripAt(i), hit = await hitAt(g.x, g.y, '#pvList .pvrow:nth-child(' + (i + 1) + ') .pvgrip');
      const log = { hit, maxOverlap: 0, sheet: [] };
      await touch('touchStart', g.x, g.y);
      const n = opts.steps || 10;
      for (let s = 1; s <= n; s++) { await touch('touchMove', g.x, g.y + (toY - g.y) * s / n); await page.waitForTimeout(40); }
      await page.waitForTimeout(220); // past the 150 ms slide
      log.maxOverlap = Math.max(log.maxOverlap, await overlap()); log.sheet.push(await sheetState());
      if (opts.hold) { log.s0 = await M(s => document.querySelector(s).scrollTop, opts.sc); await page.waitForTimeout(opts.hold); log.s1 = await M(s => document.querySelector(s).scrollTop, opts.sc); await page.waitForTimeout(220); log.maxOverlap = Math.max(log.maxOverlap, await overlap()); }
      if (opts.before) log.expect = await opts.before();
      await touch('touchEnd'); await page.waitForTimeout(250);
      log.after = await sheetState();
      return log;
    };
    await openPv();
    const k0 = await keys(), sc = await scroller();
    check('D the preview has at least six exercises to drag', k0.length >= 6, k0.join(','));
    // 1. with the sheet at the top: row 1 down past row 3
    await M(s => { document.querySelector(s).scrollTop = 0; }, sc);
    const y3 = await midOf(2);
    const d1 = await drag(0, y3 + 14);
    check('D1 the touch lands on row 1\'s grip', d1.hit);
    check('D1 the sheet stays open and is never moved while dragging (transform empty)', d1.sheet.every(s => s.open && s.tf === '') && d1.after.open && d1.after.tf === '', JSON.stringify([d1.sheet, d1.after]));
    check('D1 mid-drag, the rows that are not being dragged never overlap', d1.maxOverlap === 0, 'overlap ' + d1.maxOverlap);
    await page.waitForFunction(k => document.querySelector('#pvList .pvrow:nth-child(3)').dataset.key === k, k0[0]);
    const k1 = await keys();
    check('D1 the order becomes 2, 3, 1', same(k1.slice(0, 3), [k0[1], k0[2], k0[0]]) && same(k1.slice(3), k0.slice(3)), JSON.stringify([k0, k1]));
    check('D1 the move is saved to the day\'s plan', await M(([d, k]) => { const p = JSON.parse(localStorage.getItem('ml.kv'))['profiles/tyson/plans/' + d]; return !!p && JSON.stringify(p.workout.map(x => x.key)) === JSON.stringify(k); }, [WED, k1]));
    await page.click('#toast [data-a="pv-undo"]'); await page.waitForFunction(k => document.querySelector('#pvList .pvrow').dataset.key === k, k0[0]);
    check('D1 Undo restores 1, 2, 3', same(await keys(), k0), JSON.stringify(await keys()));
    // 2. the same drag with the sheet scrolled partway down
    const room = await M(s => { const e = document.querySelector(s); return e.scrollHeight - e.clientHeight; }, sc);
    check('D2 the sheet has room to scroll', room > 80, 'room ' + room);
    await M(s => { const e = document.querySelector(s); e.scrollTop = Math.min(120, e.scrollHeight - e.clientHeight); }, sc);
    await page.waitForTimeout(100);
    const top2 = await M(s => document.querySelector(s).scrollTop, sc), first = await M(() => { const rs = Array.from(document.querySelectorAll('#pvList .pvrow')), top = document.getElementById('pvSheet').getBoundingClientRect().top + 80; return rs.findIndex(r => r.querySelector('.pvgrip').getBoundingClientRect().top > top); });
    const y2 = await midOf(first + 2);
    const d2 = await drag(first, y2 + 14);
    check('D2 scrolled ' + top2 + ' px down: the touch lands on the grip', d2.hit && top2 > 40, JSON.stringify({ hit: d2.hit, top2, first }));
    check('D2 the sheet stays open and unmoved', d2.sheet.every(s => s.open && s.tf === '') && d2.after.open && d2.after.tf === '', JSON.stringify([d2.sheet, d2.after]));
    check('D2 no overlap mid-drag', d2.maxOverlap === 0, 'overlap ' + d2.maxOverlap);
    await page.waitForFunction(([i, k]) => document.querySelectorAll('#pvList .pvrow')[i + 2].dataset.key === k, [first, k0[first]]);
    const k2 = await keys(), want2 = k0.slice(); want2.splice(first + 2, 0, want2.splice(first, 1)[0]);
    check('D2 the row lands two places down, the rest in order', same(k2, want2), JSON.stringify([k0, k2]));
    await page.click('#toast [data-a="pv-undo"]'); await page.waitForFunction(k => JSON.stringify(Array.from(document.querySelectorAll('#pvList .pvrow')).map(r => r.dataset.key)) === k, JSON.stringify(k0));
    check('D2 Undo restores the order', same(await keys(), k0));
    // 3. holding near the bottom edge scrolls the sheet, and the drop matches where the row is drawn
    await M(s => { document.querySelector(s).scrollTop = 0; }, sc);
    await page.waitForTimeout(100);
    const edge = await M(s => { const b = document.querySelector(s).getBoundingClientRect(); return Math.min(b.bottom, innerHeight) - 24; }, sc);
    const d3 = await drag(0, edge, { hold: 900, sc, before: () => M(() => { // where the dragged row is drawn: after every other row whose middle is above its middle
      const rs = Array.from(document.querySelectorAll('#pvList .pvrow')), dr = rs.find(r => r.classList.contains('drag')), c = (r => r.top + r.height / 2)(dr.getBoundingClientRect());
      return rs.filter(r => r !== dr && (x => x.top + x.height / 2)(r.getBoundingClientRect()) < c).length; }) });
    check('D3 holding near the bottom edge auto-scrolls the sheet', d3.s1 > d3.s0 + 30, JSON.stringify([d3.s0, d3.s1]));
    check('D3 the sheet stays open and unmoved, rows never overlap', d3.sheet.every(s => s.open && s.tf === '') && d3.after.open && d3.after.tf === '' && d3.maxOverlap === 0, JSON.stringify([d3.sheet, d3.after, d3.maxOverlap]));
    await page.waitForFunction(k => document.querySelector('#pvList .pvrow').dataset.key !== k, k0[0]);
    const k3 = await keys();
    check('D3 the row drops into the gap it was drawn over, while the sheet scrolled', k3.indexOf(k0[0]) === d3.expect && d3.expect >= 3, JSON.stringify({ at: k3.indexOf(k0[0]), expect: d3.expect }));
    await page.click('#toast [data-a="pv-undo"]'); await page.waitForFunction(k => JSON.stringify(Array.from(document.querySelectorAll('#pvList .pvrow')).map(r => r.dataset.key)) === k, JSON.stringify(k0));
    // 4. a tap on a row's Edit still opens Edit, and Move down still works
    await M(s => { document.querySelector(s).scrollTop = 0; }, sc);
    await page.click('#pvList .pvrow:nth-child(1) [data-a="pv-edit"]'); await page.waitForSelector('#pvEdit');
    check('D4 Edit still opens on a tap', await M(() => !!document.querySelector('#pvList .pvrow.open #pvEdit')));
    await page.click('#pvEdit [data-a="pv-move"][data-d="1"]'); await page.waitForFunction(k => document.querySelector('#pvList .pvrow:nth-child(2)').dataset.key === k, k0[0]);
    check('D4 Move down still works', (await keys())[1] === k0[0]);
    await page.click('#toast [data-a="pv-undo"]'); await page.waitForFunction(k => document.querySelector('#pvList .pvrow').dataset.key === k, k0[0]);
    // 5. a swipe down on the title still closes the sheet
    await M(() => window.MorningLaps.closeOv()); await page.waitForTimeout(200); await openPv();
    const h = await M(() => { const r = document.querySelector('#pvSheet h2').getBoundingClientRect(); return { x: r.left + Math.min(40, r.width / 2), y: r.top + r.height / 2 }; });
    const onTitle = await hitAt(h.x, h.y, '#pvSheet h2');
    await touch('touchStart', h.x, h.y); for (let s = 1; s <= 8; s++) { await touch('touchMove', h.x, h.y + 40 * s); await page.waitForTimeout(16); } await touch('touchEnd');
    await page.waitForFunction(() => !window.MorningLaps.state.ov, null, { timeout: 4000 }).catch(() => {});
    check('D5 a swipe down on the sheet title still closes the sheet', onTitle && !(await M(() => window.MorningLaps.state.ov)), 'on title ' + onTitle);
  });

  /* ---------- P: the Today pill stays centered and one tap goes to today ---------- */
  const pill = () => M(() => { const p = document.getElementById('todayPill'), r = p.getBoundingClientRect(); return { shown: !p.hidden && r.width > 0, dx: Math.round((r.left + r.width / 2 - innerWidth / 2) * 10) / 10, tf: getComputedStyle(p).transform, motion: document.documentElement.dataset.motion }; });
  const forced = async on => { await cdp.send('DOM.enable'); await cdp.send('CSS.enable'); const { root } = await cdp.send('DOM.getDocument'); const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#todayPill' }); await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: on ? ['active'] : [] }); await page.waitForTimeout(60); };
  const center = async (label, motion) => {
    const r = await pill(); await forced(true); const a = await pill(); await forced(false);
    check(label + ' (motion ' + motion + '): the pill is centered at rest', r.shown && r.motion === motion && Math.abs(r.dx) <= 2, JSON.stringify(r));
    check(label + ' (motion ' + motion + '): still centered while pressed, with only the small press scale', a.shown && Math.abs(a.dx) <= 2 && /^matrix\(0\.975, 0, 0, 0\.975, 0, 0\)$/.test(a.tf), JSON.stringify(a));
  };
  const tapPill = async () => { const b = await M(() => { const r = document.getElementById('todayPill').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); const hit = await hitAt(b.x, b.y, '#todayPill'); await touch('touchStart', b.x, b.y); await touch('touchEnd'); await page.waitForTimeout(300); return hit; };
  await section('P', async () => {
    for (const motion of ['subtle', 'full']) {
      const wedLift = seed({ tProfile: { tips: 'off', plan: 'program', motion } }, kv => { kv['profiles/tyson/plans/' + WED] = { v: 1, date: WED, plan: 'lift', at: at(WED) }; return {}; });
      await open({ me: 'tyson', init: wedLift + STUB });
      // Fuel, yesterday selected
      // Version 43: the Fuel tab is gone (#fuel lands on Train); its three pill checks are retired by name
      retired('P Fuel, yesterday selected (motion ' + motion + '): the pill is centered at rest', 'Version 43: the Fuel tab is gone');
      retired('P Fuel, yesterday selected (motion ' + motion + '): still centered while pressed, with only the small press scale', 'Version 43: the Fuel tab is gone');
      retired('P Fuel (motion ' + motion + '): one tap on the pill selects today and hides the pill', 'Version 43: the Fuel tab is gone');
      // Train, yesterday selected
      await go(page, 'train'); await pickDay(page, TUE); await page.waitForTimeout(300);
      await center('P Train, yesterday selected', motion);
      let hit = await tapPill(), st = await M(() => ({ sel: window.MorningLaps.state.selDate, hidden: document.getElementById('todayPill').hidden }));
      check('P Train (motion ' + motion + '): one tap selects today and hides the pill', hit && st.sel === WED && st.hidden, JSON.stringify([hit, st]));
      // another week showing in the strip, today still selected
      // Version 43: Fuel is gone
      for (const tab of ['train' /* Version 43: Fuel is gone */]) {
        await go(page, tab); await page.waitForTimeout(200);
        await M(() => { const el = document.getElementById('dayStrip'); el.dataset.touch = String(Date.now()); el.scrollLeft -= el.clientWidth; });
        await page.waitForFunction(w => { const s = window.MorningLaps.state; return s.stripWs && s.stripWs !== w && !document.getElementById('todayPill').hidden; }, '2026-12-07', { timeout: 4000 });
        await center('P ' + tab + ', another week in the strip', motion);
        hit = await tapPill(); st = await M(() => ({ sel: window.MorningLaps.state.selDate, ws: window.MorningLaps.state.stripWs, hidden: document.getElementById('todayPill').hidden }));
        check('P ' + tab + ' (motion ' + motion + '): with another week showing, one tap goes back to today\'s week and hides the pill', hit && st.sel === WED && !st.ws && st.hidden, JSON.stringify([hit, st]));
      }
      // Version 43: the same three checks on the Fuel tab are retired by name
      retired('P fuel, another week in the strip (motion ' + motion + '): the pill is centered at rest', 'Version 43: the Fuel tab is gone');
      retired('P fuel, another week in the strip (motion ' + motion + '): still centered while pressed, with only the small press scale', 'Version 43: the Fuel tab is gone');
      retired('P fuel (motion ' + motion + '): with another week showing, one tap goes back to today\'s week and hides the pill', 'Version 43: the Fuel tab is gone');
      // with the live workout pill showing
      await go(page, 'train'); await page.click('#planRowTitle'); await page.waitForSelector('#pvStart'); await page.click('#pvStart');
      await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.clock.fastForward(2600);
      await page.click('#wmMin'); await page.waitForFunction(() => window.MorningLaps.wmState().mini);
      await page.waitForTimeout(300); await pickDay(page, TUE); await page.waitForTimeout(300);
      const lp = await M(() => { const w = document.getElementById('wmPill'), p = document.getElementById('todayPill').getBoundingClientRect(), r = w.getBoundingClientRect(); return { live: !w.hidden && r.height > 0, apart: p.bottom <= r.top + 0.5 }; });
      check('P Train with the live workout pill showing (motion ' + motion + '): both pills are up, the Today pill above the live one', lp.live && lp.apart, JSON.stringify(lp));
      await center('P Train with the live workout pill', motion);
      hit = await tapPill(); st = await M(() => ({ sel: window.MorningLaps.state.selDate, hidden: document.getElementById('todayPill').hidden }));
      check('P with the live pill (motion ' + motion + '): one tap selects today', hit && st.sel === WED && st.hidden, JSON.stringify([hit, st]));
      // the live pill itself does not shift while pressed
      const w0 = await M(() => { const r = document.getElementById('wmPill').getBoundingClientRect(); return Math.round(r.left + r.width / 2); });
      await cdp.send('DOM.enable'); await cdp.send('CSS.enable'); const { root } = await cdp.send('DOM.getDocument'); const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#wmPill' });
      await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active'] }); await page.waitForTimeout(60);
      const w1 = await M(() => { const r = document.getElementById('wmPill').getBoundingClientRect(); return Math.round(r.left + r.width / 2); });
      await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
      check('P the live workout pill does not shift while pressed (motion ' + motion + ')', Math.abs(w1 - w0) <= 2, JSON.stringify([w0, w1]));
      await ctx.close(); ctx = null;
    }
  });

  check('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  await browser.close();
  process.exit(finish('v36') ? 1 : 0);
})();
