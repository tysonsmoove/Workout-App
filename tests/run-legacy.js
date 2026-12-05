#!/usr/bin/env node
// Runs the per-version suites (tests/*.test.js and tests/test.js) against the page served on :8765 and prints one line each.
// Usage: node tests/run-legacy.js [-j N] [name ...]     (ML_URL picks another page; exit code 1 if any suite failed)
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const args = process.argv.slice(2); let jobs = 4; const names = [];
for (let i = 0; i < args.length; i++) { if (args[i] === '-j') jobs = Number(args[++i]); else names.push(args[i]); }
const all = fs.readdirSync(__dirname).filter(f => /(\.test|^test)\.js$/.test(f)).sort();
const list = names.length ? all.filter(f => names.some(n => f === n || f === n + '.test.js' || f === n + '.js')) : all;
const logDir = process.env.ML_LOGS || path.join(__dirname, '..', '.testlogs'); fs.mkdirSync(logDir, { recursive: true });
function run(f, tag) {
  return new Promise(res => {
    const t = Date.now(), out = fs.createWriteStream(path.join(logDir, f + (tag || '') + '.log'));
    const p = spawn(process.execPath, [path.join(__dirname, f)], { env: process.env });
    let tail = '', all = ''; const on = d => { out.write(d); tail = (tail + d).slice(-4000); all += d; };
    p.stdout.on('data', on); p.stderr.on('data', on);
    const kill = setTimeout(() => p.kill('SIGKILL'), Number(process.env.ML_SUITE_MS) || 45 * 60000);
    p.on('exit', code => { clearTimeout(kill); out.end(); const m = /(\d+) checks, (\d+) failed/.exec(tail.split('\n').reverse().find(l => /checks, \d+ failed/.test(l)) || '');
      if (code === 0 && (!m || Number(m[2]) > 0)) code = 1; // a suite that reports a failed check, or no count at all, did not pass whatever its exit code
      res({ f, code, fails: all.split('\n').filter(l => /^FAIL /.test(l)).map(l => l.slice(0, 400)), checks: m ? Number(m[1]) : 0, failed: m ? Number(m[2]) : -1, s: Math.round((Date.now() - t) / 1000) }); });
  });
}
(async () => {
  const q = list.slice(), done = [];
  await Promise.all(Array.from({ length: jobs }, async () => { while (q.length) { const r = await run(q.shift()); done.push(r); console.log((r.code === 0 ? 'ok  ' : 'FAIL') + ' ' + r.f.padEnd(18) + String(r.checks).padStart(5) + ' checks ' + String(r.failed).padStart(3) + ' failed ' + r.s + 's'); } }));
  // Flaky, by Tyson's rules: a suite that failed while others ran is run alone three times. Only three clean runs in a
  // row make it flaky instead of failed, and every flaky result is logged with the suite, the check and the error
  // (.lab/flaky-log.json and the summary). Never for the live workout: a failed check that touches live mode, resume,
  // the rest timer or saving a workout stays a failure (a timing bug to fix in the app), as does anything in v16.
  const LIVE = /\[wm: \[|live|resume|rest timer|\brest\b|workout|session|log set|finish|warm-?up|\bwm[A-Z]/i;
  const flakyLog = [];
  for (const r of done.filter(r => r.code !== 0)) {
    const live = r.f === 'v16.test.js' || !r.fails.length || r.fails.some(l => LIVE.test(l));
    if (live) { console.log('FAIL  ' + r.f.padEnd(18) + ' touches the live workout (or gave no check name): not eligible for flaky\n      ' + r.fails.join('\n      ')); continue; }
    let clean = 0; for (; clean < 3; clean++) { const again = await run(r.f, '.alone' + (clean + 1)); console.log((again.code === 0 ? 'clean' : 'FAIL ') + ' ' + r.f.padEnd(18) + ' alone, run ' + (clean + 1) + ' of 3: ' + again.checks + ' checks ' + again.failed + ' failed ' + again.s + 's'); if (again.code !== 0) break; }
    if (clean === 3) { r.flaky = true; r.code = 0; r.failed = 0; r.fails.forEach(l => { const m = /^FAIL (.*?)(?:  +| : |: )(.*)$/.exec(l) || [0, l.replace(/^FAIL /, ''), '']; flakyLog.push({ suite: r.f, check: m[1], error: m[2], at: new Date().toISOString() }); }); }
  }
  if (flakyLog.length) { console.log('\nflaky under load, clean alone three times in a row:'); flakyLog.forEach(e => console.log('  ' + e.suite + ' | ' + e.check + ' | ' + e.error));
    const lf = path.join(__dirname, '..', '.lab', 'flaky-log.json'); let old = []; try { old = JSON.parse(fs.readFileSync(lf, 'utf8')); } catch (e) {} fs.mkdirSync(path.dirname(lf), { recursive: true }); fs.writeFileSync(lf, JSON.stringify(old.concat(flakyLog), null, 1)); }
  const bad = done.filter(r => r.code !== 0), checks = done.reduce((a, r) => a + r.checks, 0), failed = done.reduce((a, r) => a + Math.max(0, r.failed), 0);
  console.log('\nlegacy suites: ' + done.length + ' files, ' + checks + ' checks, ' + failed + ' failed, ' + bad.length + ' files not clean' + (bad.length ? ': ' + bad.map(r => r.f).join(', ') : ''));
  process.exit(bad.length ? 1 : 0);
})();
