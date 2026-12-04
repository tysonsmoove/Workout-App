#!/usr/bin/env node
// Serves a built page the way the artifact serves it, plus foods.json and restaurants.json, for the test suites.
// The published page is the built index.html inside this exact wrapper (checked against the live artifact's
// sha256 on 2026-12-04): a doctype, a real meta viewport, and a small base stylesheet whose
// "[hidden] { display: none !important }" rule the app relies on (the overlay roots have no rule of their own).
// Usage: node tests/serve.js [port] [path/to/index.html]   (defaults: 8765, ./index.html)
// The page is read from disk on every request, so a rebuild is picked up without a restart.
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const PRE = '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>\n';
const POST = '\n</body></html>';
const wrap = html => PRE + html + POST;
function serve(port, file) {
  const page = file || path.join(root, 'index.html');
  const srv = http.createServer((req, res) => {
    const u = req.url.split('?')[0];
    try {
      if (u === '/' || u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return res.end(wrap(fs.readFileSync(page, 'utf8'))); }
      if (u === '/foods.json' || u === '/restaurants.json') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return res.end(fs.readFileSync(path.join(root, u.slice(1)))); }
    } catch (e) { res.writeHead(500); return res.end(String(e)); }
    res.writeHead(404); res.end('not found');
  });
  return new Promise((ok, bad) => { srv.once('error', bad); srv.listen(port, '127.0.0.1', () => ok(srv)); });
}
module.exports = { serve, wrap, PRE, POST };
if (require.main === module) serve(Number(process.argv[2]) || 8765, process.argv[3] && path.resolve(process.argv[3])).then(() => console.log('serving on http://127.0.0.1:' + (Number(process.argv[2]) || 8765)));
