// Profiles, looks, pick-your-own logging, nutrition, competition, badges, storage paths, layouts.
// Run: node tests/app.test.js  (see tests/helpers.js for the local server it expects)
// Version 43: Morning Laps tracks workouts only. The nutrition, food, water and Fuel checks are retired by name (retired()).
const { hiOpen, chromium, check, retired, T, newPage, val, txt, has, fill, toastText, go, cssVar, score, overflow, fakeDb, finish, savedWait, liftSheet, pickDay } = require('./helpers');
require('./helpers').legacyDefault = true; // written before version 18: the lift log, the 7-day strip and the activity menu open in their sheets on demand
const SHOTS = process.env.ML_SHOTS ? process.env.ML_SHOTS + '/' : null;
const shot = (page, name, full) => SHOTS ? page.screenshot({ path: SHOTS + name, fullPage: !!full }) : Promise.resolve();
const seen = page => page.evaluate(() => window.__seen.slice());
const kv = (page, path) => page.evaluate(p => (JSON.parse(localStorage.getItem('ml.kv') || '{}'))[p] || null, path);
const pickDate = (page, d) => page.click('.datebar [data-date="' + d + '"]');
const switchTo = async (page, pid) => { await page.click('#whoBtn'); await page.click('[data-a="who-pick"][data-pid="' + pid + '"]'); await page.waitForFunction(p => window.MorningLaps.state.pid === p && document.getElementById('ov').hidden, pid); };
// wait for a toast containing `part` (an older toast may still be on screen); returns its text, or what is showing on timeout
const toastWith = (page, part) => page.waitForFunction(x => { const t = document.getElementById('toast'); return !t.hidden && t.textContent.includes(x) ? t.textContent : false; }, part, { timeout: 4000 }).then(h => h.jsonValue()).catch(() => txt(page, '#toast'));
const logAct = async (page, k, opts = {}) => {
  await page.click('.act[data-k="' + k + '"]'); await page.waitForSelector('#actLog');
  if (opts.min != null) await fill(page, '#actMin', opts.min);
  await page.click('#actLog'); await page.waitForSelector('#ov', { state: 'hidden' });
};

(async () => {
  const browser = await chromium.launch();
  let ctx, page;

  // ---------- E: profiles and looks ----------
  ({ ctx, page } = await newPage(browser, { me: null }));
  check('E chooser shows on a new phone', (await txt(page, '#ov')).includes('Who is logging?'));
  check('E nobody\'s log is drawn before a profile is picked', await page.evaluate(() => document.documentElement.classList.contains('nopid') && getComputedStyle(document.getElementById('main')).visibility === 'hidden'));
  await page.keyboard.press('Escape');
  check('E chooser cannot be dismissed without a pick', !(await page.$eval('#ov', e => e.hidden)));
  await shot(page, 'who.png');
  await page.click('[data-a="who-pick"][data-pid="jacquie"]'); await page.waitForSelector('.acts');
  check('E header shows Jacquie', (await txt(page, '#whoBtn')).includes('Jacquie'));
  check('E Jacquie defaults to pink', await cssVar(page, '--ah') === '334');
  check('E Jacquie gets the pick-your-own screen', await has(page, '.act[data-k="walkeasy"]') && !(await has(page, '#kindSeg')));
  await page.reload(); await page.waitForSelector('.acts');
  check('E phone remembers the profile', (await txt(page, '#whoBtn')).includes('Jacquie') && await page.$eval('#ov', e => e.hidden));
  await go(page, 'me');
  await page.click('[data-a="skin-preset"][data-v="ocean"]'); await page.waitForFunction(() => document.documentElement.style.getPropertyValue('--ah').trim() === '206');
  check('E preset color applies', await cssVar(page, '--ah') === '206');
  await switchTo(page, 'tyson');
  check('E Tyson keeps his own look', await cssVar(page, '--ah') === '3' && (await txt(page, '#whoBtn')).includes('Tyson'));
  check('E Tyson gets the lifting log', (await go(page, 'train'), await has(page, '#kindSeg')));
  await switchTo(page, 'jacquie');
  check('E look follows the profile back', await cssVar(page, '--ah') === '206');
  await go(page, 'me');
  await page.$eval('#skinColor', el => { el.value = '#22aa66'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForFunction(() => document.documentElement.style.getPropertyValue('--ah').trim() === '150');
  check('E custom color applies and saves', (await kv(page, 'profiles/jacquie')).skin.custom === '#22aa66');
  await page.click('[data-a="skin-preset"][data-v="peony"]'); await page.waitForFunction(() => document.documentElement.style.getPropertyValue('--ah').trim() === '334');
  await page.click('[data-a="skin-set"][data-k="font"][data-v="soft"]'); await page.waitForFunction(() => document.documentElement.dataset.font === 'soft');
  check('E heading style applies and its font is requested', await has(page, 'link#font-soft'));
  await page.click('[data-a="skin-set"][data-k="shape"][data-v="round"]'); await page.click('[data-a="skin-set"][data-k="backdrop"][data-v="dots"]'); await page.click('[data-a="skin-set"][data-k="fx"][data-v="hearts"]');
  await page.waitForFunction(() => document.documentElement.dataset.backdrop === 'dots');
  check('E corners and backdrop apply', await page.evaluate(() => document.documentElement.dataset.shape === 'round' && document.documentElement.dataset.backdrop === 'dots'));
  await page.click('[data-a="avatar-set"][data-v="🌸"]'); await page.waitForFunction(() => document.getElementById('whoBtn').textContent.includes('🌸'));
  await fill(page, '[data-form="name"]', 'Jacq'); await page.click('[data-a="name-save"]'); await page.waitForFunction(() => document.getElementById('whoBtn').textContent.includes('Jacq'));
  check('E name and avatar show in the header', (await txt(page, '#whoBtn')).includes('🌸') && (await txt(page, '#whoBtn')).includes('Jacq'));
  await shot(page, 'me-pink.png', true);
  await page.reload(); await page.waitForSelector('#main .card');
  const prof = await kv(page, 'profiles/jacquie');
  check('E look persists across reload', await cssVar(page, '--ah') === '334' && await page.evaluate(() => document.documentElement.dataset.font === 'soft') && prof.skin.fx === 'hearts' && prof.name === 'Jacq');
  check('E other profile untouched', (await kv(page, 'profiles/tyson')) === null);
  await ctx.close();

  // ---------- F: pick-your-own logging ----------
  ({ ctx, page } = await newPage(browser, { me: 'jacquie' }));
  await page.click('.act[data-k="walkeasy"]'); await page.waitForSelector('#actLog');
  check('F activity sheet opens with default minutes', await val(page, '#actMin') === '15' && (await txt(page, '#actLog')) === 'Log 15 min');
  await shot(page, 'act-sheet.png');
  await page.click('#actLog'); const t1 = await toastWith(page, 'easy walk logged');
  check('F toast names the activity and the points', t1.includes('15 min of easy walk logged') && t1.includes('+22 pts'), t1);
  check('F counts as an active day', (await txt(page, '#dayLine')).includes('counts as an active day') && await txt(page, '#actCount') === '1/3' && await txt(page, '#minCount') === '15');
  check('F score is a third of Move plus personal best', (await score(page, 'jacquie')).total === 22);
  check('F first badge celebrated', (await seen(page)).includes('Green Flag'), JSON.stringify(await seen(page)));
  const rec1 = await kv(page, 'profiles/jacquie/sessions/2026-11-03');
  check('F stored under Jacquie, not in Tyson\'s log', rec1 && rec1.kind === 'activity' && rec1.acts.length === 1 && rec1.acts[0].min === 15 && await page.evaluate(() => !localStorage.getItem('ml.sessions') || localStorage.getItem('ml.sessions') === '{}'));
  await page.click('[data-a="act-edit"]'); await page.waitForSelector('#actLog');
  await page.click('[data-a="act-min"][data-d="5"]'); check('F stepper adds five', await val(page, '#actMin') === '20');
  await page.click('[data-a="act-feel"][data-v="good"]'); await page.click('#actLog'); await page.waitForSelector('#ov', { state: 'hidden' });
  check('F edit replaces the entry, no duplicate', (await kv(page, 'profiles/jacquie/sessions/2026-11-03')).acts.length === 1 && (await txt(page, '#todayRows')).includes('20 min · Just right'));
  await pickDate(page, '2026-11-02'); await logAct(page, 'stretchwake');
  check('F five minutes is logged but not yet a day', (await txt(page, '#dayLine')).includes('5 more min of movement to count') && await txt(page, '#actCount') === '1/3');
  await logAct(page, 'necksh');
  check('F two short sessions add up to a day', (await txt(page, '#dayLine')).includes('counts as an active day') && await txt(page, '#actCount') === '2/3');
  check('F three kinds earns variety', (await score(page, 'jacquie')).total === 43, JSON.stringify(await score(page, 'jacquie')));
  await pickDate(page, '2026-11-03'); await logAct(page, 'breathe');
  check('F recovery logs without adding active minutes', await txt(page, '#minCount') === '30' && (await txt(page, '#todayRows')).includes('recovery'));
  await page.click('[data-a="filter-quick"]');
  check('F quick filter hides long activities', !(await has(page, '.act[data-k="walkpark"]')) && await has(page, '.act[data-k="walkdinner"]'));
  await page.click('[data-a="filter-quick"]');
  await page.click('.act[data-k="walkpair"]'); await page.waitForSelector('#actLog'); await page.click('[data-a="act-fav"]'); await page.waitForSelector('[data-a="act-fav"].on'); await page.click('[data-a="ov-close"]');
  await page.click('[data-a="filter-fav"]');
  check('F favorites filter', (await page.$$('.act')).length === 1 && await has(page, '.act[data-k="walkpair"].fav'));
  await page.click('[data-a="filter-fav"]');
  await page.click('[data-a="surprise"]'); await page.waitForSelector('#actLog');
  check('F surprise me opens a suggestion', await has(page, '#actLog')); await page.click('[data-a="ov-close"]');
  await go(page, 'program');
  check('F plan tab explains the goal', (await txt(page, '#main')).includes('Move 3 days a week'));
  await page.click('[data-a="protect"][data-k="knee"]'); await page.waitForSelector('[data-a="protect"][data-k="knee"].on');
  await go(page, 'train');
  check('F protected area is flagged on activities that load it', (await txt(page, '.act[data-k="walkbrisk"] .aw')).includes('knees') && !(await has(page, '.act[data-k="walkeasy"] .aw')));
  const order = await page.$$eval('.act', els => els.map(e => e.dataset.k));
  check('F flagged activities sort below safe ones', order.indexOf('walkbrisk') > order.indexOf('recbike'), order.join(','));
  // version 34: nothing to log for a rest day. Nov 1 is before her first day (Nov 2), so it does not count at all
  await pickDate(page, '2026-11-01'); await page.waitForSelector('#restStatus');
  check('F an empty day before the start says so, with no rest button, and adds no active day', (await txt(page, '#restStatus')).startsWith('Nothing logged') && !(await has(page, '#addRest')) && await txt(page, '#actCount') === '2/3', await txt(page, '#restStatus'));
  await go(page, 'history'); await hiOpen(page, 'details.hi[data-hdate="2026-11-03"] summary');
  const h3 = await txt(page, 'details.hi[data-hdate="2026-11-03"]');
  check('F history shows what was done', h3.includes('Easy walk') && h3.includes('20 min · Just right') && h3.includes('active day'), h3);
  check('F by-activity summary', (await txt(page, '#main')).includes('By activity'));
  const beforeGoal = (await score(page, 'jacquie')).total;
  await go(page, 'program'); await page.click('[data-a="move-goal"][data-v="2"]'); await page.waitForSelector('[data-lock="goal"]');
  check('F lowering the goal does not move the week already running', await txt(page, '#actCount') === '2/3' && (await score(page, 'jacquie')).total === beforeGoal && (await txt(page, '[data-lock="goal"]')).includes('Starts Mon Nov 9'), await txt(page, '[data-lock="goal"]'));
  await go(page, 'me');
  check('F badges tally on Me', /^\d+ of \d+$/.test(await txt(page, '#badgeCount')) && Number((await txt(page, '#badgeCount')).split(' ')[0]) >= 1 /* version 34: no rest day is logged here any more */, await txt(page, '#badgeCount'));
  check('F earned badges are recorded on the profile', !!((await kv(page, 'profiles/jacquie')).badges || {}).green, JSON.stringify((await kv(page, 'profiles/jacquie')).badges));
  await go(page, 'program'); await page.click('[data-a="move-goal"][data-v="7"]'); await page.waitForFunction(() => document.querySelector('[data-a="move-goal"][data-v="7"]').classList.contains('on')); await go(page, 'me');
  await go(page, 'compete'); // version 26: the stats row is on Train and Compete only
  check('F raising the goal does not move this week either', await txt(page, '#actCount') === '2/3' && (await score(page, 'jacquie')).total === beforeGoal);
  await go(page, 'me');
  await page.evaluate(() => { window.__keepOv = true; }); await page.click('.badge[data-id="green"]'); await page.waitForSelector('#ov.center');
  check('F badge detail opens', (await txt(page, '#ov')).includes('Green Flag') && (await txt(page, '#ov')).includes('Earned'));
  await shot(page, 'badge-info.png'); await page.click('[data-a="ov-close"]');
  await ctx.close();

  // ---------- G: nutrition ----------
  // Version 43: the Fuel tab, food search and logging, water logging and the nutrition targets form are gone, so
  // their checks are retired by name; the weigh-in on Me stays.
  ({ ctx, page } = await newPage(browser, { me: 'tyson' }));
  retired('G placeholder targets are labelled', 'Version 43: nutrition targets (and their body form) are gone');
  retired('G half-filled form survives a re-render', 'Version 43: nutrition targets (and their body form) are gone');
  retired('G calorie estimate: Mifflin-St Jeor, light activity, minus 500', 'Version 43: nutrition targets (and their body form) are gone');
  retired('G water: men\'s guideline of 104 oz beats half body weight', 'Version 43: nutrition targets (and their body form) are gone');
  retired('G explanation names the method', 'Version 43: nutrition targets (and their body form) are gone');
  retired('G weight saved as a weigh-in', 'Version 43: nutrition targets (and their body form) are gone');
  retired('G under-18 age rejected', 'Version 43: nutrition targets (and their body form) are gone');
  retired('G thousands of foods loaded', 'Version 43: food search and food logging are gone');
  retired('G long names are not dropped from results', 'Version 43: food search and food logging are gone');
  retired('G search ranks the plain food first', 'Version 43: food search and food logging are gone');
  retired('G search: chicken breast', 'Version 43: food search and food logging are gone');
  retired('G search: brand item', 'Version 43: food search and food logging are gone');
  retired('G search: plural and word order', 'Version 43: food search and food logging are gone');
  retired('G a slow tap on a search result still opens it', 'Version 43: food search and food logging are gone');
  retired('G facts label for one banana', 'Version 43: food search and food logging are gone');
  retired('G quantity scales the label and the button', 'Version 43: food search and food logging are gone');
  retired('G item lands in Lunch and the ring updates', 'Version 43: food logging and calorie scoring are gone');
  retired('G quick add needs calories', 'Version 43: food search and food logging are gone');
  retired('G day inside the range is marked and scored', 'Version 43: food logging and calorie scoring are gone');
  retired('G create-a-food starts from the search text', 'Version 43: food search and food logging are gone');
  retired('G own food opens ready to add', 'Version 43: food search and food logging are gone');
  retired('G own food is searchable afterwards', 'Version 43: food search and food logging are gone');
  retired('G totals after three items, still in range', 'Version 43: food logging and calorie scoring are gone');
  retired('G editing an item rescales it in place', 'Version 43: food logging and calorie scoring are gone');
  retired('G removing an item', 'Version 43: food logging and calorie scoring are gone');
  retired('G whole-day facts available', 'Version 43: food logging and calorie scoring are gone');
  retired('G water adds up', 'Version 43: water logging and its points are gone');
  retired('G reaching the water goal is called out', 'Version 43: water logging and its points are gone');
  retired('G water goal scores a fifth of Water', 'Version 43: water logging and its points are gone');
  retired('G water can be corrected', 'Version 43: water logging and its points are gone');
  retired('G recent foods offered for one-tap re-add', 'Version 43: food search and food logging are gone');
  retired('G re-add lands in the chosen meal', 'Version 43: food search and food logging are gone');
  retired('G women\'s floor of 1,200 holds; water rises to half body weight', 'Version 43: nutrition targets (and their body form) are gone');
  retired('G doctor\'s numbers replace the estimate', 'Version 43: nutrition targets (and their body form) are gone');
  retired('G each profile keeps its own targets', 'Version 43: nutrition targets (and their body form) are gone');
  await switchTo(page, 'jacquie'); await go(page, 'me');
  await fill(page, '[data-form="weigh"][data-k="lb"]', 148.5); await page.click('[data-a="weigh-save"]'); await toastWith(page, 'Weigh-in logged');
  check('G weigh-in logged', (await kv(page, 'profiles/jacquie')).weighIns['2026-11-03'] === 148.5);
  await ctx.close();

  // ---------- H: competition ----------
  const seedComp = () => {
    if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
    const mk = (date, day, ex) => ({ v: 2, date, kind: 'strength', day, phase: 1, planned: Object.keys(ex), plannedBase: Object.keys(ex), swaps: {}, ex, qualifies: true, complete: true, treadmill: { minutes: 20, title: '' }, savedAt: date + 'T12:00:00Z' });
    localStorage.setItem('ml.sessions', JSON.stringify({ '2026-11-02': mk('2026-11-02', 'push', { chestpress: { w: 70, reps: [12, 12, 12] }, shoulderpress: { w: 50, reps: [10, 10, 10] } }) }));
    localStorage.setItem('ml.settings', JSON.stringify({ startDate: '2026-11-02', goal: 5, maxed: {}, swaps: {} }));
    localStorage.setItem('ml.kv', JSON.stringify({
      'profiles/jacquie/sessions/2026-11-02': { v: 2, date: '2026-11-02', kind: 'activity', acts: [{ id: 'a1', a: 'walkeasy', name: 'Easy walk', min: 15, feel: 'good', hurt: false, note: '', mv: true, at: '2026-11-02T12:00:00Z' }], savedAt: '2026-11-02T12:00:00Z', updatedAt: '2026-11-02T12:00:00Z' },
      'comp/settings': { start: '2026-11-02', stakes: '' }
    }));
  };
  ({ ctx, page } = await newPage(browser, { me: 'tyson', init: seedComp }));
  check('H one lift day against a five-day goal scores 18', (await score(page, 'tyson')).total === 18, JSON.stringify(await score(page, 'tyson')));
  check('H one walk against a three-day goal scores 22', (await score(page, 'jacquie')).total === 22);
  check('H header strip shows both scores', await txt(page, '#myScore') === '18' && await txt(page, '#theirScore') === '22');
  await go(page, 'compete');
  check('H lead line', (await txt(page, '#leadLine')).includes('Jacquie leads by 4'));
  check('H race lanes drawn for both', (await page.$$('.lane')).length === 2 && await page.$eval('.lane', e => e.style.getPropertyValue('--p') === '0.180'));
  const tips = await page.$$eval('.tip', els => els.map(e => e.textContent));
  check('H coach lists a lift day worth 17', tips.some(x => x.includes('Log your Pull lift day') && x.includes('+17')), tips.join(' | '));
  retired('H coach lists water and food', 'Version 43: food and water are no longer ways to gain points');
  check('H plan to pass is spelled out', (await txt(page, '#planLine')).includes('To pass Jacquie today: log your Pull lift day') && (await txt(page, '#planLine')).includes('35 to 22'), await txt(page, '#planLine'));
  await shot(page, 'compete.png', true);
  await page.click('[data-a="stakes-edit"]'); await fill(page, '#stakesIn', 'Loser cooks Sunday'); await page.click('[data-a="stakes-save"]'); await page.waitForFunction(() => document.getElementById('main').textContent.includes('Loser cooks Sunday'));
  check('H stakes saved', (await kv(page, 'comp/settings')).stakes === 'Loser cooks Sunday');
  // Version 43: Tyson took the lead here with water and food logged on the Fuel tab, which is gone. He takes it with the
  // coach's top tip instead, his Pull lift day (treadmill and two lifts: 18 + 17 = 35, the "35 to 22" above); the lead
  // change and the checks that follow from it are the same
  retired('H doing the water tip adds exactly its points', 'Version 43: water logging is gone (the lift tip is checked instead)');
  retired('H food in range puts Tyson ahead', 'Version 43: food logging is gone (the lift tip puts Tyson ahead instead)');
  await go(page, 'train');
  await fill(page, '#tmMin', 20); await fill(page, '#w-latpull', 80); await fill(page, '#r-latpull-0', 10); await fill(page, '#w-seatedrow', 70); await fill(page, '#r-seatedrow-0', 10); await page.click('h1'); await page.click('#saveBtn');
  await savedWait(page);
  await page.waitForFunction(() => window.__seen.some(x => x.includes('takes the lead')), null, { timeout: 4000 }).catch(() => {});
  check('H doing the lift tip adds exactly its points', (await score(page, 'tyson')).total === 35, JSON.stringify(await score(page, 'tyson')));
  check('H lead change is celebrated', (await seen(page)).includes('Tyson takes the lead'), JSON.stringify(await seen(page)));
  await switchTo(page, 'jacquie'); await go(page, 'compete');
  check('H Jacquie sees she trails and how to answer', (await txt(page, '#leadLine')).includes('Tyson leads by 13') && (await txt(page, '#planLine')).includes('To pass Tyson today: move for 10 minutes today'), await txt(page, '#leadLine') + ' / ' + await txt(page, '#planLine'));
  await go(page, 'train'); await page.evaluate(() => { window.__keepOv = true; });
  await page.click('.act[data-k="walkdinner"]'); await page.waitForSelector('#actLog'); await page.click('#actLog'); await page.waitForSelector('#ov.center');
  check('H a ten-minute walk retakes the lead', (await txt(page, '#ov')).includes('Jacquie takes the lead') && (await score(page, 'jacquie')).total === 38, (await txt(page, '#ov')) + ' ' + (await score(page, 'jacquie')).total);
  await shot(page, 'lead-change.png');
  check('H celebration canvas is live', await page.evaluate(() => { const c = document.getElementById('fx'); return c.width > 0 && c.height > 0; }));
  await ctx.close();
  // the following Monday: last week's result is announced once, and the season tally shows it
  ({ ctx, page } = await newPage(browser, { me: 'jacquie', init: seedComp, time: T('2026-11-09T12:00:00Z') }));
  const prov = await toastWith(page, 'Last week');
  check('H Monday: last week is only provisional, with no winner overlay', prov.includes('Last week: provisional, Jacquie leads 22–18 · late entries count through Tuesday') && !(await seen(page)).some(x => x.includes('wins')), prov + ' ' + JSON.stringify(await seen(page)));
  check('H new week starts at zero', (await score(page, 'jacquie')).total === 0);
  await go(page, 'compete');
  check('H Monday: no win is counted yet, and the week is marked provisional', (await txt(page, '#main')).includes('Jacquie 0 – 0 Tyson') && (await txt(page, '.weeks')).includes('Week of Nov 2') && (await txt(page, '.weeks')).includes('provisional') && (await txt(page, '#provLine')).includes('Provisional: Jacquie leads 22–18'), await txt(page, '#seasonCard'));
  await go(page, 'me');
  check('H Monday: no winner badge before the result is final', await has(page, '.badge[data-id="win1"].locked'));
  await page.reload(); await page.waitForSelector('#main .card');
  check('H result is not announced twice', !(await seen(page)).some(x => x.includes('wins')));
  await go(page, 'compete');
  check('H last week stays open for late entries on Monday', (await txt(page, '.weeks')).includes('open through Tue') && (await kv(page, 'results/2026-11-02')) === null);
  await ctx.close();
  // Wednesday: the result is closed and stored; changing a goal afterwards cannot rewrite it
  ({ ctx, page } = await newPage(browser, { me: 'jacquie', init: seedComp, time: T('2026-11-11T12:00:00Z') }));
  await page.waitForFunction(() => !!(JSON.parse(localStorage.getItem('ml.kv') || '{}'))['results/2026-11-02']);
  const fin = await kv(page, 'results/2026-11-02');
  check('H result is stored as final after Tuesday', fin.final === true && fin.jacquie === 22 && fin.tyson === 18 && fin.winner === 'jacquie');
  await page.waitForFunction(() => window.__seen.some(x => x.includes('wins')), null, { timeout: 4000 }).catch(() => {});
  check('H Wednesday: the final winner is announced', (await seen(page)).includes('Jacquie wins, 22 to 18'), JSON.stringify(await seen(page)));
  await go(page, 'compete');
  check('H season tally counts the final week', (await txt(page, '#main')).includes('Jacquie 1 – 0 Tyson'));
  await go(page, 'me');
  check('H winner earns the Checkered Flag once it is final', await has(page, '.badge[data-id="win1"]:not(.locked)'));
  await go(page, 'program'); await page.click('[data-a="move-goal"][data-v="7"]'); await page.waitForFunction(() => document.querySelector('[data-a="move-goal"][data-v="7"]').classList.contains('on'));
  await go(page, 'compete');
  check('H a later goal change does not rewrite a final week', (await txt(page, '.weeks')).includes('Jacquie 22–18') && !(await txt(page, '.weeks')).includes('open through Tue'), await txt(page, '.weeks'));
  await ctx.close();

  // ---------- J: account storage paths, sync, failure ----------
  ({ ctx, page } = await newPage(browser, { me: 'jacquie', init: fakeDb }));
  await page.waitForFunction(() => window.MorningLaps.state.storage === 'db');
  check('J no browser-only banner when the account store answers', !(await txt(page, '#main')).includes('Saving in this browser only'));
  await logAct(page, 'walkeasy'); await page.waitForFunction(() => !!window.__store['profiles/jacquie/sessions/2026-11-03']);
  check('J Jacquie\'s activity goes to her own path', await page.evaluate(() => window.__store['profiles/jacquie/sessions/2026-11-03'].acts.length === 1 && !window.__store['sessions/2026-11-03']));
  retired('J water goes to her food log', 'Version 43: water logging is gone');
  await go(page, 'me'); await page.click('[data-a="skin-preset"][data-v="lilac"]'); await page.waitForFunction(() => { const d = window.__store['profiles/jacquie']; return !!(d && d.skin && d.skin.preset === 'lilac'); });
  check('J look is stored on the profile, so it follows her to any phone', true);
  await switchTo(page, 'tyson'); await go(page, 'train');
  await fill(page, '#tmMin', 20); await page.click('#saveBtn'); await page.waitForFunction(() => !!window.__store['sessions/2026-11-03']);
  check('J Tyson\'s log stays at its original path', await page.evaluate(() => window.__store['sessions/2026-11-03'].kind === 'cardio' && !window.__store['profiles/tyson/sessions/2026-11-03']));
  await savedWait(page, 'synced');
  // Version 43: the refused save and the retry used the water chips on the Fuel tab, which are gone. The same one-tap
  // save (write() in the store: the old value back and "Could not save" when the store refuses) is the weigh-in on Me
  await go(page, 'me'); await page.evaluate(() => { window.__failSet = true; });
  await fill(page, '[data-form="weigh"][data-k="lb"]', 201); await page.click('[data-a="weigh-save"]'); const tfail = await toastWith(page, 'Could not save');
  const wFail = await page.evaluate(() => { const d = window.__store['profiles/tyson']; return { app: window.MorningLaps.P('tyson').weighIns['2026-11-03'], store: d && d.weighIns ? d.weighIns['2026-11-03'] : undefined }; });
  check('J a refused save says so and puts the old value back', tfail.includes('Could not save') && wFail.app === undefined && wFail.store === undefined, tfail + ' ' + JSON.stringify(wFail));
  await page.evaluate(() => { window.__failSet = false; });
  await fill(page, '[data-form="weigh"][data-k="lb"]', 201); await page.click('[data-a="weigh-save"]');
  await page.waitForFunction(() => { const d = window.__store['profiles/tyson']; return !!(d && d.weighIns && d.weighIns['2026-11-03'] === 201); }, null, { timeout: 4000 }).catch(() => {});
  const wOk = await page.evaluate(() => { const d = window.__store['profiles/tyson']; return { app: window.MorningLaps.P('tyson').weighIns['2026-11-03'], store: d && d.weighIns ? d.weighIns['2026-11-03'] : undefined }; });
  check('J retry succeeds', wOk.store === 201 && wOk.app === 201, JSON.stringify(wOk));
  await ctx.close();

  // ---------- L: the other phone, and reduced motion ----------
  ({ ctx, page } = await newPage(browser, { me: 'tyson', init: fakeDb }));
  await page.waitForFunction(() => window.MorningLaps.state.storage === 'db');
  await go(page, 'me');
  // Version 43: the nutrition targets form (its age field) is gone, so the typing is done in the weigh-in field on Me
  await page.focus('[data-form="weigh"][data-k="lb"]'); await page.keyboard.type('3');
  await page.evaluate(() => window.__remoteSet('profiles/jacquie/sessions/2026-11-03', { v: 2, date: '2026-11-03', kind: 'activity', acts: [{ id: 'r1', a: 'walkeasy', name: 'Easy walk', min: 15, feel: null, hurt: false, note: '', mv: true, at: 'x' }], savedAt: 'x', updatedAt: 'x' }));
  await page.keyboard.type('5');
  check('L typing survives a write arriving from the other phone', await val(page, '[data-form="weigh"][data-k="lb"]') === '35' && await page.evaluate(() => document.activeElement.dataset.k === 'lb'));
  await page.click('h1'); const ageAfter = await val(page, '[data-form="weigh"][data-k="lb"]');
  await go(page, 'compete'); // version 26: the score row is on Train and Compete only
  await page.waitForFunction(() => document.getElementById('theirScore') && document.getElementById('theirScore').textContent === '22', null, { timeout: 4000 }).catch(() => {});
  check('L the partner\'s activity shows up without a reload', await txt(page, '#theirScore') === '22' && ageAfter === '35');
  await ctx.close();
  ({ ctx, page } = await newPage(browser, { me: 'jacquie', reducedMotion: 'reduce' }));
  await logAct(page, 'walkeasy');
  check('L reduced motion: logging works and no confetti is drawn', (await score(page, 'jacquie')).total === 22 && await page.evaluate(() => document.getElementById('fx').width === 300));
  await ctx.close();

  // ---------- M: Apple Health import ----------
  ({ ctx, page } = await newPage(browser, { me: 'jacquie' }));
  const parse = t => page.evaluate(x => window.MorningLaps.parseHealthPaste(x), t);
  const PASTE = 'Morning Laps\ndate: 2026-11-03\nexercise: 42.000000\nsteps: 8,421\nactive: 512.3 kcal\nwater: 64 fl oz\nweight: 148.5 lb\n';
  const p1 = await parse(PASTE);
  // Version 43: a water line from an older shortcut is read and left out (not an unknown line)
  check('M parser reads a full paste', p1.date === '2026-11-03' && JSON.stringify(p1.vals) === JSON.stringify({ exercise: 42, steps: 8421, active: 512, weight: 148.5 }) && p1.unknown.length === 0, JSON.stringify(p1));
  const p2 = await parse('water: 1.5 L\nweight: 70 kg\ndistance: 5 km\nexercise: 1 hr');
  check('M parser converts metric and hour units', p2.vals.water === undefined /* Version 43: water is left out */ && p2.vals.weight === 154.3 && p2.vals.distance === 3.1 && p2.vals.exercise === 60, JSON.stringify(p2.vals));
  const p3 = await parse('water:\n8\n16\n12\nsteps: 1,200\n800');
  // Version 43: water samples are left out
  check('M parser adds up several samples of a total', p3.vals.water === undefined /* Version 43: water samples are left out */ && p3.vals.steps === 2000, JSON.stringify(p3.vals));
  check('M parser reads other date styles', (await parse('date: Nov 3, 2026\nsteps: 5')).date === '2026-11-03' && (await parse('date: 11/3/26\nsteps: 5')).date === '2026-11-03' && (await parse('date: 3 November 2026\nsteps: 5')).date === '2026-11-03');
  const p4 = await parse('hello world\nweight:\nsteps: 100\nweight: 5');
  check('M parser skips blanks, noise and impossible values', p4.vals.steps === 100 && p4.vals.weight === undefined && p4.unknown.length === 2, JSON.stringify(p4));
  await logAct(page, 'walkeasy');
  await page.click('[data-a="health"]'); await page.waitForSelector('#hkText');
  check('M import sheet names whose log it fills, and waits for a paste', (await txt(page, '.ov-head')).includes('Into Jacquie') && await page.$eval('#hkGo', b => b.disabled));
  await fill(page, '#hkText', PASTE);
  const prev = await txt(page, '#hkPreview');
  check('M preview shows only the minutes not already logged by hand', prev.includes('Watch exercise: 42 min') && prev.includes('You logged 15 min by hand, so 27 more are added') && prev.includes('For Tue Nov 3'), prev);
  // Version 43: no water row
  check('M preview lists water, weight and totals', !prev.includes('Water') /* Version 43: no water row */ && prev.includes('Weight: 148.5 lb') && prev.includes('8,421 steps') && (await txt(page, '#hkGo')) === 'Import for today');
  await shot(page, 'health-import.png');
  await page.click('#hkGo'); const tm = await toastWith(page, 'Imported for today');
  // Version 43: no water is imported
  check('M import reports what it saved', tm.includes('27 min of movement') && !tm.includes('water') /* Version 43: no water is imported */ && tm.includes('weight 148.5 lb') && tm.includes('activity totals'), tm);
  const hrec = await kv(page, 'profiles/jacquie/sessions/2026-11-03');
  check('M movement lands as one Watch entry beside the manual one', hrec.acts.length === 2 && hrec.acts.find(a => a.id === 'hk-exercise').min === 27 && await txt(page, '#minCount') === '42');
  // Version 43: nothing is written to a food path
  check('M water, weigh-in and totals are stored', (await kv(page, 'profiles/jacquie/food/2026-11-03')) === null /* Version 43: nothing is written to a food path */ && (await kv(page, 'profiles/jacquie')).weighIns['2026-11-03'] === 148.5 && (await kv(page, 'profiles/jacquie/health/2026-11-03')).steps === 8421);
  check('M the day shows the Health totals', (await txt(page, '#hkLine')).includes('8,421 steps') && (await txt(page, '#hkLine')).includes('42 exercise min'));
  await page.click('[data-a="health"]'); await fill(page, '#hkText', PASTE);
  check('M pasting the same day again changes nothing', (await txt(page, '#hkPreview')).includes('Already imported') && (await txt(page, '#hkPreview')).includes('Already logged'));
  await page.click('#hkGo'); await page.waitForSelector('#ov', { state: 'hidden' });
  check('M no duplicate after a second import', (await kv(page, 'profiles/jacquie/sessions/2026-11-03')).acts.length === 2 && await txt(page, '#minCount') === '42');
  await logAct(page, 'walkpark');
  check('M logging more by hand shrinks the Watch top-up in the same save', !(await kv(page, 'profiles/jacquie/sessions/2026-11-03')).acts.some(a => a.id === 'hk-exercise') && await txt(page, '#minCount') === '45');
  // Version 43: the water row is gone, so a new weight is the row switched off below
  await page.click('[data-a="health"]'); await fill(page, '#hkText', PASTE.replace('water: 64 fl oz', 'water: 80 fl oz').replace('weight: 148.5 lb', 'weight: 150 lb'));
  check('M once hand-logged minutes cover the Watch total, the import adds nothing', (await txt(page, '#hkPreview')).includes('Already covered by the 45 min you logged by hand'));
  await page.click('[data-a="hk-toggle"][data-k="weight"]');
  check('M a row can be switched off', await page.$eval('[data-a="hk-toggle"][data-k="weight"]', b => b.getAttribute('aria-pressed') === 'false') && await val(page, '#hkText') !== '');
  await page.click('#hkGo'); await page.waitForSelector('#ov', { state: 'hidden' });
  const hrec2 = await kv(page, 'profiles/jacquie/sessions/2026-11-03');
  // Version 43: the skipped row is the weight (148.5 lb stays), and the food path is still never written
  check('M imported minutes are removed, not double counted; skipped water is untouched', !hrec2.acts.some(a => a.id === 'hk-exercise') && await txt(page, '#minCount') === '45' && (await kv(page, 'profiles/jacquie')).weighIns['2026-11-03'] === 148.5 && (await kv(page, 'profiles/jacquie/food/2026-11-03')) === null);
  await page.click('[data-a="health"]'); await fill(page, '#hkText', 'date: 2026-11-05\nsteps: 10');
  check('M a future date is refused', (await txt(page, '#hkPreview')).includes('has not happened yet') && await page.$eval('#hkGo', b => b.disabled));
  await fill(page, '#hkText', 'just some words');
  check('M unrecognizable text is refused with a reason', (await txt(page, '#hkPreview')).includes('Nothing here looks like Health numbers') && await page.$eval('#hkGo', b => b.disabled));
  await fill(page, '#hkText', 'date: 2026-11-02\nexercise: 12\nsteps: 3000'); await page.click('#hkGo'); await page.waitForSelector('#ov', { state: 'hidden' });
  check('M a paste for another day goes to that day and shows it', (await txt(page, '#today .daytitle')).includes('Mon Nov 2') && (await kv(page, 'profiles/jacquie/sessions/2026-11-02')).acts[0].min === 12 && await txt(page, '#actCount') === '2/3');
  await switchTo(page, 'tyson'); await go(page, 'train'); await pickDate(page, '2026-11-03');
  await page.click('[data-a="health"]'); await fill(page, '#hkText', 'date: 2026-11-03\nexercise: 50\nsteps: 9000\nweight: 199');
  check('M on the lifting program a day with no lift takes Watch minutes as a top-up', (await txt(page, '#hkPreview')).includes('Adds 50 min of movement to the day') && await has(page, '[data-a="hk-toggle"][data-k="move"]'));
  await page.click('#hkGo'); await page.waitForSelector('#ov', { state: 'hidden' });
  check('M Tyson gets totals, a weigh-in and the top-up as an activity day', (await txt(page, '#hkLine')).includes('9,000 steps') && (await kv(page, 'profiles/tyson')).weighIns['2026-11-03'] === 199 && await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('ml.sessions'))['2026-11-03']; return r.kind === 'activity' && r.acts.length === 1 && r.acts[0].id === 'hk-exercise' && r.acts[0].min === 50; }) && await txt(page, '#actCount') === '1/5');
  await fill(page, '#tmMin', 20); await fill(page, '#w-chestpress', 70); await fill(page, '#r-chestpress-0', 10); await fill(page, '#w-shoulderpress', 50); await fill(page, '#r-shoulderpress-0', 10); await page.click('h1'); await page.click('#saveBtn');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('ml.sessions'))['2026-11-03'].kind === 'strength');
  check('M saving a lift that day shows the Watch minutes instead of adding them', await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('ml.sessions'))['2026-11-03']; return !r.acts && r.treadmill.minutes === 20; }) && (await txt(page, '#hkLine')).includes('50 exercise min'));
  await go(page, 'me');
  check('M shortcut steps are in the app', (await txt(page, '#healthCard')).includes('Find Health Samples') && (await txt(page, '#healthCard')).includes('yyyy-MM-dd'));
  retired('M Fuel tab has the import button too', 'Version 43: the Fuel tab is gone');
  await ctx.close();
  ({ ctx, page } = await newPage(browser, { me: 'jacquie', width: 375, height: 667 }));
  await page.click('[data-a="health"]'); await fill(page, '#hkText', PASTE);
  check('M import sheet fits a small phone', await page.evaluate(() => { const r = document.querySelector('.ov').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && document.documentElement.scrollWidth <= document.documentElement.clientWidth; }));
  await ctx.close();

  // ---------- K: layouts ----------
  for (const [w, h, name] of [[375, 667, '375'], [390, 844, '390'], [430, 932, '430'], [844, 390, 'landscape'], [1280, 800, 'desktop']]) {
    for (const who of ['tyson', 'jacquie']) {
      ({ ctx, page } = await newPage(browser, { width: w, height: h, me: who, init: seedComp, scheme: name === '430' ? 'dark' : 'light' }));
      const bad = [];
      // Version 43: Fuel is gone
      for (const tab of ['train', 'program', 'history', 'compete', 'me']) { /* Version 43: Fuel is gone */ await go(page, tab); const o = await overflow(page); if (o > 0) bad.push(tab + ':' + o); if (name === '390' || name === '430') await shot(page, 'k-' + name + '-' + who + '-' + tab + '.png', tab === 'me'); }
      check('K ' + name + ' ' + who + ': no sideways scroll on any tab', !bad.length, bad.join(' '));
      retired('K ' + name + ' ' + who + ': food sheet fits the screen', 'Version 43: the food sheet is gone (the Add sheet is checked instead)');
      // Version 43: a bottom sheet still has to fit at every size: the Add sheet on Train, with the same bounds
      await go(page, 'train'); await page.click('#addBtn'); await page.waitForSelector('#addGrid');
      const addSheet = await page.evaluate(() => { const r = document.querySelector('#ov .ov').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; });
      check('K ' + name + ' ' + who + ': add sheet fits the screen', addSheet);
      await ctx.close();
    }
  }

  await browser.close();
  process.exit(finish('profiles, fuel, compete') ? 1 : 0);
})().catch(e => { console.error('HARNESS ERROR', e); process.exit(2); });
