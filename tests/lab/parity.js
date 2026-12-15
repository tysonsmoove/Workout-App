#!/usr/bin/env node
// Compares two recordings made by tests/lab/record.js (for example Version 40 and the rebuilt app), flow by flow and
// step by step: visible text, database writes (path and data), screenshots (per-pixel, masks ignored) and markup.
// Usage: node tests/lab/parity.js BEFORE_DIR AFTER_DIR [--engine webkit] [--px 0.1] [--ratio 0.002] [--no-html] [--allow FILE] [--layer DIR=LIST ...]
//   --layer DIR=LIST.json   a later version's recording and the steps and writes it re-recorded on purpose (see run-all.js)
//   --allow FILE   a JSON file of accepted differences: { "writes": { "added-fields": ["path.regex:field", ...] } } (see docs)
// Exit code 1 when text, writes or screenshots differ (markup differences are listed, and fail only with --strict-html).
const fs = require('fs'), path = require('path');
const { canonWrites, canonText } = require('./kit');
let PNG, pixelmatch; try { PNG = require('pngjs').PNG; pixelmatch = require('pixelmatch'); pixelmatch = pixelmatch.default || pixelmatch; } catch (e) { /* screenshots are skipped without them */ }
function args(argv) { const a = { dirs: [], engine: 'webkit', px: 0.1, ratio: 0.002, html: true, strictHtml: false, allow: null, quiet: false, layers: [] }; for (let i = 0; i < argv.length; i++) { const x = argv[i]; if (x === '--engine') a.engine = argv[++i]; else if (x === '--px') a.px = Number(argv[++i]); else if (x === '--ratio') a.ratio = Number(argv[++i]); else if (x === '--no-html') a.html = false; else if (x === '--strict-html') a.strictHtml = true; else if (x === '--allow') a.allow = JSON.parse(fs.readFileSync(argv[++i], 'utf8')); else if (x === '--quiet') a.quiet = true; else if (x === '--writes-only') a.writesOnly = true; else if (x === '--layer') { const v = argv[++i], k = v.indexOf('='); a.layers.push({ dir: v.slice(0, k), list: JSON.parse(fs.readFileSync(v.slice(k + 1), 'utf8')) }); } else a.dirs.push(x); } return a; }
const firstDiff = (x, y) => { const n = Math.max(x.length, y.length); for (let i = 0; i < n; i++) if (JSON.stringify(x[i]) !== JSON.stringify(y[i])) return i; return -1; };
function shotDiff(fa, fb, a) {
  if (!PNG || !fs.existsSync(fa) || !fs.existsSync(fb)) return { skipped: true };
  const A = PNG.sync.read(fs.readFileSync(fa)), B = PNG.sync.read(fs.readFileSync(fb));
  if (A.width !== B.width || A.height !== B.height) return { size: A.width + 'x' + A.height + ' vs ' + B.width + 'x' + B.height, bad: true };
  // masked pixels (magenta in either picture) are made equal
  for (let i = 0; i < A.data.length; i += 4) { const ma = A.data[i] === 255 && A.data[i + 1] === 0 && A.data[i + 2] === 255, mb = B.data[i] === 255 && B.data[i + 1] === 0 && B.data[i + 2] === 255; if (ma || mb) { A.data[i] = B.data[i] = 255; A.data[i + 1] = B.data[i + 1] = 0; A.data[i + 2] = B.data[i + 2] = 255; } }
  const diff = new PNG({ width: A.width, height: A.height }), n = pixelmatch(A.data, B.data, diff.data, A.width, A.height, { threshold: a.px });
  const ratio = n / (A.width * A.height), bad = ratio > a.ratio;
  if (bad) fs.writeFileSync(fb.replace(/\.png$/, '.diff.png'), PNG.sync.write(diff));
  return { n, ratio, bad };
}
// accepted added fields: a write whose only difference is fields the rebuilt app adds for compatibility
function stripAllowed(w, allow) { if (!allow || !allow.addedFields || !w.data) return w; const out = JSON.parse(JSON.stringify(w)); allow.addedFields.forEach(rule => { const [re, field] = rule.split('::'); if (new RegExp(re).test(w.path)) delete out.data[field]; }); return out; }
function compare(a) {
  const [da, db] = a.dirs.map(d => path.join(d, a.engine)); const out = { flows: 0, steps: 0, text: 0, ai: 0, writes: 0, shots: 0, html: 0, missing: 0, errors: 0, shotsCompared: 0, details: [] };
  const files = fs.readdirSync(da).filter(f => /\.json$/.test(f)).sort();
  // Re-recorded steps (tests/lab/oracle.json "rerecorded"): a step or a write that a later version changed on purpose is
  // compared with that version's recording of it; every other step still with the oracle. The latest layer wins.
  out.rerecorded = 0; out.rerecordedWrites = 0;
  const layers = (a.layers || []).map(L => ({ dir: path.join(L.dir, a.engine), list: (L.list[a.engine] || {}), name: L.list.name || L.dir, cache: {} }));
  const layerFlow = (L, f) => { if (!(f in L.cache)) { const p = path.join(L.dir, f); L.cache[f] = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; } return L.cache[f]; };
  const stepSource = (flow, f, si, id) => { let src = null; layers.forEach(L => { const ids = ((L.list.steps || {})[flow] || {})[String(si + 1)] || []; if (ids.includes(id)) src = L; }); return src; };
  for (const f of files) {
    out.flows++; const A = JSON.parse(fs.readFileSync(path.join(da, f), 'utf8'));
    if (!fs.existsSync(path.join(db, f))) { out.missing++; out.details.push(f + ': missing in ' + db); continue; }
    const B = JSON.parse(fs.readFileSync(path.join(db, f), 'utf8')), say = m => out.details.push(A.flow + ': ' + m);
    if (A.error || B.error) { out.errors++; say('flow error: ' + (A.error ? 'before: ' + A.error.split('\n')[0] : '') + (B.error ? ' after: ' + B.error.split('\n')[0] : '')); }
    A.sessions.forEach((sa, si) => {
      const sb = B.sessions[si]; if (!sb) { out.missing++; say('session ' + (si + 1) + ' missing'); return; }
      sa.steps.forEach((x0, i) => {
        out.steps++; const y = sb.steps[i]; if (!y) { out.missing++; say('step ' + x0.id + ' missing'); return; }
        let x = x0, dx = da; const L = stepSource(A.flow, f, si, x0.id);
        if (L) { const R = layerFlow(L, f), rs = R && R.sessions[si] && R.sessions[si].steps.find(t => t.id === x0.id); if (!rs) { out.missing++; say('step ' + x0.id + ' is re-recorded by ' + L.name + ' but missing in its recording'); return; } x = rs; dx = L.dir; out.rerecorded++; }
        const tx = canonText(x.text), ty = canonText(y.text), d = firstDiff(tx, ty);
        if (d >= 0) { out.text++; say('TEXT ' + x.id + ' at ' + d + ': ' + JSON.stringify(tx.slice(Math.max(0, d - 2), d + 3)) + ' vs ' + JSON.stringify(ty.slice(Math.max(0, d - 2), d + 3))); }
        const ax = canonText([JSON.stringify(x.ai || [])])[0], ay = canonText([JSON.stringify(y.ai || [])])[0];
        if (ax !== ay) { out.ai++; let k = 0; while (k < ax.length && ax[k] === ay[k]) k++; say('AI ' + x.id + ' (what was sent to the AI) differs at ' + k + ': …' + ax.slice(Math.max(0, k - 100), k + 160) + '…  vs  …' + ay.slice(Math.max(0, k - 100), k + 160) + '…'); }
        if (x.tab !== y.tab || x.ov !== y.ov || x.hash !== y.hash || x.root !== y.root) { out.text++; say('STATE ' + x.id + ': ' + [x.tab, x.ov, x.hash, x.root].join(' / ') + ' vs ' + [y.tab, y.ov, y.hash, y.root].join(' / ')); }
        if (Math.abs((x.scroll || 0) - (y.scroll || 0)) > 1) { out.text++; say('SCROLL ' + x.id + ': ' + x.scroll + ' vs ' + y.scroll); }
        if (a.html && canonText([x.html])[0] !== canonText([y.html])[0]) { out.html++; const hx = canonText([x.html])[0], hy = canonText([y.html])[0]; let k = 0; while (k < hx.length && hx[k] === hy[k]) k++; say('HTML ' + x.id + ' at ' + k + ': …' + hx.slice(Math.max(0, k - 80), k + 120) + '…  vs  …' + hy.slice(Math.max(0, k - 80), k + 120) + '…'); }
        if (x.shot && y.shot) { const r = shotDiff(path.join(dx, x.shot), path.join(db, y.shot), a); if (!r.skipped) { out.shotsCompared++; if (r.bad) { out.shots++; say('SHOT ' + x.id + ': ' + (r.size || (r.n + ' px differ (' + (r.ratio * 100).toFixed(3) + '%)'))); } } }
      });
      if (sb.steps.length > sa.steps.length) { out.missing++; say('session ' + (si + 1) + ': ' + (sb.steps.length - sa.steps.length) + ' extra steps after'); }
    });
    A.writes.forEach((wa, wi) => {
      const ca = canonWrites(wa).map(w => stripAllowed(w, a.allow));
      // A list names write positions, or "all" for a world whose number of writes the version changed on purpose (Version
      // 43 no longer writes food): that whole world is then compared with the version's own recording of it.
      layers.forEach(L => { const idx = ((L.list.writes || {})[A.flow] || {})[String(wi + 1)] || []; if (!idx.length) return; const R = layerFlow(L, f), rw = R && R.writes[wi] ? canonWrites(R.writes[wi]).map(w => stripAllowed(w, a.allow)) : null;
        if (idx === 'all') { if (!rw) { out.missing++; say('world ' + (wi + 1) + ' is re-recorded by ' + L.name + ' but missing in its recording'); } else { ca.length = 0; rw.forEach(w => ca.push(w)); out.rerecordedWrites += rw.length; } return; }
        idx.forEach(k => { if (!rw || !rw[k]) { out.missing++; say('write #' + k + ' of world ' + (wi + 1) + ' is re-recorded by ' + L.name + ' but missing in its recording'); } else { ca[k] = rw[k]; out.rerecordedWrites++; } }); });
      const cb = canonWrites((B.writes[wi] || [])).map(w => stripAllowed(w, a.allow)), d = firstDiff(ca, cb);
      if (d >= 0) { out.writes++; say('WRITES world ' + (wi + 1) + ' differ at #' + d + ' of ' + ca.length + '/' + cb.length + ':\n    before ' + String(JSON.stringify(ca[d])).slice(0, 700) + '\n    after  ' + String(JSON.stringify(cb[d])).slice(0, 700)); }
    });
  }
  return out;
}
module.exports = { compare, args };
if (require.main === module) {
  const a = args(process.argv.slice(2)); if (a.dirs.length !== 2) { console.error('usage: parity.js BEFORE_DIR AFTER_DIR'); process.exit(2); }
  const r = compare(a); if (!a.quiet) r.details.forEach(d => console.log(d));
  console.log('\nparity (' + a.engine + '): ' + r.flows + ' flows, ' + r.steps + ' steps' + (a.layers.length ? ' (' + r.rerecorded + ' steps and ' + r.rerecordedWrites + ' writes re-recorded)' : '') + '; text ' + r.text + ', ai ' + r.ai + ', writes ' + r.writes + ', screenshots ' + r.shots + ' of ' + r.shotsCompared + ', markup ' + r.html + ', missing ' + r.missing + ', flow errors ' + r.errors);
  // --writes-only: for a redesign. The screens are meant to differ; what is written to the database is not.
  process.exit((a.writesOnly ? r.writes || r.errors : r.text || r.ai || r.writes || r.shots || r.missing || r.errors || (a.strictHtml && r.html)) ? 1 : 0);
}
