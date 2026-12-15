#!/usr/bin/env node
// Version 43: names the food removal left dangling. Compares the built page of a reference version with the current one.
// usage: node tools/names-check.js [REF] [HTML]   REF: a commit whose index.html is the reference (default 8d6cfa0,
//        Version 42); HTML: the page to check (default index.html). Exit code 1 when something blocking is found.
// It lists, for the page being checked:
//   1. identifiers used but declared nowhere, that the reference declared (each a ReferenceError waiting to happen);
//   2. free identifiers the reference did not have (a typo or a name nobody provides);
//   3. data-a="x" actions and ACT.x reads with no ACT.x handler left, and removed handlers still named in a string;
//   4. sheets opened (openOv/queueOv/state.ov/back: { type: 'x' }) and OV.x reads with no OV.x left;
//   5. data-file="x" / fileButton('x') with no FILES.x left.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const acorn = require('acorn');

const root = path.join(__dirname, '..');
const ref = process.argv[2] || '8d6cfa0', file = process.argv[3] || path.join(root, 'index.html');
const oldHtml = execFileSync('git', ['-C', root, 'show', ref + ':index.html'], { encoding: 'utf8', maxBuffer: 64 << 20 });
const newHtml = fs.readFileSync(file, 'utf8');

const scriptOf = html => { const m = html.match(/<script>\s*(\(function \(\) \{\n'use strict';[\s\S]*?\}\)\(\);)\s*<\/script>/); if (!m) throw new Error('no app script found'); return m[1]; };

// where a position sits: the src file (from the build's "/* ---- f ---- */" markers) and the line inside it
function locator(js) {
  const marks = []; const re = /\/\* ---- (\S+) ---- \*\/\n/g; let m;
  while ((m = re.exec(js))) marks.push({ at: m.index + m[0].length, f: m[1] });
  const nl = []; for (let i = 0; i < js.length; i++) if (js.charCodeAt(i) === 10) nl.push(i);
  const lineAt = pos => { let lo = 0, hi = nl.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (nl[mid] < pos) lo = mid + 1; else hi = mid; } return lo + 1; };
  return pos => { let k = -1; for (let i = 0; i < marks.length && marks[i].at <= pos; i++) k = i; if (k < 0) return 'wrapper:' + lineAt(pos); return marks[k].f + ':' + (lineAt(pos) - lineAt(marks[k].at) + 1); };
}

function walk(node, parent, key, visit) {
  if (!node || typeof node.type !== 'string') return;
  visit(node, parent, key);
  for (const k of Object.keys(node)) {
    if (k === 'type' || k === 'start' || k === 'end' || k === 'loc') continue;
    const v = node[k];
    if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type === 'string') walk(c, node, k, visit); }
    else if (v && typeof v.type === 'string') walk(v, node, k, visit);
  }
}
// the identifiers a binding pattern declares
function bindings(p, out) {
  if (!p) return;
  if (p.type === 'Identifier') out.push(p);
  else if (p.type === 'ObjectPattern') p.properties.forEach(q => bindings(q.type === 'RestElement' ? q.argument : q.value, out));
  else if (p.type === 'ArrayPattern') p.elements.forEach(e => bindings(e, out));
  else if (p.type === 'RestElement') bindings(p.argument, out);
  else if (p.type === 'AssignmentPattern') bindings(p.left, out);
}
const staticKey = m => (!m.computed && m.property.type === 'Identifier') ? m.property.name : (m.computed && m.property.type === 'Literal' && typeof m.property.value === 'string') ? m.property.value : null;
const propName = p => p && p.key && (!p.computed && p.key.type === 'Identifier' ? p.key.name : p.key.type === 'Literal' ? String(p.key.value) : null);

function analyse(js) {
  const ast = acorn.parse(js, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true });
  const declared = new Set(), bound = new Set(), refs = new Map(), strings = [];
  const reg = { ACT: { def: new Set(), read: [] }, OV: { def: new Set(), read: [] }, FILES: { def: new Set(), read: [] } };
  const opened = [], typeObjs = [];
  const bind = (p) => { const out = []; bindings(p, out); out.forEach(id => { declared.add(id.name); bound.add(id); }); };
  walk(ast, null, null, (n, p, k) => {
    if (n.type === 'VariableDeclarator') bind(n.id);
    else if (/Function/.test(n.type)) { if (n.id) bind(n.id); n.params.forEach(bind); }
    else if (n.type === 'CatchClause' && n.param) bind(n.param);
    else if (/^Class(Declaration|Expression)$/.test(n.type) && n.id) bind(n.id);
    if (n.type === 'Literal' && typeof n.value === 'string') strings.push({ s: n.value, at: n.start });
    if (n.type === 'TemplateElement') strings.push({ s: n.value.cooked == null ? n.value.raw : n.value.cooked, at: n.start });
    // registries: ACT.x = ..., OV['x'] = ..., FILES.x = ...; any other static read of one of them
    if (n.type === 'MemberExpression' && n.object.type === 'Identifier' && reg[n.object.name]) {
      const name = staticKey(n), r = reg[n.object.name];
      if (name != null) { if (p && p.type === 'AssignmentExpression' && k === 'left') r.def.add(name); else r.read.push({ name, at: n.start }); }
    }
    // sheet objects: { type: 'x', ... }
    if (n.type === 'ObjectExpression') {
      const t = n.properties.find(q => q.type === 'Property' && propName(q) === 'type' && q.value.type === 'Literal' && typeof q.value.value === 'string');
      if (t) typeObjs.push({ name: t.value.value, at: n.start, node: n });
    }
    if (n.type === 'CallExpression') {
      const c = n.callee, name = c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' ? (c.object.type === 'MemberExpression' && staticKey(c.object) === 'ovQ' && staticKey(c) === 'push' ? 'ovQ.push' : null) : null;
      if (name === 'openOv' || name === 'queueOv' || name === 'ovQ.push') n.arguments.forEach(a => walk(a, n, 'arguments', (m) => { if (m.type === 'ObjectExpression') { const t = m.properties.find(q => q.type === 'Property' && propName(q) === 'type' && q.value.type === 'Literal'); if (t) opened.push({ name: t.value.value, at: m.start, how: name }); } }));
      if (name === 'fileButton' && n.arguments[0] && n.arguments[0].type === 'Literal') reg.FILES.read.push({ name: n.arguments[0].value, at: n.start, how: 'fileButton' });
    }
    if (n.type === 'Property' && propName(n) === 'back' && n.value.type === 'ObjectExpression') { const t = n.value.properties.find(q => q.type === 'Property' && propName(q) === 'type' && q.value.type === 'Literal'); if (t) opened.push({ name: t.value.value, at: n.value.start, how: 'back' }); }
    if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && staticKey(n.left) === 'ov' && n.right.type === 'ObjectExpression') { const t = n.right.properties.find(q => q.type === 'Property' && propName(q) === 'type' && q.value.type === 'Literal'); if (t) opened.push({ name: t.value.value, at: n.right.start, how: 'state.ov =' }); }
  });
  // references: every identifier that is not a declaration, a property name or a label
  walk(ast, null, null, (n, p, k) => {
    if (n.type !== 'Identifier' || bound.has(n) || !p) return;
    if (p.type === 'MemberExpression' && k === 'property' && !p.computed) return;
    if (/^(Property|MethodDefinition|PropertyDefinition)$/.test(p.type) && k === 'key' && !p.computed) return;
    if (/^(LabeledStatement|BreakStatement|ContinueStatement)$/.test(p.type) && k === 'label') return;
    if (p.type === 'MetaProperty') return;
    const list = refs.get(n.name) || []; list.push({ at: n.start, guarded: p.type === 'UnaryExpression' && p.operator === 'typeof' }); refs.set(n.name, list);
  });
  return { declared, refs, strings, reg, opened, typeObjs };
}

// Scope-resolved free identifiers: every reference looked up through its real scopes (strict mode: function
// declarations and let/const/class are block-scoped, var goes to the function). A name declared only as a local
// somewhere else still counts as free here, which the coarse "declared anywhere" set above would miss.
function freeNames(js) {
  const ast = acorn.parse(js, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true });
  const scopeOf = new Map(), bound = new Set(), mk = (parent, fn) => ({ parent, fn, names: new Set() });
  const fnScope = sc => { while (!sc.fn) sc = sc.parent; return sc; };
  const add = (sc, p) => { const o = []; bindings(p, o); o.forEach(id => { sc.names.add(id.name); bound.add(id); }); };
  (function visit(n, sc, parent, key) {
    let s = sc;
    if (n.type === 'Program') s = mk(null, true);
    else if (/Function/.test(n.type)) { if (n.type === 'FunctionDeclaration' && n.id) add(sc, n.id); s = mk(sc, true); if (n.type !== 'FunctionDeclaration' && n.id) add(s, n.id); n.params.forEach(q => add(s, q)); }
    else if (n.type === 'BlockStatement' && !(parent && /Function/.test(parent.type) && key === 'body')) s = mk(sc, false);
    else if (/^(ForStatement|ForInStatement|ForOfStatement|SwitchStatement)$/.test(n.type)) s = mk(sc, false);
    else if (n.type === 'CatchClause') { s = mk(sc, false); if (n.param) add(s, n.param); }
    else if (n.type === 'ClassDeclaration' && n.id) add(sc, n.id);
    else if (n.type === 'ClassExpression' && n.id) { s = mk(sc, false); add(s, n.id); }
    if (n.type === 'VariableDeclaration') n.declarations.forEach(d => add(n.kind === 'var' ? fnScope(sc) : sc, d.id));
    scopeOf.set(n, s);
    for (const k of Object.keys(n)) {
      if (k === 'type' || k === 'start' || k === 'end' || k === 'loc') continue;
      const v = n[k];
      if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type === 'string') visit(c, s, n, k); }
      else if (v && typeof v.type === 'string') visit(v, s, n, k);
    }
  })(ast, null, null, null);
  const free = new Map();
  walk(ast, null, null, (n, p, k) => {
    if (n.type !== 'Identifier' || bound.has(n) || !p) return;
    if (p.type === 'MemberExpression' && k === 'property' && !p.computed) return;
    if (/^(Property|MethodDefinition|PropertyDefinition)$/.test(p.type) && k === 'key' && !p.computed) return;
    if (/^(LabeledStatement|BreakStatement|ContinueStatement)$/.test(p.type) && k === 'label') return;
    if (p.type === 'MetaProperty') return;
    let sc = scopeOf.get(p); while (sc && !sc.names.has(n.name)) sc = sc.parent;
    if (sc) return;
    const l = free.get(n.name) || []; l.push({ at: n.start, guarded: p.type === 'UnaryExpression' && p.operator === 'typeof' }); free.set(n.name, l);
  });
  return free;
}

const oldJs = scriptOf(oldHtml), newJs = scriptOf(newHtml);
new Function(newJs); // the page's script must parse as the runtime parses it
const A = analyse(oldJs), B = analyse(newJs), where = locator(newJs);
const out = []; let bad = 0;
const say = (s) => out.push(s);
const locs = (list, max = 6) => list.slice(0, max).map(x => where(x.at) + (x.guarded ? ' (typeof)' : '')).join(', ') + (list.length > max ? ', +' + (list.length - max) : '');

// 1. names the reference declared that are used now but declared nowhere
const dangling = [...B.refs].filter(([n]) => A.declared.has(n) && !B.declared.has(n)).sort();
say('1. Used but no longer declared (declared in ' + ref + '): ' + dangling.length);
dangling.forEach(([n, l]) => { const hard = l.some(x => !x.guarded); if (hard) bad++; say('   ' + (hard ? 'ERROR ' : 'guarded ') + n + ' at ' + locs(l)); });

// 2. scope-resolved free identifiers that the reference did not have
const BROWSER = new Set(Object.getOwnPropertyNames(globalThis).concat(['window', 'document', 'history', 'location', 'navigator', 'localStorage', 'sessionStorage', 'screen', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'Image', 'File', 'FileReader', 'CSS', 'getComputedStyle', 'visualViewport', 'innerWidth', 'innerHeight', 'scrollTo', 'scrollY', 'IntersectionObserver', 'ResizeObserver', 'MutationObserver', 'HTMLElement', 'Element', 'Node', 'getSelection', 'alert', 'confirm', 'devicePixelRatio', 'ClipboardItem', 'Notification', 'speechSynthesis', 'SpeechSynthesisUtterance', 'AudioContext', 'webkitAudioContext', 'requestIdleCallback', 'claude']));
const freeOld = new Set(freeNames(oldJs).keys()), freeCur = freeNames(newJs);
const freeNew = [...freeCur].filter(([n]) => !freeOld.has(n)).sort();
say('2. Free identifiers, scope-resolved (' + freeCur.size + ' in all; not free in ' + ref + '): ' + freeNew.length);
freeNew.forEach(([n, l]) => { const g = BROWSER.has(n), hard = !g && l.some(x => !x.guarded); if (hard) bad++; say('   ' + (g ? 'browser global ' : hard ? 'ERROR ' : 'guarded ') + n + (A.declared.has(n) ? ' (declared in ' + ref + ')' : '') + ' at ' + locs(l)); });
const freeStill = [...freeCur].filter(([n]) => freeOld.has(n) && !BROWSER.has(n)).map(([n]) => n).sort();
if (freeStill.length) say('   free in both (not browser globals, so the runtime provides them): ' + freeStill.join(' '));

// 3. actions
const actRefs = []; B.strings.forEach(({ s, at }) => { const re = /data-a=\\?["']([a-z0-9][\w-]*)/g; let m; while ((m = re.exec(s))) actRefs.push({ name: m[1], at }); });
const noAct = actRefs.filter(x => !B.reg.ACT.def.has(x.name));
const actReads = B.reg.ACT.read.filter(x => !B.reg.ACT.def.has(x.name));
say('3. Actions: ' + B.reg.ACT.def.size + ' handlers (' + A.reg.ACT.def.size + ' in ' + ref + ')');
say('   data-a with no handler: ' + noAct.length); noAct.forEach(x => { bad++; say('   ERROR data-a="' + x.name + '" at ' + where(x.at)); });
say('   ACT.x read with no handler: ' + actReads.length); actReads.forEach(x => { bad++; say('   ERROR ACT.' + x.name + ' at ' + where(x.at)); });
const goneAct = [...A.reg.ACT.def].filter(n => !B.reg.ACT.def.has(n));
const goneActStr = []; B.strings.forEach(({ s, at }) => goneAct.forEach(n => { if (s === n || new RegExp('["\']' + n.replace(/[-]/g, '\\-') + '["\']').test(s)) goneActStr.push({ name: n, at, s }); }));
say('   removed handlers still named in a string (info; a data key with the same name is fine): ' + goneActStr.length); goneActStr.forEach(x => say('   info "' + x.name + '" at ' + where(x.at) + ': ' + JSON.stringify(x.s.slice(0, 80))));

// 4. sheets
const noOv = B.opened.filter(x => !B.reg.OV.def.has(x.name));
const ovReads = B.reg.OV.read.filter(x => !B.reg.OV.def.has(x.name));
const goneOv = new Set([...A.reg.OV.def].filter(n => !B.reg.OV.def.has(n)));
const goneOvObj = B.typeObjs.filter(x => goneOv.has(x.name) && !B.opened.some(o => o.at === x.at));
say('4. Sheets: ' + B.reg.OV.def.size + ' (' + A.reg.OV.def.size + ' in ' + ref + '); opened at ' + B.opened.length + ' places');
say('   opened with no OV.x: ' + noOv.length); noOv.forEach(x => { bad++; say('   ERROR ' + x.how + ' type "' + x.name + '" at ' + where(x.at)); });
say('   OV.x read with no OV.x: ' + ovReads.length); ovReads.forEach(x => { bad++; say('   ERROR OV.' + x.name + ' at ' + where(x.at)); });
say('   other { type: x } objects naming a removed sheet: ' + goneOvObj.length); goneOvObj.forEach(x => say('   CHECK type "' + x.name + '" at ' + where(x.at)));

// 5. file inputs
const fileRefs = B.reg.FILES.read.slice(); B.strings.forEach(({ s, at }) => { const re = /data-file=\\?["']([a-z0-9][\w-]*)/g; let m; while ((m = re.exec(s))) fileRefs.push({ name: m[1], at }); });
const noFile = fileRefs.filter(x => !B.reg.FILES.def.has(x.name));
say('5. File inputs: ' + B.reg.FILES.def.size + ' (' + A.reg.FILES.def.size + ' in ' + ref + '); with no FILES.x: ' + noFile.length);
noFile.forEach(x => { bad++; say('   ERROR ' + x.name + ' at ' + where(x.at)); });

say(bad ? bad + ' blocking finding(s).' : 'Clean.');
console.log(out.join('\n'));
process.exit(bad ? 1 : 0);
