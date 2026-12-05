// Step A of the fold: turn every "save the function, then replace it" into plain function declarations.
//   const _saved = f;  f = function (a) { ... _saved(a) ... };
// becomes: the earlier definition is renamed to _saved, the replacement becomes `function f(a) { ... }`.
// A replacement that does not save the earlier one makes the earlier one dead: it is deleted.
// Usage: node stepA.js SRC_DIR   (edits in place)
const fs = require('fs'), path = require('path'), acorn = require('acorn');
const dir = process.argv[2];
const files = fs.readdirSync(dir).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
const code = {}, ast = {}, edits = {}; // edits[file] = [{start,end,text}]
files.forEach(f => { code[f] = fs.readFileSync(path.join(dir, f), 'utf8'); ast[f] = acorn.parse(code[f], { ecmaVersion: 'latest', locations: true }); edits[f] = []; });
const done = new Set(); // one link of each chain per pass; run again until nothing folds
const cur = {}; // name -> { file, kind: 'decl'|'assign', idStart, idEnd (where the name is written), stmt }
let folded = 0, dead = 0; const manual = [];
for (const f of files) {
  const body = ast[f].body, saves = {}; // within this file: saved name by function name -> { as, stmt, decl }
  for (const st of body) {
    if (st.type === 'FunctionDeclaration') { cur[st.id.name] = { file: f, idStart: st.id.start, idEnd: st.id.end, stmt: st }; continue; }
    if (st.type === 'VariableDeclaration') { st.declarations.forEach(d => { if (d.id.type === 'Identifier' && d.init && d.init.type === 'Identifier' && cur[d.init.name]) saves[d.init.name] = { as: d.id.name, stmt: st, decl: d }; }); continue; }
    if (st.type === 'ExpressionStatement' && st.expression.type === 'AssignmentExpression' && st.expression.operator === '=' && st.expression.left.type === 'Identifier' && cur[st.expression.left.name]) {
      const name = st.expression.left.name, rhs = st.expression.right, prev = cur[name], sv = saves[name];
      if (done.has(name)) continue; done.add(name);
      if (!/^(FunctionExpression|ArrowFunctionExpression)$/.test(rhs.type)) { manual.push(f + ':' + st.loc.start.line + ' ' + name + ' = <' + rhs.type + '>'); continue; }
      // the earlier definition: renamed to the saved name, or deleted when nothing keeps it
      if (sv) {
        edits[prev.file].push({ start: prev.idStart, end: prev.idEnd, text: sv.as });
        if (sv.stmt.declarations.length !== 1) { manual.push(f + ':' + sv.stmt.loc.start.line + ' multi-declarator save of ' + name); }
        else { let e = sv.stmt.end; while (code[f][e] === ' ') e++; if (code[f][e] === '\n') e++; edits[f].push({ start: sv.stmt.start, end: e, text: '' }); }
        delete saves[name];
      } else { let e = prev.stmt.end; if (code[prev.file][e] === ';') e++; if (code[prev.file][e] === '\n') e++; edits[prev.file].push({ start: prev.stmt.start, end: e, text: '/* ' + name + ': replaced outright by ' + f + ' (the earlier definition was never called again) */\n' }); dead++; }
      // the replacement becomes a declaration
      const src = code[f];
      if (rhs.type === 'FunctionExpression') {
        // `name = [async] function [id](params) {body};`  ->  `[async] function name(params) {body}`
        const head = src.slice(rhs.start, rhs.body.start), m = /^(async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)?\s*\(/.exec(head);
        if (!m || m[2]) { manual.push(f + ':' + st.loc.start.line + ' ' + name + ' function head not simple'); continue; }
        const paramsFrom = rhs.start + m[0].length - 1; // at '('
        let e = st.end; // drop the trailing semicolon of the statement
        edits[f].push({ start: st.start, end: paramsFrom, text: (rhs.async ? 'async ' : '') + 'function ' + name });
        if (src[st.end - 1] === ';') edits[f].push({ start: st.end - 1, end: st.end, text: '' });
        cur[name] = { file: f, idStart: -1, idEnd: -1, stmt: st, virtual: { at: st.start, len: paramsFrom - st.start, name } };
      } else {
        const params = rhs.params.length ? src.slice(rhs.params[0].start, rhs.params[rhs.params.length - 1].end) : '';
        const bodyText = rhs.body.type === 'BlockStatement' ? src.slice(rhs.body.start, rhs.body.end) : '{ return ' + src.slice(rhs.body.start, rhs.body.end) + '; }';
        edits[f].push({ start: st.start, end: st.end, text: (rhs.async ? 'async ' : '') + 'function ' + name + '(' + params + ') ' + bodyText });
        cur[name] = { file: f, idStart: -1, idEnd: -1, stmt: st, virtual: { whole: true, name } };
      }
      folded++;
    }
  }
}
// a replacement that is itself renamed later: its name edit targets the text we generated
// (handled by re-running this script until nothing is left: each pass folds the last link of every chain... see below)
for (const f of files) {
  const es = edits[f].filter(e => e.start >= 0).sort((a, b) => b.start - a.start); let s = code[f];
  for (let i = 1; i < es.length; i++) if (es[i].end > es[i - 1].start) { console.error('overlapping edits in ' + f, es[i], es[i - 1]); process.exit(1); }
  es.forEach(e => { s = s.slice(0, e.start) + e.text + s.slice(e.end); });
  fs.writeFileSync(path.join(dir, f), s);
}
console.log(JSON.stringify({ folded, dead, manual }));
