/* ---------- Version 21: the week strip, the month view, day swipes, the tab bar, sheet gestures ---------- */
// Dates are picked in the page, never through the browser's date field: a strip of week pages that scrolls sideways
// and snaps, a month grid in a sheet, and a swipe on the day itself. Nothing here writes: picking a day only changes
// what the page shows.
const STRIP_BACK = 8, STRIP_FWD = 1; // the strip reaches 8 weeks back and 1 week ahead (for planning)
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const monthLabel = iso => MONTH_NAMES[Number(iso.slice(5, 7)) - 1] + ' ' + iso.slice(0, 4);
const dayMin = () => addDays(weekStart(todayIso()), -7 * STRIP_BACK);
const dayMax = () => addDays(weekStart(todayIso()), 7 * STRIP_FWD + 6);
const isFuture = date => date > todayIso();
// the Mondays the strip has a page for: an older selected day (History's Edit, the month view) gets its own page in front
function stripWeeks() {
  const first = dayMin(), sel = weekStart(state.selDate), out = [];
  if (sel < first) out.push(sel);
  for (let i = 0; i <= STRIP_BACK + STRIP_FWD; i++) out.push(addDays(first, 7 * i));
  return out;
}
// One dot per day: filled for a day with something logged, a ring for a day that is planned, nothing for an open day.
function dayDot(pid, date, mode) {
  const c = dotClass(date, mode).trim(), rec = state.sessions[date];
  if (c) return 'on ' + c;
  if (rec || date < todayIso() && date >= startDate(pid) && !(state.drafts[date] && draftHasContent(state.drafts[date]))) return 'on rest'; // version 34: a past day with nothing logged is a rest day (from the start date on)
  return date >= todayIso() && planOn(pid, date) ? 'plan' : '';
}
const dotWord = c => !c ? 'nothing logged' : c === 'plan' ? 'planned' : c === 'on rest' ? 'rest day' : /draft/.test(c) && !/lift|cardio|part|rest/.test(c) ? 'unsaved draft' : 'logged';
function dayPillHTML(pid, date, mode, t) {
  const c = dayDot(pid, date, mode), sel = date === state.selDate;
  return '<button type="button" class="dpill' + (sel ? ' sel' : '') + (date === t ? ' today' : '') + (date > t ? ' fut' : '') + '" data-date="' + date + '" aria-pressed="' + sel + '" aria-label="' + (date === t ? 'Today, ' : '') + nice(date) + ', ' + dotWord(c) + '"' + (date > dayMax() ? ' disabled' : '') + '>' +
    '<span class="dl" aria-hidden="true">' + DAY_LETTER[dow(date)] + '</span><b>' + Number(date.slice(8)) + '</b><span class="dot ' + c + '"></span></button>';
}
// the week the strip is showing: the selected day's own week, until the strip is swiped
const stripShown = weeks => (state.stripWs && state.stripFor === state.selDate && weeks.includes(state.stripWs) ? state.stripWs : weekStart(state.selDate)); // a swiped-to week holds only while the selected day is the one it was swiped from
// the label over a week: its month, or both when it spans two ("Nov – Dec 2026", "Dec 2026 – Jan 2027")
function weekLabel(ws) {
  const a = ws, b = addDays(ws, 6); if (a.slice(0, 7) === b.slice(0, 7)) return monthLabel(a);
  const ma = MON[Number(a.slice(5, 7)) - 1], mb = MON[Number(b.slice(5, 7)) - 1];
  return a.slice(0, 4) === b.slice(0, 4) ? ma + ' – ' + mb + ' ' + a.slice(0, 4) : ma + ' ' + a.slice(0, 4) + ' – ' + mb + ' ' + b.slice(0, 4);
}
const weekMonth = ws => { const s = state.selDate; return s >= ws && s <= addDays(ws, 6) ? s : addDays(ws, 3); }; // the month a week belongs to: its Thursday's
function dayStripHTML(mode) {
  const pid = me(), t = todayIso(), weeks = stripWeeks(), shown = stripShown(weeks), m = weekLabel(shown);
  return '<div class="daynav"><button type="button" class="monthbtn" id="monthBtn" data-a="month-open" aria-haspopup="dialog" aria-label="' + m + '. Open the month"><b id="monthLabel">' + m + '</b><span class="dc" aria-hidden="true">▾</span></button>' +
    '<div class="datebar wstrip" id="dayStrip" role="group" aria-label="Days, a week at a time" data-mode="' + (mode || '') + '" tabindex="-1">' +
    weeks.map(ws => '<div class="wk" data-ws="' + ws + '">' + [0, 1, 2, 3, 4, 5, 6].map(i => dayPillHTML(pid, addDays(ws, i), mode, t)).join('') + '</div>').join('') + '</div></div>';
}
// After a redraw the strip is put back on the week it was showing, and listens for a swipe to another week.
let stripT = 0;
function stripPlace() {
  const el = $('#dayStrip'); if (!el) return;
  const weeks = stripWeeks(), page = el.querySelector('.wk[data-ws="' + stripShown(weeks) + '"]');
  if (page) el.scrollLeft = page.offsetLeft - el.offsetLeft;
  // Only a finger (or a wheel) moves the strip to another week. A scroll the page causes itself (a redraw, live mode
  // closing, the layout settling) is never read as one: that is how the strip ended up on Dec 7-13 after a save.
  const touched = () => { el.dataset.touch = String(Date.now()); };
  ['touchstart', 'pointerdown', 'wheel'].forEach(ev => el.addEventListener(ev, touched, { passive: true }));
  el.addEventListener('scroll', () => {
    clearTimeout(stripT);
    stripT = setTimeout(() => {
      const w = el.clientWidth; if (!el.isConnected || !w) return; // the page was redrawn since
      if (!(Date.now() - Number(el.dataset.touch || 0) < 3000)) { const want = el.querySelector('.wk[data-ws="' + stripShown(stripWeeks()) + '"]'); if (want && Math.abs(el.scrollLeft - (want.offsetLeft - el.offsetLeft)) > 2) el.scrollLeft = want.offsetLeft - el.offsetLeft; return; }
      const ws = stripWeeks()[Math.round(el.scrollLeft / w)]; if (!ws) return;
      state.stripWs = ws; state.stripFor = state.selDate; const lab = $('#monthLabel'); if (lab) lab.textContent = weekLabel(ws); tabbarChrome();
    }, 90);
  }, { passive: true });
}
// The slide of a day change: the content moves the way the finger did. Off: no motion (the stylesheet drops every animation).
function daySlide() {
  const dir = state.daySlide; state.daySlide = null; if (!dir) return;
  document.querySelectorAll('#main .daybody').forEach(el => { el.classList.remove('slide-l', 'slide-r'); void el.offsetWidth; el.classList.add(dir === 'l' ? 'slide-l' : 'slide-r'); });
}
function navAfterRender() { stripPlace(); daySlide(); }
// one day back or forward, from a swipe: left is the day before, right is the day after
function dayStep(d) {
  const to = addDays(state.selDate, d), lo = state.selDate < dayMin() ? state.selDate : dayMin();
  if (to < lo || to > dayMax()) { toast(to > dayMax() ? 'That is as far ahead as plans go.' : 'Older days are in the month view.', 2200); return; }
  pickDay(to, d < 0 ? 'l' : 'r');
}
ACT['day-today'] = () => { state.stripWs = null; if (state.selDate === todayIso()) { render(); return; } pickDay(todayIso()); };

/* --- the month view --- */
const ymOf = iso => iso.slice(0, 7);
const ymAdd = (ym, n) => { const y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1 + n, d = new Date(Date.UTC(y, m, 1)); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0'); };
const ymMin = () => ymAdd(ymOf(todayIso()), -24), ymMax = () => ymOf(dayMax());
OV.month = {
  html: o => {
    const pid = me(), t = todayIso(), first = o.ym + '-01', lead = (dow(first) + 6) % 7, days = new Date(Date.UTC(Number(o.ym.slice(0, 4)), Number(o.ym.slice(5, 7)), 0)).getUTCDate();
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<span></span>';
    for (let d = 1; d <= days; d++) cells += dayPillHTML(pid, o.ym + '-' + String(d).padStart(2, '0'), o.mode, t);
    return '<div class="ov monthsheet" role="dialog" aria-modal="true" aria-label="Pick a day" id="monthSheet">' +
      '<div class="ov-head"><button type="button" class="xbtn" id="monthPrev" data-a="month-nav" data-d="-1" aria-label="The month before"' + (o.ym <= ymMin() ? ' disabled' : '') + '>‹</button>' +
      '<h2 id="monthTitle" aria-live="polite">' + monthLabel(first) + '</h2>' +
      '<button type="button" class="xbtn" id="monthNext" data-a="month-nav" data-d="1" aria-label="The month after"' + (o.ym >= ymMax() ? ' disabled' : '') + '>›</button></div>' +
      '<div class="mgrid mhead" aria-hidden="true">' + [1, 2, 3, 4, 5, 6, 0].map(i => '<span>' + DAY_LETTER[i] + '</span>').join('') + '</div>' +
      '<div class="mgrid datebar" id="monthGrid" data-mode="' + (o.mode || '') + '">' + cells + '</div>' +
      '<div class="row between"><span class="tiny muted" id="monthKey"><span class="dot on cardio"></span> logged · <span class="dot plan"></span> planned</span>' +
      (state.selDate !== t || o.ym !== ymOf(t) ? '<button type="button" class="small" id="monthToday" data-a="day-today">Today</button>' : '') + '<button type="button" class="small" data-a="ov-close">Close</button></div></div>';
  },
  after: () => bind(ovRoot)
};
ACT['month-open'] = () => openOv({ type: 'month', ym: ymOf(weekMonth(stripShown(stripWeeks()))), mode: '' });
function monthNav(d) {
  const o = state.ov; if (!o || o.type !== 'month') return;
  const to = ymAdd(o.ym, d); if (to < ymMin() || to > ymMax()) return;
  o.ym = to; renderOv();
}
ACT['month-nav'] = el => { const d = Number(el.dataset.d), id = d < 0 ? '#monthPrev' : '#monthNext'; monthNav(d); const b = $(id); if (b && !b.disabled) b.focus({ preventScroll: true }); };

/* --- the tab bar --- */
// The glass bar's colors are worked out, not guessed: the accent is moved only as far as it needs to keep 4.5:1 against
// the bar with black or with white beneath it. These fills are the same numbers the stylesheet uses: GLASS is --glass (the
// Today pill, and the bar shrunk beside a live workout), BAR is the clearer tab bar (--bar-fill) and its bubble (--bub-fill).
const GLASS = { light: { fill: [255, 255, 255], a: 0.72 }, dark: { fill: [28, 28, 30], a: 0.8 } };
const BAR = { light: { a: 0.72, bub: [10, 14, 20], bubA: 0.06 }, dark: { a: 0.62, bub: [0, 0, 0], bubA: 0.42 } };
const gxLin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const gxLum = r => 0.2126 * gxLin(r[0]) + 0.7152 * gxLin(r[1]) + 0.0722 * gxLin(r[2]);
const gxOver = (top, a, under) => top.map((v, i) => v * a + under[i] * (1 - a));
const gxRatio = (a, b) => (Math.max(gxLum(a), gxLum(b)) + 0.05) / (Math.min(gxLum(a), gxLum(b)) + 0.05);
function gxHsl(h, s, l) {
  s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}
// the worst the glass can be for the active color: black, greys or white beneath the bubble on the bar, and beneath plain glass
const gxWorst = (ink, theme) => { const g = GLASS[theme], b = BAR[theme]; return Math.min.apply(null, [0, 64, 128, 192, 255].map(v => { const under = [v, v, v]; return Math.min(gxRatio(ink, gxOver(g.fill, g.a, under)), gxRatio(ink, gxOver(b.bub, b.bubA, gxOver(g.fill, b.a, under)))); })); };
function tabOn(h, s, l0, theme) {
  const step = theme === 'light' ? -1 : 1;
  for (let l = l0; l >= 3 && l <= 98; l += step) if (gxWorst(gxHsl(h, s, l), theme) >= 4.6) return l;
  return theme === 'light' ? 3 : 98;
}
function tabInk() {
  const v = skinVars(P(me()).skin), st = document.documentElement.style;
  st.setProperty('--tab-on-l', tabOn(v.ah, v.as, v.al, 'light') + '%'); st.setProperty('--tab-on-d', tabOn(v.ah, v.as, v.ald, 'dark') + '%');
}
// where the blur is not there to carry it, the bar is a solid card
const glassOk = () => !!(window.CSS && CSS.supports && (CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)'))) && !(window.matchMedia && matchMedia('(prefers-reduced-transparency: reduce)').matches);
function glassCheck() { document.documentElement.classList.toggle('noglass', !glassOk()); }
const TOP_TABS = ['train', 'coach', 'compete', 'me']; // version 43: four tabs, Fuel is gone
const topTab = tab => (['train', 'program', 'history'].includes(tab) ? 'train' : tab);
function tabbarChrome() {
  const nav = $('#tabs'), top = topTab(state.tab), t = todayIso(), pill = $('#todayPill');
  nav.style.setProperty('--i', Math.max(0, TOP_TABS.indexOf(top)));
  nav.querySelectorAll('a').forEach(a => { const on = a.dataset.tab === top; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (pill) pill.hidden = !(state.tab === 'train' && (state.selDate !== t || (state.stripWs && state.stripFor === state.selDate && state.stripWs !== weekStart(t)))); // also while another week is showing
  const dot = $('#coachDot'); if (dot) dot.hidden = !(state.coachDot && top !== 'coach'); // only for a reply to something asked
  if (TOP_TABS.includes(state.tab)) state.lastSub = state.lastSub || {};
  if (top === 'train') state.lastTrain = state.tab; // Train comes back to the section it was on
}
// Tapping a tab: the tab you are on scrolls back to the top; Train comes back to Log, Program or History, whichever it was on.
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('#tabs a[data-tab]'); if (!a) return;
  const tab = a.dataset.tab, top = topTab(state.tab), nav = $('#tabs');
  if (nav && nav.classList.contains('mini')) { // version 33: a tap opens the shrunk bar; a tab you can see still switches on this first tap
    nav.classList.remove('mini'); barHush();
    if (tab === top) { e.preventDefault(); return; } // beside the live pill only this tab shows, so the tap just opens the bar
  }
  if (motionOf() === 'full') { a.classList.remove('bounce'); nav.classList.remove('hop'); void a.offsetWidth; a.classList.add('bounce'); if (tab !== top) nav.classList.add('hop'); } // one small bounce (Full only)
  if (tab === top) { e.preventDefault(); if (state.tab !== tab && tab === 'train') { location.hash = 'train'; return; } window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' }); return; }
  if (tab === 'train' && state.lastTrain && state.lastTrain !== 'train') { e.preventDefault(); location.hash = state.lastTrain; }
});
/* --- the glass bubble under a finger: hold the bar or slide along it, and the bubble rises, follows, and lands on a tab --- */
// A quick tap never gets here: it stays an ordinary click (above). A slide, or a hold of 140 ms, lifts the bubble; letting go
// opens the tab it is over. While it moves, --bx (px) stands in for the bar's usual --i, on a small spring, so it trails the
// finger and settles. Subtle: no stretch and no overshoot. Off: it sits exactly under the finger and nothing grows.
const tb = { id: null, up: false, raf: 0, ate: 0 };
const tbCell = () => $('#tabs .tb-bub').offsetWidth; // 0 while the bar is shrunk to one tab beside a live workout
function tbCopy(nav) { // the tabs as the lens shows them; only there while it is moving
  const bub = nav.querySelector('.tb-bub'); if (bub.firstChild) return;
  const cells = '<div class="tb-copy">' + Array.from(nav.querySelectorAll('a')).map(a => '<div>' + a.querySelector('svg').outerHTML + '<span>' + esc(a.querySelector('span').textContent) + '</span></div>').join('') + '</div>';
  bub.innerHTML = '<div class="tb-lens">' + cells + '<div class="tb-edge">' + cells + '</div></div>';
}
function tbDraw() {
  const nav = $('#tabs'), full = motionOf() === 'full', sq = full ? Math.min(0.16, Math.abs(tb.v) / 9000) : 0, h = tb.h;
  nav.style.setProperty('--bx', tb.x.toFixed(2) + 'px'); nav.style.setProperty('--up', tb.rise.toFixed(3)); nav.style.setProperty('--sq', sq.toFixed(3));
  nav.classList.toggle('risen', tb.up && !reducedMotion());
  // cut the lens's shape out of the bar's own tabs
  const rw = tb.w * (1 + 0.24 * tb.rise + sq) / 2, rh = h * (1 + 0.3 * tb.rise - 0.6 * sq) / 2, r = Math.min(rw, rh);
  nav.querySelectorAll('a').forEach((a, i) => {
    const c = tb.x + tb.w / 2 - i * tb.w, l = (c - rw).toFixed(1), rr = (c + rw).toFixed(1), t = (h / 2 - rh).toFixed(1), b = (h / 2 + rh).toFixed(1), q = r.toFixed(1);
    a.style.clipPath = Number(rr) < 0 || Number(l) > tb.w ? '' : 'path(evenodd, "M-9 -30H' + (tb.w + 9).toFixed(1) + 'V' + (h + 30) + 'H-9Z M' + (Number(l) + r).toFixed(1) + ' ' + t + 'H' + (Number(rr) - r).toFixed(1) + 'A' + q + ' ' + q + ' 0 0 1 ' + (Number(rr) - r).toFixed(1) + ' ' + b + 'H' + (Number(l) + r).toFixed(1) + 'A' + q + ' ' + q + ' 0 0 1 ' + (Number(l) + r).toFixed(1) + ' ' + t + 'Z")';
  });
}
function tbDone() {
  const nav = $('#tabs'); cancelAnimationFrame(tb.raf); tb.raf = 0; nav.classList.remove('slide', 'risen'); nav.querySelector('.tb-bub').textContent = '';
  ['--bx', '--up', '--sq'].forEach(k => nav.style.removeProperty(k));
  nav.querySelectorAll('a').forEach(a => { a.style.removeProperty('clip-path'); if (!a.getAttribute('style')) a.removeAttribute('style'); });
}
function tbStep(now) {
  const dt = Math.min(0.032, Math.max(0.001, (now - tb.t) / 1000)), full = motionOf() === 'full', k = tb.up ? 900 : 420, c = 2 * Math.sqrt(k) * (full ? (tb.up ? 0.85 : 0.68) : 1); tb.t = now;
  for (let i = 0; i < 4; i++) { tb.v += (k * (tb.to - tb.x) - c * tb.v) * dt / 4; tb.x += tb.v * dt / 4; } // four small steps: steady even when a frame is late
  tb.rise += ((tb.up ? 1 : 0) - tb.rise) * (1 - Math.exp(-dt * (tb.up ? 18 : 11)));
  if (!tb.up && Math.abs(tb.to - tb.x) < 0.3 && Math.abs(tb.v) < 8 && tb.rise < 0.01) { tbDone(); return; }
  tbDraw(); tb.raf = requestAnimationFrame(tbStep);
}
function tbAim(x) { // the bubble's middle goes under the finger; past either end it gives only a little
  const max = tb.w * (TOP_TABS.length - 1), raw = x - tb.left - tb.w / 2;
  tb.to = raw < 0 ? Math.max(-5, raw * 0.12) : raw > max ? max + Math.min(5, (raw - max) * 0.12) : raw;
  if (reducedMotion()) { tb.x = tb.to; tb.v = 0; tb.rise = 0; tbDraw(); }
}
function tbLift() {
  const nav = $('#tabs'), on = Math.max(0, TOP_TABS.indexOf(topTab(state.tab)));
  if (!tbCell()) { tbDrop(); return; }
  if (nav.classList.contains('mini')) { nav.classList.remove('mini'); barHush(); }
  clearTimeout(tb.hold);
  if (!tb.raf) { // measured at rest; caught again while it was still settling, it carries on from where it is
    const r = nav.querySelector('a').getBoundingClientRect(); tb.w = r.width; tb.h = 54; tb.left = r.left; tb.x = on * tb.w; tb.v = 0; tb.rise = 0;
  }
  tb.up = true; tbCopy(nav); nav.classList.remove('hop'); nav.classList.add('slide'); tbAim(tb.px); tbDraw();
  if (!reducedMotion() && !tb.raf) { tb.t = performance.now(); tb.raf = requestAnimationFrame(tbStep); }
}
function tbDrop() { clearTimeout(tb.hold); tb.id = null; tb.up = false; }
function tbEnd(e, cancelled) {
  if (tb.id === null || e.pointerId !== tb.id) return;
  const up = tb.up, moved = tb.moved; tbDrop(); if (!up) return; // a quick tap: the click does the work
  const cur = Math.max(0, TOP_TABS.indexOf(topTab(state.tab))), i = cancelled ? cur : Math.max(0, Math.min(TOP_TABS.length - 1, Math.round(tb.to / tb.w))), tab = TOP_TABS[i];
  tb.ate = Date.now(); tb.to = i * tb.w; $('#tabs').style.setProperty('--i', i);
  if (reducedMotion()) tbDone();
  if (cancelled) return;
  if (i !== cur) location.hash = tab === 'train' && state.lastTrain ? state.lastTrain : tab;
  else if (!moved) window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' }); // a slow press on the tab you are on is still a tap
}
document.addEventListener('pointerdown', e => {
  if (!(e.target.closest && e.target.closest('#tabs'))) return;
  if (tb.id !== null || !e.isPrimary || e.button) return;
  tb.id = e.pointerId; tb.up = false; tb.moved = false; tb.ate = 0; tb.x0 = tb.px = e.clientX; tb.hold = setTimeout(tbLift, 140);
});
document.addEventListener('pointermove', e => {
  if (tb.id === null || e.pointerId !== tb.id) return;
  tb.px = e.clientX; if (Math.abs(e.clientX - tb.x0) > 8) { tb.moved = true; if (!tb.up) tbLift(); }
  if (tb.up) tbAim(e.clientX);
});
document.addEventListener('pointerup', e => tbEnd(e, false));
document.addEventListener('pointercancel', e => tbEnd(e, true));
document.addEventListener('dragstart', e => { if (e.target.closest && e.target.closest('#tabs')) e.preventDefault(); }); // a mouse drags the bubble, not the link
document.addEventListener('contextmenu', e => { if (tb.up && e.target.closest && e.target.closest('#tabs')) e.preventDefault(); });
document.addEventListener('click', e => { // the click that can follow a slide opens nothing
  if (e.target.closest && e.target.closest('#tabs') && Date.now() - tb.ate < 400) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
// Version 33, like iOS: scrolling down shrinks the bar to its icons (and the live workout pill with it) and it stays
// small when the scrolling stops. Only a scroll up, the top of the page, or a tap on the bar brings it back.
let barY = 0, barQuiet = 0, barOwnY = null;
const barHush = () => { barQuiet = Date.now() + 150; barOwnY = null; queueMicrotask(() => { barOwnY = Math.round(window.scrollY); }); }; // the app's own scroll (a tab's saved place, the newest chat message) never shrinks it: the next scroll event, within 150 ms
// Version 43 (V43-10): or the next scroll event that lands where the app put the page, however late it comes. The place is
// read once the app's scroll has run (it follows barHush in the same task); a phone still busy drawing a long tab took
// longer than 150 ms to send the event, and the bar shrank on its own when a tab opened at its saved place.
window.addEventListener('scroll', () => {
  const nav = $('#tabs'); if (!nav) return;
  const y = Math.min(window.scrollY, Math.max(0, document.documentElement.scrollHeight - window.innerHeight)); // the bounce past the end is not a scroll up
  if (reducedMotion() || tabPos() === 'top') { nav.classList.remove('mini'); barY = y; return; }
  const own = Date.now() <= barQuiet || (barOwnY !== null && Math.abs(Math.round(window.scrollY) - barOwnY) <= 2); barQuiet = 0; barOwnY = null;
  if (y <= 24 || y < barY - 1) nav.classList.remove('mini'); else if (y > barY + 4 && !own) nav.classList.add('mini');
  barY = y;
}, { passive: true });
// each tab keeps its own place on the page
const tabScroll = {};

/* --- touch: swipe a sheet down to close it (version 45: How to and Change in the live workout too), swipe the day sideways, swipe the month view --- */
function addGrab(root) { const sh = root.querySelector('.ov'); if (sh && !sh.querySelector(':scope > .grab')) sh.insertAdjacentHTML('afterbegin', '<div class="grab" aria-hidden="true"></div>'); }
const gest = { cur: null };
function atScrollTop(el, sheet) { // nothing under the finger is scrolled, and neither is the sheet's own scrolling part (the lift sheet's body, with its head and foot outside it)
  for (let n = el; n && n.nodeType === 1; n = n.parentNode) { if (n.scrollTop > 0) return false; if (n === sheet) break; }
  return !Array.from(sheet.querySelectorAll('[data-scroll]')).some(s => s.scrollTop > 0);
}
// The coach chat sheet: a touch on its handle or title bar (anything above the messages) can always pull it down, wherever
// the chat is scrolled (CS1). A touch on the messages goes by atScrollTop, at the moment the finger lands.
function chatSheetHead(sheet, y) { const l = sheet.id === 'chatSheet' && sheet.querySelector('#chatList'); return !!l && y < l.getBoundingClientRect().top; }
const sheetLocked = root => { if (root.id === 'gd' || root.classList.contains('wm-sheet')) return false; const o = state.ov, def = o && OV[o.type]; return !def || !!(def.locked && def.locked(o)); };
function sheetBack(sh) { if (!sh) return; sh.style.transition = reducedMotion() ? '' : 'transform .18s ease-out'; sh.style.transform = ''; setTimeout(() => { sh.style.transition = ''; }, 200); }
document.addEventListener('touchstart', e => {
  gest.cur = null; if (e.touches.length !== 1) return;
  const t = e.touches[0], el = e.target, sheet = el.closest && el.closest('#ov .ov, #gd .ov, #wm .wm-sheetin'), g = { x: t.clientX, y: t.clientY, t0: Date.now(), kind: '', dx: 0, dy: 0 };
  if (sheet) {
    const root = sheet.parentNode; if (root.classList.contains('center') || sheetLocked(root)) return;
    if (el.closest('input[type=range], textarea, select, [data-nodrag], [data-pvdrag], .pvgrip')) return; // version 36: a drag grip never starts a sheet swipe
    g.sheet = sheet; g.root = root; g.top = chatSheetHead(sheet, t.clientY) || atScrollTop(el, sheet); g.h = sheet.offsetHeight; g.kind = 'sheet?'; g.month = root.id === 'ov' && !!state.ov && state.ov.type === 'month';
    if (root.classList.contains('push')) { if (t.clientX > 28) return; g.kind = 'edge?'; g.w = sheet.offsetWidth; } // a drill-in page: a swipe from the left edge goes back
  } else {
    const hb = el.closest && el.closest('details.hi[open] > .hbody');
    if (hb && t.clientX <= 28 && !state.ov) { g.kind = 'edge?'; g.sheet = hb; g.w = hb.offsetWidth; g.hist = hb.parentNode; gest.cur = g; return; }
    if (state.ov || state.guide || wmFull() || state.tab !== 'train') return; // never while a sheet or live mode is open
    if (!el.closest || !el.closest('[data-swipe]') || el.closest('.wstrip, input, textarea, select, [data-noswipe], .swwrap, ' + SWIPE_ROWS)) return; // a logged row swipes for Edit and Delete instead
    const a = document.activeElement; if (a && a.matches && a.matches('input, textarea, select')) return; // nor while a field has the cursor
    g.kind = 'day?';
  }
  gest.cur = g;
}, { passive: true });
document.addEventListener('touchmove', e => {
  const g = gest.cur; if (!g || !e.touches.length) return;
  const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y, ax = Math.abs(dx), ay = Math.abs(dy);
  if (g.kind === 'sheet?') {
    if (ax < 8 && ay < 8) return;
    if (g.month && ax > ay * 1.5) g.kind = 'month';
    else if (dy > 0 && ay > ax && g.top) g.kind = 'sheet';
    else { gest.cur = null; return; }
  }
  if (g.kind === 'edge?') { if (ax < 8 && ay < 8) return; if (dx > 0 && ax > ay) g.kind = 'edge'; else { gest.cur = null; return; } }
  if (g.kind === 'edge') { if (e.cancelable) e.preventDefault(); g.dx = dx; if (!reducedMotion() && document.contains(g.sheet)) { g.sheet.style.transition = ''; g.sheet.style.transform = 'translateX(' + Math.max(0, dx) + 'px)'; } return; }
  if (g.kind === 'day?') {
    if (ax < 10 && ay < 10) return;
    if (ax > ay * 1.5) g.kind = 'day'; else { gest.cur = null; return; } // a mostly vertical move is a scroll
  }
  g.dx = dx; g.dy = dy; (g.tr = g.tr || []).push([Date.now(), t.clientY]); if (g.tr.length > 6) g.tr.shift(); // the last few samples: how fast the finger is moving at the end
  if (g.kind === 'sheet') {
    if (e.cancelable) e.preventDefault();
    if (!reducedMotion() && document.contains(g.sheet)) { g.sheet.style.transition = ''; g.sheet.style.transform = 'translateY(' + Math.max(0, dy) + 'px)'; }
  }
}, { passive: false });
document.addEventListener('touchend', () => {
  const g = gest.cur; gest.cur = null; if (!g) return;
  if (g.kind === 'sheet') {
    const tr = (g.tr || []).filter(x => x[0] >= Date.now() - 140), v = tr.length > 1 && tr[tr.length - 1][0] > tr[0][0] ? (tr[tr.length - 1][1] - tr[0][1]) / (tr[tr.length - 1][0] - tr[0][0]) : 0, far = g.dy > g.h * 0.25, flick = g.dy > 40 && v > 0.45; // past a quarter of its height, or a quick flick
    if (!document.contains(g.sheet)) return;
    if ((far || flick) && !sheetLocked(g.root)) { g.sheet.style.transform = ''; if (g.root.id === 'gd') guideClose(); else if (g.root.classList.contains('wm-sheet')) ACT['wm-sheetx'](); else closeOv(); } // the same close as a tap outside: the lift sheet keeps its draft
    else sheetBack(g.sheet);
  } else if (g.kind === 'edge') {
    if (!document.contains(g.sheet)) return;
    if (g.dx > Math.min(110, g.w * 0.3)) { g.sheet.style.transform = ''; if (g.hist) g.hist.open = false; else ACT['ov-back'](); } else sheetBack(g.sheet);
  } else if (g.kind === 'day') { if (Math.abs(g.dx) >= 56) dayStep(g.dx < 0 ? -1 : 1); }
  else if (g.kind === 'month') { if (Math.abs(g.dx) >= 56) monthNav(g.dx < 0 ? 1 : -1); }
});
document.addEventListener('touchcancel', () => { const g = gest.cur; gest.cur = null; if (g && (g.kind === 'sheet' || g.kind === 'edge')) sheetBack(g.sheet); });
