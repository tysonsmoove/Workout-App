#!/usr/bin/env node
// Builds index.html from src/: shell.html + style.css + numbered JS modules wrapped in one closure.
// Usage: node build.js
const fs = require('fs');
const path = require('path');
const src = process.env.ML_SRC || path.join(__dirname, 'src'); // ML_SRC / ML_OUT: build another tree to another file (the lab uses this)
const read = f => fs.readFileSync(path.join(src, f), 'utf8');
// Build order: src/modules.json when it exists (the feature folders), otherwise the numbered files.
const order = () => fs.existsSync(path.join(src, 'modules.json')) ? JSON.parse(read('modules.json')) : fs.readdirSync(src).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
function build() {
  const js = order().map(f => '/* ---- ' + f + ' ---- */\n' + read(f)).join('\n');
  const out = read('shell.html')
    .replace('/*__CSS__*/', () => read('style.css'))
    .replace('/*__JS__*/', () => "(function () {\n'use strict';\n" + js + '\n})();');
  fs.writeFileSync(process.env.ML_OUT || path.join(__dirname, 'index.html'), out);
  console.log('index.html', out.length, 'bytes');
  return out;
}
module.exports = { order, build };
if (require.main === module) build();
