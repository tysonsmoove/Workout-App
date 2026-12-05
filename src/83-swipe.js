/* ---------- Version 26: swipe a logged row left for Edit and Delete ---------- */
// Food in a meal, an activity, and the day's lift (or treadmill or rest) entry. The row slides left and shows Edit and
// Delete behind it. Swiping writes nothing: Edit opens the same sheet a tap opens, Delete saves the removal and offers Undo.
const SWIPE_ROWS = '#main .fooditem[data-a="food-item"], #main .trow[data-a="act-edit"], #main .trow[data-row="prog"][data-a="lift-open"], #main .trow[data-row="prog"][data-a="rest-open"], #main .trow[data-row="tm"][data-a="lift-open"]';
const SWIPE_W = 148;
const swipeKind = row => row.matches('.fooditem') ? 'food' : row.dataset.a === 'act-edit' ? 'act' : 'prog';
const sw = { cur: null, open: null };
function swipeWrap(row) { // the row goes in a wrapper that also holds the two buttons behind it
  if (row.parentNode && row.parentNode.classList.contains('swwrap')) return row.parentNode;
  const w = document.createElement('div'); w.className = 'swwrap'; row.parentNode.insertBefore(w, row); w.appendChild(row);
  w.insertAdjacentHTML('beforeend', '<div class="swacts" aria-hidden="true"><button type="button" class="swedit" data-a="sw-edit" tabindex="-1">' + icon('edit', 'sm') + '<span>Edit</span></button><button type="button" class="swdel" data-a="sw-del" tabindex="-1">' + icon('trash', 'sm') + '<span>Delete</span></button></div>');
  return w;
}
function swipeSet(row, x, anim) { row.style.transition = anim && !reducedMotion() ? 'transform .2s ease-out' : ''; row.style.transform = x ? 'translateX(' + x + 'px)' : ''; }
// Version 41: Edit and Delete are drawn only while the row is moving or open. Once a close has slid back, the layer is
// hidden again, so nothing red shows at the row's rounded corners.
function swipeClose() {
  const s = sw.open; sw.open = null; if (!s || !document.contains(s.row)) return;
  const moved = !!s.row.style.transform; swipeSet(s.row, 0, true); s.wrap.classList.remove('open'); const acts = s.wrap.querySelector('.swacts'); if (acts) acts.setAttribute('aria-hidden', 'true');
  if (moved && !reducedMotion()) { const r = s.row, w = s.wrap; let fired = false; const end = () => { if (fired) return; fired = true; r.removeEventListener('transitionend', end); if (!w.classList.contains('open') && !(sw.cur && sw.cur.row === r)) w.classList.remove('swmoving'); }; r.addEventListener('transitionend', end); setTimeout(end, 260); }
  else s.wrap.classList.remove('swmoving');
}
function swipeOpen(row, wrap) { swipeSet(row, -SWIPE_W, true); wrap.classList.add('open', 'swmoving'); const acts = wrap.querySelector('.swacts'); if (acts) acts.removeAttribute('aria-hidden'); sw.open = { row, wrap }; }
document.addEventListener('touchstart', e => {
  sw.cur = null; if (e.touches.length !== 1 || state.ov || wmFull()) return;
  const row = e.target.closest && e.target.closest(SWIPE_ROWS);
  if (sw.open && (!row || row !== sw.open.row) && !(e.target.closest && e.target.closest('.swacts'))) swipeClose();
  if (!row) return;
  const t = e.touches[0]; sw.cur = { row, x: t.clientX, y: t.clientY, base: sw.open && sw.open.row === row ? -SWIPE_W : 0, kind: '?' };
}, { passive: true });
document.addEventListener('touchmove', e => {
  const g = sw.cur; if (!g || !e.touches.length) return;
  const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
  if (g.kind === '?') { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; if (Math.abs(dx) > Math.abs(dy) * 1.4 && (dx < 0 || g.base)) { g.kind = 'h'; g.wrap = swipeWrap(g.row); g.wrap.classList.add('swmoving'); } else { sw.cur = null; return; } }
  if (e.cancelable) e.preventDefault();
  g.dx = dx; swipeSet(g.row, Math.max(-SWIPE_W - 40, Math.min(0, g.base + dx)));
}, { passive: false });
document.addEventListener('touchend', () => {
  const g = sw.cur; sw.cur = null; if (!g || g.kind !== 'h') return;
  g.swiped = true; sw.justSwiped = Date.now();
  if (g.base + (g.dx || 0) < -SWIPE_W / 2) swipeOpen(g.row, g.wrap); else { sw.open = { row: g.row, wrap: g.wrap }; swipeClose(); }
});
// the tap that ends a swipe, or a tap on a row that is swiped open, does not open the row
document.addEventListener('click', e => {
  const row = e.target.closest && e.target.closest(SWIPE_ROWS);
  if (row && (Date.now() - (sw.justSwiped || 0) < 400 || (sw.open && sw.open.row === row))) { e.preventDefault(); e.stopImmediatePropagation(); swipeClose(); }
}, true);
ACT['sw-edit'] = () => { const s = sw.open; swipeClose(); if (!s) return; const a = s.row.dataset.a; if (ACT[a]) ACT[a](s.row); };
ACT['sw-del'] = async () => {
  const s = sw.open; if (!s) return; const row = s.row, kind = swipeKind(row), date = state.selDate, pid = me(); swipeClose();
  if (kind === 'prog') { await removeRecord(date); return; } // removeRecord saves, then offers Undo
  const path = kind === 'food' ? PATH.food(pid, date) : PATH.session(pid, date), before = getDoc(path);
  const ok = kind === 'food' ? await changeFoodItem(date, row.dataset.id, null) : await removeActivity(date, row.dataset.id);
  if (!ok) return; settle(); render(); offerUndo('Removed', path, before);
};
