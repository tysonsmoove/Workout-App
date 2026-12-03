// Version 34 checks: rest days are automatic (R), a saved workout stays saved: going live on it asks first and never
// re-times it (L), "unsaved changes" only when the draft really differs and a stale draft is a quiet note (U), a past
// day never offers a starting guess below what is logged (W), the Dec 1 restore on a tap only (D), the coach and the
// live workout: "this one", swaps of coach-added exercises, real options, no doubles, never-use, the planned workout on
// the coach card (C), gap prompts (G), coach style (S) and the past-day recap (P). The seed is the version 26 suite's
// own. The coach is the test stub: it runs the page's own tool functions in the order a test scripts them.
// Run: node tests/v34.test.js   (ML_ONLY=L runs just that section)
const fs = require('fs');
const { chromium, check, T, newPage, go, finish, fakeDb, capStub, pickDay, txt, has } = require('./helpers');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, local, STUB, WED, at, plus } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, STUB, WED, at, plus };')(T, fakeDb, capStub);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const THU = plus(WED, 1);
const strength = (date, day, ex, extra) => Object.assign({ v: 2, date, kind: 'strength', day, phase: 3, planned: Object.keys(ex), plannedBase: Object.keys(ex), swaps: {}, ex, qualifies: true, complete: true, treadmill: { minutes: 0, title: '' }, savedAt: date + 'T14:00:00Z', updatedAt: date + 'T14:00:00Z' }, extra);
const r3 = (w, n) => ({ w, reps: [n, n, n] });

(async () => {
  const browser = await chromium.launch();
  let ctx, page; const consoleErrors = [];
  const watch = p => { p.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) consoleErrors.push(m.text()); }); p.on('pageerror', e => consoleErrors.push(e.message)); };
  const ready = async () => { await page.waitForFunction(() => window.MorningLaps && (window.MorningLaps.state.ready || window.MorningLaps.state.storage === 'local')); await page.clock.fastForward(2500); };
  const open = async opts => { ({ ctx, page } = await newPage(browser, Object.assign({ time: at(WED) }, opts))); watch(page); await ready(); return page; };
  const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
  const section = async (tag, fn) => {
    if (only && !only.includes(tag)) return;
    try { await fn(); } catch (e) { if (process.env.ML_STACK) console.log(e.stack); check(tag + ' ran to the end', false, String(e && e.message || e).split('\n')[0]); }
    try { if (ctx) await ctx.close(); } catch (e) { /* already closed */ }
  };
  const M = (f, a) => page.evaluate(f, a);
  const seed = (today, opt) => local(seedDocs(Object.assign({ tProfile: { tips: 'off', plan: 'program' }, jProfile: { tips: 'off' }, today }, opt)));
  const keep = () => '; window.__keepRecap = true;'; // this suite checks the recap itself
  const snap = () => M(() => ['ml.sessions', 'ml.kv', 'ml.settings'].map(k => localStorage.getItem(k)).join('|'));
  const ses = d => M(x => (JSON.parse(localStorage.getItem('ml.sessions') || '{}'))[x] || null, d);
  const kvAt = p => M(x => (JSON.parse(localStorage.getItem('ml.kv') || '{}'))[x] || null, p);
  const send = async (text, script, reply) => {
    await M(([s, r]) => { window.__chatScript = s; window.__chatText = r || 'Done.'; window.__chatToolOut = null; }, [script, reply || null]);
    const n0 = await M(() => (window.__chatAsked || []).length);
    const pre = (await page.$('#chatSheet')) ? '#chatSheet ' : '';
    await page.fill(pre + '#chatText', text); await page.click(pre + '#chatSend');
    await page.waitForFunction(n => (window.__chatAsked || []).length > n && window.__chatToolOut && !Object.values(window.MorningLaps.chatBusy).some(Boolean), n0);
    await page.waitForTimeout(350);
    return M(() => window.__chatToolOut);
  };
  const keys = () => M(() => window.MorningLaps.wmSlots().map(p => p.key));
  const curKey = () => M(() => { const w = window.MorningLaps.wmState(), s = window.MorningLaps.wmSlots(); return w && s[w.i] ? s[w.i].key : null; });
  const waitView = v => page.waitForFunction(x => { const w = window.MorningLaps.wmState(); return (w ? w.view : null) === x; }, v);
  const tap = async a => { await page.$eval('#wm [data-a="' + a + '"], #wmPill [data-a="' + a + '"], [data-a="' + a + '"]', e => e.click()); await page.waitForTimeout(150); };
  const openLiftSheet = async () => {
    await go(page, 'train'); await page.click('#addBtn'); await page.click('#addLift'); await page.waitForSelector('#liftSheet');
    if (!(await page.$('#wmStart'))) { await page.click('#kindSeg [data-kind]:not([data-kind="cardio"]):not([data-kind="rest"])'); await page.waitForSelector('#wmStart'); }
  };
  const intoLive = async () => {
    await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.clock.fastForward(2600); await waitView('main');
    const w = await M(() => window.MorningLaps.wmState().i); if (w < 0) await page.click(await page.$('#wmWarmSkip') ? '#wmWarmSkip' : '[data-a="wm-next"]');
  };
  const liveLift = async () => { await openLiftSheet(); await page.click('#wmStart'); await intoLive(); await page.waitForSelector('#wmLog'); };
  const logOne = async () => { // the next set of the exercise on screen that has one left
    for (let g = 0; g < 10; g++) {
      if (await page.$('#wmRestSkip')) { await page.$eval('#wmRestSkip', e => e.click()); await page.waitForTimeout(120); continue; }
      if (await page.$('#wmLog')) { await page.$eval('#wmLog', e => e.click()); await page.waitForTimeout(150); if (await page.$('#wmRestSkip')) await page.$eval('#wmRestSkip', e => e.click()); return; }
      await tap('wm-next');
    }
  };
  const finishSave = async () => { await tap('wm-finish'); await page.waitForSelector('#wmFinishTitle'); await tap('wm-save'); await page.waitForFunction(() => { const w = window.MorningLaps.wmState(); return w && w.saved; }, null, { timeout: 5000 }); };

  /* --- R: an empty day is a rest day --- */
  await section('R', async () => {
    const SAT = plus(WED, -4), SUN = plus(WED, -3); // Dec 5 and 6: nothing logged in the seed
    await open({ me: 'tyson', init: seed((kv, s) => { s[SUN] = { v: 2, date: SUN, kind: 'rest', notes: 'old rest record', savedAt: SUN + 'T12:00:00Z', updatedAt: SUN + 'T12:00:00Z' }; return {}; }) + STUB });
    const s0 = await snap();
    await page.click('#addBtn'); await page.waitForSelector('#addGrid');
    check('R1 the Add sheet has no "Log a rest day"', !(await has(page, '#addRest')) && await has(page, '#ov [data-a="health"]'));
    await page.click('#ov [data-a="ov-close"]');
    check('R1 today at the Healthplex shows the check-in, not a rest status (the day is not over)', await has(page, '#checkin') && !(await has(page, '#restStatus')));
    await pickDay(page, SAT);
    check('R1 an empty past day shows as a rest day, and still offers "Add to"', (await txt(page, '#restStatus')).startsWith('Rest day') && (await txt(page, '#addBtn')).startsWith('Add to'), await txt(page, '#restStatus'));
    check('R1 the week strip shows it with the rest dot', await M(d => document.querySelector('#dayStrip [data-date="' + d + '"] .dot').className, SAT) === 'dot on rest');
    await pickDay(page, SUN);
    const leg = await M(d => ({ status: !!document.getElementById('restStatus'), rows: !!document.getElementById('todayRows'), di: window.MorningLaps.dayInfo('tyson', d) }), SUN);
    check('R2 a rest record saved before version 34 shows as the rest status, with no row, and counts as nothing', leg.status && !leg.rows && !leg.di.active && !leg.di.lift && !leg.di.minutes, JSON.stringify(leg));
    await go(page, 'history');
    const hi = await M(([a, b]) => [a, b].map(d => { const e = document.querySelector('details.hi[data-hdate="' + d + '"]'); return e ? [e.classList.contains('autorest'), e.querySelector('summary').textContent.includes('Rest day'), !!e.querySelector('[data-a="hist-add"]')] : null; }), [SAT, SUN]);
    check('R3 History lists both as "Rest day", each with "Add a workout"', same(hi, [[true, true, true], [true, true, true]]), JSON.stringify(hi));
    await M(d => { const e = document.querySelector('details.hi[data-hdate="' + d + '"]'); e.open = true; e.querySelector('[data-a="hist-add"]').click(); }, SAT);
    await page.waitForFunction(d => window.MorningLaps.state.selDate === d && window.MorningLaps.state.tab === 'train' && window.MorningLaps.state.ov && window.MorningLaps.state.ov.type === 'add', SAT);
    check('R3 "Add a workout" opens the Add sheet for that day', true);
    await page.click('#ov [data-a="ov-close"]');
    check('R4 opening and browsing wrote nothing, and the old rest record is not rewritten', (await snap()) === s0);
    const st = await M(() => { const X = window.MorningLaps, s = X.statsFor('tyson'), auto = X.autoRestDates('tyson'); return { rest: s.restDays, auto: auto.length, sat: auto.includes('2026-12-05'), wed: auto.includes('2026-12-09'), badge: X.badgesFor('tyson').filter(b => b.id === 'rest').map(b => b.earned || b.has || b.on) }; });
    check('R5 Smart Rest counts the automatic rest days (past days only, today not yet)', st.auto > 0 && st.rest >= st.auto && st.sat && !st.wed, JSON.stringify(st));
  });

  /* --- L: going live on a day with a lift saved asks first and never re-times it --- */
  const savedToday = () => seed((kv, s) => { s[WED] = strength(WED, 'fba', { squat: r3(135, 8), dbbench: r3(50, 10), latpull: r3(110, 10) }, { liveMin: 40, treadmill: { minutes: 0, title: '' } }); return {}; });
  await section('L', async () => {
    await open({ me: 'tyson', init: savedToday() + STUB });
    const r0 = await ses(WED);
    check('L0 a logged day shows no rest status', !(await has(page, '#restStatus')));
    await openLiftSheet(); await page.click('#wmStart'); await page.waitForSelector('#liveSavedLine');
    const line = await txt(page, '#liveSavedLine');
    check('L1 Start on a day with a lift saved asks "Add to this day\'s workout, or start a new one?" with the saved sets and minutes', /9 sets · 40 min/.test(line) && line.includes('Add to this day\'s workout, or start a new one?') && await has(page, '#liveAddTo') && await has(page, '#liveNew') && !(await M(() => !!window.MorningLaps.wmState())), line);
    await page.click('#ov [data-a="ov-close"]'); await page.waitForTimeout(200);
    check('L1 Cancel changes nothing', same(await ses(WED), r0) && !(await M(() => !!window.MorningLaps.wmState())));
    await openLiftSheet(); await page.click('#wmStart'); await page.waitForSelector('#liveAddTo'); await page.click('#liveAddTo');
    await intoLive();
    await page.clock.fastForward(6 * 60000);
    await logOne(); await page.clock.fastForward(4 * 60000);
    await finishSave();
    const r1 = await ses(WED), live = await M(() => window.MorningLaps.wmState().min || null);
    const setsOf = r => Object.keys(r.ex).reduce((a, k) => a + r.ex[k].reps.filter(x => x != null).length, 0);
    check('L2 "Add to this day\'s workout": the saved minutes are kept and the new ones added, never the live clock alone', r1.liveMin >= 40 + 9 && r1.liveMin <= 40 + 12 && r1.liveMin !== r0.liveMin, JSON.stringify([r0.liveMin, r1.liveMin, live]));
    check('L2 the saved sets are all still there, plus the one logged', setsOf(r1) === setsOf(r0) + 1 && same(r1.ex.squat.reps, [8, 8, 8]) && r1.day === 'fba', JSON.stringify(r1.ex));
    await ctx.close();
    // a new one: merged into the day, which keeps its own name and its saved minutes
    await open({ me: 'tyson', init: savedToday() + STUB });
    await openLiftSheet(); await page.click('#wmStart'); await page.waitForSelector('#liveNew'); await page.click('#liveNew');
    await intoLive();
    const k0 = await curKey();
    await page.clock.fastForward(5 * 60000); await logOne(); await page.clock.fastForward(5 * 60000);
    await finishSave();
    const r2 = await ses(WED);
    check('L3 "Start a new one": a different workout, saved into the day with the old sets kept and the minutes added', r2.day === 'fba' && same(r2.ex.squat, r0.ex.squat) && same(r2.ex.dbbench, r0.ex.dbbench) && same(r2.ex.latpull, r0.ex.latpull) && !!r2.ex[k0] && r2.liveMin >= 40 + 9 && r2.liveMin <= 40 + 12, JSON.stringify([k0, r2.liveMin, Object.keys(r2.ex)]));
  });

  /* --- U: "unsaved changes" only when the draft really differs; a stale draft is a quiet note --- */
  await section('U', async () => {
    const PAST = plus(WED, -2); // Mon Dec 7
    await open({ me: 'tyson', init: seed((kv, s) => { s[PAST] = strength(PAST, 'fba', { squat: r3(135, 8), dbbench: r3(50, 10) }); return {}; }) + STUB });
    const fn = await M(d => { const X = window.MorningLaps, rec = X.state.sessions[d], a = X.seedFromRecord(rec), b = X.seedFromRecord(rec); b.ex.squat.reps[0] = '9'; return [X.draftDiffers(a, rec), X.draftDiffers(b, rec)]; }, PAST);
    check('U1 a draft made from the record is not a change; a typed different rep is', same(fn, [false, true]), JSON.stringify(fn));
    // the Dec 1 case: an identical account draft left on a past day
    await M(d => { const X = window.MorningLaps, d0 = X.seedFromRecord(X.state.sessions[d]); d0.fromRecord = true; d0.updatedAt = '2026-12-07T19:00:00Z'; X.state.drafts[d] = d0; }, PAST);
    await pickDay(page, PAST);
    const u = await M(() => ({ main: document.getElementById('main').textContent, note: (document.getElementById('draftNote') || {}).textContent || '' }));
    check('U2 an identical stale draft never says "unsaved changes": it is a quiet "Draft from" note with Discard and Review', !/unsaved changes/i.test(u.main) && /^Draft from Mon Dec 7, /.test(u.note.trim()) && u.note.includes('same as what\'s saved') && await has(page, '#draftDiscard') && await has(page, '#draftReview'), JSON.stringify(u.note));
    const s0 = await snap();
    await page.click('#draftDiscard'); await page.waitForFunction(d => !window.MorningLaps.state.drafts[d], PAST);
    check('U3 Discard drops only the draft: the saved day is untouched', (await snap()).split('|').slice(0, 1).join() === s0.split('|').slice(0, 1).join() && !(await has(page, '#draftNote')));
  });

  /* --- W: a past day never offers a starting guess below what is logged --- */
  await section('W', async () => {
    const PAST = plus(WED, -2);
    await open({ me: 'tyson', init: seed((kv, s) => { s[PAST] = strength(PAST, 'fba', { cablecurl: r3(50, 12), squat: r3(135, 8) }); return {}; }) + STUB });
    await pickDay(page, PAST); await page.waitForSelector('[data-row="prog"]'); await page.click('[data-row="prog"]'); await page.waitForSelector('#liftSheet');
    const b = await M(() => Array.from(document.querySelectorAll('[data-usew]')).map(e => ({ k: e.dataset.usew, v: Number(e.dataset.val), hid: e.hidden, w: Number((document.getElementById('w-' + e.dataset.usew) || {}).value) })));
    const low = b.filter(x => !x.hid && isFinite(x.w) && x.w > 0 && x.v < x.w);
    check('W1 no "Use N lb" below the weight logged on a past day (the curl had no history: its starting guess is lower)', b.length >= 2 && low.length === 0 && b.some(x => x.k === 'cablecurl'), JSON.stringify(b));
    const f = await M(() => { const X = window.MorningLaps, ex = X.EX.cablecurl; return [X.useWHidden(ex, { w: '50' }, { w: 30 }), X.useWHidden(ex, { w: '' }, { w: 30 }), X.useWHidden(ex, { w: '20' }, { w: 30, last: { w: 30 } })]; });
    check('W2 the rule: hidden above a starting guess, shown when empty, shown when history says more', same(f, [true, false, false]), JSON.stringify(f));
  });

  /* --- D: Dec 1, restored on Tyson's tap only --- */
  const DEC1 = '2026-12-01';
  const broken = () => strength(DEC1, 'fba', { legpress: r3(180, 10), chestpress: { w: 80, reps: [10, 10] }, latpull: r3(110, 10), shoulderpress: r3(60, 10), legcurl: { w: 70, reps: [12, 12] }, legraise: { reps: [10, 10] } },
    { liveMin: 1, liveTm: true, treadmill: { minutes: 20, title: '', solo: true }, rate: { legpress: 'ok', chestpress: 'ok', latpull: 'hard', shoulderpress: 'ok', legcurl: 'ok', legraise: 'ok' }, planned: ['legpress', 'chestpress', 'latpull', 'shoulderpress', 'legcurl', 'legraise'], plannedBase: ['squat', 'dbbench', 'latpull', 'dbshoulder', 'legcurl', 'legraise'], swaps: { dbbench: 'chestpress', dbshoulder: 'shoulderpress', squat: 'legpress' }, phase: 1 });
  await section('D', async () => {
    await open({ me: 'tyson', init: seed((kv, s) => { s[DEC1] = broken(); return {}; }) + STUB + keep() });
    const s0 = await snap(), r0 = await ses(DEC1);
    await pickDay(page, DEC1); await page.waitForSelector('#dec1Card');
    const card = await M(() => ['#dec1Before', '#dec1After', '#dec1Week'].map(s => document.querySelector(s).textContent));
    check('D1 the Dec 1 card shows before and after: sets, minutes, volume, and this week\'s Move minutes and score', /^Now: 15 sets · /.test(card[0]) && /^Restored: 14 sets · 37 min · /.test(card[1]) && /This week: Move \d+ → \d+ min · score [\d.]+ → [\d.]+\./.test(card[2]), JSON.stringify(card));
    await go(page, 'history'); await go(page, 'train'); await pickDay(page, plus(DEC1, 1)); await pickDay(page, DEC1);
    check('D2 opening the day and browsing wrote nothing', (await snap()) === s0);
    await page.click('#dec1Restore'); await page.waitForSelector('#dec1Done');
    const r1 = await ses(DEC1), rest = x => { const c = JSON.parse(JSON.stringify(x)); delete c.ex.legraise; delete c.liveMin; delete c.liveTm; delete c.updatedAt; delete c.progAt; return c; };
    check('D3 the tap restores leg raises to one set and 37 minutes, nothing else', same(r1.ex.legraise.reps, [10]) && r1.liveMin === 37 && !r1.liveTm && same(rest(r1), rest(r0)) && same(r1.treadmill, r0.treadmill) && same(r1.rate, r0.rate), JSON.stringify([r1.ex.legraise, r1.liveMin]));
    check('D3 the card says what changed, before and after', /15 sets · .* → 14 sets · 37 min/.test(await txt(page, '#dec1Done')) && !(await has(page, '#dec1Restore')), await txt(page, '#dec1Done'));
    await ctx.close();
    await open({ me: 'jacquie', init: seed((kv, s) => { s[DEC1] = broken(); return {}; }) + STUB + keep() });
    await pickDay(page, DEC1);
    check('D4 Jacquie never sees it', !(await has(page, '#dec1Card')));
  });

  /* --- C: the coach and the live workout --- */
  await section('C', async () => {
    const mem = { notes: [{ id: 'n1', text: 'Hates exercises with no back support (e.g. dumbbell overhead triceps extension); prefers back-supported machines', at: '2026-11-30T12:00:00Z' }] };
    await open({ me: 'tyson', init: local(seedDocs({ tProfile: { tips: 'off', plan: 'program', coachMem: mem }, jProfile: { tips: 'off' }, settings: { swaps: { dbtri: 'pushdown' } } })) + STUB });
    await liveLift();
    await page.click('#wmAsk'); await page.waitForSelector('#chatSheet');
    await send('No legs today', [{ tool: 'change_today', args: { exercises: ['seatedrow', 'cablelat', 'facepull', 'cablecurl', 'dbtri', 'dbcurl', 'latpull'] } }]);
    const k1 = await keys();
    check('C1 a rebuilt list has one curl, and "never use" Dumbbell triceps extension came back as the pushdown', k1.filter(k => ['cablecurl', 'dbcurl', 'hammer', 'machinecurl', 'inclinecurl'].includes(k)).length === 1 && !k1.includes('dbtri') && k1.includes('pushdown'), JSON.stringify(k1));
    const o2d = await send('Two curls please', [{ tool: 'change_today', args: { exercises: ['seatedrow', 'cablecurl', 'dbcurl', 'latpull'], allow_double: true } }]);
    const k2 = await keys();
    check('C2 two curls only when asked (allow_double)', k2.includes('cablecurl') && k2.includes('dbcurl'), JSON.stringify([k2, await M(() => { const d = window.MorningLaps.state.drafts['2026-12-09']; return [d.rebuild, d.wlist, d.order]; })]));
    await send('Back to it', [{ tool: 'change_today', args: { exercises: ['seatedrow', 'cablelat', 'facepull', 'cablecurl', 'pushdown', 'latpull'] } }]);
    const o1 = await send('Swap the cable curl for dumbbell curls', [{ tool: 'swap_exercise', args: { from: 'cablecurl', to: 'dbcurl' } }]);
    const k3 = await keys();
    check('C3 a coach-added exercise swaps in the live list', !o1[0].error && k3.includes('dbcurl') && !k3.includes('cablecurl'), JSON.stringify([o1, k3]));
    const o2 = await send('Swap it for seated cable curl', [{ tool: 'swap_exercise', args: { from: 'dbcurl', to: 'Seated cable curl' } }]);
    check('C4 a name the app does not have is refused with real options, nothing changed', !!o2[0].error && /not an exercise in the app/.test(o2[0].error) && /Biceps curl machine|Incline dumbbell curl|Cable biceps curl/.test(o2[0].error) && same(await keys(), k3), JSON.stringify(o2));
    const o3 = await send('Swap curls for lat pulldown', [{ tool: 'swap_exercise', args: { from: 'dbcurl', to: 'latpull' } }]);
    check('C5 a swap to one already in the list is refused with options not in it', !!o3[0].error && /already in the list/.test(o3[0].error) && same(await keys(), k3), JSON.stringify(o3));
    const o4 = await send('Not comfortable, swap it', [{ tool: 'swap_exercise', args: { from: 'dbcurl' } }]);
    const k4 = await keys(), mc = k4.find(k => !k3.includes(k));
    const c6 = await M(k => k ? { name: window.MorningLaps.EX[k].name, back: !!window.MorningLaps.EX[k].back } : null, mc);
    check('C6 with no "to", the best same-muscle option that fits his notes is used at once (back-supported first)', !o4[0].error && c6 && /curl/i.test(c6.name) && c6.back, JSON.stringify([o4, c6]));
    const cur = await curKey(), ctxt = await M(() => window.MorningLaps.liveContext('tyson'));
    check('C7 the coach always sees the current exercise by name, key and set', ctxt.includes('Current exercise: ') && ctxt.includes('[key ' + cur + ', set ') && ctxt.includes('"This one"'), ctxt.slice(0, 300));
    const o5 = await send('I don\'t like this one', [{ tool: 'swap_exercise', args: { from: 'the one I\'m on' } }]);
    const cur2 = await curKey(), k5 = await keys();
    check('C8 "the one I\'m on" swaps the exercise on screen, nothing else', !o5[0].error && cur2 !== cur && !k5.includes(cur) && k5.length === k4.length, JSON.stringify([cur, cur2, o5]));
    const prompt = await M(() => (window.__chatAsked || []).slice(-1)[0].input);
    check('C9 the prompt carries the rules: the one I\'m on, real options, no doubles', /THE ONE I'M ON/.test(prompt) && /NOT COMFORTABLE/.test(prompt) && /NO DOUBLES/.test(prompt));
    check('C10 each change comes with Undo', (await M(() => !!window.MorningLaps.state.autoLast)) || await has(page, '[data-a="auto-undo"]'));
  });

  /* --- C: the coach card and tips show the workout actually planned --- */
  await section('K', async () => {
    const plan = { v: 1, date: THU, plan: 'lift', by: 'coach', at: '2026-12-09T20:00:00Z', workout: ['chestpress', 'seatedrow', 'shoulderpress', 'cablelat', 'facepull', 'cablecurl', 'dbtri'].map(key => ({ key, sets: 3, reps: '10-12' })) };
    await open({ me: 'tyson', time: at(THU), init: seed(kv => ({ ['profiles/tyson/plans/' + THU]: plan }), { settings: { swaps: { dbtri: 'pushdown' } } }) + STUB });
    const nx = await M(d => { const X = window.MorningLaps, n = X.coachNext('tyson', d)[0]; return { name: n.name, keys: n.list.map(x => x.key) }; }, THU);
    check('K1 the coach\'s next lift is the planned one, not the template (no legs), with never-use applied', /^Full Body [AB] · no legs$/.test(nx.name) && same(nx.keys, ['chestpress', 'seatedrow', 'shoulderpress', 'cablelat', 'facepull', 'cablecurl', 'pushdown']), JSON.stringify(nx));
    await go(page, 'train');
    const tr = await M(() => [(document.getElementById('planRowTitle') || {}).textContent, (document.getElementById('planRowSub') || {}).textContent || '']);
    check('K2 Train\'s Today card shows the same workout', tr[0] === 'Today · ' + nx.name && tr[1].includes('Chest press machine') && tr[1].includes('Cable triceps pushdown') && !tr[1].includes('Barbell back squat'), JSON.stringify(tr));
    await go(page, 'coach');
    const pin = await M(() => (document.getElementById('coachPinText') || {}).textContent);
    check('K3 the Coach tab\'s Today bar shows the same workout', pin === nx.name, pin);
    // a body part the coach moved here from another day (`add`) follows the planned list (Dec 3 on the real data)
    await M(([d, p]) => window.MorningLaps._applyRemote('profiles/tyson/plans/' + d, Object.assign({}, p, { add: ['legcurl', 'legext'], addFrom: '2026-12-08', addWord: 'legs' })), [THU, plan]);
    await page.waitForTimeout(200);
    const nx2 = await M(d => { const n = window.MorningLaps.coachNext('tyson', d)[0]; return { name: n.name, keys: n.list.map(x => x.key) }; }, THU);
    check('K4 legs moved here from another day stay on the planned workout', same(nx2.keys, nx.keys.concat(['legcurl', 'legext'])) && !/no legs/.test(nx2.name), JSON.stringify(nx2));
  });

  /* --- G: gap prompts --- */
  await section('G', async () => {
    const lunch = d => ({ v: 1, date: d, items: [{ id: 'l' + d, meal: 'l', name: 'Turkey sandwich', qty: 1, unit: 'serving', n: [450, 30, 40, 15] }], water: 32 });
    const EVE = T('2026-12-10T00:15:00Z'); // 6:15 p.m. in Indianapolis on Wed Dec 9: lunch time has passed
    await open({ me: 'tyson', time: EVE, init: seed(kv => ({ ['profiles/tyson/food/' + plus(WED, -2)]: lunch(plus(WED, -2)), ['profiles/tyson/food/' + plus(WED, -3)]: lunch(plus(WED, -3)) })) + STUB });
    await go(page, 'fuel'); await page.click('[data-a="water"][data-oz="8"]'); await page.clock.fastForward(2700);
    const t1 = await M(() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent; });
    check('G1 after a log, a usual meal missing by the next meal\'s time gets one ask', t1.includes('No lunch logged. Did you eat? Tell me what and I\'ll add it.') && t1.includes('Tell Coach'), t1);
    await page.clock.fastForward(10000);
    await page.click('[data-a="water"][data-oz="8"]'); await page.clock.fastForward(2700);
    const t2 = await M(() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent; });
    check('G2 only once per meal per day', !t2.includes('No lunch logged'), t2);
    const db = await kvAt('profiles/tyson/gaps');
    check('G2 what was asked stays on this phone (nothing written to the log for it)', !db && !!(await M(() => localStorage.getItem('ml.gaps'))));
    await ctx.close();
    // the morning hello asks about yesterday, once
    await open({ me: 'tyson', time: at(THU), init: seed() + STUB });
    const h = await M(() => [window.MorningLaps.helloText('tyson'), window.MorningLaps.helloText('tyson')]);
    check('G3 the morning hello asks about a yesterday with nothing logged, and never twice', /Nothing was logged yesterday: a rest day, or did some of it not make it in\?/.test(h[0]) && !/yesterday/i.test(h[1].replace(h[0].split(' Nothing was logged')[0], '')) && h[0].split(/(?<=[.?!]) /).length <= 6, JSON.stringify(h));
    const y = await M(() => { const X = window.MorningLaps, t = X.state.selDate; return X.yesterdayGaps('tyson'); });
    check('G3 nothing to ask a second time', y === null, JSON.stringify(y));
  });

  /* --- S: coach style, per person --- */
  await section('S', async () => {
    await open({ me: 'tyson', init: seed() + STUB });
    const c = await M(() => [window.MorningLaps.chatContext('tyson'), window.MorningLaps.chatContext('jacquie'), window.MorningLaps.styleOf('tyson'), window.MorningLaps.styleOf('jacquie')]);
    check('S1 defaults: Tyson tough love, Jacquie gentle, and the style is in the coach\'s context', c[0].includes('Coach style Tyson picked (Me > Coach): Tough love.') && c[1].includes('Coach style Jacquie picked (Me > Coach): Gentle.') && c[2] === 'tough' && c[3] === 'gentle', JSON.stringify(c.map(x => String(x).slice(-80))));
    await go(page, 'me'); await page.waitForSelector('#coachStyleSeg');
    check('S2 Me > Coach has the Coach style switch, Tough love on', (await txt(page, '#coachStyleSeg button.on')) === 'Tough love' && (await txt(page, '#coachStyleNote')).includes('Never comments on weight or body size'));
    await page.click('#coachStyleSeg [data-v="balanced"]'); await page.waitForFunction(() => window.MorningLaps.styleOf('tyson') === 'balanced');
    check('S2 picking Balanced saves it on his profile only', (await kvAt('profiles/tyson')).coachStyle === 'balanced' && !(await kvAt('profiles/jacquie')).coachStyle && (await M(() => window.MorningLaps.chatContext('tyson'))).includes(': Balanced.'));
    await go(page, 'coach');
    await send('How am I doing?', []);
    const p = await M(() => window.__chatAsked.slice(-1)[0].input);
    check('S3 the prompt carries the style and the rules every style keeps', /COACH STYLE: Balanced/.test(p) && /never comment on weight or body size/.test(p) && /Pain or injury: never push/.test(p) && /No swearing unless they swear first/.test(p) && /more understanding/.test(p));
  });

  /* --- P: a past day opens on its recap --- */
  await section('P', async () => {
    const FRI = '2026-12-04';
    await open({ me: 'tyson', init: seed() + STUB + keep() });
    const s0 = await snap(), a0 = await M(() => window.__asked.length);
    await pickDay(page, FRI); await page.waitForSelector('#recap');
    const r = await M(() => ({ title: document.getElementById('recapTitle').textContent, big: Array.from(document.querySelectorAll('#recapBig .rbig')).map(e => e.id), stats: Array.from(document.querySelectorAll('#recapStats .rstat')).map(e => e.id), comment: document.querySelector('#recapComment p').textContent, edit: !!document.getElementById('recapEdit'), take: !!document.getElementById('recapTakeBtn') }));
    check('P1 a past day opens on its recap: title, big numbers, one row of stats, a coach comment, Edit and Coach\'s take', r.title === 'Legs' && same(r.big, ['recapSets', 'recapMin', 'recapVol']) && same(r.stats, ['recapMove', 'recapFuel', 'recapFood', 'recapProt', 'recapWater', 'recapSleep']) && r.comment.length > 10 && r.edit && r.take, JSON.stringify(r));
    check('P1 showing the recap asked the coach nothing and wrote nothing', (await M(() => window.__asked.length)) === a0 && (await snap()) === s0);
    await M(() => { window.__mealReply = { take: 'Strong legs day. Same weights next time, one more rep.' }; });
    await page.click('#recapTakeBtn'); await page.waitForSelector('#recapTake');
    const saved = await kvAt('profiles/tyson/recaps/' + FRI);
    check('P2 Coach\'s take asks once, on the tap, and is saved for that day', (await M(() => window.__asked.length)) === a0 + 1 && saved && saved.text === 'Strong legs day. Same weights next time, one more rep.' && (await txt(page, '#recapTake')) === saved.text, JSON.stringify(saved));
    await pickDay(page, WED); await pickDay(page, FRI); await page.waitForSelector('#recapTake');
    check('P2 coming back shows the saved take, without asking again', (await M(() => window.__asked.length)) === a0 + 1 && !(await has(page, '#recapTakeBtn')));
    await page.click('#recapEdit'); await page.waitForSelector('[data-row="prog"]');
    check('P3 Edit opens the editor for that day', !(await has(page, '#recap')) && (await txt(page, '[data-row="prog"]')).includes('Legs'));
    await pickDay(page, WED);
    check('P4 today never shows a recap', !(await has(page, '#recap')));
  });

  check('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  await browser.close();
  process.exit(finish('v34') ? 1 : 0);
})();
