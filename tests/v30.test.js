// Version 30 checks: one workout everywhere (O), smart replacements from the week (W), the note under the chat (N),
// "This is my phone" kept in the signed-in account (P) and the coach's tool descriptions (D). The seed is the version 26
// suite's own, plus a lift yesterday that trained chest. The coach is the test stub: it runs the page's own tool
// functions in the order a test scripts them, then answers a set text.
// Run: node tests/v30.test.js   (ML_ONLY=O runs just that section)
const fs = require('fs');
const crypto = require('crypto');
const { chromium, check, T, newPage, go, finish, fakeDb, capStub } = require('./helpers');
const { URL: APP_URL } = require('./helpers'); // Version 42: a fresh app open loads the page under test (ML_URL), not whatever is on :8765
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, local, STUB, WED, at, plus, acctStore } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, STUB, WED, at, plus, acctStore };')(T, fakeDb, capStub);
const TUE = plus(WED, -1);
// yesterday: a full-body lift with dumbbell bench (chest), lat pulldown (back) and squat (quads)
const chestYesterday = (kv, sessions) => {
  const ex = { dbbench: { w: 50, reps: [10, 10, 10] }, latpull: { w: 100, reps: [10, 10, 10] }, squat: { w: 135, reps: [8, 8, 8] } };
  sessions[TUE] = { v: 2, date: TUE, kind: 'strength', day: 'fba', phase: 3, planned: Object.keys(ex), plannedBase: Object.keys(ex), swaps: {}, ex, qualifies: true, complete: true, treadmill: { minutes: 0, title: '' }, savedAt: TUE + 'T12:00:00Z', updatedAt: TUE + 'T12:00:00Z' };
  return {};
};
const LEG_MUS = ['quads', 'hamstrings', 'glutes', 'calves'];
// a passcode made the way the app makes one (PBKDF2, SHA-256, 150,000 rounds)
const lockFor = code => { const salt = crypto.randomBytes(16).toString('base64'), rsalt = crypto.randomBytes(16).toString('base64'), iter = 150000;
  const h = (c, s) => crypto.pbkdf2Sync(String(c), Buffer.from(s, 'base64'), iter, 32, 'sha256').toString('base64');
  return { kind: '4', iter, salt, hash: h(code, salt), rsalt, rhash: h('ABCDEFGHJKLM', rsalt), hint: '' }; };

(async () => {
  const browser = await chromium.launch();
  let ctx, page; const consoleErrors = [];
  const watch = p => { p.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) consoleErrors.push(m.text()); }); p.on('pageerror', e => consoleErrors.push(e.message)); };
  const open = async opts => {
    ({ ctx, page } = await newPage(browser, Object.assign({ time: at(WED) }, opts))); watch(page);
    await page.waitForFunction(() => window.MorningLaps && (window.MorningLaps.state.ready || window.MorningLaps.state.storage === 'local'));
    await page.clock.fastForward(2500);
    return page;
  };
  const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
  const section = async (tag, fn) => {
    if (only && !only.includes(tag)) return;
    try { await fn(); } catch (e) { if (process.env.ML_STACK) console.log(e.stack); check(tag + ' ran to the end', false, String(e && e.message || e).split('\n')[0]); }
    try { if (ctx) await ctx.close(); } catch (e) { /* already closed */ }
  };
  const M = (f, a) => page.evaluate(f, a);
  const send = async (text, script, reply) => {
    await M(([s, r]) => { window.__chatScript = s; window.__chatText = r || 'Done.\nMEMORY: logging'; window.__chatToolOut = null; }, [script, reply || null]);
    const n0 = await M(() => (window.__chatAsked || []).length);
    await page.fill('#chatText', text); await page.click('#chatSend');
    await page.waitForFunction(n => (window.__chatAsked || []).length > n && window.__chatToolOut && !Object.values(window.MorningLaps.chatBusy).some(Boolean), n0);
    await page.waitForTimeout(300);
    return M(() => window.__chatToolOut);
  };
  const lastAsked = () => M(() => (window.__chatAsked || []).slice(-1)[0] || null);
  const kvOf = p => M(x => JSON.parse(localStorage.getItem('ml.kv') || '{}')[x] || null, p);
  const names = keys => M(k => k.map(x => window.MorningLaps.EX[x].name), keys);
  const legKeys = keys => M(([k, L]) => k.filter(x => L.includes(window.MorningLaps.primaryMus(x))), [keys, LEG_MUS]);
  const chestKeys = keys => M(k => k.filter(x => window.MorningLaps.primaryMus(x) === 'chest'), keys);
  const waitView = v => page.waitForFunction(x => { const w = window.MorningLaps.wmState(); return (w ? w.view : null) === x; }, v);

  /* --- O and W: "no legs today" with chest yesterday; every screen shows the same rebuilt workout --- */
  await section('O', async () => {
    const seed = local(seedDocs({ tProfile: { tips: 'off', plan: 'program' }, jProfile: { tips: 'off' }, today: chestYesterday }));
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + seed + STUB });
    const before = await M(d => { const X = window.MorningLaps, m = X.state.drafts[d] || { ex: {}, swaps: {}, extra: {} }; return X.plannedFor(d, 'fbb', Object.assign({}, m, { kindSel: 'fbb' }), true).map(p => p.key); }, WED);
    await go(page, 'coach');
    const out = await send('No legs today', [{ tool: 'change_today', args: { drop: ['legs'] } }], 'No legs today: core and shoulders instead.\nMEMORY: x');
    const r = out && out[0];
    const w = await M(d => window.MorningLaps.dayWorkout('tyson', d), WED);
    const keys = w ? w.keys : [], nm = await names(keys);
    check('W1 the coach call rebuilt today (no tap)', r && r.ok && w && keys.length > 0, JSON.stringify(r).slice(0, 300));
    check('W1 the workout has a clear name: "Full Body B · no legs"', w && w.title === 'Full Body B · no legs', w && w.title);
    check('W2 no leg exercises today', !(await legKeys(keys)).length, JSON.stringify(keys));
    check('W2 no chest exercises today (chest was yesterday)', !(await chestKeys(keys)).length, JSON.stringify(keys));
    check('W2 yesterday\'s main movements are not repeated', await M(k => !k.some(x => ['press', 'vpull', 'squat'].includes(window.MorningLaps.moveOf(x))), keys), JSON.stringify(keys));
    check('W3 about the same length (within 10 min)', r && r.minutes && Math.abs(r.minutes.now - r.minutes.before) <= 10 && Math.abs(w.min - r.minutes.before) <= 10, JSON.stringify([r && r.minutes, w && w.min]));
    check('W3 the replacements are new exercises, not just deletions', keys.filter(k => !before.includes(k)).length >= 1, JSON.stringify([before, keys]));
    check('W4 one short Why line: "No legs today: … instead, since chest was yesterday. Legs moved to <day>."', r && /^No legs today: [a-z ,]+ instead, since chest was yesterday\. Legs moved to (Thursday|Friday|Saturday|Sunday)\.$/.test(r.why_line) && r.why_line.length < 140, r && r.why_line);
    const moveDay = (r.why_line.match(/moved to (\w+)\./) || [])[1];
    const moveDate = await M(([d, n]) => { const X = window.MorningLaps; for (let i = 1; i < 7; i++) { const x = X.addDays ? X.addDays(d, i) : new Date(Date.parse(d + 'T12:00:00Z') + i * 86400000).toISOString().slice(0, 10); if (new Date(x + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }) === n) return x; } return null; }, [WED, moveDay]);
    const plan = moveDate ? await kvOf('profiles/tyson/plans/' + moveDate) : null;
    check('W5 legs moved to a later day this week (auto): its plan carries the leg exercises', moveDate && moveDate > WED && moveDate >= plus(WED, 2) && plan && Array.isArray(plan.add) && plan.add.length >= 1 && (await legKeys(plan.add)).length === plan.add.length && plan.by === 'coach', JSON.stringify([moveDate, plan]));
    const futKeys = moveDate ? await M(d => { const X = window.MorningLaps; return X.plannedFor(d, 'fba', { ex: {}, swaps: {}, extra: {} }).map(p => p.key); }, moveDate) : [];
    check('W5 that day\'s workout includes the moved leg exercises', plan && plan.add.every(k => futKeys.includes(k)), JSON.stringify([futKeys, plan && plan.add]));
    const card = await M(() => { const c = document.querySelectorAll('#chatList .donecard'); return c.length ? c[c.length - 1].textContent.replace(/\s+/g, ' ') : ''; });
    check('W5 the Done card says where legs went, with Undo', /Moved legs to (Thursday|Friday|Saturday|Sunday)/.test(card) && /Undo/.test(card), card.slice(0, 300));

    // every screen
    const ask = await lastAsked();
    check('O1 the coach\'s context has SCREENS NOW with the same exercises', /SCREENS NOW/.test(await M(() => window.MorningLaps.chatPrompt('tyson', []))) && (await M(() => window.MorningLaps.chatPrompt('tyson', []))).includes('Exercises (live workout, lift sheet, tips): ' + nm.join(', ')), (await M(() => window.MorningLaps.screensNow('tyson'))).slice(0, 600));
    check('O1 the coach is told never to say "I can\'t change that from here", and what to tap instead', /never say you can't change something from here/.test(ask.input + (await M(() => window.MorningLaps.chatPrompt('tyson', [])))) && /Me > Passcode/.test(await M(() => window.MorningLaps.screensNow('tyson'))));
    await go(page, 'train');
    const row = await M(() => ({ t: (document.getElementById('planRowTitle') || {}).textContent || '', s: (document.getElementById('planRowSub') || {}).textContent || '', why: (document.getElementById('planRowWhy') || {}).textContent || '' }));
    check('O2 Train Today card: "Today · Full Body B · no legs" and the same exercises', row.t === 'Today · Full Body B · no legs' && row.s.endsWith(nm.join(', ')) && row.why === r.why_line, JSON.stringify(row));
    await go(page, 'program');
    const cell = await M(d => { const b = document.querySelector('[data-a="dayplan-open"][data-day="' + d + '"] .wl'); return b ? b.textContent : null; }, WED);
    check('O4 Program week view: today names the changed workout', cell === 'Full Body B · no legs', cell);
    const sum = await M(() => { const m = document.getElementById('main').textContent.match(/to go · ([^.]*?) (is|are) open/); return m ? m[1] : ''; });
    check('O4 the week summary no longer lists today as open', !/\bWed\b/.test(sum), sum);
    await page.click('#main [data-a="dayplan-open"][data-day="' + WED + '"]'); await page.waitForSelector('#pvSheet'); await page.click('#pvPlan'); /* version 35: today opens the preview first */ await page.waitForSelector('#planNowList');
    const sheet = await M(() => ({ list: document.getElementById('planNowList').textContent, now: (document.getElementById('planNow') || {}).textContent || '', chip: !!document.querySelector('#ov .chip.accent') }));
    check('O3 Plan sheet: the changed name and the same exercises (not "Full Body B · about 45 min planned")', sheet.list === nm.join(', ') && sheet.now.includes('Full Body B · no legs') && sheet.chip, JSON.stringify(sheet));
    await M(() => window.MorningLaps.closeOv ? window.MorningLaps.closeOv() : document.querySelector('#ov [data-a="ov-close"]').click()); await page.waitForFunction(() => !window.MorningLaps.state.ov);
    await go(page, 'coach');
    const pin = await M(() => (document.getElementById('coachPinOpen') /* version 35: the bar's text opens the preview */ || document.getElementById('coachPinBtn') || {}).textContent || '');
    if (!(await page.$('#coachTodayList'))) await page.click('#coachPinBtn');
    await page.waitForSelector('#coachTodayList');
    const pinList = await M(() => Array.from(document.querySelectorAll('#coachTodayList li')).map(l => l.textContent));
    check('O5 Coach pinned Today bar: the changed name and the same exercises', pin.includes('Full Body B · no legs') && JSON.stringify(pinList) === JSON.stringify(nm), JSON.stringify([pin, pinList]));
    await page.click('#coachStart');
    if (await page.$('#wmStart')) await page.click('#wmStart');
    await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.clock.fastForward(2600); await waitView('main');
    const live = await M(() => { const X = window.MorningLaps, w = X.wmState(); return { title: w.plan.title, keys: X.wmSlots().map(p => p.key).filter(k => k && X.EX[k]) }; });
    const eyebrow = await M(() => (document.querySelector('.wm-body .eyebrow') || {}).textContent || '');
    check('O6 the live screen\'s header names the changed workout', eyebrow.includes('Full Body B · no legs'), eyebrow);
    check('O6 live workout (and its tips): the changed name and the same exercises', live.title === 'Full Body B · no legs' && JSON.stringify(live.keys) === JSON.stringify(keys), JSON.stringify([live, keys]));
    check('O7 after "no legs today", no screen lists a leg exercise', !(await legKeys(live.keys)).length && !(await legKeys(keys)).length);
    // Undo puts back today and the later day
    await page.click('#wmMin').catch(() => {}); await page.waitForTimeout(200);
    await go(page, 'coach');
    await M(() => { const c = [...document.querySelectorAll('#chatList .donecard')].pop(); c.querySelector('[data-a="auto-undo"]').click(); }); await page.waitForTimeout(500);
    const askTxt = await M(() => { const a = document.getElementById('autoAsk'); return a ? a.textContent : ''; });
    if (askTxt) { await M(() => { const c = [...document.querySelectorAll('#chatList .donecard')].pop(); c.querySelector('[data-a="auto-undo"][data-yes]').click(); }); await page.waitForTimeout(500); }
    const w2 = await M(d => window.MorningLaps.dayWorkout('tyson', d), WED), plan2 = moveDate ? await kvOf('profiles/tyson/plans/' + moveDate) : null;
    check('W6 Undo puts back today\'s workout and the later day\'s plan', !w2 && !(plan2 && plan2.add), JSON.stringify([w2, plan2]));
  });

  /* --- N: the note under the chat --- */
  await section('N', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(seedDocs({ tProfile: { tips: 'off' }, jProfile: { tips: 'off' } })) + STUB });
    await go(page, 'coach');
    const t = await M(() => document.querySelector('.chatpriv').textContent.trim());
    check('N1 Tyson\'s note', t === 'Coach is the app\'s AI coach. It logs and changes things for you; tap Undo on any change. Your chat isn\'t shown to Jacquie.', t);
    check('N1 the old "Suggestions change nothing" line is gone', !(await M(() => document.body.textContent.includes('Suggestions change nothing'))));
    await ctx.close(); ctx = null;
    await open({ me: 'jacquie', init: 'window.__sampleMode="ok";' + local(seedDocs({ tProfile: { tips: 'off' }, jProfile: { tips: 'off' } })) + STUB });
    await go(page, 'coach');
    const j = await M(() => document.querySelector('.chatpriv').textContent.trim());
    check('N2 Jacquie\'s note names Tyson', j === 'Coach is the app\'s AI coach. It logs and changes things for you; tap Undo on any change. Your chat isn\'t shown to Tyson.', j);
  });

  /* --- D: every tool description is under 1 KB --- */
  await section('D', async () => {
    await open({ me: 'tyson', init: local(seedDocs({ tProfile: { tips: 'off', plan: 'program' } })) });
    const big = await M(() => ['tyson', 'team'].flatMap(w => window.MorningLaps.chatTools(w, []).map(t => [t.name, new TextEncoder().encode(t.description || '').length])).filter(x => x[1] >= 1024));
    check('D1 every tool description is under 1 KB', !big.length, JSON.stringify(big));
    const ct = await M(() => window.MorningLaps.chatTools('tyson', []).find(t => t.name === 'change_today'));
    check('D2 change_today takes drop (body parts or exercises)', ct && ct.inputSchema && ct.inputSchema.properties && ct.inputSchema.properties.drop && ct.inputSchema.properties.drop.type === 'array');
  });

  /* --- P: "This is my phone" kept in the signed-in account --- */
  await section('P', async () => {
    const docs = seedDocs({ tProfile: { tips: 'off', lock: lockFor('2468'), lockVer: 3 }, jProfile: { tips: 'off' } });
    const base = acctStore(docs);
    const padType = async code => { for (const k of code) await page.click('[data-a="lock-key"][data-k="' + k + '"]'); };
    const lockUp = () => M(() => { const l = document.getElementById('lock'); return !!l && !l.hidden && document.documentElement.classList.contains('locked'); });
    const waitLock = () => page.waitForFunction(() => { const l = document.getElementById('lock'); return !!l && !l.hidden && document.documentElement.classList.contains('locked'); });
    const waitUnlocked = () => page.waitForFunction(() => { const l = document.getElementById('lock'); return (!l || l.hidden) && !document.documentElement.classList.contains('locked') && !!document.querySelector('#main .card'); });
    const storeNow = () => M(() => JSON.parse(JSON.stringify(window.__store)));
    const quiet = async () => { let a = '', b = JSON.stringify(await storeNow()); for (let i = 0; i < 40 && a !== b; i++) { a = b; await page.clock.fastForward(700); await page.waitForTimeout(80); b = JSON.stringify(await storeNow()); } };
    // a fresh app open: new browser storage (what the iPhone app can leave after it is closed), the same account store
    // (its own opener: a remembered profile can open straight to the lock screen, which newPage() does not wait for)
    const appOpen = async (uid, store, extra) => {
      ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); page = await ctx.newPage(); watch(page);
      if (process.env.ML_TIMEOUT) page.setDefaultTimeout(Number(process.env.ML_TIMEOUT));
      await page.clock.install({ time: at(WED) });
      await page.addInitScript('window.__uid=' + JSON.stringify(uid) + ';' + (extra || '') + ';(' + fakeDb.toString() + ')();Object.assign(window.__store,' + JSON.stringify(store) + ');');
      await page.addInitScript(() => { window.addEventListener('DOMContentLoaded', () => { const ov = document.getElementById('ov'); if (!ov) return; const sweep = () => { if (!ov.classList.contains('center')) return; const b = ov.querySelector('[data-a="ov-close"]'); if (b) b.click(); }; new MutationObserver(sweep).observe(ov, { childList: true, attributes: true }); }); });
      await page.goto(APP_URL);
      await page.waitForFunction(() => window.MorningLaps && window.MorningLaps.state.ready); await page.clock.fastForward(2500); await page.waitForTimeout(150);
    };
    const pickTyson = async () => { if ((await M(() => window.MorningLaps.state.pid)) !== 'tyson') { await page.waitForSelector('[data-a="who-pick"][data-pid="tyson"]'); await page.click('[data-a="who-pick"][data-pid="tyson"]'); } };
    const prefs = (st, uid) => st['data/users/' + uid + '/prefs'] || {};

    // 1. Tyson's account, this phone: unlock with "This is my phone"
    await appOpen('u_t', base); await pickTyson(); await waitLock(); await quiet();
    const s0 = await storeNow();
    check('P0 before the unlock tap nothing about this phone is in the account', !(prefs(s0, 'u_t').rem));
    await page.click('.remsw'); await padType('2468'); await waitUnlocked(); await page.waitForTimeout(200);
    const s1 = await storeNow();
    check('P1 the unlock tap saves the remembered profile, with its passcode version, in the account\'s private area', prefs(s1, 'u_t').rem && prefs(s1, 'u_t').rem.tyson === 3, JSON.stringify(prefs(s1, 'u_t')));
    check('P1 and on this phone too (localStorage, the second check)', (await M(() => JSON.parse(localStorage.getItem('ml.rem') || '{}'))).tyson === 3);
    // (this fixture has never shown Tyson's side, so its first showing records the badges already earned; real data has them)
    const noBadges = o => { const c = JSON.parse(JSON.stringify(o)); if (c['profiles/tyson']) { delete c['profiles/tyson'].badges; delete c['profiles/tyson'].updatedAt; } return c; };
    const c0 = noBadges(s0), c1 = noBadges(s1), moved1 = Object.keys(c1).filter(k => JSON.stringify(c1[k]) !== JSON.stringify(c0[k]));
    check('P1 only the private area changed on unlock', moved1.every(k => k === 'data/users/u_t/prefs'), JSON.stringify(moved1));
    await quiet(); const S1 = await storeNow(); await ctx.close(); ctx = null;

    // 2. the app is closed and reopened; this phone's storage is gone
    await appOpen('u_t', S1); await pickTyson(); await page.waitForTimeout(300);
    check('P2 reopened with localStorage cleared: Tyson\'s profile opens without the code', !(await lockUp()) && (await M(() => window.MorningLaps.state.pid)) === 'tyson' && !(await M(() => localStorage.getItem('ml.rem'))));
    await quiet(); const s2 = await storeNow();
    check('P2 nothing is written on open', JSON.stringify(s2) === JSON.stringify(S1), JSON.stringify(Object.keys(s2).filter(k => JSON.stringify(s2[k]) !== JSON.stringify(S1[k]))));
    await ctx.close(); ctx = null;

    // 3. another account (Jacquie's) on the same store is still asked
    await appOpen('u_j', S1); await pickTyson(); await waitLock();
    check('P3 another account still gets asked for Tyson\'s profile', await lockUp());
    await ctx.close(); ctx = null;
    // and the reverse: Jacquie's account remembering Tyson's profile never carries to Tyson's account
    const SJ = JSON.parse(JSON.stringify(base)); SJ['data/users/u_j/prefs'] = { v: 1, rem: { tyson: 3 } };
    await appOpen('u_t', SJ); await pickTyson(); await waitLock();
    check('P3 a record in another account is never used for this one', await lockUp());
    await ctx.close(); ctx = null;

    // 4. raising the version (change, reset, off, "Ask Again on All Phones") makes both checks ask
    const S4 = JSON.parse(JSON.stringify(S1)); S4['profiles/tyson'] = Object.assign({}, S4['profiles/tyson'], { lockVer: 4 });
    await appOpen('u_t', S4, 'localStorage.setItem("ml.rem",JSON.stringify({tyson:3}));'); await pickTyson(); await waitLock();
    check('P4 a raised version asks, with both the account record and localStorage at the old version', await lockUp());
    await ctx.close(); ctx = null;
    // "Ask Again on All Phones" from the app itself raises the version: this account asks on its next open
    await appOpen('u_t', S1); await pickTyson(); await waitLock().catch(() => {});
    if (await lockUp()) { /* should not happen: remembered */ }
    await go(page, 'me'); await page.click('#lockAskAll'); await page.waitForTimeout(300); await quiet();
    const S5 = await storeNow(); await ctx.close(); ctx = null;
    await appOpen('u_t', S5); await pickTyson(); await waitLock();
    check('P4 after "Ask Again on All Phones" the account asks once more', await lockUp() && S5['profiles/tyson'].lockVer === 4);
    await ctx.close(); ctx = null;

    // 5. Forget This Phone clears both
    await appOpen('u_t', S1); await pickTyson(); await page.waitForTimeout(200);
    await go(page, 'me'); await page.waitForSelector('#lockForget'); await page.click('#lockForget'); await page.waitForTimeout(300); await quiet();
    const S6 = await storeNow();
    check('P5 Forget This Phone clears the account record and localStorage', !(prefs(S6, 'u_t').rem || {}).hasOwnProperty('tyson') && !(await M(() => JSON.parse(localStorage.getItem('ml.rem') || '{}'))).tyson, JSON.stringify(prefs(S6, 'u_t')));
    await ctx.close(); ctx = null;
    await appOpen('u_t', S6); await pickTyson(); await waitLock();
    check('P5 after Forget This Phone it asks', await lockUp());
  });

  check('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 5).join(' | '));
  await browser.close();
  process.exit(finish('v30') ? 1 : 0);
})();
