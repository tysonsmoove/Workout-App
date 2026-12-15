// Version 35 checks: tough love only when it's earned (T), a left-out body part wins and nothing moves without a yes (X),
// the workout preview (V) and the Program tab (G). The seed is the version 26 suite's own (Wed Dec 9; nothing logged
// Dec 5 to 8). The coach is the test stub: it runs the page's tools in the order a test scripts them, and here it also
// answers the way the app's "TOUGH LOVE NOW" line tells it to (a roast line only on a yes), so what the app allows is
// what shows up.
// Run: node tests/v35.test.js   (ML_ONLY=T runs just that section)
const fs = require('fs');
const { chromium, check, T, newPage, go, finish, fakeDb, capStub, pickDay, txt, has, overflow } = require('./helpers');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, local, STUB, WED, at, plus } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, STUB, WED, at, plus };')(T, fakeDb, capStub);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const THU = plus(WED, 1), SAT = plus(WED, 3);
const LEGS = ['squat', 'legpress', 'dbrdl', 'legcurl', 'legext', 'lunge', 'calfraise', 'hipthrust', 'goblet', 'splitsquat', 'stepup', 'rdl'];
const act = (date, a, min) => ({ v: 2, date, kind: 'activity', acts: [{ id: 'a-' + date, a, name: a, min, feel: 'good', hurt: false, note: '', mv: true, at: date + 'T12:00:00Z' }], savedAt: date + 'T12:00:00Z', updatedAt: date + 'T12:00:00Z' });
// the mock coach: a roast line only when the app said yes
const MOCK = ';Object.defineProperty(window, "__chatText", { configurable: true, set: function () {}, get: function () { var a = window.__chatAsked || [], p = a.length ? a[a.length - 1].input : ""; var y = /TOUGH LOVE NOW: yes/.test(p), c = /TOUGH LOVE NOW: no \\(they did the work/.test(p), s = /TOUGH LOVE NOW: no \\((they are sore|a bad night)/.test(p); return (y ? "ROAST: Couch time is over, champ. " : "") + (s ? "Sorry you\'re sore. Take it easy today: a walk and a stretch count. " : c ? "Nice work today! " : "") + "Here is the plan.\\nMEMORY: x"; } });';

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
  const snap = () => M(() => ['ml.sessions', 'ml.kv', 'ml.settings'].map(k => localStorage.getItem(k)).join('|'));
  const kvAt = p => M(x => (JSON.parse(localStorage.getItem('ml.kv') || '{}'))[x] || null, p);
  const send = async (text, script) => {
    await M(([s]) => { window.__chatScript = s; window.__chatToolOut = null; }, [script || []]);
    const n0 = await M(() => (window.__chatAsked || []).length);
    const pre = (await page.$('#chatSheet')) ? '#chatSheet ' : '';
    await page.fill(pre + '#chatText', text); await page.click(pre + '#chatSend');
    await page.waitForFunction(n => (window.__chatAsked || []).length > n && window.__chatToolOut && !Object.values(window.MorningLaps.chatBusy).some(Boolean), n0);
    await page.waitForTimeout(350);
    const last = await M(() => { const ms = window.MorningLaps.chatMsgs('tyson').filter(m => m.role === 'coach'); return ms[ms.length - 1]; });
    const prompt = await M(() => (window.__chatAsked || []).slice(-1)[0].input);
    return { out: await M(() => window.__chatToolOut), reply: last, verdict: (/TOUGH LOVE NOW: [^\n]*/.exec(prompt) || [''])[0], prompt };
  };
  const roasts = () => M(() => window.MorningLaps.chatMsgs('tyson').filter(m => m.role === 'coach' && /ROAST:|on your butt|didn't happen|Couch time/.test(m.text)).length);
  const hello = () => M(() => { const e = document.getElementById('chatHello'); return e ? e.textContent : ''; });

  /* --- T: tough love only when it's earned --- */
  await section('T', async () => {
    // T1: idle Dec 7 and 8 (Dec 6 active): two days in a row with nothing. The hello carries the day's one push.
    // Version 43: yesterday (Dec 8) was "logged" through the version 26 seed's food, which kept the hello's "nothing was
    // logged yesterday" question out (that question takes 2 of the hello's 6 sentences, and the push waits for the chat
    // then). The app no longer reads food, so a 5-minute walk stands in: logged, but under Tyson's 10-minute day, so the
    // day is still idle.
    await open({ me: 'tyson', init: seed((kv, s) => { s[plus(WED, -3)] = act(plus(WED, -3), 'walkeasy', 30); s[plus(WED, -1)] = act(plus(WED, -1), 'walkeasy', 5); return {}; }) + STUB + MOCK });
    check('T0 Tough love is Tyson\'s default style', await M(() => window.MorningLaps.styleOf('tyson')) === 'tough');
    check('T0 two days in a row with nothing is a trigger', await M(() => window.MorningLaps.idleDays('tyson')) === 2 && (await M(() => window.MorningLaps.pushVerdict('tyson', 'morning coach'))).push === 'idle');
    await go(page, 'coach'); await page.waitForSelector('#chatHello');
    const h = await hello();
    check('T1 two missed days: the hello pushes once', /on your butt 2 days/.test(h), h);
    const r1 = await send('I had 2 eggs and toast for breakfast');
    check('T2 a routine log gets no roast line', /TOUGH LOVE NOW: no \(routine logging\)/.test(r1.verdict) && !/ROAST/.test(r1.reply.text) && !r1.reply.push, r1.verdict + ' | ' + r1.reply.text);
    const r2 = await send('morning coach, what is on deck today');
    check('T3 the day\'s second trigger gets no second roast (the hello was the one)', /TOUGH LOVE NOW: no/.test(r2.verdict) && !/ROAST/.test(r2.reply.text) && !r2.reply.push, r2.verdict);
    const r3 = await send('my legs are really sore today');
    check('T4 a sore day gets understanding, not a push', /TOUGH LOVE NOW: no \(they are sore/.test(r3.verdict) && /Sorry you're sore/.test(r3.reply.text) && !/ROAST/.test(r3.reply.text), r3.verdict + ' | ' + r3.reply.text);
    check('T5 the prompt\'s default voice is friendly, and the push is only on a yes', /Default voice: a direct, friendly coach: short, confident, a little funny/.test(r3.prompt) && !/a little roast-y/.test(r3.prompt));
    check('T6 one push line all day (the hello)', await roasts() === 1, String(await roasts()));
    const ask = await M(() => window.MorningLaps.chatMsgs('tyson').filter(m => m.hello).map(m => m.push));
    check('T6 the hello was saved with its push, so another phone knows', same(ask, ['idle']), JSON.stringify(ask));
    await ctx.close();
    // T7: active Dec 7 and 8, no trigger: the hello is plain; "roast me" gets the one push, an excuse after it gets none
    await open({ me: 'tyson', init: seed((kv, s) => { s[plus(WED, -2)] = act(plus(WED, -2), 'walkeasy', 30); s[plus(WED, -1)] = act(plus(WED, -1), 'walkeasy', 30); return {}; }) + STUB + MOCK });
    await go(page, 'coach'); await page.waitForSelector('#chatHello');
    check('T7 no trigger: the hello has no push line', !/on your butt|didn't happen|short/.test(await hello()), await hello());
    const q = await send('How many sets should I do on chest press?');
    check('T8 a question gets no roast', /TOUGH LOVE NOW: no \(a question\)/.test(q.verdict) && !/ROAST/.test(q.reply.text), q.verdict);
    const a1 = await send('roast me, I need it');
    check('T9 asking to be pushed gets one push', /TOUGH LOVE NOW: yes \(they asked/.test(a1.verdict) && /ROAST/.test(a1.reply.text) && a1.reply.push === 'asked', a1.verdict);
    const a2 = await send('honestly I don\'t feel like going today');
    check('T10 an excuse after that, same day: no second roast', /TOUGH LOVE NOW: no \(already pushed once today\)/.test(a2.verdict) && !/ROAST/.test(a2.reply.text) && !a2.reply.push, a2.verdict);
    check('T10 one push line all day', await roasts() === 1);
    const v = await M(() => ({ done: window.MorningLaps.pushVerdict('tyson', 'crushed my workout this morning'), sleep: window.MorningLaps.pushVerdict('tyson', 'I slept terribly last night') }));
    check('T11 a day the work got done is a celebration; a bad night gets care', v.done.mode === 'celebrate' && v.sleep.mode === 'care' && !v.done.push && !v.sleep.push, JSON.stringify(v));
    await ctx.close();
    // T12: a fresh day with an excuse on a day the plan says go (no other trigger): the excuse is the push
    await open({ me: 'tyson', init: seed((kv, s) => { s[plus(WED, -2)] = act(plus(WED, -2), 'walkeasy', 30); s[plus(WED, -1)] = act(plus(WED, -1), 'walkeasy', 30); return { ['profiles/tyson/plans/' + WED]: { v: 1, date: WED, plan: 'lift' } }; }) + STUB + MOCK });
    const ex = await M(() => ({ ex: window.MorningLaps.pushVerdict('tyson', 'eh, I don\'t feel like going today'), sore: window.MorningLaps.pushVerdict('tyson', 'not going today, my shoulder hurts') }));
    check('T12 an excuse on a go day is a push; with pain it is care', ex.ex.push === 'excuse' && ex.sore.mode === 'care', JSON.stringify(ex));
    // Balanced and Gentle: no verdict line at all
    await M(() => window.MorningLaps.state.data.tyson.profile.coachStyle = 'balanced');
    await go(page, 'coach'); await page.waitForSelector('#chatHello');
    const b = await send('roast me');
    check('T13 Balanced is unchanged (no tough-love line)', !b.verdict && /COACH STYLE: Balanced/.test(b.prompt));
  });

  /* --- X: a left-out body part wins, and nothing moves without a yes --- */
  await section('X', async () => {
    // Thursday: legs left out (sore), and a leg day the coach moved there earlier
    const plan = { v: 1, date: THU, plan: 'lift', by: 'coach', no: ['legs'], add: ['legcurl', 'legext'], addWord: 'legs', addFrom: WED };
    await open({ me: 'tyson', time: at(THU), init: seed(() => ({ ['profiles/tyson/plans/' + THU]: plan })) + STUB + MOCK });
    const isLeg = k => LEGS.includes(k);
    const v = await M(d => { const X = window.MorningLaps, n = X.coachNext('tyson', d)[0], w = X.dayWorkout('tyson', d); return { next: n.list.map(x => x.key), name: n.name, card: [(document.getElementById('planRowTitle') || {}).textContent, (document.getElementById('planRowSub') || {}).textContent], ctx: X.chatContext('tyson'), primary: n.list.map(x => X.moveOf(x.key)) }; }, THU);
    const legMus = await M(ks => ks.map(k => window.MorningLaps.primaryMus(k)), v.next);
    check('X1 the day\'s list (coach card, Today card) has no leg exercises', !legMus.some(m => ['quads', 'hamstrings', 'glutes', 'calves'].includes(m)) && !/Leg curl|Leg extension|squat|Leg press/i.test(v.card[1]), JSON.stringify([v.next, v.card]));
    check('X1 the title says no legs', /no legs/.test(v.card[0]), v.card[0]);
    check('X1 the coach\'s context says legs are left out, and lists no move there', /Left out by their request[^\n]*no legs/.test(v.ctx) && !/moved there: Leg/.test(v.ctx));
    // the preview (section V opens it too) and live mode
    await page.click('#planRowTitle'); await page.waitForSelector('#pvSheet');
    const pv = await M(() => Array.from(document.querySelectorAll('#pvList [data-key]')).map(e => e.dataset.key));
    check('X1 the preview has no leg exercises', pv.length > 0 && !(await M(ks => ks.some(k => ['quads', 'hamstrings', 'glutes', 'calves'].includes(window.MorningLaps.primaryMus(k))), pv)), JSON.stringify(pv));
    await page.click('#pvStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.clock.fastForward(2600);
    const live = await M(() => window.MorningLaps.wmSlots().map(p => p.key));
    check('X1 live mode has no leg exercises, and matches the preview', same(live, pv), JSON.stringify([live, pv]));
    const lctx = await M(() => window.MorningLaps.liveContext('tyson'));
    check('X1 the live coach context lists no leg exercises', !/Leg curl|Leg extension/.test((/In the list: [^\n]*/.exec(lctx) || [''])[0]));
    // a save keeps it: saving the plan strips moved leg exercises
    await M(d => window.MorningLaps.savePlan('tyson', d, { add: ['legcurl', 'legext', 'cablecurl'] }), THU); await page.waitForTimeout(100);
    const sv = await kvAt('profiles/tyson/plans/' + THU);
    check('X2 a save onto a no-legs day keeps legs out of what was moved there', same(sv.add, ['cablecurl']) && same(sv.no, ['legs']), JSON.stringify(sv));
    await ctx.close();

    // X3: dropping legs for soreness today moves nothing without a yes
    await open({ me: 'tyson', init: seed() + STUB + MOCK });
    await go(page, 'coach'); await page.waitForSelector('#chatHello');
    const plansBefore = await M(() => Object.keys(JSON.parse(localStorage.getItem('ml.kv') || '{}')).filter(k => /plans\//.test(k)));
    const d1 = await send('my legs are still sore, no legs today please', [{ tool: 'change_today', args: { drop: ['legs'], sore: true } }]);
    const o = d1.out[0];
    const after1 = await M(() => { const kv = JSON.parse(localStorage.getItem('ml.kv') || '{}'); return Object.keys(kv).filter(k => /plans\//.test(k)).map(k => [k, kv[k].add || null, kv[k].no || null]); });
    check('X3 a sore drop moves nothing: no leg day added anywhere', !o.error && o.moved === 'nothing' && after1.every(x => !x[1]), JSON.stringify([o, after1]));
    check('X3 it asks once, in those words', /^Want legs on [A-Z][a-z]+ instead\?$/.test(o.ask_move || ''), o.ask_move);
    check('X3 today keeps "no legs"', after1.some(x => x[0] === 'profiles/tyson/plans/' + WED && same(x[2], ['legs'])), JSON.stringify(after1));
    const n1 = await send('no thanks, leave it', [{ tool: 'move_body_part', args: {} }]);
    const after2 = await M(() => { const kv = JSON.parse(localStorage.getItem('ml.kv') || '{}'); return Object.keys(kv).filter(k => /plans\//.test(k) && kv[k].add).length; });
    check('X4 without a yes, move_body_part refuses and nothing moves', !!n1.out[0].error && after2 === 0, JSON.stringify(n1.out));
    // ask again, then yes
    await send('ok my legs are sore, drop them', [{ tool: 'change_today', args: { drop: ['legs'], sore: true } }]);
    const y = await send('yes, do it', [{ tool: 'move_body_part', args: {} }]);
    const moved = await M(() => { const kv = JSON.parse(localStorage.getItem('ml.kv') || '{}'); return Object.keys(kv).filter(k => /plans\//.test(k) && kv[k].add).map(k => [k, kv[k].add]); });
    check('X5 on a yes, the legs go to the offered day', !y.out[0].error && moved.length === 1 && moved[0][1].every(k => LEGS.includes(k) || /leg/.test(k)), JSON.stringify([y.out, moved]));
    // never onto a day that leaves legs out
    await M(d => window.MorningLaps.savePlan('tyson', d, { plan: 'lift', no: ['legs'] }), SAT); await page.waitForTimeout(100);
    await send('my legs are sore', [{ tool: 'change_today', args: { drop: ['legs'], sore: true } }]);
    const z = await send('yes, Saturday', [{ tool: 'move_body_part', args: { date: SAT } }]);
    check('X6 a move onto a no-legs day is refused', /leaves legs out/.test(z.out[0].error || ''), JSON.stringify(z.out));
    const pw = await send('plan Saturday', [{ tool: 'plan_workout', args: { date: SAT, exercises: [{ exercise: 'legcurl', sets: 3, reps: 10 }, { exercise: 'chestpress', sets: 3, reps: 10 }] } }]);
    check('X6 a planned workout with legs on a no-legs day is refused', /has no legs/.test(pw.out[0].error || ''), JSON.stringify(pw.out));
  });

  /* --- V: the workout preview, before starting --- */
  await section('V', async () => {
    const wedLift = seed((kv) => { kv['profiles/tyson/plans/' + WED] = { v: 1, date: WED, plan: 'lift', at: at(WED) }; return {}; });
    await open({ me: 'tyson', init: wedLift + STUB + MOCK });
    await go(page, 'train'); await page.waitForSelector('#planRowOpen');
    const pvKeys = () => M(() => Array.from(document.querySelectorAll('#pvList [data-key]')).map(e => e.dataset.key));
    const planDoc = d => kvAt('profiles/tyson/plans/' + d);
    const s0 = await snap();
    await page.click('#planRowTitle'); await page.waitForSelector('#pvSheet');
    const v1 = await M(() => { const q = s => document.querySelector(s); return { head: (q('#pvSheet h2') || {}).textContent || '', sub: (q('#pvSheet .pushsub, #pvSheet .tiny.muted') || {}).textContent || '', warm: (q('#pvWarm') || {}).textContent || '',
      rows: Array.from(document.querySelectorAll('#pvList .pvrow')).map(r => ({ k: r.dataset.key, name: (r.querySelector('.pvname') || {}).textContent, rx: (r.querySelector('.pvrx') || {}).textContent, eq: (r.querySelector('.pveq') || {}).textContent, why: (r.querySelector('.pvwhy') || {}).textContent || '' })) }; });
    const sheetText = await M(() => document.getElementById('pvSheet').innerText);
    check('V1 the Today card opens the preview: name, about how long, the warm-up', v1.head.length > 2 && /about \d+ min/.test(sheetText) && /Warm-up/.test(v1.warm), JSON.stringify([v1.head, v1.warm]));
    check('V1 each exercise: name, sets × reps @ weight, equipment and a Why line', v1.rows.length >= 3 && v1.rows.every(r => r.name && /^\d+ × \d+(–\d+)? (@ [\d.]+ lb|· bodyweight)/.test(r.rx) && r.eq && r.why.length > 5), JSON.stringify(v1.rows.slice(0, 3)));
    check('V1 opening the preview writes nothing', (await snap()) === s0);
    await page.click('#pvList .pvrow:first-child .pvmain'); await page.waitForFunction(() => !!window.MorningLaps.state.guide);
    check('V1 tapping an exercise opens its how-to', await M(k => window.MorningLaps.state.guide.key === k, v1.rows[0].k));
    await page.click('#gd [data-a="guide-close"]'); await page.waitForFunction(() => !window.MorningLaps.state.guide);
    check('V1 still nothing written after browsing', (await snap()) === s0);
    // the Coach tab's Today bar opens the same preview
    await M(() => window.MorningLaps.closeOv()); await go(page, 'coach'); await page.waitForSelector('#coachPinOpen');
    await page.click('#coachPinOpen'); await page.waitForSelector('#pvSheet');
    check('V1 the Coach Today bar opens the same preview', same(await pvKeys(), v1.rows.map(r => r.k)));
    check('V1 still nothing written', (await snap()) === s0);
    // edits: swap, remove, reorder, sets; each saved to today's plan at once, with Undo
    await page.click('#pvList .pvrow:nth-child(1) [data-a="pv-edit"]'); await page.waitForSelector('#pvSwaps');
    const to = await M(() => document.querySelector('#pvSwaps [data-a="pv-swap"]').dataset.to);
    await page.click('#pvSwaps [data-a="pv-swap"]'); await page.waitForFunction(t => document.querySelector('#pvList .pvrow:first-child').dataset.key === t, to);
    let pd = await planDoc(WED);
    check('V2 a swap shows at once and is saved to today\'s plan', pd && pd.workout && pd.workout[0].key === to && pd.workout.length === v1.rows.length, JSON.stringify(pd));
    await page.click('#toast [data-a="pv-undo"]'); await page.waitForFunction(k => document.querySelector('#pvList .pvrow:first-child').dataset.key === k, v1.rows[0].k);
    pd = await planDoc(WED);
    check('V2 Undo puts it back', !pd || !pd.workout, JSON.stringify(pd));
    await page.click('#pvList .pvrow:nth-child(1) [data-a="pv-edit"]').catch(() => {}); if (!(await page.$('#pvSwaps'))) await page.click('#pvList .pvrow:nth-child(1) [data-a="pv-edit"]');
    await page.click('#pvSwaps [data-a="pv-swap"]'); await page.waitForFunction(t => document.querySelector('#pvList .pvrow:first-child').dataset.key === t, to);
    const k3 = (await pvKeys())[2];
    await page.click('#pvList .pvrow:nth-child(3) [data-a="pv-edit"]'); await page.click('#pvRemove'); await page.waitForFunction(k => !document.querySelector('#pvList [data-key="' + k + '"]'), k3);
    const afterRm = await pvKeys();
    await page.click('#pvList .pvrow:nth-child(1) [data-a="pv-edit"]'); await page.click('#pvEdit [data-a="pv-move"][data-d="1"]');
    await page.waitForFunction(k => document.querySelector('#pvList .pvrow:nth-child(2)').dataset.key === k, afterRm[0]);
    const afterMv = await pvKeys();
    check('V2 remove and reorder show at once', !afterRm.includes(k3) && afterMv[0] === afterRm[1] && afterMv[1] === afterRm[0], JSON.stringify([afterRm, afterMv]));
    // sets up by one on the second row (open after the move)
    const n0 = Number(await txt(page, '#pv_sets')); await page.click('#pvEdit [data-a="pv-step"][data-f="sets"][data-d="1"]'); await page.waitForFunction(n => Number(document.getElementById('pv_sets').textContent) === n, Math.min(5, n0 + 1));
    const rxTxt = await M(() => document.querySelector('#pvList .pvrow:nth-child(2) .pvrx').textContent);
    pd = await planDoc(WED);
    check('V2 sets saved and shown', pd.workout[1].sets === Math.min(5, n0 + 1) && rxTxt.startsWith(Math.min(5, n0 + 1) + ' ×') && same(pd.workout.map(x => x.key), afterMv), JSON.stringify([pd.workout, rxTxt]));
    // drag to reorder: the grip of the first row, dropped below the second
    const g = await page.$('#pvList .pvrow:nth-child(1) .pvgrip'), r2 = await (await page.$('#pvList .pvrow:nth-child(2)')).boundingBox(), gb = await g.boundingBox();
    await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2); await page.mouse.down(); await page.mouse.move(gb.x + gb.width / 2, r2.y + r2.height - 4, { steps: 8 }); await page.mouse.up();
    await page.waitForFunction(k => document.querySelector('#pvList .pvrow:nth-child(2)').dataset.key === k, afterMv[0]);
    const afterDrag = await pvKeys();
    check('V2 drag to reorder', afterDrag[0] === afterMv[1] && afterDrag[1] === afterMv[0], JSON.stringify([afterMv, afterDrag]));
    // Ask the coach: the chat over the preview, with this workout in its context; its change shows in the preview
    await page.click('#pvAsk'); await page.waitForSelector('#chatSheet');
    const c2 = await send('no shoulders today', [{ tool: 'change_today', args: { drop: ['shoulders'] } }]);
    check('V3 the coach sees this workout', /WORKOUT PREVIEW OPEN \(today/.test(c2.prompt), (/WORKOUT PREVIEW[^\n]*/.exec(c2.prompt) || [''])[0]);
    await page.click('#chatSheet [data-a="ov-close"]'); await page.waitForSelector('#pvSheet');
    const fromCoach = await pvKeys(), dw = await M(d => window.MorningLaps.dayWorkout('tyson', d), WED);
    check('V3 the coach\'s change shows in the preview', !c2.out[0].error && dw && same(fromCoach, dw.keys) && !fromCoach.includes('dbshoulder') && afterDrag.includes('dbshoulder'), JSON.stringify([c2.out[0].error, fromCoach, dw && dw.keys, afterDrag]));
    // Start uses exactly the previewed list
    const shown = await pvKeys(), shownRx = await M(() => Array.from(document.querySelectorAll('#pvList .pvrx')).map(e => e.textContent));
    await page.click('#pvStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.clock.fastForward(2600);
    const live = await M(() => window.MorningLaps.wmSlots().map(p => p.key));
    check('V4 live mode is the previewed list, in its order', same(live, shown), JSON.stringify([live, shown]));
    await ctx.close();

    // V5: a swap, remove, reorder and sets made in the preview carry into live mode and its targets
    await open({ me: 'tyson', init: wedLift + STUB + MOCK });
    await go(page, 'train'); await page.click('#planRowOpen'); await page.waitForSelector('#pvSheet');
    const a0 = await pvKeys();
    await page.click('#pvList .pvrow:nth-child(2) [data-a="pv-edit"]'); await page.click('#pvSwaps [data-a="pv-swap"]'); await page.waitForFunction(k => document.querySelector('#pvList .pvrow:nth-child(2)').dataset.key !== k, a0[1]);
    await page.click('#pvList .pvrow:nth-child(2) [data-a="pv-edit"]').catch(() => {});
    const a1 = await pvKeys(); await page.click('#pvList .pvrow:last-child [data-a="pv-edit"]'); await page.click('#pvRemove'); await page.waitForFunction(n => document.querySelectorAll('#pvList .pvrow').length === n, a1.length - 1);
    await page.click('#pvList .pvrow:nth-child(1) [data-a="pv-edit"]'); await page.click('#pvEdit [data-a="pv-move"][data-d="1"]'); await page.waitForFunction(k => document.querySelector('#pvList .pvrow:nth-child(2)').dataset.key === k, a1[0]);
    await page.click('#pvEdit [data-a="pv-step"][data-f="sets"][data-d="-1"]'); await page.waitForTimeout(150);
    const b = await pvKeys(), bRx = await M(() => document.querySelector('#pvList .pvrow:nth-child(2) .pvrx').textContent);
    await page.click('#pvStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await page.clock.fastForward(2600);
    const live2 = await M(() => window.MorningLaps.wmSlots().map(p => p.key));
    check('V5 swap, remove and reorder carry into live mode', same(live2, b) && b[1] === a1[0] && !b.includes(a1[a1.length - 1]) && !same(a0, b), JSON.stringify([a0, b, live2]));
    // go to the second exercise: its target is the preview's sets
    await M(k => { const w = window.MorningLaps.wmState(); w.i = window.MorningLaps.wmSlots().findIndex(p => p.key === k); }, b[1]);
    await M(() => window.MorningLaps.render()); await page.waitForTimeout(100);
    const sets2 = await M(k => { const X = window.MorningLaps; return X.coachRx('tyson', k, X.wmState().date).sets.length; }, b[1]);
    check('V5 live targets use the preview\'s sets', bRx.startsWith(sets2 + ' ×'), JSON.stringify([bRx, sets2]));
    await ctx.close();

    // V6: a day ahead: the week strip opens its preview (no Start), and "Plan for this day" opens the plan sheet
    await open({ me: 'tyson', init: seed((kv) => { kv['profiles/tyson/plans/' + SAT] = { v: 1, date: SAT, plan: 'lift', at: at(WED) }; return {}; }) + STUB + MOCK });
    await go(page, 'program'); const s6 = await snap();
    await page.click('.wkday[data-day="' + SAT + '"]'); await page.waitForSelector('#pvSheet');
    const v6 = await M(() => ({ rows: document.querySelectorAll('#pvList .pvrow').length, start: !!document.getElementById('pvStart'), plan: !!document.getElementById('pvPlan') }));
    check('V6 a planned day ahead opens its preview, without Start', v6.rows >= 3 && !v6.start && v6.plan, JSON.stringify(v6));
    check('V6 opening it writes nothing', (await snap()) === s6);
    await page.click('#pvList .pvrow:nth-child(1) [data-a="pv-edit"]'); await page.click('#pvRemove'); await page.waitForTimeout(200);
    const p6 = await planDoc(SAT);
    check('V6 an edit ahead is saved to that day\'s plan', p6 && Array.isArray(p6.workout) && p6.workout.length === v6.rows - 1, JSON.stringify(p6));
    await page.click('#pvPlan'); await page.waitForSelector('#planSheet');
    check('V6 "Plan for this day" opens the plan sheet', true);
  });

  /* --- G: the Program tab --- */
  await section('G', async () => {
    const hp = seed((kv) => { kv['profiles/tyson/plans/' + plus(WED, 2)] = { v: 1, date: plus(WED, 2), plan: 'lift', at: at(WED) }; return {}; }, { tProfile: { tips: 'off', plan: 'program', place: 'Indianapolis Healthplex' } });
    await open({ me: 'tyson', init: hp + STUB + MOCK });
    await go(page, 'program'); await page.waitForSelector('#nextUp');
    const ids = await M(() => Array.from(document.querySelectorAll('#main > section, #main > .banner, #main > div > section')).map(e => e.id).filter(Boolean));
    const order = ['weekPlan', 'nextUp', 'pgSplitRow', 'pgRows'].map(i => ids.indexOf(i));
    check('G1 top to bottom: This week, Next up, Split, then the rows', order.every((x, i) => x >= 0 && (i === 0 || x > order[i - 1])), JSON.stringify(ids));
    const gone = await M(() => ['guideLib', 'gymInfo', 'morningPlan', 'nextLift', 'splitCard', 'restCard', 'goalIn', 'liftGoalRow', 'weightRules'].filter(i => document.querySelector('#main #' + i)).concat(document.querySelector('#main [data-swaprow]') ? ['swaps'] : []).concat(/How the rotation works|Activity day:|Weight rules/.test(document.getElementById('main').innerText) ? ['text'] : []));
    check('G1 the long text blocks are off the main page', gone.length === 0, JSON.stringify(gone));
    const nu = await M(() => Array.from(document.querySelectorAll('#nextUp .nucard')).map(c => ({ day: c.dataset.day, t: c.innerText })));
    check('G2 Next up: two cards, each with name, length and the first three exercises', nu.length === 2 && nu.every(c => /about \d+ min/.test(c.t) && c.t.split(',').length >= 3), JSON.stringify(nu));
    await page.click('#nextUp1'); await page.waitForSelector('#pvSheet');
    const nuKeys = await M(() => Array.from(document.querySelectorAll('#pvList [data-key]')).map(e => window.MorningLaps.state.ov.date));
    check('G2 a Next up card opens that day\'s preview', nuKeys.length > 0 && nuKeys.every(d => d === nu[1].day), JSON.stringify([nuKeys[0], nu[1].day]));
    await M(() => window.MorningLaps.closeOv());
    await page.click('#pgSplitBtn'); await page.waitForSelector('#pgSplitSheet #splitCard');
    const sp = await M(() => ({ row: document.getElementById('pgSplitBtn').innerText, btns: Array.from(document.querySelectorAll('#pgSplitSheet [data-a="split-set"]')).map(b => b.textContent + ':' + b.getAttribute('aria-pressed')), why: document.querySelector('#pgSplitSheet #splitCard .tiny.muted').innerText }));
    check('G3 the Split row opens a sheet with the choice and its one-line explanation', /^Split: (Full body A\/B|Push \/ Pull \/ Legs)/.test(sp.row) && sp.btns.length === 2 && sp.why.length > 20, JSON.stringify(sp));
    await page.click('#pgSplitSheet [data-a="split-set"][data-v="ppl"]'); await page.waitForFunction(() => JSON.parse(localStorage.getItem('ml.settings')).split === 'ppl');
    await page.waitForFunction(() => /Push \/ Pull \/ Legs/.test(document.getElementById('pgSplitBtn').innerText) && document.querySelector('#pgSplitSheet [data-v="ppl"]').getAttribute('aria-pressed') === 'true');
    check('G3 changing the split there updates the sheet and the row', true);
    await page.click('#pgSplitSheet [data-a="split-set"][data-v="full"]'); await page.waitForFunction(() => JSON.parse(localStorage.getItem('ml.settings')).split === 'full');
    await M(() => window.MorningLaps.closeOv());
    const screens = { guide: ['#guideLib', /Exercise guide[\s\S]*Full Body A[\s\S]*Search \d+ moves/], gym: ['#gymInfo', /Hours[\s\S]*Track[\s\S]*Pools[\s\S]*Recovery[\s\S]*Courts[\s\S]*Floors[\s\S]*Fitness desk/], morning: ['#morningPlan', /Morning plan[\s\S]*6:00/],
      how: ['#nextLift', /How the rotation works[\s\S]*Activity day:[\s\S]*Lift day:[\s\S]*Finished vs partial:[\s\S]*Weight rules/], days: ['#pgSheet .plan', /day[\s\S]*Warm-up/], swaps: ['#pgSheet [data-swaprow]', /Default swaps/], goals: ['#goalIn', /Weekly activity goal[\s\S]*Weekly lift goal[\s\S]*Rest timer/] };
    for (const [k, [sel, re]] of Object.entries(screens)) {
      await page.click('[data-a="pg-open"][data-k="' + k + '"]'); await page.waitForSelector('#pgSheet[data-pg="' + k + '"] ' + sel.replace('#pgSheet ', ''));
      const t = await M(() => { const q = document.getElementById('glQ'); return document.getElementById('pgSheet').textContent + (q ? ' ' + q.placeholder : ''); }), wide = await M(() => { const o = document.querySelector('#pgSheet [data-scroll]'); return Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, o ? o.scrollWidth - o.clientWidth : 0); });
      check('G4 "' + k + '" opens its own screen with its content', re.test(t) && wide <= 0, t.slice(0, 160).replace(/\n/g, ' | ') + ' wide ' + wide);
      await page.click('#ovBack'); await page.waitForFunction(() => !window.MorningLaps.state.ov);
    }
    // the controls in the screens still work: a default swap and the rest timer
    await page.click('[data-a="pg-open"][data-k="swaps"]'); await page.waitForSelector('#pgSheet [data-gswap]');
    const gk = await M(() => { const b = Array.from(document.querySelectorAll('#pgSheet [data-gswap]')).find(x => x.dataset.to !== x.dataset.gswap && !x.disabled); return b ? b.dataset.gswap : null; });
    await page.click('#pgSheet [data-gswap="' + gk + '"]'); await page.waitForFunction(k => !!(JSON.parse(localStorage.getItem('ml.settings')).swaps || {})[k], gk);
    await page.waitForFunction(k => /Undo/.test(document.querySelector('#pgSheet [data-gswap="' + k + '"]').textContent), gk);
    check('G5 a default swap from its screen saves and shows Undo there', true);
    await page.click('#pgSheet [data-gswap="' + gk + '"]'); await page.waitForFunction(k => !(JSON.parse(localStorage.getItem('ml.settings')).swaps || {})[k], gk);
    await page.click('#ovBack'); await page.waitForFunction(() => !window.MorningLaps.state.ov);
    await page.click('[data-a="pg-open"][data-k="goals"]'); await page.click('#pgSheet [data-a="rest-len"][data-v="120"]'); await page.waitForFunction(() => JSON.parse(localStorage.getItem('ml.settings')).rest === 120);
    await page.waitForFunction(() => document.querySelector('#pgSheet [data-a="rest-len"][data-v="120"]').getAttribute('aria-pressed') === 'true');
    check('G5 the rest timer from its screen saves and shows', true);
    await page.click('#ovBack');
    check('G6 no horizontal scroll on the Program tab', !(await overflow(page)));
  });

  check('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  await browser.close();
  process.exit(finish('v35') ? 1 : 0);
})();
