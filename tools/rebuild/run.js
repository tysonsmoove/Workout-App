#!/usr/bin/env node
// Phase 4 of the rebuild, reproducible: fold every wrapper chain of the Version 40 source, then regroup it by feature.
// Nothing here edits src/: it reads a source tree and writes two new ones.
//   node tools/rebuild/run.js [SRC_DIR] [OUT_DIR]      (defaults: src/ as committed at Version 40, .lab/rebuild)
// Writes OUT/fold/src (same files, every function, ACT handler and sheet method defined once) and OUT/new
// (the feature folders with modules.json). Build either with: ML_SRC=<dir> ML_OUT=<file> node build.js
// Steps:
//   stepA.js   `const _saved = f; f = function ...`     -> two function declarations (run until nothing folds)
//   stepA2.js  ACT['x'] defined more than once            -> `const _saved = base`, one ACT['x']
//   stepA3.js  OV.x.html replaced after the fact          -> the sheet's own html is the wrapper
//   by hand    wmSlots (a `let` arrow wrapped for a test hook) and render (replaced by a file that loads BEFORE
//              the file declaring it, which stepA cannot see)
//   regroup.js every top-level statement moves to the file plan.js names; checks load order and side-effect order
//   same.js    proves the regrouped tree is the same set of statements
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..', '..');
const SRC = path.resolve(process.argv[2] || path.join(root, 'src')), OUT = path.resolve(process.argv[3] || path.join(root, '.lab', 'rebuild'));
const fold = path.join(OUT, 'fold', 'src'), neu = path.join(OUT, 'new');
const run = (script, args) => execFileSync('node', [path.join(__dirname, script)].concat(args), { encoding: 'utf8' });
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(fold, { recursive: true });
fs.readdirSync(SRC).forEach(f => fs.copyFileSync(path.join(SRC, f), path.join(fold, f)));
// the map of the chains as they stood, taken before anything is folded (regroup.js needs it to find each chain's owner)
const mapFile = path.join(OUT, 'map-before.json');
fs.writeFileSync(mapFile, execFileSync('node', ['-e', "const l = console.log; console.log = () => {}; const m = require('./tools/map.js'); process.stdout.write(JSON.stringify(m))"], { cwd: root, env: Object.assign({}, process.env, { ML_SRC: fold }), encoding: 'utf8', maxBuffer: 64 << 20 }));
for (let i = 0; i < 20; i++) { const r = JSON.parse(run('stepA.js', [fold]).trim().split('\n').pop()); console.log('stepA ', JSON.stringify(r)); if (!r.folded) break; }
for (let i = 0; i < 20; i++) { const r = JSON.parse(run('stepA2.js', [fold]).trim().split('\n').pop()); console.log('stepA2', JSON.stringify(r)); if (!r.folded) break; }
process.stdout.write(run('stepA3.js', [fold]));
// by hand
const edit = (f, fn) => { const p = path.join(fold, f), s = fs.readFileSync(p, 'utf8'), t = fn(s); if (t === s) throw new Error('hand edit did not apply: ' + f); fs.writeFileSync(p, t); };
const must = (s, x) => { if (s.split(x).length !== 2) throw new Error('expected exactly once: ' + x.slice(0, 60)); return s; };
edit('65-workout.js', s => must(s, "let wmSlots = () => { const k = wmKind(); return DAYS[k] ? liveOrder(plannedFor(wm.date, k, wmM())) : []; };").replace("let wmSlots = () => { const k = wmKind(); return DAYS[k] ? liveOrder(plannedFor(wm.date, k, wmM())) : []; };", "function wmSlots() { if (v37.slotsThrow) throw new Error(v37.slotsThrow); const k = wmKind(); return DAYS[k] ? liveOrder(plannedFor(wm.date, k, wmM())) : []; } // v37.slotsThrow, for the tests only: make the list of exercises throw, as a broken draft would"));
edit('89-v37.js', s => { const i = s.indexOf('// for the tests only: make the list of exercises throw'), j = s.indexOf('\n', s.indexOf('wmSlots = () =>', i)) + 1; if (i < 0 || j <= 0) throw new Error('wmSlots wrap not found'); return s.slice(0, i) + s.slice(j); });
edit('90-main.js', s => must(s, 'function render(focusSel) {').replace('function render(focusSel) {', 'function _render35(focusSel) {'));
edit('89-v35.js', s => { const a = 'const _render35 = render;\nrender = function (focusSel) {'; must(s, a); const i = s.indexOf(a), j = s.indexOf('\n};', i); return s.slice(0, i) + 'function render(focusSel) {' + s.slice(i + a.length, j) + '\n}' + s.slice(j + 3); });
process.stdout.write(run('regroup.js', [fold, neu, path.join(__dirname, 'plan.js'), mapFile]).split('\n').filter(l => /^(statements|LOAD ORDER|SIDE-EFFECT|wrote| {2}\S.*(reads|now after))/.test(l)).join('\n') + '\n');
process.stdout.write(run('same.js', [fold, neu]));
const counts = JSON.parse(execFileSync('node', ['-e', "console.log = () => {}; process.stdout.write(JSON.stringify(require('./tools/map.js').counts))"], { cwd: root, env: Object.assign({}, process.env, { ML_SRC: neu }), encoding: 'utf8' }));
console.log('after: reassignments ' + counts.functionReassignments + ', ACT re-definitions ' + counts.actOverrides + ', sheet methods replaced ' + counts.sheetMethodWraps + ', modules ' + counts.modules);
