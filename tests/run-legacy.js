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
    let text = ''; const on = d => { out.write(d); text += d; };
    p.stdout.on('data', on); p.stderr.on('data', on);
    const kill = setTimeout(() => p.kill('SIGKILL'), Number(process.env.ML_SUITE_MS) || 45 * 60000);
    p.on('close', code => { clearTimeout(kill); out.end(); // 'close': after the suite's last output has been read
      // the count is the suite's own last "<label>: N checks, M failed" line, found in all of its output (Version 43 lists
      // retired checks after it, which once pushed it out of a 4000-character tail and hid v31's failed check)
      const m = /(\d+) checks, (\d+) failed/.exec(text.split('\n').reverse().find(l => /^[^\s-].*: \d+ checks, \d+ failed/.test(l)) || '');
      // a suite that reports a failed check fails, even if it ended with exit code 0; so does one whose count is missing
      if (code === 0 && (!m || Number(m[2]) > 0)) code = 1;
      res({ f, code, checks: m ? Number(m[1]) : 0, failed: m ? Number(m[2]) : -1, s: Math.round((Date.now() - t) / 1000) }); });
  });
}
(async () => {
  const q = list.slice(), done = [];
  await Promise.all(Array.from({ length: jobs }, async () => { while (q.length) { const r = await run(q.shift()); done.push(r); console.log((r.code === 0 ? 'ok  ' : 'FAIL') + ' ' + r.f.padEnd(18) + String(r.checks).padStart(5) + ' checks ' + String(r.failed).padStart(3) + ' failed ' + r.s + 's'); } }));
  const bad = done.filter(r => r.code !== 0), checks = done.reduce((a, r) => a + r.checks, 0), failed = done.reduce((a, r) => a + Math.max(0, r.failed), 0);
  console.log('\nlegacy suites: ' + done.length + ' files, ' + checks + ' checks, ' + failed + ' failed, ' + bad.length + ' files not clean' + (bad.length ? ': ' + bad.map(r => r.f).join(', ') : ''));
  process.exit(bad.length ? 1 : 0);
})();
