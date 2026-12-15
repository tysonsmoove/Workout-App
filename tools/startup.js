// Startup time on the iPhone 15 profile (WebKit, real Playwright device), for Version 43's before/after.
// usage: node tools/startup.js URL [URL ...] [--runs N] [--engine webkit|chromium]
// Each run opens a fresh phone on the lab's world (deep-frozen database stub) seeded with a month of history for both
// people, food and water logs included, and times goto -> the first card on screen and goto -> MorningLaps.state.ready.
// It also lists what the page loaded on the way: database collections and documents it listened to, and every URL it
// fetched besides the page itself. Pages are measured in turn (A B A B ...) so a busy machine slows both alike.
const K = require('../tests/lab/kit');

function world() {
  return K.world(K.seed({ docs: s => {
    const out = {}, foods = ['Grilled chicken breast', 'Greek yogurt', 'Oatmeal', 'Turkey sandwich', 'Banana', 'Rice bowl'];
    for (let i = 0; i < 35; i++) {
      const d = K.plus('2026-11-04', i);
      ['tyson', 'jacquie'].forEach((p, j) => {
        out['profiles/' + p + '/food/' + d] = { v: 1, date: d, water: 40 + i % 30, items: foods.slice(0, 3 + (i + j) % 3).map((n, k) => ({ id: p[0] + i + '-' + k, meal: 'bls'[k % 3], name: n, qty: 1, unit: 'serving', n: [250 + 30 * k, 20 + k, 30, 8] })) };
      });
    }
    ['tyson', 'jacquie'].forEach(p => {
      for (let k = 0; k < 12; k++) out['profiles/' + p + '/meals/m' + k] = { name: 'Meal ' + k, items: [{ name: foods[k % 6], qty: 1, unit: 'serving', n: [300, 25, 30, 9] }] };
      for (let k = 0; k < 8; k++) out['profiles/' + p + '/preps/p' + k] = { v: 1, name: 'Prep ' + k, servings: 6, left: 3, per: [450, 35, 40, 12], at: '2026-12-01T12:00:00Z' };
    });
    for (let k = 0; k < 40; k++) out['foods/f' + k] = { name: 'Custom food ' + k, n: [200, 10, 20, 5], unit: 'serving' };
    return out;
  } }));
}

async function once(engine, url) {
  const W = world(), S = await K.open(engine, W, { url, shots: false, flow: 'startup' });
  const fetched = [];
  S.page.on('request', r => { const u = r.url(); if (!/\/index\.html(\?|$)/.test(u) && !/^data:/.test(u)) fetched.push(u.replace(/^https?:\/\/[^/]+/, '')); });
  await S.page.addInitScript(() => {
    window.__listens = [];
    const wrap = () => { const c = window.claude; if (!c || c.__wrapped) return; const use = c.use; c.use = async n => { const db = await use(n); if (n !== 'db' || !db) return db;
      return { doc: p => { const d = db.doc(p); return Object.assign({}, d, { onSnapshot: (fn, e) => { window.__listens.push('doc ' + p); return d.onSnapshot(fn, e); } }); },
        collection: p => { const d = db.collection(p); return Object.assign({}, d, { onSnapshot: (fn, e) => { window.__listens.push('collection ' + p); return d.onSnapshot(fn, e); } }); } }; }; c.__wrapped = true; };
    wrap(); // the lab's database stub set window.claude in an earlier init script
  });
  const t0 = Date.now();
  await S.page.goto(url);
  await S.page.waitForSelector('#main .card'); const tCard = Date.now() - t0;
  await S.page.waitForFunction(() => window.MorningLaps && window.MorningLaps.state.ready, null, { timeout: 20000 }); const tReady = Date.now() - t0;
  const listens = await S.page.evaluate(() => (window.__listens || []).slice());
  const trips = await S.pageTrips();
  await S.close();
  return { tCard, tReady, listens, fetched: [...new Set(fetched)].sort(), trips };
}

(async () => {
  const argv = process.argv.slice(2), urls = [], o = { runs: 12, engine: 'webkit' };
  for (let i = 0; i < argv.length; i++) { if (argv[i] === '--runs') o.runs = Number(argv[++i]); else if (argv[i] === '--engine') o.engine = argv[++i]; else urls.push(argv[i]); }
  if (!urls.length) { console.error('usage: node tools/startup.js URL [URL ...] [--runs N] [--engine webkit|chromium]'); process.exit(2); }
  const res = urls.map(() => []);
  await once(o.engine, urls[0]); // warm the browser and the server once; not counted
  for (let r = 0; r < o.runs; r++) for (let u = 0; u < urls.length; u++) res[u].push(await once(o.engine, urls[u]));
  const med = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
  urls.forEach((u, i) => {
    const R = res[i], last = R[R.length - 1];
    console.log('\n' + u + '  (' + o.engine + ', iPhone 15, ' + R.length + ' runs)');
    console.log('  first card on screen: median ' + med(R.map(x => x.tCard)) + ' ms (min ' + Math.min(...R.map(x => x.tCard)) + ', max ' + Math.max(...R.map(x => x.tCard)) + ')');
    console.log('  ready (data loaded):  median ' + med(R.map(x => x.tReady)) + ' ms (min ' + Math.min(...R.map(x => x.tReady)) + ', max ' + Math.max(...R.map(x => x.tReady)) + ')');
    console.log('  listens (' + last.listens.length + '): ' + last.listens.join(', '));
    console.log('  fetched: ' + (last.fetched.join(', ') || 'nothing besides the page'));
    if (R.some(x => x.trips.length)) console.log('  page errors: ' + JSON.stringify(R.find(x => x.trips.length).trips).slice(0, 600));
  });
  await K.closeBrowsers();
})().catch(e => { console.error(e); process.exit(1); });
