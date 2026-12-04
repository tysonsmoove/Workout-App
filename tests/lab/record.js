#!/usr/bin/env node
// Records the parity flows (tests/lab/flows/*.js) against the page on ML_URL (default http://127.0.0.1:8765/index.html).
// For every step of every flow: a screenshot, the visible text, the visible markup, and the database writes since the
// step before. Output: <out>/<engine>/<flow>.json and <flow>.<step>.png.
// Usage: node tests/lab/record.js --out DIR [--engine webkit|chromium|both] [--no-shots] [-j N] [flow ...]
const fs = require('fs'), path = require('path');
const K = require('./kit');
function args(argv) { const a = { engines: ['webkit'], out: null, shots: true, jobs: 3, names: [], url: null }; for (let i = 0; i < argv.length; i++) { const x = argv[i]; if (x === '--out') a.out = argv[++i]; else if (x === '--engine') { const e = argv[++i]; a.engines = e === 'both' ? ['webkit', 'chromium'] : [e]; } else if (x === '--no-shots') a.shots = false; else if (x === '-j') a.jobs = Number(argv[++i]); else if (x === '--url') a.url = argv[++i]; else a.names.push(x); } return a; }
const flowFiles = () => fs.readdirSync(path.join(__dirname, 'flows')).filter(f => /\.js$/.test(f)).sort();
async function recordFlow(file, engine, o) {
  const flow = require(path.join(__dirname, 'flows', file)), name = flow.name || file.replace(/\.js$/, '');
  const dir = path.join(o.out, engine); fs.mkdirSync(dir, { recursive: true });
  const sessions = [], worlds = [], t0 = Date.now(); let error = null;
  const L = {
    K, engine, name,
    world: seed => { const W = K.world(seed); worlds.push(W); return W; },
    open: async (W, opts) => { const S = await K.open(engine, W, Object.assign({ outDir: dir, flow: name + (sessions.length ? '.s' + (sessions.length + 1) : ''), shots: o.shots, url: o.url || undefined }, opts)); sessions.push(S); return S; }
  };
  const limit = (flow.timeout || 240) * 1000; let timer;
  try { await Promise.race([flow.run(L), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('flow timed out after ' + limit / 1000 + ' s')), limit); })]); }
  catch (e) { error = String(e && e.stack || e).split('\n').slice(0, 20).join('\n'); }
  clearTimeout(timer);
  for (const S of sessions) await S.close().catch(() => {});
  const rec = { flow: name, engine, ms: Date.now() - t0, error,
    sessions: sessions.map(S => ({ who: S.who, steps: S.steps, trips: S.trips })),
    writes: worlds.map(W => W.writes) };
  fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(rec, null, 1));
  return rec;
}
async function main(a) {
  if (!a.out) { console.error('--out DIR is required'); process.exit(2); }
  const files = flowFiles().filter(f => !a.names.length || a.names.some(n => f === n || f === n + '.js' || f.indexOf(n) === 0));
  let bad = 0; const sum = [];
  for (const engine of a.engines) {
    const q = files.slice();
    await Promise.all(Array.from({ length: a.jobs }, async () => { while (q.length) { const f = q.shift(), r = await recordFlow(f, engine, a); const steps = r.sessions.reduce((n, s) => n + s.steps.length, 0), trips = r.sessions.reduce((n, s) => n + s.trips.length, 0);
      if (r.error) bad++; sum.push({ engine, flow: r.flow, steps, trips, error: r.error });
      console.log((r.error ? 'FAIL' : 'ok  ') + ' ' + engine.padEnd(8) + ' ' + r.flow.padEnd(28) + String(steps).padStart(4) + ' steps ' + String(r.writes.reduce((n, w) => n + w.length, 0)).padStart(4) + ' writes ' + String(trips).padStart(3) + ' tripwires ' + Math.round(r.ms / 1000) + 's' + (r.error ? '\n     ' + r.error.replace(/\n/g, '\n     ') : '')); } }));
  }
  await K.closeBrowsers();
  return { bad, sum };
}
module.exports = { main, recordFlow, flowFiles, args };
if (require.main === module) main(args(process.argv.slice(2))).then(r => process.exit(r.bad ? 1 : 0)).catch(e => { console.error(e); process.exit(2); });
