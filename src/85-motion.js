/* ---------- Version 26: fun animations ---------- */
// Every effect follows Animations (Off, Subtle, Full) and the phone's reduce-motion setting: Off adds no classes and
// starts nothing. Effects move with transform and opacity (the rings keep their stroke fill, which is what a ring is).
// Nothing here blocks a tap: overlays ignore the pointer, and anything longer than a second goes on the next touch.
const fxOn = () => motionOf() !== 'off';
const fxFull = () => motionOf() === 'full';
const fxLog = []; // what ran, newest last (for the checks)
function fxAdd(el, cls, fullOnly) {
  if (!el || !fxOn() || (fullOnly && !fxFull())) return false;
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); fxLog.push(cls); if (fxLog.length > 60) fxLog.shift();
  const done = e => { if (e.target !== el) return; el.classList.remove(cls); el.removeEventListener('animationend', done); };
  el.addEventListener('animationend', done);
  return true;
}
function fxAnim(el, frames, opts) { if (!el || !fxOn() || !el.animate) return null; fxLog.push('anim'); try { return el.animate(frames, Object.assign({ easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'none' }, opts)); } catch (e) { return null; } }
// a number that counts from one value to another, like an odometer. The page's text is the final number all along;
// the counting is drawn by the stylesheet on top of it, so nothing reads a half-way number.
function fxCount(el, from, to) {
  if (!el || !fxOn() || from === to || !isFinite(from) || !isFinite(to)) return;
  el.style.setProperty('--from', String(Math.round(from))); el.style.setProperty('--to', String(Math.round(to))); fxAdd(el, 'odo');
}
// a one-off overlay that never takes a tap and goes on the next touch
function fxOverlay(html, cls, ms) {
  if (!fxOn()) return null;
  const el = document.createElement('div'); el.className = 'fxo ' + cls; el.setAttribute('aria-hidden', 'true'); el.innerHTML = html; document.body.appendChild(el); fxLog.push(cls);
  const gone = () => { el.remove(); document.removeEventListener('pointerdown', gone, true); };
  setTimeout(gone, ms); document.addEventListener('pointerdown', gone, true); el.addEventListener('animationend', e => { if (e.target === el) gone(); });
  return el;
}

/* --- live workout --- */
// steppers: the number rolls the way it moved
['wm-w', 'wm-r', 'wm-warm'].forEach(a => {
  const orig = ACT[a];
  ACT[a] = el => { orig(el); const id = a === 'wm-w' ? 'wmW' : a === 'wm-r' ? 'wmR' : 'wmWarm'; fxAdd($('#' + id), Number(el.dataset.d) > 0 ? 'rollup' : 'rolldn'); };
});
// a logged set: its dot fills and a check draws; a new best gets the banner, the car and (Full) the flags (with auto rest the rest screen comes first, so the dot fills when the lift comes back after it)
const fxPipFill = pip => { if (!pip || !fxOn() || pip.querySelector('.pipchk')) return; pip.insertAdjacentHTML('beforeend', '<svg class="pipchk" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500 9.500 17 19 7"/></svg>'); fxAdd(pip, 'filled'); };
const _fxRestEnd = wmRestEnd;
wmRestEnd = function (timeUp) {
  const of = wm && wm.rest && wm.view === 'rest' ? wm.restOf : null;
  _fxRestEnd(timeUp);
  if (!of || !wm || wm.mini || wm.view !== 'main') return;
  const p = wmSlots()[wm.i]; if (p && p.key === of.key) fxPipFill($('#wm .wm-pip[data-i="' + of.i + '"]'));
};
const _fxWmLog = ACT['wm-log'];
ACT['wm-log'] = el => {
  const p = wm && wmSlots()[wm.i], editing = wm && wm.edit != null, w = wm && wm.w, r = wm && wm.r, key = p && p.key;
  const best = p && !editing ? tipBest(wm.pid, key, wm.date) : null, ex = key && EX[key];
  _fxWmLog(el);
  if (!wm || !p || editing) return;
  const pip = $('#wm .wm-pip.new');
  fxPipFill(pip);
  if (best != null && (ex.bw ? r > best : (ex.inc < 0 ? w < best : w > best)) && !(wm.fxPr && wm.fxPr[key])) {
    wm.fxPr = Object.assign({}, wm.fxPr, { [key]: 1 });
    if (fxOverlay('<div class="prb"><b>New PR</b><span>' + esc(ex.name) + ' · ' + esc(ex.bw ? r + ' reps' : w + ' lb') + '</span></div>' + (fxFull() ? '<span class="prcar">' + avatarHTML(wm.pid, 'sm') + '</span>' : ''), 'prfx' + (fxFull() ? ' full' : ''), 1700) && fxFull()) burst({ kind: 'flags', count: 36, y: 0.3 });
  }
};
// rest: the last three seconds pulse
const _fxRestTick = wmRestTick;
wmRestTick = function () {
  _fxRestTick();
  const ring = $('#wmRing'); if (!ring || !wm || !wm.rest) return;
  const left = wm.rest.end - Date.now(); if (left <= 3000 && left > 0 && fxOn() && !ring.classList.contains('last3')) { ring.classList.add('last3'); fxLog.push('last3'); }
};
// a new exercise: the old card slides away and the next slides in
const _fxWmDraw = wmDraw;
wmDraw = function () {
  if (!wm) return _fxWmDraw();
  const oldBody = wmEl.querySelector('.wm-body'), oldRect = oldBody && oldBody.getBoundingClientRect(), wasI = wm.fxI, wasView = wm.fxView, wasFin = wm.fxFin;
  _fxWmDraw();
  if (!wm) return;
  const lift = wm.plan.kind === 'lift'; wm.fxI = wm.i; wm.fxView = wm.view;
  if (lift && wm.view === 'main' && (wasView === 'main' || wasView === 'rest') && wasI != null && wasI !== wm.i && fxOn()) {
    const body = wmEl.querySelector('.wm-body'), fwd = wm.i > wasI;
    fxAdd(body, fwd ? 'cardin-r' : 'cardin-l');
    if (fxFull() && oldBody && oldRect && wasView === 'main') { // the card that was showing slides out over it
      const g = oldBody; g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); g.querySelectorAll('[data-a]').forEach(x => x.removeAttribute('data-a'));
      g.classList.add('wm-ghost', fwd ? 'out-l' : 'out-r'); g.setAttribute('aria-hidden', 'true'); g.inert = true;
      g.style.top = Math.round(oldRect.top) + 'px'; g.style.height = Math.round(oldRect.height) + 'px';
      wmEl.appendChild(g); g.addEventListener('animationend', () => g.remove()); setTimeout(() => g.remove(), 600);
    }
  }
  if (wm.view === 'rest' && wasView !== 'rest') fxAdd(wmEl.querySelector('.wm-restv'), 'restin');
  if (wm.view === 'finish' && !wasFin) { wm.fxFin = true; // the finish line: the car crosses (and in Full the flag waves)
    const c = wmEl.querySelector('.wm-body'); if (c && fxOn()) { c.insertAdjacentHTML('afterbegin', '<span class="wm-cross" aria-hidden="true">' + avatarHTML(wm.pid, 'sm') + '</span>'); fxLog.push('cross'); }
  }
  if (wm.view !== 'finish') wm.fxFin = false;
};
// the odometer on the finish line runs for Full too
wmCountUp = function () {
  if (!wm || wm.counted || !fxOn()) return;
  wm.counted = true; wmEl.querySelectorAll('[data-count]').forEach(el => { const v = Number(el.dataset.count) || 0; if (v < 100000) fxCount(el, 0, v); });
};

/* --- the page: food drops in, rings fill, protein shines, water waves, scores count, cars overtake --- */
const fxMem = {};
function motionAfter(tab) {
  const pid = me(); if (!pid) return;
  if (tab === 'fuel') fxFuel(pid); else fxMem.fuel = null;
  if (tab === 'compete') fxCompete(pid);
}
function fxFuel(pid) {
  const date = state.selDate, key = pid + ':' + date, ids = Array.from(main.querySelectorAll('.fooditem[data-id]')).map(b => b.dataset.id);
  const rings = Array.from(main.querySelectorAll('.ringbox .ring')), num = el => { const c = el && el.querySelector('.rfg'); return c ? Number(c.getAttribute('stroke-dashoffset')) : null; };
  const bar = main.querySelector('#protLine .bar i'), frac = bar ? parseFloat(bar.style.width) || 0 : 0;
  const now = { key, ids, kcal: num(rings[0]), water: num(rings[1]), prot: frac }, was = fxMem.fuel; fxMem.fuel = now;
  if (!was || was.key !== key || !fxOn()) return;
  ids.filter(id => !was.ids.includes(id)).forEach(id => { const b = main.querySelector('.fooditem[data-id="' + CSS.escape(id) + '"]'); fxAdd(b && (b.closest('.swwrap') || b), 'drop'); });
  [[rings[0], was.kcal, now.kcal], [rings[1], was.water, now.water]].forEach(([r, a, b]) => { // the ring fills from where it was
    const c = r && r.querySelector('.rfg'); if (!c || a == null || b == null || a === b) return;
    fxAnim(c, [{ strokeDashoffset: a }, { strokeDashoffset: b }], { duration: 650 }); fxLog.push('ring');
  });
  if (rings[1] && was.water != null && now.water < was.water) fxAdd(rings[1].closest('.ringbox'), 'wave');
  if (bar && now.prot !== was.prot && now.prot > 0) {
    fxAnim(bar, [{ transform: 'scaleX(' + Math.max(0, Math.min(1, was.prot / now.prot)) + ')' }, { transform: 'none' }], { duration: 600 });
    if (was.prot < 90 && now.prot >= 90) fxAdd(bar.parentNode, 'shine');
  }
}
function fxCompete(pid) {
  const o = otherPid(pid), a = $('#myPts'), b = $('#theirPts'); if (!a || !b) return;
  const A = Number(a.textContent) || 0, B = Number(b.textContent) || 0, was = fxMem.comp && fxMem.comp.pid === pid ? fxMem.comp : null;
  fxMem.comp = { pid, A, B };
  if (!fxOn()) return;
  const lanes = Array.from(main.querySelectorAll('.race .lane'));
  const from = was ? [was.A, was.B] : [0, 0], to = [A, B];
  if (was && was.A === A && was.B === B) return;
  fxCount(a, from[0], A); fxCount(b, from[1], B);
  lanes.forEach((l, i) => { const car = l.querySelector('.car'), fill = l.querySelector('.fill'), w = l.clientWidth - 40, dx = (Math.min(100, from[i]) - Math.min(100, to[i])) / 100 * w;
    fxAnim(car, [{ transform: 'translateX(' + dx.toFixed(1) + 'px)' }, { transform: 'none' }], { duration: 900 });
    if (fill && fill.clientWidth > 0) fxAnim(fill, [{ transform: 'scaleX(' + Math.max(0.05, (fill.clientWidth + dx) / fill.clientWidth).toFixed(3) + ')', transformOrigin: 'left' }, { transform: 'none', transformOrigin: 'left' }], { duration: 900 }); });
  const lead = (x, y) => x > y ? 1 : x < y ? -1 : 0;
  if (was && lead(was.A, was.B) !== lead(A, B) && lead(A, B) !== 0) { const l = lanes[lead(A, B) > 0 ? 0 : 1]; fxAdd(l && l.querySelector('.car'), 'leadhop'); fxAdd($('#leadLine'), 'leadpop'); }
}
