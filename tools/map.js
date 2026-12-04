#!/usr/bin/env node
// Static map of src/: declarations, wrapper chains (a later file reassigning an earlier function), ACT / OV tables,
// timers, listeners, observers and database call sites. Writes docs/generated/map.json and prints a summary.
// Usage: node tools/map.js [--md]    (--md also prints the Markdown tables that docs/ARCHITECTURE.md embeds)
const fs = require('fs'), path = require('path');
const acorn = require('acorn'), walk = require('acorn-walk');
const root = path.join(__dirname, '..'), src = process.env.ML_SRC || path.join(root, 'src');
const list = [];
(function scan(dir, rel) { fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1).forEach(e => { if (e.isDirectory()) scan(path.join(dir, e.name), rel + e.name + '/'); else if (/\.js$/.test(e.name)) list.push(rel + e.name); }); })(src, '');
// build order: build.js decides it; fall back to the sorted listing
let order = list;
try { const b = require(path.join(root, 'build.js')); if (b && b.order) order = b.order(); } catch (e) { /* build.js without an exported order */ }

const decl = {};      // name -> [{ file, line, kind }]
const late = [];      // assignments to a name no earlier file declares; a reassignment if a later file declares that function
const reassign = [];  // { name, file, line, saved, note }
const tables = { ACT: [], OV: [], TOOL: [] };
const timers = [], listeners = [], observers = [], dbcalls = [], snaps = [], methodWraps = [], lsKeys = [];
const mods = [];
const text = n => n.type === 'Identifier' ? n.name : n.type === 'Literal' ? String(n.value) : null;

for (const f of order) {
  const code = fs.readFileSync(path.join(src, f), 'utf8'), lines = code.split('\n');
  const comments = [];
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', locations: true, allowReturnOutsideFunction: true, onComment: comments });
  const noteAt = line => { // the comment lines directly above a statement
    const out = []; for (let i = line - 2; i >= 0 && /^\s*(\/\/|\/\*|\*)/.test(lines[i]); i--) out.unshift(lines[i].trim().replace(/^\/\/\s?|^\/\*+\s?|\*\/$/g, '').trim());
    if (out.length) return out.join(' ').slice(0, 400);
    // no comment directly above: the nearest one before it (within 40 lines) says what this part of the file is for
    for (let i = line - 2; i >= Math.max(0, line - 42); i--) if (/^\s*(\/\/|\/\*)/.test(lines[i])) return '(section) ' + lines[i].trim().replace(/^\/\/\s?|^\/\*+\s?|\*\/$/g, '').replace(/^-+\s*|\s*-+$/g, '').trim().slice(0, 300);
    return '';
  };
  mods.push({ file: f, lines: lines.length, bytes: Buffer.byteLength(code), head: (comments[0] ? comments[0].value.trim().split('\n')[0].replace(/^-+\s*|\s*-+$/g, '') : '').slice(0, 200) });
  const add = (name, line, kind) => { (decl[name] = decl[name] || []).push({ file: f, line, kind }); };
  const savedAs = {}; // within this file: `const _x = name` -> name
  for (const st of ast.body) {
    if (st.type === 'FunctionDeclaration') add(st.id.name, st.loc.start.line, st.async ? 'async function' : 'function');
    else if (st.type === 'VariableDeclaration') st.declarations.forEach(d => {
      if (d.id.type === 'Identifier') { add(d.id.name, st.loc.start.line, st.kind); if (d.init && d.init.type === 'Identifier') savedAs[d.init.name] = (savedAs[d.init.name] || []).concat({ as: d.id.name, line: st.loc.start.line });
        if (d.init && d.init.type === 'MemberExpression' && d.init.object.type === 'MemberExpression') { const full = code.slice(d.init.start, d.init.end); savedAs[full] = (savedAs[full] || []).concat({ as: d.id.name, line: st.loc.start.line }); }
        if (d.init && d.init.type === 'MemberExpression' && d.init.object.type === 'Identifier' && tables[d.init.object.name]) { const k = d.init.computed ? text(d.init.property) : d.init.property.name; savedAs[d.init.object.name + '.' + k] = (savedAs[d.init.object.name + '.' + k] || []).concat({ as: d.id.name, line: st.loc.start.line }); }
        if (d.init && d.init.type === 'ObjectExpression' && tables[d.id.name]) d.init.properties.forEach(p => { if (p.key) tables[d.id.name].push({ key: text(p.key), file: f, line: p.loc.start.line, how: 'literal' }); }); }
      else if (d.id.type === 'ObjectPattern' || d.id.type === 'ArrayPattern') walk.simple(d.id, { Identifier(n) { add(n.name, st.loc.start.line, st.kind); } });
    });
    else if (st.type === 'ClassDeclaration') add(st.id.name, st.loc.start.line, 'class');
  }
  const fnStack = [];
  walk.ancestor(ast, {
    AssignmentExpression(n, anc) {
      const top = !anc.some(a => a !== n && /Function/.test(a.type)); // runs while the file loads, not inside a function
      if (n.left.type === 'Identifier' && n.operator === '=') {
        const prior = decl[n.left.name], fnish = /Function/.test(n.right.type);
        if (prior && top && (prior.some(p => /function/.test(p.kind)) || fnish)) {
          const s = (savedAs[n.left.name] || []).filter(x => x.line <= n.loc.start.line).pop();
          reassign.push({ name: n.left.name, file: f, line: n.loc.start.line, saved: s ? s.as : null, note: noteAt(s ? Math.min(s.line, n.loc.start.line) : n.loc.start.line) });
        } else if (!prior && top && fnish) {
          // the function may be declared in a LATER file (declarations are hoisted across the one closure): settled after every file is read
          const s = (savedAs[n.left.name] || []).filter(x => x.line <= n.loc.start.line).pop();
          late.push({ name: n.left.name, file: f, line: n.loc.start.line, saved: s ? s.as : null, note: noteAt(s ? Math.min(s.line, n.loc.start.line) : n.loc.start.line) });
        }
      } else if (n.left.type === 'MemberExpression' && n.left.object.type === 'MemberExpression' && n.left.object.object.type === 'Identifier' && tables[n.left.object.object.name] && n.operator === '=' && top) {
        // a method of one sheet replaced after the fact: OV.food.html = function ...
        const full = code.slice(n.left.start, n.left.end), s = (savedAs[full] || []).filter(x => x.line <= n.loc.start.line).pop();
        methodWraps.push({ name: full, file: f, line: n.loc.start.line, saved: s ? s.as : null, note: noteAt(s ? Math.min(s.line, n.loc.start.line) : n.loc.start.line) });
      } else if (n.left.type === 'MemberExpression' && n.left.object.type === 'Identifier' && tables[n.left.object.name] && n.operator === '=') {
        const k = n.left.computed ? text(n.left.property) : n.left.property.name;
        if (k != null) { const s = (savedAs[n.left.object.name + '.' + k] || []).filter(x => x.line <= n.loc.start.line).pop(); tables[n.left.object.name].push({ key: k, file: f, line: n.loc.start.line, how: 'assign', saved: s ? s.as : null, note: s ? noteAt(Math.min(s.line, n.loc.start.line)) : '' }); }
      }
    },
    CallExpression(n, anc) {
      const fn = [...anc].reverse().find(a => a !== n && /Function/.test(a.type)); let owner = '(top level)';
      if (fn) { owner = fn.id ? fn.id.name : '(anonymous)'; const i = anc.indexOf(fn), par = anc[i - 1]; if (!fn.id && par) { if (par.type === 'VariableDeclarator' && par.id.name) owner = par.id.name; else if (par.type === 'AssignmentExpression') owner = code.slice(par.left.start, par.left.end); else if (par.type === 'Property' && par.key) owner = text(par.key) || owner; } }
      const c = n.callee, at = { file: f, line: n.loc.start.line, in: owner };
      const name = c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' && !c.computed ? c.property.name : null;
      if (c.type === 'Identifier' && /^(setInterval|setTimeout|requestAnimationFrame)$/.test(name)) timers.push(Object.assign({ kind: name, ms: n.arguments[1] ? code.slice(n.arguments[1].start, n.arguments[1].end).slice(0, 40) : '' }, at));
      else if (c.type === 'Identifier' && /^(lsGet|lsSet|prefGet|prefSet)$/.test(name) && n.arguments[0]) lsKeys.push(Object.assign({ fn: name, key: code.slice(n.arguments[0].start, n.arguments[0].end).slice(0, 70) }, at));
      else if (c.type === 'MemberExpression' && c.object.type === 'Identifier' && /^(localStorage|sessionStorage)$/.test(c.object.name) && n.arguments[0]) lsKeys.push(Object.assign({ fn: c.object.name + '.' + name, key: code.slice(n.arguments[0].start, n.arguments[0].end).slice(0, 70) }, at));
      else if (name === 'addEventListener' && n.arguments[0]) listeners.push(Object.assign({ target: code.slice(c.object.start, c.object.end).slice(0, 50), event: code.slice(n.arguments[0].start, n.arguments[0].end) }, at));
      else if (name === 'onSnapshot') snaps.push(Object.assign({ target: code.slice(c.object.start, c.object.end).slice(0, 80) }, at));
      else if (c.type === 'Identifier' && /^(put|del|write)$/.test(name) && n.arguments[0]) dbcalls.push(Object.assign({ fn: name, path: code.slice(n.arguments[0].start, n.arguments[0].end).slice(0, 90) }, at));
      else if (c.type === 'MemberExpression' && c.object.type === 'Identifier' && c.object.name === 'db') dbcalls.push(Object.assign({ fn: 'db.' + name, path: n.arguments[0] ? code.slice(n.arguments[0].start, n.arguments[0].end).slice(0, 90) : '' }, at));
      else if (c.type === 'MemberExpression' && c.object.type === 'Identifier' && c.object.name === 'Object' && name === 'assign' && n.arguments[0] && n.arguments[0].type === 'Identifier' && tables[n.arguments[0].name]) n.arguments.slice(1).forEach(a => { if (a.type === 'ObjectExpression') a.properties.forEach(p => { if (p.key) tables[n.arguments[0].name].push({ key: text(p.key), file: f, line: p.loc.start.line, how: 'Object.assign' }); }); });
    },
    NewExpression(n, anc) {
      if (n.callee.type === 'Identifier' && /Observer$/.test(n.callee.name)) { const fn = [...anc].reverse().find(a => /Function/.test(a.type) && a.id); observers.push({ kind: n.callee.name, file: f, line: n.loc.start.line, in: fn ? fn.id.name : '' }); }
    }
  });
}
// chains: base definition + every reassignment, in build order
late.forEach(r => { if ((decl[r.name] || []).some(d => /function/.test(d.kind))) reassign.push(r); });
const chains = {};
reassign.forEach(r => { const base = (decl[r.name] || []).find(d => /function/.test(d.kind)); (chains[r.name] = chains[r.name] || { name: r.name, base, steps: [] }).steps.push(r); });
const dupDecl = Object.keys(decl).filter(k => decl[k].filter(d => /function/.test(d.kind)).length > 1);
const tableDup = t => { const m = {}; tables[t].forEach(e => { (m[e.key] = m[e.key] || []).push(e); }); return Object.keys(m).filter(k => m[k].length > 1).map(k => ({ key: k, defs: m[k] })); };
const out = { modules: mods, chains: Object.values(chains), dupDecl: dupDecl.map(k => ({ name: k, defs: decl[k] })), tables, overrides: { ACT: tableDup('ACT'), OV: tableDup('OV') }, methodWraps, lsKeys, timers, listeners, observers, snaps, dbcalls,
  counts: { modules: mods.length, lines: mods.reduce((a, m) => a + m.lines, 0), bytes: mods.reduce((a, m) => a + m.bytes, 0), functionReassignments: reassign.length, chains: Object.keys(chains).length, redeclaredFunctions: dupDecl.length, actKeys: new Set(tables.ACT.map(e => e.key)).size, actOverrides: tableDup('ACT').reduce((a, d) => a + d.defs.length - 1, 0), ovKeys: new Set(tables.OV.map(e => e.key)).size, ovOverrides: tableDup('OV').reduce((a, d) => a + d.defs.length - 1, 0), sheetMethodWraps: methodWraps.length, timers: timers.length, listeners: listeners.length, observers: observers.length, snapshots: snaps.length } };
if (!process.env.ML_SRC) { fs.mkdirSync(path.join(root, 'docs', 'generated'), { recursive: true }); fs.writeFileSync(path.join(root, 'docs', 'generated', 'map.json'), JSON.stringify(out, null, 1)); }
console.log(JSON.stringify(out.counts, null, 1));
module.exports = out;
