// Step A2 of the fold: ACT handlers defined more than once.
//   ACT['x'] = base;  ...  const _saved = ACT['x'];  ACT['x'] = wrapper(calls _saved);
// becomes: `const _saved = base;` where the base was, the save line deleted, the last definition the only ACT['x'].
// A later definition that keeps nothing makes the earlier one dead: it is deleted.
// Usage: node stepA2.js SRC_DIR (edits in place; run until it reports 0)
const fs = require('fs'), path = require('path'), acorn = require('acorn');
const dir = process.argv[2];
const files = fs.readdirSync(dir).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
const code = {}, edits = {}; const defs = {}; // key -> [{file, st, saved:{as, st}}]
files.forEach(f => {
  code[f] = fs.readFileSync(path.join(dir, f), 'utf8'); edits[f] = [];
  const ast = acorn.parse(code[f], { ecmaVersion: 'latest', locations: true }); const saves = {};
  const keyOf = m => m && m.type === 'MemberExpression' && m.object.type === 'Identifier' && m.object.name === 'ACT' ? (m.computed ? (m.property.type === 'Literal' ? String(m.property.value) : null) : m.property.name) : null;
  for (const st of ast.body) {
    if (st.type === 'VariableDeclaration') st.declarations.forEach(d => { const k = keyOf(d.init); if (k) saves[k] = { as: d.id.name, st, n: st.declarations.length }; });
    if (st.type === 'ExpressionStatement' && st.expression.type === 'AssignmentExpression' && st.expression.operator === '=') { const k = keyOf(st.expression.left); if (k) { (defs[k] = defs[k] || []).push({ file: f, st, saved: saves[k] || null }); delete saves[k]; } }
  }
});
let n = 0; const manual = [];
const cutLine = (f, st) => { let e = st.end; while (code[f][e] === ' ') e++; if (code[f][e] === '\n') e++; let s = st.start; return { start: s, end: e, text: '' }; };
Object.keys(defs).forEach(k => {
  const d = defs[k]; if (d.length < 2) return;
  const a = d[0], b = d[1]; n++; // one link per pass
  if (b.saved) {
    if (b.saved.n !== 1) { manual.push(k + ': multi-declarator save'); return; }
    const left = a.st.expression.left; edits[a.file].push({ start: a.st.start, end: left.end, text: 'const ' + b.saved.as });
    edits[b.file].push(cutLine(b.file, b.saved.st));
  } else { const c = cutLine(a.file, a.st); c.text = '/* ACT[\'' + k + '\']: defined once, in ' + b.file + ' */\n'; edits[a.file].push(c); }
});
files.forEach(f => { if (!edits[f].length) return; let s = code[f]; edits[f].sort((x, y) => y.start - x.start).forEach(e => { s = s.slice(0, e.start) + e.text + s.slice(e.end); }); fs.writeFileSync(path.join(dir, f), s); });
console.log(JSON.stringify({ folded: n, manual }));
