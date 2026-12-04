// Step A3 of the fold: a sheet method replaced after the fact.
//   OV.x = { html(o) { base } };  ...  const _saved = OV.x.html;  OV.x.html = wrapper(calls _saved);
// becomes: `const _saved = function (o) { base };` just before the sheet, and the sheet's own html is the wrapper.
const fs = require('fs'), path = require('path'), acorn = require('acorn');
const dir = process.argv[2];
const files = fs.readdirSync(dir).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
const code = {}, edits = {}, base = {}, wraps = [];
files.forEach(f => {
  code[f] = fs.readFileSync(path.join(dir, f), 'utf8'); edits[f] = [];
  const ast = acorn.parse(code[f], { ecmaVersion: 'latest', locations: true }); const saves = {};
  const src = n => code[f].slice(n.start, n.end);
  for (const st of ast.body) {
    if (st.type === 'VariableDeclaration') st.declarations.forEach(d => { if (d.init && d.init.type === 'MemberExpression' && /^OV\.\w+\.\w+$/.test(src(d.init))) saves[src(d.init)] = { as: d.id.name, st }; });
    if (st.type !== 'ExpressionStatement' || st.expression.type !== 'AssignmentExpression') continue;
    const L = src(st.expression.left), R = st.expression.right;
    if (/^OV\.\w+$/.test(L) && R.type === 'ObjectExpression') R.properties.forEach(p => { base[L + '.' + src(p.key)] = { file: f, st, p }; });
    else if (/^OV\.\w+\.\w+$/.test(L) && base[L]) wraps.push({ name: L, file: f, st, saved: saves[L] });
  }
});
const cut = (f, st) => { let e = st.end; while (code[f][e] === ' ') e++; if (code[f][e] === '\n') e++; return { start: st.start, end: e, text: '' }; };
wraps.forEach(w => {
  const b = base[w.name], bf = b.file, p = b.p, v = p.value;
  const baseFn = p.method ? 'function ' + code[bf].slice(v.start, v.end) : code[bf].slice(v.start, v.end);
  const wr = w.st.expression.right, wrSrc = code[w.file].slice(wr.start, wr.end);
  if (!w.saved) throw new Error('no save for ' + w.name);
  edits[bf].push({ start: b.st.start, end: b.st.start, text: 'const ' + w.saved.as + ' = ' + baseFn + ';\n' });
  edits[bf].push({ start: p.start, end: p.end, text: code[bf].slice(p.key.start, p.key.end) + ': ' + wrSrc });
  edits[w.file].push(cut(w.file, w.saved.st)); edits[w.file].push(cut(w.file, w.st));
  console.log(w.name, 'base', bf, 'wrapper from', w.file);
});
files.forEach(f => { if (!edits[f].length) return; let s = code[f]; edits[f].sort((x, y) => y.start - x.start || (y.end - x.end)).forEach(e => { s = s.slice(0, e.start) + e.text + s.slice(e.end); }); fs.writeFileSync(path.join(dir, f), s); });
