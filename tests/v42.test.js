// Version 42 checks: the rest timer is the small pill by default, and this person's machine photo sits next to the
// how-to figure in the live workout, with Add photo (the camera) mid-workout.
// Runs in WebKit as an iPhone 15 (Playwright's device profile: touch, real taps) and in Chromium (390 x 844, touch),
// with fakeDb handing back deep-frozen data (helpers.js, version 38) and the assets ability stubbed (helpers.js).
//   S  Me > Workout: "Rest timer: Small pill / Full screen"; a profile saved before this version has no setting and
//      gets Small pill; "After an exercise's last set" only shows with Full screen (the pill always moves on)
//   A  Log Set: the pill on the exercise screen, never the full rest screen; the next set is selected with its weight
//      and reps filled in; −15, +15 and × (ends the rest, like Skip); a rest that runs out: the green "Go · Rest done"
//      pill, the end buzz (haptics), then "Rest done … ago"; the last set of a lift moves to the next lift with the pill
//      running; a reload mid-rest brings the pill back with the right time; the pill never overlaps Log Set, the set
//      circles or the weight and reps controls
//   T  a swap, then Log Set while "Swapped to …  Undo" still shows: the message sits under the pill, never on its
//      −15, +15 or ×, and both can be tapped (found by the tap auditor)
//   F  Full screen (picked in Me > Workout): Log Set opens today's full rest screen (Next up, the ring, −15 / +15 /
//      Skip, Start Now), and a reload mid-rest brings that screen back
//   P  a stored photo: the figure and the photo as two even tiles side by side, My settings under the photo, tap for
//      full screen with Replace and ×, no Delete in live mode; Replace stores the new photo and deletes the old one
//   U  no photo: "Add photo" (the camera, capture="environment") during a rest: "Saving…" while it uploads, the rest
//      keeps counting and the workout keeps working; the photo shows in the live screen and in the Exercise Guide card,
//      and its id is saved to that person's gear for that exercise only
//   J  Jacquie's live screen does not show Tyson's photo; a swap shows the new exercise's photo state
//   N  no assets ability: no Add photo tile, the figure alone as before, no error
//   E  an upload that fails: "Couldn't save the photo. Try again later." and the workout keeps working
//   K  (Tyson, Dec 18) Log Set with the pill on: Log Set, the set circles and the steppers stay the same buttons when a
//      set is logged, while the pill counts down (only its time changes), when it runs out, on −15 and on a stepper,
//      and Log Set stays where it is on the screen (the screen scrolls by the pill that comes in above it), with the
//      pill in view at its top; coming back from another app and
//      other draws still draw the live screen new (Version 37); a photo that cannot be loaded still says so after Log
//      Set; a coach tip after Log Set sits under the pill, not over −15, +15 and ×
//   H  "How to" with the pill on: the screen moves up just far enough that the weight and reps controls sit under the
//      pill and its band, never under them (the reveal used to put them at the very top, behind the pill)
//   G  (Tyson, Dec 19) only the running pill and the green Go stick to the top: "Rest done … ago" stays in its place
//      and scrolls away, so the lift's name shows again at Log Set; Log Set stays where it is on the screen when Go
//      turns into "Rest done … ago" and when that goes after 15 minutes; How to with "Rest done … ago" puts the weight
//      and reps controls at the top (no room left for a pill that is not there)
//   V  (Tyson, Dec 18) the preview sheet is drawn again only when what it shows changed: a save elsewhere leaves Start
//      Workout the same button (the v39 smoke test's tap), a change to the plan is drawn
//   L  (found adding the stair stepper) type the minutes, then one real tap on Log while the field still has focus: the
//      cardio sheet (Add > Cardio) and an activity's sheet (Add > Something else) both save and close; before the fix,
//      leaving the field rewrote Log's text during the tap and WebKit dropped it (Log did nothing until tapped again)
// Run: node tests/v42.test.js   (ML_ONLY=A,P; ML_BROWSER=webkit or chromium)
const fs = require('fs');
const { chromium, check, T, newPage, go, finish, fakeDb, capStub } = require('./helpers');
const { webkit } = require('playwright');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, acct, STUB, WED, at } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, acct, STUB, WED, at, plus };')(T, fakeDb, capStub);
const UID = 'u-v42', DRAFTS = 'data/users/' + UID + '/drafts';
const WK = ['shoulderpress', 'chestpress', 'seatedrow', 'cablelat', 'facepull', 'cablecurl', 'pushdown', 'latpull'];
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const PH0 = 'ph0000000001', JPH = 'jph000000001';
const plan = () => ({ date: WED, plan: 'lift', v: 1, workout: WK.map(key => ({ key, reps: null, sets: null, w: null })) });
// the account: Tyson (and Jacquie, when asked) on the program with today's lift planned
const docs = o => seedDocs({ tProfile: Object.assign({ tips: 'off', plan: 'program' }, o.t), jProfile: Object.assign({ tips: 'off' }, o.j), settings: { goal: 4, liftGoal: 2, split: 'full', startDate: '2026-11-03' },
  today: () => Object.assign({ ['profiles/tyson/plans/' + WED]: plan() }, o.jPlan ? { ['profiles/jacquie/plans/' + WED]: plan() } : {}) });
// an upload that takes window.__upDelay ms of the page's clock, so "Saving…" can be seen while the rest counts down
const SLOW = ';(()=>{const u0=window.claude&&window.claude.use;if(!u0)return;window.claude.use=async n=>{const r=await u0(n);if(n!=="assets"||!r)return r;const up=r.upload;return Object.assign({},r,{upload:async(b,o)=>{if(window.__upDelay)await new Promise(z=>setTimeout(z,window.__upDelay));return up(b,o);}});};})();';

(async () => {
  const only = process.env.ML_ONLY ? process.env.ML_ONLY.split(',') : null;
  const browsers = process.env.ML_BROWSER ? [process.env.ML_BROWSER] : ['webkit', 'chromium'];
  for (const bn of browsers) {
    const browser = await (bn === 'webkit' ? webkit : chromium).launch();
    const B = bn === 'webkit' ? 'WK' : 'CR';
    let ctx, page; const errors = [];
    const watch = p => { p.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) errors.push(m.text()); }); p.on('pageerror', e => errors.push(e.message)); };
    const ready = async () => { await page.waitForFunction(() => window.MorningLaps && window.MorningLaps.state.ready); await page.clock.fastForward(2500); };
    const quiet = async () => { let last = '', same = 0; for (let k = 0; k < 60 && same < 3; k++) { await page.clock.fastForward(400); await page.waitForTimeout(40); const now = await page.evaluate(() => JSON.stringify(Object.keys(window.__store).sort().map(p => [p, window.__store[p]]))); same = now === last ? same + 1 : 0; last = now; } };
    // one phone, 3:30 pm in Indianapolis on Wednesday; o.assets: 'ok' (default), 'null' (not given the ability)
    const open = async o => {
      o = o || {};
      const init = 'window.__assetMode=' + JSON.stringify(o.assets || 'ok') + ';' + acct(docs(o), 'window.__uid=' + JSON.stringify(UID)) + STUB + SLOW;
      ({ ctx, page } = await newPage(browser, { time: at(WED) + 3.5 * 3600000, me: o.me || 'tyson', device: bn === 'webkit' ? 'iPhone 15' : undefined, init }));
      await page.route('**/_blob/**', r => r.fulfill({ status: 200, contentType: 'image/png', body: PNG1 }));
      watch(page); await ready(); await quiet(); return page;
    };
    const section = async (tag, fn) => {
      if (only && !only.includes(tag)) return;
      try { await fn(); } catch (e) { if (process.env.ML_STACK) console.log(e.stack); check(B + ' ' + tag + ' ran to the end', false, String(e && e.message || e).split('\n')[0]); }
      try { if (ctx) await ctx.close(); } catch (e) { /* already closed */ } ctx = null;
    };
    const M = (f, a) => page.evaluate(f, a);
    // a real tap; true when the element was the one under the finger
    const tap = async (sel, tries = 5) => {
      try {
        const loc = page.locator(sel).first(); await loc.waitFor({ state: 'visible', timeout: 5000 }); await loc.scrollIntoViewIfNeeded();
        const b = await loc.boundingBox();
        const top = b ? await M(([x, y, s]) => { const e = document.elementFromPoint(x, y); return !!(e && e.closest(s)); }, [b.x + b.width / 2, b.y + b.height / 2, sel]) : false;
        await loc.tap(); await page.waitForTimeout(120); await page.clock.fastForward(300); await page.waitForTimeout(60); return top;
      } catch (e) {
        if (tries > 1 && /not attached/.test(String(e && e.message))) { await page.waitForTimeout(150); return tap(sel, tries - 1); }
        throw e;
      }
    };
    const txt = async sel => (await page.$(sel)) ? (await page.$eval(sel, e => e.textContent.replace(/\s+/g, ' ').trim())) : null;
    const ff = async ms => { await page.clock.fastForward(ms); await page.waitForTimeout(80); };
    const st = () => M(() => { const w = window.MorningLaps.wmState(); if (!w) return null; const r = w.rest, chip = document.getElementById('wmRestChip');
      return { view: w.view, i: w.i, mini: !!w.mini, rest: r ? { chip: !!r.chip, left: Math.round((r.end - Date.now()) / 1000), end: r.end, to: r.to, key: r.key } : null, chip: chip ? { cls: chip.className, text: chip.textContent.replace(/\s+/g, ' ').trim() } : null,
        name: (document.getElementById('wmName') || {}).textContent || '', log: (document.getElementById('wmLog') || {}).textContent || '', w: w.w, r: w.r, next: (document.querySelector('#wmPips .wm-pip.next') || { dataset: {} }).dataset.i || null,
        full: !!document.querySelector('#wm .wm-restv') }; });
    const sets = key => M(([d, k]) => { const x = window.MorningLaps.state.drafts[d]; return x && x.ex[k] ? JSON.parse(JSON.stringify({ reps: x.ex[k].reps, ws: x.ex[k].ws || null, w: x.ex[k].w })) : null; }, [WED, key]);
    const gearOf = pid => M(p => JSON.parse(JSON.stringify((window.__store['profiles/' + p] || {}).gear || {})), pid);
    const workoutOf = pid => M(p => JSON.parse(JSON.stringify((window.__store['profiles/' + p] || {}).workout || {})), pid);
    const photo = (w, h) => M(([w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#39c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(w / 4, h / 4, w / 2, h / 2); return c.toDataURL('image/png').split(',')[1]; }, [w, h]).then(b => ({ name: 'machine.png', mimeType: 'image/png', buffer: Buffer.from(b, 'base64') }));
    // Today's plan: Start Workout on Train, then skip the warm-up to the first lift
    const startLive = async () => {
      await go(page, 'train'); await ff(600); await tap('#planStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState()); await ff(3000);
      if ((await st()).view === 'start') { await tap('#wmStartSeq'); await ff(1500); }
      if ((await st()).i < 0) { await tap('.wm-nav [data-a="wm-next"]'); await ff(800); }
      return st();
    };
    const rect = sel => M(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
    const meet = (a, b) => !!(a && b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b);
    // the pill against the main controls, with the live screen scrolled to its top, middle and bottom
    const overlaps = () => M(() => {
      const body = document.querySelector('#wm .wm-body'), out = [], R = e => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      [0, 0.5, 1].forEach(f => { body.scrollTop = (body.scrollHeight - body.clientHeight) * f; const c = document.getElementById('wmRestChip'); if (!c) { out.push('no pill'); return; }
        document.querySelectorAll('#wmLog, #wmPips .wm-pip, .wm-steps button').forEach(e => { if (hit(R(c), R(e))) out.push((e.id || e.className) + '@' + f); }); });
      body.scrollTop = 0; return out; });
    const iosReload = async () => {
      // the account keeps what was written before the reload: the drafts and both profiles (a reload re-runs the seed)
      const keep = await M(ps => ps.map(p => [p, window.__store[p]]), [DRAFTS, 'profiles/tyson', 'profiles/jacquie']);
      await page.addInitScript(kv => { if (window.__v42once) return; window.__v42once = true; ['ml.drafts', 'ml.drafts.jacquie', 'ml.wm'].forEach(k => localStorage.removeItem(k)); kv.forEach(([p, d]) => { window.__store[p] = d; }); }, keep);
      await page.reload(); await ready(); await page.waitForTimeout(300); await quiet();
    };
    const resume = async () => { const s = await st(); if (!s) { await go(page, 'train'); await ff(600); await tap('#wmResume'); } else if (s.mini) await tap('#wmPill'); await ff(300); return st(); };
    const meCard = async () => { await go(page, 'me'); await ff(600); return M(() => { const c = document.getElementById('workoutCard'); return c ? { on: Array.from(c.querySelectorAll('#wkRestView button')).map(b => b.textContent + ':' + b.getAttribute('aria-pressed')), after: /After an exercise/.test(c.textContent), sub: (c.querySelector('#wkRestView .tiny') || {}).textContent } : null; }); };

    await section('S', async () => {
      const P = B + ' S ';
      await open({});
      const c = await meCard();
      check(P + 'Me > Workout has "Rest timer: Small pill / Full screen"; a profile from before this version gets Small pill', c && JSON.stringify(c.on) === '["Small pill:true","Full screen:false"]' && !(await workoutOf('tyson')).restView, JSON.stringify(c));
      check(P + 'with Small pill, "After an exercise\'s last set" is not offered (the pill always moves on to the next lift)', c && !c.after, JSON.stringify(c));
      await tap('#wkRestView [data-v="full"]'); await ff(800);
      const c2 = await meCard();
      check(P + 'Full screen is saved on the profile and brings back "After an exercise\'s last set"', (await workoutOf('tyson')).restView === 'full' && JSON.stringify(c2.on) === '["Small pill:false","Full screen:true"]' && c2.after, JSON.stringify([c2, await workoutOf('tyson')]));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    await section('A', async () => {
      const P = B + ' A ';
      await open({});
      const s0 = await startLive(), key = WK[0];
      check(P + 'the live workout is on the first lift', s0 && s0.view === 'main' && s0.i === 0 && !s0.rest, JSON.stringify(s0));
      await tap('#wmLog'); await page.waitForTimeout(200);
      const s1 = await st(), x1 = await sets(key);
      check(P + 'Log Set: the pill on the exercise screen, not the full rest screen', s1.view === 'main' && !s1.full && s1.rest && s1.rest.chip && s1.rest.left > 20 && /^Rest \d:\d\d/.test(s1.chip && s1.chip.text) && !(await page.$('#wmStartNow')), JSON.stringify(s1));
      check(P + 'the next set is selected, with the weight and reps filled in from set 1', s1.next === '1' && s1.log === 'Log Set 2' && x1 && x1.reps[0] != null && Number(x1.reps[0]) === s1.r && s1.w != null && String(s1.w) === String((x1.ws && x1.ws[0] !== '' && x1.ws[0] != null) ? x1.ws[0] : x1.w) && (await txt('#wmW')) === String(s1.w) && (await txt('#wmR')) === String(s1.r), JSON.stringify([s1, x1]));
      check(P + 'the pill never overlaps Log Set, the set circles or the weight and reps controls', JSON.stringify(await overlaps()) === '[]', JSON.stringify(await overlaps()));
      await tap('#wmRestChip [data-a="wm-restless"]'); const s2 = await st();
      await tap('#wmRestChip [data-a="wm-restadd"]'); const s3 = await st();
      check(P + '−15 and +15 on the pill', Math.abs((s1.rest.left - s2.rest.left) - 15) <= 2 && Math.abs((s3.rest.left - s2.rest.left) - 15) <= 2 && /^Rest /.test(s3.chip.text), JSON.stringify([s1.rest, s2.rest, s3.rest]));
      await tap('#wmRestChip [data-a="wm-restskip"]'); const s4 = await st();
      check(P + '× ends the rest, the same as Skip: no pill, still on the exercise with set 2 ready', !s4.rest && !s4.chip && s4.view === 'main' && s4.i === 0 && s4.log === 'Log Set 2', JSON.stringify(s4));
      await M(() => { window.__buzz = []; });
      await tap('#wmLog'); const s5 = await st();
      await ff((s5.rest.left + 1) * 1000); await page.waitForTimeout(150); const s6 = await st(), bz = await M(() => window.__buzz.slice());
      check(P + 'a rest that runs out: the green "Go · Rest done" pill and the end buzz', !s6.rest && s6.chip && /\bgo\b/.test(s6.chip.cls) && /^Go Rest done \d:\d\d ago$/.test(s6.chip.text) && bz.includes('0'), JSON.stringify([s6, bz]));
      await ff(6000); const s7 = await st();
      check(P + 'then "Rest done … ago"', s7.chip && !/\bgo\b/.test(s7.chip.cls) && /^Rest done \d:\d\d ago$/.test(s7.chip.text), JSON.stringify(s7));
      // the rest of this lift's sets: the last one moves on to the next lift with the pill running
      for (let k = 0; k < 6 && (await st()).i === 0; k++) { await tap('#wmLog'); await page.waitForTimeout(100); }
      const s8 = await st();
      check(P + 'the last set of a lift: the next lift comes up with the pill running', s8.i === 1 && s8.view === 'main' && s8.rest && s8.rest.chip && s8.rest.to === 1 && /^Rest /.test(s8.chip && s8.chip.text) && s8.name === (await M(k => window.MorningLaps.wmSlots()[1] && document.getElementById('wmName').textContent, null)), JSON.stringify(s8));
      check(P + 'there too the pill overlaps none of the main controls', JSON.stringify(await overlaps()) === '[]', JSON.stringify(await overlaps()));
      await ff(5000); const end = (await st()).rest.end;
      await iosReload(); const s9 = await resume();
      check(P + 'a reload mid-rest brings the pill back with the right time, never the full screen', s9 && s9.view === 'main' && !s9.full && s9.i === 1 && s9.rest && s9.rest.chip && Math.abs(s9.rest.end - end) <= 1000 && /^Rest /.test(s9.chip && s9.chip.text), JSON.stringify([end, s9]));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    await section('T', async () => {
      const P = B + ' T ';
      await open({}); await startLive();
      await tap('[data-a="wm-swap"]'); await ff(300);
      const to = await M(() => { const b = Array.from(document.querySelectorAll('#wmSwaps [data-a="wm-swapto"]')).find(e => e.dataset.to !== e.dataset.base); return b ? b.dataset.to : null; });
      await tap('#wmSwaps [data-a="wm-swapto"][data-to="' + to + '"]');
      const msg = await M(() => { const t = document.getElementById('toast'); return t && !t.hidden ? t.textContent.replace(/\s+/g, ' ').trim() : null; });
      await tap('#wmLog'); await page.waitForTimeout(150);
      const lay = await M(() => {
        const t = document.getElementById('toast'), c = document.getElementById('wmRestChip'); if (!t || t.hidden || !c) return { toast: !!(t && !t.hidden), pill: !!c };
        const a = t.getBoundingClientRect(), b = c.getBoundingClientRect(), hit = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const under = Array.from(c.querySelectorAll('button')).map(e => { const r = e.getBoundingClientRect(), x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e.textContent + ':' + !!(x && (x === e || e.contains(x))); });
        return { toast: true, pill: true, hit, under, gap: Math.round(a.top - b.bottom) };
      });
      check(P + 'a swap, then Log Set: "Swapped to …" still shows, and the pill is up', /^Swapped to .+Undo$/.test(msg || '') && lay.toast && lay.pill, JSON.stringify([msg, lay]));
      check(P + 'the message sits under the pill, never on it: −15, +15 and × are what a finger touches', lay.hit === false && JSON.stringify(lay.under) === '["−15:true","+15:true","×:true"]', JSON.stringify(lay));
      const left0 = (await st()).rest.left, top = await tap('#wmRestChip [data-a="wm-restadd"]'), left1 = (await st()).rest.left;
      check(P + '+15 on the pill works with the message showing', top === true && Math.abs(left1 - left0 - 15) <= 2, JSON.stringify([top, left0, left1]));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    await section('F', async () => {
      const P = B + ' F ';
      await open({});
      await meCard(); await tap('#wkRestView [data-v="full"]'); await ff(800);
      const s0 = await startLive();
      await tap('#wmLog'); await page.waitForTimeout(200); const s1 = await st();
      const v = await M(() => ({ next: !!document.getElementById('wmNextUp'), ring: !!document.getElementById('wmRing'), btns: Array.from(document.querySelectorAll('#wm .wm-restbtns button')).map(b => b.textContent), now: (document.getElementById('wmStartNow') || {}).textContent, pill: !!document.getElementById('wmRestChip') }));
      check(P + 'Full screen: Log Set opens today\'s rest screen (Next up, the ring, −15 / +15 / Skip, Start Now)', s0.i === 0 && s1.view === 'rest' && s1.full && s1.rest && !s1.rest.chip && v.next && v.ring && JSON.stringify(v.btns) === '["−15","+15","Skip"]' && v.now === 'Start Now' && !v.pill, JSON.stringify([s1, v]));
      await ff(4000); const end = (await st()).rest.end;
      await iosReload(); const s2 = await resume();
      check(P + 'Full screen: a reload mid-rest brings the full rest screen back', s2 && s2.view === 'rest' && s2.full && s2.rest && Math.abs(s2.rest.end - end) <= 1000, JSON.stringify([end, s2]));
      await M(() => { window.__rb = document.querySelector('#wm .wm-body'); });
      await tap('#wmStartNow'); const s3 = await st();
      check(P + 'Start Now ends it, as before', s3.view === 'main' && !s3.rest && s3.log === 'Log Set 2', JSON.stringify(s3));
      const lb = await M(() => { const b = document.querySelector('#wm .wm-body'); return { fresh: !!b && b !== window.__rb, cls: b ? b.className : '' }; });
      check(P + 'after a resumed rest screen the lift screen is drawn new, not made from the rest screen (Version 42)', lb.fresh && !/wm-restv|wm-center/.test(lb.cls), JSON.stringify(lb));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    await section('P', async () => {
      const P = B + ' P ';
      await open({ t: { gear: { [WK[0]]: { photo: PH0, note: 'Seat 4 · Pin 7' } } } });
      await startLive(); await ff(600);
      const L = await M(() => { const R = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom) }; };
        return { two: !!document.querySelector('#wmDemo.two'), fig: R('#wmDemo .figs'), ph: R('#wmPhotoTile'), img: (document.querySelector('#wmPhotoTile img') || {}).getAttribute ? document.querySelector('#wmPhotoTile img').getAttribute('src') : null, note: R('#wmPhotoNote'), noteText: (document.getElementById('wmPhotoNote') || {}).textContent, cues: R('#wmDemo .figlegend'), under: !!document.querySelector('#wm h2 + .myset'), vw: innerWidth }; });
      check(P + 'the figure and the photo are two even tiles side by side, figure left, photo right', L.two && L.fig && L.ph && Math.abs(L.fig.t - L.ph.t) <= 2 && Math.abs(L.fig.w - L.ph.w) <= 2 && Math.abs(L.fig.h - L.ph.h) <= 2 && L.fig.l < L.ph.l && L.fig.l + L.fig.w <= L.ph.l && L.img === '/_blob/' + PH0, JSON.stringify(L));
      check(P + 'the cues sit under the tiles', L.cues && L.cues.t >= L.fig.b, JSON.stringify(L));
      check(P + 'My settings is one short line under the photo ("Seat 4 · Pin 7"), not again under the name', L.noteText === 'Seat 4 · Pin 7' && L.note.t >= L.ph.b && L.note.h <= 24 && !L.under, JSON.stringify(L));
      await tap('#wmPhotoTile');
      const F = await M(() => { const f = document.getElementById('wmPhotoFull'); if (!f) return null; const r = f.getBoundingClientRect(), x = document.getElementById('wmPhotoX').getBoundingClientRect(); return { cover: r.width >= innerWidth - 1 && r.height >= innerHeight - 1, src: f.querySelector('img').getAttribute('src'), replace: !!document.getElementById('wmPhotoReplace'), del: !!document.querySelector('#wm [data-a="guide-photo-del"]'), x: Math.round(x.height) }; });
      check(P + 'a tap shows the photo full screen, with Replace and × (no Delete in live mode)', F && F.cover && F.src === '/_blob/' + PH0 && F.replace && !F.del && F.x >= 44, JSON.stringify(F));
      await page.setInputFiles('#wmPhotoReplace input', await photo(1600, 1200));
      await page.waitForFunction(([k, old]) => { const g = (window.__store['profiles/tyson'] || {}).gear || {}; return g[k] && g[k].photo && g[k].photo !== old; }, [WK[0], PH0]); await ff(400);
      const g1 = await gearOf('tyson'), del = await M(() => window.__assetDel.slice()), src1 = await M(() => (document.querySelector('#wmPhotoFull img') || {}).getAttribute ? document.querySelector('#wmPhotoFull img').getAttribute('src') : null);
      check(P + 'Replace stores the new photo, keeps My settings, and deletes the replaced file', g1[WK[0]].photo !== PH0 && g1[WK[0]].note === 'Seat 4 · Pin 7' && JSON.stringify(del) === JSON.stringify([PH0]) && src1 === '/_blob/' + g1[WK[0]].photo, JSON.stringify([g1, del, src1]));
      await tap('#wmPhotoX'); const closed = !(await page.$('#wmPhotoFull')), s = await st();
      check(P + '× closes it, back on the exercise', closed && s.view === 'main' && s.i === 0, JSON.stringify(s));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    await section('U', async () => {
      const P = B + ' U ';
      await open({});
      await startLive();
      const a = await M(() => { const t = document.getElementById('wmPhotoAdd'), i = t && t.querySelector('input'); return t ? { text: t.querySelector('b').textContent + ' · ' + t.querySelector('span').textContent, icon: !!t.querySelector('svg.ic'), cap: i.getAttribute('capture'), acc: i.getAttribute('accept'), two: !!document.querySelector('#wmDemo.two') } : null; });
      check(P + 'no photo yet: the right tile is "Add photo · Snap this machine", the camera, capture="environment"', a && a.text === 'Add photo · Snap this machine' && a.icon && a.cap === 'environment' && a.acc === 'image/*' && a.two, JSON.stringify(a));
      await tap('#wmLog'); const s1 = await st();
      await M(() => { window.__upDelay = 5000; });
      await page.setInputFiles('#wmPhotoAdd input', await photo(2400, 1800));
      await page.waitForSelector('#wmPhotoTile.busy'); const busy = await txt('#wmPhotoTile');
      await ff(2000); const s2 = await st();
      await tap('[data-a="wm-r"][data-d="1"]'); const s3 = await st();
      check(P + 'while it uploads: "Saving…", the rest keeps counting and the workout keeps working', busy === 'Saving…' && s1.rest && s2.rest && s2.rest.left <= s1.rest.left - 2 && /^Rest /.test(s2.chip.text) && s3.r === s2.r + 1 && !!(await page.$('#wmPhotoTile.busy')), JSON.stringify([busy, s1.rest, s2.rest, s2.r, s3.r]));
      await ff(4000); await page.waitForFunction(k => { const g = (window.__store['profiles/tyson'] || {}).gear || {}; return g[k] && g[k].photo; }, WK[0]); await ff(400);
      const id = await M(() => window.__assetUp[0]), g = await gearOf('tyson'), jg = await gearOf('jacquie'), up = await M(i => window.__assets[i], id);
      const img = await M(() => (document.querySelector('#wmPhotoTile img') || {}).getAttribute ? document.querySelector('#wmPhotoTile img').getAttribute('src') : null);
      check(P + 'the photo shows in the live screen and its id is saved to Tyson\'s gear for this exercise only', img === '/_blob/' + id && JSON.stringify(Object.keys(g)) === JSON.stringify([WK[0]]) && g[WK[0]].photo === id && !Object.keys(jg).length, JSON.stringify([img, id, g, jg]));
      check(P + 'stored as the guide stores it: a JPEG about 1200 px', up && up.type === 'image/jpeg' && Math.max(up.w, up.h) === 1200, JSON.stringify(up));
      check(P + '"Photo added." and the rest still running', /Photo added/.test(await txt('#toast')) && !!(await st()).rest, await txt('#toast'));
      await tap('#wmHowBtn'); await page.waitForSelector('#wmHow');
      check(P + 'the Exercise Guide card shows the same photo', (await M(() => (document.querySelector('#wmHow img.gphoto') || {}).getAttribute ? document.querySelector('#wmHow img.gphoto').getAttribute('src') : null)) === '/_blob/' + id, '');
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    await section('J', async () => {
      const P = B + ' J ';
      await open({ me: 'jacquie', t: { gear: { [WK[0]]: { photo: PH0, note: 'Seat 4' } } }, j: { plan: 'program' }, jPlan: true });
      const s = await startLive(), js = await M(() => ({ img: !!document.querySelector('#wmPhotoTile img'), add: !!document.getElementById('wmPhotoAdd'), pid: (document.querySelector('#wmPhotoAdd input') || { dataset: {} }).dataset.pid, note: !!document.getElementById('wmPhotoNote'), any: Array.from(document.querySelectorAll('#wm img')).map(i => i.getAttribute('src')).join(',') }));
      check(P + 'Jacquie\'s live screen: her own Add photo, not Tyson\'s photo or settings', s && s.i === 0 && !js.img && js.add && js.pid === 'jacquie' && !js.note && !/_blob/.test(js.any), JSON.stringify([s, js]));
      await ctx.close(); ctx = null;
      await open({ t: { gear: { [WK[0]]: { photo: PH0 } } } });
      await startLive();
      await tap('[data-a="wm-swap"]'); await page.waitForSelector('#wmSwaps');
      const to = await M(() => document.querySelector('#wmSwaps [data-a="wm-swapto"]:not([data-to="' + 'shoulderpress' + '"])').dataset.to);
      await tap('#wmSwaps [data-a="wm-swapto"][data-to="' + to + '"]'); await ff(400);
      const sw = await M(() => ({ img: !!document.querySelector('#wmPhotoTile img'), add: (document.querySelector('#wmPhotoAdd input') || { dataset: {} }).dataset.gk, any: Array.from(document.querySelectorAll('#wm img')).map(i => i.getAttribute('src')).join(',') }));
      check(P + 'after a swap the tile is the new exercise\'s photo state (no photo yet: Add photo for it)', sw.add === to && !sw.img && !/_blob/.test(sw.any), JSON.stringify([to, sw]));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    await section('N', async () => {
      const P = B + ' N ';
      await open({ assets: 'null' });
      await startLive(); await ff(600);
      const n = await M(() => ({ add: !!document.getElementById('wmPhotoAdd'), tile: !!document.getElementById('wmPhotoTile'), two: !!document.querySelector('#wmDemo.two'), fig: !!document.querySelector('#wmDemo .fig.compact') }));
      check(P + 'no assets ability: no Add photo tile, the figure alone as before', !n.add && !n.tile && !n.two && n.fig, JSON.stringify(n));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    await section('E', async () => {
      const P = B + ' E ';
      await open({});
      await startLive();
      await M(() => { window.__assetMode = 'rate_limited'; });
      await page.setInputFiles('#wmPhotoAdd input', await photo(1200, 900));
      await page.waitForFunction(() => /Couldn't save the photo\. Try again later\./.test(document.getElementById('toast').textContent)); await ff(300);
      const g = await gearOf('tyson'), back = !!(await page.$('#wmPhotoAdd'));
      await tap('#wmLog'); const s = await st();
      check(P + 'a failed upload: "Couldn\'t save the photo. Try again later.", nothing saved, Add photo again, and Log Set still works', !Object.keys(g).length && back && s.view === 'main' && s.rest && s.rest.chip && s.next === '1', JSON.stringify([g, back, s]));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    await section('K', async () => {
      const P = B + ' K ';
      await open({});
      await startLive();
      const mark = () => M(() => { window.__kp = { log: document.getElementById('wmLog'), pips: Array.from(document.querySelectorAll('#wmPips .wm-pip')), steps: Array.from(document.querySelectorAll('#wm .wm-steps button')) }; });
      const kept = () => M(() => { const k = window.__kp, pips = Array.from(document.querySelectorAll('#wmPips .wm-pip')), steps = Array.from(document.querySelectorAll('#wm .wm-steps button'));
        return { log: !!k.log && k.log.isConnected && k.log === document.getElementById('wmLog'), pips: pips.length === k.pips.length && pips.every((p, i) => p === k.pips[i]), steps: steps.length === k.steps.length && steps.every((p, i) => p === k.steps[i]), n: [pips.length, steps.length] }; });
      const all = k => k.log && k.pips && k.steps;
      // scrolled down to Log Set, as at the gym: the screen stays where it is (it used to jump back to its top)
      const scrolled = await M(() => { const b = document.querySelector('#wm .wm-body'); b.scrollTop = b.scrollHeight; return { top: b.scrollTop, max: b.scrollHeight - b.clientHeight }; });
      await mark();
      const y0 = (await rect('#wmLog')).t;
      await tap('#wmLog'); const s1 = await st(), k1 = await kept();
      check(P + 'Log Set with the pill on: Log Set, the set circles and the steppers are the same buttons after the tap', s1.rest && s1.rest.chip && s1.log === 'Log Set 2' && all(k1) && k1.n[0] > 1 && k1.n[1] >= 2, JSON.stringify([s1, k1]));
      const top1 = await M(() => document.querySelector('#wm .wm-body').scrollTop), y1 = (await rect('#wmLog')).t;
      check(P + 'and Log Set stays where it was under the finger: the screen scrolls by the pill that came in above it (it used to move Log Set down, out from under the finger)', scrolled.top > 0 && Math.abs(y1 - y0) <= 1 && top1 - scrolled.top >= 30 && top1 - scrolled.top <= 80, JSON.stringify([scrolled, top1, y0, y1]));
      const pin = await M(() => { const c = document.getElementById('wmRestChip'), b = document.querySelector('#wm .wm-body'); if (!c) return null; const r = c.getBoundingClientRect(), br = b.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), bt: Math.round(br.top), vh: innerHeight }; });
      check(P + 'and the pill stays in view at the top of the screen while it is scrolled down', !!pin && pin.t >= pin.bt - 1 && pin.t <= pin.bt + 8 && pin.b <= pin.vh, JSON.stringify(pin));
      // the countdown: only the pill's time (and the top strip's clock) changes
      await page.waitForTimeout(600);
      await M(() => { window.__km = []; new MutationObserver(ms => ms.forEach(m => { const t = m.target.nodeType === 1 ? m.target : m.target.parentElement; if (t && !t.closest('#wmRestChip, .wm-top, .fig')) window.__km.push((t.id || t.getAttribute('class') || t.nodeName) + ':' + m.type + (m.attributeName ? ':' + m.attributeName : '')); })).observe(document.getElementById('wm'), { subtree: true, childList: true, attributes: true, characterData: true }); });
      const t0 = (await st()).chip.text; await ff(4000); const t1 = (await st()).chip.text, mm = await M(() => window.__km.slice());
      check(P + 'while the pill counts down only its time changes: nothing else on the live screen is touched (the how-to figure keeps playing its own frames, as always)', t0 !== t1 && /^Rest \d:\d\d/.test(t1) && !mm.length, JSON.stringify([t0, t1, mm.slice(0, 6)]));
      const left = (await st()).rest.left; await ff((left + 1) * 1000); await page.waitForTimeout(150);
      const s2 = await st(), k2 = await kept(), y2 = (await rect('#wmLog')).t;
      check(P + 'the rest runs out: the green Go pill, and Log Set, the set circles and the steppers are still the same buttons', !s2.rest && s2.chip && /\bgo\b/.test(s2.chip.cls) && all(k2), JSON.stringify([s2, k2]));
      check(P + 'and Log Set has not moved on the screen', Math.abs(y2 - y1) <= 1, JSON.stringify([y1, y2]));
      await ff(6000); const s3 = await st(), k3 = await kept();
      check(P + 'and when Go turns into "Rest done … ago"', s3.chip && /^Rest done/.test(s3.chip.text) && all(k3), JSON.stringify([s3, k3]));
      await tap('#wmLog'); await tap('#wmRestChip [data-a="wm-restless"]'); const s4 = await st(), k4 = await kept();
      check(P + 'Log Set again, then −15 on the pill: still the same buttons', s4.rest && s4.log === 'Log Set 3' && all(k4), JSON.stringify([s4, k4]));
      const r0 = (await st()).r; await tap('#wm .wm-steps [data-a="wm-r"][data-d="1"]'); const s5 = await st(), k5 = await kept();
      check(P + 'a stepper tap: the reps go up, the same buttons', s5.r === r0 + 1 && all(k5), JSON.stringify([r0, s5.r, k5]));
      const y5 = (await rect('#wmLog')).t; await tap('#wmRestChip [data-a="wm-restskip"]'); const s6x = await st(), k6x = await kept(), y6 = (await rect('#wmLog')).t;
      check(P + '× on the pill: the rest ends, the same buttons, and Log Set stays where it was on the screen (the pill going no longer moves it up)', !s6x.rest && all(k6x) && Math.abs(y6 - y5) <= 1, JSON.stringify([s6x && s6x.chip, k6x, y5, y6]));
      await M(() => { window.__kb = document.querySelector('#wm .wm-body'); document.dispatchEvent(new Event('visibilitychange')); }); await ff(300);
      const fresh = await M(() => { const b = document.querySelector('#wm .wm-body'); return !!b && b !== window.__kb && !!document.getElementById('wmLog'); });
      check(P + 'coming back from another app still draws the live screen new (Version 37: a fresh scroll area)', fresh);
      await M(() => { window.__kb = document.querySelector('#wm .wm-body'); }); await tap('#wm .wm-nav [data-a="wm-prev"]'); await tap('#wm .wm-nav [data-a="wm-next"]');
      check(P + 'another draw (Back, then Next lift) draws the screen new, as before', await M(() => { const b = document.querySelector('#wm .wm-body'); return !!b && b !== window.__kb; }));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
      // a photo that does not load: the screen changed in place still says so (it used to lose the line and show an empty tile)
      await ctx.close(); ctx = null;
      await open({ t: { gear: { [WK[0]]: { photo: 'f'.repeat(32), note: 'Seat 4' } } } });
      await page.route('**/_blob/**', r => r.fulfill({ status: 200, contentType: 'image/jpeg', body: 'gone' }));
      await startLive(); await page.waitForSelector('#wmPhotoTile .gphotomiss', { timeout: 5000 }).catch(() => {});
      const ph = () => M(() => ({ miss: document.querySelectorAll('#wm .gphotomiss').length, imgs: Array.from(document.querySelectorAll('#wm img.gphoto')).map(i => i.hidden) }));
      const ph0 = await ph(); await tap('#wmLog'); await page.waitForSelector('#wmPhotoTile .gphotomiss', { timeout: 5000 }).catch(() => {}); const ph1 = await ph(), s6 = await st();
      check(P + 'a photo that cannot be loaded: after Log Set it still says "could not be shown", not an empty tile', s6.log === 'Log Set 2' && ph0.miss === 1 && ph1.miss === 1 && ph1.imgs.length === 1 && ph1.imgs[0] === true, JSON.stringify([ph0, ph1, s6.log]));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
      // a coach tip right after Log Set (a new best) sits under the pill, so −15, +15 and × are still what a tap lands on
      await ctx.close(); ctx = null;
      await open({ t: { tips: 'some' } }); await startLive(); await ff(8000);
      await M(() => { const b = document.querySelector('#wm .wm-body'); b.scrollTop = b.scrollHeight; }); await tap('#wmLog');
      const pushed = await M(() => window.MorningLaps.tipPush({ live: true, lvl: 'some', text: 'New best on Shoulder press machine: 150 lb. Previous best 145 lb.' })); await ff(400);
      // the tip slides in from 14 px higher (tipIn, 0.32 s of real time, which the fake clock does not move): measure where it comes to rest
      await M(() => { const tb = document.getElementById('tipb'); return tb ? Promise.all(tb.getAnimations().map(a => a.finished)).then(() => true) : false; });
      const tc = await M(() => { const tb = document.getElementById('tipb'), c = document.getElementById('wmRestChip'); if (!tb || tb.hidden || !c) return { tip: !!tb && !tb.hidden, chip: !!c };
        const tr = tb.getBoundingClientRect(), cr = c.getBoundingClientRect(), hit = Array.from(c.querySelectorAll('button')).map(x => { const r = x.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && (e === x || x.contains(e)); });
        return { tip: true, chip: true, tipTop: Math.round(tr.top), chipBottom: Math.round(cr.bottom), hit }; });
      check(P + 'a coach tip after Log Set shows under the pill, and −15, +15 and × are not under it', pushed !== false && tc.tip && tc.chip && tc.tipTop >= tc.chipBottom && tc.hit.length === 3 && tc.hit.every(Boolean), JSON.stringify([pushed, tc]));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    await section('H', async () => {
      const P = B + ' H ';
      await open({});
      await startLive();
      await M(() => { const b = document.querySelector('#wm .wm-body'); b.scrollTop = b.scrollHeight; }); await tap('#wmLog');
      const s0 = await st();
      await M(() => { document.querySelector('#wm .wm-body').scrollTop = 0; });
      await tap('#wmHowBtn'); await ff(300);
      const g = await M(() => { const b = document.querySelector('#wm .wm-body'), c = document.getElementById('wmRestChip'), s = document.querySelector('#wm .wm-steps'), h = document.getElementById('wmHow');
        if (!b || !c || !s || !h) return { b: !!b, c: !!c, s: !!s, h: !!h };
        const cr = c.getBoundingClientRect(), sr = s.getBoundingClientRect();
        const hit = Array.from(s.querySelectorAll('button')).map(x => { const r = x.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + 4); return !!e && (e === x || x.contains(e)); });
        return { top: b.scrollTop, chipBottom: Math.round(cr.bottom), stepsTop: Math.round(sr.top), hit }; });
      check(P + 'How to with the pill on: the weight and reps controls sit just under the pill and its band, not under them', !!(s0 && s0.rest && s0.rest.chip) && g.top > 0 && g.stepsTop >= g.chipBottom + 8 && g.stepsTop <= g.chipBottom + 30 && g.hit.length >= 2 && g.hit.every(Boolean), JSON.stringify([s0 && s0.rest, g]));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    await section('G', async () => {
      const P = B + ' G ';
      await open({});
      await startLive();
      const pos = () => M(() => { const c = document.getElementById('wmRestChip'), b = document.querySelector('#wm .wm-body'); if (!c || !b) return null; const r = c.getBoundingClientRect(), br = b.getBoundingClientRect();
        return { cls: c.className, pos: getComputedStyle(c).position, t: Math.round(r.top), b: Math.round(r.bottom), bt: Math.round(br.top), scroll: b.scrollTop }; });
      // scrolled down to Log Set, as at the gym
      await M(() => document.getElementById('wmLog').scrollIntoView({ block: 'center' })); await tap('#wmLog');
      const p1 = await pos();
      check(P + 'the running pill sticks to the top while the screen is scrolled down to Log Set', !!p1 && p1.pos === 'sticky' && p1.t >= p1.bt - 1 && p1.t <= p1.bt + 8 && p1.scroll > 0, JSON.stringify(p1));
      const left = (await st()).rest.left; await ff((left + 1) * 1000); await page.waitForTimeout(150);
      // not at the very bottom: there a shorter screen pulls the scroll back on its own, so a move would not show
      const room = await M(() => { const b = document.querySelector('#wm .wm-body'); document.getElementById('wmLog').scrollIntoView({ block: 'center' }); b.scrollTop = Math.min(b.scrollTop, b.scrollHeight - b.clientHeight - 60); return Math.round(b.getBoundingClientRect().bottom); });
      const p2 = await pos(), y2 = (await rect('#wmLog')).t;
      check(P + 'the green Go sticks to the top too', !!p2 && /\bgo\b/.test(p2.cls) && p2.pos === 'sticky' && p2.t >= p2.bt - 1 && p2.t <= p2.bt + 8 && y2 > p2.b && y2 + 20 < room, JSON.stringify([p2, y2, room]));
      await ff(6000); await page.waitForTimeout(100);
      const p3 = await pos(), y3 = (await rect('#wmLog')).t, s3 = await st();
      check(P + '"Rest done … ago" stays in its place above the figure: it scrolls away with the screen instead of sticking to the top', !!p3 && s3.chip && /^Rest done/.test(s3.chip.text) && p3.pos !== 'sticky' && p3.pos !== 'fixed' && p3.b <= p3.bt, JSON.stringify([p3, s3 && s3.chip]));
      check(P + 'and Log Set has not moved on the screen when Go turned into "Rest done … ago"', Math.abs(y3 - y2) <= 1, JSON.stringify([y2, y3]));
      // the lift's name right at the top of the screen, where a stuck chip and its band would sit: it shows, and can be read
      const name = await M(() => { const n = document.getElementById('wmName'), b = document.querySelector('#wm .wm-body'); if (!n || !b) return null; const s0 = b.scrollTop;
        b.scrollTop += n.getBoundingClientRect().top - b.getBoundingClientRect().top - 12; const r = n.getBoundingClientRect(), br = b.getBoundingClientRect(), x = r.left + Math.min(r.width / 2, 40), y = r.top + Math.min(r.height / 2, 14), e = document.elementFromPoint(x, y);
        const out = { top: Math.round(r.top - br.top), atEnd: b.scrollTop >= b.scrollHeight - b.clientHeight - 1, hit: !!e && (e === n || n.contains(e)), by: e ? (e.id || e.className) : null }; b.scrollTop = s0; return out; });
      check(P + "and with the lift's name scrolled to the top of the screen (as far as the screen scrolls), nothing covers it (the stuck chip and its band did)", !!name && name.top >= 8 && (name.top <= 16 || name.atEnd) && name.hit, JSON.stringify(name));
      // the chip goes after 15 minutes: Log Set must stay put, so the screen needs room to scroll back by the chip and its gap
      const back = await M(() => { const b = document.querySelector('#wm .wm-body'), c = document.getElementById('wmRestChip'); return { scroll: b.scrollTop, need: c ? c.offsetHeight + 8 : null }; });
      await ff(15 * 60000); await page.waitForTimeout(150);
      const s4 = await st(), y4 = (await rect('#wmLog')).t;
      check(P + 'after 15 minutes "Rest done … ago" goes, and Log Set stays where it was on the screen', !!s4 && !s4.chip && back.need > 0 && back.scroll >= back.need && Math.abs(y4 - y3) <= 1, JSON.stringify([s4 && s4.chip, back, y3, y4]));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
      // How to with "Rest done … ago" on: the controls go to the top, with no gap left for a pill that is not stuck there
      await ctx.close(); ctx = null;
      await open({}); await startLive();
      await M(() => document.getElementById('wmLog').scrollIntoView({ block: 'center' })); await tap('#wmLog');
      const l2 = (await st()).rest.left; await ff((l2 + 1) * 1000); await ff(6000); await page.waitForTimeout(100);
      const s5 = await st();
      await M(() => { document.querySelector('#wm .wm-body').scrollTop = 0; });
      await tap('#wmHowBtn'); await ff(300);
      const g = await M(() => { const b = document.querySelector('#wm .wm-body'), s = document.querySelector('#wm .wm-steps'); if (!b || !s || !document.getElementById('wmHow')) return null;
        const br = b.getBoundingClientRect(), sr = s.getBoundingClientRect(), hit = Array.from(s.querySelectorAll('button')).map(x => { const r = x.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + 4); return !!e && (e === x || x.contains(e)); });
        return { top: b.scrollTop, bodyTop: Math.round(br.top), stepsTop: Math.round(sr.top), hit }; });
      check(P + 'How to with "Rest done … ago": the weight and reps controls sit at the top of the screen, and can be tapped', !!(s5 && s5.chip && /^Rest done/.test(s5.chip.text)) && !!g && g.top > 0 && g.stepsTop >= g.bodyTop && g.stepsTop <= g.bodyTop + 16 && g.hit.length >= 2 && g.hit.every(Boolean), JSON.stringify([s5 && s5.chip, g]));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    await section('V', async () => {
      const P = B + ' V ';
      await open({});
      await go(page, 'train'); await ff(600); await tap('#planRowTitle'); await page.waitForSelector('#pvSheet'); await ff(400);
      await M(() => { window.__pvs = document.getElementById('pvStart'); });
      await M(() => window.__remoteSet('lab/ping', { n: 1 })); await ff(300); await M(() => window.__remoteSet('lab/ping', { n: 2 })); await ff(300);
      const same = await M(() => !!window.__pvs && window.__pvs.isConnected && document.getElementById('pvStart') === window.__pvs);
      check(P + 'a save that changes nothing on the open preview sheet leaves it alone: Start Workout is the same button', same);
      const n0 = await M(() => document.querySelectorAll('#pvList .pvrow').length);
      await M(p => { const d = JSON.parse(JSON.stringify(window.__store[p])); d.workout = d.workout.slice(0, -1); window.__remoteSet(p, d); }, 'profiles/tyson/plans/' + WED); await ff(300);
      const n1 = await M(() => document.querySelectorAll('#pvList .pvrow').length);
      check(P + 'a change the preview shows is drawn: the plan with one exercise fewer', n0 === WK.length && n1 === WK.length - 1, JSON.stringify([n0, n1]));
      await tap('#pvStart'); await page.waitForFunction(() => !!window.MorningLaps.wmState());
      check(P + 'Start Workout starts the live workout', !!(await st()));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    check(B + ' no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    await section('L', async () => {
      const P = B + ' L ';
      await open({});
      const acts = k => M(([d, k]) => JSON.parse(JSON.stringify(((window.__store['sessions/' + d] || {}).acts || []).filter(a => a.a === k))), [WED, k]);
      const saved = async k => { let a = []; for (let n = 0; n < 15 && !a.length; n++) { await ff(400); a = await acts(k); } return a; };
      await go(page, 'train'); await ff(600);
      await tap('#addBtn'); await page.waitForSelector('#addGrid');
      if (await M(() => !!document.querySelector('#modeSwitch [data-v="log"][aria-pressed="false"]'))) { await tap('#modeSwitch [data-v="log"]'); await ff(600); }
      await tap('#addCardio'); await page.waitForSelector('#cilogMin0');
      await tap('#cilogOpts0 [data-v="elliptical"]'); await page.fill('#cilogMin0', '20'); await ff(200);
      const f1 = await M(() => document.activeElement && document.activeElement.id);
      await tap('#cilogSave'); const a1 = await saved('elliptical'), ov1 = await M(() => window.MorningLaps.state.ov && window.MorningLaps.state.ov.type);
      check(P + 'Add > Cardio: minutes typed, then one tap on Log (the field still focused) saves it and closes the sheet', f1 === 'cilogMin0' && a1.length === 1 && a1[0].min === 20 && !ov1, JSON.stringify({ f1, a1, ov1 }));
      await tap('#addBtn'); await page.waitForSelector('#addGrid'); await tap('#addMore'); await page.waitForSelector('#moreCats');
      await tap('#moreCats [data-cat="walk"]'); await tap('[data-a="act"][data-k="walkeasy"]'); await page.waitForSelector('#actLog');
      await page.fill('#actMin', '25'); await ff(200);
      const f2 = await M(() => document.activeElement && document.activeElement.id);
      await tap('#actLog'); const a2 = await saved('walkeasy'), ov2 = await M(() => window.MorningLaps.state.ov && window.MorningLaps.state.ov.type);
      check(P + 'an activity\'s sheet: minutes typed, then one tap on Log saves it and closes the sheet', f2 === 'actMin' && a2.length === 1 && a2[0].min === 25 && !ov2, JSON.stringify({ f2, a2, ov2 }));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    await browser.close();
  }
  process.exit(finish('v42') ? 1 : 0);
})();
