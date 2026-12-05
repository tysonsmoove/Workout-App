// Are two source trees the same set of top-level statements (ignoring where they sit)? Also compares comment text.
const fs = require('fs'), path = require('path'), acorn = require('acorn');
const list = d => fs.existsSync(path.join(d, 'modules.json')) ? JSON.parse(fs.readFileSync(path.join(d, 'modules.json'), 'utf8')) : fs.readdirSync(d).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
const read = d => { const st = [], cm = []; list(d).forEach(f => { const c = fs.readFileSync(path.join(d, f), 'utf8'); acorn.parse(c, { ecmaVersion: 'latest', onComment: (b, t) => cm.push(t.trim()) }).body.forEach(n => st.push(c.slice(n.start, n.end))); }); return { st, cm }; };
const a = read(process.argv[2]), b = read(process.argv[3]);
const diff = (x, y) => { const m = new Map(); x.forEach(s => m.set(s, (m.get(s) || 0) + 1)); y.forEach(s => m.set(s, (m.get(s) || 0) - 1)); return [...m].filter(e => e[1] !== 0); };
const ds = diff(a.st, b.st), dc = diff(a.cm, b.cm);
console.log('statements', a.st.length, b.st.length, 'different', ds.length);
ds.slice(0, 5).forEach(e => console.log('  ', e[1], e[0].slice(0, 120)));
console.log('comments', a.cm.length, b.cm.length, 'only in first', dc.filter(e => e[1] > 0).length, 'only in second', dc.filter(e => e[1] < 0).length);
if (process.argv[4]) dc.filter(e => e[1] > 0).forEach(e => console.log('  -', e[0].slice(0, 160).replace(/\n/g, ' ')));
