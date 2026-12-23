/* ---------- Overlays, celebrations, and the action registry ---------- */
const ACT = {};   // data-a="name" on any element routes its click here
const OV = {};    // overlay type -> { html(o), center, locked, after(o) }
function renderOv() {
  const root = $('#ov'), o = state.ov, act = document.activeElement, was = root.dataset.type || '';
  // Version 41: the page waited under the Add sheet after its switch changed (render): draw it now that the sheet is going
  if (pendingRender && was === 'add' && !(o && o.type === 'add' && o.hold41)) setTimeout(() => { if (pendingRender && !typing) render(); }, 0);
  // remember which control had focus so a redraw of the same overlay hands it back
  const keep = act && root.contains(act) ? (act.id ? '#' + act.id : ['data-a', 'data-d', 'data-v', 'data-ovf'].map(k => act.getAttribute(k) != null ? '[' + k + '="' + act.getAttribute(k) + '"]' : '').join('')) : '';
  if (!o || !OV[o.type]) { state.ov = null; root.hidden = true; root.innerHTML = ''; delete root.dataset.type; if (!state.guide) document.body.style.overflow = ''; if (was === 'lift') liftClosed(); return; }
  const def = OV[o.type], same = was === o.type;
  // a redraw of the same sheet keeps its scroll position and its open sections
  const sc = same ? root.querySelector('[data-scroll]') || root.firstElementChild : null, top = sc ? sc.scrollTop : 0, open = {};
  if (same) root.querySelectorAll('details[open][data-dk]').forEach(d => { open[d.dataset.dk] = true; });
  // a sheet slides up the first time it opens; a drill-in page slides in from the right; going back slides the page before it back in
  const fresh = root.hidden, back = !!state.ovBack; state.ovBack = false;
  root.hidden = false; root.className = 'ov-root' + (def.center ? ' center' : '') + (def.push ? ' push' : '') + (typeof wmFull === 'function' && wmFull() ? ' overwm' : '') + (same ? '' : back ? ' backin' : ' enter') + (fresh ? ' fresh' : ''); root.dataset.type = o.type;
  root.innerHTML = def.html(o);
  if (!def.center && !def.push) addGrab(root); // every bottom sheet has a grab handle
  if (same) { root.querySelectorAll('details[data-dk]').forEach(d => { if (open[d.dataset.dk]) d.open = true; }); const s2 = root.querySelector('[data-scroll]') || root.firstElementChild; if (s2 && top) s2.scrollTop = top; }
  document.body.style.overflow = 'hidden';
  if (def.after) def.after(o);
  if (!state.guide && !root.contains(document.activeElement)) { const f = (same && keep && root.querySelector(keep)) || root.querySelector('.primary:not(:disabled), .xbtn, button'); if (f) f.focus({ preventScroll: true }); }
  if (was === 'lift' && o.type !== 'lift') liftClosed();
}
function openOv(o) { state.ov = o; if (OV[o.type] && !OV[o.type].center) $('#toast').hidden = true; renderOv(); } // a sheet replaces any message still showing
function queueOv(o) { if (state.ov) state.ovQ.push(o); else openOv(o); }
function closeOv() { state.ov = state.ovQ.length ? state.ovQ.shift() : null; renderOv(); }
const ovPush = () => !!(state.ov && OV[state.ov.type] && OV[state.ov.type].push);
// a drill-in page has a back button and a centered title; a sheet has its title and a close button
const ovHead = (title, sub) => ovPush()
  ? '<div class="pushhead"><button type="button" class="backbtn" id="ovBack" data-a="ov-back">Back</button><h2>' + title + '</h2></div>' + (sub ? '<div class="tiny muted pushsub">' + sub + '</div>' : '')
  : '<div class="ov-head"><div><h2>' + title + '</h2>' + (sub ? '<div class="tiny muted">' + sub + '</div>' : '') + '</div><button type="button" class="xbtn" data-a="ov-close" aria-label="Close">×</button></div>';
ACT['ov-close'] = () => closeOv();
ACT['ov-back'] = () => { const o = state.ov; if (!o) return; state.ovBack = true; if (o.back) openOv(o.back); else closeOv(); };

/* ---------- Particle bursts on a full-screen canvas ---------- */
const fx = { parts: [], raf: 0 };
function burst(opts) {
  opts = opts || {};
  if (motionOf() !== 'full') return; // particle bursts belong to Full animations only
  const cv = $('#fx'); if (!cv || !cv.getContext) return;
  state.fxn.burst++;
  const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const p = P(opts.pid || me()), v = skinVars(p.skin), kind = opts.kind || p.skin.fx || 'confetti';
  const colors = kind === 'flags' ? ['#15181C', '#FFFFFF', 'hsl(' + v.ah + ' ' + v.as + '% ' + v.al + '%)']
    : ['hsl(' + v.ah + ' ' + v.as + '% ' + v.al + '%)', 'hsl(' + v.ah + ' ' + v.as + '% 72%)', '#FFFFFF', '#F5C542', 'hsl(' + ((v.ah + 170) % 360) + ' 60% 55%)'];
  const glyphs = { hearts: ['💖', '💗', '🩷'], stars: ['⭐', '✨', '🌟'], flags: ['🏁'] }[kind] || null;
  const n = opts.count || 80, ox = W * (opts.x == null ? 0.5 : opts.x), oy = H * (opts.y == null ? 0.62 : opts.y);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.0, sp = 5 + Math.random() * 11;
    fx.parts.push({ x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 4, g: 0.26 + Math.random() * 0.14, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4,
      s: 6 + Math.random() * 7, life: 0, max: 95 + Math.random() * 50, c: colors[i % colors.length], gl: glyphs && Math.random() < (kind === 'flags' ? 0.3 : 0.65) ? glyphs[i % glyphs.length] : null, sq: kind === 'flags' });
  }
  if (!fx.raf) fx.raf = requestAnimationFrame(fxTick);
}
function fxTick() {
  const cv = $('#fx'), ctx = cv.getContext('2d'), W = cv.clientWidth, H = cv.clientHeight, dpr = cv.width / (W || 1);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  fx.parts = fx.parts.filter(p => p.life < p.max && p.y < H + 40);
  fx.parts.forEach(p => {
    p.life++; p.vy += p.g; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha = Math.max(0, Math.min(1, (p.max - p.life) / 25));
    if (p.gl) { ctx.font = Math.round(p.s * 2.1) + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.gl, 0, 0); }
    else { ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.sq ? p.s : p.s * 0.55); }
    ctx.restore();
  });
  fx.raf = fx.parts.length ? requestAnimationFrame(fxTick) : 0;
  if (!fx.raf) ctx.clearRect(0, 0, W, H);
}

/* ---------- Undo for removals ---------- */
// Removing an activity, a rest day or a lift day leaves "… · Undo" in the toast
// for six seconds. Undo puts back the exact document that was there, in one write. If the document is no longer
// what the removal left (the other phone changed it), nothing is overwritten.
const canon = v => JSON.stringify(v == null ? null : v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, key) => { o[key] = x[key]; return o; }, {}) : x);
// between a message and its button; on the live screen the button is at the far end of the line (version 45), with nothing between
const toastDot = () => typeof wmFull === 'function' && wmFull() ? '' : ' · ';
function offerUndo(label, path, before) { // call once the removal has been saved
  if (before == null) { toast(label); return; }
  const t = $('#toast');
  t.innerHTML = '<span>' + esc(label) + toastDot() + '</span><button type="button" class="undo" data-a="undo">Undo</button>'; t.classList.add('act'); t.hidden = false;
  state.undo = { path, before: JSON.parse(JSON.stringify(before)), after: canon(getDoc(path)) };
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; t.classList.remove('act'); state.undo = null; }, 6000);
}
// A message with one button, for a follow-up offered right where the eyes already are.
function toastAction(label, btn, action, ms) {
  const t = $('#toast');
  t.innerHTML = '<span>' + esc(label) + toastDot() + '</span><button type="button" class="undo" data-a="' + action + '">' + esc(btn) + '</button>'; t.classList.add('act'); t.hidden = false; state.undo = null;
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; t.classList.remove('act'); }, ms || 6000);
}
ACT.undo = async () => {
  const u = state.undo; if (!u) return;
  if (canon(getDoc(u.path)) !== u.after) { toast('Can\'t undo, it changed on the other phone.', 3800); return; }
  state.undo = null;
  const ok = await write(u.path, u.before); if (!ok) return;
  settle(); render(); if (state.ov) renderOv(); toast('Put back.');
};

/* ---------- What an action changed: points, the lead, badges ---------- */
function scoreSnapshot() { const ws = weekStart(todayIso()), o = {}; PIDS.forEach(p => { o[p] = weekScore(p, ws).total; }); return o; }
function keepBadges(pid) { // write newly earned badges onto the profile, with the day they were earned
  if (!state.ready || state.cantWrite) return;
  const fresh = badgesFor(pid).filter(b => b.live && !b.since); if (!fresh.length) return;
  const cur = state.data[pid].profile || {}, badges = Object.assign({}, cur.badges);
  fresh.forEach(b => { badges[b.id] = todayIso(); });
  put(PATH.profile(pid), Object.assign({}, cur, { badges, updatedAt: new Date().toISOString() })).catch(() => {});
}
function settle() { keepBadges(me()); } // after a change that is not celebrated (an edit, a removal, a goal change)
function checkBadges(pid, quiet) { // returns badges earned since this device last looked
  keepBadges(pid);
  const earned = badgesFor(pid).filter(b => b.earned), got = prefGet('ml.badges.' + pid, null), seen = Array.isArray(got) ? got : null;
  if (seen == null || quiet) { prefSet('ml.badges.' + pid, earned.map(b => b.id)); return []; }
  const fresh = earned.filter(b => !seen.includes(b.id));
  if (fresh.length) prefSet('ml.badges.' + pid, seen.concat(fresh.map(b => b.id)));
  return fresh;
}
// opts.before: the scores taken just before the change was made. Comparing against that moment, rather than against
// the last thing this phone celebrated, keeps the other phone's activity in between from faking or hiding a lead change.
// Subtle animations celebrate real milestones only: a weight increase, a badge, a lead change, a week win or a team
// week. One short sweep of the person's accent color across the top of the screen, with a check mark. Never two at once.
let sweepT = 0, sweepAt = 0;
function milestone() {
  if (motionOf() !== 'subtle') return; // Full has its own bursts; Off shows nothing
  const now = Date.now(); if (now - sweepAt < 1500) return;
  sweepAt = now; state.fxn.milestone++;
  const el = $('#sweep'); if (!el) return;
  el.hidden = false; el.classList.remove('run'); void el.offsetWidth; el.classList.add('run');
  clearTimeout(sweepT); sweepT = setTimeout(() => { el.hidden = true; el.classList.remove('run'); }, 900);
}
function celebrate(msg, opts) {
  opts = opts || {};
  const pid = me(), other = otherPid(pid), now = scoreSnapshot(), prev = opts.before || now;
  const gained = now[pid] - prev[pid];
  if (gained > 0 || opts.force) burst({ count: gained >= 10 ? 120 : 70 });
  if (msg) toast(msg + (gained > 0 ? '  +' + gained + ' pts' : ''), opts.ms || 3000);
  const lead = prev[pid] <= prev[other] && now[pid] > now[other] && now[other] > 0, earned = checkBadges(pid).slice(0, 3);
  if (lead || earned.length) milestone();
  if (lead) queueOv({ type: 'lead', pid });
  earned.forEach(b => queueOv({ type: 'badge', pid, badge: b }));
  return gained;
}
// On opening the app: badges, then last week's result. A finished week stays open for late entries through Tuesday,
// so until its result is stored it only gets a quiet "provisional" line. The winner is announced, once per phone,
// when the final result exists (ml.seenFinalWeek: the newest final week this phone has shown).
function announce() {
  if (typeof lockNeeded === "function" && lockNeeded(me())) return; // nothing pops up behind a passcode screen
  const pid = me(), earned = checkBadges(pid).slice(0, 3);
  if (earned.length) milestone();
  earned.forEach(b => queueOv({ type: 'badge', pid, badge: b }));
  const weeks = compWeeks(), finals = weeks.filter(w => w.final && w.played), last = weeks[weeks.length - 1];
  let seen = prefGet('ml.seenFinalWeek', null);
  if (seen == null) { // first run with final-result tracking on this phone
    const old = prefGet('ml.seenWeek', null), lastWs = addDays(weekStart(todayIso()), -7), older = finals.filter(w => w.ws < lastWs);
    // What the old announcement already showed is old news; a week it announced while still open gets its real
    // announcement once final. A phone with no memory at all treats only the week that just ended as news, whether
    // that week was closed before or after this phone picked its profile.
    seen = typeof old === 'string' && validIso(old) ? (finalResult(old) ? old : addDays(old, -7)) : older.length ? older[older.length - 1].ws : '';
    prefSet('ml.seenFinalWeek', seen);
  }
  const fresh = finals.filter(w => w.ws > seen).slice(-2);
  if (fresh.length) { prefSet('ml.seenFinalWeek', fresh[fresh.length - 1].ws); fresh.forEach(w => queueOv({ type: 'weekwin', week: w })); if (fresh.some(w => w.winner === me() || isTeamWeek(w.ws))) milestone(); } // this person's week win, or a team week
  // only while late entries still count: from Wednesday the week is about to be closed and announced for real
  if (last && !last.final && last.played && todayIso() < addDays(last.ws, 7 + GRACE_DAYS) && String(prefGet('ml.seenWeek', '')) < last.ws) { prefSet('ml.seenWeek', last.ws); toast('Last week: provisional, ' + leadLine(last) + ' · late entries count through Tuesday', 5200); }
}
// With no profile on this device the page waits for the account to say which one this person uses, and asks only
// when the account does not know either (or cannot be reached).
function askWho() { if (!state.pid && !(state.ov && state.ov.type === 'who')) openOv({ type: 'who', first: true }); }
function onReady() {
  state.ready = true; adoptAccount(); reconcileBlindDrafts();
  applySkin();
  if (!state.pid) askWho();
  render();
  liveComeBack();
  openWeek(true);
}
// Start-of-visit and start-of-day housekeeping, in order: lock this week's targets, then announce, then close any
// week whose late-entry window has passed and announce that result too. All of it writes, so none of it runs in render.
let openingWeek = null;
function openWeek(first) {
  const run = async () => {
    await lockWeeks();
    if (first) { settle(); PIDS.forEach(pid => { if (prefGet('ml.badges.' + pid, null) == null) checkBadges(pid, true); }); }
    if (state.pid) announce();
    acctFlush(); // anything chosen before the account could be reached
    const closed = await closeWeeks();
    if (closed && state.pid) announce();
    render();
  };
  openingWeek = (openingWeek || Promise.resolve()).then(run, run);
  return openingWeek;
}

OV.badge = {
  center: true,
  html: o => '<div class="ov" role="dialog" aria-modal="true" aria-label="Badge earned"><div class="eyebrow">Badge earned</div><div class="medal lg pop">' + o.badge.icon + '</div><h2>' + esc(o.badge.name) + '</h2><p class="muted">' + esc(o.badge.desc) + '</p><div class="row" style="width:100%"><button type="button" class="primary" data-a="ov-close">Nice</button></div></div>',
  after: o => burst({ pid: o.pid, y: 0.5, count: 110 })
};
OV.badgeinfo = {
  center: true,
  html: o => '<div class="ov" role="dialog" aria-modal="true" aria-label="' + esc(o.badge.name) + '"><div class="eyebrow">' + (o.badge.earned ? 'Earned' + (o.badge.since && validIso(o.badge.since) ? ' ' + shortDate(o.badge.since) : '') : 'Locked') + '</div><div class="badge ' + (o.badge.earned ? '' : 'locked') + '"><div class="medal lg">' + o.badge.icon + '</div></div><h2>' + esc(o.badge.name) + '</h2><p class="muted">' + esc(o.badge.desc) + '</p>' + (o.badge.prog ? '<p class="num"><b>' + esc(o.badge.prog) + '</b></p>' : '') + '<div class="row" style="width:100%"><button type="button" class="primary" data-a="ov-close">Close</button></div></div>'
};
OV.lead = {
  center: true,
  html: o => { const s = scoreSnapshot(), other = otherPid(o.pid); return '<div class="ov" role="dialog" aria-modal="true" aria-label="Lead change"><div class="eyebrow">Lead change</div><div class="pop">' + avatarHTML(o.pid, 'lg') + '</div><h2>' + esc(P(o.pid).name) + ' takes the lead</h2><p class="num"><b>' + s[o.pid] + '</b> to ' + s[other] + ' over ' + esc(P(other).name) + '</p><div class="row" style="width:100%"><button type="button" class="primary" data-a="ov-close">Keep Going</button></div></div>'; },
  after: o => burst({ pid: o.pid, kind: 'flags', y: 0.5, count: 120 })
};
OV.weekwin = {
  center: true,
  html: o => {
    const w = o.week, win = w.winner, owes = stakesLine(w);
    const line = win ? esc(P(win).name) + ' wins, ' + Math.max(w.tyson, w.jacquie) + ' to ' + Math.min(w.tyson, w.jacquie) : 'Dead heat at ' + w.tyson;
    return '<div class="ov" role="dialog" aria-modal="true" aria-label="Final result"><div class="eyebrow">Final · week of ' + shortDate(w.ws) + '</div><div class="pop">' + (win ? avatarHTML(win, 'lg') : '<div class="medal lg">🤝</div>') + '</div><h2>' + line + '</h2>' + (owes ? '<p><b>' + esc(owes) + '</b></p>' : '') + recapTableHTML(w.ws, win ? [win, otherPid(win)] : PIDS) + '<p class="muted">' + (win ? 'Late entries are in and the result is final. A new week is already running.' : 'Nobody gets bragging rights. Settle it this week.') + '</p><div class="row" style="width:100%"><button type="button" class="primary" data-a="ov-close">On to This Week</button></div></div>';
  },
  after: o => { if (o.week.winner) burst({ pid: o.week.winner, kind: 'flags', y: 0.5, count: 140 }); }
};
