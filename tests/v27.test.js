// Version 27 checks: the coach answers after midnight and says why when it can't (M, D, T), and the tab bar steps out
// of the way of the keyboard (K). The seed is the version 26 suite's own.
// Run: node tests/v27.test.js   (ML_ONLY=K runs just that section)
const fs = require('fs');
const { chromium, check, retired, T, newPage, go, finish, fakeDb, capStub } = require('./helpers');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, local, STUB, WED, at } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, STUB, WED, at, plus };')(T, fakeDb, capStub);

// a long thread, so "the newest message stays in view" means something (version 28: dated today, since the chat shows only today)
const THREAD = pid => '(function(){var k=JSON.parse(localStorage.getItem("ml.kv")||"{}");for(var i=0;i<14;i++){k["profiles/' + pid + '/chat/t"+(10+i)]={v:1,role:i%2?"coach":"me",text:(i%2?"Coach answer number "+i+". ":"Question number "+i+". ")+"Some words to make the bubble a few lines long so the thread is taller than the screen.",at:"2026-12-09T1"+(i%10)+":00:00.000Z"};}localStorage.setItem("ml.kv",JSON.stringify(k));})();';
const VV = '(function(){var vv={offsetTop:0,height:innerHeight,width:innerWidth,l:{},addEventListener:function(t,f){(this.l[t]=this.l[t]||[]).push(f);},removeEventListener:function(){}};window.__vv=vv;try{Object.defineProperty(window,"visualViewport",{configurable:true,get:function(){return vv;}});}catch(e){}})();';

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
  const coachMsgs = () => page.$$eval('#coachChat .cmsg.coach:not(.typing)', e => e.length);
  const idle = () => page.waitForFunction(() => !Object.values(window.MorningLaps.chatBusy).some(Boolean));
  const say = async (text, prep) => { if (prep) await page.evaluate(prep); await page.fill('#chatText', text); await page.click('#chatSend'); };
  const lastAsked = () => page.evaluate(() => (window.__chatAsked || []).slice(-1)[0] || null);
  const has = s => page.$(s).then(Boolean);
  const txt = s => page.$eval(s, e => e.textContent).catch(() => '');

  /* --- M: a message sent after midnight works (the morning Tyson's failed), and why it failed --- */
  await section('M', async () => {
    const times = [['Wed Dec 2, 6:12 a.m. (the failed message)', '2026-12-02T11:12:00Z'], ['Wed Dec 9, 12:30 a.m.', '2026-12-09T05:30:00Z'], ['Mon Dec 7, 12:20 a.m. (the week closes)', '2026-12-07T05:20:00Z'], ['Tue Dec 8, 11:58 p.m.', '2026-12-09T04:58:00Z']];
    for (const [label, time] of times) for (const pid of ['tyson', 'jacquie']) {
      await open({ me: pid, time: T(time), init: 'window.__sampleMode="ok";' + local(seedDocs({ tProfile: { tips: 'off' }, jProfile: { tips: 'off' } })) + STUB });
      await go(page, 'coach'); const n0 = await coachMsgs();
      await say('I\'m going to leave around 7am today', () => { window.__chatScript = []; window.__chatText = 'Sounds good. Leave at 7 and you are lifting by 7:20.\nMEMORY: leaving at 7'; window.__chatToolOut = null; });
      await idle(); await page.waitForTimeout(80);
      const a = await lastAsked();
      // Version 43: the coach has no food tools, so find_food is not in the list any more
      check('M ' + label + ', ' + pid + ': the coach answers (no "couldn\'t answer"), with every tool sent and none refused', (await coachMsgs()) === n0 + 1 && !(await has('#chatFail')) && !(await page.evaluate(() => (window.__chatRejected || []).length)) && a && a.tools.includes('log_it') && !a.tools.includes('find_food') /* version 29: log_it */, JSON.stringify({ n: await coachMsgs(), n0, tools: a && a.tools, rej: await page.evaluate(() => window.__chatRejected || null) }));
      if (pid === 'tyson' && time === '2026-12-02T11:12:00Z') check('M the context has the time: "Wednesday, December 2, 2026, 6:12 AM in Indianapolis"', /Right now it is Wednesday, December 2, 2026, 6:12\s?AM in Indianapolis/.test(a.input), (a.input.match(/Right now[^\n]*/) || [''])[0]);
      if (pid === 'tyson' && time === '2026-12-09T05:30:00Z') {
        check('M after midnight the time line says 12:30 AM on the new day', /Right now it is Wednesday, December 9, 2026, 12:30\s?AM in Indianapolis/.test(a.input), (a.input.match(/Right now[^\n]*/) || [''])[0]);
        await page.click('[data-a="coach-seg"][data-v="team"]'); await page.waitForTimeout(80);
        await say('Who is ahead?', () => { window.__chatScript = []; window.__chatText = 'Tied for now.\nMEMORY: tie'; window.__chatToolOut = null; });
        await idle(); const b = await lastAsked();
        check('T the Team chat\'s context has the time too', /Right now it is Wednesday, December 9, 2026, 12:30\s?AM in Indianapolis/.test(b.input) && !(await has('#chatFail')));
      }
      await ctx.close();
    }
    // every tool list the app can send fits the contract (name, description at most 1 KB, schema an object of at most 4 KB, no more than the view allows)
    for (const pid of ['tyson', 'jacquie']) {
      await open({ me: pid, init: local(seedDocs({ tProfile: { tips: 'off' }, jProfile: { tips: 'off' } })) + STUB });
      const r = await page.evaluate(p => ['me', 'team'].map(w => { const list = window.MorningLaps.chatTools(w === 'me' ? p : 'team', []), c = window.MorningLaps.toolsCheck(list, 16), enc = s => new TextEncoder().encode(s).length; return { w, n: list.length, dropped: c.dropped, maxDesc: Math.max.apply(null, list.map(t => enc(t.description))), maxSchema: Math.max.apply(null, list.map(t => enc(JSON.stringify(t.inputSchema || {})))) }; }), pid);
      check('M ' + pid + ': every tool fits the limits (largest description ' + Math.max(r[0].maxDesc, r[1].maxDesc) + ' bytes of 1024, largest schema ' + Math.max(r[0].maxSchema, r[1].maxSchema) + ' of 4096)', r.every(x => !x.dropped.length && x.maxDesc <= 1024 && x.maxSchema <= 4096), JSON.stringify(r));
      await ctx.close();
    }
  });

  /* --- D: Details, and one retry --- */
  await section('D', async () => {
    await open({ me: 'tyson', init: 'window.__sampleMode="ok";' + local(seedDocs({ tProfile: { tips: 'off' } })) + STUB });
    await go(page, 'coach');
    // a dropped connection: tried again once, three seconds later, and the answer comes
    let n0 = await coachMsgs();
    await say('Hi coach', () => { window.__upstreamFails = 1; window.__chatCalls = 0; window.__chatCallAt = []; window.__chatScript = []; window.__chatText = 'Morning.\nMEMORY: hi'; window.__chatToolOut = null; });
    await page.waitForFunction(() => window.__chatCalls === 1);
    await page.waitForTimeout(60);
    const mid = { calls: await page.evaluate(() => window.__chatCalls), live: await txt('#chatLive'), fail: await has('#chatFail') };
    await page.clock.fastForward(2900); await page.waitForTimeout(60);
    const early = await page.evaluate(() => window.__chatCalls);
    await page.clock.fastForward(200); await idle(); await page.waitForTimeout(60);
    const gap = await page.evaluate(() => window.__chatCallAt[1] - window.__chatCallAt[0]);
    check('D1 upstream_error: "Trying again" shows, and the one retry goes 3 seconds later', mid.calls === 1 && /Trying again/.test(mid.live) && !mid.fail && gap >= 3000 && gap < 3600, JSON.stringify({ mid, early, gap }));
    check('D1 the retry answers and nothing failed', (await coachMsgs()) === n0 + 1 && !(await has('#chatFail')) && (await page.evaluate(() => window.__chatCalls)) === 2);
    // dropped twice: one retry only, then the note with Details
    n0 = await coachMsgs();
    await say('Hi again', () => { window.__upstreamFails = 2; window.__chatCalls = 0; window.__chatScript = []; window.__chatToolOut = null; });
    await page.waitForFunction(() => window.__chatCalls === 1); await page.clock.fastForward(3100); await idle(); await page.waitForTimeout(60);
    await page.clock.fastForward(20000); await page.waitForTimeout(60);
    const why2 = await txt('#chatFail #chatWhy');
    check('D2 dropped twice: one retry, never a loop, then "couldn\'t answer" with Details', (await page.evaluate(() => window.__chatCalls)) === 2 && (await coachMsgs()) === n0 && /Details: the connection dropped or the service timed out \(upstream_error\)\. Tried again once\./.test(why2), JSON.stringify({ calls: await page.evaluate(() => window.__chatCalls), why2 }));
    // rate limited: Details, no retry
    await say('One more', () => { window.__upstreamFails = 0; window.__sampleMode = 'rate'; window.__chatCalls = 0; window.__chatAsked = []; });
    await idle(); await page.clock.fastForward(10000); await page.waitForTimeout(60);
    check('D3 rate limited: "Try again in a minute" with Details, and nothing retried', /rate limited.*\(rate_limited\)/.test(await txt('#chatBusyNote #chatWhy')) && (await page.evaluate(() => window.__chatAsked.length)) === 1, await txt('#chatBusyNote'));
    // a tool the service refuses (the stub made stricter than the page's own check): the whole call fails, and Details names it
    await say('What did I eat?', () => { window.__sampleMode = 'ok'; window.__toolDescMax = 200; window.__chatRejected = []; });
    await idle(); await page.waitForTimeout(60);
    const why4 = await txt('#chatFail #chatWhy');
    check('D4 a broken tool definition shows Details (the service\'s reason and the tool) instead of failing silently', /\(invalid_request\): tools\[\w+\]: description over 200 bytes/.test(why4) /* version 29: the first long one is swap_exercise */, why4);
    // the page's own check leaves out a tool that would sink the call, and says so under the reply
    const g = await page.evaluate(() => { const M = window.MorningLaps, ok = { name: 'a', description: 'fine', inputSchema: { type: 'object', properties: {} }, execute: () => 1 };
      const c1 = M.toolsCheck([ok, Object.assign({}, ok, { name: 'big', description: 'x'.repeat(2645) }), Object.assign({}, ok, { name: 'sch', inputSchema: { type: 'object', properties: { p: { description: 'y'.repeat(4200) } } } }), Object.assign({}, ok, { name: 'bad name' }), ok], 0);
      const c2 = M.toolsCheck([ok, Object.assign({}, ok, { name: 'b' }), Object.assign({}, ok, { name: 'c' })], 2);
      return { k1: c1.ok.map(t => t.name), d1: c1.dropped.map(d => d.name + ':' + d.why), k2: c2.ok.map(t => t.name), d2: c2.dropped.map(d => d.name + ':' + d.why) }; });
    check('D5 the page leaves out a tool over a limit (2,645-byte description, 4 KB schema, bad or repeated name, over the count)', g.k1.join() === 'a' && g.d1.length === 4 && /big:a description over 1 KB/.test(g.d1.join()) && /sch:an input schema over 4 KB/.test(g.d1.join()) && g.k2.join() === 'a,b' && /c:over the limit of 2 tools/.test(g.d2.join()), JSON.stringify(g));
    // a tool that breaks while it runs: the reply still comes, with Details under it
    await page.evaluate(() => { window.__toolDescMax = 0; });
    n0 = await coachMsgs();
    // Version 43: find_food is gone, so the lookup that breaks is get_day (its date throws)
    await say('What did I do Monday?', () => { window.__chatScript = [{ tool: 'get_day', get args() { return { get date() { throw new TypeError('boom'); } }; } }]; window.__chatText = 'I could not look that up.\nMEMORY: monday'; window.__chatToolOut = null; });
    await idle(); await page.waitForTimeout(60);
    check('D6 a tool error shows Details under the reply ("a lookup broke: find_food: TypeError: boom")', (await coachMsgs()) === n0 + 1 && /Details: a lookup broke: get_day: TypeError: boom/.test(await txt('#chatToolNote')) && !(await has('#chatFail')), await txt('#chatToolNote'));
    // an ordinary "no such day" answer is not a broken tool
    await say('What did I log on zzz?', () => { window.__chatScript = [{ tool: 'get_day', args: { date: 'zzz' } }]; window.__chatText = 'Which day?\nMEMORY: day'; window.__chatToolOut = null; });
    await idle(); await page.waitForTimeout(60);
    check('D7 a tool\'s ordinary "use a date" answer shows no Details, and the last Details is gone', !(await has('#chatToolNote')) && /Use YYYY-MM-DD/.test(JSON.stringify(await page.evaluate(() => window.__chatToolOut))));
  });

  /* --- K: the keyboard --- */
  // two ways a phone makes room for the keyboard: the whole frame gets shorter (the Claude app), or the visual viewport
  // does and the frame keeps its height (Safari)
  const KB = 336, H = 844;
  const geo = () => page.evaluate(() => {
    const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), shown: getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' }; };
    const msgs = document.querySelectorAll('#coachChat .cmsg'), last = msgs.length ? msgs[msgs.length - 1].getBoundingClientRect() : null;
    return { kbd: document.documentElement.classList.contains('kbd'), tabs: r('#tabs'), tabsDisplay: getComputedStyle(document.getElementById('tabs')).display, comp: r('.composer .chatin') || r('.composer'), ov: r('#ov .sheet') || r('#ov'), last: last ? { top: Math.round(last.top), bottom: Math.round(last.bottom) } : null, ih: innerHeight, lift: window.MorningLaps.dock.lift, liftVar: document.documentElement.style.getPropertyValue('--lift'), atEnd: scrollY + innerHeight >= document.documentElement.scrollHeight - 2 };
  });
  await section('K', async () => {
    for (const model of ['frame', 'viewport']) {
      await open({ me: 'tyson', init: (model === 'viewport' ? VV : '') + 'window.__sampleMode="ok";' + local(seedDocs({ tProfile: { tips: 'off' } })) + THREAD('tyson') + STUB });
      const keyboard = async up => {
        if (model === 'frame') await page.setViewportSize({ width: 390, height: up ? H - KB : H });
        else await page.evaluate(([u, kb]) => { window.__vv.height = u ? innerHeight - kb : innerHeight; (window.__vv.l.resize || []).forEach(f => f()); }, [up, KB]);
        await page.waitForTimeout(80); await page.clock.fastForward(700); await page.waitForTimeout(80);
      };
      const edge = H - KB; // where the keyboard starts, from the top of the screen
      await go(page, 'coach'); await page.evaluate(() => scrollTo(0, 0));
      const g0 = await geo();
      await page.focus('#chatText'); await keyboard(true);
      const g1 = await geo();
      check('K ' + model + ': with the composer focused the tab bar is gone (display: none)', g1.kbd && g1.tabsDisplay === 'none', JSON.stringify(g1));
      check('K ' + model + ': the composer sits right on top of the keyboard', g1.comp && Math.abs(g1.comp.bottom - (edge - 6)) <= 8, 'composer bottom ' + (g1.comp && g1.comp.bottom) + ', keyboard edge ' + edge);
      check('K ' + model + ': the newest message is in view just above the composer', g1.last && g1.last.bottom <= g1.comp.top && g1.last.bottom > g1.comp.top - 160 && g1.last.top >= 0 && g1.atEnd, JSON.stringify({ last: g1.last, comp: g1.comp }));
      if (model === 'viewport') check('K viewport: the bar\'s own lift was left alone while typing (no math with a field focused)', g1.lift === g0.lift && g1.liftVar === g0.liftVar, JSON.stringify({ before: [g0.lift, g0.liftVar], during: [g1.lift, g1.liftVar] }));
      { // a tap on a button just above the text box, while typing: the bar and composer come back only once the finger lifts,
        // so the tap lands on the button (it used to land on the composer, which had moved up under the finger)
        const before = await page.evaluate(() => { const b = document.createElement('button'); b.type = 'button'; b.id = 'kTap'; b.textContent = 'Tap'; b.onclick = () => { window.__kTap = (window.__kTap || 0) + 1; }; document.getElementById('coachChat').appendChild(b); scrollTo(0, 1e6); const r = b.getBoundingClientRect(), c = document.querySelector('.composer').getBoundingClientRect(); return { b: Math.round(r.bottom), c: Math.round(c.top) }; });
        await page.click('#kTap'); await page.waitForTimeout(80);
        check('K ' + model + ': a button tapped while typing gets the tap', await page.evaluate(() => window.__kTap === 1), JSON.stringify(before));
        await page.evaluate(() => document.getElementById('kTap').remove());
        await page.focus('#chatText'); await page.waitForTimeout(60);
      }
      await page.evaluate(() => document.activeElement.blur()); await keyboard(false); await page.clock.fastForward(2100); await page.waitForTimeout(80);
      const g2 = await geo();
      check('K ' + model + ': after the keyboard closes the tab bar is back in place', !g2.kbd && g2.tabs.shown && g2.tabsDisplay !== 'none' && g2.tabs.bottom === g0.tabs.bottom && g2.tabs.bottom === H - 12, JSON.stringify({ g0: g0.tabs, g2: g2.tabs }));
      // a full-height sheet with a search field (Version 43: the food search is gone with Fuel, so Something else's
      // activity search, the same kind of tall sheet with a search box on top, keeps the check)
      await go(page, 'train'); await page.click('#addBtn'); await page.click('#addMore'); await page.waitForSelector('#moreQ');
      await page.focus('#moreQ'); await keyboard(true);
      const f1 = await geo();
      check('K ' + model + ': with the food search focused the tab bar is gone and the sheet ends at the keyboard', f1.kbd && f1.tabsDisplay === 'none' && f1.ov && Math.abs(f1.ov.bottom - edge) <= 2, JSON.stringify({ kbd: f1.kbd, d: f1.tabsDisplay, ov: f1.ov, edge }));
      await page.evaluate(() => document.activeElement.blur()); await keyboard(false); await page.clock.fastForward(2100);
      await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.clock.fastForward(500);
      const f2 = await geo();
      check('K ' + model + ': after the search the tab bar comes back in place', !f2.kbd && f2.tabsDisplay !== 'none' && f2.tabs.shown && f2.tabs.bottom === H - 12, JSON.stringify(f2.tabs));
      if (model === 'frame') {
        // a picker brings no keyboard: the bar stays
        await page.evaluate(() => { const i = document.createElement('input'); i.type = 'date'; i.id = 'kbDate'; document.getElementById('main').prepend(i); i.focus(); }); await page.waitForTimeout(80);
        check('K a date picker (no keyboard) leaves the tab bar where it is', !(await page.evaluate(() => document.documentElement.classList.contains('kbd'))) && (await geo()).tabsDisplay !== 'none');
        await page.evaluate(() => { const i = document.getElementById('kbDate'); i.blur(); i.remove(); });
        // moving from one field to another keeps the bar hidden the whole way
        await go(page, 'coach'); await page.focus('#chatText'); await page.waitForTimeout(50);
        await page.evaluate(() => { window.__flick = []; const o = new MutationObserver(() => window.__flick.push(document.documentElement.classList.contains('kbd'))); o.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); window.__flickO = o; const i = document.createElement('input'); i.type = 'text'; i.id = 'kbOther'; document.getElementById('main').prepend(i); i.focus(); });
        await page.clock.fastForward(100); await page.waitForTimeout(80);
        const flick = await page.evaluate(() => { window.__flickO.disconnect(); document.getElementById('kbOther').remove(); return window.__flick; });
        check('K focus moving from the composer to another field never shows the bar in between', !flick.includes(false), JSON.stringify(flick));
      }
      await ctx.close();
    }
  });

  check('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  await browser.close();
  process.exit(finish('version 27 checks') ? 1 : 0);
})();
