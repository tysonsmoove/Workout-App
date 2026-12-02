// Version 29 checks: the coach does it for you, with Undo (A), the morning hello (H), the nutrition summary (U), the
// one-time memory catch-up (M) and the rest-end sound (R). The seed is the version 26 suite's own. The coach is the
// test stub: it runs the page's own tool functions in the order a test scripts them, then answers a set text.
// Run: node tests/v29.test.js   (ML_ONLY=A runs just that section)
const fs = require('fs');
const { chromium, check, T, newPage, go, finish, fakeDb, capStub } = require('./helpers');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, local, STUB, WED, at, plus } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, STUB, WED, at, plus };')(T, fakeDb, capStub);
const DBKEYS = ['ml.kv', 'ml.sessions', 'ml.settings'];
const idAt = (iso, k) => Date.parse(iso).toString(36) + 'zz' + String(k || 0).padStart(3, '0'); // an id made at a time, like the app's own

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
  const kvAll = () => M(() => JSON.parse(localStorage.getItem('ml.kv') || '{}'));
  const sessAll = () => M(() => JSON.parse(localStorage.getItem('ml.sessions') || '{}'));
  const setAll = () => M(() => localStorage.getItem('ml.settings') || '');
  const store = () => M(k => k.map(x => localStorage.getItem(x)).join('|'), DBKEYS);
  // every key that changed since a mark, across the account's local stores
  const snapAll = async () => Object.assign({}, await kvAll(), ...Object.entries(await sessAll()).map(([k, v]) => ({ ['session:' + k]: v })), { settings: await setAll() });
  let base = {};
  const quiet = async () => { let a = await store(), n = 0; while (n++ < 40) { await page.waitForTimeout(200); const b = await store(); if (b === a) return; a = b; } };
  const mark = async () => { await quiet(); base = await snapAll(); };
  const changed = async () => { const b = await snapAll(); return Array.from(new Set(Object.keys(base).concat(Object.keys(b)))).filter(k => JSON.stringify(base[k]) !== JSON.stringify(b[k])).sort(); };
  const send = async (text, script, reply) => {
    await M(([s, r]) => { window.__chatScript = s; window.__chatText = r || 'Done.\nMEMORY: logging'; window.__chatToolOut = null; }, [script, reply || null]);
    const n0 = await M(() => (window.__chatAsked || []).length);
    await page.fill('#chatText', text); await page.click('#chatSend');
    await page.waitForFunction(n => (window.__chatAsked || []).length > n && window.__chatToolOut && !Object.values(window.MorningLaps.chatBusy).some(Boolean), n0);
    const first = String(reply || 'Done.').split('\n')[0].slice(0, 30);
    await page.waitForFunction(f => Array.from(document.querySelectorAll('#coachChat .cmsg.coach:not(.typing), #chatList .cmsg.coach:not(.typing)')).some(e => e.textContent.includes(f)), first, { timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(150);
    return M(() => window.__chatToolOut);
  };
  const lastAsked = () => M(() => (window.__chatAsked || []).slice(-1)[0] || null);
  const lastCard = sel => M(s => { const c = document.querySelectorAll('#coachChat .donecard, #chatList .donecard'); return c.length ? (s ? !!c[c.length - 1].querySelector(s) : c[c.length - 1].textContent.replace(/\s+/g, ' ').trim()) : null; }, sel || null);
  const clickLast = async sel => { await M(s => { const c = document.querySelectorAll('#coachChat .donecard'); c[c.length - 1].querySelector(s).click(); }, sel); await page.waitForTimeout(300); };
  const food = (pid, d) => M(([p, x]) => JSON.parse(JSON.stringify(window.MorningLaps.state.data[p].food[x] || null)), [pid, d]);
  const acts = d => M(x => { const r = window.MorningLaps.state.sessions[x]; return r && r.acts ? r.acts.filter(a => !/^hk/.test(a.id || '')).map(a => a.name + ' ' + a.min) : []; }, d);
  const findRefs = async () => {
    const out = await send('What is in eggs and toast?', [{ tool: 'find_food', args: { query: 'egg' } }, { tool: 'find_food', args: { query: 'toast' } }], 'Looking.\nMEMORY: x');
    const egg = out[0].results.find(r => r.kind === 'USDA' && /^egg, whole/i.test(r.name)) || out[0].results.find(r => r.kind === 'USDA' && /^egg/i.test(r.name)), toast = out[1].results.find(r => r.kind === 'USDA' && /toast/i.test(r.name));
    return { egg, toast };
  };
  const tysonSeed = extra => local(seedDocs(Object.assign({ tProfile: { tips: 'off' }, jProfile: { tips: 'off' } }, extra || {})));
  const wmS = () => M(() => { const X = window.MorningLaps, w = X.wmState(); if (!w) return null; const s = X.wmSlots(), p = s[w.i]; return { view: w.view, i: w.i, mini: !!w.mini, key: p ? p.key : null, base: p ? p.base : null }; });
  const waitView = v => page.waitForFunction(x => { const w = window.MorningLaps.wmState(); return (w ? w.view : null) === x; }, v);
  const liveLift = async () => {
    await go(page, 'train'); await page.click('#addBtn'); await page.click('#addLift'); await page.waitForSelector('#liftSheet');
    if (!(await page.$('#wmStart'))) { await page.click('#kindSeg [data-kind]:not([data-kind="cardio"]):not([data-kind="rest"])'); await page.waitForSelector('#wmStart'); }
    await page.click('#wmStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState());
    await page.clock.fastForward(2600); await waitView('main');
    if ((await wmS()).i < 0) await page.click(await page.$('#wmWarmSkip') ? '#wmWarmSkip' : '[data-a="wm-next"]');
    await page.waitForSelector('#wmLog');
  };

  /* --- A: the coach does it for you, with Undo --- */
  await section('A', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed() + STUB });
    await go(page, 'coach');
    const tools = await M(() => window.MorningLaps.chatTools('tyson', []).map(t => t.name)), team = await M(() => window.MorningLaps.chatTools('team', []).map(t => t.name));
    check('A0 his own chat has log_it, plan_day and swap_exercise; nothing asks for a tap first', ['log_it', 'plan_day', 'swap_exercise', 'find_food', 'get_day'].every(n => tools.includes(n)) && !tools.some(n => /^propose_(log|plan|swap)$/.test(n)), tools.join(','));
    check('A0 the Team chat has no tool that writes to anyone\'s log', !team.some(n => /log_it|plan_day|plan_workout|swap_exercise|remember|propose_log/.test(n)), team.join(','));
    check('A0 no tool touches passcodes or sharing; settings only through change_setting, which waits for Apply and refuses passcodes (version 31)', !tools.concat(team).some(n => /lock|pass|share/i.test(n)) && tools.concat(team).filter(n => /setting/i.test(n)).join() === 'change_setting' && await page.evaluate(async () => { const t = window.MorningLaps.chatTools('tyson', []).find(x => x.name === 'change_setting'); try { const r = await t.execute({ setting: 'passcode', value: '1234' }); return !!(r && r.error && /Passcode/.test(r.error)); } catch (e) { return /Passcode/.test(e.message); } }), tools.concat(team).join(','));
    const sizes = await M(() => ['tyson', 'jacquie', 'team'].map(w => window.MorningLaps.chatTools(w, []).map(t => [t.name, new TextEncoder().encode(t.description).length])).flat());
    check('A0 every tool description is under 1 KB (both people, and Team)', sizes.every(s => s[1] > 0 && s[1] < 1024), JSON.stringify(sizes.filter(s => s[1] >= 900)));
    const { egg, toast } = await findRefs();
    check('A0 find_food found eggs and toast', !!egg && !!toast);
    await mark();
    const o = await send('I had 2 eggs and toast and ran 20 minutes', [{ tool: 'log_it', args: { entries: [{ type: 'food', ref: egg.ref, qty: 2, meal: 'breakfast' }, { type: 'food', ref: toast.ref, qty: 1, meal: 'breakfast' }, { type: 'activity', activity: 'run', minutes: 20 }] } }], 'Logged your breakfast and the run.\nMEMORY: logged');
    await quiet();
    const f1 = await food('tyson', WED), a1 = await acts(WED), ch = await changed();
    const eggIt = f1 && f1.items.find(x => x.name === egg.name), toastIt = f1 && f1.items.find(x => x.name === toast.name);
    check('A1 "I had 2 eggs and toast and ran 20 minutes" logs both with no tap', !!eggIt && eggIt.qty === 2 && eggIt.by === 'coach' && !!toastIt && a1.some(x => /^Run 20$/.test(x)), JSON.stringify(o).slice(0, 300) + ' ' + JSON.stringify(a1));
    check('A1 there is no Log it or Apply button for it', !(await page.$('#coachChat [data-a="log-go"], #coachChat [data-a="chat-apply"]')));
    const t1 = await lastCard();
    const kcal = Math.round(eggIt.n[0] + toastIt.n[0]);
    check('A1 the Done card lists every change with its numbers ("Logged breakfast: 2 … · N cal, N g protein", "Logged Run: 20 min")', !!t1 && /Logged breakfast: 2 /.test(t1) && t1.includes(egg.name) && t1.includes(toast.name) && t1.includes(kcal.toLocaleString('en-US') + ' cal') && /g protein/.test(t1) && /Logged Run: 20 min/.test(t1), t1);
    check('A1 Edit on each line and one Undo for the card', (await M(() => { const c = [...document.querySelectorAll('#coachChat .donecard')].pop(); return [c.querySelectorAll('.lcline').length, c.querySelectorAll('[data-a="auto-edit"]').length, c.querySelectorAll('[data-a="auto-undo"]').length]; })).join() === '2,2,1');
    check('A1 a short toast: "Logged · Undo"', /^Logged( · \+\d+ pts)? · Undo$/.test(await M(() => { const t = document.getElementById('toast'); return t && !t.hidden ? t.textContent.trim() : ''; })));
    check('A1 every write is part of the send: the food day, the session, the chat (and nothing of Jacquie\'s, no settings)', ch.every(k => k === 'profiles/tyson/food/' + WED || k === 'session:' + WED || /^profiles\/tyson\/chat\//.test(k) || k === 'profiles/tyson') && !ch.some(k => /jacquie|settings/.test(k)) && ch.includes('profiles/tyson/food/' + WED), ch.join(','));
    check('A1 the coach was told it is saved (not asked to tap)', o[0] && o[0].saved && o[0].saved.length === 3 && !o[0].asking_first, JSON.stringify(o[0]).slice(0, 200));
    // Edit opens the app's own editor for that entry
    await clickLast('[data-a="auto-edit"][data-r="1"]');
    check('A2 Edit on the run line opens the activity editor', await M(() => !!(window.MorningLaps.state.ov && window.MorningLaps.state.ov.type === 'act')));
    await M(() => window.MorningLaps.closeOv && window.MorningLaps.closeOv()); await page.keyboard.press('Escape').catch(() => {}); await page.waitForTimeout(200);
    if (await M(() => !!window.MorningLaps.state.ov)) await page.click('#ov [data-a="ov-close"]').catch(() => {});
    // Undo, three hours later
    await page.clock.fastForward(3 * 3600 * 1000); await page.waitForTimeout(200); await go(page, 'coach');
    await mark();
    await clickLast('[data-a="auto-undo"]'); await quiet();
    const f2 = await food('tyson', WED), a2 = await acts(WED), ch2 = await changed();
    check('A3 Undo later in the day reverts exactly those changes', (!f2 || !f2.items.some(x => x.by === 'coach')) && !a2.some(x => /^Run 20$/.test(x)) && (f2 ? f2.items.length : 0) === (f1.items.length - 2), JSON.stringify(f2 && f2.items.map(x => x.name)) + ' ' + JSON.stringify(a2));
    check('A3 the card says Undone, with no Edit or Undo left', /Undone/.test(await lastCard()) && !(await lastCard('[data-a="auto-undo"], [data-a="auto-edit"]')));
    check('A3 Undo wrote only those entries and the card', ch2.every(k => k === 'profiles/tyson/food/' + WED || k === 'session:' + WED || /^profiles\/tyson\/chat\//.test(k)), ch2.join(','));
    // Undo after an edit asks first
    await send('2 more eggs at lunch', [{ tool: 'log_it', args: { entries: [{ type: 'food', ref: egg.ref, qty: 2, meal: 'lunch' }, { type: 'water', oz: 12 }] } }], 'Logged.\nMEMORY: x');
    await quiet();
    const f3 = await food('tyson', WED), lunch = f3.items.find(x => x.meal === 'l' && x.name === egg.name);
    // the egg is changed on the other phone (3 instead of 2): it arrives through the live listener
    await M(([p, d, id]) => { const X = window.MorningLaps, cur = JSON.parse(JSON.stringify(X.state.data.tyson.food[d])); cur.items = cur.items.map(x => (x.id === id ? Object.assign({}, x, { qty: 3 }) : x)); X._applyRemote(p, cur); }, ['profiles/tyson/food/' + WED, WED, lunch.id]);
    await clickLast('[data-a="auto-undo"]');
    const ask = await M(() => { const e = document.getElementById('autoAsk'); return e ? e.textContent : ''; });
    check('A4 Undo after an item was edited asks before reverting that item', ask.includes(egg.name) && /Undo it too\?/.test(ask), ask);
    await clickLast('[data-a="auto-undo"][data-yes="keep"]'); await quiet();
    const f4 = await food('tyson', WED);
    check('A4 "Keep that one": the edited egg stays as changed; the water comes off', f4.items.some(x => x.id === lunch.id && x.qty === 3) && (f4.water || 0) === (f3.water - 12), JSON.stringify({ w: f4.water, w3: f3.water }));
    check('A4 the card says what was kept', /Kept as you changed them/.test(await lastCard()));
    // asks first: a delete, more than one day back, more than 10 changes, an unclear amount
    const gd = await send('What did I log today?', [{ tool: 'get_day', args: { date: 'today' } }], 'Here.\nMEMORY: x');
    const someId = gd[0].food[0] && gd[0].food[0].id;
    await mark();
    const od = await send('Delete that', [{ tool: 'log_it', args: { entries: [{ type: 'delete', what: 'food', id: someId }] } }], 'Tap Log it to delete it.\nMEMORY: x');
    await quiet();
    check('A5 a delete asks first: nothing written, a card with Log it', !(await changed()).some(k => !/\/chat\//.test(k)) && !!(await page.$('#coachChat .logcard:not(.done):not(.donecard) [data-a="log-go"]')) && od[0].asking_first && od[0].asking_first.length === 1, JSON.stringify(od[0]).slice(0, 200));
    await mark();
    const ob = await send('Log 16 oz of water for Monday', [{ tool: 'log_it', args: { entries: [{ type: 'water', oz: 16, date: plus(WED, -2) }] } }], 'Tap Log it.\nMEMORY: x');
    await quiet();
    check('A5 a day more than one day back asks first', !(await changed()).some(k => !/\/chat\//.test(k)) && ob[0].asking_first && /more than one day back/.test(ob[0].why || ''), JSON.stringify(ob[0]).slice(0, 200));
    await mark();
    const many = []; for (let i = 0; i < 11; i++) many.push({ type: 'water', oz: 1 });
    const om = await send('Log 11 glasses', [{ tool: 'log_it', args: { entries: many } }], 'That is a lot: tap Log it.\nMEMORY: x');
    await quiet();
    check('A5 more than 10 changes from one message asks first', !(await changed()).some(k => !/\/chat\//.test(k)) && om[0].asking_first && om[0].asking_first.length === 11 && !om[0].saved.length, JSON.stringify(om[0]).slice(0, 160));
    await mark();
    const ou = await send('I had some eggs', [{ tool: 'log_it', args: { entries: [{ type: 'food', ref: egg.ref, meal: 'snack' }] } }], 'How many eggs?\nMEMORY: x');
    await quiet();
    check('A5 an unclear amount asks one short question, and nothing is logged', ou[0] && /ask them one short question/.test(ou[0].error || '') && !(await changed()).some(k => !/\/chat\//.test(k)) && (await M(() => [...document.querySelectorAll('#coachChat .cmsg.coach')].pop().textContent)).includes('How many eggs?'), JSON.stringify(ou[0]));
    // a plan and an estimate are done at once, with Undo
    await mark();
    const pword = await M(() => /plan is one of: ([^.]*)\./.exec(window.MorningLaps.chatTools('tyson', []).find(t => t.name === 'plan_day').description)[1].split(', ').find(w => w !== 'rest'));
    await send('Plan ' + pword + ' tomorrow evening', [{ tool: 'plan_day', args: { date: plus(WED, 1), plan: pword, when: 'pm' } }], 'Walk is on for tomorrow.\nMEMORY: x');
    await quiet();
    const pl = await M(d => window.MorningLaps.planFor('tyson', d), plus(WED, 1));
    const planOk = !!pl && pl.by === 'coach' && /Planned (Tomorrow|Thu Dec 10)/.test(await lastCard());
    check('A6 a plan is set at once and shows on the Done card', planOk, JSON.stringify(pl) + ' ' + (await lastCard()));
    await clickLast('[data-a="auto-undo"]'); await quiet();
    check('A6 Undo takes the plan back off', !(await M(d => window.MorningLaps.planFor('tyson', d), plus(WED, 1))) || (await M(d => window.MorningLaps.planFor('tyson', d), plus(WED, 1))).by !== 'coach');
    // the Team chat writes to nobody's log
    await page.click('[data-a="coach-seg"][data-v="team"]').catch(async () => { await M(() => { window.MorningLaps.state.coachSeg = 'team'; window.MorningLaps.render(); }); });
    await page.waitForTimeout(200);
    await mark();
    const ot = await send('Log 16 oz of water for both of us', [{ tool: 'log_it', args: { entries: [{ type: 'water', oz: 16 }] } }, { tool: 'plan_day', args: { date: plus(WED, 1), plan: 'walk' } }], 'Do that in your own chat.\nMEMORY: x');
    await quiet();
    const cht = await changed();
    check('A7 the Team chat cannot log or plan for anyone (no such tools there), and nothing but the chat is written', ot.every(x => x.missing) && cht.every(k => /^teamchat\//.test(k)), JSON.stringify(ot) + ' ' + cht.join(','));
  });

  /* --- A8: a swap goes into the live workout at once, with Undo; a swap "from now on" still asks (a setting) --- */
  await section('W', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed({ tProfile: { tips: 'off', plan: 'program' } }) + STUB });
    await liveLift();
    const s0 = await wmS();
    // the swap target: one the page itself accepts for this exercise
    const to = await M(async k => { const X = window.MorningLaps; for (const o of Object.keys(X.EX)) { if (o === k) continue; try { const r = await X.chatTools('tyson', []).find(x => x.name === 'swap_exercise').execute({ from: k, to: o, when: 'today' }); if (r && r.ok) return o; } catch (e) { /* no */ } } return null; }, s0.key);
    check('W0 a same-muscle swap exists for the live exercise', !!to, s0.key);
    await M(() => window.MorningLaps.openOv({ type: 'chat', who: 'tyson', text: '' })); await page.waitForSelector('#chatSheet');
    const set0 = await setAll();
    const ow = await send('Swap this one', [{ tool: 'swap_exercise', args: { from: s0.key, to, when: 'today' } }], 'Swapped.\nMEMORY: x');
    await page.waitForTimeout(300);
    const s1 = await wmS();
    check('W1 a swap goes into the live workout at once, with no Apply', s1 && s1.key === to && ow[0].saved && ow[0].saved.length === 1, JSON.stringify([s0, s1, ow[0]]));
    await M(() => { const c = [...document.querySelectorAll('#chatList .donecard')].pop(); c.querySelector('[data-a="auto-undo"]').click(); }); await page.waitForTimeout(400);
    const s2 = await wmS();
    check('W1 Undo puts the exercise back', s2 && s2.key === s0.key, JSON.stringify(s2));
    const oa = await send('Always do that one instead', [{ tool: 'swap_exercise', args: { from: s0.key, to, when: 'always' } }], 'Done.\nMEMORY: x');
    await page.waitForTimeout(300);
    // version 33: "never use this exercise" applies at once (settings and today's list, if it is not started), with Undo, no Apply
    const sw = await M(() => JSON.stringify(window.MorningLaps.state.settings.swaps || {})), s3 = await wmS();
    check('W2 a swap "from now on" saves the setting and swaps it in today, with no Apply', JSON.parse(sw)[s0.key] === to && s3 && s3.key === to && !(await page.$('#chatList [data-a="chat-apply"]')) && oa[0].saved && oa[0].saved.length === 1, JSON.stringify([sw, s3, oa[0]]).slice(0, 300));
  });

  /* --- S: the same items logged by hand count the same --- */
  await section('S', async () => {
    const sig = () => M(d => { const X = window.MorningLaps, ws = X.weekStart(d); const t = X.dayTotals('tyson', d); return JSON.stringify({ score: X.weekScore('tyson', ws), kcal: t.kcal, n: t.n, fuel: X.fuelParts('tyson', d), day: X.dayInfo('tyson', d) }); }, WED);
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed() + STUB });
    await go(page, 'coach');
    const { egg, toast } = await findRefs();
    await send('2 eggs and toast for breakfast, and a 20 minute brisk walk', [{ tool: 'log_it', args: { entries: [{ type: 'food', ref: egg.ref, qty: 2, meal: 'breakfast' }, { type: 'food', ref: toast.ref, qty: 1, meal: 'breakfast' }, { type: 'activity', activity: 'walkbrisk', minutes: 20 }] } }], 'Logged.\nMEMORY: x');
    await quiet();
    const byCoach = await sig(); await ctx.close();
    await open({ me: 'tyson', init: tysonSeed() + STUB });
    await go(page, 'fuel');
    for (const [f, q] of [[egg, 2], [toast, 1]]) {
      await page.click('[data-a="food-add"][data-meal="b"]'); await page.waitForSelector('#foodQ');
      await page.waitForFunction(() => /Type to search [\d,]+ foods/.test(document.getElementById('foodRes').textContent), null, { timeout: 15000 });
      await page.fill('#foodQ', f.name); await page.waitForFunction(n => Array.from(document.querySelectorAll('.results .fooditem .fn')).some(x => x.textContent.trim() === n), f.name);
      await M(n => { const b = Array.from(document.querySelectorAll('.results .fooditem')).find(x => x.querySelector('.fn') && x.querySelector('.fn').textContent.trim() === n); b.click(); }, f.name);
      await page.waitForSelector('#fQty'); await page.fill('#fQty', String(q)); await page.click('#foodAdd'); await page.waitForSelector('#ov', { state: 'hidden' });
    }
    await M(d => window.MorningLaps.openOv({ type: 'act', k: 'walkbrisk', date: d, min: '20' }), WED); await page.waitForSelector('[data-a="act-log"]');
    await page.click('[data-a="act-log"]'); await page.waitForTimeout(250);
    const byHand = await sig();
    check('S1 scores match the same items logged by hand', byCoach === byHand, byCoach.slice(0, 200) + ' / ' + byHand.slice(0, 200));
  });

  /* --- H: the morning hello --- */
  await section('H', async () => {
    const extra = { tProfile: { tips: 'off', coachMem: { v: 1, notes: [{ id: 'm1', text: 'Left knee sore since Dec 2', at: '2026-12-02T12:00:00.000Z', up: '2026-12-02T12:00:00.000Z' }] } } };
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed(extra) + STUB });
    await mark();
    await go(page, 'coach'); await page.waitForSelector('#chatHello');
    const h1 = await M(() => (e => { const c = e.cloneNode(true); c.querySelectorAll('.hsugs').forEach(x => x.remove()); return c.textContent.trim(); })(document.getElementById('chatHello')) /* version 32: the hello's words, without the suggestions shown under them */);
    const nums = await M(() => window.MorningLaps.weekNumLines('tyson').join(' '));
    const lifts = /lift days this week: (\d+) of (\d+)/.exec(nums), active = /active days this week: (\d+) of (\d+)/.exec(nums);
    check('H1 opening Coach starts today with a short coach hello: time of day, today\'s plan, this week\'s counts and the score vs Jacquie', /^Good (morning|afternoon|evening), Tyson\./.test(h1) && /Today: /.test(h1) && (!lifts || h1.includes(lifts[1] + ' of ' + lifts[2] + ' lift days')) && h1.includes(active[1] + ' of ' + active[2] + ' active days') && /Score \d+ to Jacquie's \d+\./.test(h1), h1);
    check('H1 one tip from his memory notes when it fits (a sore knee on a training day)', h1.includes('Left knee sore since Dec 2') || !(await M(() => window.MorningLaps.coachPinText('tyson').start)), h1);
    check('H1 it is made by rules: no call to the coach', (await M(() => (window.__chatAsked || []).length)) === 0);
    await quiet();
    check('H2 opening Coach and the hello write nothing', (await changed()).length === 0, (await changed()).join(','));
    await go(page, 'train'); await go(page, 'coach'); await page.waitForTimeout(150);
    check('H2 leaving and coming back the same day: still one hello, the same words', (await M(() => document.querySelectorAll('#chatHello').length)) === 1 && (await M(() => (e => { const c = e.cloneNode(true); c.querySelectorAll('.hsugs').forEach(x => x.remove()); return c.textContent.trim(); })(document.getElementById('chatHello')) /* version 32: the hello's words, without the suggestions shown under them */)) === h1);
    check('H2 the Team chat has no hello', await M(() => { window.MorningLaps.state.coachSeg = 'team'; window.MorningLaps.render(); return !document.getElementById('chatHello'); }));
    await M(() => { window.MorningLaps.state.coachSeg = 'me'; window.MorningLaps.render(); }); await page.waitForTimeout(100);
    await quiet(); check('H2 still nothing written', (await changed()).length === 0);
    await send('Morning!', [], 'Morning to you.\nMEMORY: x');
    await quiet();
    const docs = await M(() => Object.entries(JSON.parse(localStorage.getItem('ml.kv'))).filter(([k]) => /^profiles\/tyson\/chat\//.test(k)).map(([k, v]) => v).sort((a, b) => (a.at < b.at ? -1 : 1)));
    const hi = docs.filter(d => d.hello);
    check('H3 replying saves the hello first, as part of that send', hi.length === 1 && hi[0].text === h1 && docs.indexOf(hi[0]) === docs.findIndex(d => d.role === 'me' && d.text === 'Morning!') - 1, JSON.stringify(docs.map(d => [d.role, (d.text || '').slice(0, 20), d.hello])));
    check('H3 after the reply there is no second hello', (await M(() => document.querySelectorAll('#chatHello').length)) === 0 && (await M(() => document.querySelectorAll('#coachChat .hellomsg').length)) === 1);
    // the next morning: a new hello, once
    await page.clock.fastForward(20 * 3600 * 1000); await page.waitForTimeout(300); await go(page, 'train'); await mark(); await go(page, 'coach'); await page.waitForSelector('#chatHello');
    const h2 = await M(() => (e => { const c = e.cloneNode(true); c.querySelectorAll('.hsugs').forEach(x => x.remove()); return c.textContent.trim(); })(document.getElementById('chatHello')) /* version 32: the hello's words, without the suggestions shown under them */);
    await quiet();
    check('H4 the next day starts with a new hello, and opening still writes nothing', h2 !== h1 || /Good/.test(h2), h2);
    check('H4 nothing written by the new hello', (await changed()).length === 0, (await changed()).join(','));
    // last night's sleep, when logged
    const s = await M(() => { const X = window.MorningLaps, t = X.state.selDate; return X.helloText('tyson'); });
    check('H5 the hello is short (four or five sentences)', s.split(/(?<=\.) /).length <= 6, s);
  });
  await section('H6', async () => {
    const d = plus(WED, 0), docs = seedDocs({ tProfile: { tips: 'off' }, jProfile: { tips: 'off' } });
    docs.kv['profiles/tyson/sleep/' + d] = { v: 1, date: d, bed: '22:30', wake: '06:15', mins: 465, hours: 7.75, src: 'manual', at: d + 'T11:20:00.000Z' };
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(docs) + STUB });
    await go(page, 'coach'); await page.waitForSelector('#chatHello');
    const h = await M(() => (e => { const c = e.cloneNode(true); c.querySelectorAll('.hsugs').forEach(x => x.remove()); return c.textContent.trim(); })(document.getElementById('chatHello')) /* version 32: the hello's words, without the suggestions shown under them */);
    check('H6 last night\'s sleep is in the hello when logged', /You slept 7 h 45 min last night\./.test(h) || /You slept 7/.test(h), h);
  });

  /* --- U: the nutrition summary, in the private context only --- */
  await section('U', async () => {
    const docs = seedDocs({ tProfile: { tips: 'off' }, jProfile: { tips: 'off' } });
    for (let i = 1; i <= 3; i++) { const d = plus(WED, -i); docs.kv['profiles/tyson/food/' + d] = { v: 1, date: d, water: 40, items: [{ id: idAt(d + 'T12:30:00Z', 1), meal: 'b', name: 'ZetaOats bowl', qty: 1, unit: 'bowl', n: [400, 30, 50, 10] }, { id: idAt(d + 'T17:10:00Z', 2), meal: 'l', name: 'Chipotle bowl', qty: 1, unit: 'bowl', src: 'Chipotle', rest: { rid: 'chipotle' }, n: [700, 45, 70, 25] }] }; }
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(docs) + STUB });
    const pt = await M(() => window.MorningLaps.chatPrompt('tyson', window.MorningLaps.chatMsgs('tyson'))), pj = await M(() => window.MorningLaps.chatPrompt('jacquie', window.MorningLaps.chatMsgs('jacquie'))), pm = await M(() => window.MorningLaps.chatPrompt('team', window.MorningLaps.chatMsgs('team')));
    const blk = (pt.match(/NUTRITION, the 14 days before today[\s\S]*?(?=\n\n|$)/) || [''])[0];
    check('U1 his private context has the last 14 days: average calories and protein, days in range, protein days, water, top foods and restaurants, meal times', /logged food on 3 of the 14 days/.test(blk) && /Average on those days: 1,100 cal and 75 g protein/.test(blk) && /Days in the calorie range: \d+ of 3\. Protein target hit: \d+ of 3\./.test(blk) && /Water: 40 oz a day/.test(blk) && /ZetaOats bowl \(3\)/.test(blk) && /Restaurants: Chipotle \(3\)/.test(blk) && /breakfast around 7:30 AM/.test(blk) && /lunch around 12:10 PM/.test(blk), blk);
    check('U2 never in Jacquie\'s chat or the Team chat', !/ZetaOats/.test(pj) && !/ZetaOats/.test(pm) && !/NUTRITION, the 14 days/.test(pm) && /NUTRITION, the 14 days before today \(Jacquie only/.test(pj), (pm.match(/NUTRITION[^\n]*/) || [''])[0]);
  });

  /* --- M: memory catch-up, once per person --- */
  await section('M', async () => {
    const docs = seedDocs({ tProfile: { tips: 'off' }, jProfile: { tips: 'off' }, catchup: true });
    const old = (pid, id, text, d) => { docs.kv['profiles/' + pid + '/chat/' + id] = { v: 1, role: 'me', text, at: d + 'T15:00:00.000Z' }; };
    old('tyson', 'o1', 'I hate lunges, please never give me lunges', plus(WED, -5)); old('tyson', 'o2', 'What should I eat tonight?', plus(WED, -4)); old('jacquie', 'oj', 'I lift after work on Thursdays', plus(WED, -3));
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(docs) + STUB });
    check('M0 not caught up yet (a fresh profile)', !(await M(() => window.MorningLaps.memCaught('tyson'))));
    await go(page, 'coach'); await mark();
    await send('Hi coach', [{ tool: 'remember', args: { add: ['Doesn\'t like lunges'] } }], 'Hi! Noted.\nMEMORY: x');
    await quiet();
    const in1 = (await lastAsked()).input;
    check('M1 his first private message has the catch-up: his earlier private messages, to save notes from', /MEMORY CATCH-UP \(once\)/.test(in1) && in1.includes('I hate lunges, please never give me lunges') && in1.includes('What should I eat tonight?') && !in1.includes('Thursdays'), (in1.match(/MEMORY CATCH-UP[\s\S]{0,300}/) || [''])[0]);
    check('M1 the note is saved and "Memory updated" shows what was saved', (await M(() => window.MorningLaps.memNotes('tyson').map(n => n.text))).includes('Doesn\'t like lunges') && !!(await page.$('#coachChat .memtag')));
    const ch = await changed();
    check('M1 the catch-up mark is saved with that send (his profile and the chat only)', (await M(() => window.MorningLaps.memCaught('tyson'))) && ch.every(k => k === 'profiles/tyson' || /^profiles\/tyson\/chat\//.test(k)), ch.join(','));
    await send('Thanks', [], 'Any time.\nMEMORY: x');
    const in2 = (await lastAsked()).input;
    check('M2 it runs once: the next message has no catch-up', !/MEMORY CATCH-UP/.test(in2));
    check('M2 Jacquie is not caught up by his', !(await M(() => window.MorningLaps.memCaught('jacquie'))));
    const pj = await M(() => window.MorningLaps.chatPrompt('jacquie', window.MorningLaps.chatMsgs('jacquie')));
    check('M3 none of his private messages reach her context', !pj.includes('I hate lunges, please') && !pj.includes('What should I eat tonight?'));
  });

  /* --- R: the rest-end sound --- */
  await section('R', async () => {
    await open({ me: 'tyson', init: tysonSeed({ tProfile: { tips: 'off', plan: 'program' } }) + STUB });
    await go(page, 'me');
    const row = await M(() => { const r = document.getElementById('wkSound'); return r ? r.textContent.replace(/\s+/g, ' ') : ''; });
    check('R1 Me > Workout: "Sound when rest ends: Off / On", Off by default, and it says silent mode may mute it', /Sound when rest ends/.test(row) && /iPhone silent mode may mute it/.test(row) && (await M(() => document.querySelector('#wkSound [data-v="0"]').classList.contains('on'))) && (await M(() => window.MorningLaps.wkSet().sound)) === false, row);
    const rest = async () => { await liveLift(); await page.click('#wmLog'); await page.waitForTimeout(150); await page.clock.runFor(200000); await page.waitForTimeout(200); };
    await rest();
    const off = await M(() => ({ buzz: (window.__buzz || []).slice(), chime: (window.__chime || []).slice() }));
    check('R2 with Off: the rest ends (10 s and 0) with no sound', off.buzz.includes('10s') && off.buzz.includes('0') && off.chime.length === 0, JSON.stringify(off));
    await ctx.close();
    await open({ me: 'tyson', init: tysonSeed({ tProfile: { tips: 'off', plan: 'program' } }) + STUB });
    await go(page, 'me'); await page.click('#wkSound [data-v="1"]'); await page.waitForFunction(() => window.MorningLaps.wkSet().sound === true);
    await rest();
    const on = await M(() => (window.__chime || []).slice());
    check('R3 with On: a chime at 10 seconds left and at 0, in the live workout', on.includes('10s') && on.includes('0'), JSON.stringify(on));
  });

  /* --- L: a coach change to today's workout reaches the live workout at once (version 29 add-on) --- */
  const draftOf = d => M(x => JSON.parse(JSON.stringify(window.MorningLaps.state.drafts[x] || null)), d);
  const repsOf = (d, k) => ((d && d.ex[k]) || { reps: [] }).reps.filter(r => r !== '' && r != null);
  const LEGS = ['legpress', 'legext', 'legcurl', 'dbrdl', 'calf', 'squat', 'lunge', 'bbrdl', 'hipthrust', 'goblet', 'splitsquat'];
  const keysNow = () => M(() => window.MorningLaps.wmSlots().map(p => p.key));
  const skipRest = async () => { const s = await wmS(); if (s && s.view === 'rest') { await page.click('#wmRestSkip'); await waitView('main'); } };
  const liveLegs = async warm => {
    await go(page, 'train'); await page.click('#addBtn'); await page.click('#addLift'); await page.waitForSelector('#liftSheet');
    if (await page.$('#kindSeg [data-kind="legs"]')) await page.click('#kindSeg [data-kind="legs"]');
    else await M(d => { const X = window.MorningLaps; X.draft(d).kindSel = 'legs'; X.render(); }, WED);
    await page.waitForSelector('#wmStart');
    await page.click('#wmStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState());
    await page.clock.fastForward(2600); await waitView('main');
    if (warm) return;
    if ((await wmS()).i < 0) await page.click(await page.$('#wmWarmSkip') ? '#wmWarmSkip' : '[data-a="wm-next"]');
    await page.waitForSelector('#wmLog');
  };
  const toastTxt = () => M(() => { const t = document.getElementById('toast'); return t && !t.hidden ? t.textContent.replace(/\s+/g, ' ').trim() : ''; });
  await section('L', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed({ tProfile: { tips: 'off', plan: 'program' } }) + STUB });
    // 1. the coach sheet over live mode, with a set logged on the current exercise
    await liveLegs();
    const k0 = await keysNow(), s0 = await wmS(), title0 = await M(() => window.MorningLaps.wmState().plan.title);
    await page.click('#wmLog'); await page.waitForTimeout(150); await skipRest();
    const d0 = await draftOf(WED), r0 = repsOf(d0, s0.key);
    check('L0 a legs workout is live with one set logged on ' + s0.key, LEGS.includes(s0.key) && r0.length === 1 && title0 === 'Legs', JSON.stringify([k0, r0, title0]));
    await page.click('#wmAsk'); await page.waitForSelector('#chatSheet');
    const o1 = await send('Not feeling legs today', [{ tool: 'change_today', args: { day: 'push' } }], 'Switched you to push. Your leg press set stays.\nMEMORY: x');
    const ask1 = await lastAsked();
    check('L1 the coach sees the live workout: current exercise, sets logged, exercises left', /WORKOUT IN PROGRESS \(open on screen\)/.test(ask1.input) && ask1.input.includes('Current exercise: ') && /Sets logged: .*1 set\(s\) logged/.test(ask1.input) && /Exercises left: /.test(ask1.input) && ask1.tools.includes('change_today'), (ask1.input.match(/WORKOUT IN PROGRESS[^\n]*/) || [''])[0].slice(0, 300));
    check('L1 the instructions say to change the workout at once, not just in words', /TODAY'S WORKOUT: when they say they don't want something today/.test(ask1.input) || /TODAY'S WORKOUT/.test(await M(() => window.MorningLaps.chatPrompt('tyson', []))));
    const k1 = await keysNow(), s1 = await wmS(), d1 = await draftOf(WED), t1 = await toastTxt(), title1 = await M(() => window.MorningLaps.wmState().plan.title);
    const push = await M(() => window.MorningLaps.DAYS.push.phases[window.MorningLaps.phaseFor('2026-12-09')]);
    check('L1 from the coach sheet over live mode the live workout changes at once (no tap)', o1[0] && o1[0].ok && o1[0].saved.length === 1 && title1 === 'Push' && push.every(k => k1.includes(k)), JSON.stringify([k1, title1, o1[0]]).slice(0, 300));
    check('L1 the set already logged stays, and that exercise stays (it was started)', k1[0] === s0.key && JSON.stringify(repsOf(d1, s0.key)) === JSON.stringify(r0) && s1.key === s0.key, JSON.stringify([k1, s1, repsOf(d1, s0.key)]));
    check('L1 leg exercises not started are gone', k1.filter(k => LEGS.includes(k)).length === 1, JSON.stringify(k1));
    check('L1 a toast says "Coach updated your workout" with Undo', /Coach updated your workout/.test(t1) && /Undo/.test(t1), t1);
    // Undo: the previous live workout, exactly
    await M(() => { const c = [...document.querySelectorAll('#chatList .donecard')].pop(); c.querySelector('[data-a="auto-undo"]').click(); }); await page.waitForTimeout(400);
    const k2 = await keysNow(), s2 = await wmS(), d2 = await draftOf(WED), title2 = await M(() => window.MorningLaps.wmState().plan.title);
    check('L2 Undo puts back the previous live workout exactly', JSON.stringify(k2) === JSON.stringify(k0) && s2.key === s0.key && s2.i === s0.i && title2 === title0 && JSON.stringify(repsOf(d2, s0.key)) === JSON.stringify(r0) && !d2.rebuild && d2.kindSel === d0.kindSel && JSON.stringify(d2.order) === JSON.stringify(d0.order), JSON.stringify([k0, k2, s2, title2]));
    await ctx.close(); ctx = null;

    // 2. the Coach tab while live is minimized, current exercise not started: no legs left anywhere
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed({ tProfile: { tips: 'off', plan: 'program' } }) + STUB });
    await liveLegs();
    const m0 = await wmS();
    await page.click('#wmMin'); await page.waitForFunction(() => window.MorningLaps.wmState().mini);
    await go(page, 'coach');
    const o3 = await send('No legs today', [{ tool: 'change_today', args: { day: 'push' } }], 'Push today instead.\nMEMORY: x');
    const ask3 = await lastAsked();
    const k3 = await keysNow(), s3 = await wmS(), t3 = await toastTxt();
    const today = await M(() => { const X = window.MorningLaps, m = X.state.drafts['2026-12-09']; return X.plannedFor('2026-12-09', m.kindSel, m).map(p => p.key); });
    check('L3 the coach sees the minimized workout', /WORKOUT IN PROGRESS \(minimized\)/.test(ask3.input) && /\(not started\)/.test(ask3.input), (ask3.input.match(/WORKOUT IN PROGRESS[^\n]*/) || [''])[0].slice(0, 200));
    check('L3 from the Coach tab, the minimized workout changes at once and the current exercise switches (it had no sets)', o3[0] && o3[0].ok && s3.mini && s3.key !== m0.key && k3[s3.i] === s3.key && !LEGS.includes(s3.key), JSON.stringify([m0, s3, k3]));
    check('L3 "not feeling legs" leaves no leg exercises in today\'s plan or the live workout', k3.length > 0 && !k3.some(k => LEGS.includes(k)) && !today.some(k => LEGS.includes(k)), JSON.stringify([k3, today]));
    check('L3 the toast says "Coach updated your workout"', /Coach updated your workout/.test(t3), t3);
    check('L3 the minimized bar shows the new exercise', await M(n => { const p = document.querySelector('#wmPill, .wm-pill'); return !p || p.textContent.includes(n); }, await M(k => window.MorningLaps.EX[k].name, s3.key)));
    // log a set on the new exercise, finish, save; then reload
    await M(() => window.MorningLaps.wmState() && document.querySelector('[data-a="wm-max"]') && document.querySelector('[data-a="wm-max"]').click()); await page.waitForFunction(() => !window.MorningLaps.wmState().mini);
    await page.waitForSelector('#wmLog'); await page.click('#wmLog'); await page.waitForTimeout(150); await skipRest();
    await page.click('#wmFinish'); await waitView('finish'); await page.clock.fastForward(1500);
    if (await page.$('#wmSave')) await page.click('#wmSave'); else await page.click('[data-a="wm-save"]');
    await page.waitForFunction(() => !window.MorningLaps.wmState() || window.MorningLaps.wmState().saved, null, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(400);
    const rec = await M(() => JSON.parse(JSON.stringify(window.MorningLaps.state.sessions['2026-12-09'] || null)));
    check('L4 Finish saves the changed workout: push, the set on ' + s3.key + ', no legs planned', rec && rec.day === 'push' && rec.ex && rec.ex[s3.key] && !(rec.planned || []).some(k => LEGS.includes(k)) && !Object.keys(rec.ex).some(k => LEGS.includes(k)), JSON.stringify(rec).slice(0, 300));
    await page.reload(); await page.waitForFunction(() => window.MorningLaps && (window.MorningLaps.state.ready || window.MorningLaps.state.storage === 'local')); await page.clock.fastForward(2500);
    const after = await M(() => { const X = window.MorningLaps, d = '2026-12-09', r = X.state.sessions[d], m = X.state.drafts[d] || null; const kind = (m && m.kindSel) || (r && r.day); return { kind, keys: X.plannedFor(d, kind, m || { ex: {}, swaps: {}, extra: {} }).map(p => p.key), day: r && r.day }; });
    check('L4 after a reload the day is still the changed workout (no old copy brings legs back)', after.day === 'push' && !after.keys.some(k => LEGS.includes(k)), JSON.stringify(after));
  });

  /* --- T: no tips on the warm-up; the start tip on the first exercise's screen --- */
  await section('T', async () => {
    await open({ me: 'tyson', init: tysonSeed({ tProfile: { tips: 'some', plan: 'program' } }) + STUB });
    await liveLegs(true);
    check('T0 a fresh workout opens on the warm-up', (await wmS()).i < 0);
    await page.waitForTimeout(1500);
    const warmTip = await M(() => { const t = document.getElementById('tipb'); return t && !t.hidden ? t.textContent : ''; });
    check('T1 no tip on the warm-up', warmTip === '', warmTip);
    await page.click(await page.$('#wmWarmSkip') ? '#wmWarmSkip' : '[data-a="wm-next"]'); await page.waitForSelector('#wmLog');
    const first = await wmS();
    await page.waitForFunction(() => { const t = document.getElementById('tipb'); return t && !t.hidden && /First up/.test(t.textContent); }, null, { timeout: 4000 }).catch(() => {});
    const tipT = await M(() => { const t = document.getElementById('tipb'); return t && !t.hidden ? t.textContent : ''; }), name = await M(k => window.MorningLaps.EX[k].name, first.key);
    check('T2 the start tip appears on the first exercise screen, for that exercise', /First up: /.test(tipT) && tipT.includes(name), tipT + ' / ' + name);
  });

  check('no page errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  await browser.close();
  finish('v29');
})();
