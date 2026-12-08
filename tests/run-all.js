#!/usr/bin/env node
// The whole lab, one command: `npm test` (or `node tests/run-all.js`). A failure anywhere means: do not publish.
//
//   1. build     index.html must be what `node build.js` makes from src/ right now
//   2. suites    the per-version suites (tests/*.test.js), unchanged
//   3. flows     every flow in tests/lab/flows, recorded in WebKit and Chromium on the iPhone 15 profile.
//                A flow that fails, or any tripwire (window error, unhandled rejection, console.error, the safety
//                banner), fails the run
//   4. parity    the recording against the oracle: the same flows recorded on the reference version (tests/lab/oracle.json)
//                Steps a later version changed on purpose are listed in oracle.json "rerecorded" (one list per version,
//                committed with it); those steps (and writes) are compared with that version's own recording instead.
//                Any other difference still fails
//   5. audit     the tap auditor: every visible control on every screen the flows reach
//                It fails only on findings that are new or more frequent than tests/lab/audit-baseline.json (Version 40's
//                findings, per control)
//
// Usage: node tests/run-all.js [--engine webkit|chromium|both] [--only build,suites,flows,parity,audit] [--skip ...]
//                              [--parity full|writes] [-j N] [--file index.html]
// --parity writes: compare only what is written to the database (for a redesign, where the screens are meant to differ).
// Results: .lab/last-run.json (the sha256 of the page that was tested, and pass or fail for each stage).
const fs = require('fs'), path = require('path'), crypto = require('crypto'), net = require('net');
const { spawn, execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), lab = path.join(root, '.lab');
const argv = process.argv.slice(2); const opt = { engines: ['webkit', 'chromium'], only: null, skip: [], parity: null, jobs: 3, file: path.join(root, 'index.html') };
for (let i = 0; i < argv.length; i++) { const x = argv[i];
  if (x === '--engine') { const e = argv[++i]; opt.engines = e === 'both' ? ['webkit', 'chromium'] : [e]; }
  else if (x === '--only') opt.only = argv[++i].split(','); else if (x === '--skip') opt.skip = argv[++i].split(',');
  else if (x === '--parity') opt.parity = argv[++i]; else if (x === '-j') opt.jobs = Number(argv[++i]); else if (x === '--file') opt.file = path.resolve(argv[++i]);
  else { console.error('unknown option ' + x); process.exit(2); } }
const on = s => (!opt.only || opt.only.includes(s)) && !opt.skip.includes(s);
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const freePort = () => new Promise(ok => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const sh = (cmd, args, env) => new Promise(res => { const c = spawn(cmd, args, { cwd: root, env: Object.assign({}, process.env, env), stdio: ['ignore', 'pipe', 'pipe'] }); let out = ''; c.stdout.on('data', d => { out += d; process.stdout.write(d); }); c.stderr.on('data', d => { out += d; process.stderr.write(d); }); c.on('close', code => res({ code, out })); });
const head = t => console.log('\n==== ' + t + ' ====');

(async () => {
  const { serve } = require('./serve.js');
  const oracleCfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'lab', 'oracle.json'), 'utf8'));
  const parityMode = opt.parity || oracleCfg.parity || 'full';
  fs.mkdirSync(lab, { recursive: true });
  const result = { at: new Date().toISOString(), page: sha(fs.readFileSync(opt.file)), engines: opt.engines, stages: {}, perEngine: {} };
  opt.engines.forEach(e => { result.perEngine[e] = {}; });
  let fail = [];
  // A run of some stages (--only, --skip, --engine) adds to the earlier parts for the same page and the same lab.
  // The page passes only when every stage has run in both engines and none failed: a part can never pass alone.
  const labHash = sha(['run-all.js', 'serve.js', 'lab/kit.js', 'lab/record.js', 'lab/parity.js', 'lab/audit.js', 'lab/oracle.json'].concat(fs.readdirSync(path.join(__dirname, 'lab')).filter(f => /^(rerecorded-.*|audit-baseline)\.json$/.test(f)).sort().map(f => 'lab/' + f)).map(f => sha(fs.readFileSync(path.join(__dirname, f)))).join('|') + fs.readdirSync(path.join(__dirname, 'lab', 'flows')).sort().map(f => f + sha(fs.readFileSync(path.join(__dirname, 'lab', 'flows', f)))).join('|'));
  result.lab = labHash;
  const lastFile = path.join(lab, 'last-run.json');
  const prev = fs.existsSync(lastFile) ? JSON.parse(fs.readFileSync(lastFile, 'utf8')) : null;
  if (prev && prev.page === result.page && prev.lab === labHash) {
    const redone = k => { const [s, e] = k.split(':'); return on(s) && (!e || opt.engines.includes(e)); };
    Object.assign(result.stages, prev.stages);
    Object.keys(prev.perEngine || {}).forEach(e => { result.perEngine[e] = Object.assign({}, prev.perEngine[e]); });
    fail = (prev.failed || []).filter(k => !redone(k));
    console.log('adding to the earlier parts for this page (' + (prev.at || '') + ')');
  }

  if (on('build')) {
    head('build');
    const tmp = path.join(lab, 'build-check.html');
    execFileSync('node', ['build.js'], { cwd: root, env: Object.assign({}, process.env, { ML_OUT: tmp }), stdio: 'ignore' });
    const same = sha(fs.readFileSync(tmp)) === sha(fs.readFileSync(path.join(root, 'index.html')));
    console.log(same ? 'index.html is the current build of src/' : 'index.html is STALE: run `node build.js`');
    result.stages.build = same ? 'pass' : 'fail'; if (!same) fail.push('build');
  }

  const port = await freePort(), srv = await serve(port, opt.file), url = 'http://127.0.0.1:' + port + '/index.html';

  if (on('suites')) {
    head('suites (tests/*.test.js)');
    const r = await sh('node', ['tests/run-legacy.js', '-j', String(opt.jobs)], { ML_URL: url, ML_LOGS: path.join(lab, 'suites') });
    const ok = (r.out.match(/^ok /gm) || []).length, bad = (r.out.match(/^FAIL/gm) || []).length;
    result.stages.suites = { pass: ok, fail: bad, exit: r.code }; if (r.code !== 0) fail.push('suites');
  }

  const now = path.join(lab, 'now');
  if (on('flows')) {
    head('flows');
    for (const e of opt.engines) {
      fs.rmSync(path.join(now, e), { recursive: true, force: true });
      const r = await sh('node', ['tests/lab/record.js', '--out', now, '--engine', e, '-j', String(opt.jobs), '--url', url]);
      let flows = 0, steps = 0, trips = 0, errors = 0; const tripList = [];
      const dir = path.join(now, e);
      (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter(f => /\.json$/.test(f)).forEach(f => { const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); flows++; if (j.error) errors++; j.sessions.forEach(s => { steps += s.steps.length; trips += s.trips.length; s.trips.forEach(t => tripList.push(j.flow + ': ' + (t.kind || '') + ' ' + String(t.text || t.message || JSON.stringify(t)).slice(0, 200))); }); });
      result.perEngine[e].flows = { flows, steps, errors, tripwires: trips };
      if (tripList.length) { console.log('TRIPWIRES (' + e + '):'); tripList.slice(0, 40).forEach(t => console.log('  ' + t)); }
      if (r.code !== 0 || errors || trips) fail.push('flows:' + e);
    }
  }

  if (on('parity')) {
    head('parity against ' + oracleCfg.name + ' (' + oracleCfg.ref + '), ' + parityMode);
    // the oracle is a function of the reference commit and the flows: it is recorded when missing or out of date
    const flowsHash = sha(fs.readdirSync(path.join(__dirname, 'lab', 'flows')).sort().map(f => f + sha(fs.readFileSync(path.join(__dirname, 'lab', 'flows', f)))).join('|') + sha(fs.readFileSync(path.join(__dirname, 'lab', 'kit.js'))) + oracleCfg.ref);
    const odir = path.join(lab, 'oracle');
    // the re-recorded versions: each is recorded from its own commit, like the oracle
    const layerArgs = [];
    for (const Lc of (oracleCfg.rerecorded || [])) {
      const ldir = path.join(lab, 'rerecorded', Lc.ref), lhash = sha(flowsHash + Lc.ref);
      for (const e of opt.engines) {
        const lstamp = path.join(ldir, e, '.stamp');
        if (!fs.existsSync(lstamp) || fs.readFileSync(lstamp, 'utf8') !== lhash) {
          console.log('recording ' + Lc.name + ' (' + Lc.ref + ') in ' + e + ' for its re-recorded steps ...');
          const ref = path.join(lab, 'rerecorded-' + Lc.ref + '.html'); fs.writeFileSync(ref, execFileSync('git', ['show', Lc.ref + ':index.html'], { cwd: root, maxBuffer: 64 << 20 }));
          const p3 = await freePort(), s3 = await serve(p3, ref);
          fs.rmSync(path.join(ldir, e), { recursive: true, force: true });
          const r = await sh('node', ['tests/lab/record.js', '--out', ldir, '--engine', e, '-j', String(opt.jobs), '--url', 'http://127.0.0.1:' + p3 + '/index.html']);
          s3.close(); if (r.code === 0) fs.writeFileSync(lstamp, lhash); else console.log(Lc.name + "'s recording had failures (they are listed above)");
        }
      }
      layerArgs.push('--layer', ldir + '=' + path.join(__dirname, 'lab', Lc.list));
    }
    for (const e of opt.engines) {
      const stamp = path.join(odir, e, '.stamp');
      if (!fs.existsSync(stamp) || fs.readFileSync(stamp, 'utf8') !== flowsHash) {
        console.log('recording the oracle in ' + e + ' ...');
        const ref = path.join(lab, 'reference.html'); fs.writeFileSync(ref, execFileSync('git', ['show', oracleCfg.ref + ':index.html'], { cwd: root, maxBuffer: 64 << 20 }));
        const p2 = await freePort(), s2 = await serve(p2, ref);
        fs.rmSync(path.join(odir, e), { recursive: true, force: true });
        const r = await sh('node', ['tests/lab/record.js', '--out', odir, '--engine', e, '-j', String(opt.jobs), '--url', 'http://127.0.0.1:' + p2 + '/index.html']);
        s2.close(); if (r.code === 0) fs.writeFileSync(stamp, flowsHash); else console.log('the oracle recording had failures (they are listed above)');
      }
      const extra = parityMode === 'writes' ? ['--writes-only'] : [];
      const allow = path.join(__dirname, 'lab', 'parity-allow.json');
      const r = await sh('node', ['tests/lab/parity.js', odir, now, '--engine', e].concat(extra, fs.existsSync(allow) ? ['--allow', allow] : [], layerArgs));
      result.perEngine[e].parity = r.code === 0 ? 'pass' : 'fail'; if (r.code !== 0) fail.push('parity:' + e);
    }
  }

  if (on('audit')) {
    head('tap auditor');
    for (const e of opt.engines) {
      const out = path.join(lab, 'audit-' + e + '.json');
      const r = await sh('node', ['tests/lab/audit.js', '--engine', e, '-j', String(opt.jobs), '--out', out, '--url', url, '--quiet']);
      let taps = 0; const by = {};
      if (fs.existsSync(out)) { const j = JSON.parse(fs.readFileSync(out, 'utf8')); Object.values(j).forEach(x => { taps += x.taps || 0; Object.keys(x.by || {}).forEach(k => { by[k] = (by[k] || 0) + x.by[k]; }); }); }
      let over = null; if (fs.existsSync(out)) { const j = JSON.parse(fs.readFileSync(out, 'utf8')); over = Object.values(j).reduce((m, x) => Object.assign(m, x.overBy || {}), {}); }
      result.perEngine[e].audit = { taps, findings: by, overBaseline: over }; if (r.code !== 0) fail.push('audit:' + e);
    }
  }

  srv.close();
  const missing = ['build', 'suites'].filter(k => !result.stages[k]);
  ['webkit', 'chromium'].forEach(e => ['flows', 'parity', 'audit'].forEach(k => { if (!(result.perEngine[e] && result.perEngine[e][k])) missing.push(k + ':' + e); }));
  result.engines = Object.keys(result.perEngine); result.missing = missing;
  result.pass = !fail.length && !missing.length; result.failed = fail;
  fs.writeFileSync(lastFile, JSON.stringify(result, null, 1));
  head('summary');
  if (result.stages.build) console.log('build    ' + result.stages.build);
  if (result.stages.suites) console.log('suites   ' + result.stages.suites.pass + ' passed, ' + result.stages.suites.fail + ' failed');
  result.engines.forEach(e => { const p = result.perEngine[e];
    console.log(e.padEnd(9) + (p.flows ? 'flows ' + p.flows.flows + ' (' + p.flows.steps + ' steps, ' + p.flows.errors + ' failed, ' + p.flows.tripwires + ' tripwires)' : '') + (p.parity ? ' | parity ' + p.parity : '') + (p.audit ? ' | audit ' + p.audit.taps + ' taps, findings ' + (Object.keys(p.audit.findings).length ? JSON.stringify(p.audit.findings) : 'none') + ', over the baseline ' + (p.audit.overBaseline && Object.keys(p.audit.overBaseline).length ? JSON.stringify(p.audit.overBaseline) : 'none') : '')); });
  console.log(result.pass ? '\nPASS: this page (' + result.page.slice(0, 12) + ') may be published.' : fail.length ? '\nFAIL (' + fail.join(', ') + '): do not publish.' : '\nNOT COMPLETE (still to run: ' + missing.join(', ') + '): do not publish.');
  process.exit(result.pass ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
