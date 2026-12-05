// One-off for Phase 4: regroup the folded source tree by feature.
// Every top-level statement (with the comments above it) goes to the file the plan names; inside a file the
// statements keep the order they had across the old build. Nothing inside a statement is changed.
// Usage: node regroup.js OLD_SRC NEW_SRC plan.js V40_MAP.json [--check-only]
const fs = require('fs'), path = require('path');
const acorn = require('acorn'), walk = require('acorn-walk');
const [OLD, NEW, PLANF, MAPF] = process.argv.slice(2);
const plan = require(path.resolve(PLANF)), map = JSON.parse(fs.readFileSync(MAPF, 'utf8'));
const files = fs.readdirSync(OLD).filter(f => /^\d\d-.*\.js$/.test(f)).sort();

// chains of Version 40: every stage of a chain lives with the chain's owner
const stageOf = {}; // stage name or ACT key -> chain name (a function) or 'ACT:key'
map.chains.forEach(ch => { stageOf[ch.name] = ch.name; ch.steps.forEach(s => { if (s.saved) stageOf[s.saved] = ch.name; }); });
const actBase = {}; map.overrides.ACT.forEach(o => { actBase[o.key] = o.defs[0].file; o.defs.forEach(d => { if (d.saved) stageOf[d.saved] = 'ACT:' + o.key; }); });
const chainBase = {}; map.chains.forEach(ch => { chainBase[ch.name] = ch.base ? ch.base.file : ch.steps[0].file; });
(map.methodWraps || []).forEach(w => { if (w.saved) stageOf[w.saved] = 'OV:' + w.name; });

const stmts = []; const dropped = [];
files.forEach(f => {
  const code = fs.readFileSync(path.join(OLD, f), 'utf8');
  const ast = acorn.parse(code, { ecmaVersion: 'latest', locations: true });
  let at = 0;
  // the old file's header comment stays with the file's first statement: it explains the feature
  ast.body.forEach((st, i) => {
    let end = st.end; const next = ast.body[i + 1];
    const eol = code.indexOf('\n', end); const lineEnd = eol < 0 ? code.length : eol + 1;
    end = next && next.start < lineEnd ? st.end : lineEnd;
    if (!next) end = code.length;
    let kind = st.type, names = [];
    if (st.type === 'FunctionDeclaration') { kind = 'fn'; names = [st.id.name]; }
    else if (st.type === 'VariableDeclaration') { kind = st.kind; st.declarations.forEach(d => { if (d.id.type === 'Identifier') names.push(d.id.name); else walk.simple(d.id, { Identifier(n) { names.push(n.name); } }); }); }
    else if (st.type === 'ExpressionStatement') { const e = st.expression; if (e.type === 'AssignmentExpression') { kind = 'assign'; names = [code.slice(e.left.start, e.left.end)]; } else { kind = 'call'; names = [code.slice(e.start, Math.min(e.end, e.start + 70)).replace(/\s+/g, ' ')]; } }
    else names = [code.slice(st.start, st.start + 70).replace(/\s+/g, ' ')];
    stmts.push({ old: f, line: st.loc.start.line, kind, names, text: code.slice(at, end), body: code.slice(st.start, st.end), idx: stmts.length });
    at = end;
  });
});

// destination
const byFile = (f, name, kind) => { for (const r of plan.rules) { if (r[0] && !r[0].test(f)) continue; if (r[1].test(name)) return r[2]; } return plan.files[f]; };
const unplaced = [];
stmts.forEach(s => {
  const n0 = s.names[0] || '';
  let dest = null;
  // an ACT handler defined more than once in Version 40, and every saved stage of it, lives where its base was
  const actKey = s.kind === 'assign' && /^ACT(\[|\.)/.test(n0) ? n0.replace(/^ACT\['?|^ACT\.|'?\]$/g, '') : null;
  const chain = s.names.map(n => stageOf[n]).find(Boolean) || (actKey && actBase[actKey] ? 'ACT:' + actKey : null);
  if (chain) {
    if (/^ACT:/.test(chain)) dest = (plan.own && plan.own[chain]) || byFile(actBase[chain.slice(4)], "ACT['" + chain.slice(4) + "']", 'assign');
    else if (/^OV:/.test(chain)) dest = null;
    else dest = (plan.own && plan.own[chain]) || byFile(chainBase[chain], chain, 'fn');
    s.chain = chain;
  }
  if (!dest) dest = byFile(s.old, n0, s.kind);
  if (!dest) unplaced.push(s.old + ':' + s.line + ' ' + n0);
  s.dest = dest;
});
if (unplaced.length) { console.error('UNPLACED', unplaced.length, unplaced.slice(0, 20)); process.exit(1); }
const dests = {}; stmts.forEach(s => { (dests[s.dest] = dests[s.dest] || []).push(s); });
const missing = Object.keys(dests).filter(d => !plan.order.includes(d)), empty = plan.order.filter(d => !dests[d]);
if (missing.length || empty.length) { console.error('order problems: not in order', missing, 'empty', empty); process.exit(1); }

// the new program, in build order
const seq = []; plan.order.forEach(d => dests[d].forEach(s => seq.push(s)));
seq.forEach((s, i) => { s.pos = i; });

// 1. load-order check: a top-level let/const read while the file loads, before the statement that declares it
const declPos = {}; seq.forEach(s => { if (s.kind === 'const' || s.kind === 'let' || s.kind === 'ClassDeclaration') s.names.forEach(n => { declPos[n] = s.pos; }); });
const fnStmt = {}; seq.forEach(s => { if (s.kind === 'fn') fnStmt[s.names[0]] = s; });
const IMMEDIATE = /^(forEach|map|filter|reduce|some|every|find|findIndex|sort|replace|flatMap)$/;
function immRefs(node, out, seen) {
  // identifiers read by code that runs now; function bodies are skipped unless called on the spot
  (function rec(n, parent) {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'FunctionDeclaration') return;
    if (/^(FunctionExpression|ArrowFunctionExpression)$/.test(n.type)) {
      const p = parent; let now = false;
      if (p && p.type === 'CallExpression' && p.callee === n) now = true;
      if (p && p.type === 'CallExpression' && p.arguments.includes(n) && p.callee.type === 'MemberExpression' && !p.callee.computed && IMMEDIATE.test(p.callee.property.name)) now = true;
      if (!now) return;
    }
    if (n.type === 'Identifier') { out.add(n.name); return; }
    if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && fnStmt[n.callee.name] && !seen.has(n.callee.name)) { seen.add(n.callee.name); const f = fnStmt[n.callee.name]; f.ast = f.ast || acorn.parse(f.body, { ecmaVersion: 'latest' }).body[0]; rec(f.ast.body, f.ast); }
    for (const k of Object.keys(n)) {
      if (k === 'type' || k === 'start' || k === 'end' || k === 'loc') continue;
      if (n.type === 'MemberExpression' && k === 'property' && !n.computed) continue;
      if (n.type === 'Property' && k === 'key' && !n.computed) continue;
      if (n.type === 'MethodDefinition' && k === 'key' && !n.computed) continue;
      const v = n[k]; if (Array.isArray(v)) v.forEach(c => rec(c, n)); else if (v && typeof v.type === 'string') rec(v, n);
    }
  })(node, null);
}
const tdz = [];
seq.forEach(s => {
  if (s.kind === 'fn') return;
  const a = acorn.parse(s.body, { ecmaVersion: 'latest' }).body[0]; const refs = new Set(); immRefs(a, refs, new Set());
  refs.forEach(n => { if (declPos[n] != null && declPos[n] > s.pos) tdz.push(s.dest + ' <- ' + s.old + ':' + s.line + ' [' + (s.names[0] || '').slice(0, 40) + '] reads ' + n + ' declared later in ' + seq[declPos[n]].dest); });
});

// 2. order of side effects: pairs of effectful statements on the same thing whose order flipped
const keyOf = s => {
  if (s.kind === 'call') { const m = /^([\w$.[\]']+?)\.addEventListener\('(\w+)'/.exec(s.names[0]); if (m) return 'listen:' + m[1] + ':' + m[2]; const r = /^\(?([\w$]+)/.exec(s.names[0]); return 'call:' + (r ? r[1] : '?'); }
  if (s.kind === 'assign') { const r = /^([\w$]+)/.exec(s.names[0]); if (/^(ACT|OV)$/.test(r[1])) return null; return 'assign:' + r[1]; }
  if (s.kind === 'IfStatement' || s.kind === 'ExpressionStatement') return 'other';
  return null;
};
const eff = seq.filter(s => keyOf(s)); const inv = {};
for (let i = 0; i < eff.length; i++) for (let j = i + 1; j < eff.length; j++) { const a = eff[i], b = eff[j]; if (a.idx > b.idx && keyOf(a) === keyOf(b)) (inv[keyOf(a)] = inv[keyOf(a)] || []).push(b.old + ':' + b.line + ' (' + b.dest + ') now after ' + a.old + ':' + a.line + ' (' + a.dest + ')'); }

console.log('statements', stmts.length, 'files', plan.order.length);
plan.order.forEach(d => console.log('  ' + d.padEnd(28) + String(dests[d].length).padStart(4) + ' stmts ' + String(Math.round(dests[d].reduce((a, s) => a + s.text.length, 0) / 1024)).padStart(4) + 'K  from ' + Array.from(new Set(dests[d].map(s => s.old.replace(/\.js$/, '')))).join(' ')));
console.log('\nLOAD ORDER problems', tdz.length); tdz.forEach(x => console.log('  ' + x));
console.log('\nSIDE-EFFECT order changes'); Object.keys(inv).forEach(k => { console.log('  ' + k + ' (' + inv[k].length + ')'); inv[k].slice(0, 12).forEach(x => console.log('      ' + x)); });
if (process.argv.includes('--check-only')) process.exit(0);

// write
fs.rmSync(NEW, { recursive: true, force: true });
fs.mkdirSync(NEW, { recursive: true });
['shell.html', 'style.css'].forEach(f => fs.copyFileSync(path.join(OLD, f), path.join(NEW, f)));
plan.order.forEach(d => {
  const head = plan.headers[d]; if (!head) { console.error('no header for', d); process.exit(1); }
  const body = dests[d].map(s => s.text.replace(/^(?:[ \t]*\n)+/, '').replace(/\s*$/, '\n')).join('')
    .replace(/^\/\* [^\n]*?: (?:replaced outright by|defined once, in) [^\n]*\*\/\n/gm, '')
    .replace(/\b(\d\d-[a-z0-9-]+\.js)\b/g, (m0, f) => plan.files[f] && f !== '00-core.js' ? plan.files[f] : m0);
  fs.mkdirSync(path.dirname(path.join(NEW, d)), { recursive: true });
  fs.writeFileSync(path.join(NEW, d), head.split('\n').map(l => '// ' + l).join('\n') + '\n' + body);
});
fs.writeFileSync(path.join(NEW, 'modules.json'), JSON.stringify(plan.order, null, 2) + '\n');
console.log('\nwrote', NEW);
