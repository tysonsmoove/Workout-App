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
      await tap('#wmStartNow'); const s3 = await st();
      check(P + 'Start Now ends it, as before', s3.view === 'main' && !s3.rest && s3.log === 'Log Set 2', JSON.stringify(s3));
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

    check(B + ' no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    await browser.close();
  }
  process.exit(finish('v42') ? 1 : 0);
})();
