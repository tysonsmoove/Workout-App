/* ---------- Version 21: sleep ---------- */
// One entry per person per morning at profiles/<pid>/sleep/<date>, where the date is the morning the person woke up:
//   { v, date, bed: 'HH:MM' | null, wake: 'HH:MM' | null, mins, hours, feel: 'rough' | 'ok' | 'rested' | null, src: 'manual' | 'health', at }
// Sleep is private: it is drawn only for the person it belongs to, never on Compete, and nothing in the score reads it.
const SLEEP_FEEL = [['rough', icon('rough'), 'Rough'], ['ok', icon('okay'), 'OK'], ['rested', icon('good'), 'Rested']];
const SLEEP_SHORT = 360; // under 6 hours: the check-in steps down from the full lift
const sleepOn = (pid, date) => { const s = state.data[pid].sleep[date]; return s && typeof s === 'object' && isNum(s.mins) && s.mins > 0 && s.mins <= 960 ? s : null; };
const sleepGoal = pid => { const g = Number(P(pid).sleepGoal); return g >= 4 && g <= 12 ? g : 7.5; };
const hmText = mins => { const m = Math.round(mins), h = Math.floor(m / 60); return h + ' h' + (m % 60 ? ' ' + (m % 60) + ' m' : ''); };
const hmValid = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const hmMin = s => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
const hmOf = m => { const v = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0'); };
const clock12 = s => { const m = hmMin(s), h = Math.floor(m / 60); return ((h + 11) % 12 + 1) + ':' + String(m % 60).padStart(2, '0') + (h < 12 ? ' am' : ' pm'); };
const clockShort = s => clock12(s).replace(/ (am|pm)$/, '');
const sleepSpan = (bed, wake) => ((hmMin(wake) - hmMin(bed)) % 1440 + 1440) % 1440; // minutes from bedtime to waking, across midnight
const feelWord = f => { const x = SLEEP_FEEL.find(c => c[0] === f); return x ? x[2] : ''; };
const sleepText = s => hmText(s.mins) + (feelWord(s.feel) ? ' · ' + feelWord(s.feel) : '');
// the times the steppers start from: the last night logged by hand, else lights out for the goal before the usual wake-up
function sleepUsual(pid) {
  const all = state.data[pid].sleep, d = Object.keys(all).sort().reverse().find(k => all[k] && all[k].src !== 'health' && hmValid(all[k].bed) && hmValid(all[k].wake));
  if (d) return { bed: all[d].bed, wake: all[d].wake };
  const wake = P(pid).plan === 'program' ? '06:00' : '06:30';
  return { bed: hmOf(hmMin(wake) - sleepGoal(pid) * 60), wake };
}
const lightsOut = pid => hmOf(hmMin(P(pid).plan === 'program' ? '06:00' : '06:30') - sleepGoal(pid) * 60);
const goalText = pid => { const g = sleepGoal(pid); return (Math.round(g * 100) / 100) + ' h'; };
// the form being filled in (in memory only): what was typed for this person and night, else the saved entry, else the usual times
function sleepForm(pid, date) {
  const f = state.sleepForm; if (f && f.pid === pid && f.date === date) return f;
  const s = sleepOn(pid, date), u = sleepUsual(pid);
  return { pid, date, bed: s && hmValid(s.bed) ? s.bed : u.bed, wake: s && hmValid(s.wake) ? s.wake : u.wake, feel: s ? s.feel || null : null };
}
function sleepFieldsHTML(pid, date, exact) { // exact: in the sheet the two times can also be typed to the minute
  const f = sleepForm(pid, date), mins = sleepSpan(f.bed, f.wake), ok = mins > 0 && mins <= 960;
  const step = (k, label, v) => '<div class="stepper" role="group" aria-label="' + label + '">' +
    '<button type="button" data-a="sleep-step" data-f="' + k + '" data-d="-15" aria-label="' + label + ', 15 minutes earlier">−</button>' + (exact ? '<label class="stv"><span class="tiny muted">' + (k === 'bed' ? 'Bed' : 'Up') + '</span><input type="time" class="num" id="sx' + (k === 'bed' ? 'Bed' : 'Wake') + '" data-ovf="' + k + '" value="' + v + '" aria-label="' + label + '"></label>'
      : '<button type="button" class="stv" data-a="sleep-open" data-day="' + date + '" data-keep="1" aria-label="' + label + ' ' + clock12(v) + '. Set the exact time"><span class="tiny muted">' + (k === 'bed' ? 'Bed' : 'Up') + '</span><b class="num" id="sleep' + (k === 'bed' ? 'Bed' : 'Wake') + '">' + clock12(v) + '</b></button>') +
    '<button type="button" data-a="sleep-step" data-f="' + k + '" data-d="15" aria-label="' + label + ', 15 minutes later">+</button></div>';
  return '<div class="steppers">' + step('bed', 'Bedtime', f.bed) + step('wake', 'Wake time', f.wake) + '</div>' +
    '<div class="row sleepfoot"><div class="chips sleepfeel" role="group" aria-label="How it felt">' + SLEEP_FEEL.map(c => '<button type="button" data-a="sleep-feel" data-v="' + c[0] + '" class="' + (f.feel === c[0] ? 'on' : '') + '" aria-pressed="' + (f.feel === c[0]) + '">' + c[2] + '</button>').join('') + '</div>' +
    '<button type="button" class="small on" id="' + (exact ? 'sxSave' : 'sleepSave') + '" data-a="sleep-save" data-day="' + date + '"' + (ok ? '' : ' disabled') + '>Save <span class="num" id="' + (exact ? 'sxTotal' : 'sleepTotal') + '">' + (ok ? hmText(mins) : '') + '</span></button></div>';
}
// On the Today card: the question until noon, one line once it is saved, a quiet way in on any other day.
function sleepCardHTML(pid, date) {
  if (date > todayIso()) return '';
  const s = sleepOn(pid, date);
  if (s) return '<button type="button" class="sleepline" id="sleepLine" data-a="sleep-open" data-day="' + date + '" aria-label="Sleep: ' + esc(sleepText(s)) + '. Edit"><span aria-hidden="true">' + icon('sleep') + '</span> <b>' + esc(sleepText(s)) + '</b>' + (s.src === 'health' ? ' <span class="chip">Health</span>' : '') + '<span class="tr-c" aria-hidden="true">›</span></button>';
  if (date === todayIso() && hourNow() < 12) return '<div class="sleepask stack" id="sleepAsk"><h3>How\'d you sleep?</h3>' + sleepFieldsHTML(pid, date) + '</div>';
  return '';
}
const sleepAddHTML = (pid, date) => (date <= todayIso() && !sleepOn(pid, date) && !(date === todayIso() && hourNow() < 12) ? '<button type="button" class="quiet" id="sleepAdd" data-a="sleep-open" data-day="' + date + '">Add ' + (date === todayIso() ? 'last night\'s' : 'that night\'s') + ' sleep</button>' : '');
OV.sleep = {
  html: o => { const pid = me(), s = sleepOn(pid, o.date);
    return '<div class="ov" role="dialog" aria-modal="true" aria-label="Sleep" id="sleepSheet">' + ovHead(icon('sleep') + ' Sleep', 'The night before ' + esc(o.date === todayIso() ? 'today' : nice(o.date)) + ' · goal ' + goalText(pid)) + sleepFieldsHTML(pid, o.date, true) +
      (s && s.src === 'health' ? '<p class="tiny muted">From Apple Health: ' + hmText(s.mins) + ' asleep. Saving here replaces it with these times.</p>' : '') +
      (s ? '<div class="row"><button type="button" class="small danger" id="sleepDel" data-a="sleep-del" data-day="' + o.date + '">Remove</button></div>' : '') + '</div>'; }
};
ACT['sleep-open'] = el => { const date = el.dataset.day; if (!validIso(date) || date > todayIso()) return; if (!el.dataset.keep) state.sleepForm = null; openOv({ type: 'sleep', date }); }; // from the card's own times, what was set there is kept
function sleepTyped(k, v) { // a time typed to the minute in the sheet: the total and Save follow without a redraw
  const o = state.ov; if (!o || o.type !== 'sleep' || !hmValid(v)) return;
  const f = Object.assign({}, sleepForm(me(), o.date)); f[k] = v; state.sleepForm = f;
  const mins = sleepSpan(f.bed, f.wake), ok = mins > 0 && mins <= 960, t = $('#sxTotal'), b = $('#sxSave'); const tt = ok ? hmText(mins) : ''; if (t && t.textContent !== tt) t.textContent = tt; if (b) b.disabled = !ok; // version 42: unchanged text is left alone (see refreshCilog)
}
const sleepDate = () => (state.ov && state.ov.type === 'sleep' ? state.ov.date : state.selDate);
function sleepRedraw(sel) { if (state.ov && state.ov.type === 'sleep') { renderOv(); const b = sel && $('#ov ' + sel); if (b) b.focus({ preventScroll: true }); } else render(sel); }
ACT['sleep-step'] = el => {
  const pid = me(), f = Object.assign({}, sleepForm(pid, sleepDate())), k = el.dataset.f === 'wake' ? 'wake' : 'bed', d = Number(el.dataset.d) < 0 ? -15 : 15;
  f[k] = hmOf(hmMin(f[k]) + d); state.sleepForm = f;
  sleepRedraw('[data-a="sleep-step"][data-f="' + k + '"][data-d="' + d + '"]');
};
ACT['sleep-feel'] = el => {
  const pid = me(), f = Object.assign({}, sleepForm(pid, sleepDate())), v = el.dataset.v; if (!feelWord(v)) return;
  f.feel = f.feel === v ? null : v; state.sleepForm = f;
  sleepRedraw('[data-a="sleep-feel"][data-v="' + v + '"]');
};
ACT['sleep-save'] = async el => {
  const pid = me(), date = el.dataset.day; if (!validIso(date) || date > todayIso()) return;
  const f = sleepForm(pid, date), mins = sleepSpan(f.bed, f.wake); if (!(mins > 0 && mins <= 960)) { toast('Check the two times: that is more than 16 hours.'); return; }
  const before = scoreSnapshot(), doc = { v: 1, date, bed: f.bed, wake: f.wake, mins, hours: Math.round(mins / 60 * 100) / 100, feel: f.feel || null, src: 'manual', at: new Date().toISOString() };
  if (!(await write(PATH.sleep(pid, date), doc))) return;
  state.sleepForm = null; if (state.ov && state.ov.type === 'sleep') closeOv();
  render('#sleepLine'); celebrate('Sleep saved: ' + sleepText(doc) + '.', { ms: 2200, before });
};
ACT['sleep-del'] = async el => {
  const pid = me(), date = el.dataset.day; if (!sleepOn(pid, date)) return;
  if (!(await write(PATH.sleep(pid, date), null))) return;
  state.sleepForm = null; closeOv(); settle(); render(); toast('Sleep removed for ' + hkWhen(date) + '.');
};
// The check-in listens: after a night under 6 hours the full lift steps down to Express (pick-your-own: to easy and short).
// It is only where the check-in starts; every choice can still be tapped.
function sleepNudge(pid, date, r) {
  const s = sleepOn(pid, date); if (!s || s.mins >= SLEEP_SHORT) return r;
  const said = 'Slept ' + hmText(s.mins);
  if (P(pid).plan === 'program') return r.choice === 'strong' ? { choice: 'short', why: said + '. Express today, about 25 min.', sleep: true } : Object.assign({}, r, { why: said + '. ' + r.why, sleep: true });
  return r.choice === 'good' ? { choice: 'low', why: said + '. Keep it easy and short.', sleep: true } : Object.assign({}, r, { why: said + '. ' + r.why, sleep: true });
}
// History: the night before that day, in one row
const sleepRowHTML = (pid, date) => { const s = sleepOn(pid, date); return s ? '<p class="tiny hsleep" data-hsleep="' + date + '"><span aria-hidden="true">' + icon('sleep') + '</span> Slept ' + esc(sleepText(s)) + (hmValid(s.bed) && hmValid(s.wake) ? ' <span class="muted">· ' + clock12(s.bed) + ' to ' + clock12(s.wake) + '</span>' : s.src === 'health' ? ' <span class="muted">· from Apple Health</span>' : '') + '</p>' : ''; };
// Patterns: the last two weeks in one line, and, with 4 weeks of nights, one thing the logs support.
function sleepPatterns(pid) {
  return cached('sleeppat:' + pid, () => {
    const t = todayIso(), all = state.data[pid].sleep, days = Object.keys(all).filter(d => validIso(d) && d <= t && sleepOn(pid, d)).sort(), out = [], goal = sleepGoal(pid) * 60;
    const two = days.filter(d => d > addDays(t, -14));
    if (two.length >= 3) { const avg = sum(two, d => all[d].mins) / two.length, met = two.filter(d => all[d].mins >= goal).length;
      out.push({ id: 'sleep2w', text: 'Sleep, last 2 weeks: ' + hmText(avg) + ' a night over ' + two.length + ' nights logged. Goal of ' + goalText(pid) + ' met ' + met + ' time' + (met === 1 ? '' : 's') + '.' }); }
    if (days.length >= 20 && toUTC(t) - toUTC(days[0]) >= 27 * 86400000) { // 4 weeks of nights: does a longer night go with a lift (or an active day)?
      const program = P(pid).plan === 'program', did = d => { const rec = state.data[pid].sessions[d]; return program ? !!(rec && normalize(rec).kind === 'strength') : dayInfo(pid, d).active; };
      const past = days.filter(d => d < t), long = past.filter(d => all[d].mins >= 420), short = past.filter(d => all[d].mins < 420);
      if (long.length >= 5 && short.length >= 5) {
        const a = long.filter(did).length, b = short.filter(did).length, ra = a / long.length, rb = b / short.length, what = program ? 'lift' : 'are active';
        if (ra - rb >= 0.2) out.push({ id: 'sleepfx', text: 'You ' + what + ' more after 7+ hours: ' + a + ' of ' + long.length + ' mornings, against ' + b + ' of ' + short.length + ' after less.' });
        else if (rb - ra >= 0.2) out.push({ id: 'sleepfx', text: 'You ' + what + ' as often after a short night: ' + b + ' of ' + short.length + ' mornings under 7 hours, against ' + a + ' of ' + long.length + ' after more.' });
      }
    }
    return out;
  });
}
// the Well Rested badge: the sleep goal on 5 nights of one week (Monday to Sunday mornings)
function restedWeek(pid) {
  const all = state.data[pid].sleep, goal = sleepGoal(pid) * 60, by = {};
  Object.keys(all).forEach(d => { if (validIso(d) && sleepOn(pid, d) && all[d].mins >= goal) { const ws = weekStart(d); by[ws] = (by[ws] || 0) + 1; } });
  return Object.keys(by).some(ws => by[ws] >= 5);
}
/* --- Me: the sleep goal --- */
function sleepGoalHTML(pid) {
  const g = sleepGoal(pid), wake = P(pid).plan === 'program' ? '06:00' : '06:30';
  return '<section class="card stack" id="sleepCard"><div class="row between"><h3>Sleep goal</h3><div class="stepper" role="group" aria-label="Sleep goal"><button type="button" data-a="sleepgoal" data-d="-0.25" aria-label="A quarter hour less"' + (g <= 4 ? ' disabled' : '') + '>−</button><b class="num" id="sleepGoalVal">' + goalText(pid) + '</b><button type="button" data-a="sleepgoal" data-d="0.25" aria-label="A quarter hour more"' + (g >= 12 ? ' disabled' : '') + '>+</button></div></div>' +
    '<p class="tiny muted" id="sleepGoalHint">Lights out ' + clockShort(lightsOut(pid)) + ', up ' + clockShort(wake) + ' = ' + goalText(pid) + '. Sleep is yours alone: it never shows for ' + esc(P(otherPid(pid)).name) + ' and never changes points.</p></section>';
}
ACT.sleepgoal = async el => {
  const pid = me(), d = Number(el.dataset.d) < 0 ? -0.25 : 0.25, g = Math.max(4, Math.min(12, Math.round((sleepGoal(pid) + d) * 4) / 4));
  if (await saveProfile(pid, { sleepGoal: g })) { settle(); render('[data-a="sleepgoal"][data-d="' + d + '"]'); }
};
