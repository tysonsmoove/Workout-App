// Version 31 checks: label numbers are exact (L), the coach quotes the app's day totals (G), My foods (F), saved meals,
// usuals and local restaurants (M), photos in the chat (P), check-ins and pain notes (C), the live workout from the chat
// (W), cheers (X), settings with Apply (S), buttons that open screens (B), the weekly review and food ideas (R), nothing
// reaching the partner's data (N) and the tool list (D). The seed is the version 26 suite's own. The coach is the test
// stub: it runs the page's own tool functions in the order a test scripts them, then answers a set text, so these
// checks prove what the tools do and what the coach is told, not what a real coach would write.
// Run: node tests/v31.test.js   (ML_ONLY=L runs just that section)
const fs = require('fs');
const { chromium, check, retired, T, newPage, go, finish, fakeDb, capStub } = require('./helpers');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, local, STUB, WED, at, plus } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, STUB, WED, at, plus };')(T, fakeDb, capStub);
const TUE = plus(WED, -1);
const LABEL = { name: 'Fairlife Core Power', serving: '1 bottle (414 mL)', calories: 170, protein_g: 26, carbs_g: 8, fat_g: 4.5, fiber_g: 1, sugars_g: 6, sat_fat_g: 2.5, sodium_mg: 270 };
const PLATE = [{ name: 'Grilled salmon', portion: 'about 6 oz', calories: 350, protein_g: 34, carbs_g: 0, fat_g: 22 }, { name: 'Rice', portion: '1 cup', calories: 205, protein_g: 4, carbs_g: 45, fat_g: 0.4 }];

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
    const pre = (await page.$('#chatSheet')) ? '#chatSheet ' : '';
    if (text != null) await page.fill(pre + '#chatText', text); await page.click(pre + '#chatSend');
    await page.waitForFunction(n => (window.__chatAsked || []).length > n && window.__chatToolOut && !Object.values(window.MorningLaps.chatBusy).some(Boolean), n0);
    await page.waitForTimeout(350);
    return M(() => window.__chatToolOut);
  };
  const lastAsked = () => M(() => (window.__chatAsked || []).slice(-1)[0] || null);
  const kvAll = () => M(() => JSON.parse(localStorage.getItem('ml.kv') || '{}'));
  const kvOf = p => M(x => JSON.parse(localStorage.getItem('ml.kv') || '{}')[x] || null, p);
  const foodToday = who => M(([w, d]) => ((JSON.parse(localStorage.getItem('ml.kv') || '{}')['profiles/' + w + '/food/' + d] || {}).items || []), [who || 'tyson', WED]);
  const lastDone = () => M(() => { const c = document.querySelectorAll('#coachChat .donecard, #chatSheet .donecard'); return c.length ? c[c.length - 1].outerHTML : ''; });
  const lastCard = sel => M(s => { const c = document.querySelectorAll(s); return c.length ? c[c.length - 1].outerHTML : ''; }, sel);
  const photo = (w, h) => page.evaluate(([w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#39c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(w / 4, h / 4, w / 2, h / 2); return c.toDataURL('image/png').split(',')[1]; }, [w, h]).then(b => ({ name: 'snap.png', mimeType: 'image/png', buffer: Buffer.from(b, 'base64') }));
  const tysonSeed = extra => local(seedDocs(Object.assign({ tProfile: { tips: 'off', plan: 'program' }, jProfile: { tips: 'off' } }, extra || {})));
  const wmS = () => M(() => { const X = window.MorningLaps, w = X.wmState(); if (!w) return null; const s = X.wmSlots(), p = s[w.i]; return { view: w.view, i: w.i, mini: !!w.mini, key: p ? p.key : null, keys: s.map(x => x.key) }; });
  const waitView = v => page.waitForFunction(x => { const w = window.MorningLaps.wmState(); return (w ? w.view : null) === x; }, v);
  const liveLift = async () => {
    await go(page, 'train'); await page.click('#addBtn'); await page.click('#addLift'); await page.waitForSelector('#liftSheet');
    if (!(await page.$('#wmStart'))) { await page.click('#kindSeg [data-kind]:not([data-kind="cardio"]):not([data-kind="rest"])'); await page.waitForSelector('#wmStart'); }
    await page.click('#wmStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState());
    await page.clock.fastForward(2600); await waitView('main');
    if ((await wmS()).i < 0) await page.click(await page.$('#wmWarmSkip') ? '#wmWarmSkip' : '[data-a="wm-next"]');
    await page.waitForSelector('#wmLog');
  };
  const closeAll = async () => { await M(() => { if (window.MorningLaps.state.guide) window.MorningLaps.guideClose(); }); for (let i = 0; i < 4; i++) { const b = await page.$('#ov:not([hidden]) [data-a="ov-close"], #ov:not([hidden]) [data-a="ov-back"]'); if (!b) break; await b.click(); await page.waitForTimeout(250); } };
  const partnerKeys = all => Object.keys(all).filter(k => k.indexOf('profiles/jacquie') === 0).sort();

  /* --- L and G: label numbers are exact; the coach gets the app's totals --- */
  await section('L', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed() + STUB });
    await go(page, 'coach');
    const j0 = partnerKeys(await kvAll()).map(async k => [k, JSON.stringify(await kvOf(k))]);
    // Version 43: food can no longer be logged, so the coach logs a walk here (what it is told, and Jacquie's data, are still checked)
    await send('I walked 20 minutes', [{ tool: 'log_it', args: { entries: [{ type: 'activity', activity: 'walkeasy', minutes: 20 }] } }, { tool: 'get_day', args: { date: 'today' } }]);
    retired('L1 label numbers are logged exactly (170 cal, 26 g protein, 4.5 fat, 8 carbs, 270 mg sodium), src Label, not est.', 'Version 43: food labels can no longer be logged');
    retired('L2 the Done card says "from your label" and never "est." for it', 'Version 43: food labels can no longer be logged');
    retired('L3 the tool result reads "from your label", not est.', 'Version 43: food labels can no longer be logged');
    // G: the totals the coach gets are the app's own, with this message's food already in them
    retired('G1 log_it returns the day totals including what it is saving (includes_this_message 1)', 'Version 43: no food day totals');
    retired('G2 get_day returns totals, targets and what is left (the same numbers the app shows)', 'Version 43: get_day has no food totals or targets');
    const ask = await lastAsked();
    retired('G3 the coach is told to quote these totals exactly and never "should show around"', 'Version 43: no food totals to quote');
    retired('G4 the Done card shows the day\'s totals after the change', 'Version 43: no food totals on the Done card');
    check('A3 the coach is told what it can do, and never "I can\'t do that from here"', /WHAT YOU CAN DO/.test(ask.input) && /never say "I can't do that from here"/.test(ask.input) && /Me > Passcode/.test(ask.input) && !/You cannot change passcodes, settings or sharing/.test(ask.input), '');
    // Fuel shows it from the label too
    retired('L4 Fuel tags the item "from your label", never "est."', 'Version 43: no Fuel tab');
    // only "Describe it" guesses are tagged est.
    retired('L5 a "Describe it" estimate is tagged est. (and not "from your label")', 'Version 43: food estimates are gone');
    const j1 = await Promise.all(j0), after = await kvAll();
    check('N1 nothing of Jacquie\'s changed', j1.every(([k, v]) => JSON.stringify(after[k] || null) === v) && partnerKeys(after).length === j1.length, '');
  });

  /* --- F: My foods: save, then "casserole" logs it; edit; delete asks first; Undo --- */
  await section('F', async () => {
    // Version 43: My foods, find_food and save_food are gone
    const why = 'Version 43: My foods and the coach\'s food tools are gone';
    retired('F1 save_food adds it to My foods, as part of the message, with numbers exact', why);
    retired('F1 the Done card lists it', why);
    retired('F2 find_food finds it by "casserole"', why);
    retired('F2 "casserole" logs it with its numbers (1.5 cups: 630 cal, 57 g protein)', why);
    retired('F3 editing works the same way (450 cal, 40 g protein)', why);
    retired('F4 deleting asks first: nothing deleted yet, a card with Delete', why);
    retired('F4 tapping Delete deletes it', why);
    retired('F5 Undo on the Done card takes the saved food back out', why);
    retired('F6 without numbers (or a label photo) nothing is saved and the coach is told to ask', why);
  });

  /* --- M: saved meals, usuals, local restaurants --- */
  await section('M', async () => {
    // Version 43: saved meals, usuals and restaurants are gone
    const why = 'Version 43: saved meals, usuals, restaurants and the coach\'s food tools are gone';
    retired('M1 "save today\'s breakfast as Morning Prep" saves a meal with both items', why);
    retired('M2 logging a saved meal by name works (both items, in lunch)', why);
    retired('M3 a restaurant order with its customizations saves as My usual', why);
    retired('M4 "my usual Chipotle" logs it, customization and all', why);
    retired('M4b a menu item from find_food saves as its own usual', why);
    retired('M5 a local place is added with its items: given numbers exact and checked; the other tagged est.', why);
    retired('M5 the Done card marks the estimate', why);
    retired('M6 find_food finds the new place\'s item', why);
  });

  /* --- P: photos in the chat --- */
  await section('P', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed() + STUB });
    await go(page, 'coach');
    check('P0 the composer has a camera button (own chat, this view can send images)', !!(await page.$('#composer #chatPhoto[data-file="chatphoto"]')), '');
    await page.setInputFiles('#chatPhoto', await photo(1200, 1600)); await page.waitForSelector('#chatPhotoChip');
    const n0 = await M(() => (window.__chatAsked || []).length);
    check('P1 picking a photo sends nothing until Send is tapped', (await M(() => (window.__chatAsked || []).length)) === n0 && /Photo added/.test(await M(() => document.getElementById('chatPhotoChip').textContent)), '');
    // Version 43: no label or food tools; the photo still goes with the message. The coach's old label entry (from the
    // photo) is turned back with the one kind message, so no separate label read happens and nothing is logged
    const food0 = JSON.stringify(await foodToday());
    const o1 = await send('', [{ tool: 'log_it', args: { entries: [{ type: 'label', from_photo: true, name: 'Core Power', meal: 'snack' }] } }]);
    const ask = await lastAsked(), lab = await M(() => (window.__asked || []).filter(a => /Nutrition Facts/.test(a.input)));
    // Version 43: one image with the call, and no separate label read (labels are no longer read)
    check('P2 the photo goes with that one call (one image), and the label is read the way Fuel reads one', ask.images.length === 1 && lab.length === 0 && Array.isArray(o1) && !!o1[0] && /tracks workouts only/.test(o1[0].error || '') && JSON.stringify(await foodToday()) === food0, JSON.stringify([ask.images, lab.map(a => a.images), o1 && o1[0]]));
    retired('P3 a label photo logs it with the label\'s numbers exactly, "from your label"', 'Version 43: food labels can no longer be logged');
    retired('P3 and saves it to My foods when asked', 'Version 43: My foods is gone');
    const msg = await M(() => window.MorningLaps.chatToday('tyson').filter(m => m.role === 'me').slice(-1)[0]);
    check('P4 the message is saved as "Photo" with photo: true and no image data; the chip is gone', msg && msg.photo === true && msg.text === 'Photo' && JSON.stringify(msg).length < 400 && !(await page.$('#chatPhotoChip')), JSON.stringify(msg));
    // a plate: an estimate, tagged est.
    retired('P5 a plate photo is estimated (with the photo) and tagged est.', 'Version 43: food estimates are gone');
    // Version 43: a machine is still read; food, a drink or a label is not logged (the coach says so)
    check('P6 the coach is told how to read a label, a plate, a menu and a machine', /A gym machine:/.test(ask.input) && /Food, a drink or a label/.test(ask.input) && !/A nutrition label:/.test(ask.input), '');
    const later = await send('thanks', []);
    check('P7 the next message carries no photo', (await lastAsked()).images.length === 0 && Array.isArray(later), '');
    // Version 43 (V43-20): the chip goes as soon as the coach starts on the photo (it said "Sent with your next message"
    // until the reply landed), and a message in Team neither takes nor drops a photo waiting for the Me chat
    await page.setInputFiles('#chatPhoto', await photo(600, 800)); await page.waitForSelector('#chatPhotoChip');
    await page.click('#chatText'); await page.fill('#chatText', 'what machine is this');
    await M(() => { window.__chatHold = true; window.__chatScript = []; window.__chatText = 'A leg press.\nMEMORY: x'; window.__chatToolOut = null; });
    await page.click('#chatSend');
    await page.waitForFunction(() => Object.values(window.MorningLaps.chatBusy).some(Boolean)); await page.waitForTimeout(500);
    const mid = await M(() => ({ busy: Object.values(window.MorningLaps.chatBusy).some(Boolean), chip: !!document.getElementById('chatPhotoChip'), focus: document.activeElement && document.activeElement.id }));
    await M(() => window.__chatRelease && window.__chatRelease());
    await page.waitForFunction(() => !Object.values(window.MorningLaps.chatBusy).some(Boolean)); await page.waitForTimeout(350);
    check('P8 while the coach works on a photo, its "Photo added" chip is already gone (the photo is in the call)', mid.busy && !mid.chip && (await lastAsked()).images.length === 1, JSON.stringify(mid));
    await M(() => document.activeElement && document.activeElement.blur());
    await page.setInputFiles('#chatPhoto', await photo(600, 800)); await page.waitForSelector('#chatPhotoChip');
    await page.click('[data-a="coach-seg"][data-v="team"]'); await page.waitForFunction(() => document.getElementById('coachChat') && document.getElementById('coachChat').dataset.who === 'team');
    await send('walk tonight?', [], 'Sure.\nMEMORY: x');
    const teamImgs = (await lastAsked()).images.length;
    await page.click('[data-a="coach-seg"][data-v="me"]'); await page.waitForFunction(() => document.getElementById('coachChat') && document.getElementById('coachChat').dataset.who !== 'team'); await page.waitForTimeout(300);
    const back = !!(await page.$('#chatPhotoChip'));
    const meImgs = back ? (await send('', []), (await lastAsked()).images.length) : -1; // no chip, no photo: an empty message would not send
    check('P9 a Team message neither takes nor drops a photo waiting for the Me chat; it goes with the next Me message', teamImgs === 0 && back && meImgs === 1, JSON.stringify({ teamImgs, back, meImgs }));
    // Version 43 (V43-21): a photo whose call failed is not lost: its chip comes back, and Ask again sends it (the coach was
    // told about a photo it never got)
    await page.setInputFiles('#chatPhoto', await photo(600, 800)); await page.waitForSelector('#chatPhotoChip');
    await M(() => { window.__sampleMode = 'rate'; });
    const nf = await M(() => (window.__chatAsked || []).length);
    await page.fill('#chatText', 'what is this'); await page.click('#chatSend');
    await page.waitForFunction(n => (window.__chatAsked || []).length > n && !Object.values(window.MorningLaps.chatBusy).some(Boolean) && !!document.getElementById('chatBusyNote'), nf); await page.waitForTimeout(300);
    const failed = { imgs: (await lastAsked()).images.length, chip: !!(await page.$('#chatPhotoChip')) };
    await M(() => { window.__sampleMode = 'ok'; window.__chatScript = []; window.__chatText = 'A cable row.\nMEMORY: x'; window.__chatToolOut = null; });
    const na = await M(() => (window.__chatAsked || []).length);
    await page.click('#chatBusyNote [data-a="chat-again"]');
    await page.waitForFunction(n => (window.__chatAsked || []).length > n && !Object.values(window.MorningLaps.chatBusy).some(Boolean), na); await page.waitForTimeout(350);
    const again = { imgs: (await lastAsked()).images.length, chip: !!(await page.$('#chatPhotoChip')) };
    check('P10 a photo whose call was turned away (busy) comes back (its chip shows again) and Ask again sends it; then it is gone', failed.imgs === 1 && failed.chip && again.imgs === 1 && !again.chip, JSON.stringify({ failed, again }));
    // ... but not after a failure the photo itself may cause: Ask again then goes without it and gets an answer
    await page.setInputFiles('#chatPhoto', await photo(600, 800)); await page.waitForSelector('#chatPhotoChip');
    await M(() => { window.__sampleMode = 'badimage'; });
    const nb = await M(() => (window.__chatAsked || []).length);
    await page.fill('#chatText', 'and this one'); await page.click('#chatSend');
    await page.waitForFunction(n => (window.__chatAsked || []).length > n && !Object.values(window.MorningLaps.chatBusy).some(Boolean) && !!document.getElementById('chatFail'), nb); await page.waitForTimeout(300);
    const bad = { imgs: (await lastAsked()).images.length, chip: !!(await page.$('#chatPhotoChip')) };
    await M(() => { window.__sampleMode = 'ok'; window.__chatScript = []; window.__chatText = 'Looks like a lat pulldown.\nMEMORY: x'; window.__chatToolOut = null; });
    const nb2 = await M(() => (window.__chatAsked || []).length);
    await page.click('#chatFail [data-a="chat-again"]');
    await page.waitForFunction(n => (window.__chatAsked || []).length > n && !Object.values(window.MorningLaps.chatBusy).some(Boolean), nb2); await page.waitForTimeout(350);
    const ok2 = { imgs: (await lastAsked()).images.length, answered: await M(() => { const c = window.MorningLaps.chatToday('tyson').filter(m => m.role === 'coach').slice(-1)[0]; return !!c && /lat pulldown/.test(c.text) && !document.getElementById('chatFail') && !document.getElementById('chatBusyNote'); }) };
    check('P11 after a failure the photo may have caused, it does not come back and Ask again is answered without it', bad.imgs === 1 && !bad.chip && ok2.imgs === 0 && ok2.answered, JSON.stringify({ bad, ok2 }));
  });

  /* --- C: check-ins and pain notes --- */
  await section('C', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed() + STUB });
    await go(page, 'coach');
    const o1 = await send('I\'m wiped today', [{ tool: 'check_in', args: { feeling: 'tired' } }]);
    const prof = await kvOf('profiles/tyson'), ci = await M(d => window.MorningLaps.ciFrom('tyson', d), WED);
    check('C1 "I\'m wiped" logs today\'s check-in, and it drives today\'s suggestion', o1[0].saved && prof.coachCi && prof.coachCi.choice === 'tired' && prof.coachCi.date === WED && ci.choice === 'tired' && ci.tag === 'You told the coach', JSON.stringify([prof.coachCi, ci]));
    await go(page, 'train'); await page.waitForTimeout(300);
    const train = await M(() => document.getElementById('main').textContent);
    check('C1 the Train check-in shows what they told the coach', /You told the coach/.test(train), '');
    await go(page, 'coach');
    const o2 = await send('my knee hurts', [{ tool: 'check_in', args: { pain: 'left knee aches on stairs', area: 'knee' } }]);
    const p2 = await kvOf('profiles/tyson'), pn = await M(() => window.MorningLaps.painNotes('tyson').list.filter(x => x.k === 'coach')), mem = await M(() => window.MorningLaps.memNotes('tyson').map(n => n.text));
    check('C2 "my knee hurts" logs a pain note (Pain notes card list) and a memory note', o2[0].saved && p2.painNotes && p2.painNotes.length === 1 && p2.painNotes[0].area === 'knee' && pn.length === 1 && mem.some(t => /knee/.test(t)), JSON.stringify([p2.painNotes, pn.length, mem]));
    const ask = await send('ok', []); void ask;
    check('C3 the coach sees the pain note and today\'s check-in next time', /PAIN NOTES they told you/.test((await lastAsked()).input) && /TODAY'S CHECK-IN \(told to you\): tired/.test((await lastAsked()).input), '');
    const b = await page.$$('#coachChat .donecard [data-a="auto-undo"]'); await b[b.length - 1].click(); await page.waitForTimeout(500);
    const p3 = await kvOf('profiles/tyson');
    check('C4 Undo takes the pain note back (the check-in stays)', !(p3.painNotes && p3.painNotes.length) && p3.coachCi && p3.coachCi.choice === 'tired', JSON.stringify([p3.painNotes, p3.coachCi]));
  });

  /* --- W: the live workout from the chat --- */
  await section('W', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed() + STUB });
    await go(page, 'coach');
    const o0 = await send('start my workout', [{ tool: 'live_workout', args: { action: 'start' } }]);
    const card0 = await lastCard('#coachChat .opencard');
    check('W0 "Start my workout" replies with a Start button and does not start anything', o0[0] && o0[0].ok && /data-screen="start"/.test(card0) && !(await M(() => window.MorningLaps.wmState())), card0.slice(0, 200));
    await page.click('#coachChat .opencard[data-screen="start"] [data-a="v31-open"]'); await page.waitForFunction(() => !!window.MorningLaps.wmState());
    check('W0 the Start button starts it when tapped', !!(await wmS()), '');
    await page.clock.fastForward(2600); await waitView('main');
    if ((await wmS()).i < 0) await page.click(await page.$('#wmWarmSkip') ? '#wmWarmSkip' : '[data-a="wm-next"]');
    await page.waitForSelector('#wmLog');
    const s0 = await wmS(), cur = s0.key, other = s0.keys.find(k => k !== cur), third = s0.keys.find(k => k !== cur && k !== other);
    await page.click('#wmAsk'); await page.waitForSelector('#chatSheet');
    const o1 = await send('3 x 10 at 150', [{ tool: 'live_workout', args: { action: 'sets', exercise: cur, sets: [{ weight: 150, reps: 10 }, { weight: 150, reps: 10 }, { weight: 150, reps: 10 }] } }]);
    const d1 = await M(d => window.MorningLaps.state.drafts[d].ex, WED);
    check('W1 sets from the chat go into the live workout at once', o1[0].saved && d1[cur] && d1[cur].reps.filter(r => r !== '' && r != null).length === 3 && String(d1[cur].ws ? d1[cur].ws[2] : d1[cur].w) === '150', JSON.stringify(d1[cur]));
    const o2 = await send('come back to it', [{ tool: 'live_workout', args: { action: 'park', exercise: other } }]);
    const park = await M(d => window.MorningLaps.state.drafts[d].park, WED);
    check('W2 park an exercise', o2[0].saved && park.includes(other), JSON.stringify(park));
    const o3 = await send('taken', [{ tool: 'live_workout', args: { action: 'taken', exercise: third } }]);
    const s3 = await wmS(), taken = await M(d => window.MorningLaps.state.drafts[d].taken || [], WED);
    check('W3 a taken machine is noted and swapped (the live screen follows)', o3[0].saved && taken.some(t => t.ex === third) && !s3.keys.includes(third) && /taken: (swapped to|coming back)/.test(o3[0].saved[0]), JSON.stringify([o3[0], s3.keys]));
    const addKey = await M(() => { const X = window.MorningLaps, ks = X.wmSlots().map(p => p.key); return ['facepull', 'plank', 'dbcurl', 'tricepext', 'cablecrunch'].find(k => X.EX[k] && !ks.includes(k)) || Object.keys(X.EX).find(k => !ks.includes(k) && !X.EX[k].bw); });
    const o4 = await send('add ' + addKey, [{ tool: 'live_workout', args: { action: 'add', exercise: addKey } }]);
    check('W4 add an exercise', o4[0].saved && (await wmS()).keys.includes(addKey), JSON.stringify([o4[0], addKey]));
    const o5 = await send('skip it', [{ tool: 'live_workout', args: { action: 'skip', exercise: addKey } }]);
    check('W5 skip an exercise', o5[0].saved && !(await wmS()).keys.includes(addKey), JSON.stringify((await wmS()).keys));
    const o6 = await send('done, finish', [{ tool: 'live_workout', args: { action: 'finish' } }]);
    check('W6 finish asks first: a Finish button, the workout still running', o6[0].ok && !!(await M(() => window.MorningLaps.wmState())) && (await wmS()).view === 'main', '');
    await page.click('#chatSheet .opencard[data-screen="finish"] [data-a="v31-open"]'); await waitView('finish');
    await page.click('#wmSave'); await page.waitForSelector('#wmDoneBtn');
    const rec = await M(d => window.MorningLaps.state.sessions[d], WED);
    check('W7 the sets logged from the chat survive Finish (saved in the day\'s record)', rec && rec.ex && rec.ex[cur] && rec.ex[cur].reps.filter(r => r != null && r !== '').length >= 3, JSON.stringify(rec && rec.ex && rec.ex[cur]));
    const o8 = await send('log a set', [{ tool: 'live_workout', args: { action: 'park', exercise: cur } }]).catch(() => null);
    check('W8 with no workout running, the tool says so and offers Start (never starts one)', !o8 || (o8[0] && /No lift workout is running/.test(o8[0].error || '')), JSON.stringify(o8));
  });

  /* --- X: a cheer, with Undo for 10 seconds --- */
  await section('X', async () => {
    const seed = tysonSeed({ today: kv => ({ ['profiles/jacquie/sessions/' + WED]: { v: 2, date: WED, kind: 'activity', acts: [{ id: 'jw1', a: 'walkeasy', name: 'Easy walk', min: 30, feel: 'good', hurt: false, note: '', mv: true, at: WED + 'T13:00:00Z' }], savedAt: WED + 'T13:00:00Z', updatedAt: WED + 'T13:00:00Z' } }) });
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + seed + STUB });
    await go(page, 'coach');
    const j0 = JSON.stringify(partnerKeys(await kvAll()).map(k => [k])), jdocs = JSON.stringify(Object.fromEntries(Object.entries(await kvAll()).filter(([k]) => k.indexOf('profiles/jacquie') === 0)));
    const o1 = await send('Send Jacquie a cheer', [{ tool: 'send_cheer', args: {} }]);
    const id = await M(d => window.MorningLaps.cheerId('tyson', d, 'jw1'), WED), ch = await kvOf('cheers/' + id);
    const tt = await M(() => { const t = document.getElementById('toast'); return t && !t.hidden ? t.textContent : ''; });
    check('X1 the app\'s cheer is sent as part of the message', o1[0].saved && ch && ch.from === 'tyson' && ch.to === 'jacquie' && ch.item === 'jw1', JSON.stringify([o1[0], ch]));
    check('X2 a toast offers Undo', /Cheer sent to Jacquie/.test(tt) && /Undo/.test(tt), tt);
    await page.click('#toast [data-a="auto-undo-last"]'); await page.waitForTimeout(500);
    check('X3 Undo takes the cheer back', !(await kvOf('cheers/' + id)), '');
    await send('again', [{ tool: 'send_cheer', args: {} }]);
    await page.clock.fastForward(11000); await page.waitForTimeout(200);
    const b = await page.$$('#coachChat .donecard [data-a="auto-undo"]'); await b[b.length - 1].click(); await page.waitForTimeout(500);
    check('X4 after 10 seconds the cheer stays sent (Undo is for 10 seconds)', !!(await kvOf('cheers/' + id)), '');
    const after = await kvAll();
    check('N2 the cheer wrote nothing of Jacquie\'s', JSON.stringify(Object.fromEntries(Object.entries(after).filter(([k]) => k.indexOf('profiles/jacquie') === 0))) === jdocs && j0 === JSON.stringify(partnerKeys(after).map(k => [k])), '');
    // the Team chat: a partner day is applied by each of them, for their own plan only
    await M(() => { window.MorningLaps.state.coachSeg = 'team'; }); await go(page, 'coach'); await page.waitForTimeout(200);
    await send('Plan a partner day Friday', [{ tool: 'propose_together', args: { date: plus(WED, 2), plans: { tyson: 'lift', jacquie: 'good' } } }]);
    await page.click('#coachChat .togcard [data-a="chat-apply"]'); await page.waitForTimeout(400);
    const tp = await kvOf('profiles/tyson/plans/' + plus(WED, 2)), jp = await kvOf('profiles/jacquie/plans/' + plus(WED, 2)), card = await lastCard('#coachChat .togcard');
    check('X5 Team partner day: Tyson\'s Apply saves only his plan; Jacquie still needs her own Apply', tp && tp.plan === 'lift' && tp.with === 'jacquie' && !jp && /Jacquie waiting/.test(card) && /You applied/.test(card), JSON.stringify([tp, jp, card.replace(/<[^>]+>/g, ' ').slice(0, 160)]));
  });

  /* --- S: settings wait for Apply; never passcodes or the partner's --- */
  await section('S', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed() + STUB });
    await go(page, 'coach');
    const o1 = await send('turn coach tips up and make big-lift rest 2 minutes', [{ tool: 'change_setting', args: { setting: 'tips', value: 'more' } }, { tool: 'change_setting', args: { setting: 'rest_big', value: 120 } }]);
    const p1 = await kvOf('profiles/tyson');
    check('S1 a settings change waits for Apply (nothing saved yet)', o1[0].ok && o1[1].ok && p1.tips === 'off' && !(p1.workout && p1.workout.big === 120) && (await page.$$('#coachChat .setcard [data-a="v31-set"]')).length === 2, JSON.stringify([p1.tips, p1.workout]));
    await page.click('#coachChat .setcard [data-a="v31-set"]'); await page.waitForTimeout(400);
    const p2 = await kvOf('profiles/tyson'), tt = await M(() => document.getElementById('toast').textContent);
    check('S2 Apply saves it, with Undo', p2.tips === 'more' && /Applied: Coach tips: More/.test(tt) && /Undo/.test(tt), JSON.stringify([p2.tips, tt]));
    await page.click('#toast [data-a="v31-set-undo"]'); await page.waitForTimeout(400);
    check('S3 Undo puts it back', (await kvOf('profiles/tyson')).tips === 'off', '');
    retired('S4 a protein target set by Apply is the app\'s protein target', 'Version 43: no protein target');
    const o5 = await send('change my passcode, and turn off Jacquie\'s tips', [{ tool: 'change_setting', args: { setting: 'passcode', value: '1234' } }, { tool: 'change_setting', args: { setting: 'tips', value: 'off', pid: 'jacquie' } }]);
    check('S5 passcodes are refused with the exact taps', o5[0].error && /Me > Passcode/.test(o5[0].error), JSON.stringify(o5[0]));
    const jp = await kvOf('profiles/jacquie');
    check('S6 the partner\'s settings are never reachable (a card for Tyson\'s own only)', jp.tips === 'off' && !/jacquie/i.test(JSON.stringify(await M(() => window.MorningLaps.chatTools('tyson', []).find(t => t.name === 'change_setting').inputSchema))), '');
  });

  /* --- B: buttons that open screens --- */
  await section('B', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed() + STUB });
    await go(page, 'coach');
    const click = async screen => { const b = await page.$$('#coachChat .opencard[data-screen="' + screen + '"] [data-a="v31-open"]'); await b[b.length - 1].click(); await page.waitForTimeout(500); };
    await send('How do I do face pulls?', [{ tool: 'show_button', args: { screen: 'howto', exercise: 'facepull' } }], 'Pull to your forehead, elbows high.\nMEMORY: x');
    const hb = await lastCard('#coachChat .opencard');
    check('B1 "How do I do face pulls?" gives an Open how-to button', /Open how-to/.test(hb), hb.slice(0, 200));
    await click('howto');
    check('B1 it opens that exercise\'s how-to', (await M(() => window.MorningLaps.state.guide && window.MorningLaps.state.guide.key)) === 'facepull', '');
    await closeAll(); await go(page, 'coach');
    retired('B2 a restaurant\'s menu opens', 'Version 43: restaurants are gone');
    await send('show me Monday', [{ tool: 'show_button', args: { screen: 'history', date: plus(WED, -5) } }]);
    await click('history');
    check('B3 a day in History opens', (await M(() => location.hash)) === '#history' && (await M(d => { const e = document.querySelector('details.hi[data-hdate="' + d + '"]'); return !!(e && e.open); }, plus(WED, -5))), '');
    retired('B4 a day in Fuel opens', 'Version 43: no Fuel tab');
    await go(page, 'coach');
    await send('what do you know', [{ tool: 'show_button', args: { screen: 'knows' } }]);
    await click('knows');
    check('B5 "What the coach knows" opens', (await M(() => window.MorningLaps.state.ov && window.MorningLaps.state.ov.type)) === 'coachknow', '');
    await closeAll(); await go(page, 'coach');
    await send('where are tips', [{ tool: 'show_button', args: { screen: 'setting', setting: 'tips' } }]);
    await click('setting');
    check('B6 a setting opens on its screen', (await M(() => location.hash)) === '#me' && !!(await page.$('#coachTipsCard')), '');
  });

  /* --- R: the weekly review and food ideas --- */
  await section('R', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + tysonSeed() + STUB });
    await go(page, 'coach');
    const o1 = await send('How did my week go?', [{ tool: 'look_up', args: { what: 'weeks', weeks: 2 } }]);
    const sc = await M(d => [window.MorningLaps.weekScore('tyson', window.MorningLaps.weekStart(d)).total, window.MorningLaps.weekScore('tyson', window.MorningLaps.weekStart(d) === d ? d : window.MorningLaps.weekStart(d)).lifts], WED);
    const w = o1[0].weeks;
    // Version 43: no protein days in the review
    check('R1 the weekly review has real numbers per week (score, lift days, PRs, protein days, sleep)', w && w.length === 2 && w[0].score === sc[0] && /of/.test(w[0].lift_days) && Array.isArray(w[1].prs) && !('protein_target_days' in w[0]) && 'avg_sleep_hours' in w[0], JSON.stringify(w).slice(0, 400));
    check('R1 PRs come from the log (the seed adds weight every week)', w[1].prs.length > 0, JSON.stringify(w[1].prs));
    retired('R2 food ideas come from their own foods and usuals and fit today\'s calories left', 'Version 43: food ideas and My foods are gone');
    retired('R3 "I\'ll have that" logs it', 'Version 43: food can no longer be logged');
  });

  /* --- D: the tool list --- */
  await section('D', async () => {
    for (const who of ['tyson', 'jacquie']) {
      await open({ me: who, init: 'window.__sampleMode="ok";' + tysonSeed() + STUB });
      const t = await M(w => { const enc = x => new TextEncoder().encode(x).length; return { me: window.MorningLaps.chatTools(w, []).map(x => [x.name, enc(x.description), enc(JSON.stringify(x.inputSchema || {}))]), team: window.MorningLaps.chatTools('team', []).map(x => [x.name, enc(x.description), enc(JSON.stringify(x.inputSchema || {}))]) }; }, who);
      const all = t.me.concat(t.team), big = all.filter(x => x[1] >= 1024 || x[2] > 4096);
      check('D1 ' + who + ': every tool description is under 1 KB and every schema under 4 KB', !big.length, JSON.stringify(big));
      check('D2 ' + who + ': the list fits (at most 16 tools), most used first', t.me.length <= 16 && t.me[0][0] === 'log_it', t.me.map(x => x[0]).join(','));
      // Version 43: no save_food or find_food (the coach's food tools are gone)
      const want = who === 'tyson' ? ['look_up', 'check_in', 'send_cheer', 'change_setting', 'show_button', 'live_workout'] : ['look_up', 'check_in', 'send_cheer', 'change_setting', 'show_button'];
      check('D3 ' + who + ': the new powers are all there', want.every(n => t.me.some(x => x[0] === n)) && !t.me.some(x => ['get_workouts', 'get_food', 'save_food', 'find_food'].includes(x[0])), t.me.map(x => x[0]).join(','));
      await go(page, 'coach');
      await send('hi', []);
      check('D4 ' + who + ': a real send passes the service\'s tool checks', !(await M(() => window.__chatRejected || null)), '');
      await ctx.close();
    }
  });

  check('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  await browser.close();
  process.exit(finish('v31') ? 1 : 0);
})();
