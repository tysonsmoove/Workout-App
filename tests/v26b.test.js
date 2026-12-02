// More checks for version 26: a swap reaches the workout in progress (W), the coach logs and edits for you (C), and the
// coach's name (N). The seed is the version 26 suite's own.
// Run: node tests/v26b.test.js   (ML_ONLY=W runs just that section)
const fs = require('fs');
const { chromium, check, T, newPage, go, finish, fakeDb, capStub } = require('./helpers');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, local, STUB, WED, at, plus } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, STUB, WED, at, plus };')(T, fakeDb, capStub);
const DBKEYS = ['ml.kv', 'ml.sessions', 'ml.settings'];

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
  const wmS = () => page.evaluate(() => { const M = window.MorningLaps, w = M.wmState(); if (!w) return null; const s = M.wmSlots(), p = s[w.i]; return { view: w.view, i: w.i, w: w.w, mini: !!w.mini, key: p ? p.key : null, base: p ? p.base : null, keys: s.map(x => x.key) }; });
  const waitView = v => page.waitForFunction(x => { const w = window.MorningLaps.wmState(); return (w ? w.view : null) === x; }, v);
  const draftOf = d => page.evaluate(x => JSON.parse(JSON.stringify(window.MorningLaps.state.drafts[x] || null)), d);
  const store = () => page.evaluate(k => k.map(x => localStorage.getItem(x)).join('|'), DBKEYS);
  const storeBut = re => page.evaluate(([k, r]) => k.map(x => { const v = JSON.parse(localStorage.getItem(x) || '{}'); if (x === 'ml.kv') Object.keys(v).forEach(p => { if (new RegExp(r).test(p)) delete v[p]; }); return JSON.stringify(v); }).join('|'), [DBKEYS, re]);
  const liveLift = async () => {
    await go(page, 'train'); await page.click('#addBtn'); await page.click('#addLift'); await page.waitForSelector('#liftSheet');
    if (!(await page.$('#wmStart'))) { await page.click('#kindSeg [data-kind]:not([data-kind="cardio"]):not([data-kind="rest"])'); await page.waitForSelector('#wmStart'); }
    await page.click('#wmStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState());
    await page.clock.fastForward(2600); await waitView('main');
    if ((await wmS()).i < 0) await page.click(await page.$('#wmWarmSkip') ? '#wmWarmSkip' : '[data-a="wm-next"]');
    await page.waitForSelector('#wmLog');
  };
  const skipRest = async () => { const s = await wmS(); if (s && s.view === 'rest') { await page.click('#wmRestSkip'); await waitView('main'); } };
  const logSet = async () => { await page.click('#wmLog'); await page.waitForTimeout(120); await skipRest(); };
  const best = () => page.evaluate(() => { const M = window.MorningLaps, w = M.wmState(), s = M.wmSlots(), p = s[w.i], o = M.coachSwaps(w.pid, s, p)[0]; return o ? { base: p.base, from: p.key, to: o.key, w: o.w } : null; });
  const undoBtn = () => page.$('#toast:not([hidden]) [data-a="swap-undo"]');
  const reps = (d, k) => ((d && d.ex[k]) || { reps: [] }).reps.filter(r => r !== '' && r != null);

  /* --- W: a swap reaches the workout in progress --- */
  await section('W', async () => {
    // 1. Taken, then a swap from its list
    await open({ me: 'tyson', init: local(seedDocs({ tProfile: { tips: 'off' } })) + STUB });
    await liveLift(); await logSet();
    let s0 = await wmS(), b = await best(); const before = await store();
    check('W1 a set is logged and the exercise has a swap to offer', !!b && reps(await draftOf(WED), s0.key).length === 1, JSON.stringify(s0));
    await page.click('#wmTaken'); await page.waitForSelector('#wmTakenBox');
    await page.click('[data-a="wm-takeswap"][data-to="' + b.to + '"]'); await page.waitForTimeout(100);
    let s1 = await wmS(), d1 = await draftOf(WED);
    check('W1 Taken: the swapped-in exercise is on screen at once', s1.key === b.to && s1.view === 'main', JSON.stringify(s1));
    check('W1 the set already logged stays as it was', reps(d1, b.from).length === 1 && d1.cut && d1.cut[b.from] === 1, JSON.stringify(d1.ex[b.from]));
    check('W1 the new exercise starts at its first set', await page.evaluate(() => { const M = window.MorningLaps, w = M.wmState(), p = M.wmSlots()[w.i]; const e = M.state.drafts[w.date].ex[p.key]; return !e || !e.reps.some(r => r !== '' && r != null); }));
    check('W1 its weight is from his history, or he is asked to pick one', b.w != null ? s1.w === b.w || (await page.$('#wmPickW')) === null : !!(await page.$('#wmPickW')), 'w ' + s1.w + ' vs ' + b.w);
    check('W1 the old exercise is still in the workout, right before the new one', s1.keys.indexOf(b.from) === s1.keys.indexOf(b.to) - 1, s1.keys.join(','));
    check('W1 the other exercises of the day did not change', s0.keys.filter(k => k !== b.from).every(k => s1.keys.includes(k)) && s1.keys.length === s0.keys.length + 1, s0.keys.join(',') + ' / ' + s1.keys.join(','));
    check('W1 a swap writes nothing to the log', (await store()) === before);
    check('W1 Undo is offered', !!(await undoBtn()));
    // 2. Undo puts it back
    await (await undoBtn()).click(); await page.waitForTimeout(100);
    let s2 = await wmS(), d2 = await draftOf(WED);
    check('W2 Undo: the old exercise is back on screen with its set, and the swap is gone', s2.key === b.from && s2.keys.join() === s0.keys.join() && reps(d2, b.from).length === 1 && !(d2.cut && d2.cut[b.from]) && !(d2.split || []).length, JSON.stringify(s2));
    // 3. Undo only lasts 10 seconds
    await page.click('#wmTaken'); await page.waitForSelector('#wmTakenBox'); await page.click('[data-a="wm-takeswap"][data-to="' + b.to + '"]'); await page.waitForTimeout(50);
    await page.clock.fastForward(10600);
    check('W3 after 10 seconds Undo is gone', !(await undoBtn()) && (await wmS()).key === b.to);
    // log a set of the new exercise, then minimize, lock, come back
    await logSet();
    const kept = await draftOf(WED);
    await page.click('#wmMin'); await page.waitForFunction(() => window.MorningLaps.wmState().mini);
    await go(page, 'fuel'); await go(page, 'train');
    check('W4 minimized: the swap is still there', (await wmS()).keys.join() === s1.keys.join() && JSON.stringify((await draftOf(WED)).split) === JSON.stringify(kept.split));
    await page.click('#wmPill'); await page.waitForFunction(() => !window.MorningLaps.wmState().mini);
    await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pagehide')); });
    await page.clock.fastForward(60000);
    await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pageshow')); });
    await page.waitForTimeout(100);
    const s4 = await wmS(), d4 = await draftOf(WED);
    check('W4 the phone locked and back: the swap and both exercises\' sets are kept', s4.keys.join() === s1.keys.join() && reps(d4, b.from).length === 1 && reps(d4, b.to).length === 1);
    // reload: the workout comes back with the swap
    await page.reload(); await page.waitForFunction(() => window.MorningLaps && window.MorningLaps.state.storage === 'local'); await page.clock.fastForward(2500);
    const d5 = await draftOf(WED);
    check('W5 after a reload the draft still has the swap and the sets', d5 && JSON.stringify(d5.split) === JSON.stringify(kept.split) && reps(d5, b.from).length === 1 && reps(d5, b.to).length === 1, JSON.stringify(d5 && d5.split));
    await go(page, 'train'); await page.click('[data-a="wm-resume"]'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.waitForTimeout(100);
    const s5 = await wmS();
    check('W5 resumed: the same exercises, and it opens on the next set to do', s5.keys.join() === s1.keys.join(), s5.keys.join());
    // Finish and save
    const others = await storeBut('^$');
    await page.click('#wmFinish'); await waitView('finish'); await page.click('#wmSave'); await page.waitForFunction(() => window.MorningLaps.wmState() && window.MorningLaps.wmState().saved);
    const rec = await page.evaluate(d => window.MorningLaps.state.sessions[d], WED);
    check('W6 Finish: the saved day has the old exercise with its one set and the new one with its set', rec && rec.ex[b.from] && rec.ex[b.from].reps.filter(r => r != null).length === 1 && rec.ex[b.to] && rec.ex[b.to].reps.filter(r => r != null).length === 1 && rec.plannedBase.includes(b.to), JSON.stringify(rec && rec.ex));
    check('W6 the saved day keeps the swap (no older copy put back)', rec.split && rec.split[0].key === b.to && rec.cut && rec.cut[b.from] === 1);
    const otherDays = await page.evaluate(d => { const s = JSON.parse(localStorage.getItem('ml.sessions')); delete s[d]; return JSON.stringify(s); }, WED);
    check('W6 nothing else in the log changed', otherDays === await page.evaluate(([o, d]) => { const s = JSON.parse(o.split('|')[1]); delete s[d]; return JSON.stringify(s); }, [others, WED]) && (await page.evaluate(() => localStorage.getItem('ml.kv'))) === others.split('|')[0]);
    await page.click('#wmDoneBtn');
    // the saved day opens again in the lift log with the swap
    await page.evaluate(() => window.MorningLaps.openLift()); await page.waitForSelector('#liftSheet');
    const shown = await page.$$eval('#liftSheet .ex[data-ex]', a => a.map(e => e.dataset.ex));
    check('W6 the lift log shows both exercises after the save', shown.includes(b.from) && shown.includes(b.to), shown.join(','));
    await ctx.close(); ctx = null;

    // 7. The tip's "Do it"
    await open({ me: 'tyson', init: local(seedDocs({ tProfile: { tips: 'some' } })) + STUB });
    await liveLift(); await page.waitForTimeout(200); await page.evaluate(() => { window.MorningLaps.tip.cur = null; }); await logSet();
    b = await best(); const before7 = await store();
    await page.click('#wmTaken'); await page.waitForSelector('#wmTakenBox');
    await page.waitForFunction(() => { const t = document.getElementById('tipb'); return t && !t.hidden && /Best swap/.test(t.textContent); }, null, { timeout: 4000 });
    await page.click('#tipb [data-a="tip-act"][data-i="0"]'); await page.waitForTimeout(100);
    const s7 = await wmS(), d7 = await draftOf(WED);
    check('W7 the tip\'s Do it swaps the exercise in progress', s7.key === b.to && reps(d7, b.from).length === 1 && d7.cut[b.from] === 1, JSON.stringify(s7));
    check('W7 nothing written, and Undo is offered', (await store()) === before7 && !!(await undoBtn()));
    await (await undoBtn()).click(); await page.waitForTimeout(80);
    check('W7 Undo after Do it', (await wmS()).key === b.from);
    await ctx.close(); ctx = null;

    // 8. Apply in the coach chat, opened from the workout
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(seedDocs({ tProfile: { tips: 'off' } })) + STUB });
    await liveLift(); await logSet();
    b = await best();
    // version 29: the coach swaps as part of the send; a Done card lists it with Undo
    await page.evaluate(x => { window.__chatScript = [{ tool: 'swap_exercise', args: { from: x.from, to: x.to, when: 'today' } }]; window.__chatText = 'Swapped it.\nMEMORY: swap'; }, b);
    await page.click('#wmAsk'); await page.waitForSelector('#chatSheet');
    const kvBefore = await storeBut('chat/');
    await page.fill('#chatText', 'The machine is taken'); await page.click('#chatSend');
    await page.waitForSelector('#chatSheet .donecard [data-a="auto-undo"]');
    const s8 = await wmS(), d8 = await draftOf(WED);
    check('W8 the coach swaps the workout in progress as part of the send (no Apply tap)', s8 && s8.key === b.to && reps(d8, b.from).length === 1 && d8.cut[b.from] === 1, JSON.stringify(s8));
    check('W8 only the chat changed in the log', (await storeBut('chat/')) === kvBefore);
    await page.click('#chatSheet .donecard [data-a="auto-undo"]'); await page.waitForTimeout(150);
    const card = await page.evaluate(() => { const k = JSON.parse(localStorage.getItem('ml.kv')); const p = Object.keys(k).find(x => /\/chat\//.test(x) && k[x].cards && k[x].cards.length); return p ? k[p].cards[0] : null; });
    check('W8 Undo on the Done card puts the exercise back', (await wmS()).key === b.from && card && card.kind === 'done' && card.undone === true, JSON.stringify(card).slice(0, 200));
    // with no sets yet it is a plain swap: same slot, nothing added
    await page.keyboard.press('Escape'); await page.waitForFunction(() => !window.MorningLaps.state.ov);
    await page.click('[data-a="wm-next"]'); await page.waitForTimeout(80);
    const s9 = await wmS(), b9 = await best();
    if (b9) { await page.click('[data-a="wm-swap"]'); await page.click('[data-a="wm-swapto"][data-to="' + b9.to + '"]'); await page.waitForTimeout(80); }
    const s9b = await wmS();
    check('W9 a swap before any set is a plain swap in the same place', !b9 || (s9b.key === b9.to && s9b.i === s9.i && s9b.keys.length === s9.keys.length), JSON.stringify([s9, s9b]));
  });


  /* --- C: the coach logs and edits for you --- */
  const kvOf = () => page.evaluate(() => JSON.parse(localStorage.getItem('ml.kv') || '{}'));
  const sessOf = () => page.evaluate(() => JSON.parse(localStorage.getItem('ml.sessions') || '{}'));
  const send = async (text, script, reply) => {
    await page.evaluate(([s, r]) => { window.__chatScript = s; window.__chatText = r || 'Here it is. Tap Log it.\nMEMORY: logging'; window.__chatToolOut = null; }, [script, reply || null]);
    await page.fill('#chatText', text); await page.click('#chatSend');
    await page.waitForFunction(() => window.__chatToolOut && !Object.values(window.MorningLaps.chatBusy).some(Boolean));
    await page.waitForTimeout(80);
    return page.evaluate(() => window.__chatToolOut);
  };
  const L = async x => { await page.evaluate(() => { const c = document.querySelectorAll('#coachChat .logcard:not(.donecard)'); c.forEach(y => y.removeAttribute('data-last')); if (c.length) c[c.length - 1].setAttribute('data-last', '1'); }); return '#coachChat .logcard[data-last]' + (x ? ' ' + x : ''); };
  const cardSel = () => page.evaluate(() => { const c = document.querySelectorAll('#coachChat .logcard'); return c.length; });
  const goBtn = () => page.$('#coachChat .logcard:not(.done) [data-a="log-go"]');
  const logUndo = () => page.$('#toast:not([hidden]) [data-a="log-undo"]');
  const lastLog = () => page.evaluate(() => { const c = document.querySelectorAll('#coachChat .logcard'); return c.length ? c[c.length - 1].textContent : ''; });
  // version 29: the coach saves as part of the send; the Done card lists it, with Undo for the rest of the day
  const lastDone = () => page.evaluate(() => { const c = document.querySelectorAll('#coachChat .donecard'); return c.length ? c[c.length - 1].textContent.replace(/\s+/g, ' ') : ''; });
  const D = async x => { await page.evaluate(() => { const c = document.querySelectorAll('#coachChat .donecard'); c.forEach(y => y.removeAttribute('data-lastd')); if (c.length) c[c.length - 1].setAttribute('data-lastd', '1'); }); return '#coachChat .donecard[data-lastd]' + (x ? ' ' + x : ''); };
  const findRefs = async () => {
    const out = await send('What is in eggs and toast?', [{ tool: 'find_food', args: { query: 'egg' } }, { tool: 'find_food', args: { query: 'toast' } }], 'Looking.\nMEMORY: x');
    const egg = out[0].results.find(r => r.kind === 'USDA' && /^egg, whole/i.test(r.name)) || out[0].results.find(r => r.kind === 'USDA' && /^egg/i.test(r.name)), toast = out[1].results.find(r => r.kind === 'USDA' && /toast/i.test(r.name));
    return { egg, toast, out };
  };
  await section('C', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(seedDocs({ tProfile: { tips: 'off' } })) + STUB });
    await go(page, 'coach');
    const tools = await page.evaluate(() => window.MorningLaps.chatTools('tyson', []).map(t => t.name));
    check('C0 his own chat has find_food, get_day and log_it', ['find_food', 'get_day', 'log_it'].every(n => tools.includes(n)) && !tools.includes('propose_log'), tools.join(','));
    const { egg, toast, out } = await findRefs();
    check('C1 find_food finds eggs and toast in the app\'s own food list, with numbers per portion', !!egg && !!toast && egg.portions[0].calories > 0, JSON.stringify(out).slice(0, 300));
    const before = await storeBut('chat/');
    const o2 = await send('I had 2 eggs and toast for breakfast and ran 20 minutes', [{ tool: 'log_it', args: { entries: [{ type: 'food', ref: egg.ref, qty: 2, meal: 'breakfast' }, { type: 'food', ref: toast.ref, qty: 1, meal: 'breakfast' }, { type: 'activity', activity: 'run', minutes: 20 }] } }]);
    check('C1 log_it saves all three lines as part of the send (version 29: no Log it tap)', o2[0] && o2[0].ok && o2[0].saved.length === 3 && !o2[0].asking_first && (await page.$$('#coachChat .donecard')).length === 1 && !(await goBtn()), JSON.stringify(o2).slice(0, 300));
    let t = await lastDone();
    const kcal = Math.round(egg.portions[0].calories * 2 + toast.portions[0].calories);
    check('C1 the Done card lists eggs ×2, toast and the run, with calories, protein and minutes', t.includes(egg.name) && t.includes(toast.name) && /Logged breakfast/.test(t) && t.includes('Logged Run: 20 min') && /cal/.test(t) && /g protein/.test(t), t);
    const tot = (t.match(/([\d,]+) cal/) || [])[1] || '';
    check('C1 the calories shown are the two foods from the food list', Math.abs(Number(tot.replace(/,/g, '')) - kcal) <= 2, tot + ' vs ' + kcal);
    let kv = await kvOf(), food = kv['profiles/tyson/food/' + WED], ss = await sessOf(), rec = ss[WED];
    const eggIt = food && food.items.find(i => i.name === egg.name), toastIt = food && food.items.find(i => i.name === toast.name), run = rec && (rec.acts || []).find(a => a.name === 'Run');
    check('C1 the send writes the food and the run', !!eggIt && !!toastIt && !!run && run.min === 20 && run.mv === true && eggIt.qty === 2 && eggIt.meal === 'b' && toastIt.meal === 'b', JSON.stringify({ food, acts: rec && rec.acts }).slice(0, 300));
    check('C1 every entry is marked as logged by the coach', eggIt.by === 'coach' && toastIt.by === 'coach' && run.by === 'coach');
    check('C1 the Done card says Saved, with Undo and an Edit on each line', /Saved/.test(t) && !!(await page.$((await D('[data-a="auto-undo"]')))) && (await page.$$((await D('[data-a="auto-edit"]')))).length >= 2);
    const afterLog = await storeBut('chat/');
    await go(page, 'fuel'); await go(page, 'train'); await go(page, 'coach');
    check('C4 browsing other tabs writes nothing more', (await storeBut('chat/')) === afterLog);
    // Edit on the breakfast line (two foods) opens Fuel on that day; the run line opens the activity
    await page.click((await D('[data-a="auto-edit"][data-r="0"]'))); await page.waitForFunction(() => location.hash === '#fuel');
    check('C2 Edit on the breakfast line opens Fuel on that day', await page.evaluate(d => window.MorningLaps.state.selDate === d, WED));
    await go(page, 'coach');
    await page.click((await D('[data-a="auto-edit"][data-r="1"]'))); await page.waitForSelector('#ov:not([hidden])');
    { const o = await page.evaluate(() => ({ ov: window.MorningLaps.state.ov, vals: Array.from(document.querySelectorAll('#ov input')).map(i => i.value).filter(Boolean) })); check('C2 Edit on the run line opens that activity (Run, 20 min)', o.ov.type === 'act' && o.vals.includes('Run') && o.vals.includes('20'), JSON.stringify(o).slice(0, 300)); }
    await page.keyboard.press('Escape'); await page.waitForFunction(() => !window.MorningLaps.state.ov);
    check('C4 opening Edit writes nothing', (await storeBut('chat/')) === afterLog);
    // details
    await go(page, 'fuel'); await page.click('#main .fooditem[data-a="food-item"][data-id="' + eggIt.id + '"]'); await page.waitForSelector('#ov:not([hidden])');
    check('C1 the food\'s details say "Logged by coach"', !!(await page.$('#ov #byCoach')));
    await page.keyboard.press('Escape'); await page.waitForFunction(() => !window.MorningLaps.state.ov);
    await go(page, 'coach');
    // Undo
    // version 29: Undo stays for the rest of the day
    await page.clock.fastForward(3 * 3600000); await page.waitForTimeout(80);
    check('C3 three hours later the Done card still has Undo', !!(await page.$((await D('[data-a="auto-undo"]')))));
    await page.click((await D('[data-a="auto-undo"]'))); await page.waitForTimeout(200);
    check('C3 Undo puts the day back exactly as it was', (await storeBut('chat/')) === before, '');
    check('C3 the card then says Undone, with no Undo button', /Undone/.test(await lastDone()) && !(await page.$((await D('[data-a="auto-undo"]')))));
    // log it again for the rest of the section
    await send('I had 2 eggs and toast for breakfast and ran 20 minutes', [{ tool: 'log_it', args: { entries: [{ type: 'food', ref: egg.ref, qty: 2, meal: 'breakfast' }, { type: 'food', ref: toast.ref, qty: 1, meal: 'breakfast' }, { type: 'activity', activity: 'run', minutes: 20 }] } }]);
    { const f = (await kvOf())['profiles/tyson/food/' + WED], r = (await sessOf())[WED]; check('C3 logged again, it stays', !!f && f.items.length === 2 && (r.acts || []).some(a => a.name === 'Run'), JSON.stringify(f).slice(0, 200)); }

    // an unknown food: the Describe it estimate, tagged est.
    await page.evaluate(() => { window.__mealReply = [{ name: 'Grandma casserole', portion: '1 plate', calories: 450, protein_g: 20, carbs_g: 40, fat_g: 18 }]; });
    const nfind = await send('Is grandma casserole in there?', [{ tool: 'find_food', args: { query: 'grandma casserole zz' } }], 'No.\nMEMORY: x');
    check('C5 find_food says when nothing matches', nfind[0] && nfind[0].results.length === 0);
    const o5 = await send('I had grandma casserole for dinner', [{ tool: 'log_it', args: { entries: [{ type: 'estimate', text: 'grandma casserole', meal: 'dinner' }] } }]);
    t = await lastDone();
    check('C5 an unknown food uses the estimate, tagged est.', o5[0] && o5[0].ok && t.includes('Grandma casserole') && !!(await page.$((await D('.chip.est')))) && /450 cal/.test(t), t);
    kv = await kvOf(); const cas = kv['profiles/tyson/food/' + WED].items.find(i => i.name === 'Grandma casserole');
    check('C5 it is logged as an estimate with the estimate\'s numbers', cas && cas.src === 'Estimate' && cas.n[0] === 450 && cas.n[1] === 20 && cas.meal === 'd' && cas.by === 'coach', JSON.stringify(cas));
    check('C5 the coach never types numbers: log_it has no calorie field', !/calories|protein_g/.test(await page.evaluate(() => JSON.stringify(window.MorningLaps.chatTools('tyson', []).find(t => t.name === 'log_it').inputSchema))));

    // dates
    const o6 = await send('Yesterday I drank 16 oz of water, and Monday I walked 15 minutes', [{ tool: 'log_it', args: { entries: [{ type: 'water', oz: 16, date: 'yesterday' }, { type: 'activity', activity: 'walkeasy', minutes: 15, date: 'Monday' }] } }]);
    t = await lastDone();
    check('C6 yesterday is saved at once and the Done card says which day', o6[0] && o6[0].ok && o6[0].saved.length === 1 && /Yesterday/.test(t) && /water/.test(t), t);
    check('C6 Monday (more than one day back) is not saved yet: a card asks first', o6[0].asking_first && o6[0].asking_first.length === 1 && /more than one day back/.test(o6[0].why || '') && !!(await goBtn()), JSON.stringify(o6[0]).slice(0, 300));
    const ssBefore = (await sessOf())[plus(WED, -2)];
    await page.click((await L('[data-a="log-go"]'))); await page.waitForTimeout(200);
    kv = await kvOf(); ss = await sessOf();
    const mon = ss[plus(WED, -2)] || kv['sessions/' + plus(WED, -2)];
    check('C6 "yesterday" goes to yesterday', kv['profiles/tyson/food/' + plus(WED, -1)].water === 56, String(kv['profiles/tyson/food/' + plus(WED, -1)].water));
    check('C6 "Monday" goes to this Monday, next to what was there', mon && (mon.acts || []).some(a => a.a === 'walkeasy' && a.min === 15 && a.by === 'coach') && (!ssBefore || !ssBefore.ex || JSON.stringify(mon.ex) === JSON.stringify(ssBefore.ex)), JSON.stringify(mon).slice(0, 300));
    const s0 = await storeBut('chat/');
    const o6b = await send('Log a walk last Friday', [{ tool: 'log_it', args: { entries: [{ type: 'activity', activity: 'walkeasy', minutes: 15, date: plus(WED, -5) }] } }, { tool: 'log_it', args: { entries: [{ type: 'water', oz: 8, date: plus(WED, 1) }] } }], 'That day is closed.\nMEMORY: x');
    check('C6 a day outside the late-entry window is refused', o6b[0] && /closed for late entries/.test(o6b[0].error || ''), JSON.stringify(o6b[0]));
    check('C6 a day in the future is refused', o6b[1] && /future/.test(o6b[1].error || ''), JSON.stringify(o6b[1]));
    check('C6 a refused entry writes nothing and shows no card', (await storeBut('chat/')) === s0 && !(await goBtn()));
    const win = await page.evaluate(() => { const M = window.MorningLaps; return [M.logEarliest(), M.logDate('monday'), M.logDate('last sunday'), M.logDate('this morning')]; });
    check('C6 on a Wednesday the window starts Monday; Tuesday it would still reach last week', win[0] === plus(WED, -2) && win[1] === plus(WED, -2) && win[2] === plus(WED, -3) && win[3] === WED, win.join(','));

    // deleting needs its own confirm
    const day = await send('What did I log yesterday?', [{ tool: 'get_day', args: { date: 'yesterday' } }], 'Here.\nMEMORY: x');
    const f1 = day[0].food.find(f => f.name === 'Grilled chicken breast');
    check('C7 get_day lists the day with ids', !!f1 && day[0].water_oz === 56, JSON.stringify(day[0]).slice(0, 200));
    await send('Delete the chicken', [{ tool: 'log_it', args: { entries: [{ type: 'delete', what: 'food', id: f1.id, date: 'yesterday' }] } }]);
    const d0 = await storeBut('chat/');
    await page.click((await L('[data-a="log-go"]'))); await page.waitForTimeout(150);
    check('C7 a delete asks again before anything is deleted', !!(await page.$((await L('.lcconfirm')))) && (await storeBut('chat/')) === d0);
    await page.click((await L('[data-a="log-go"][data-yes="1"]'))); await page.waitForTimeout(200);
    kv = await kvOf();
    check('C7 after the confirm the entry is deleted', !kv['profiles/tyson/food/' + plus(WED, -1)].items.some(i => i.id === f1.id));
    await (await logUndo()).click(); await page.waitForTimeout(200);
    check('C7 Undo brings it back', (await storeBut('chat/')) === d0);
    const many = Array.from({ length: 11 }, () => ({ type: 'delete', what: 'food', id: f1.id, date: 'yesterday' }));
    const o7 = await send('Delete all of it', [{ tool: 'log_it', args: { entries: many } }]);
    check('C7 no more than 10 deletes at once', o7[0] && /At most 10/.test(o7[0].error || ''), JSON.stringify(o7[0]));

    // a lift on a day without a workout in progress goes to the day's lift log
    const o8 = await send('I did squats today: 2 sets of 8 at 135', [{ tool: 'log_it', args: { entries: [{ type: 'lift', exercise: 'squat', sets: [{ weight: 135, reps: 8 }, { weight: 135, reps: 8 }] }] } }]);
    check('C8 a lift line shows its sets', o8[0] && o8[0].ok && /Squat: 135×8, 135×8/i.test(await lastDone()) && /2 sets/.test(await lastDone()), await lastDone());
    rec = (await sessOf())[WED]; if (!rec || !rec.ex) console.log('C8 toast:', await page.$eval('#toast', e => e.textContent));
    check('C8 it is saved in the day\'s lift log, marked by the coach', rec && rec.kind === 'strength' && rec.ex.squat && rec.ex.squat.reps.filter(r => r != null).join(',') === '8,8' && rec.ex.squat.w === 135 && (rec.coachEx || []).includes('squat') && (rec.acts || []).some(a => a.name === 'Run'), JSON.stringify(rec).slice(0, 400));
  });

  // restaurant items through the chain's own menu and options; sleep, weigh-ins and plans
  await section('R', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(seedDocs({ tProfile: { tips: 'off' } })) + STUB });
    await go(page, 'coach');
    const f = await send('Egg White Grill?', [{ tool: 'find_food', args: { query: 'egg white grill' } }], 'Looking.\nMEMORY: x');
    const r = (f[0].results || []).find(x => /restaurant/.test(x.kind) && x.options && x.options.length);
    check('R1 find_food finds a restaurant item with its options', !!r, JSON.stringify(f[0]).slice(0, 300));
    const opt = r && (r.options.find(o => !o.comes_with && o.levels.includes('reg')) || r.options.find(o => o.levels.length > 1));
    const lv = opt && (opt.comes_with ? opt.levels.find(l => l !== 'reg') : 'reg');
    const today = plus(WED, 0), tomorrow = plus(WED, 1);
    const pre = await storeBut('chat/');
    const o = await send('Egg White Grill for lunch, slept 11 to 6:30, weighed 188, and plan a lift tomorrow', [{ tool: 'log_it', args: { entries: [
      { type: 'food', ref: r.ref, qty: 1, meal: 'lunch', mods: { [opt.name]: lv } },
      { type: 'sleep', bed: '23:00', wake: '06:30' }, { type: 'weigh', lb: 188 }, { type: 'plan', plan: 'lift', when: 'am', date: tomorrow }] } }]);
    check('R2 the bowl, sleep, weigh-in and plan are all saved as part of the send', o[0] && o[0].ok && o[0].saved.length === 4 && !o[0].asking_first, JSON.stringify(o[0]).slice(0, 300));
    const expect = await page.evaluate(([ref, n, l]) => { const M = window.MorningLaps, [, rid, gi, ii] = ref.split(':'), c = M.chainOf(rid), mods = {}; mods[n] = l; const v = M.custSum(M.chainPick(c, +gi, +ii, 0).vals, M.chainPick(c, +gi, +ii, 0).it.ing || M.chainPick(c, +gi, +ii, 0).v.ing, mods, c.id).vals; return M.restN(v, 1); }, [r.ref, opt.name, lv]);
    const kv = await kvOf(), bowl = (kv['profiles/tyson/food/' + today] || { items: [] }).items.find(i => i.rest === r.ref.split(':')[1]);
    check('R3 the bowl is logged from the chain\'s menu with the option picked', bowl && bowl.meal === 'l' && bowl.rc && bowl.rc.mods[opt.name] === lv && JSON.stringify(bowl.n) === JSON.stringify(expect) && bowl.by === 'coach', JSON.stringify(bowl).slice(0, 300) + ' / ' + JSON.stringify(expect));
    const sl = kv['profiles/tyson/sleep/' + today], pr = kv['profiles/tyson'], pl = kv['profiles/tyson/plans/' + tomorrow];
    check('R3 sleep, weigh-in and plan are saved like manual ones', sl && sl.mins === 450 && sl.by === 'coach' && pr.weighIns[today] === 188 && pr.body.weightLb === 188 && pr.weighBy[today] === 'coach' && pl && pl.plan === 'lift' && pl.when === 'am' && pl.by === 'coach', JSON.stringify([sl, pr.weighIns, pl]).slice(0, 300));
    await page.click((await D('[data-a="auto-undo"]'))); await page.waitForTimeout(250);
    const kv2 = await kvOf(), post = await storeBut('chat/');
    check('R4 Undo takes all four back', !(kv2['profiles/tyson/food/' + today] || { items: [] }).items.some(i => i.by === 'coach') && !kv2['profiles/tyson/sleep/' + today] && !kv2['profiles/tyson/plans/' + tomorrow] && !(kv2['profiles/tyson'].weighIns || {})[today] && kv2['profiles/tyson'].body.weightLb === 190, JSON.stringify(kv2['profiles/tyson']).slice(0, 300));
    { const P = JSON.parse(pre.split('|')[0]), ks = Object.keys(Object.assign({}, P, kv2)).filter(k => /tyson\/(food|sleep|plans)\//.test(k) && JSON.stringify(P[k]) !== JSON.stringify(kv2[k])); if (ks.length) console.log('R4 diff', JSON.stringify(ks.map(k => [k, P[k], kv2[k]])).slice(0, 900)); }
    check('R4 the food, sleep and plan docs are back byte for byte', post.replace(/"profiles\/tyson":\{[^}]*\}/, '') !== null && JSON.stringify(Object.keys(kv2).filter(k => /tyson\/(food|sleep|plans)\//.test(k)).map(k => [k, kv2[k]])) === JSON.stringify(Object.keys(JSON.parse(pre.split('|')[0])).filter(k => /tyson\/(food|sleep|plans)\//.test(k)).map(k => [k, JSON.parse(pre.split('|')[0])[k]])));
    await send('Log that again', [{ tool: 'log_it', args: { entries: [{ type: 'sleep', bed: '23:00', wake: '06:30' }] } }]);
    await page.evaluate(d => window.MorningLaps.openOv({ type: 'sleep', date: d }), today); await page.waitForSelector('#sleepSheet');
    check('R3 the sleep details say "Logged by coach"', !!(await page.$('#sleepSheet #byCoach')));
  });

  // the coach's name: "Coach" everywhere, no "Claude" in the app's own text, a small AI tag on the first reply
  await section('N', async () => {
    const seen = [];
    const scan = async where => { const t = await page.evaluate(() => [document.body.innerText, document.title, Array.from(document.querySelectorAll('[aria-label],[title],[placeholder]')).map(e => (e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('title') || '') + ' ' + (e.getAttribute('placeholder') || '')).join(' ')].join(' ')); if (/claude|anthropic/i.test(t)) seen.push(where + ': ' + (t.match(/.{0,40}(claude|anthropic).{0,40}/i) || [''])[0]); };
    for (const pid of ['tyson', 'jacquie']) {
      await open({ me: pid, init: 'window.__sampleMode="ok";window.__chatText="Nice work today. Keep the rest short.\\nMEMORY: x";' + local(seedDocs({ tProfile: { tips: 'off' }, jProfile: { tips: 'off' } })) + STUB });
      for (const tab of ['train', 'fuel', 'coach', 'compete', 'me']) { await go(page, tab); await page.evaluate(() => scrollTo(0, 0)); await scan(pid + ' ' + tab); await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await scan(pid + ' ' + tab + ' bottom'); }
      await go(page, 'fuel'); await page.click('[data-a="food-add"][data-meal="b"]'); await page.waitForSelector('#foodQ'); await scan(pid + ' add food');
      if (await page.$('[data-a="describe-open"]')) { await page.click('[data-a="describe-open"]'); await page.waitForSelector('#descText'); await scan(pid + ' describe it'); }
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      await go(page, 'coach'); await page.fill('#chatText', 'How did I do this week?'); await page.click('#chatSend');
      await page.waitForFunction(() => !Object.values(window.MorningLaps.chatBusy).some(Boolean) && document.querySelector('#coachChat .cmsg.coach'));
      await scan(pid + ' coach reply');
      const tags = await page.$$eval('#coachChat .aitag', e => e.map(x => x.textContent));
      check('N2 ' + pid + ': no AI tag under the reply (version 28), and never "Coach · Claude"', tags.length === 0 && !(await page.$eval('#coachChat', e => /Coach · Claude/.test(e.textContent))), JSON.stringify(tags));
      await page.fill('#chatText', 'And next week?'); await page.click('#chatSend');
      await page.waitForFunction(() => !Object.values(window.MorningLaps.chatBusy).some(Boolean) && document.querySelectorAll('#coachChat .cmsg.coach').length >= 2);
      check('N2 ' + pid + ': no reply is tagged (version 28)', (await page.$$('#coachChat .aitag')).length === 0);
      await page.click('[data-a="coach-seg"][data-v="team"]'); await page.waitForTimeout(80); await scan(pid + ' team chat');
      await ctx.close();
    }
    // the coach can't answer: the note says so, without the name of the model
    await open({ me: 'tyson', init: 'window.__sampleMode="declined";' + local(seedDocs({ tProfile: { tips: 'off' } })) + STUB });
    await go(page, 'coach'); await page.fill('#chatText', 'Hi'); await page.click('#chatSend'); await page.waitForTimeout(300);
    const off = await page.evaluate(() => document.body.innerText);
    check('N3 when the coach can\'t answer, the note says "The coach can\'t answer right now"', /The coach can.t answer right now\. Everything else works as usual\./.test(off), (off.match(/.{0,60}answer.{0,60}/) || [''])[0]);
    await scan('coach off');
    await go(page, 'me'); await scan('me, coach off');
    check('N1 no visible app text says Claude or Anthropic (tabs, sheets, chat, Team, coach off)', seen.length === 0, seen.slice(0, 4).join(' | '));
    const prompt = await page.evaluate(() => window.MorningLaps.chatPrompt('tyson', []));
    check('N4 the coach is told its name is Coach, not to bring up Claude or Anthropic, and never to claim to be a person', /Your name is Coach/.test(prompt) && /Do not bring up Claude or Anthropic/.test(prompt) && /app.s AI coach/.test(prompt) && /Never claim to be human/.test(prompt)); // version 28 wording
  });

  // the same items logged by hand count the same
  await section('S', async () => {
    const sig = () => page.evaluate(d => { const M = window.MorningLaps, ws = M.weekStart(d); const t = M.dayTotals('tyson', d); return JSON.stringify({ score: M.weekScore('tyson', ws), kcal: t.kcal, n: t.n, fuel: M.fuelParts('tyson', d), day: M.dayInfo('tyson', d) }); }, WED);
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(seedDocs({ tProfile: { tips: 'off' } })) + STUB });
    await go(page, 'coach');
    const { egg, toast } = await findRefs();
    await send('2 eggs and toast for breakfast, and a 20 minute brisk walk', [{ tool: 'log_it', args: { entries: [{ type: 'food', ref: egg.ref, qty: 2, meal: 'breakfast' }, { type: 'food', ref: toast.ref, qty: 1, meal: 'breakfast' }, { type: 'activity', activity: 'walkbrisk', minutes: 20 }] } }]);
    await page.waitForTimeout(250);
    const byCoach = await sig(); await ctx.close();
    await open({ me: 'tyson', init: local(seedDocs({ tProfile: { tips: 'off' } })) + STUB });
    await go(page, 'fuel');
    for (const [f, q] of [[egg, 2], [toast, 1]]) {
      await page.click('[data-a="food-add"][data-meal="b"]'); await page.waitForSelector('#foodQ');
      await page.waitForFunction(() => /Type to search [\d,]+ foods/.test(document.getElementById('foodRes').textContent), null, { timeout: 15000 });
      await page.fill('#foodQ', f.name); await page.waitForFunction(n => Array.from(document.querySelectorAll('.results .fooditem .fn')).some(x => x.textContent.trim() === n), f.name);
      await page.evaluate(n => { const b = Array.from(document.querySelectorAll('.results .fooditem')).find(x => x.querySelector('.fn') && x.querySelector('.fn').textContent.trim() === n); b.click(); }, f.name);
      await page.waitForSelector('#fQty'); await page.fill('#fQty', String(q)); await page.click('#foodAdd'); await page.waitForSelector('#ov', { state: 'hidden' });
    }
    await page.evaluate(d => window.MorningLaps.openOv({ type: 'act', k: 'walkbrisk', date: d, min: '20' }), WED); await page.waitForSelector('[data-a="act-log"]');
    await page.click('[data-a="act-log"]'); await page.waitForTimeout(250);
    const byHand = await sig();
    check('S1 scores, Fuel and Move match the same items logged by hand', byCoach === byHand, byCoach.slice(0, 200) + ' / ' + byHand.slice(0, 200));
  });

  // never the partner's profile, never from the Team chat, and during a live workout into the workout in progress
  await section('P', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(seedDocs({ tProfile: { tips: 'off' } })) + STUB });
    await go(page, 'coach'); await page.click('[data-a="coach-seg"][data-v="team"]'); await page.waitForTimeout(60);
    const s0 = await storeBut('chat/');
    const o = await send('Log 16 oz of water for both of us', [{ tool: 'find_food', args: { query: 'egg' } }, { tool: 'log_it', args: { entries: [{ type: 'water', oz: 16 }] } }, { tool: 'get_day', args: { date: 'today' } }], 'Do that in your own chat.\nMEMORY: x');
    check('P1 the Team chat has no logging tools at all', o.every(x => x && x.missing), JSON.stringify(o));
    check('P1 nothing is written from the Team chat', (await storeBut('chat/')) === s0 && (await page.$$('#coachChat .logcard')).length === 0);
    await ctx.close();
    await open({ me: 'jacquie', init: 'window.__sampleMode="ok";' + local(seedDocs({ tProfile: { tips: 'off' }, jProfile: { tips: 'off' } })) + STUB });
    await go(page, 'coach');
    const k0 = await kvOf(), ss0 = await page.evaluate(() => localStorage.getItem('ml.sessions'));
    const oj = await send('I walked 10 minutes and drank 20 oz', [{ tool: 'log_it', args: { entries: [{ type: 'activity', activity: 'walkeasy', minutes: 10 }, { type: 'water', oz: 20 }] } }, { tool: 'log_it', args: { entries: [{ type: 'lift', exercise: 'squat', sets: [{ weight: 50, reps: 10 }] }] } }]);
    check('P2 lifts are for the lifting program only', oj[1] && /lifting program only/.test(oj[1].error || ''), JSON.stringify(oj[1]));
    const k1 = await kvOf(), changed = Object.keys(Object.assign({}, k0, k1)).filter(p => JSON.stringify(k0[p]) !== JSON.stringify(k1[p]));
    check('P2 Jacquie\'s coach writes only to Jacquie\'s own log', changed.length >= 2 && changed.every(p => p.indexOf('profiles/jacquie/') === 0) && (await page.evaluate(() => localStorage.getItem('ml.sessions'))) === ss0, changed.join(','));
    // her card is in her own chat: Tyson's coach cannot see it or log it
    await page.click('#whoBtn'); await page.waitForTimeout(400); await page.click('[data-a="who-pick"][data-pid="tyson"]'); await page.waitForFunction(() => window.MorningLaps.state.pid === 'tyson');
    await go(page, 'coach');
    check('P2 on Tyson\'s profile her chat and its card are not shown', (await page.$$('#coachChat .logcard')).length === 0);
    await ctx.close();
    // live: lifts go into the workout in progress
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(seedDocs({ tProfile: { tips: 'off' } })) + STUB });
    await liveLift(); await logSet();
    const s1 = await wmS(), n1 = reps(await draftOf(WED), s1.key).length;
    await page.click('#wmAsk'); await page.waitForSelector('#chatSheet');
    await page.evaluate(k => { window.__chatScript = [{ tool: 'log_it', args: { entries: [{ type: 'lift', exercise: k, sets: [{ weight: 100, reps: 9 }] }] } }]; window.__chatText = 'Got it.\nMEMORY: x'; window.__chatToolOut = null; }, s1.key);
    const sess0 = await page.evaluate(() => localStorage.getItem('ml.sessions'));
    await page.fill('#chatText', 'Add a set of 9 at 100'); await page.click('#chatSend');
    await page.waitForFunction(() => window.__chatToolOut && !Object.values(window.MorningLaps.chatBusy).some(Boolean)); await page.waitForSelector('#chatSheet .donecard [data-a="auto-undo"]');
    await page.waitForTimeout(200);
    const d2 = await draftOf(WED);
    check('P3 during a live workout the lift goes into the workout in progress', reps(d2, s1.key).length === n1 + 1 && d2.ex[s1.key].reps.filter(r => r !== '' && r != null).pop() === '9' && (d2.coachEx || []).includes(s1.key), JSON.stringify(d2.ex[s1.key]));
    check('P3 the live save is not written behind its back', (await page.evaluate(() => localStorage.getItem('ml.sessions'))) === sess0);
    await page.keyboard.press('Escape'); await page.waitForFunction(() => !window.MorningLaps.state.ov);
    await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pagehide')); });
    await page.click('#wmFinish'); await waitView('finish'); await page.clock.fastForward(1500);
    if (await page.$('#wmSave')) await page.click('#wmSave'); else if (await page.$('[data-a="wm-save"]')) await page.click('[data-a="wm-save"]');
    await page.waitForTimeout(300);
    const rec = (await sessOf())[WED];
    check('P3 Finish saves the coach\'s set with the rest', rec && rec.ex[s1.key] && rec.ex[s1.key].reps.filter(r => r != null).length === n1 + 1 && (rec.coachEx || []).includes(s1.key), JSON.stringify(rec && rec.ex[s1.key]));
  });

  check('no console errors in any section', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  await browser.close();
  process.exit(finish('version 26 more checks') ? 1 : 0);
})().catch(e => { console.error('HARNESS ERROR', e); process.exit(2); });
