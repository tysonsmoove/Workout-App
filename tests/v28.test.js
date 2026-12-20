// Version 28 checks: the coach feels like a coach (V), uses the app's numbers (N), starts fresh every day (F), never
// needs scrolling to the top (P), and keeps memory notes about each person (R). The seed is the version 26 suite's own.
// Run: node tests/v28.test.js   (ML_ONLY=R runs just that section)
const fs = require('fs');
const { chromium, check, retired, T, newPage, go, finish, fakeDb, capStub } = require('./helpers');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, local, STUB, WED, at, plus } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, STUB, WED, at, plus };')(T, fakeDb, capStub);
const acctStore = docs => { const s = {}; Object.keys(docs.sessions).forEach(d => { s['sessions/' + d] = docs.sessions[d]; }); Object.assign(s, docs.kv); s['settings/program'] = docs.settings; return s; };
const acct = docs => ';(' + fakeDb.toString() + ')();Object.assign(window.__store,' + JSON.stringify(acctStore(docs)) + ');';

const YDAY = plus(WED, -1), OLD = plus(WED, -3);
// messages: three days ago, yesterday (12 of them, so "the last 10" means something), and today
const msg = (role, text, iso) => ({ v: 1, role, text, at: iso });
function chatSeed(pid) {
  const k = {};
  k['profiles/' + pid + '/chat/o1'] = msg('me', 'OldDay question three days ago', OLD + 'T15:00:00.000Z');
  k['profiles/' + pid + '/chat/o2'] = Object.assign(msg('coach', 'OldDay answer', OLD + 'T15:01:00.000Z'), { memory: 'OldMemory summary from three days ago', cards: [{ id: 'c1', kind: 'plan', title: 'AppliedRecent rest on Sunday', applied: true, appliedAt: OLD + 'T15:05:00.000Z' }] });
  k['profiles/' + pid + '/chat/o3'] = Object.assign(msg('coach', 'Ancient answer', plus(WED, -10) + 'T15:01:00.000Z'), { cards: [{ id: 'c0', kind: 'plan', title: 'AppliedAncient plan', applied: true, appliedAt: plus(WED, -10) + 'T15:05:00.000Z' }] });
  for (let i = 0; i < 12; i++) k['profiles/' + pid + '/chat/y' + (10 + i)] = msg(i % 2 ? 'coach' : 'me', 'Yday line ' + i, YDAY + 'T13:' + (10 + i) + ':00.000Z');
  k['profiles/' + pid + '/chat/y22'] = Object.assign(msg('coach', 'Yday last answer', YDAY + 'T23:30:00.000Z'), { memory: 'YdayMemory summary' }); // 6:30 PM in Indianapolis
  k['profiles/' + pid + '/chat/t1'] = msg('me', 'Today first question', WED + 'T14:00:00.000Z');
  k['profiles/' + pid + '/chat/t2'] = msg('coach', 'Today first answer', WED + 'T14:01:00.000Z');
  k['teamchat/o1'] = Object.assign(msg('me', 'TeamOld message', YDAY + 'T16:00:00.000Z'), { by: 'jacquie' });
  k['teamchat/t1'] = Object.assign(msg('me', 'TeamToday message', WED + 'T15:00:00.000Z'), { by: 'tyson' });
  return k;
}
const withChat = (o, pid) => Object.assign({ tProfile: { tips: 'off' }, jProfile: { tips: 'off' } }, o, { today: kv => chatSeed(pid || 'tyson') });

(async () => {
  const browser = await chromium.launch();
  let ctx, page; const consoleErrors = [];
  const watch = p => { p.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) consoleErrors.push(m.text()); }); p.on('pageerror', e => consoleErrors.push(e.message)); };
  const open = async opts => {
    ({ ctx, page } = await newPage(browser, Object.assign({ time: at(WED) }, opts))); watch(page);
    await page.waitForFunction(() => window.MorningLaps && window.MorningLaps.state.ready);
    await page.clock.fastForward(2500);
    return page;
  };
  const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
  const section = async (tag, fn) => {
    if (only && !only.includes(tag)) return;
    try { await fn(); } catch (e) { if (process.env.ML_STACK) console.log(e.stack); check(tag + ' ran to the end', false, String(e && e.message || e).split('\n')[0]); }
    try { if (ctx) await ctx.close(); } catch (e) { /* already closed */ }
  };
  const idle = () => page.waitForFunction(() => !Object.values(window.MorningLaps.chatBusy).some(Boolean));
  const say = async (text, reply, script) => {
    const n0 = await page.evaluate(([r, s]) => { window.__chatScript = s || []; window.__chatText = r; window.__chatToolOut = null; return (window.__chatAsked || []).length; }, [reply, script || null]);
    await page.fill('#chatText', text); await page.click('#chatSend');
    await page.waitForFunction(n => (window.__chatAsked || []).length > n && !Object.values(window.MorningLaps.chatBusy).some(Boolean), n0);
    // the reply's bubble, not a fixed wait (a loaded machine can take longer than 120 ms to draw it)
    const first = String(reply).split('\n')[0].slice(0, 30);
    await page.waitForFunction(f => Array.from(document.querySelectorAll('#coachChat .cmsg.coach:not(.typing)')).some(e => e.textContent.includes(f)), first, { timeout: 3000 }).catch(() => {}); await page.waitForTimeout(120);
  };
  const lastAsked = () => page.evaluate(() => (window.__chatAsked || []).slice(-1)[0] || null);
  const has = s => page.$(s).then(Boolean);
  const txt = s => page.$eval(s, e => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => '');
  const bubbles = () => page.$$eval('#coachChat .cmsg:not(.typing):not(.hellomsg)', /* version 29: the morning hello is checked in v29 */ e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
  const store = () => page.evaluate(() => JSON.stringify(window.__store));
  const chatDocs = () => page.evaluate(() => JSON.stringify(Object.keys(window.__store).filter(k => /\/chat\/|^teamchat\//.test(k)).sort().map(k => [k, window.__store[k]])));
  // what changed in the account log since the last mark (every key written or removed)
  const mark = () => page.evaluate(() => { window.__base = JSON.parse(JSON.stringify(window.__store)); });
  const changed = () => page.evaluate(() => { const a = window.__base || {}, b = window.__store; return Array.from(new Set(Object.keys(a).concat(Object.keys(b)))).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])).sort(); });
  const writes = () => changed().then(x => x.length);
  // start-up writes (this week's goal snapshot and the like) land first; then mark
  const quiet = async () => { let a = await store(), n = 0; while (n++ < 40) { await page.waitForTimeout(250); const b = await store(); if (b === a) return; a = b; } };
  const trackWrites = async () => { await quiet(); await mark(); };
  const notes = pid => page.evaluate(p => window.MorningLaps.memNotes(p), pid);

  /* --- V: the coach feels like a coach --- */
  await section('V', async () => {
    for (const [pid, other] of [['tyson', 'Jacquie'], ['jacquie', 'Tyson']]) {
      await open({ me: pid, init: 'window.__sampleMode="ok";' + acct(seedDocs(withChat({}, pid))) + STUB });
      await go(page, 'coach'); await page.waitForTimeout(60);
      const note = await txt('#chatNote, .chatpriv');
      check('V ' + pid + ': the note says "Coach is the app\'s AI coach. It logs and changes things for you; tap Undo on any change. Your chat isn\'t shown to ' + other + '." (version 29 wording)', note.includes('Coach is the app\'s AI coach. It logs and changes things for you; tap Undo on any change. Your chat isn\'t shown to ' + other + '.'), note);
      check('V ' + pid + ': no "AI" tag under any reply', !(await has('#coachChat .aitag')) && (await bubbles()).every(b => !/\bAI$/.test(b)), JSON.stringify(await bubbles()));
      // the typing indicator: "Coach is typing" with the dots after it
      await page.evaluate(() => { window.__chatHold = true; window.__chatScript = []; window.__chatText = 'Hi.\nMEMORY: hi'; });
      await page.fill('#chatText', 'Quick one'); await page.click('#chatSend');
      await page.waitForFunction(() => window.__chatRelease && document.getElementById('chatTypingL'), null, { timeout: 3000 }).catch(() => {});
      const typing = await page.evaluate(() => { const l = document.getElementById('chatTypingL'); return l ? { text: l.textContent.replace(/\s+/g, ' ').trim(), dots: !!l.querySelector('.dots'), order: l.firstChild && l.firstChild.nodeType === 3 && /Coach is typing/.test(l.firstChild.textContent) } : null; });
      check('V ' + pid + ': the typing indicator says "Coach is typing" with the dots after it', typing && /^Coach is typing/.test(typing.text) && typing.dots && typing.order, JSON.stringify(typing));
      await page.evaluate(() => window.__chatRelease && window.__chatRelease()); await idle(); await page.waitForTimeout(60);
      const a = await lastAsked();
      check('V ' + pid + ': instructions: no bringing up being an AI unless asked; if asked sincerely, it is the app\'s AI coach; never claims to be human', /do not bring up being an AI unless they ask/.test(a.input) && /sincerely asks whether you are a person, say you are the app's AI coach/.test(a.input) && /Never claim to be human/.test(a.input));
      check('V ' + pid + ': the reply has no AI tag either', !(await has('#coachChat .aitag')));
      if (pid === 'tyson') {
        await page.click('[data-a="coach-seg"][data-v="team"]'); await page.waitForTimeout(80);
        const tn = await txt('#chatNote, .chatpriv');
        check('V Team: the note starts "Coach is the app\'s AI coach." and says a plan for both changes only on Apply (version 29 wording)', /Coach is the app's AI coach\./.test(tn) && /changes only when you tap Apply\./.test(tn), tn);
      }
      await ctx.close();
    }
  });

  /* --- N: the app's numbers, exactly; never "syncing" --- */
  await section('N', async () => {
    // Tyson on the lifting program with a lift goal of 2 and one lift day logged this week (Monday)
    const docs = seedDocs({ tProfile: { tips: 'off', plan: 'program' }, jProfile: { tips: 'off' }, settings: { liftGoal: 2 } });
    const mon = plus(WED, -2), SETS = { squat: { w: 135, reps: [10, 10, 10] }, dbrdl: { w: 40, reps: [12, 12, 12] }, legcurl: { w: 60, reps: [12, 12, 12] } };
    docs.sessions[mon] = { v: 2, date: mon, kind: 'strength', day: 'legs', phase: 3, planned: Object.keys(SETS), plannedBase: Object.keys(SETS), swaps: {}, ex: SETS, qualifies: true, complete: true, treadmill: { minutes: 20, title: '' }, savedAt: mon + 'T12:00:00Z', updatedAt: mon + 'T12:00:00Z' };
    docs.kv['profiles/tyson/food/' + WED] = { v: 1, date: WED, items: [{ id: 'f9', meal: 'b', name: 'Greek yogurt', qty: 1, unit: 'cup', n: [150, 20, 8, 3] }], water: 24 };
    // Version 43: today's logged items are workouts only, so today has a 20 minute walk (the old food day stays, and is never in the context)
    docs.sessions[WED] = { v: 2, date: WED, kind: 'activity', acts: [{ id: 'a-walkeasy-' + WED, a: 'walkeasy', name: 'Easy walk', min: 20, feel: 'good', hurt: false, note: '', mv: true, at: WED + 'T12:00:00Z' }], savedAt: WED + 'T12:00:00Z', updatedAt: WED + 'T12:00:00Z' };
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + acct(docs) + STUB });
    const app = await page.evaluate(() => { const M = window.MorningLaps, s = M.weekScore('tyson'), ws = M.weekStart(M.state.selDate); return { lifts: s.lifts, active: s.active, total: s.total, goal: M.planFor ? null : null }; });
    await go(page, 'coach');
    await say('How\'s my week?', 'You have 1 of 2 lift days in.\nMEMORY: asked about the week');
    const a = await lastAsked(), inp = a.input;
    const line = (inp.match(/Tyson lift days this week:[^\n]*/) || [''])[0];
    check('N with 1 of 2 lifts logged, "How\'s my week?" gets the context number "Tyson lift days this week: 1 of 2"', /Tyson lift days this week: 1 of 2\./.test(inp) && app.lifts === 1, line + ' / app ' + JSON.stringify(app));
    check('N the context has active days done and goal, and each person\'s score as the app has it', new RegExp('Tyson active days this week: ' + app.active + ' of \\d+\\.').test(inp) && new RegExp('Tyson score this week: ' + app.total + ' points\\.').test(inp) && /Jacquie score this week: \d+ points\./.test(inp), (inp.match(/THE APP'S NUMBERS[\s\S]{0,600}/) || [''])[0]);
    // Version 43: today's logged items are the walk; the food and water logged that day are not in the context
    check('N the context has today\'s logged items (food and water in their own chat)', /Tyson logged today: [^\n]*Easy walk 20 min/.test(inp) && !/Greek yogurt|Water 24 oz/.test(inp), (inp.match(/Tyson logged today:[^\n]*/) || [''])[0]);
    check('N the instructions say to use the numbers as written, never "syncing", never a made-up reason', /Use THE APP'S NUMBERS exactly as written/.test(inp) && /Never say anything is syncing or updating, and never make up a reason for a difference/.test(inp));
    const jn = await page.evaluate(() => window.MorningLaps.exactBlock('tyson'));
    check('N Tyson\'s context has only Jacquie\'s score, not her days or her food', !/Jacquie (lift|active) days/.test(jn) && !/Jacquie logged today/.test(jn) && !/JacquieOnly/.test(inp));
    // the Team chat: both people's numbers and workouts, no food
    await page.click('[data-a="coach-seg"][data-v="team"]'); await page.waitForTimeout(80);
    await say('Who is ahead?', 'Close race.\nMEMORY: race');
    const b = (await lastAsked()).input;
    check('N the Team chat has both people\'s numbers, and no food', /Tyson lift days this week: 1 of 2\./.test(b) && /Jacquie active days this week: \d+ of \d+\./.test(b) && !/Greek yogurt/.test(b), (b.match(/THE APP'S NUMBERS[\s\S]{0,500}/) || [''])[0]);
  });

  /* --- F: fresh every day; old messages kept, unchanged --- */
  await section('F', async () => {
    // 11:59 PM in Indianapolis on Wednesday
    await open({ me: 'tyson', time: T(plus(WED, 1) + 'T04:59:00Z'), init: 'window.__sampleMode="ok";' + acct(seedDocs(withChat({}))) + STUB });
    const before = await chatDocs();
    await go(page, 'coach'); await page.waitForTimeout(60);
    let b = await bubbles();
    check('F the Coach tab shows only today\'s messages', b.length === 2 && b[0].includes('Today first question') && !b.some(x => /Yday|OldDay/.test(x)), JSON.stringify(b));
    await go(page, 'train'); await go(page, 'coach'); await page.waitForTimeout(60);
    b = await bubbles();
    check('F leaving the tab and coming back the same day keeps today\'s messages', b.length === 2 && b[1].includes('Today first answer'), JSON.stringify(b));
    check('F no History screen and no New chat button', !(await has('[data-a="chat-history"], [data-a="chat-new"], #chatHistory, #chatNew')) && !/New chat|History/.test(await txt('#coachChat')));
    // midnight passes with the tab open
    await page.clock.fastForward(95000); await page.waitForTimeout(120);
    b = await bubbles();
    check('F at midnight the screen starts fresh', b.length === 0 && (await page.evaluate(() => window.MorningLaps.state.selDate || '')) !== '', JSON.stringify(b));
    check('F the old messages are still in the data, unchanged', (await chatDocs()) === before);
    // the earlier days go into the call: the previous day that had messages (Wednesday: just two), the last summary from before today
    await say('Morning coach', 'Morning.\nMEMORY: new day');
    let inp = (await lastAsked()).input;
    check('F on the new day the call has the previous day that had messages (Wednesday\'s two), not older days', inp.includes('Tyson: Today first question') && inp.includes('Coach: Today first answer') && !inp.includes('Yday line'), (inp.match(/--- EARLIER[\s\S]{0,500}/) || [''])[0]);
    check('F the call has the latest running summary from before today', inp.includes('Your summary from before: YdayMemory summary') && !inp.includes('OldMemory'));
    b = await bubbles();
    check('F the new day shows only the new message and reply', b.length === 2 && b[0].includes('Morning coach'), JSON.stringify(b));
    // the Team chat works the same way
    await page.click('[data-a="coach-seg"][data-v="team"]'); await page.waitForTimeout(80);
    b = await bubbles();
    check('F the Team chat is fresh on the new day too, its old messages kept', b.length === 0 && (await page.evaluate(() => !!window.__store['teamchat/t1'] && !!window.__store['teamchat/o1'])), JSON.stringify(b));
    await ctx.close();
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + acct(seedDocs(withChat({}))) + STUB });
    await go(page, 'coach'); await page.click('[data-a="coach-seg"][data-v="team"]'); await page.waitForTimeout(80);
    b = await bubbles();
    check('F the Team chat shows only today\'s messages', b.length === 1 && b[0].includes('TeamToday') && !b.some(x => x.includes('TeamOld')), JSON.stringify(b));
    await page.click('[data-a="coach-seg"][data-v="me"]'); await page.waitForTimeout(80);
    await say('Next question', 'Sure.\nMEMORY: q');
    const inp2 = (await lastAsked()).input;
    check('F short-term memory: the last 10 messages of the previous day that had messages (Tuesday), not more', ['Yday line 3', 'Yday line 11', 'Yday last answer'].every(x => inp2.includes(x)) && !inp2.includes('Yday line 2') && !inp2.includes('OldDay question'), (inp2.match(/--- EARLIER[\s\S]{0,700}/) || [''])[0]);
    check('F short-term memory: cards applied in the last 7 days, not older ones', /Applied in the last 7 days: [^\n]*AppliedRecent rest on Sunday/.test(inp2) && !inp2.includes('AppliedAncient'));
    check('F today\'s messages are in the TODAY section', /--- TODAY ---[\s\S]*Today first question[\s\S]*Next question/.test(inp2));
  });

  /* --- P: no scrolling to the top --- */
  await section('P', async () => {
    const docs = seedDocs(withChat({}));
    for (let i = 0; i < 16; i++) docs.kv['profiles/tyson/chat/l' + (10 + i)] = msg(i % 2 ? 'coach' : 'me', 'Long day message ' + i + '. Some words to make the bubble a few lines long so the thread is taller than the screen.', WED + 'T15:' + (10 + i) + ':00.000Z');
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + acct(docs) + STUB });
    await trackWrites();
    await go(page, 'coach'); await page.waitForTimeout(150);
    const w0 = await writes();
    // the pinned bar
    const pin = await page.evaluate(() => { const p = document.getElementById('coachPin'), r = p && p.getBoundingClientRect(), nb = document.getElementById('navbar').getBoundingClientRect(); return p ? { text: p.textContent.replace(/\s+/g, ' ').trim(), top: Math.round(r.top), nav: Math.round(nb.bottom), h: Math.round(r.height), pos: getComputedStyle(p).position } : null; });
    check('P the plan is a slim bar pinned under the title: "Today: <plan> · Start"', pin && /^Today/.test(pin.text) && (await has('#coachPinStart')) && pin.pos === 'sticky' && pin.h < 70, JSON.stringify(pin));
    check('P the old "What the coach knows" row and Today card are gone from the page', !(await has('#coachKnowRow, .coachknow-row')) && !(await has('#coachToday')));
    // the chat opens at the newest message
    const atEnd = await page.evaluate(() => Math.abs(document.documentElement.scrollHeight - innerHeight - scrollY) < 200);
    check('P the chat opens scrolled to the newest message', atEnd, String(await page.evaluate(() => [scrollY, document.documentElement.scrollHeight, innerHeight])));
    const pinNow = await page.evaluate(() => { const p = document.getElementById('coachPin').getBoundingClientRect(), nb = document.getElementById('navbar').getBoundingClientRect(); return { top: Math.round(p.top), nav: Math.round(nb.bottom) }; });
    check('P scrolled down, the bar stays pinned right under the title bar', Math.abs(pinNow.top - pinNow.nav) <= 6, JSON.stringify(pinNow));
    // tap: expand; scroll: collapse
    await page.click('#coachPinBtn'); await page.waitForTimeout(60);
    check('P tapping the bar expands the full card', (await has('#coachPin.open #coachToday')) && (await page.$eval('#coachPinBtn', e => e.getAttribute('aria-expanded'))) === 'true');
    await page.mouse.wheel(0, -300); await page.waitForTimeout(150);
    check('P scrolling collapses it again', !(await has('#coachPin.open')) && !(await has('#coachToday')));
    // the title-bar button opens "What the coach knows"
    const kb = await page.evaluate(() => { const b = document.getElementById('coachKnowBtn'), r = b.getBoundingClientRect(), nb = document.getElementById('navbar'), av = document.getElementById('whoBtn').getBoundingClientRect(); return { inNav: nb.contains(b), hidden: b.hidden, w: Math.round(r.width), h: Math.round(r.height), gap: Math.round(av.left - r.right), label: b.getAttribute('aria-label') }; });
    check('P "What the coach knows" is a small button in the title bar, next to the avatar', kb.inNav && !kb.hidden && kb.w >= 44 && kb.h >= 44 && kb.gap >= -2 && kb.gap <= 12 && kb.label === 'What the coach knows', JSON.stringify(kb));
    await page.click('#coachKnowBtn'); await page.waitForSelector('#coachKnow', { timeout: 3000 }).catch(() => {});
    check('P the title-bar button opens "What the coach knows"', await has('#coachKnow'));
    await page.evaluate(() => document.querySelector('[data-a="ov-close"]') && document.querySelector('[data-a="ov-close"]').click()); await page.waitForTimeout(400);
    const wKnow = await writes();
    // tapping the title scrolls to the top of today's chat
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(100);
    await page.click('#navbar h1, #navbar .navtitle, #navbar', { position: { x: 195, y: 24 } }); await page.waitForTimeout(500);
    const top = await page.evaluate(() => { const first = document.querySelector('#coachChat .cmsg'), r = first.getBoundingClientRect(), pin = document.getElementById('coachPin').getBoundingClientRect(); return { first: Math.round(r.top), pinBottom: Math.round(pin.bottom), y: scrollY }; });
    check('P tapping the title bar scrolls to the top of today\'s chat', top.first >= top.pinBottom - 4 && top.first < top.pinBottom + 80, JSON.stringify(top));
    // the down arrow
    const jumpUp = await page.evaluate(() => { const j = document.getElementById('chatJump'); return j && !j.hidden && getComputedStyle(j).display !== 'none'; });
    check('P scrolled up, the round down-arrow button shows', jumpUp);
    // a reply lands while scrolled up: send, scroll up while the coach is typing, then the answer comes
    await page.evaluate(() => { window.__chatHold = true; window.__chatScript = []; window.__chatText = 'Second reply.\nMEMORY: y'; });
    await page.fill('#chatText', 'Ping again'); await page.click('#chatSend');
    await page.waitForFunction(() => !!window.__chatRelease && window.__chatHold);
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150);
    await page.evaluate(() => window.__chatRelease()); await idle(); await page.waitForTimeout(150);
    const dot = await page.evaluate(() => { const j = document.getElementById('chatJump'), d = document.getElementById('chatJumpDot'); return { jump: j && !j.hidden, dot: d && !d.hidden }; });
    check('P a reply that comes in while scrolled up puts a dot on the down arrow', dot.jump && dot.dot, JSON.stringify(dot));
    await page.click('#chatJump'); await page.waitForTimeout(500);
    const after = await page.evaluate(() => ({ end: Math.abs(document.documentElement.scrollHeight - innerHeight - scrollY) < 40, jump: !document.getElementById('chatJump').hidden, dot: !document.getElementById('chatJumpDot').hidden }));
    check('P the down arrow jumps to the newest message and clears the dot', after.end && !after.jump && !after.dot, JSON.stringify(after));
    // Start on the pinned bar
    await page.click('#coachPinStart'); await page.waitForSelector('#wm:not([hidden])', { timeout: 3000 }).catch(() => {});
    check('P Start on the pinned bar opens the workout', await has('#wm:not([hidden])'));
    check('P opening Coach, the bar, its card and "What the coach knows" wrote nothing', w0 === 0 && wKnow === 0, JSON.stringify({ w0, wKnow }));
    await ctx.close();
    // a rest day: the reason instead of Start
    const rd = seedDocs(withChat({}));
    rd.kv['profiles/tyson/plans/' + WED] = { v: 1, date: WED, plan: 'rest', by: 'tyson', at: WED + 'T12:00:00Z' };
    await open({ me: 'tyson', init: acct(rd) + STUB });
    await go(page, 'coach'); await page.waitForTimeout(60);
    const rt = await txt('#coachPin');
    check('P on a rest day the bar shows the rest-day reason and no Start', /^Today\s*Rest: /.test(rt) && !(await has('#coachPinStart')), rt);
  });

  /* --- R: memory notes --- */
  await section('R', async () => {
    const docs = seedDocs(withChat({}));
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + acct(docs) + STUB });
    await trackWrites();
    await go(page, 'coach'); await page.waitForTimeout(300);
    check('R opening Coach writes nothing', (await writes()) === 0, JSON.stringify(await changed()));
    // the tool and its size
    const tl = await page.evaluate(() => { const M = window.MorningLaps, enc = s => new TextEncoder().encode(s).length; return ['tyson', 'team'].map(w => { const list = M.chatTools(w, {}); return { w, names: list.map(t => t.name), max: Math.max.apply(null, list.map(t => enc(t.description))), mem: (list.find(t => t.name === 'remember') || {}).description }; }); });
    check('R one tool, remember({add, update, remove}), in the person\'s own chat only (not the Team chat)', tl[0].names.filter(n => n === 'remember').length === 1 && !tl[1].names.includes('remember'), JSON.stringify(tl.map(x => x.names)));
    check('R every tool description is under 1 KB (largest ' + Math.max(tl[0].max, tl[1].max) + ' bytes; remember ' + Buffer.byteLength(tl[0].mem || '') + ')', tl.every(x => x.max < 1024));
    // "I hate lunges" saves a note; "Memory updated" under the reply
    await mark();
    await say('I hate lunges', 'Got it, no lunges. I will swap them for split squats or step-ups.\nMEMORY: hates lunges', [{ tool: 'remember', args: { add: ['Doesn\'t like lunges'] } }]);
    let n = await notes('tyson');
    check('R "I hate lunges" saves a note', n.length === 1 && n[0].text === 'Doesn\'t like lunges', JSON.stringify(n));
    check('R a "Memory updated" tag shows under that reply', await has('#coachChat .cmsg.coach:last-of-type ~ .memtag, #coachChat .memtag[data-a="mem-show"]'));
    const wr = await changed();
    check('R the save is part of the send (the profile and the reply, no card or question)', wr.includes('profiles/tyson') && wr.some(k => /^profiles\/tyson\/chat\//.test(k)) && !(await has('#coachChat .ccard [data-a="chat-apply"]')), JSON.stringify(wr));
    // the notes go into the next call, and win over the log
    await say('What should I do today?', 'Full body, no lunges.\nMEMORY: plan', []);
    let a = (await lastAsked()).input;
    check('R the notes are in the context, and they win over what was learned from the log', a.includes('MEMORY NOTES') && a.includes('Doesn\'t like lunges') && /win over anything learned from the log/.test(a));
    // tap the tag: what changed, with Undo
    await page.click('#coachChat .memtag[data-a="mem-show"]'); await page.waitForSelector('#memChg', { timeout: 3000 });
    check('R tapping "Memory updated" shows what changed', /Saved: Doesn't like lunges/.test(await txt('#memOps')));
    await page.click('#memUndo'); await page.waitForSelector('#coachChat .memtag.undone', { timeout: 4000 }).catch(() => {});
    n = await notes('tyson');
    check('R Undo removes it, and the tag says the change was undone', n.length === 0 && /Memory change undone/.test(await txt('#coachChat')), JSON.stringify(n));
    // the knee: saved, then updated when it changes (no duplicate)
    await say('My left knee has been sore since Monday', 'Noted. Easy on the knee: leg press light, no jumps.\nMEMORY: knee', [{ tool: 'remember', args: { add: ['Left knee sore since Dec 7'] } }]);
    n = await notes('tyson'); const knee = n.find(x => /knee/i.test(x.text));
    await say('My knee\'s fine now', 'Great news. Back to normal legs.\nMEMORY: knee fine', [{ tool: 'remember', args: { remove: [knee ? knee.id : 'x'] } }]);
    n = await notes('tyson');
    check('R "My knee\'s fine now" removes the knee note (no new note added)', knee && !n.some(x => /knee/i.test(x.text)) && n.length === 0, JSON.stringify(n));
    await say('My right shoulder aches when I press', 'Ok.\nMEMORY: s', [{ tool: 'remember', args: { add: ['Right shoulder aches on presses'] } }]);
    n = await notes('tyson'); const sh = n.find(x => /shoulder/.test(x.text));
    await say('Shoulder is better but still a little tight', 'Ok.\nMEMORY: s2', [{ tool: 'remember', args: { update: [{ id: sh.id, text: 'Right shoulder a little tight on presses' }] } }]);
    n = await notes('tyson');
    check('R a change updates the old note in place: same id, new text, one note', n.length === 1 && n[0].id === sh.id && /a little tight/.test(n[0].text), JSON.stringify(n));
    await say('Also my right shoulder is a little tight on presses', 'Ok.\nMEMORY: s3', [{ tool: 'remember', args: { add: ['Right shoulder a little tight on presses.'] } }]);
    n = await notes('tyson');
    check('R saying the same thing again adds no duplicate', n.length === 1, JSON.stringify(n));
    // one-off chatter: no tool call, nothing saved, no tag
    const tags0 = await page.$$eval('#coachChat .memtag', e => e.length); await mark();
    await say('lol long day', 'Long days happen. Water and an early night.\nMEMORY: chatter', []);
    const wr2 = await changed();
    check('R one-off chatter saves nothing and shows no tag', (await notes('tyson')).length === 1 && !wr2.includes('profiles/tyson') && (await page.$$eval('#coachChat .memtag', e => e.length)) === tags0, JSON.stringify(wr2));
    // a note about the partner is refused
    await say('Jacquie hates burpees', 'Ha.\nMEMORY: p', [{ tool: 'remember', args: { add: ['Jacquie hates burpees'] } }]);
    check('R a note about the partner is refused', !(await notes('tyson')).some(x => /Jacquie/.test(x.text)) && /only about Tyson/.test(JSON.stringify(await page.evaluate(() => window.__chatToolOut))), JSON.stringify(await page.evaluate(() => window.__chatToolOut)));
    // the Team chat: no tool, nothing saved
    await page.click('[data-a="coach-seg"][data-v="team"]'); await page.waitForTimeout(80);
    await mark();
    await say('I hate burpees', 'Noted.\nMEMORY: t', [{ tool: 'remember', args: { add: ['Hates burpees'] } }]);
    const tAsk = await lastAsked();
    check('R Team chat messages save nothing (the tool is not offered there)', !tAsk.tools.includes('remember') && !(await notes('tyson')).some(x => /burpees/i.test(x.text)) && !(await changed()).includes('profiles/tyson'), JSON.stringify(tAsk.tools));
    check('R the Team chat\'s context never has the notes', !tAsk.input.includes('MEMORY NOTES') && !tAsk.input.includes('shoulder a little tight'));
    // the partner's context never contains them
    const jx = await page.evaluate(() => { const M = window.MorningLaps; return M.chatPrompt('jacquie', M.chatMsgs('jacquie')); });
    check('R the partner\'s context never contains them', !/shoulder a little tight|MEMORY NOTES \(what Tyson/.test(JSON.stringify(jx)));
    await page.click('[data-a="coach-seg"][data-v="me"]'); await page.waitForTimeout(80);
    // the Memory section: newest first, edit, delete, clear all with a confirm
    await say('I lift after work on Wednesdays', 'Ok.\nMEMORY: w', [{ tool: 'remember', args: { add: ['Lifts after work on Wednesdays'] } }]);
    await page.clock.fastForward(60000);
    await say('I don\'t eat pork', 'Ok.\nMEMORY: f', [{ tool: 'remember', args: { add: ['Doesn\'t eat pork'] } }]);
    await page.click('#coachKnowBtn'); await page.waitForSelector('#memList');
    let rows = await page.$$eval('#memList .memrow .memtext', e => e.map(x => x.textContent));
    check('R "What the coach knows" has a Memory section listing every note, newest first', rows.length === 3 && rows[0] === 'Doesn\'t eat pork', JSON.stringify(rows));
    const mid = await page.$eval('#memList .memrow', e => e.dataset.id);
    await page.click('#memList .memrow [data-a="mem-edit"]'); await page.fill('#memEd', 'Doesn\'t eat pork or bacon'); await page.click('[data-a="mem-save"]'); await page.waitForTimeout(120);
    check('R a note can be edited', (await notes('tyson')).find(x => x.id === mid).text === 'Doesn\'t eat pork or bacon');
    await page.click('#memList .memrow:last-child [data-a="mem-del"]'); await page.waitForTimeout(120);
    check('R a note can be deleted', (await notes('tyson')).length === 2);
    await page.click('#memClear'); await page.waitForTimeout(60);
    check('R "Clear all" asks for a confirm first (nothing cleared yet)', (await has('#memClearAsk')) && (await notes('tyson')).length === 2);
    await page.click('#memClearYes'); await page.waitForTimeout(120);
    check('R confirming clears every note', (await notes('tyson')).length === 0 && (await has('#memEmpty')));
    await ctx.close();
    // the 60-note cap: the most alike notes merge
    const cap = seedDocs(withChat({}));
    const many = Array.from({ length: 60 }, (_, i) => ({ id: 'n' + (100 + i), text: i === 7 ? 'Likes rowing machine workouts' : 'Unique note number ' + i + ' word' + i + 'x', at: '2026-11-' + String(1 + (i % 28)).padStart(2, '0') + 'T12:00:00.000Z' }));
    many.forEach(x => { x.up = x.at; });
    cap.kv['profiles/tyson'].coachMem = { v: 1, notes: many };
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + acct(cap) + STUB });
    await go(page, 'coach');
    await say('I like rowing machine intervals', 'Ok.\nMEMORY: row', [{ tool: 'remember', args: { add: ['Likes rowing machine intervals'] } }]);
    n = await notes('tyson');
    const row = n.filter(x => /rowing/.test(x.text));
    check('R at the 60-note cap, similar notes merge (still 60, the rowing notes became one)', n.length === 60 && row.length === 1 && /workouts/.test(row[0].text) && /intervals/.test(row[0].text) && row[0].id === 'n107', JSON.stringify(row));
    check('R the merge shows as a memory change with Undo', await has('#coachChat .memtag[data-a="mem-show"]'));
    await page.click('#coachChat .memtag[data-a="mem-show"]'); await page.waitForSelector('#memChg');
    check('R the change sheet names the merge', /Merged: /.test(await txt('#memOps')), await txt('#memOps'));
    await page.click('#memUndo'); await page.waitForSelector('#coachChat .memtag.undone', { timeout: 4000 }).catch(() => {});
    n = await notes('tyson');
    check('R Undo of a merge puts both notes back as they were and drops the new one', n.length === 60 && n.find(x => x.id === 'n107').text === 'Likes rowing machine workouts' && !n.some(x => /intervals/.test(x.text)), JSON.stringify(n.filter(x => /rowing/.test(x.text))));
    await ctx.close();
    // the partner never sees them: Jacquie's own chat, the notes behind Tyson's profile
    const jd = seedDocs(withChat({}, 'jacquie'));
    jd.kv['profiles/tyson'].coachMem = { v: 1, notes: [{ id: 'mx', text: 'TysonSecret note about his knee', at: '2026-12-01T12:00:00.000Z', up: '2026-12-01T12:00:00.000Z' }] };
    await open({ me: 'jacquie', init: 'window.__sampleMode="ok";' + acct(jd) + STUB });
    await go(page, 'coach');
    await say('Plan for today?', 'Chair yoga.\nMEMORY: j', []);
    a = (await lastAsked()).input;
    check('R Jacquie\'s context never contains Tyson\'s notes', !a.includes('TysonSecret') && a.includes('MEMORY NOTES (what Jacquie told you'));
    await page.click('#coachKnowBtn'); await page.waitForSelector('#coachKnow');
    check('R Jacquie\'s "What the coach knows" never shows Tyson\'s notes', !(await txt('#coachKnow')).includes('TysonSecret'));
    const tipTxt = await page.evaluate(() => { const M = window.MorningLaps; try { return JSON.stringify(M.tipBest ? M.tipBest('jacquie') : null); } catch (e) { return ''; } });
    check('R tips never carry the notes', !tipTxt.includes('TysonSecret'));
  });

  console.log('console errors:', consoleErrors.length ? consoleErrors.slice(0, 5) : 'none');
  check('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  await browser.close();
  process.exit(finish('v28') ? 1 : 0);
})();
