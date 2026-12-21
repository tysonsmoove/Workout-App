// Version 43 checks: Morning Laps tracks workouts only. Fuel, food and water logging are gone; the old food documents stay
// in the account, untouched, read only for the backup and for the weeks still scored with the earlier rules; from the
// week of Dec 21 a week is 100 points from workouts (Move 77 + Bonus 23).
// Runs in WebKit as an iPhone 15 (Playwright's device profile: touch, real taps) and in Chromium (390 x 844, touch),
// with fakeDb handing back deep-frozen data (helpers.js, version 38), every database call logged by a wrapper around
// claude.use("db") (DBLOG below), and the sample and downloads abilities stubbed (helpers.js).
//   T  four tabs, Train, Coach, Compete, Me, in that order; no Fuel anywhere; each tab opens by a real tap with the bar's
//      highlight and the title on it, at least 44 px and inside the bar; #fuel (an old link, a phone left on Fuel, a
//      page reloaded there) opens Train and the address becomes #train
//   W  text search over every screen, for both people, with every old food shape in the account: Train (the check-in
//      previews, the Add sheet and what it leads to, the lift sheet, every activity sheet, the day sheets, the month
//      view, a past day's recap, the live workout from start to the saved screen), Program and its screens, History and
//      an open day, Coach (Me, Team, what the coach knows, the Today pin, the workout preview), Compete (How it works,
//      the score breakdown, what's on the line, the countdown), Me (Health, Workout, Backup, Reminders, Looks, a badge,
//      who is using this phone, the Health import with an old shortcut's water line), the Sunday evening note and night
//      list, last week's recap and the week-final pop-ups; every sheet's text is kept as it opens or changes (OVREC).
//      Fails on food, fuel, calorie(s), kcal, protein, macro(s),
//      carbs, meal(s) or water outside the phrases in STAYS, and on "active calories" / "active cal" (Apple Health's
//      exercise energy is called Active Energy, Apple's own name: Tyson, Dec 18); none of the old logs' names (Qx43 ...)
//      may show anywhere
//   N  foods.json and restaurants.json are never requested, and nothing beyond the page and the web font is fetched,
//      over a whole session that visits every tab, makes a backup and opens the Health import
//   L  the food family (FOOD_PATH in src/00-core.js) is never subscribed: no listener at startup, no collection
//      listener; the only reads are single days of the weeks still scored with the earlier rules, each read once after
//      the page is ready and let go; the backup reads the seven old collections once each, while it is made, and lets
//      each go; a second backup reads nothing again; once every earlier-rules week is final nothing reads food at all
//   O  old docs are harmless: every old food shape (Version 1 days, full items, water-only days, days without items,
//      items without numbers, saved meals, shared foods, restaurants and chain fixes, meal preps) plus old profile fields
//      (doctor targets, the water reminder, food badges): no page error, no console error, no safety banner, every tab
//      draws for both people, every old doc byte-for-byte as it was with no write or delete to a food-family path, the
//      writes this version makes keep the fields older versions read, and Download a backup and Copy backup still
//      carry every one of them, preps too; this morning's coach chat from a Version 42 phone (food Done rows, a food
//      save, calorie, protein and water reminder settings, Open Fuel, a menu) draws as plain text with no button and is
//      never written; no food or water badge shows, even one earned before; food-family copies kept only in this
//      browser are never offered or imported and stay in the browser as they were
//   C  the coach, for both people (each in their own style): "I had a burger for lunch" gets one short reply (the AI is mocked to give the kind reply of
//      COACH_STYLE in 78-chat.js), no Done card, log card or other card, and no write but the chat thread's own
//      documents (the message, the reply, and the day's hello saved with the first message); log_it with a food, water,
//      estimate, label, prep, drink or meal entry, a food or water edit or delete, or a food move is refused with
//      LOG_KIND_ERR (87-coachlog.js) and nothing is written; no food tool in the list (no find_food, save_food), no tool
//      description or schema offering food, calories, protein or Fuel, every tool description under 1024 bytes, the
//      kind-reply rule in the prompt word for word and none of the old logs; no foods.json or restaurants.json is
//      requested during the two food messages
//   S  scoring: a week before Dec 14 with a stored final result is frozen (a late entry moves nothing); the publish
//      week (Dec 14 to 20) keeps the old rules (Move 50, Fuel and Water from the old food logged before publish, Bonus
//      15), food saved later by an older phone adds nothing in the visit, Compete shows "This week keeps the rules it
//      started with ..." and the "Starts Mon Dec 21" chip, and the week closes with those numbers; the week of Dec 21 is
//      Move 77 (program 46 + 31, pick-your-own 77) + Bonus 23 (8 / 8 / 7), whole points, a full week reaches 100, even
//      when an older phone locked it as scoring 2; Move 77 fills the Move score (the team week reads it); the snapshot it
//      locks is scored 3 and carries the earlier nutrition targets; How it works states the rule and "Weeks before Dec 21 kept the rules
//      they were scored with."; both people, on both plans; the arithmetic is in the comments
//   U  the stair stepper (Tyson, Dec 18; the Healthplex has one): in Add > Cardio for both people, after the elliptical,
//      and the Cardio tile names it; Tyson logs one from the Cardio sheet and it saves as stairstep with its name;
//      Jacquie finds "Stair stepper, easy" under Easy cardio (10 min, gentle, the stairs icon, "Go easy" for her
//      knees when she protects them) and logs it; a live stair stepper runs as a timer; the coach's Healthplex line and
//      its activity list name it, and every tool description stays under 1024 bytes
//   V  a coach tip's label (read by VoiceOver) has one period before "Tap to open the chat", not two (V43-8)
//   M  the app's own scroll never shrinks the tab bar (V43-10): back on Me, which opens at its place 900 px down, with the
//      phone busy for 600 ms before the scroll event lands, the bar stays full size; scrolling on down by hand still
//      shrinks it and scrolling up brings it back
//   B  the tab bar inside the artifact viewer (V43-9; Tyson's iPhone, Sat Dec 19: the bar was below the screen and could not be
//      tapped): the app in a frame from another site under a 98 px header, as the Claude app draws it, at iPhone 15 size,
//      Sat 2:21 pm, Train > Log with the check-in. On each tab (reached by a real tap on the bar), after the page scrolls
//      down and up, the host scrolls a 1600 px frame (to the end first, then back), the same with no header, a return from
//      another app with the header gone and then back, turning sideways and back, and a reload; then a tap in the coach's
//      text box and the keyboard closing: the whole bar sits at the bottom of what shows (12 px above it), inside the
//      screen, and the host's and the frame's hit tests at each button's centre land on that button, within 800 ms (of
//      the app being ready, after a load or reload). While the page counts as hidden its observers say nothing, as on the
//      iPhone, so only the way back can put the bar right. Then Top (Me > Tab bar position): with Me scrolled down the bar
//      shows below the header and every button answers (V43-12); and with a live workout made small, the pill sits at the
//      bottom of what shows and a real tap on it opens the workout (V43-11)
//   P  startup: goto to the first #main .card and to state.ready, 3 runs, the median printed and held under 4000 ms
//      (WebKit) / 3000 ms (Chromium), the web font answered locally; the listeners opened at startup are fewer than Version 42's (27 against 34)
// Run: node tests/v43.test.js   (ML_ONLY=W,S; ML_BROWSER=webkit or chromium; ML_STACK=1 prints a section's stack)
const fs = require('fs');
const { chromium, check, T, newPage, go, finish, fakeDb, capStub, pgOpen, pgClose, hiOpen, URL } = require('./helpers');
const { webkit, devices } = require('playwright');
const src = fs.readFileSync(__dirname + '/v26.test.js', 'utf8');
const { seedDocs, acct, STUB, at, plus, lift, tread, act, day, SETS } = new Function('T', 'fakeDb', 'capStub', src.slice(src.indexOf('const plus ='), src.indexOf('const kv = (page, path)')) + ';return { seedDocs, local, acct, STUB, WED, at, plus, lift, tread, act, day, SETS, HP };')(T, fakeDb, capStub);

const UID = 'u-v43';
const TUE = '2026-12-15';                                  // the publish week (Dec 14 to 20), a Tuesday
const pm = d => at(d).getTime() + 3.5 * 3600000;           // 15:30 in Indianapolis (at() is 12:00 EST)
const SUN_EVE = T('2026-12-21T01:00:00Z').getTime();       // Sun Dec 20, 20:00 in Indianapolis: the Sunday note and the night list
const WED3 = '2026-12-23', SUN3 = '2026-12-27';           // the first week scored 3
const ORIGIN = URL.replace(/^(https?:\/\/[^/]+).*$/, '$1');
// the food family, as src/00-core.js FOOD_PATH, plus the collections themselves
const FOOD_RE = /^(foods|restaurants|preps)(\/[^/]+)?$|^profiles\/[a-z]+\/(food|meals)(\/[^/]+)?$/;
const LOG_KIND_ERR = 'The app tracks workouts only now, so nothing about food or water can be logged. Log nothing for it: say once, briefly and kindly, that the app only tracks workouts now, and carry on with the workout side.';

/* ---------- W: the words that must not show, and the text that stays ---------- */
const BANNED_SRC = '\\b(food|foods|fuel|calorie|calories|kcal|protein|macros?|carbs|meal|meals|water)\\b';
// Text that stays (Tyson's list): workout and recovery advice that happens to use one of the words. Matched exactly
// (case and spacing aside) and taken out of a screen's text before the search; nothing else is allowed.
const STAYS = [
  'A short loop around the block after a meal. Ten minutes is plenty.',                                         // activity: walk after dinner (20-activities.js)
  'Swim or water walking',                                                                                     // activity name
  'Water takes weight off the joints. Walking laps in the shallow end counts.',                                // its description
  'Warm water, about 90°F, and very gentle. Walk slow widths of the therapy pool. It counts as movement.',     // therapy pool
  'Exercise in the pool. The water takes weight off the joints.',                                              // pool class
  'Keep it to 10–15 minutes, drink water after, and get out if you feel dizzy or unwell. Skip it after drinking alcohol.', // sauna safety (HEAT_NOTE)
  'Optional sauna or steam, 10 min. Drink water.',                                                             // check-in morning plan (62-ui-checkin.js)
  'Sauna, steam or whirlpool, 10 min. Drink water.',                                                           // check-in heat stage
  'Time. Step out, cool down and drink water.',                                                                // live heat stage done (65-workout.js)
  'Water bottle'                                                                                               // night list default (67-plan.js)
];
// Apple Health's exercise energy goes by Apple's own name, Active Energy (Tyson, Dec 18): "active cal" or "active
// calories" anywhere is a hit like the words above.
const OLD_SRC = '\\bactive cal(?:ories)?\\b';
const LEFT = 'Qx43'; // every old food, meal, food, restaurant and prep name below starts with this
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
function scan(text) {
  let s = String(text || '').replace(/\s+/g, ' ');
  STAYS.forEach(p => { s = s.replace(new RegExp(reEsc(p), 'gi'), ' '); });
  const hits = [], re = new RegExp(OLD_SRC + '|' + BANNED_SRC, 'gi'); let m;
  while ((m = re.exec(s))) hits.push(s.slice(Math.max(0, m.index - 40), m.index + m[0].length + 40).trim());
  return { hits, left: String(text || '').includes(LEFT) };
}
// What a screen says: what is drawn, the text of closed <details> (How it works and the set-up steps), and every
// aria-label, placeholder and title. What sits in a text box (typed by the suite: the Health paste) is taken out again,
// without touching the page (a style change inside a sheet would wake the sheet recorder below).
function grabText() {
  let body = document.body.innerText || '';
  document.querySelectorAll('textarea, input').forEach(f => { const v = String(f.value || ''); if (v.length > 2) body = body.split(v).join('\n'); });
  const parts = [body];
  document.querySelectorAll('details:not([open])').forEach(d => parts.push(d.textContent || ''));
  document.querySelectorAll('[aria-label],[placeholder],[title]').forEach(e => ['aria-label', 'placeholder', 'title'].forEach(a => { const v = e.getAttribute(a); if (v) parts.push(v); }));
  return parts.join('\n');
}

/* ---------- init scripts ---------- */
// every claude.use("db") call, logged: each onSnapshot (doc or collection, its path, whether the page was ready, the phase
// the suite marked, and whether it was let go) and each set or delete
function dbLog() {
  const u0 = window.claude && window.claude.use; if (!u0) return;
  const L = window.__dbLog = { subs: [], writes: [] };
  const ph = () => window.__phase || '';
  const rd = () => { try { return !!(window.MorningLaps && window.MorningLaps.state && window.MorningLaps.state.ready); } catch (e) { return false; } };
  const watch = (kind, path, ref) => ({ onSnapshot: (fn, err) => {
    const e = { kind, path, phase: ph(), ready: rd(), at: Date.now(), off: false, offPhase: '', snaps: 0 }; L.subs.push(e);
    const un = ref.onSnapshot(s => { e.snaps++; return fn(s); }, err);
    return () => { if (!e.off) { e.off = true; e.offPhase = ph(); } return typeof un === 'function' ? un() : undefined; };
  } });
  window.claude.use = async n => {
    const r = await u0(n); if (n !== 'db' || !r) return r;
    return {
      doc: p => { const d = r.doc(p); return Object.assign(watch('doc', p, d), {
        set: async x => { L.writes.push({ op: 'set', path: p, phase: ph(), at: Date.now() }); return d.set(x); },
        delete: async () => { L.writes.push({ op: 'delete', path: p, phase: ph(), at: Date.now() }); return d.delete(); } }); },
      collection: c => watch('col', c, r.collection(c))
    };
  };
}
const DBLOG = ';(' + dbLog.toString() + ')();';
// console.error from the first line of the page on (the suite's own console watcher starts after the page has loaded)
const CERR = ';window.__cerr=[];(()=>{const ce=console.error;console.error=function(...a){try{window.__cerr.push(a.map(x=>x&&x.message?x.message:String(x)).join(" "));}catch(e){}return ce.apply(this,a);};})();';
// W: every sheet's text is kept as it opens or changes; celebration pop-ups (centered) are read, then closed, as
// helpers.js's sweep does (window.__keepOv turns that sweep off)
function ovRec() {
  window.__keepOv = true; window.__ovTexts = []; const seen = new Set();
  window.addEventListener('DOMContentLoaded', () => {
    const ov = document.getElementById('ov'); if (!ov) return;
    const sweep = () => {
      if (ov.hidden) return;
      let body = ov.innerText || '';
      ov.querySelectorAll('textarea, input').forEach(f => { const v = String(f.value || ''); if (v.length > 2) body = body.split(v).join('\n'); }); // what was typed is not the app's text
      const parts = [body];
      ov.querySelectorAll('[aria-label],[placeholder],[title]').forEach(e => ['aria-label', 'placeholder', 'title'].forEach(a => { const v = e.getAttribute(a); if (v) parts.push(v); }));
      const t = parts.join('\n');
      if (t.trim() && !seen.has(t) && seen.size < 800) { seen.add(t); window.__ovTexts.push({ center: ov.classList.contains('center'), text: t }); }
      if (!ov.classList.contains('center')) return;
      const b = ov.querySelector('[data-a="ov-close"]'); if (b) b.click();
    };
    new MutationObserver(sweep).observe(ov, { childList: true, attributes: true, subtree: true, characterData: true });
    sweep();
  });
}
const OVREC = ';(' + ovRec.toString() + ')();';
// Copy backup: the clipboard, kept where the suite can read it (if this view refuses the stand-in, the app's own
// fallback shows the text in #backupText, which the suite reads instead)
const CLIP = ';try{Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async t=>{window.__clip=String(t);},readText:async()=>window.__clip||""}});}catch(e){}';

/* ---------- seeds ---------- */
const OLD_T = { kcal: 2400, lo: 1920, hi: 2640, waterOz: 104, protein: 133 }, OLD_J = { kcal: 1800, lo: 1440, hi: 1980, waterOz: 80, protein: 105 };
const wg = (ws, plan, goal, liftGoal, scoring, old) => Object.assign({ v: 1, ws, plan, goal, liftGoal, minMin: 10 }, old || {}, { scoring, lockedAt: ws + 'T13:00:00.000Z' });
const S_RESULTS = { '2026-10-26': [55, 40], '2026-11-02': [60, 62], '2026-11-09': [70, 65], '2026-11-16': [58, 58], '2026-11-23': [64, 50], '2026-11-30': [61, 58] };
const resultDoc = (ws, a, b) => ({ ws, tyson: a, jacquie: b, winner: a === b ? null : a > b ? 'tyson' : 'jacquie', played: true, final: true, teamWeek: false, closedAt: plus(ws, 9) + 'T12:00:00.000Z' });
const resultsThrough = last => { const x = {}; for (let ws = '2026-10-26'; ws <= last; ws = plus(ws, 7)) { const r = S_RESULTS[ws] || [50, 45]; x['results/' + ws] = resultDoc(ws, r[0], r[1]); } return x; };
const N14 = (kcal, p, fat, carbs) => [kcal, p, fat, carbs, 3, 6, 2, 0, 40, 520, 300, 80, 2.1, 0.4]; // the 14 numbers of a full item (NI order in 82-backup.js)
// Every shape the food family was ever written in (docs/ARCHITECTURE.md, "Old shapes the readers accept" and the field
// lists). Names start with Qx43, so a leftover anywhere on a screen is found.
const OLD_DOCS = () => ({
  // Version 1: no v, no meal, n is [cal, protein, carbs, fat]
  'profiles/tyson/food/2026-12-09': { date: '2026-12-09', items: [{ id: 'o1', name: 'Qx43 turkey wrap', qty: 1, unit: 'wrap', n: [450, 32, 40, 14] }], water: 24 },
  // every item field: USDA with grams, a restaurant item with its chain fix, a meal-prep serving, a label, an estimate
  'profiles/tyson/food/2026-12-14': { v: 1, date: '2026-12-14', items: [
    { id: 'o2', meal: 'b', name: 'Qx43 oatmeal', qty: 1.5, unit: 'cup', n: N14(300, 10, 6, 54), grams: 351, src: 'usda', sub: 'Oats, cooked', by: 'tyson' },
    { id: 'o3', meal: 'l', name: 'Qx43 chicken sandwich', qty: 1, unit: 'sandwich', n: [440, 28, 19, 41], grams: null, src: 'rest', rest: 'chickfila', restName: 'Chick-fil-A', rc: { g: 'sandwiches', mods: { pickles: 'no' }, n: 'Chicken Sandwich', v: 'r' }, by: 'tyson' },
    { id: 'o4', meal: 'd', name: 'Qx43 chili', qty: 1, unit: 'serving', n: [380, 30, 14, 28], src: 'prep', prep: 'p-zz1', by: 'tyson' },
    { id: 'o5', meal: 's', name: 'Qx43 granola bar', qty: 1, unit: 'bar', n: [200, 20, 7, 22], src: 'label', by: 'jacquie' },
    { id: 'o6', meal: 's', name: 'Qx43 apple', qty: 1, unit: 'medium', n: [95, 0.5, 0.3, 25], src: 'est' }
  ], water: 88, updatedAt: '2026-12-14T23:00:00.000Z' },
  // water only: no items at all
  'profiles/tyson/food/2026-12-10': { v: 1, date: '2026-12-10', water: 64 },
  // a day in a week that is final (when the suite stores its result): never read
  'profiles/tyson/food/2026-11-20': { v: 1, date: '2026-11-20', items: [{ id: 'o7', meal: 'd', name: 'Qx43 pasta', qty: 2, unit: 'cup', n: [420, 15, 6, 80] }], water: 32 },
  // items without numbers, and a null item; a day with items: null
  'profiles/jacquie/food/2026-12-11': { v: 1, date: '2026-12-11', items: [{ id: 'j9', meal: 'l', name: 'Qx43 side salad' }, null, { id: 'j10', name: 'Qx43 soup', n: null }], water: 30 },
  'profiles/jacquie/food/2026-12-15': { v: 1, date: '2026-12-15', items: null, water: 16 },
  'profiles/jacquie/food/2026-12-14': { v: 1, date: '2026-12-14', items: [{ id: 'j11', meal: 'b', name: 'Qx43 yogurt bowl', qty: 1, unit: 'bowl', n: [310, 18, 8, 40], src: 'usda', sub: '', by: 'jacquie' }], water: 48 },
  // saved meals: custom, a usual, and a restaurant order with a partial item
  'profiles/tyson/meals/m-zz1': { v: 1, name: 'Qx43 usual breakfast', items: [{ name: 'Qx43 oatmeal', qty: 1, unit: 'cup', n: N14(200, 7, 4, 36), grams: null, src: 'usda', sub: 'Oats, cooked' }], custom: true, usual: true, createdAt: '2026-11-02T13:00:00.000Z', updatedAt: '2026-11-20T13:00:00.000Z' },
  'profiles/tyson/meals/m-zz2': { v: 1, name: 'Qx43 drive-thru', items: [{ name: 'Qx43 chicken sandwich', qty: 1, unit: 'sandwich', n: [440, 28, 19, 41], grams: null, src: 'rest', sub: '', rest: 'chickfila', restName: 'Chick-fil-A', rc: { g: 'sandwiches', mods: { pickles: 'no' }, n: 'Chicken Sandwich', v: 'r' }, partial: 'bun' }], custom: false, usual: false, rest: 'chickfila', createdAt: '2026-11-10T18:00:00.000Z', updatedAt: '2026-11-10T18:00:00.000Z' },
  'profiles/jacquie/meals/m-zz3': { v: 1, name: 'Qx43 lunch box', items: [{ name: 'Qx43 side salad', qty: 1, unit: 'bowl', n: [150, 4, 9, 12], grams: null, src: 'est', sub: '' }], custom: true, usual: false, createdAt: '2026-11-05T17:00:00.000Z', updatedAt: '2026-11-05T17:00:00.000Z' },
  'profiles/jacquie/meals/m-zz4': { name: 'Qx43 tea and toast', items: [{ name: 'Qx43 toast', qty: 2, unit: 'slice', n: [160, 6] }] },
  // a shared food, a restaurant with its checked items, a chain's fixes
  'foods/fd-zz1': { name: 'Qx43 Greek yogurt', serving: '1 cup', n: N14(150, 20, 4, 8), src: 'label', by: 'jacquie', createdAt: '2026-11-01T12:00:00.000Z', updatedAt: '2026-11-01T12:00:00.000Z', updatedBy: 'jacquie' },
  'restaurants/r-zz1': { v: 1, name: 'Qx43 Taqueria', city: 'Speedway', items: [{ id: 'ri1', n: 'Qx43 al pastor taco', serv: '1 taco', k: 210, p: 12, c: 18, f: 9, checked: true, by: 'tyson', at: '2026-11-12T19:00:00.000Z' }], createdBy: 'tyson', createdAt: '2026-11-12T19:00:00.000Z', updatedAt: '2026-11-12T19:00:00.000Z' },
  'restaurants/fix-chickfila': { v: 1, chain: 'chickfila', fixes: { 'sandwiches/chicken': { k: 440, p: 28, c: 41, f: 19, na: 1400, by: 'tyson', at: '2026-11-10T18:00:00.000Z' } }, updatedAt: '2026-11-10T18:00:00.000Z' },
  // meal preps: one shared with servings left, one used up and private
  'preps/p-zz1': { v: 1, name: 'Qx43 chili', servings: 6, left: 3, per: { kcal: 380, p: 30, c: 28, f: 14 }, made: '2026-12-13', link: '', owner: 'tyson', shared: true, from: '', src: 'est', createdAt: '2026-12-13T22:00:00.000Z', updatedAt: '2026-12-14T23:00:00.000Z' },
  'preps/p-zz2': { v: 1, name: 'Qx43 overnight oats', servings: 4, left: 0, per: { kcal: 320, p: 14, c: 48, f: 8 }, made: '2026-12-01', link: 'https://example.com/oats', owner: 'jacquie', shared: false, from: 'p-zz0', src: 'label', createdAt: '2026-12-01T12:00:00.000Z', updatedAt: '2026-12-05T12:00:00.000Z' }
});
const OLD_ITEM_NAMES = ['Qx43 turkey wrap', 'Qx43 oatmeal', 'Qx43 chicken sandwich', 'Qx43 chili', 'Qx43 granola bar', 'Qx43 apple', 'Qx43 side salad', 'Qx43 yogurt bowl'];
// profile fields older versions wrote and read: doctor's targets, the afternoon water reminder, food badges, favorites
const OLD_PROFILE_T = { doctor: { kcal: 2300, protein: 150, waterOz: 110 }, reminders: { morning: '06:30', water: '10:00' }, prepDays: 3, favorites: ['fd-zz1'], badges: { lift1: '2026-10-26', water1: '2026-11-03', fuel1: '2026-11-04', triple: '2026-11-05' } };
const OLD_PROFILE_J = { doctor: { kcal: 1800, protein: 100, waterOz: 80 }, reminders: { morning: '07:15', water: '14:00' }, badges: { water1: '2026-11-03', fuel7: '2026-11-20' } };
// the food and water badges (30-score.js, Version 42's BADGES): gone from every screen, even when earned
const FOOD_BADGES = ['water1', 'water5', 'fuel1', 'fuel7', 'fuel5', 'triple'];
const FOOD_BADGE_NAMES = /First Fill|Winner.s Milk|First Bite|Food Journal|Dialed In|Triple Crown/;
// O only: this morning's coach chat, saved by a phone still on Version 42 (the shapes 8d6cfa0 wrote: 78-chat.js, 89-auto.js
// autoCommit and autoRows, 89-v31.js v31Card and autoCommit). Chat shows today's messages, so it is dated Tuesday 09:00.
// Every card is about food or water: a Done card with only food and water rows (no Edit on them, no Undo for them:
// 89-auto.js autoOldRow, autoUndoable), a held My foods save and saved-meal delete (no Do it, Delete or Keep), calorie,
// protein and water reminder setting cards (no Apply), and Open Fuel, a restaurant menu and the calorie setting (plain
// text: 89-v31.js v31OpenOk). Each must draw as plain text with no button, and the documents stay as they are.
const OLD_CHAT = pid => {
  const t0 = TUE + 'T14:00:00.000Z', t1 = TUE + 'T14:00:20.000Z', pre = 'profiles/' + pid + '/chat/';
  return {
    [pre + 'old-me']: { v: 1, role: 'me', text: 'Log oatmeal for breakfast and 16 oz of water', at: t0 },
    [pre + 'old-coach']: { v: 1, role: 'coach', text: 'Logged your breakfast and water.', at: t1, memory: 'Logged breakfast and water.', cards: [
      { id: 'oc1', kind: 'done', pid, applied: true, appliedAt: t1, title: 'Done: Qx43 oatmeal (300 cal, 10 g protein); water (16 oz)',
        rows: [{ day: '', date: TUE, text: 'Logged breakfast: 1 Qx43 oatmeal', num: '300 cal, 10 g protein', est: false, edit: 'food', ids: ['oc-f1'] },
          { day: '', date: TUE, text: 'Logged water: 16 oz', num: '', edit: 'fuel', id: null, ids: null }],
        undo: { items: [{ k: 'food', date: TUE, id: 'oc-f1', label: 'Qx43 oatmeal', after: '{"id":"oc-f1"}', fresh: true }, { k: 'water', date: TUE, delta: 16, label: 'water', after: 16, fresh: true }] } },
      { id: 'oc2', kind: 'xheld', pid, title: 'Asks first: Saved to My foods: Qx43 protein bar (200 cal, 20 g protein); Delete the saved meal "Qx43 usual breakfast"',
        lines: [{ t: 'xsave', what: 'food', mode: 'add', id: 'fd-oc', name: 'Qx43 protein bar', serving: '1 bar', n: N14(200, 20, 7, 22), fromLabel: false, date: TUE, text: 'Saved to My foods: Qx43 protein bar (200 cal, 20 g protein)' },
          { t: 'xdel', what: 'meal', id: 'm-zz1', path: 'profiles/' + pid + '/meals/m-zz1', date: TUE, text: 'Delete the saved meal "Qx43 usual breakfast"' }] },
      { id: 'oc3', kind: 'setting', pid, key: 'calories', value: 2200, title: 'Daily calorie target: 2,200 cal' },
      { id: 'oc4', kind: 'setting', pid, key: 'protein', value: 140, title: 'Daily protein target: 140 g' },
      { id: 'oc5', kind: 'setting', pid, key: 'reminder_water', value: '14:30', title: 'Water reminder time: 2:30 PM' },
      { id: 'oc6', kind: 'open', screen: 'fuel', arg: TUE, label: 'Open Fuel', title: 'Fuel, Tue Dec 15' },
      { id: 'oc7', kind: 'open', screen: 'menu', arg: 'r-zz1', label: 'Open menu', title: 'Qx43 Taqueria menu' },
      { id: 'oc8', kind: 'open', screen: 'setting', arg: 'calories', label: 'Open setting', title: 'Daily calorie target' }] }
  };
};
const WKS = ['shoulderpress', 'chestpress', 'seatedrow', 'cablelat', 'facepull', 'cablecurl', 'pushdown', 'latpull'];
const NOTE_J = { v: 1, ws: '2026-12-21', well: 'Two easy walks and a chair yoga day last week.', fix: 'Midweek was quiet: one short walk on Wednesday would help.', ahead: 'Three walks this week, one of them on Saturday.', plan: {}, at: '2026-12-20T23:30:00.000Z' };
const NOTE_REPLY = { well: 'A push day to start the week and steady treadmill work.', fix: 'Thursday was quiet: a short walk keeps the streak going.', ahead: 'Two lifts and a long walk this week.', plan: {} };
// W, O, C, N, P: the base account plus every old shape, today's lift planned for Tyson, Health imports (one from an
// older shortcut that also sent water) and last week's snapshots with their nutrition targets
const wDocs = () => seedDocs({
  tProfile: Object.assign({ tips: 'off', plan: 'program' }, OLD_PROFILE_T), jProfile: Object.assign({ tips: 'off' }, OLD_PROFILE_J),
  settings: { goal: 4, liftGoal: 2, split: 'full' },
  today: (kv, sessions) => {
    sessions['2026-12-14'] = lift('2026-12-14', 'push', 3, SETS('push', 5));
    return Object.assign(OLD_DOCS(), {
      ['profiles/tyson/plans/' + TUE]: { date: TUE, plan: 'lift', v: 1, workout: WKS.map(key => ({ key, reps: null, sets: null, w: null })) },
      'profiles/tyson/weekgoals/2026-12-07': wg('2026-12-07', 'program', 4, 2, 2, OLD_T), 'profiles/jacquie/weekgoals/2026-12-07': wg('2026-12-07', 'choice', 3, 3, 2, OLD_J),
      'profiles/tyson/health/2026-12-14': { v: 1, date: '2026-12-14', steps: 8200, exercise: 41, active: 512, water: 64, importedAt: '2026-12-14T23:00:00.000Z' },
      'profiles/jacquie/health/2026-12-14': { v: 1, date: '2026-12-14', steps: 6100, exercise: 25, active: 300, importedAt: '2026-12-14T23:00:00.000Z' },
      'profiles/jacquie/sessions/2026-12-14': day('2026-12-14', [act('2026-12-14', 'walkeasy', 'Easy walk', 20)]),
      'profiles/jacquie/notes/2026-12-21': NOTE_J
    });
  }
});
// L: the base account, every old shape, and final results through `last`
const lDocs = last => seedDocs({ tProfile: { tips: 'off', plan: 'program' }, jProfile: { tips: 'off' }, settings: { goal: 4, liftGoal: 2 }, today: () => Object.assign(OLD_DOCS(), resultsThrough(last)) });
// S: final results through Nov 30, last week's and this week's snapshots locked with scoring 2 and their targets, and
// the food that still counts in the publish week (see the arithmetic at section S)
const foodDay = (date, kcal, protein, water) => ({ v: 1, date, items: [{ id: 'sf-' + date, meal: 'l', name: 'Logged lunch', qty: 1, unit: 'serving', n: [kcal, protein, 0, 0] }], water });
const sDocs = o => seedDocs({
  tProfile: Object.assign({ tips: 'off', plan: 'program' }, o.t), jProfile: Object.assign({ tips: 'off', plan: 'choice', move: { goalDays: 3, minMinutes: 10, protect: [] } }, o.j),
  settings: { goal: 4, liftGoal: 2 },
  today: (kv, sessions) => {
    const x = resultsThrough('2026-11-30');
    x['profiles/tyson/food/2026-12-01'] = foodDay('2026-12-01', 2400, 150, 104); // inside a final week: never read, never counted
    ['2026-12-07', '2026-12-14'].forEach(ws => { x['profiles/tyson/weekgoals/' + ws] = wg(ws, 'program', 4, 2, 2, OLD_T); x['profiles/jacquie/weekgoals/' + ws] = wg(ws, 'choice', 3, 3, 2, OLD_J); });
    sessions['2026-12-14'] = lift('2026-12-14', 'push', 3, SETS('push', 5));
    x['profiles/jacquie/sessions/2026-12-14'] = day('2026-12-14', [act('2026-12-14', 'walkeasy', 'Easy walk', 20)]);
    x['profiles/tyson/food/2026-12-14'] = foodDay('2026-12-14', 2000, 140, 104);
    x['profiles/tyson/food/2026-12-15'] = foodDay('2026-12-15', 1000, 50, 52);
    x['profiles/jacquie/food/2026-12-14'] = foodDay('2026-12-14', 1500, 60, 40);
    if (o.v3) {
      sessions['2026-12-21'] = lift('2026-12-21', 'push', 3, SETS('push', 6));
      sessions['2026-12-23'] = lift('2026-12-23', 'pull', 3, SETS('pull', 6));
      sessions['2026-12-25'] = day('2026-12-25', [act('2026-12-25', 'walkeasy', 'Easy walk', 30)]);
      sessions['2026-12-26'] = tread('2026-12-26', 3);
      x['profiles/jacquie/sessions/2026-12-21'] = day('2026-12-21', [act('2026-12-21', 'walkeasy', 'Easy walk', 20)]);
      x['profiles/jacquie/sessions/2026-12-26'] = day('2026-12-26', [act('2026-12-26', 'chairyoga', 'Chair yoga', 15)]);
    }
    return Object.assign(x, o.more ? o.more() : {});
  }
});
const famOf = docs => { const out = {}; Object.keys(docs.kv).filter(p => FOOD_RE.test(p)).forEach(p => { out[p] = docs.kv[p]; }); return out; };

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
    // one phone. o: time, me, docs (a seedDocs result), dl ('ok' or 'null'), uid (false: not signed in), rec (keep
    // every sheet's text), pre / post (more init script, before the store / after the stubs)
    const open = async o => {
      if (ctx) { try { await ctx.close(); } catch (e) { /* already closed */ } ctx = null; }
      errors.length = 0;
      const pre = 'window.__dlMode=' + JSON.stringify(o.dl || 'ok') + ';' + (o.uid === false ? '' : 'window.__uid=' + JSON.stringify(UID) + ';') + CERR + (o.pre || '');
      const init = acct(o.docs, pre) + STUB + DBLOG + (o.rec ? OVREC : '') + (o.post || '');
      ({ ctx, page } = await newPage(browser, { time: o.time, me: o.me || 'tyson', device: bn === 'webkit' ? 'iPhone 15' : undefined, init }));
      watch(page); await ready(); await quiet(); return page;
    };
    const section = async (tag, fn) => {
      if (only && !only.includes(tag)) return;
      try { await fn(); } catch (e) { if (process.env.ML_STACK) console.log(e.stack); check(B + ' ' + tag + ' ran to the end', false, String(e && e.message || e).split('\n')[0]); }
      try { if (ctx) await ctx.close(); } catch (e) { /* already closed */ } ctx = null;
    };
    const M = (f, a) => page.evaluate(f, a);
    const ff = async ms => { await page.clock.fastForward(ms); await page.waitForTimeout(80); };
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
    // on the page and drawn (so a tap has something to land on)
    const has = sel => M(s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }, sel);
    const closeAll = async () => { await M(() => { const L = window.MorningLaps; for (let n = 0; L.state.ov && n < 8; n++) L.closeOv(); }); await ff(250); };
    const banners = () => M(() => { const e = document.getElementById('errBar'), f = document.getElementById('wmFail'); return { err: e && !e.hidden ? e.textContent : null, fail: f ? f.textContent : null, errs: window.MorningLaps.v37.errs.map(x => x.a + ': ' + x.msg) }; });
    const allErrors = async () => errors.concat(await M(() => (window.__cerr || []).slice()));
    const subs = () => M(() => JSON.parse(JSON.stringify(window.__dbLog.subs)));
    const writes = () => M(() => JSON.parse(JSON.stringify(window.__dbLog.writes)));
    const TAB_LIST = ['train', 'program', 'history', 'coach', 'compete', 'me'];

    /* ---------- T: four tabs, no Fuel ---------- */
    await section('T', async () => {
      const P = B + ' T ';
      await open({ time: pm(TUE), docs: wDocs() });
      const TOP = ['train', 'coach', 'compete', 'me'], TITLE = { train: 'Train', coach: 'Coach', compete: 'Compete', me: 'Me' };
      const bar = () => M(() => {
        const nav = document.getElementById('tabs'), nr = nav.getBoundingClientRect(), main = document.getElementById('main');
        return { i: nav.style.getPropertyValue('--i').trim(), on: Array.from(nav.querySelectorAll('a.on')).map(a => a.dataset.tab),
          tabs: Array.from(nav.querySelectorAll('a[data-tab]')).map(a => { const r = a.getBoundingClientRect(); return { tab: a.dataset.tab, text: a.textContent.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href'), w: r.width, h: r.height, l: r.left, r: r.right, t: r.top, b: r.bottom }; }),
          nav: { l: nr.left, r: nr.right, t: nr.top, b: nr.bottom }, vw: innerWidth, vh: innerHeight, title: (document.getElementById('navTitle') || {}).textContent || '', big: (document.getElementById('pageTitle') || {}).textContent || null,
          tab: window.MorningLaps.state.tab, hash: location.hash, main: !!(main && main.childElementCount) };
      });
      const b0 = await bar();
      check(P + 'four tabs: Train, Coach, Compete, Me, in that order', JSON.stringify(b0.tabs.map(t => [t.tab, t.text, t.href])) === JSON.stringify(TOP.map(t => [t, TITLE[t], '#' + t])), JSON.stringify(b0.tabs.map(t => [t.tab, t.text, t.href])));
      const fuel = await M(() => ({ els: Array.from(document.querySelectorAll('[data-tab="fuel"], a[href="#fuel"], [data-a*="fuel"], #fuel, [id^="fuel"]')).map(e => e.outerHTML.slice(0, 90)), word: /\bfuel\b/i.test(document.getElementById('tabs').innerText + ' ' + document.getElementById('tabs').innerHTML) }));
      check(P + 'no Fuel tab, link, button or label', !fuel.els.length && !fuel.word, JSON.stringify(fuel));
      // every tab by a real tap, ending on Me
      for (const t of ['me', 'compete', 'coach', 'train', 'me']) {
        const top = await tap('#tabs a[data-tab="' + t + '"]');
        await page.waitForFunction(x => window.MorningLaps.state.tab === x && location.hash === '#' + x, t, { timeout: 5000 }).catch(() => {});
        await ff(500); const b = await bar();
        check(P + 'a tap on ' + TITLE[t] + ' opens it: the bar marks it (--i ' + TOP.indexOf(t) + '), the title says ' + TITLE[t] + ' and the page draws', top && b.tab === t && b.hash === '#' + t && b.i === String(TOP.indexOf(t)) && JSON.stringify(b.on) === JSON.stringify([t]) && b.title === TITLE[t] && b.main, JSON.stringify({ top, tab: b.tab, hash: b.hash, i: b.i, on: b.on, title: b.title, big: b.big, main: b.main }));
      }
      const b1 = await bar(), meet = (a, c) => a.l < c.r - 0.5 && c.l < a.r - 0.5 && a.t < c.b - 0.5 && c.t < a.b - 0.5;
      const small = b1.tabs.filter(t => t.w < 44 || t.h < 44 || t.l < b1.nav.l - 1 || t.r > b1.nav.r + 1 || t.t < b1.nav.t - 1 || t.b > b1.nav.b + 1 || t.r > b1.vw || t.b > b1.vh);
      const clash = b1.tabs.filter((t, i) => b1.tabs.some((u, j) => j !== i && meet(t, u)));
      check(P + 'each of the four tabs is at least 44 x 44, inside the bar and the screen, and they do not overlap', !small.length && !clash.length, JSON.stringify({ small, clash, nav: b1.nav, vw: b1.vw, vh: b1.vh }));
      // #fuel from Me: an old link, or a phone that was left on Fuel
      await M(() => { location.hash = 'fuel'; });
      await page.waitForFunction(() => window.MorningLaps.state.tab === 'train' && location.hash === '#train', null, { timeout: 5000 }).catch(() => {});
      await ff(500); const bf = await bar();
      check(P + '#fuel opens Train and the address becomes #train', bf.tab === 'train' && bf.hash === '#train' && JSON.stringify(bf.on) === '["train"]' && bf.title === 'Train' && bf.main && bf.i === '0', JSON.stringify(bf));
      // a page opened at #fuel
      await go(page, 'me'); await ff(300);
      await M(() => history.replaceState(null, '', '#fuel'));
      await page.reload(); await page.waitForSelector('#main .card'); await ready(); await ff(500);
      const br = await bar();
      check(P + 'a page loaded at #fuel lands on Train, with the address #train', br.tab === 'train' && br.hash === '#train' && JSON.stringify(br.on) === '["train"]' && br.title === 'Train' && br.main, JSON.stringify(br));
      const er = await allErrors();
      check(P + 'no errors', !er.length, er.join(' | '));
    });

    /* ---------- W: no food words on any screen ---------- */
    await section('W', async () => {
      const P = B + ' W ';
      const PASTE = 'Steps: 6,012\nExercise: 35 min\nActive Calories: 512 kcal\nWater: 64 oz'; // an older shortcut's paste, water line and all
      for (const pid of ['tyson', 'jacquie']) {
        const texts = [], reached = {}, notes = [], errs = [], asked = [];
        const grab = async screen => { texts.push({ screen, text: await M(grabText) }); return true; };
        const step = async (name, fn) => { try { const r = await fn(); reached[name] = reached[name] || r !== false; } catch (e) { reached[name] = reached[name] || false; notes.push(name + ': ' + String(e && e.message || e).split('\n')[0]); } };
        const endSession = async label => {
          (await M(() => (window.__ovTexts || []).slice())).forEach((o, i) => texts.push({ screen: label + ' sheet ' + (i + 1) + (o.center ? ' (pop-up)' : ''), text: o.text }));
          (await allErrors()).forEach(e => errs.push(label + ': ' + e));
          const bn2 = await banners(); if (bn2.err || bn2.fail || bn2.errs.length) errs.push(label + ': banner ' + JSON.stringify(bn2));
          (await M(() => (window.__asked || []).map(a => a.input).concat((window.__chatAsked || []).map(a => a.input + '\n' + (a.system || ''))))).forEach(x => asked.push(x));
        };
        // every activity sheet, and the day sheets, opened the way their buttons open them (openOv with the same fields)
        const sheets = async label => {
          const out = await M(() => {
            const L = window.MorningLaps, d = L.state.selDate, me = L.state.pid, res = [];
            const read = () => { const ov = document.getElementById('ov'); if (!ov || ov.hidden) return ''; return (ov.innerText || '') + '\n' + Array.from(ov.querySelectorAll('[aria-label],[placeholder],[title]')).map(e => [e.getAttribute('aria-label'), e.getAttribute('placeholder'), e.getAttribute('title')].filter(Boolean).join(' ')).join('\n'); };
            const shut = () => { for (let n = 0; L.state.ov && n < 8; n++) L.closeOv(); };
            const list = Object.keys(L.ACTS).map(k => ['activity ' + k, { type: 'act', k, date: d, min: String(L.ACTS[k].min), feel: null, hurt: false, note: '', name: '' }])
              .concat([['heat', { type: 'heat', date: d }], ['hpextra', { type: 'hpextra', date: d }], ['restday', { type: 'restday', date: d }], ['hkinfo', { type: 'hkinfo', date: d }], ['sleep', { type: 'sleep', date: d }], ['pv', { type: 'pv', date: d }], ['night', { type: 'night', text: (L.nightList(me) || []).join('\n') }], ['who', { type: 'who' }], ['coachknow', { type: 'coachknow' }]]);
            list.forEach(([name, o]) => { shut(); try { L.openOv(o); res.push([name, read()]); } catch (e) { res.push([name, 'OPEN FAILED ' + (e && e.message)]); } shut(); });
            return res;
          });
          out.forEach(([name, t]) => texts.push({ screen: label + ' ' + name, text: t }));
          const failed = out.filter(x => /^OPEN FAILED/.test(x[1])).map(x => x[0] + ': ' + x[1]);
          if (failed.length) notes.push('sheets that did not open: ' + failed.join('; '));
          return out.length > 10;
        };
        const live = async label => {
          await go(page, 'train'); await ff(600);
          let started = false;
          if (await has('#planStart')) { await tap('#planStart'); started = true; }
          else {
            for (const v of await M(() => Array.from(document.querySelectorAll('#checkin [data-a="ci-pick"]')).map(b => b.dataset.v))) {
              await tap('#checkin [data-a="ci-pick"][data-v="' + v + '"]'); await ff(400);
              if (await has('#checkin [data-a="ci-start"]')) { await tap('#checkin [data-a="ci-start"]'); started = true; break; }
              if (await has('#checkin [data-a="ci-back"]')) { await tap('#checkin [data-a="ci-back"]'); await ff(300); }
            }
          }
          if (!started) return false;
          await page.waitForFunction(() => !!window.MorningLaps.wmState(), null, { timeout: 8000 }); await ff(2500);
          await grab(label + ' live: start');
          if (await has('#wmStartSeq')) { await tap('#wmStartSeq'); await ff(1500); await grab(label + ' live: warm-up'); }
          if (await M(() => { const w = window.MorningLaps.wmState(); return !!w && w.i < 0; }) && await has('.wm-nav [data-a="wm-next"]')) { await tap('.wm-nav [data-a="wm-next"]'); await ff(800); }
          await grab(label + ' live: first exercise');
          if (await has('#wmHowBtn')) { await tap('#wmHowBtn'); await ff(400); await grab(label + ' live: how to'); if (await has('#wmHowSheetX')) await tap('#wmHowSheetX'); }
          if (await has('#wm [data-a="wm-swap"]')) { await tap('#wm [data-a="wm-swap"]'); await ff(400); await grab(label + ' live: swaps'); if (await has('#wmChangeSheetX')) await tap('#wmChangeSheetX'); }
          if (await has('#wmLog')) { await tap('#wmLog'); await ff(400); await grab(label + ' live: rest'); if (await has('#wmRestSkip')) { await tap('#wmRestSkip'); await ff(400); } }
          if (await has('#wm [data-a="wm-quit"]')) { await tap('#wm [data-a="wm-quit"]'); await ff(300); await grab(label + ' live: leave?'); if (await has('#wmQuitBack')) { await tap('#wmQuitBack'); await ff(300); } }
          if (await has('#wmFinish')) {
            await tap('#wmFinish'); await ff(900); await grab(label + ' live: finish');
            for (const k of await M(() => Array.from(document.querySelectorAll('#wm .wm-raterow[data-k]')).map(r => r.dataset.k))) { const s = '#wm .wm-raterow[data-k="' + k + '"] [data-a="wm-rate"][data-f="right"]'; if (await has(s)) await tap(s); }
            if (await has('#wm [data-a="wm-thumb"][data-t="1"]')) await tap('#wm [data-a="wm-thumb"][data-t="1"]');
            if (await has('#wmSave') && await M(() => !document.getElementById('wmSave').disabled)) { await tap('#wmSave'); await ff(1500); await grab(label + ' live: saved'); }
            if (await has('#wmDoneBtn')) { await tap('#wmDoneBtn'); await ff(900); }
          }
          if (await M(() => !!window.MorningLaps.wmState())) { // not finished: leave it the way a person does
            if (await has('#wm [data-a="wm-quit"]')) { await tap('#wm [data-a="wm-quit"]'); await ff(300); }
            if (await has('#wm [data-a="wm-leave"]')) { await tap('#wm [data-a="wm-leave"]'); await ff(500); }
          }
          await grab(label + ' Train after the live workout');
          return true;
        };

        // 1. Tuesday afternoon of the publish week: everything
        await open({ time: pm(TUE), me: pid, docs: wDocs(), rec: true, post: 'window.__keepRecap=true;' });
        await step('Train', () => grab('Tue Train'));
        await step('check-in previews', async () => {
          // with today's plan showing (Tyson's lift on Tuesday) the check-in is one row, #ciFold (89-v32.js); a tap opens
          // the choices, and they stay open (state.ciAll) after each ci-back
          if (await has('#ciFold')) { await grab('Tue check-in (folded)'); await tap('#ciFold'); await ff(300); }
          const vals = await M(() => Array.from(document.querySelectorAll('#checkin [data-a="ci-pick"]')).map(b => b.dataset.v));
          for (const v of vals) {
            await tap('#checkin [data-a="ci-pick"][data-v="' + v + '"]'); await ff(400); await grab('Tue check-in: ' + v);
            if (await has('#ciExtra')) { await tap('#ciExtra'); await ff(400); await grab('Tue check-in extra: ' + v); await closeAll(); }
            if (await has('#checkin [data-a="ci-back"]')) { await tap('#checkin [data-a="ci-back"]'); await ff(300); }
          }
          return vals.length > 0;
        });
        await step('Add sheet', async () => {
          await tap('#addBtn'); await page.waitForSelector('#addGrid'); await grab('Tue Add');
          for (const [b, n] of [['#addLift', 'Add > Lift'], ['#addCardio', 'Add > Cardio'], ['#addRecovery', 'Add > Recovery'], ['#addMore', 'Add > Something else']]) {
            if (!(await has('#addGrid'))) { await closeAll(); await tap('#addBtn'); await page.waitForSelector('#addGrid'); }
            if (await has(b)) { await tap(b); await ff(500); await grab('Tue ' + n); if (await has('#moreAll')) { await tap('#moreAll'); await ff(400); await grab('Tue ' + n + ' > every activity'); } }
            await closeAll();
          }
          return true;
        });
        await step('sheets', () => sheets('Tue'));
        await step('month view', async () => { if (!(await has('#monthBtn'))) return false; await tap('#monthBtn'); await ff(400); await grab('Tue month'); await closeAll(); return true; });
        await step('a past day', async () => {
          const sel = (await has('#dayStrip [data-date="2026-12-14"]')) ? '#dayStrip [data-date="2026-12-14"]' : '[data-date="2026-12-14"]';
          if (!(await has(sel))) return false;
          await tap(sel); await ff(600); await grab('Tue past day (recap)');
          if (await has('#recapEdit')) { await tap('#recapEdit'); await ff(500); await grab('Tue past day (edit)'); await closeAll(); }
          if (await has('#todayPill')) await tap('#todayPill'); else if (await has('[data-date="' + TUE + '"]')) await tap('[data-date="' + TUE + '"]');
          await ff(400); return true;
        });
        await step('live workout', () => live('Tue'));
        await step('Program', async () => {
          await go(page, 'program'); await ff(600); await grab('Tue Program');
          for (const k of ['guide', 'gym', 'morning', 'how', 'days', 'swaps', 'goals']) if (await has('[data-a="pg-open"][data-k="' + k + '"]')) { await pgOpen(page, k); await ff(400); await grab('Tue Program > ' + k); await pgClose(page); }
          if (await has('#pgSplitBtn')) { await pgOpen(page, 'split'); await ff(400); await grab('Tue Program > split'); await pgClose(page); }
          return true;
        });
        await step('History', async () => {
          await go(page, 'history'); await ff(600); await grab('Tue History');
          if (await has('details.hi > summary')) { await hiOpen(page, 'details.hi > summary'); await ff(600); await grab('Tue History > a day'); }
          return true;
        });
        await step('Coach', async () => {
          await go(page, 'coach'); await ff(900); await grab('Tue Coach');
          if (await has('#coachSeg [data-v="team"]')) { await tap('#coachSeg [data-v="team"]'); await ff(500); await grab('Tue Coach > Team'); await tap('#coachSeg [data-v="me"]'); await ff(400); }
          if (await has('[data-a="coach-know"]')) { await tap('[data-a="coach-know"]'); await ff(400); await grab('Tue Coach > what the coach knows'); await closeAll(); }
          if (await has('#coachPinBtn')) { await tap('#coachPinBtn'); await ff(400); await grab('Tue Coach > Today'); }
          if (await has('#coachPinOpen')) { await tap('#coachPinOpen'); await ff(500); await grab('Tue Coach > workout preview'); await closeAll(); }
          return true;
        });
        await step('Compete', async () => {
          await go(page, 'compete'); await ff(900); await grab('Tue Compete');
          if (await has('details[data-dk="fair"] > summary')) { await tap('details[data-dk="fair"] > summary'); await ff(400); await grab('Tue Compete > How scoring stays fair'); }
          if (await has('[data-a="stakes-edit"]')) { await tap('[data-a="stakes-edit"]'); await ff(400); await grab('Tue Compete > what is on the line'); }
          if (await has('[data-a="cd-edit"]')) { await tap('[data-a="cd-edit"]'); await ff(400); await grab('Tue Compete > countdown'); if (await has('[data-a="cd-cancel"]')) await tap('[data-a="cd-cancel"]'); }
          return true;
        });
        await step('Compete score breakdown', async () => { await go(page, 'compete'); await ff(400); return has('#main .mini'); });
        await step('Me', async () => { await go(page, 'me'); await ff(900); await grab('Tue Me'); return true; });
        for (const c of ['#healthCard', '#workoutCard', '#backupCard', '#remCard', '#lookCard']) await step('Me ' + c, () => has(c));
        await step('Health import', async () => {
          await tap('#healthCard [data-a="health"]'); await page.waitForSelector('#hkText'); await page.fill('#hkText', PASTE); await ff(600);
          await grab('Tue Me > Import from Health (an old shortcut with a water line)'); await closeAll(); return true;
        });
        await step('badge', async () => { if (!(await has('[data-a="badge"]'))) return false; await tap('[data-a="badge"]'); await ff(400); await grab('Tue Me > a badge'); await closeAll(); return true; });
        await step('who', async () => { if (!(await has('[data-a="who"]'))) return false; await tap('[data-a="who"]'); await ff(400); await grab('Tue Me > who is using this phone'); await closeAll(); return true; });
        // Download a backup: three files, then the note the card shows (it reads the old logs to make the third)
        await step('Backup', async () => { const n0 = await M(() => window.__saved.length); await tap('[data-a="backup-all"]'); await page.waitForFunction(n => window.__saved.length >= n + 3, n0, { timeout: 20000 }); await ff(800); await grab('Tue Me > Backup (after Download a backup)'); return has('#backupNote'); });
        await endSession('Tue');

        // 2. Sunday evening: the coach's Sunday note for the week ahead, the night list, last week's recap
        await open({ time: SUN_EVE, me: pid, docs: wDocs(), rec: true, post: 'window.__keepRecap=true;' });
        await step('night list', async () => { await go(page, 'train'); await ff(600); await grab('Sun Train'); return has('#night'); });
        await step('Sunday note', async () => {
          await go(page, 'coach'); await ff(900);
          if (await has('#noteWrite')) { await M(r => { window.__mealReply = r; }, NOTE_REPLY); await tap('#noteWrite'); await page.waitForSelector('#noteLines', { timeout: 8000 }); await ff(400); }
          await grab('Sun Coach (Sunday note)'); return has('#noteLines');
        });
        await step('week recap', async () => { await go(page, 'compete'); await ff(900); await grab('Sun Compete'); return has('#recapCard'); });
        await step('Sun Me', async () => { await go(page, 'me'); await ff(600); await grab('Sun Me'); return true; });
        await endSession('Sun');

        // 3. Wednesday after: the publish week (old rules) is final; its pop-ups and recap
        await open({ time: pm(WED3), me: pid, docs: wDocs(), rec: true, post: 'window.__keepRecap=true;' });
        await step('Wed week final', async () => {
          await go(page, 'compete'); await ff(900); await grab('Wed Compete');
          if (await has('details[data-dk="fair"] > summary')) { await tap('details[data-dk="fair"] > summary'); await ff(300); await grab('Wed Compete > How scoring stays fair'); }
          return has('#recapCard');
        });
        await step('Wed others', async () => { for (const t of ['train', 'history', 'coach', 'me']) { await go(page, t); await ff(700); await grab('Wed ' + t); } return true; });
        await step('Wed sheets', () => sheets('Wed'));
        await endSession('Wed');

        // what was seen
        const bad = [], left = [];
        texts.forEach(x => { const r = scan(x.text); r.hits.forEach(h => bad.push(x.screen + ': …' + h + '…')); if (r.left) left.push(x.screen); });
        check(P + pid + ': no food, fuel, calorie (active calories included), kcal, protein, macro, carbs, meal or water words on any screen or sheet (' + texts.length + ' read), outside the text that stays', texts.length > 40 && !bad.length, bad.length ? bad.slice(0, 14).join(' | ') + (bad.length > 14 ? ' … and ' + (bad.length - 14) + ' more' : '') : 'screens read: ' + texts.length);
        check(P + pid + ': none of the old food logs, saved meals, shared foods, restaurants or meal preps shows anywhere', !left.length, left.join(', '));
        const askLeft = asked.filter(x => x.includes(LEFT));
        check(P + pid + ': nothing asked of Claude (the Sunday note, a day recap) carries the old food logs', !askLeft.length, askLeft.map(x => x.slice(0, 160)).join(' | '));
        // every screen Tyson's list names was reached (Jacquie's live workout, from her pick-your-own check-in, is reported if not)
        const must = ['Train', 'check-in previews', 'Add sheet', 'sheets', 'Program', 'History', 'Coach', 'Compete', 'Compete score breakdown', 'Me', 'Me #healthCard', 'Me #workoutCard', 'Me #backupCard', 'Me #remCard', 'Me #lookCard', 'Health import', 'Backup', 'Sunday note', 'week recap', 'Wed week final'].concat(pid === 'tyson' ? ['live workout'] : []);
        const missed = must.filter(k => !reached[k]);
        check(P + pid + ': every screen on the list was reached', !missed.length, 'not reached: ' + missed.join(', ') + (notes.length ? ' | ' + notes.join(' | ') : ''));
        const extra = Object.keys(reached).filter(k => !reached[k] && !must.includes(k));
        if (extra.length) console.log('NOTE ' + P + pid + ': not reached (optional): ' + extra.join(', ') + (notes.length ? ' | ' + notes.join(' | ') : ''));
        check(P + pid + ': no page error, console error or safety banner on the way', !errs.length, errs.slice(0, 8).join(' | '));
      }
    });

    /* ---------- N: no foods.json, no restaurants.json ---------- */
    await section('N', async () => {
      const P = B + ' N ';
      await open({ time: pm(TUE), docs: wDocs() });
      const reqs = []; page.on('request', r => reqs.push(r.url()));
      await page.reload(); await page.waitForSelector('#main .card'); await ready(); await quiet();
      for (const t of TAB_LIST) { await go(page, t); await ff(800); }
      await go(page, 'me'); await ff(400);
      await tap('[data-a="backup-all"]'); await page.waitForFunction(() => window.__saved.length >= 3, null, { timeout: 20000 });
      await tap('#healthCard [data-a="health"]'); await ff(600); await closeAll();
      await go(page, 'train'); await ff(600);
      const lists = reqs.filter(u => /(^|\/)(foods|restaurants)\.json(\?|#|$)/i.test(u));
      check(P + 'foods.json and restaurants.json are never requested, over a session that visits every tab and makes a backup', reqs.length > 0 && !lists.length, lists.join(' | ') || 'requests: ' + reqs.length);
      const off = reqs.filter(u => !(u.indexOf(ORIGIN + '/') === 0 || /^(data|blob|about):/.test(u) || /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u)));
      check(P + 'nothing is fetched beyond the page and the web font', !off.length, off.join(' | '));
    });

    /* ---------- L: the food family is never subscribed ---------- */
    await section('L', async () => {
      const P = B + ' L ';
      const DAY_RE = /^profiles\/(tyson|jacquie)\/food\/(\d{4}-\d{2}-\d{2})$/;
      // Tuesday of the publish week, results final through Nov 30: the weeks of Dec 7 and Dec 14 are still scored 2
      await open({ time: pm(TUE), docs: lDocs('2026-11-30') });
      const s1 = await subs(), fam = s1.filter(s => FOOD_RE.test(s.path));
      check(P + 'nothing of the food family is subscribed at startup', !fam.some(s => !s.ready), JSON.stringify(fam.filter(s => !s.ready)));
      check(P + 'no food-family collection is listened to', !fam.some(s => s.kind === 'col'), JSON.stringify(fam.filter(s => s.kind === 'col')));
      const days = fam.filter(s => DAY_RE.test(s.path)), want = [];
      ['tyson', 'jacquie'].forEach(p => { for (let d = '2026-12-07'; d <= TUE; d = plus(d, 1)) want.push('profiles/' + p + '/food/' + d); });
      // 2 people x (Dec 7 to 13, plus Dec 14 and 15) = 18 single days, each once, after the page is ready, each let go
      check(P + 'the only food reads are single days of the weeks still scored with the earlier rules (Dec 7 to today), each read once, after the page is ready, and let go',
        JSON.stringify(days.map(s => s.path).sort()) === JSON.stringify(want.sort()) && days.every(s => s.ready && s.off && s.kind === 'doc'), JSON.stringify(days.map(s => [s.path, s.ready, s.off])));
      check(P + 'no saved meal, shared food, restaurant or meal prep is read', !fam.some(s => !DAY_RE.test(s.path)), JSON.stringify(fam.filter(s => !DAY_RE.test(s.path))));
      check(P + 'a day inside a final week (Nov 20) is never read', !s1.some(s => /\/food\/2026-11-20$/.test(s.path)), '');
      for (const t of TAB_LIST) { await go(page, t); await ff(700); }
      await M(() => { window.__remoteSet('profiles/tyson/food/2026-12-15', { v: 1, date: '2026-12-15', items: [{ id: 'n1', meal: 'd', name: 'Qx43 late dinner', qty: 1, unit: 'plate', n: [700, 40, 20, 60] }], water: 20 }); window.__remoteSet('profiles/jacquie/meals/m-new', { v: 1, name: 'Qx43 new meal', items: [] }); });
      await ff(1200);
      const s2 = await subs();
      check(P + 'visiting every tab, and food saved by an older phone, opens no new food-family read', s2.filter(s => FOOD_RE.test(s.path)).length === fam.length, JSON.stringify(s2.slice(s1.length).filter(s => FOOD_RE.test(s.path))));
      // the backup: the old collections, once each, while it is made
      await go(page, 'me'); await ff(500);
      await M(() => { window.__phase = 'backup'; });
      await tap('[data-a="backup-all"]'); await page.waitForFunction(() => window.__saved.length >= 3, null, { timeout: 20000 }); await ff(600);
      await M(() => { window.__phase = ''; });
      const s3 = await subs(), bk = s3.slice(s2.length).filter(s => FOOD_RE.test(s.path));
      const COLS = ['foods', 'preps', 'profiles/jacquie/food', 'profiles/jacquie/meals', 'profiles/tyson/food', 'profiles/tyson/meals', 'restaurants'];
      check(P + 'the backup reads the seven old collections once each, while it is made, and lets each go',
        JSON.stringify(bk.map(s => s.kind + ':' + s.path).sort()) === JSON.stringify(COLS.map(c => 'col:' + c)) && bk.every(s => s.off && s.phase === 'backup' && s.offPhase === 'backup'), JSON.stringify(bk.map(s => [s.kind, s.path, s.phase, s.off, s.offPhase])));
      await tap('[data-a="backup-all"]'); await page.waitForFunction(() => window.__saved.length >= 6, null, { timeout: 20000 }); await ff(600);
      const s4 = await subs();
      check(P + 'a second backup in the same visit reads nothing again', s4.filter(s => FOOD_RE.test(s.path)).length === s3.filter(s => FOOD_RE.test(s.path)).length, JSON.stringify(s4.slice(s3.length)));
      check(P + 'no food-family read is left open', s4.filter(s => FOOD_RE.test(s.path)).every(s => s.off), JSON.stringify(s4.filter(s => FOOD_RE.test(s.path) && !s.off)));
      const w1 = (await writes()).filter(w => FOOD_RE.test(w.path));
      check(P + 'nothing of the food family is written or deleted', !w1.length, JSON.stringify(w1));
      // Jan 6: every week scored before version 3 is final, so nothing reads food at all (a backup still may)
      await open({ time: T('2027-01-06T20:30:00Z').getTime(), docs: lDocs('2026-12-14') });
      for (const t of TAB_LIST) { await go(page, t); await ff(600); }
      const s5 = (await subs()).filter(s => FOOD_RE.test(s.path));
      check(P + 'once every earlier-rules week is final, no food-family document or collection is read', !s5.length, JSON.stringify(s5.map(s => s.path)));
      const er = await allErrors();
      check(P + 'no errors', !er.length, er.join(' | '));
    });

    /* ---------- O: old docs are harmless ---------- */
    await section('O', async () => {
      const P = B + ' O ';
      const docs = wDocs(), chatSeed = Object.assign(OLD_CHAT('tyson'), OLD_CHAT('jacquie'));
      Object.assign(docs.kv, chatSeed); // O only: W, C and N run without these (their text names food on purpose)
      const fam = famOf(docs);
      for (const pid of ['tyson', 'jacquie']) {
        await open({ time: pm(TUE), me: pid, docs });
        const drew = [];
        for (const t of TAB_LIST) { await go(page, t); await ff(700); drew.push([t, await M(() => ({ main: (document.getElementById('main') || {}).childElementCount || 0, title: (document.getElementById('navTitle') || {}).textContent || '' }))]); }
        check(P + pid + ': every tab draws with every old food shape in the account', drew.every(([, r]) => r.main > 0 && r.title), JSON.stringify(drew));
        // this morning's old coach cards (OLD_CHAT): all eight drawn, as plain text, with no button in them
        await go(page, 'coach'); await ff(700);
        if (await has('#coachSeg [data-v="me"]')) { await tap('#coachSeg [data-v="me"]'); await ff(300); }
        const oc = await M(() => { const b = document.querySelector('#main .cmsg[data-id="old-coach"]'); return b ? { cards: b.querySelectorAll('.ccard').length, buttons: Array.from(b.querySelectorAll('[data-a], button, a[href]')).map(e => e.outerHTML.slice(0, 110)) } : null; });
        check(P + pid + ': this morning\'s old coach cards (food and water rows, a food save and a meal delete, calorie, protein and water reminder settings, Open Fuel, a menu, the calorie setting) draw as plain text with no button', !!oc && oc.cards === 8 && !oc.buttons.length, JSON.stringify(oc));
        // the food and water badges, earned before (OLD_PROFILE_T / _J), are on no screen: not in the list, not by name
        await go(page, 'me'); await ff(600);
        const fb = await M(([ids, p]) => { const got = window.MorningLaps.badgesFor(p).map(b => b.id); return { listed: ids.filter(i => got.includes(i)), drawn: ids.filter(i => document.querySelector('[data-a="badge"][data-id="' + i + '"]')) }; }, [FOOD_BADGES, pid]);
        const fbName = ((await M(grabText)).match(FOOD_BADGE_NAMES) || [])[0] || null;
        check(P + pid + ': no food or water badge is shown, even one earned before (First Fill, Winner\'s Milk, First Bite, Food Journal, Dialed In, Triple Crown)', !fb.listed.length && !fb.drawn.length && !fbName, JSON.stringify({ fb, fbName }));
        const er = await allErrors(), ban = await banners();
        check(P + pid + ': no page error, no console error, no safety banner', !er.length && !ban.err && !ban.fail && !ban.errs.length, JSON.stringify({ er, ban }));
        const fw = (await writes()).filter(w => FOOD_RE.test(w.path));
        check(P + pid + ': nothing is written to or deleted from a food-family path', !fw.length, JSON.stringify(fw));
        const moved = await M(seed => Object.keys(seed).filter(p => JSON.stringify(window.__store[p]) !== JSON.stringify(seed[p])), fam);
        check(P + pid + ': every old food-family document is byte-for-byte as it was (' + Object.keys(fam).length + ')', !moved.length, moved.join(', '));
        const cw = (await writes()).filter(w => w.path in chatSeed), cmoved = await M(seed => Object.keys(seed).filter(p => JSON.stringify(window.__store[p]) !== JSON.stringify(seed[p])), chatSeed);
        check(P + pid + ': the old coach chat documents are never written and stay byte-for-byte as they were', !cw.length && !cmoved.length, JSON.stringify({ cw, cmoved }));
        // what this version does write keeps what older versions read (a cached older phone may open it next)
        const kept = await M(p => { const s = window.__store, pr = s['profiles/' + p] || {}, w = s['profiles/' + p + '/weekgoals/2026-12-14'] || null; return { doctor: pr.doctor, rem: pr.reminders, badges: pr.badges, wg: w }; }, pid);
        const oldB = pid === 'tyson' ? OLD_PROFILE_T : OLD_PROFILE_J, oldWg = pid === 'tyson' ? OLD_T : OLD_J;
        check(P + pid + ': the profile keeps its old fields (doctor targets, the water reminder, food badges)', JSON.stringify(kept.doctor) === JSON.stringify(oldB.doctor) && kept.rem && kept.rem.water === oldB.reminders.water && Object.keys(oldB.badges).every(k => kept.badges && kept.badges[k] === oldB.badges[k]), JSON.stringify(kept));
        check(P + pid + ': this week\'s new snapshot carries last week\'s nutrition targets for older versions, and is scored 2', !!kept.wg && Object.keys(oldWg).every(k => kept.wg[k] === oldWg[k]) && kept.wg.scoring === 2, JSON.stringify(kept.wg));
        // Download a backup
        await go(page, 'me'); await ff(500);
        await tap('[data-a="backup-all"]'); await page.waitForFunction(() => window.__saved.length >= 3, null, { timeout: 20000 });
        const files = await M(() => window.__saved.map(f => ({ filename: f.filename, data: f.data })));
        const js = files.find(f => f.filename === 'morning-laps-backup-' + TUE + '.json'), csv = files.find(f => f.filename === 'morning-laps-old-logs-' + TUE + '.csv'), wcsv = files.find(f => f.filename === 'morning-laps-workouts-' + TUE + '.csv');
        let bdocs = null; try { bdocs = JSON.parse(js.data).docs; } catch (e) { /* reported below */ }
        const gone = Object.keys(fam).filter(p => !bdocs || JSON.stringify(bdocs[p]) !== JSON.stringify(fam[p]));
        check(P + pid + ': Download a backup: three files, and the JSON holds every old food day, saved meal, shared food, restaurant and meal prep, exactly', !!(js && csv && wcsv && bdocs) && !gone.length, JSON.stringify({ files: files.map(f => f.filename), missing: gone }));
        check(P + pid + ': the backup has the meal preps', !!bdocs && ['preps/p-zz1', 'preps/p-zz2'].every(p => p in bdocs), bdocs ? Object.keys(bdocs).filter(p => /^preps\//.test(p)).join(', ') : 'no backup');
        check(P + pid + ': the old logs spreadsheet lists the old food items, for both people', !!csv && OLD_ITEM_NAMES.every(n => csv.data.includes(n)) && /Tyson/.test(csv.data) && /Jacquie/.test(csv.data), csv ? csv.data.slice(0, 300) : 'no file');
      }
      // Copies this phone saved in the browser before it was signed in: a food day, a saved meal and a meal prep, next to one
      // treadmill run. Only the run is offered ("1 entry ...") and imported; the food-family copies are never offered, never
      // written to the account, and stay in this browser as they were (decisions, "Store additions": findLocalOnly and
      // importLocal in src/00-core.js).
      const LOC_KV = { 'profiles/tyson/food/2026-12-12': { v: 1, date: '2026-12-12', items: [{ id: 'lc1', meal: 'd', name: 'Qx43 phone-only pasta', qty: 1, unit: 'bowl', n: [520, 22, 70, 14] }], water: 8 },
        'profiles/tyson/meals/m-loc': { v: 1, name: 'Qx43 phone-only meal', items: [{ name: 'Qx43 phone-only pasta', qty: 1, unit: 'bowl', n: [520, 22, 70, 14] }], custom: true },
        'preps/p-loc': { v: 1, name: 'Qx43 local prep', servings: 2, left: 2, per: { kcal: 300, p: 20, c: 30, f: 10 }, owner: 'tyson', shared: false } };
      const LOC_SES = { '2026-12-12': tread('2026-12-12', 3) };
      await open({ time: pm(TUE), docs, pre: 'localStorage.setItem("ml.kv",' + JSON.stringify(JSON.stringify(LOC_KV)) + ');localStorage.setItem("ml.sessions",' + JSON.stringify(JSON.stringify(LOC_SES)) + ');' });
      await go(page, 'train'); await ff(400);
      const lo = await M(() => ({ only: (window.MorningLaps.state.localOnly || []).slice(), btn: !!document.getElementById('importBtn'), one: document.body.innerText.includes('1 entry saved in this browser is not in your account') }));
      check(P + 'browser-only copies: only the treadmill run is offered ("1 entry saved in this browser is not in your account"), no food day, saved meal or meal prep', JSON.stringify(lo.only) === '["sessions/2026-12-12"]' && lo.btn && lo.one, JSON.stringify(lo));
      if (lo.btn) {
        await tap('#importBtn'); await page.waitForSelector('#importOk', { timeout: 10000 }); await ff(400);
        const li = await M(keys => { const ok = document.getElementById('importOk'), bn = ok && ok.closest('.banner'); return { run: !!window.__store['sessions/2026-12-12'], food: keys.filter(p => p in window.__store), kv: localStorage.getItem('ml.kv'), only: window.MorningLaps.state.localOnly || null, note: bn ? bn.textContent : '' }; }, Object.keys(LOC_KV));
        let kvAfter = null; try { kvAfter = JSON.parse(li.kv); } catch (e) { /* reported below */ }
        const lw = (await writes()).filter(w => FOOD_RE.test(w.path));
        check(P + 'browser-only copies: Import puts the run on the account and nothing of the food family; the food copies stay in this browser as they were', li.run && !li.food.length && !lw.length && li.only === null && li.note.includes('1 entry imported to your account.') && !/could not be imported/.test(li.note) &&
          !!kvAfter && Object.keys(LOC_KV).every(p => JSON.stringify(kvAfter[p]) === JSON.stringify(LOC_KV[p])), JSON.stringify({ run: li.run, food: li.food, writes: lw, only: li.only, note: li.note, kv: kvAfter ? Object.keys(kvAfter) : li.kv }));
      }
      const lerr = await allErrors();
      check(P + 'browser-only copies: no errors', !lerr.length, lerr.join(' | '));
      // Copy backup, where files cannot be saved
      await open({ time: pm(TUE), docs, dl: 'null', pre: CLIP });
      await go(page, 'me');
      await page.waitForFunction(() => /\d+(\.\d)? (KB|MB)/.test((document.getElementById('backupSize') || {}).textContent || ''), null, { timeout: 20000 });
      await tap('[data-a="backup-copy"]'); await ff(800);
      const copied = await M(() => window.__clip || ((document.getElementById('backupText') || {}).value) || '');
      let cdocs = null; try { cdocs = JSON.parse(copied).docs; } catch (e) { /* reported below */ }
      const cgone = Object.keys(fam).filter(p => !cdocs || JSON.stringify(cdocs[p]) !== JSON.stringify(fam[p]));
      check(P + 'Copy backup holds every old food-family document too, preps included', !!cdocs && !cgone.length, cdocs ? 'missing: ' + cgone.join(', ') : 'nothing copied: ' + copied.slice(0, 120));
      const er = await allErrors();
      check(P + 'Copy backup: no errors', !er.length, er.join(' | '));
    });

    /* ---------- C: the coach ---------- */
    // Both people, each in their own chat and their own coach style (Tyson tough love, Jacquie gentle: 89-v34.js
    // styleOf): the kind reply is one rule of COACH_STYLE (78-chat.js) for both and every style, and log_it refuses food
    // for both. Jacquie's tool list is her own (no live_workout, her change_setting list).
    // The rule, word for word as COACH_STYLE has it (decisions, "Coach"). The photo line of 89-v31.js v31PromptBlock also
    // says "tracks workouts only now", so only the whole rule proves it is there.
    const KIND_RULE = 'The app tracks workouts only now. If they tell you what they ate or drank, or ask you to log food or water, say once, briefly and kindly, that the app only tracks workouts now, log nothing, and carry on with the workout side.';
    // what a tool description or schema must not offer: whole words, with "_" as a boundary too (protein_target_days),
    // and the names of the options that went (look_up food / ideas / protein_target_days, change_setting calories /
    // protein / reminder_water, show_button menu / fuel). "water" and "meal" alone are left out of this search on purpose:
    // sauna advice and an after-meal walk are workout text that stays.
    const TOOL_FOOD_SRC = '(^|[^a-z])(food|foods|fuel|calorie|calories|kcal|protein|macros?|carbs|restaurants?|nutrition|menu|ideas)(?![a-z])';
    const TOOL_GONE = /reminder_water|protein_target_days/;
    await section('C', async () => {
      const P = B + ' C ';
      for (const pid of ['tyson', 'jacquie']) {
        await open({ time: pm(TUE), me: pid, docs: wDocs() });
        // foods.json and restaurants.json were what Version 42's coach food tools loaded: watched over both messages
        const creq = []; page.on('request', r => creq.push(r.url()));
        await go(page, 'coach'); await ff(900);
        if (await has('#coachSeg [data-v="me"]')) { await tap('#coachSeg [data-v="me"]'); await ff(300); }
        // WebKit sometimes drops the tap on Send (as in v41): the click is then made in the page
        const sendTap = async n0 => { await tap('#chatSend'); await page.waitForTimeout(300); if ((await M(() => (window.__chatAsked || []).length)) <= n0 && bn === 'webkit') await M(() => document.getElementById('chatSend').click()); };
        const send = async (text, script, reply) => {
          await M(([s, r]) => { window.__chatScript = s; window.__chatText = r; window.__chatToolOut = null; }, [script, reply]);
          const n0 = await M(() => (window.__chatAsked || []).length);
          await page.fill('#chatText', text); await sendTap(n0);
          await page.waitForFunction(n => (window.__chatAsked || []).length > n && window.__chatToolOut && !Object.values(window.MorningLaps.chatBusy).some(Boolean), n0, { timeout: 20000 });
          await page.waitForTimeout(350); await ff(300); return M(() => window.__chatToolOut);
        };
        // the Done card and the log card are both .logcard; every other coach card is .ccard
        const cards = () => M(() => ({ log: document.querySelectorAll('#main .logcard, #ov .logcard').length, any: document.querySelectorAll('#main .ccard, #ov .ccard').length }));
        const REPLY = 'The app tracks workouts only now, so I won\'t log that. A short walk later would fit your day nicely.';
        const CHAT = new RegExp('^profiles/' + pid + '/chat/[^/]+$'), OWN = /^data\/users\/[^/]+\/(prefs|drafts)$/;
        const c0 = await cards(), w0 = (await writes()).length;
        await send('I had a burger for lunch', [], REPLY); await quiet();
        const w1 = (await writes()).slice(w0), c1 = await cards();
        const last = await M(() => { const b = Array.from(document.querySelectorAll('#main .cmsg.coach')).pop(); return b ? b.textContent.replace(/\s+/g, ' ').trim() : ''; });
        check(P + pid + ': "I had a burger for lunch": one short reply, shown as the coach\'s last message', last.includes(REPLY), last);
        check(P + pid + ': no Done card, no log card and no other card', c1.log === 0 && c1.any === c0.any, 'before ' + JSON.stringify(c0) + ', after ' + JSON.stringify(c1));
        // A chat turn writes, in the thread (profiles/<pid>/chat/<id>): the message, the reply and, on the day's first
        // message, the hello the Coach tab was showing (89-more.js helloFor: saved with the first reply). Nothing else, but
        // this account's own private corner (data/users/<uid>/prefs or drafts) may be flushed meanwhile.
        const chatPaths = Array.from(new Set(w1.filter(w => CHAT.test(w.path)).map(w => w.path)));
        const other = w1.filter(w => !CHAT.test(w.path) && !OWN.test(w.path));
        const tdocs = await M(ps => ps.map(p => window.__store[p] || null), chatPaths);
        const mine = tdocs.filter(d => d && d.role === 'me'), replies = tdocs.filter(d => d && d.role === 'coach' && !d.hello), hellos = tdocs.filter(d => d && d.role === 'coach' && d.hello);
        check(P + pid + ': no database write but the chat thread: the message, the reply (and the day\'s hello, saved with the first message)',
          !other.length && w1.every(w => w.op === 'set') && mine.length === 1 && mine[0].text === 'I had a burger for lunch' && replies.length === 1 && hellos.length <= 1 && chatPaths.length === mine.length + replies.length + hellos.length, JSON.stringify({ w1, roles: tdocs.map(d => d && (d.role + (d.hello ? ' hello' : ''))) }));
        const acctW = w1.filter(w => OWN.test(w.path)); if (acctW.length) console.log('NOTE ' + P + pid + ': the chat turn also wrote this account\'s own ' + acctW.map(w => w.path.split('/').pop()).join(', '));
        const replyDoc = replies[0] || null;
        check(P + pid + ': the stored reply has the text and no cards', !!replyDoc && String(replyDoc.text || '').indexOf(REPLY) === 0 && !(replyDoc.cards && replyDoc.cards.length), JSON.stringify(replyDoc));
        const call = await M(() => { const a = (window.__chatAsked || []).slice(-1)[0]; return a ? { input: a.input, system: a.system || '', tools: a.tools, defs: a.toolDefs.map(t => ({ name: t.name, bytes: new TextEncoder().encode(String(t.description || '')).length, text: String(t.description || '') + ' ' + JSON.stringify(t.inputSchema || {}) })) } : null; });
        const foody = /food|meal|prep|water|drink|restaurant|menu|label|estimate|nutrition|calorie|protein|macro/i;
        check(P + pid + ': no food tool in the list (no find_food, save_food or the like)', !!call && !call.tools.some(n => foody.test(n)) && !call.tools.includes('find_food') && !call.tools.includes('save_food'), call ? call.tools.join(', ') : 'no call');
        check(P + pid + ': every tool description is under 1024 bytes, and there are at most 16 tools', !!call && call.defs.every(d => d.bytes < 1024) && call.defs.length <= 16, call ? JSON.stringify(call.defs.filter(d => d.bytes >= 900).map(d => [d.name, d.bytes])) + ' of ' + call.defs.length : 'no call');
        // no tool offers food any more (TOOL_FOOD_SRC, TOOL_GONE above)
        const toolFood = call ? call.defs.filter(d => new RegExp(TOOL_FOOD_SRC, 'i').test(d.text) || TOOL_GONE.test(d.text)).map(d => d.name + ': ' + (d.text.match(new RegExp('.{0,50}' + TOOL_FOOD_SRC + '.{0,50}', 'i')) || d.text.match(new RegExp('.{0,50}(' + TOOL_GONE.source + ').{0,50}')) || [''])[0]) : ['no call'];
        check(P + pid + ': no tool description or input schema offers food, calories, protein or Fuel', !toolFood.length, toolFood.join(' | '));
        check(P + pid + ': the coach is told the app tracks workouts only, and to give the one kind reply (the COACH_STYLE rule, word for word)', !!call && (call.system + '\n' + call.input).includes(KIND_RULE), '');
        check(P + pid + ': none of the old food logs is in what the coach is sent', !!call && !(call.system + call.input).includes(LEFT), '');
        // the AI tries to log food and water anyway
        const E = (type, x) => ({ tool: 'log_it', args: { entries: [Object.assign({ type, date: 'today' }, x || {})] } });
        const script = [E('food', { name: 'Burger', calories: 700, protein: 35 }), E('water', { oz: 16 }), E('estimate', { text: 'burger and fries' }), E('label', { name: 'Granola bar' }), E('prep', { prep: 'p-zz1', servings: 1 }), E('drink', { name: 'Latte' }), E('meal', { meal: pid === 'tyson' ? 'm-zz1' : 'm-zz3' }),
          E('edit', { what: 'food', id: pid === 'tyson' ? 'o3' : 'j11', date: '2026-12-14' }), E('edit', { what: 'water', date: '2026-12-14', oz: 40 }), E('delete', { what: 'food', id: pid === 'tyson' ? 'o3' : 'j11', date: '2026-12-14' }), E('move', { id: pid === 'tyson' ? 'o3' : 'j11', date: '2026-12-14', to: TUE }),
          { tool: 'log_it', args: { entries: [{ type: 'activity', activity: 'walk', minutes: 20, date: 'today' }, { type: 'drink', name: 'Latte', date: 'today' }] } }];
        const c2 = await cards(), w2 = (await writes()).length;
        const outs = await send('Log my lunch: a burger and fries, and a big glass of water', script, 'The app tracks workouts only now, so I won\'t log that.');
        await quiet();
        check(P + pid + ': log_it with food, water, an estimate, a label, a prep, a drink, a meal, a food or water edit, a food delete or a food move is refused with the one kind message', Array.isArray(outs) && outs.length === script.length && outs.every(o => o && o.error === LOG_KIND_ERR), JSON.stringify(outs));
        const w3 = (await writes()).slice(w2);
        check(P + pid + ': nothing is written for them (no food, no session, no card): only the chat thread', !w3.some(w => FOOD_RE.test(w.path)) && w3.every(w => CHAT.test(w.path) || OWN.test(w.path)) && JSON.stringify(await cards()) === JSON.stringify(c2), JSON.stringify(w3));
        const lists = creq.filter(u => /(^|\/)(foods|restaurants)\.json(\?|#|$)/i.test(u));
        check(P + pid + ': no foods.json or restaurants.json is requested during the two food messages', !lists.length, lists.join(' | ') || 'requests: ' + creq.length);
        const er = await allErrors();
        check(P + pid + ': no errors', !er.length, er.join(' | '));
      }
    });

    /* ---------- S: scoring ---------- */
    // Tue Dec 15, the publish week (scoring 2, locked in the week's own snapshots: Move 50 + Fuel 20 + Water 15 + Bonus 15).
    // Tyson, lifting program, goal 4 activity days and 2 lift days: Mon Dec 14 push (a lift day, with 20 min treadmill).
    //   Move  = 30 x min(1, 1/4) + 20 x min(1, 1/2)                                     = 7.5 + 10 = 17.5
    //   Fuel  : Mon 2000 kcal inside 1920-2640 (1) and 140 g >= 0.9 x 133 = 119.7 (1): 0.7 + 0.3 = 1
    //           Tue 1000 kcal < 0.5 x 2400 = 1200 (0), 50 g < 119.7 (0)                             = 0
    //           20 x min(1, round(1 x 100) / 100 / 5)                                               = 4
    //   Water : Mon 104 / 104 = 1, Tue 52 / 104 = 0.5: 15 x min(1, 1.5 / 5)                         = 4.5
    //   Bonus : personal best 5 (minutes > 0, his Dec 7 week has none), variety 0 (push, treadmill), weekend 0 = 5
    //   total = round(17.5 + 4 + 4.5 + 5) = 31. Shown: Move round(17.5) = 18, Bonus 5, Earlier rules 31 - 18 - 5 = 8
    // Jacquie, pick-your-own, goal 3 days of 10 min or more: Mon Dec 14 easy walk 20 min.
    //   Move  = 50 x min(1, 1/3)                                                         = 16.667
    //   Fuel  : Mon 1500 kcal inside 1440-1980 (1), 60 g < 0.9 x 105 = 94.5 (0): 0.7; 20 x min(1, 0.7 / 5) = 2.8
    //   Water : Mon 40 / 80 = 0.5: 15 x min(1, 0.5 / 5)                                             = 1.5
    //   Bonus : personal best 5, variety 0, weekend 0                                               = 5
    //   total = round(16.667 + 2.8 + 1.5 + 5) = round(25.967) = 26. Shown: Move 17, Bonus 5, Earlier rules 26 - 17 - 5 = 4
    // Week of Dec 7 (provisional until Wed Dec 16, scoring 2): only the base seed's Dec 8 food. Tyson 280 kcal (0), 52 g (0),
    //   water 40 / 104: 15 x 0.3846 / 5 = 1.15 -> 1. Jacquie 200 kcal (0), 30 g (0), water 20 / 80: 15 x 0.25 / 5 = 0.75 -> 1. 1-1.
    // Sun Dec 27, the week of Dec 21 (scoring 3: Move 77 + Bonus 23, whole points, 100 for a full week).
    // Tyson, program (goal 4, 2 lift days): Mon push and Wed pull (lift days), Fri easy walk 30, Sat treadmill 25.
    //   Move  = 46 x min(1, 4/4) + 31 x min(1, 2/2) = 77
    //   Bonus = 8 (more minutes than his Dec 14 week, one push day) + 8 (push, pull, treadmill, walk: 4 kinds) + 7 (Saturday) = 23
    //   total = 100
    // Jacquie, pick-your-own (goal 3 days of 10 min): Mon easy walk 20, Sat chair yoga 15. Her snapshot for the week was
    //   locked as scoring 2 (a cached Version 42 phone): it is still scored 3.
    //   Move  = 77 x min(1, 2/3) = 51.333 -> shown 51; Bonus = 8 (35 min > 20) + 0 (2 kinds) + 7 (Saturday) = 15
    //   total = round(66.333) = 66
    // Plans swapped for that week (Tyson pick-your-own, goal 3; Jacquie lifting program, goal 4 and 2 lift days):
    //   Tyson   Move = 77 x min(1, 4/3) = 77, Bonus 23: 100
    //   Jacquie Move = 46 x min(1, 2/4) + 31 x min(1, 0/2) = 23, Bonus 8 + 0 + 7 = 15: 38
    // On Dec 27 both earlier-rules weeks are past Tuesday and close with their stored numbers: Dec 14 31-26 (Tyson), Dec 7 1-1.
    await section('S', async () => {
      const P = B + ' S ';
      const near = (a, b) => typeof a === 'number' && Math.abs(a - b) < 1e-6;
      const comp = () => M(() => {
        const q = s => document.querySelector(s), t = e => (e ? e.textContent.replace(/\s+/g, ' ').trim() : null), mini = q('#main .mini'), rows = [];
        if (mini) { const k = Array.from(mini.children); for (let i = 3; i + 2 < k.length; i += 3) rows.push({ label: t(k[i]), a: t(k[i + 1].querySelector('b.num')), b: t(k[i + 2].querySelector('b.num')) }); }
        const fair = Array.from(document.querySelectorAll('#fairRules li')).map(t);
        return { my: t(q('#myPts')), their: t(q('#theirPts')), rows, fairNow: t(q('#fairNow')), fairEarlier: t(q('#fairEarlier')), fair, move: fair.find(x => /^Move, 77 points\./.test(x)) || '',
          chips: Array.from(document.querySelectorAll('#fairRules .chip.accent')).map(t), wk: Object.fromEntries(Array.from(document.querySelectorAll('#seasonCard .wk[data-wk]')).map(e => [e.dataset.wk, t(e.querySelector('.num'))])), head: t(q('#recapHead')), state: t(q('#recapState')) };
      });
      const score = (p, ws) => M(([p, ws]) => { const s = window.MorningLaps.weekScore(p, ws); return JSON.parse(JSON.stringify(s)); }, [p, ws]);
      // 1-2: the publish week, Tuesday, as Tyson
      await open({ time: pm(TUE), docs: sDocs({}) });
      await go(page, 'compete'); await ff(900);
      const c = await comp(), ty = await score('tyson'), ja = await score('jacquie');
      check(P + 'publish week: Tyson 31 (Move 17.5, Fuel 4, Water 4.5, Bonus 5), Jacquie 26 (Move 16.667, Fuel 2.8, Water 1.5, Bonus 5), from the old food on its own days',
        ty.scoring === 2 && near(ty.move, 17.5) && near(ty.fuel, 4) && near(ty.water, 4.5) && ty.bonus === 5 && ty.total === 31 && ty.earlier === 8 &&
        ja.scoring === 2 && near(ja.move, 50 / 3) && near(ja.fuel, 2.8) && near(ja.water, 1.5) && ja.bonus === 5 && ja.total === 26 && ja.earlier === 4, JSON.stringify({ ty, ja }));
      check(P + 'publish week on Compete: 31 against 26; Move /50 18 and 17, Bonus /15 5 and 5, Earlier rules /35 8 and 4',
        c.my === '31' && c.their === '26' && JSON.stringify(c.rows) === JSON.stringify([{ label: 'Move /50', a: '18', b: '17' }, { label: 'Bonus /15', a: '5', b: '5' }, { label: 'Earlier rules /35', a: '8', b: '4' }]), JSON.stringify(c.rows) + ' ' + c.my + '-' + c.their);
      check(P + 'How it works: "This week keeps the rules it started with ..." and a "Starts Mon Dec 21" chip on each person\'s line',
        c.fairNow === 'This week keeps the rules it started with: Move 50 and Bonus 15. Earlier rules points already earned this week still count; no new ones can be added. The rules below start Dec 21.' && c.chips.length === 2 && c.chips.every(x => x === 'Starts Mon Dec 21'), JSON.stringify({ now: c.fairNow, chips: c.chips }));
      check(P + 'How it works: this week\'s rule, then the version 3 rule from Dec 21, for both people',
        c.move.includes('Tyson, on the lifting program: 30 for activity days (goal 4 a week) plus 20 for lift days (goal 2 a week).') && c.move.includes('Tyson, on the lifting program: 46 for activity days (goal 4 a week) plus 31 for lift days (goal 2 a week).') &&
        c.move.includes('Jacquie, on pick-your-own: 50 for active days of 10 minutes or more (goal 3 a week).') && c.move.includes('Jacquie, on pick-your-own: 77 for active days of 10 minutes or more (goal 3 a week).'), c.move);
      check(P + 'How it works ends with "Weeks before Dec 21 kept the rules they were scored with."', c.fairEarlier === 'Weeks before Dec 21 kept the rules they were scored with.', c.fairEarlier);
      check(P + 'How it works: 100 points from workouts, and the Bonus 23 rule (8 / 8 / 7) exactly',
        c.fair.includes('100 points a week, all from your workouts.') && c.fair.includes('Bonus, 23 points. 8 for more active minutes than your own last week, 8 for three different kinds of activity, and 7 for moving on Saturday or Sunday. Watch minutes add time, not a new kind.'), JSON.stringify(c.fair));
      // food saved now by a phone still on Version 42: nothing listens for it, so this visit's score does not move (the
      // week reads its days again from the account when it closes; see 31-old-weeks.js readOldWeeks(true)). Had it been
      // read: Tue 2000 kcal in range (1) and 140 g (1), water 104/104 = 1 -> Fuel 20 x 2/5 = 8, Water 15 x 2/5 = 6: 37.
      await M(() => { window.__remoteSet('profiles/tyson/food/2026-12-15', { v: 1, date: '2026-12-15', items: [{ id: 'late', meal: 'd', name: 'Late dinner', qty: 1, unit: 'plate', n: [2000, 140, 0, 0] }], water: 104 }); });
      await ff(800);
      const tyLate = await score('tyson'), cLate = await comp();
      check(P + 'food saved later by an older phone adds nothing in this visit: still 31', tyLate.total === 31 && near(tyLate.fuel, 4) && near(tyLate.water, 4.5) && cLate.my === '31', JSON.stringify({ total: tyLate.total, fuel: tyLate.fuel, water: tyLate.water, shown: cLate.my }));
      // 1: a final week before Dec 14 is its stored number
      const f30 = await score('tyson', '2026-11-30'), g30 = await score('jacquie', '2026-11-30'), live30 = await M(() => window.MorningLaps.scoreFacts(window.MorningLaps.weekFacts('tyson', '2026-11-30')).total);
      check(P + 'the final week of Nov 30 is its stored result, 61-58 ("Tyson 61–58" in the season), not a recount (' + live30 + ')', f30.total === 61 && g30.total === 58 && c.wk['2026-11-30'] === 'Tyson 61–58' && c.wk['2026-11-16'] === 'Tie 58–58' && c.wk['2026-11-02'] === 'Jacquie 60–62', JSON.stringify(c.wk));
      check(P + 'the week of Dec 7 is provisional at 1–1 (its old food still counts until it closes on Wednesday)', c.wk['2026-12-07'] === '1–1' && (await score('tyson', '2026-12-07')).total === 1 && (await score('jacquie', '2026-12-07')).total === 1, JSON.stringify(c.wk));
      await M(() => { window.__remoteSet('profiles/jacquie/sessions/2026-12-03', { v: 2, date: '2026-12-03', kind: 'activity', acts: [{ id: 'a-late', a: 'walkeasy', name: 'Easy walk', min: 90, feel: 'good', hurt: false, note: '', mv: true, at: '2026-12-03T12:00:00Z' }], savedAt: '2026-12-15T20:00:00Z', updatedAt: '2026-12-15T20:00:00Z' }); });
      await ff(800);
      const c1 = await comp(), g30b = await score('jacquie', '2026-11-30');
      check(P + 'a late entry in a final week moves nothing: still 61-58', g30b.total === 58 && c1.wk['2026-11-30'] === 'Tyson 61–58', JSON.stringify([g30b.total, c1.wk['2026-11-30']]));
      const rw = (await writes()).filter(w => /^results\//.test(w.path));
      check(P + 'no stored result is written on Tuesday (nothing has closed)', !rw.length, JSON.stringify(rw));
      check(P + 'the food of a final week (Dec 1) is never read', !(await subs()).some(s => /\/food\/2026-12-01$/.test(s.path)), '');
      // V43-6: two weeks before the new rules (Wed Dec 9: next Monday, Dec 14, is still scored 2). Each Move line under
      // "Move, 77 points." still ends with the version 3 rule and the Monday it starts, Dec 21, not only this week's 30 + 20
      await open({ time: pm('2026-12-09'), docs: sDocs({}) });
      await go(page, 'compete'); await ff(900);
      const e9 = await comp();
      check(P + 'Dec 9, two weeks before: each Move line ends with "Starts Mon Dec 21" and the version 3 rule (46 + 31, 77)',
        e9.chips.length === 2 && e9.chips.every(x => x === 'Starts Mon Dec 21') && e9.move.includes('Tyson, on the lifting program: 30 for activity days') &&
        e9.move.includes('Tyson, on the lifting program: 46 for activity days (goal 4 a week) plus 31 for lift days (goal 2 a week).') && e9.move.includes('Jacquie, on pick-your-own: 77 for active days of 10 minutes or more (goal 3 a week).'), JSON.stringify({ chips: e9.chips, move: e9.move }));
      // Tyson, Dec 18: an earlier-rules week shows the Earlier rules row even when nobody has points in it, so the rows add up to 100
      const t9 = await score('tyson'), j9 = await score('jacquie');
      check(P + 'Dec 9 (an earlier-rules week) on Compete: Move /50, Bonus /15 and Earlier rules /35, the last with each person\'s earlier points (' + t9.earlier + ', ' + j9.earlier + ')',
        JSON.stringify(e9.rows.map(r => r.label)) === JSON.stringify(['Move /50', 'Bonus /15', 'Earlier rules /35']) && e9.rows[2].a === String(t9.earlier) && e9.rows[2].b === String(j9.earlier), JSON.stringify(e9.rows));
      // 3-5: the week of Dec 21, Sunday, as Tyson (Tyson program, Jacquie pick-your-own, her snapshot locked as scoring 2)
      await open({ time: pm(SUN3), docs: sDocs({ v3: true, more: () => ({ 'profiles/jacquie/weekgoals/2026-12-21': wg('2026-12-21', 'choice', 3, 3, 2) }) }) });
      await page.waitForFunction(() => window.__store['results/2026-12-14'] && window.__store['results/2026-12-07'], null, { timeout: 20000 }); await quiet();
      await go(page, 'compete'); await ff(900);
      const r14 = await M(() => window.__store['results/2026-12-14']), r07 = await M(() => window.__store['results/2026-12-07']);
      check(P + 'the publish week closes with the numbers it was scored with: 31-26, Tyson; Dec 7 closes 1-1', r14 && r14.tyson === 31 && r14.jacquie === 26 && r14.winner === 'tyson' && r14.final === true && r07 && r07.tyson === 1 && r07.jacquie === 1 && r07.winner === null, JSON.stringify({ r14, r07 }));
      const v = await comp(), t3 = await score('tyson'), j3 = await score('jacquie');
      check(P + 'week of Dec 21: Tyson (program) 100 = Move 46 + 31 and Bonus 8 + 8 + 7; Jacquie (pick-your-own, locked as 2 by an older phone) 66 = Move 77 x 2/3 and Bonus 8 + 0 + 7',
        t3.scoring === 3 && near(t3.move, 77) && t3.pb === 8 && t3.variety === 8 && t3.weekend === 7 && t3.bonus === 23 && t3.total === 100 && t3.earlier === 0 &&
        j3.scoring === 3 && near(j3.move, 77 * 2 / 3) && j3.pb === 8 && j3.variety === 0 && j3.weekend === 7 && j3.total === 66 && j3.earlier === 0 && t3.fuel === 0 && t3.water === 0, JSON.stringify({ t3, j3 }));
      check(P + 'week of Dec 21 on Compete: 100 against 66, Move /77 77 and 51, Bonus /23 23 and 15, no Earlier rules row, all whole numbers',
        v.my === '100' && v.their === '66' && JSON.stringify(v.rows) === JSON.stringify([{ label: 'Move /77', a: '77', b: '51' }, { label: 'Bonus /23', a: '23', b: '15' }]) && [v.my, v.their].concat(...v.rows.map(r => [r.a, r.b])).every(x => /^\d+$/.test(x)), JSON.stringify(v.rows) + ' ' + v.my + '-' + v.their);
      // a full Move score is 77 from scoring 3 (moveFull: move >= 76.99), and the team week reads it: Tyson's 77 fills it,
      // Jacquie's 51.333 does not
      const lock21 = await M(() => { const e = document.getElementById('teamLock'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; });
      check(P + 'week of Dec 21: Move 77 fills the Move score, 51 does not (team week: 1 of 2 locked in)', t3.moveFull === true && j3.moveFull === false && t3.moveMax === 77 && lock21 === 'Team week: 1 of 2 locked in', JSON.stringify({ t: [t3.move, t3.moveFull, t3.moveMax], j: [j3.move, j3.moveFull], lock21 }));
      // the snapshot this visit locked for Tyson's week of Dec 21: scored 3, with the Dec 14 snapshot's nutrition targets
      // carried over unchanged for older cached versions (30-score.js lockWeeks)
      const s21 = await M(() => window.__store['profiles/tyson/weekgoals/2026-12-21'] || null);
      check(P + 'the new Dec 21 snapshot is scored 3 and carries the Dec 14 nutrition targets for older versions', !!s21 && s21.scoring === 3 && Object.keys(OLD_T).every(k => s21[k] === OLD_T[k]), JSON.stringify(s21));
      check(P + 'How it works shows the version 3 rule only: no "keeps the rules" line, no chip; "Weeks before Dec 21 kept the rules they were scored with."',
        v.fairNow === null && !v.chips.length && v.fair.includes('100 points a week, all from your workouts.') && v.move.includes('Tyson, on the lifting program: 46 for activity days (goal 4 a week) plus 31 for lift days (goal 2 a week).') &&
        v.move.includes('Jacquie, on pick-your-own: 77 for active days of 10 minutes or more (goal 3 a week).') && v.fairEarlier === 'Weeks before Dec 21 kept the rules they were scored with.', JSON.stringify({ now: v.fairNow, chips: v.chips, move: v.move, earlier: v.fairEarlier }));
      check(P + 'the season shows the closed weeks: Dec 14 "Tyson 31–26", Dec 7 "Tie 1–1", Nov 30 still "Tyson 61–58"', v.wk['2026-12-14'] === 'Tyson 31–26' && v.wk['2026-12-07'] === 'Tie 1–1' && v.wk['2026-11-30'] === 'Tyson 61–58', JSON.stringify(v.wk));
      const old = (await writes()).filter(w => /^results\/2026-1[01]-/.test(w.path)), keptR = await M(seed => Object.keys(seed).every(p => JSON.stringify(window.__store[p]) === JSON.stringify(seed[p])), resultsThrough('2026-11-30'));
      check(P + 'the results stored before Dec 7 are never written again', !old.length && keptR, JSON.stringify(old));
      // 5: plans swapped, as Jacquie
      await open({ time: pm(SUN3), me: 'jacquie', docs: sDocs({ v3: true, t: { plan: 'choice', move: { goalDays: 3, minMinutes: 10, protect: [] } }, j: { plan: 'program' },
        more: () => ({ 'profiles/tyson/weekgoals/2026-12-21': wg('2026-12-21', 'choice', 3, 3, 3), 'profiles/jacquie/weekgoals/2026-12-21': wg('2026-12-21', 'program', 4, 2, 3), 'profiles/jacquie/settings/program': { startDate: '2026-12-21', goal: 4, liftGoal: 2, maxed: {}, swaps: {}, split: 'full' } }) }) });
      // the two earlier-rules weeks close in this visit too: wait for their results, as the first Dec 27 visit does
      await page.waitForFunction(() => window.__store['results/2026-12-14'] && window.__store['results/2026-12-07'], null, { timeout: 20000 }); await quiet();
      await go(page, 'compete'); await ff(900);
      const x = await comp(), t4 = await score('tyson'), j4 = await score('jacquie');
      check(P + 'plans swapped: Tyson (pick-your-own) 100 = Move 77 and Bonus 23; Jacquie (program) 38 = Move 46 x 2/4 + 31 x 0/2 and Bonus 8 + 0 + 7',
        near(t4.move, 77) && t4.bonus === 23 && t4.total === 100 && near(j4.move, 23) && j4.bonus === 15 && j4.total === 38, JSON.stringify({ t4, j4 }));
      check(P + 'plans swapped, on Jacquie\'s phone: 38 against 100, Move /77 23 and 77, Bonus /23 15 and 23',
        x.my === '38' && x.their === '100' && JSON.stringify(x.rows) === JSON.stringify([{ label: 'Move /77', a: '23', b: '77' }, { label: 'Bonus /23', a: '15', b: '23' }]), JSON.stringify(x.rows) + ' ' + x.my + '-' + x.their);
      check(P + 'plans swapped: How it works gives Tyson the pick-your-own rule and Jacquie the program rule',
        x.move.includes('Tyson, on pick-your-own: 77 for active days of 10 minutes or more (goal 3 a week).') && x.move.includes('Jacquie, on the lifting program: 46 for activity days (goal 4 a week) plus 31 for lift days (goal 2 a week).') && !x.chips.length, x.move);
      check(P + 'plans swapped: the publish week still closes 31-26 for Tyson (its own snapshots), shown on Jacquie\'s phone as "Tyson 26–31"', x.wk['2026-12-14'] === 'Tyson 26–31', JSON.stringify(x.wk));
      const er = await allErrors();
      check(P + 'no errors', !er.length, er.join(' | '));
    });

    /* ---------- P: startup ---------- */
    // Listeners opened at startup, signed in (connect() in src/00-core.js; two private documents, prefs and drafts):
    //   Version 42: per person 10 collections (sessions, food, health, weekgoals, meals, plans, notes, sleep, chat,
    //               recaps) + 2 documents (settings, profile) = 12, x 2 people = 24; shared: 7 collections (foods,
    //               results, iou, cheers, teamchat, restaurants, preps) + comp/settings = 8; + prefs and drafts = 2: 34
    //   Version 43: per person 8 collections + 2 documents = 10, x 2 = 20; shared: 4 collections + comp/settings = 5;
    //               + prefs and drafts = 2: 27
    const V42_LISTENERS = 34;
    const startupSubs = () => {
      const L = ['doc:data/users/' + UID + '/prefs', 'doc:data/users/' + UID + '/drafts'];
      ['tyson', 'jacquie'].forEach(p => { const pr = 'profiles/' + p; L.push('col:' + (p === 'tyson' ? 'sessions' : pr + '/sessions'));
        ['health', 'weekgoals', 'plans', 'notes', 'sleep', 'chat', 'recaps'].forEach(c => L.push('col:' + pr + '/' + c));
        L.push('doc:' + (p === 'tyson' ? 'settings/program' : pr + '/settings/program'), 'doc:' + pr); });
      ['results', 'iou', 'cheers', 'teamchat'].forEach(c => L.push('col:' + c)); L.push('doc:comp/settings');
      return L.sort();
    };
    /* ---------- U: the stair stepper ---------- */
    await section('U', async () => {
      const P = B + ' U ';
      const tile = () => M(() => { const t = document.querySelector('#addCardio .tr-t .tiny'), lh = parseFloat(getComputedStyle(t).lineHeight) || 16, g = document.getElementById('addCardio').getBoundingClientRect();
        return { text: t.textContent, lines: Math.round(t.getBoundingClientRect().height / lh), clip: t.scrollWidth > t.clientWidth + 1, w: Math.round(g.width), h: Math.round(g.height), fits: document.querySelector('#ov .ov').scrollHeight <= document.querySelector('#ov .ov').clientHeight + 1 }; });
      // Tyson's days are at sessions/<date> (the first profile's path, Version 1), Jacquie's at profiles/jacquie/sessions/<date>
      const acts = (pid, d) => M(([pid, d]) => { const x = window.__store[(pid === 'tyson' ? '' : 'profiles/' + pid + '/') + 'sessions/' + d]; return JSON.parse(JSON.stringify(((x && x.acts) || []).filter(a => a.a === 'stairstep'))); }, [pid, d]);
      const waitAct = async (pid, d) => { let a = []; for (let k = 0; k < 20 && !a.length; k++) { await ff(400); a = await acts(pid, d); } return a; };
      // Tyson: lifting program, Healthplex
      await open({ time: pm(TUE), docs: wDocs() });
      await tap('#addBtn'); await page.waitForSelector('#addGrid');
      const t0 = await tile();
      check(P + 'Tyson: the Cardio tile names the stepper ("' + t0.text + '") and the sheet still fits', /stepper/.test(t0.text) && /lap swim/.test(t0.text) && !t0.clip && t0.w >= 160 && t0.h >= 84 && t0.fits, JSON.stringify(t0));
      await tap('#addCardio'); await page.waitForSelector('#cilogOpts0');
      const optsT = await page.$$eval('#cilogOpts0 button', els => els.map(e => e.textContent));
      check(P + 'Tyson: Add > Cardio offers the stair stepper after the elliptical', JSON.stringify(optsT) === JSON.stringify(['Track walk', 'Track run/walk', 'Treadmill (Fitness+)', 'Bike', 'Elliptical', 'Stair stepper', 'Lap swim']), JSON.stringify(optsT));
      await tap('#cilogOpts0 [data-v="stairstep"]');
      await page.fill('#cilogMin0', '20'); await ff(200);
      await tap('#cilogSave'); const a1 = await waitAct('tyson', TUE);
      check(P + 'Tyson: a logged stair stepper saves as stairstep, "Stair stepper, easy", 20 min, counting as movement', a1.length === 1 && a1[0].name === 'Stair stepper, easy' && a1[0].min === 20 && a1[0].mv === true, JSON.stringify(a1));
      // the coach: its Healthplex line, the activity list it logs from, and tool sizes
      const co = await M(() => { const L = window.MorningLaps, p = L.chatPrompt('tyson', []), enc = x => new TextEncoder().encode(String(x || '')).length;
        return { hp: /treadmills, bikes, ellipticals, stair steppers, rowing machines\./.test(p), list: p.includes('stairstep (Stair stepper, easy)'), max: Math.max(...['tyson', 'jacquie', 'team'].flatMap(w => L.chatTools(w, []).map(t => enc(t.description)))) }; });
      check(P + 'the coach knows the Healthplex has stair steppers and can log one by its key; every tool description is under 1024 bytes (largest ' + co.max + ')', co.hp && co.list && co.max < 1024, JSON.stringify(co));
      let er = await allErrors(); check(P + 'Tyson: no errors', !er.length, er.join(' | '));
      // Jacquie: pick-your-own, Healthplex, going easy on her knees
      const jd = wDocs(); jd.kv['profiles/jacquie'] = Object.assign({}, jd.kv['profiles/jacquie'], { move: Object.assign({}, (jd.kv['profiles/jacquie'] || {}).move, { protect: ['knee'] }) });
      await open({ time: pm(TUE), me: 'jacquie', docs: jd });
      await tap('#addBtn'); await page.waitForSelector('#addGrid');
      const t1 = await tile();
      check(P + 'Jacquie: the Cardio tile names the stepper too and the sheet still fits', /stepper/.test(t1.text) && !t1.clip && t1.fits, JSON.stringify(t1));
      await tap('#addCardio'); await page.waitForSelector('#cilogOpts0');
      const optsJ = await page.$$eval('#cilogOpts0 button', els => els.map(e => e.textContent));
      check(P + 'Jacquie: Add > Cardio offers the stair stepper, after the ones that spare her knees', JSON.stringify(optsJ) === JSON.stringify(['Track walk', 'Treadmill walk', 'Bike', 'Elliptical', 'Lap swim', 'Track run/walk', 'Stair stepper']), JSON.stringify(optsJ));
      // Start Live: the same list, and the stepper runs as a timer
      await tap('[data-a="cilog-back"]'); await page.waitForSelector('#addGrid'); await tap('#modeSwitch [data-v="live"]'); await ff(600);
      await tap('#addCardio'); await page.waitForSelector('#addCardioList');
      const optsL = await page.$$eval('#addCardioList .fn', els => els.map(e => e.textContent));
      check(P + 'Jacquie: in Start Live, Add > Cardio lists it the same way', JSON.stringify(optsL) === JSON.stringify(optsJ), JSON.stringify(optsL));
      await tap('[data-a="add-cardio-live"][data-k="stairstep"]'); await page.waitForSelector('#wm:not([hidden])'); await ff(600);
      const w = await M(() => ({ title: (document.querySelector('#wm .wm-top') || {}).textContent || '', body: (document.querySelector('#wm .wm-body') || {}).textContent || '' }));
      check(P + 'Jacquie: a live stair stepper runs as a timer named "Stair stepper, easy"', /Stair stepper, easy/.test(w.title + w.body), JSON.stringify(w).slice(0, 300));
      await tap('#wm [data-a="wm-quit"]'); if (await has('#wmQuitDrop')) { await tap('#wmQuitDrop'); if (await has('#wmQuitDrop')) await tap('#wmQuitDrop'); } else await tap('#wmQuitKeep'); await ff(600); await closeAll();
      await go(page, 'train'); await ff(300);
      await tap('#addBtn'); await page.waitForSelector('#addGrid'); await tap('#addMore'); await page.waitForSelector('#moreCats');
      await tap('#moreCats [data-cat="cardio"]'); await page.waitForSelector('[data-a="act"][data-k="stairstep"]');
      const b = await M(() => { const e = document.querySelector('[data-a="act"][data-k="stairstep"]'), d = e.querySelector('.ai path'); return { name: e.querySelector('.an').textContent, meta: e.querySelector('.am').textContent, warn: (e.querySelector('.aw') || {}).textContent || '', icon: d ? d.getAttribute('d') : '' }; });
      check(P + 'Jacquie: Easy cardio lists "Stair stepper, easy", 10 min, gentle, with the stairs icon and "Go easy: knees"', b.name === 'Stair stepper, easy' && b.meta === '10 min · gentle' && /knees/.test(b.warn) && b.icon === 'M4 19h4v-4h4v-4h4V7h4', JSON.stringify(b));
      await tap('[data-a="act"][data-k="stairstep"]'); await page.waitForSelector('#actLog');
      const sh = await M(() => ({ min: document.getElementById('actMin').value, text: document.querySelector('#ov .ov').textContent }));
      check(P + 'Jacquie: its sheet starts at 10 minutes and says how to do it easy', sh.min === '10' && /hands light on the rails/.test(sh.text), JSON.stringify(sh).slice(0, 300));
      await tap('#actLog'); const a2 = await waitAct('jacquie', TUE);
      check(P + 'Jacquie: it saves as stairstep, "Stair stepper, easy", 10 min, with the fields older versions read (name, min, mv)', a2.length === 1 && a2[0].name === 'Stair stepper, easy' && a2[0].min === 10 && a2[0].mv === true && typeof a2[0].id === 'string', JSON.stringify(a2));
      er = await allErrors(); check(P + 'Jacquie: no errors', !er.length, er.join(' | '));
    });

    await section('V', async () => {
      const P = B + ' V ';
      await open({ time: pm(TUE), docs: sDocs({ t: { tips: 'some' } }) });
      const lab = async text => { await M(t => { const b = document.getElementById('tipb'); if (b) b.hidden = true; window.MorningLaps.tipPush({ lvl: 'some', text: t }); }, text); await ff(400);
        return M(() => { const b = document.getElementById('tipMain'); return b && !document.getElementById('tipb').hidden ? b.getAttribute('aria-label') : null; }); };
      const a1 = await lab('That counts: 3 of 5 active days this week.');
      check(P + 'a coach tip that ends in a period is read with one period before "Tap to open the chat"', a1 === 'Coach tip: That counts: 3 of 5 active days this week. Tap to open the chat.', JSON.stringify(a1));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    /* ---------- D: a snapshot sent for another save never takes back what this phone is still saving (V43-14) ---------- */
    await section('D', async () => {
      const P = B + ' D ';
      await open({ time: pm(TUE), docs: sDocs({}) });
      // a coach's reply being saved (the store has it 20 ms later), and a save of something else landing first: every
      // listener gets a snapshot, and the chat's has no reply yet (Version 42 took the reply off the screen until its own
      // save landed: the reply bubble vanished for a moment after the memory notes saved)
      const c = await M(async () => {
        const L = window.MorningLaps, s = L.state, path = 'profiles/tyson/chat/zzheld', has = () => !!(s.data.tyson.chat || {}).zzheld;
        const p = L.put(path, { v: 1, role: 'coach', text: 'Held reply', at: new Date().toISOString() });
        const before = has();
        window.__remoteSet('profiles/jacquie/notes/zzother', { v: 1, text: 'another save' });
        const during = has(), inStore = !!window.__store[path];
        await p; const after = has(), stored = !!window.__store[path];
        window.__remoteSet('profiles/jacquie/notes/zzother2', { v: 1, text: 'one more' });
        return { before, during, inStoreDuring: inStore, after, stored, later: has() };
      });
      check(P + 'a chat message being saved stays on the phone when a snapshot without it comes first, and stays after its save', c.before && !c.inStoreDuring && c.during && c.after && c.stored && c.later, JSON.stringify(c));
      // the same for one document (the profile): the store's older copy does not replace it while it is being saved
      const d = await M(async () => {
        const L = window.MorningLaps, s = L.state, cur = JSON.parse(JSON.stringify(s.data.tyson.profile || {}));
        const p = L.put('profiles/tyson', Object.assign(cur, { zzMark: 7 }));
        window.__remoteSet('profiles/jacquie/notes/zzother3', { v: 1, text: 'another save' });
        const during = (s.data.tyson.profile || {}).zzMark;
        await p; const after = (s.data.tyson.profile || {}).zzMark;
        window.__remoteSet('profiles/jacquie/notes/zzother4', { v: 1, text: 'one more' });
        return { during, after, later: (s.data.tyson.profile || {}).zzMark, stored: (window.__store['profiles/tyson'] || {}).zzMark };
      });
      check(P + 'a profile being saved keeps this phone\'s copy when the store\'s older one comes first', d.during === 7 && d.after === 7 && d.later === 7 && d.stored === 7, JSON.stringify(d));
      // a refused save overlapping a later save of the same document: the later one is what shows once it lands (the
      // refused one's put-back must not cover it)
      const o = await M(async () => {
        const L = window.MorningLaps, s = L.state, path = 'profiles/tyson/notes/zzover', has = () => ((s.data.tyson.notes || {}).zzover || {}).text || null;
        window.__failSet = true;
        let atX = null;
        const px = L.write(path, { v: 1, text: 'X' }).then(r => { window.__failSet = false; atX = { shown: has(), stored: (window.__store[path] || {}).text || null }; return r; }); // refused; the next set is let through
        const py = L.put(path, { v: 1, text: 'Y' }).then(() => 'ok', () => 'refused');
        const rx = await px, ry = await py; // read at once: a snapshot from any later save would cover a wrong screen
        return { x: rx, y: ry, atX, shown: has(), stored: (window.__store[path] || {}).text || null };
      });
      // atX: read the moment the refused save is put back, with Y not stored yet (a put-back over Y would show here)
      check(P + 'a refused save followed by a later save of the same note: the later one shows and is stored', o.x === false && o.y === 'ok' && o.atX && o.atX.shown === 'Y' && o.atX.stored === null && o.shown === 'Y' && o.stored === 'Y', JSON.stringify(o));
      // two saves of one setting, the second refused: the first one, which the store has, shows (Version 43 before this
      // check kept the refused one on the screen while the toast said it was not saved)
      const t = await M(async () => {
        const L = window.MorningLaps, s = L.state, path = 'profiles/tyson/notes/zztwo', has = () => ((s.data.tyson.notes || {}).zztwo || {}).text || null;
        const pa = L.put(path, { v: 1, text: 'A' }).then(() => { window.__failSet = true; return 'ok'; }, () => 'refused'); // A lands; B is refused
        const pb = L.put(path, { v: 1, text: 'B' }).then(() => 'ok', () => 'refused');
        const ra = await pa, rb = await pb; window.__failSet = false;
        return { a: ra, b: rb, shown: has(), stored: (window.__store[path] || {}).text || null };
      });
      check(P + 'two saves of one note, the second refused: the first one, which is stored, shows', t.a === 'ok' && t.b === 'refused' && t.shown === 'A' && t.stored === 'A', JSON.stringify(t));
      // the store's copy is not what this phone sent (the other phone's save merged in): the store's copy shows once the
      // save finishes, so a later save from this phone builds on it
      const g = await M(async () => {
        const L = window.MorningLaps, s = L.state, path = 'profiles/jacquie/notes/zzmerged', st = window.__store; let val;
        Object.defineProperty(st, path, { configurable: true, enumerable: true, get: () => val, set: v => { val = Object.assign({}, v, { countdown: 'from Jacquie\'s phone' }); } });
        await L.put(path, { v: 1, text: 'from this phone' });
        const n = (s.data.jacquie.notes || {}).zzmerged || {};
        delete st[path]; st[path] = val; // a plain value again
        return { text: n.text || null, countdown: n.countdown || null, stored: (val || {}).countdown || null };
      });
      check(P + 'the store\'s copy differs from what was sent: it shows once the save finishes', g.text === 'from this phone' && g.countdown === 'from Jacquie\'s phone' && g.stored === 'from Jacquie\'s phone', JSON.stringify(g));
      // the other phone saves the same document just after this phone's save reached the store: its copy shows once this
      // phone's save finishes (it is the newer one; held back while saving, it must not be lost)
      const j = await M(async () => {
        const L = window.MorningLaps, s = L.state, path = 'profiles/jacquie/notes/zzboth', st = window.__store; let val, armed = true;
        Object.defineProperty(st, path, { configurable: true, enumerable: true, get: () => val, set: v => { val = v; if (armed) { armed = false; queueMicrotask(() => window.__remoteSet(path, { v: 1, text: 'from Jacquie\'s phone' })); } } });
        await L.put(path, { v: 1, text: 'from this phone' });
        const shown = ((s.data.jacquie.notes || {}).zzboth || {}).text || null;
        delete st[path]; st[path] = val; // a plain value again
        return { shown, stored: (val || {}).text || null };
      });
      check(P + 'the other phone\'s save landing just after this phone\'s shows once this phone\'s save finishes', j.shown === 'from Jacquie\'s phone' && j.stored === 'from Jacquie\'s phone', JSON.stringify(j));
      // a one-tap save refused while the other phone saved the same note: the other phone's copy, which is stored, shows
      // (not this phone's older one put back); then a second refused save with nothing from the store meanwhile is put back
      // to that copy
      const h = await M(async () => {
        const L = window.MorningLaps, s = L.state, path = 'profiles/tyson/notes/zzrefq', has = () => ((s.data.tyson.notes || {}).zzrefq || {}).text || null, kept = () => (window.__store[path] || {}).text || null;
        try {
          await L.put(path, { v: 1, text: 'P' });
          window.__failSet = true;
          const px = L.write(path, { v: 1, text: 'X' });
          window.__remoteSet(path, { v: 1, text: 'Q' }); // lands while this phone's save is on its way
          const first = { x: await px, shown: has(), stored: kept() };
          const ry = await L.write(path, { v: 1, text: 'Y' });
          return { first, y: ry, shown: has(), stored: kept() };
        } finally { window.__failSet = false; }
      });
      check(P + 'a refused save while the other phone saved the same note: its copy shows, and a second refused save goes back to it', h.first.x === false && h.first.shown === 'Q' && h.first.stored === 'Q' && h.y === false && h.shown === 'Q' && h.stored === 'Q', JSON.stringify(h));
      // a change from the other phone, with nothing of this phone's being saved, still shows
      const r = await M(() => { window.__remoteSet('profiles/tyson/chat/zzremote', { v: 1, role: 'me', text: 'from the other phone', at: new Date().toISOString() }); return !!(window.MorningLaps.state.data.tyson.chat || {}).zzremote; });
      check(P + 'a document from the other phone still shows at once', r, String(r));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    /* ---------- M: the app's own scroll never shrinks the tab bar, however late its scroll event comes (V43-10) ---------- */
    await section('M', async () => {
      const P = B + ' M ';
      await open({ time: pm(TUE), docs: sDocs({}) });
      const mini = () => M(() => document.getElementById('tabs').classList.contains('mini'));
      const y = () => M(() => Math.round(window.scrollY));
      await go(page, 'me'); await ff(300);
      await M(() => window.scrollTo(0, 900)); await page.waitForTimeout(300);
      check(P + 'scrolling Me down by hand shrinks the bar', await mini() && await y() === 900, JSON.stringify([await mini(), await y()]));
      await go(page, 'train'); await ff(300);
      await M(() => window.scrollTo(0, 0)); await page.waitForTimeout(300);
      check(P + 'Train at the top: the bar is full size', !(await mini()), String(await mini()));
      // back to Me: the app puts the page back at its place (900); the phone stays busy for 600 ms before the scroll event
      // lands (a long tab still drawing; Version 42 shrank the bar here, and the lab's clock jump did the same: 15-me-looks 048)
      const busy = await M(() => { location.hash = 'me'; window.dispatchEvent(new HashChangeEvent('hashchange')); const t0 = Date.now(); let n = 0; while (Date.now() - t0 < 600 && n < 3e8) n++; return Date.now() - t0; });
      await page.waitForTimeout(400);
      const back = { busy, y: await y(), mini: await mini(), tab: await M(() => window.MorningLaps.state.tab) };
      check(P + 'Me opens at its place (900) with the bar full size, though the scroll event came 600 ms late', back.tab === 'me' && back.y === 900 && !back.mini && busy >= 600, JSON.stringify(back));
      await M(() => window.scrollTo(0, 1200)); await page.waitForTimeout(300);
      check(P + 'scrolling on down by hand after that still shrinks the bar', await mini(), String(await mini()));
      await M(() => window.scrollTo(0, 1100)); await page.waitForTimeout(300);
      check(P + 'scrolling up brings it back', !(await mini()), String(await mini()));
      check(P + 'no errors', !errors.length, errors.join(' | ')); errors.length = 0;
    });

    /* ---------- B: the tab bar stays on screen and tappable inside the artifact viewer (V43-9) ---------- */
    await section('B', async () => {
      const P = B + ' B ', http = require('http'), HEAD = 98, KBD = 336; errors.length = 0;
      // The host, as the Claude app draws it: the artifact viewer's header (98 px) above a frame of the app, from another
      // site, as tall as the screen, so the frame's bottom is 98 px below the screen. body.tall makes the frame 1600 px
      // and lets the host scroll it (the frame itself is never told: no scroll or resize event reaches it).
      const hostHTML = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>' +
        'html,body{margin:0;height:100%}body{overflow:hidden}body.tall{overflow:auto}header{height:' + HEAD + 'px;background:#ddd;overflow:hidden;font:16px system-ui}' +
        'iframe{display:block;width:100%;height:100vh;border:0}body.kbd iframe{height:calc(100vh - ' + KBD + 'px)}body.tall iframe{height:1600px}</style></head>' +
        '<body><header id="h">Artifact viewer</header><iframe id="app" src="' + URL + '"></iframe></body></html>';
      const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(hostHTML); });
      await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
      try {
        ctx = await browser.newContext(bn === 'webkit' ? Object.assign({}, devices['iPhone 15']) : { viewport: { width: 393, height: 659 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
        page = await ctx.newPage(); watch(page);
        // this section's own record of the errors, with the error's name (Playwright cuts WebKit's message at "http:" and
        // keeps the start in the name) and whether live mode had been asked for yet
        const bErr = []; let liveAsked = false;
        page.on('pageerror', e => bErr.push({ live: liveAsked, s: (e.name || '') + ': ' + e.message }));
        page.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) bErr.push({ live: liveAsked, s: 'console: ' + m.text() }); });
        await page.clock.install({ time: T('2026-12-19T19:21:00Z') }); // Sat Dec 19, 2:21 pm in Indianapolis, as in Tyson's screenshot
        // every frame: this phone is Tyson's, and "another app" is faked (a test cannot hide the page): visibilityState
        // turns hidden, then visible again, each with its visibilitychange
        await page.addInitScript(() => {
          if (!localStorage.getItem('ml.me')) localStorage.setItem('ml.me', JSON.stringify('tyson'));
          let vis = 'visible';
          Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => vis });
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => vis === 'hidden' });
          window.__setVis = v => { vis = v; document.dispatchEvent(new Event('visibilitychange')); };
          // as on the iPhone, an observer says nothing while the page is hidden, and what it would have said is lost
          // (src/64-dock.js, Version 32): only the way back (the page turning visible, the guard) can put the bar right
          const IO = window.IntersectionObserver;
          if (IO) window.IntersectionObserver = class extends IO { constructor(cb, o) { super((es, ob) => { if (vis !== 'hidden') cb(es, ob); }, o); } };
          // a pop-up in the middle of the screen (a week's final result) covers the bar on purpose: closed as it opens, as
          // helpers.newPage does for every suite
          window.addEventListener('DOMContentLoaded', () => {
            const ov = document.getElementById('ov'); if (!ov) return;
            const sweep = () => { const b = ov.classList.contains('center') && ov.querySelector('[data-a="ov-close"]'); if (b) b.click(); };
            new MutationObserver(sweep).observe(ov, { childList: true, attributes: true }); sweep();
          });
        });
        await page.addInitScript(acct(sDocs({}), 'window.__dlMode="ok";window.__uid=' + JSON.stringify(UID) + ';' + CERR) + STUB + DBLOG);
        await page.goto('http://localhost:' + srv.address().port + '/');
        const fr = () => page.frames().find(f => f.url().startsWith(ORIGIN));
        const wait = ms => page.waitForTimeout(ms);
        const loaded = async () => {
          for (let i = 0; i < 100 && !fr(); i++) await wait(100);
          await fr().waitForFunction(() => !window.__before && window.MorningLaps && window.MorningLaps.state.ready && !!document.querySelector('#main > *'), null, { timeout: 20000 });
          await fr().evaluate(() => { const L = window.MorningLaps; for (let n = 0; L.state.ov && n < 8; n++) L.closeOv(); }); // a pop-up steps the bar aside on purpose
          await wait(100); // the bar is looked at from 100 ms after the app is ready, and must be docked within 800 ms more (bar())
        };
        const host = (f, a) => page.evaluate(f, a);
        // Where the bar is on the screen, and whether a finger on each of its buttons reaches it: inside the part of the
        // screen that shows, the host's own hit test lands on the frame, and the frame's lands on that button.
        const look = async () => {
          const f = await fr().evaluate(() => {
            const nav = document.getElementById('tabs'), r = nav.getBoundingClientRect(), cs = getComputedStyle(nav);
            const tabs = Array.from(nav.querySelectorAll('a[data-tab]')).filter(a => a.getClientRects().length).map(a => { const b = a.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, e = document.elementFromPoint(x, y), hit = e && e.closest('a[data-tab]'); return { tab: a.dataset.tab, x, y, hit: hit ? hit.dataset.tab : e ? e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') : null }; });
            const ae = document.activeElement, d = window.MorningLaps.dock;
            return { top: r.top, bottom: r.bottom, shown: cs.visibility === 'visible' && cs.display !== 'none' && r.height > 0, mini: nav.classList.contains('mini'), lift: d.lift, tab: window.MorningLaps.state.tab, tabs, kbd: document.documentElement.classList.contains('kbd'), active: ae && ae !== document.body ? (ae.id || ae.tagName.toLowerCase()) : null, held: !!(d.down || d.tap) };
          });
          const h = await host(pts => { const fr = document.getElementById('app').getBoundingClientRect(), vh = window.visualViewport ? visualViewport.height : innerHeight, vw = window.visualViewport ? visualViewport.width : innerWidth;
            return { fy: fr.top, fx: fr.left, vh, vw, hits: pts.map(p => { const x = fr.left + p.x, y = fr.top + p.y, e = x >= 0 && y >= 0 && x < vw && y < vh ? document.elementFromPoint(x, y) : null; return e ? (e.id || e.tagName.toLowerCase()) : null; }) }; }, f.tabs.map(t => ({ x: t.x, y: t.y })));
          const top = Math.round(h.fy + f.top), bottom = Math.round(h.fy + f.bottom), miss = f.tabs.filter((t, i) => h.hits[i] !== 'app' || t.hit !== t.tab).map((t, i) => t.tab + ' (' + h.hits[f.tabs.indexOf(t)] + '/' + t.hit + ')');
          // docked: its bottom edge 12 px above the bottom of what shows (the page's own gap; a test has no home indicator)
          const ok = f.shown && f.tabs.length >= 4 && top >= 0 && bottom <= Math.round(h.vh) && Math.abs(bottom - (h.vh - 12)) <= 2 && !miss.length;
          return { ok, top, bottom, visible: Math.round(h.vh), lift: f.lift, mini: f.mini, tab: f.tab, miss, f, h };
        };
        // the bar is docked and every button answers within 800 ms of the event (the dock looks again at once, and its guard
        // asks again every quarter second: Version 43 takes at most about 400 ms here; Version 42 took up to a second, and in
        // most of these layouts never came back)
        const bar = async (label, ms = 800) => {
          const t0 = Date.now(); let o = await look();
          while (!o.ok && Date.now() - t0 < ms) { await wait(100); o = await look(); }
          check(P + label + ': the whole bar is at the bottom of the visible part of the screen and each of its buttons is under the finger', o.ok,
            JSON.stringify({ top: o.top, bottom: o.bottom, visible: o.visible, lift: o.lift, mini: o.mini, tab: o.tab, miss: o.miss, kbd: o.f.kbd, active: o.f.active, held: o.f.held, after: Date.now() - t0 + ' ms' }));
          return o;
        };
        // a real tap on a bar button, at its place on the screen: the tab opens
        const tapTab = async tab => {
          const o = await look(), i = o.f.tabs.findIndex(t => t.tab === tab), t = o.f.tabs[i];
          if (!t) { check(P + 'the ' + tab + ' button is drawn', false, JSON.stringify(o.f.tabs)); return; }
          await page.touchscreen.tap(o.h.fx + t.x, o.h.fy + t.y); let now = null;
          for (let k = 0; k < 30; k++) { await wait(100); now = await fr().evaluate(() => window.MorningLaps.state.tab); if (now === tab) break; }
          check(P + 'a real tap on ' + tab + ' in the bar opens ' + tab, now === tab, String(now));
          await wait(500);
        };
        const away = async (headTo, label) => { // to another app and back; the host lays itself out again meanwhile
          await fr().evaluate(() => window.__setVis('hidden')); await wait(300);
          await host(px => { document.getElementById('h').style.height = px + 'px'; }, headTo); await wait(600);
          await fr().evaluate(() => { window.__setVis('visible'); window.dispatchEvent(new Event('focus')); });
          await bar(label);
        };

        await loaded();
        const first = await bar('first load (Sat 2:21 pm, Train)');
        const onLog = await fr().evaluate(() => ({ tab: window.MorningLaps.state.tab, checkin: !!document.getElementById('checkin') }));
        check(P + 'the first screen is Train with the check-in showing, as in the screenshot', onLog.tab === 'train' && onLog.checkin, JSON.stringify(onLog));
        check(P + 'the frame is cut ' + HEAD + ' px at the bottom by the header and the bar is lifted by that much', first.lift === HEAD, String(first.lift));

        for (const tab of ['train', 'coach', 'compete', 'me']) {
          const T_ = tab[0].toUpperCase() + tab.slice(1) + ': ';
          if (tab !== 'train') await tapTab(tab);
          await bar(T_ + 'opened');
          // scrolling the page: the bar shrinks going down and opens again at the top
          await fr().evaluate(() => window.scrollTo(0, 99999)); await wait(400); await bar(T_ + 'scrolled down');
          await fr().evaluate(() => window.scrollTo(0, 0)); await wait(400); await bar(T_ + 'scrolled back up');
          // the host scrolls a frame taller than the screen (the frame is never told)
          await host(() => { document.body.classList.add('tall'); }); await wait(400); await bar(T_ + 'tall frame');
          // (to the end first: from there on the frame covers the whole screen, so the share of it on screen stays the same
          // while it slides back, and Version 42's measure never heard of it; its bar went below the screen)
          await host(() => window.scrollTo(0, 99999)); await wait(150); await bar(T_ + 'host scrolled to the end');
          await host(() => window.scrollTo(0, 500)); await wait(150); await bar(T_ + 'host scrolled back to 500 px');
          await host(() => window.scrollTo(0, 200)); await wait(150); await bar(T_ + 'host scrolled back to 200 px');
          await host(() => window.scrollTo(0, 0)); await wait(150); await bar(T_ + 'host scrolled back to the top');
          await host(() => { document.body.classList.remove('tall'); }); await wait(400); await bar(T_ + 'frame back to the screen\'s height');
          // the same with the header out of the way: the frame starts at the top of the screen and its share on screen
          // never changes as it slides, so the sentinel has nothing to say at all
          await host(() => { document.getElementById('h').style.height = '0px'; document.body.classList.add('tall'); }); await wait(400); await bar(T_ + 'no header, tall frame');
          await host(() => window.scrollTo(0, 500)); await wait(150); await bar(T_ + 'no header, host scrolled 500 px');
          await host(() => window.scrollTo(0, 99999)); await wait(150); await bar(T_ + 'no header, host scrolled to the end');
          await host(() => window.scrollTo(0, 300)); await wait(150); await bar(T_ + 'no header, host scrolled back to 300 px');
          await host(() => window.scrollTo(0, 0)); await wait(150); await bar(T_ + 'no header, host scrolled back to the top');
          await host(px => { document.getElementById('h').style.height = px + 'px'; document.body.classList.remove('tall'); }, HEAD); await wait(400); await bar(T_ + 'the header back, the frame back to the screen\'s height');
          // back from another app, the header gone meanwhile, and then back again
          await away(0, T_ + 'back from another app, the header gone');
          await away(HEAD, T_ + 'back from another app, the header back');
          // turned sideways and back
          await page.setViewportSize({ width: 852, height: 393 }); await wait(500); await bar(T_ + 'turned sideways');
          await page.setViewportSize({ width: 393, height: 659 }); await wait(500); await bar(T_ + 'turned back upright');
          // a reload of the frame, on this tab
          await fr().evaluate(() => { window.__before = 1; setTimeout(() => location.reload(), 0); });
          await wait(300);
          await loaded();
          const t = await fr().evaluate(() => window.MorningLaps.state.tab);
          check(P + T_ + 'a reload keeps the tab', t === tab, String(t));
          await bar(T_ + 'reloaded');
        }
        // the keyboard: a tap in the coach's text box, the host shrinks the frame for the keyboard, then the keyboard closes
        await tapTab('coach');
        const box = await fr().evaluate(() => { const b = document.getElementById('chatText'), r = b && b.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; });
        if (!box) check(P + 'the coach\'s text box is drawn', false, '');
        else {
          const h0 = await host(() => document.getElementById('app').getBoundingClientRect().top);
          await page.touchscreen.tap(box.x, h0 + box.y); await wait(300);
          const typing = await fr().evaluate(() => document.activeElement && document.activeElement.id);
          check(P + 'a tap in the coach\'s text box puts the cursor there', typing === 'chatText', String(typing));
          await host(() => { document.body.classList.add('kbd'); }); await wait(600);
          await fr().evaluate(() => document.activeElement && document.activeElement.blur()); await wait(100);
          await host(() => { document.body.classList.remove('kbd'); }); await wait(300);
          await bar('Coach: the keyboard closed');
          await tapTab('train'); await bar('Train: after the keyboard');
        }
        // Top (Me > Tab bar position, the way out if the bottom bar misbehaves) with a live workout made small: the pill,
        // the way back into the workout, sits at the bottom of what shows and answers a tap (V43-11: in Top mode it was not
        // lifted, so the header's cut hid it)
        const tapIn = async sel => { // a real tap at the element's place on the screen; false when it is not drawn or not under the finger there
          const r = await fr().evaluate(q => { const e = document.querySelector(q); if (!e || !e.getClientRects().length) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
          if (!r) return false; await wait(200);
          const r2 = await fr().evaluate(q => { const e = document.querySelector(q), b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, at = document.elementFromPoint(x, y); return { x, y, hit: !!(at && (at === e || e.contains(at))) }; }, sel);
          const h = await host(p => { const b = document.getElementById('app').getBoundingClientRect(), vh = window.visualViewport ? visualViewport.height : innerHeight, x = b.left + p.x, y = b.top + p.y, e = x >= 0 && y >= 0 && y < vh ? document.elementFromPoint(x, y) : null; return { x: b.left, y: b.top, hit: e ? e.id : null }; }, r2);
          if (!r2.hit || h.hit !== 'app') return false;
          await page.touchscreen.tap(h.x + r2.x, h.y + r2.y); await wait(400); return true;
        };
        await tapTab('me');
        check(P + 'Top: Me > Tab bar position > Top is drawn and tapped', await tapIn('[data-a="tabpos"][data-v="top"]'), '');
        const topOn = await fr().evaluate(() => document.documentElement.classList.contains('tabtop'));
        check(P + 'Top: the bar moves under the title', topOn, String(topOn));
        { // scrolled down Me in Top: every button under the finger (V43-12: the header covered the bar once the page scrolled)
          const o = await look(), sy = await fr().evaluate(() => Math.round(window.scrollY));
          check(P + 'Top: with Me scrolled down, the bar shows under the header and each of its buttons is under the finger', o.f.shown && o.f.tabs.length >= 4 && o.top >= 0 && !o.miss.length && sy > 200, JSON.stringify({ top: o.top, bottom: o.bottom, scrollY: sy, miss: o.miss }));
        }
        { // Coach scrolled down in Top: the coach's pin sticks below the bar, not over it (V43-12)
          await tapTab('coach');
          await fr().evaluate(() => window.scrollTo(0, 99999)); await wait(400);
          const o = await look(), c = await fr().evaluate(() => { const p = document.getElementById('coachPin'), b = p && p.getClientRects().length ? p.getBoundingClientRect() : null; return { sy: Math.round(window.scrollY), pin: b ? { top: Math.round(b.top), bottom: Math.round(b.bottom) } : null, bar: Math.round(document.getElementById('tabs').getBoundingClientRect().bottom) }; });
          // the pin is stuck (the page scrolled past it) right below the bar: 2 px under its bottom edge
          check(P + 'Top: with Coach scrolled down, the bar shows under the header, each of its buttons is under the finger, and the coach\'s pin sticks just below it', o.f.shown && o.f.tabs.length >= 4 && o.top >= 0 && !o.miss.length && !!c.pin && Math.abs(c.pin.top - (c.bar + 2)) <= 1, JSON.stringify({ top: o.top, bottom: o.bottom, miss: o.miss, coach: c }));
          // Top mode, not typing: the composer sits where the bar would be at the bottom (no empty band a bar's height under it),
          // and the newest message, scrolled to, still ends above it (V43-19: it floated a bar's height up, an empty band under it)
          const cm = await fr().evaluate(() => { const c = document.getElementById('composer'), l = document.getElementById('chatList'), last = l && l.lastElementChild; if (!c || !last) return null;
            const r = c.getBoundingClientRect(), m = last.getBoundingClientRect(), lift = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lift')) || 0;
            return { under: Math.round(innerHeight - r.bottom - lift), top: Math.round(r.top), last: Math.round(m.bottom), lift: Math.round(lift) }; });
          check(P + 'Top: the coach\'s composer sits at the bottom with no empty band under it, and the newest message ends above it', !!cm && cm.under >= 0 && cm.under <= 24 && cm.last <= cm.top, JSON.stringify(cm));
          // typing to the coach in Top mode: the bar is not drawn, and the pin moves up under the header (no empty band)
          const bx = await fr().evaluate(() => { const b = document.getElementById('chatText'), r = b && b.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; });
          if (!bx) check(P + 'Top: the coach\'s text box is drawn', false, '');
          else {
            const h0 = await host(() => document.getElementById('app').getBoundingClientRect().top);
            await page.touchscreen.tap(bx.x, h0 + bx.y); await wait(400);
            const k = await fr().evaluate(() => { const p = document.getElementById('coachPin'), nb = document.querySelector('header.navbar'); return { typing: document.activeElement && document.activeElement.id, kbd: document.documentElement.classList.contains('kbd'), sy: Math.round(window.scrollY), pin: p && p.getClientRects().length ? Math.round(p.getBoundingClientRect().top) : null, head: nb ? Math.round(nb.getBoundingClientRect().bottom) : null }; });
            check(P + 'Top: typing to the coach, the pin sticks right under the header', k.typing === 'chatText' && k.kbd && k.pin !== null && Math.abs(k.pin - k.head) <= 1, JSON.stringify(k));
            // a real tap on the pin's button while typing: the field lets go of the keyboard on the way down, and the pin
            // must stay under the finger until the tap lands (the bar coming back moves the pin's place in Top mode)
            const pb = await fr().evaluate(() => { const b = document.getElementById('coachPinBtn'), r = b && b.getBoundingClientRect(); window.__ev = [];
              ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'focusout', 'mouseup', 'click'].forEach(t => document.addEventListener(t, e => { const p = document.getElementById('coachPin'); window.__ev.push(t + '@' + (document.documentElement.classList.contains('kbd') ? 'kbd' : '-') + ':' + (p ? Math.round(p.getBoundingClientRect().top) : '') + (t === 'click' ? '>' + (e.target.id || e.target.className || e.target.tagName) : '')); }, true));
              return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, open: !!window.MorningLaps.state.coachPinOpen } : null; });
            if (!pb) check(P + 'Top: the pin\'s button is drawn', false, '');
            else {
              await page.touchscreen.tap(pb.x, h0 + pb.y); await wait(600);
              const p2 = await fr().evaluate(() => ({ open: !!window.MorningLaps.state.coachPinOpen, ev: window.__ev }));
              check(P + 'Top: typing to the coach, a real tap on the pin\'s button lands on it (the pin stays under the finger)', p2.open !== pb.open, JSON.stringify(p2));
            }
            // the text box let go of by the app, not by a tap, just after a finger tapped into it (Send clears and redraws it as
            // its click runs): nothing is waiting for a click, so the keyboard's layout ends at once (V43-15: Version 43 held
            // it 400 ms, the bar came back after the chat had scrolled to its end, and a coach's reply then did not scroll into view)
            const bx2 = await fr().evaluate(() => { const b = document.getElementById('chatText'), r = b && b.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; });
            if (bx2) {
              await page.touchscreen.tap(bx2.x, h0 + bx2.y); await wait(100);
              const q = await fr().evaluate(() => { const was = { typing: document.activeElement && document.activeElement.id, kbd: document.documentElement.classList.contains('kbd') }; document.activeElement.blur(); return Object.assign(was, { kbdAfter: document.documentElement.classList.contains('kbd') }); });
              check(P + 'Top: the app lets go of the text box just after a finger tapped into it: the keyboard\'s layout ends at once', q.typing === 'chatText' && q.kbd && !q.kbdAfter, JSON.stringify(q));
            } else check(P + 'Top: the coach\'s text box is drawn again', false, '');
            // a finger's tap that drifts a little before it lifts still gets its click (Chromium allows about 15 px, iOS more), so
            // the text box let go of just after it still waits for that click (V43-13). V43-18 tried to tell a tap from a swipe
            // by 10 px and was withdrawn: such a tap then missed its button again.
            const sw = await fr().evaluate(async () => {
              const t = document.getElementById('chatText'), root = document.documentElement; if (!t) return null;
              const fire = (type, x, y) => t.dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
              const out = {};
              t.focus(); await new Promise(r => setTimeout(r, 300)); out.typing = root.classList.contains('kbd');
              out.drift = []; // sideways, down, up and on a slant, as a thumb rolls
              for (const [dx, dy] of [[14, 0], [0, 14], [0, -14], [10, 10]]) {
                t.focus(); await new Promise(r => setTimeout(r, 300));
                t.dispatchEvent(new MouseEvent('click', { bubbles: true })); // the last tap's click has landed: each direction stands alone
                fire('pointerdown', 100, 300); fire('pointerup', 100 + dx, 300 + dy); t.blur(); out.drift.push(root.classList.contains('kbd'));
                await new Promise(r => setTimeout(r, 700)); out.later = root.classList.contains('kbd'); if (out.later) break;
              }
              return out; });
            check(P + 'Top: a finger\'s tap that drifted 14 px (sideways, down, up or on a slant), then the text box let go: the keyboard\'s layout waits for the click (or 400 ms)', !!sw && sw.typing && sw.drift.length === 4 && sw.drift.every(Boolean) && !sw.later, JSON.stringify(sw));
            await fr().evaluate(() => document.activeElement && document.activeElement.blur()); await wait(400);
            const o2 = await look();
            check(P + 'Top: the keyboard closed, the bar is back under the header and each of its buttons is under the finger', o2.f.shown && o2.f.tabs.length >= 4 && o2.top >= 0 && !o2.miss.length, JSON.stringify({ top: o2.top, miss: o2.miss }));
          }
        }
        await tapTab('train');
        liveAsked = true; // from here live mode asks for the wake lock and full screen
        check(P + 'Top: Start Workout on the plain day is drawn and tapped', await tapIn('#planStart'), '');
        if (await fr().evaluate(() => !!document.querySelector('#pvStart'))) await tapIn('#pvStart');
        for (let k = 0; k < 30 && !(await fr().evaluate(() => !!window.MorningLaps.wmState())); k++) await wait(100);
        if (await fr().evaluate(() => !!document.querySelector('#wmStartSeq'))) await tapIn('#wmStartSeq');
        await wait(600);
        check(P + 'Top: live mode is made small with its button', await tapIn('#wmMin'), '');
        await wait(600);
        const pill = await fr().evaluate(() => { const p = document.getElementById('wmPill'), b = p && !p.hidden && p.getBoundingClientRect(); if (!b) return null; const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return { top: b.top, bottom: b.bottom, x: b.left + b.width / 2, y: b.top + b.height / 2, hit: !!(e && e.closest('#wmPill')), mini: !!(window.MorningLaps.wmState() || {}).mini, lift: window.MorningLaps.dock.lift }; });
        if (!pill) check(P + 'Top: the live pill shows', false, '');
        else {
          const ph = await host(p => { const fr = document.getElementById('app').getBoundingClientRect(), vh = window.visualViewport ? visualViewport.height : innerHeight, x = fr.left + p.x, y = fr.top + p.y, e = y < vh ? document.elementFromPoint(x, y) : null; return { fy: fr.top, vh, hit: e ? e.id : null }; }, pill);
          const top = Math.round(ph.fy + pill.top), bottom = Math.round(ph.fy + pill.bottom);
          check(P + 'Top: the live pill is at the bottom of what shows and under the finger', pill.mini && top >= 0 && bottom <= Math.round(ph.vh) && bottom >= Math.round(ph.vh) - 40 && pill.hit && ph.hit === 'app', JSON.stringify({ top, bottom, visible: Math.round(ph.vh), lift: pill.lift, hit: pill.hit, host: ph.hit }));
          await page.touchscreen.tap(Math.round(pill.x), Math.round(ph.fy + pill.y)); await wait(600);
          const open = await fr().evaluate(() => { const w = window.MorningLaps.wmState(); return !!w && !w.mini; });
          check(P + 'Top: a real tap on the pill opens the live workout again', open, String(open));
        }
        // live mode asks for the screen wake lock and full screen; this host's frame grants neither, and the browser says so
        // (WebKit as a page error, Chromium in the console) though the app catches both (src/65-workout.js): those two
        // notices, once live mode was asked for, are not the app's errors; anything else is
        const notice = e => e.live && (/^Permission policy '(ScreenWakeLock|Fullscreen)' check failed for document with origin 'http: \/127\.0\.0\.1:\d+'\.$/.test(e.s) || /^console: Permissions policy violation: (screen-wake-lock|fullscreen) is not allowed in this document\.$/.test(e.s));
        const own = bErr.filter(e => !notice(e)).map(e => e.s);
        check(P + 'no errors (the browser\'s notices about the wake lock and full screen this host does not grant aside)', !own.length, own.join(' | ')); errors.length = 0;
        console.log('NOTE ' + P + 'notices set aside: ' + JSON.stringify(Array.from(new Set(bErr.filter(notice).map(e => e.s)))));
      } finally { srv.close(); }
    });

    await section('P', async () => {
      const P = B + ' P ', bound = bn === 'webkit' ? 4000 : 3000, runs = [];
      const init = acct(wDocs(), 'window.__dlMode="ok";window.__uid=' + JSON.stringify(UID) + ';' + CERR) + STUB + DBLOG;
      for (let i = 0; i < 3; i++) {
        const c = await browser.newContext(bn === 'webkit' ? Object.assign({}, devices['iPhone 15']) : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
        // The web font's stylesheet (shell.html) is answered here at once: a pending stylesheet holds the app's script, so
        // a slow or proxied network would be timed instead of the app. Section N still checks the font requests.
        await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
        try {
          const p = await c.newPage();
          await p.clock.install({ time: pm(TUE) });
          await p.addInitScript(() => { localStorage.setItem('ml.me', JSON.stringify('tyson')); });
          await p.addInitScript(init);
          const t0 = Date.now(); await p.goto(URL);
          await p.waitForSelector('#main .card'); const card = Date.now() - t0;
          await p.waitForFunction(() => window.MorningLaps && window.MorningLaps.state.ready); const rdy = Date.now() - t0;
          const s = await p.evaluate(() => window.__dbLog.subs.filter(x => !x.ready).map(x => x.kind + ':' + x.path));
          runs.push({ card, rdy, subs: s });
        } finally { await c.close(); }
      }
      const med = k => runs.map(r => r[k]).sort((a, b) => a - b)[1];
      console.log('NOTE ' + P + 'startup median of 3: first #main .card ' + med('card') + ' ms, state.ready ' + med('rdy') + ' ms (runs: ' + runs.map(r => r.card + '/' + r.rdy).join(', ') + '; bound ' + bound + ' ms)');
      check(P + 'the first card shows within ' + bound + ' ms (median of 3)', med('card') < bound, med('card') + ' ms');
      check(P + 'the page is ready within ' + bound + ' ms (median of 3)', med('rdy') < bound, med('rdy') + ' ms');
      const s0 = runs[0].subs.slice().sort();
      check(P + 'fewer listeners at startup than Version 42 (' + s0.length + ' against ' + V42_LISTENERS + '), none of them food', s0.length < V42_LISTENERS && !s0.some(x => FOOD_RE.test(x.slice(4))), s0.length + ': ' + s0.join(', '));
      check(P + 'the startup listeners are exactly the 27 of Version 43', JSON.stringify(s0) === JSON.stringify(startupSubs()), 'extra: ' + s0.filter(x => !startupSubs().includes(x)).join(', ') + ' | missing: ' + startupSubs().filter(x => !s0.includes(x)).join(', '));
    });

    await browser.close();
  }
  process.exit(finish('v43') ? 1 : 0);
})();
