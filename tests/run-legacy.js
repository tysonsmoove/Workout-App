#!/usr/bin/env node
// Runs the per-version suites (tests/*.test.js and tests/test.js) against the page served on :8765 and prints one line each.
// Usage: node tests/run-legacy.js [-j N] [name ...]     (ML_URL picks another page; exit code 1 if any suite failed)
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const args = process.argv.slice(2); let jobs = 4; const names = [];
for (let i = 0; i < args.length; i++) { if (args[i] === '-j') jobs = Number(args[++i]); else names.push(args[i]); }
const all = fs.readdirSync(__dirname).filter(f => /(\.test|^test)\.js$/.test(f)).sort();
const list = names.length ? all.filter(f => names.some(n => f === n || f === n + '.test.js' || f === n + '.js')) : all;
const logDir = process.env.ML_LOGS || path.join(__dirname, '..', '.testlogs'); fs.mkdirSync(logDir, { recursive: true });
function run(f) {
  return new Promise(res => {
    const t = Date.now(), out = fs.createWriteStream(path.join(logDir, f + '.log'));
    const p = spawn(process.execPath, [path.join(__dirname, f)], { env: process.env });
    let tail = ''; const on = d => { out.write(d); tail = (tail + d).slice(-4000); };
    p.stdout.on('data', on); p.stderr.on('data', on);
    const kill = setTimeout(() => p.kill('SIGKILL'), Number(process.env.ML_SUITE_MS) || 45 * 60000);
    p.on('exit', code => { clearTimeout(kill); out.end(); const m = /(\d+) checks, (\d+) failed/.exec(tail.split('\n').reverse().find(l => /checks, \d+ failed/.test(l)) || '');
      res({ f, code, checks: m ? Number(m[1]) : 0, failed: m ? Number(m[2]) : -1, s: Math.round((Date.now() - t) / 1000) }); });
  });
}
(async () => {
  const q = list.slice(), done = [];
  await Promise.all(Array.from({ length: jobs }, async () => { while (q.length) { const r = await run(q.shift()); done.push(r); console.log((r.code === 0 ? 'ok  ' : 'FAIL') + ' ' + r.f.padEnd(18) + String(r.checks).padStart(5) + ' checks ' + String(r.failed).padStart(3) + ' failed ' + r.s + 's'); } }));
  // A suite that failed while others ran gets one more run alone. If that run is clean it is reported as flaky (the
  // old suites use fixed waits, and a busy machine can outrun them); it still fails if the run alone fails.
  for (const r of done.filter(r => r.code !== 0)) { const again = await run(r.f); console.log((again.code === 0 ? 'flaky' : 'FAIL ') + ' ' + r.f.padEnd(18) + ' alone: ' + again.checks + ' checks ' + again.failed + ' failed ' + again.s + 's'); if (again.code === 0) { r.flaky = true; r.code = 0; r.checks = again.checks; r.failed = 0; } }
  const flaky = done.filter(r => r.flaky); if (flaky.length) console.log('flaky under load, clean alone: ' + flaky.map(r => r.f).join(', '));
  const bad = done.filter(r => r.code !== 0), checks = done.reduce((a, r) => a + r.checks, 0), failed = done.reduce((a, r) => a + Math.max(0, r.failed), 0);
  console.log('\nlegacy suites: ' + done.length + ' files, ' + checks + ' checks, ' + failed + ' failed, ' + bad.length + ' files not clean' + (bad.length ? ': ' + bad.map(r => r.f).join(', ') : ''));
  process.exit(bad.length ? 1 : 0);
})();
