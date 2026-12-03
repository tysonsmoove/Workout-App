/* ---------- Version 29: morning hello, nutrition for the coach, memory catch-up, rest-end sound ---------- */

/* --- the morning hello ---
   The first time someone opens their own Coach chat each day, today's chat starts with a short coach message made by
   rules (no call to Claude): today's plan and the time of day, last night's sleep if logged, this week's counts, and one
   tip from their memory notes when one fits. It is only drawn: it is saved to the chat when they reply, as part of that
   send, so opening Coach still writes nothing. Made once per person per day and kept on this phone until midnight. */
state.hello = {};
const helloHour = () => Number(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23' }).format(new Date())) % 24;
const HURT_RE = /\b(sore|ache|aches|aching|pain|painful|hurt|hurts|injur\w*|tweak\w*|strain\w*|sprain\w*|tender)\b/i;
function helloTip(pid) {
  const notes = memNewest(memNotes(pid)); if (!notes.length) return '';
  const day = DOW_LONG[dow(todayIso())], pin = coachPinText(pid);
  const onDay = notes.find(n => new RegExp('\\b' + day + 's?\\b', 'i').test(n.text)); if (onDay) return 'You told me: ' + onDay.text.replace(/\.?$/, '.');
  const hurt = pin.start && notes.find(n => HURT_RE.test(n.text)); if (hurt) return 'Go easy where it counts: ' + hurt.text.replace(/\.?$/, '.');
  return '';
}
function helloText(pid) {
  const h = helloHour(), part = h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening', t = todayIso(), out = ['Good ' + part + ', ' + P(pid).name + '.'];
  const pin = coachPinText(pid), p = planFor(pid, t);
  out.push(pin.text === 'Done for today' ? 'You\'re done for today. Nice work.' : 'Today: ' + pin.text + (p && typeof p.when === 'string' && Object.prototype.hasOwnProperty.call(WHEN, p.when) ? ', planned for the ' + WHEN[p.when] : '') + '.');
  const s = sleepOn(pid, t); if (s) out.push('You slept ' + hmText(s.mins) + ' last night.');
  const ws = weekStart(t), sc = weekScore(pid, ws), g = weekGoals(pid, ws), o = otherPid(pid), so = weekScore(o, ws);
  out.push('This week: ' + (P(pid).plan === 'program' ? sc.lifts + ' of ' + g.liftGoal + ' lift days, ' : '') + sc.active + ' of ' + g.goal + ' active days. Score ' + sc.total + ' to ' + P(o).name + '\'s ' + so.total + '.');
  const tip = helloTip(pid); if (tip) out.push(tip);
  return out.join(' ');
}
function helloFor(who) {
  if (who === 'team' || who !== me() || chatOff() || lockShowing()) return null;
  const t = todayIso(); if (chatToday(who).some(m => m.hello || m.role === 'me')) return null; // saved already, or they wrote first on another phone
  const h = state.hello[who]; if (h && h.day === t) return h;
  return (state.hello[who] = { day: t, text: helloText(who), at: new Date().toISOString() });
}
const _chatListInnerV28 = chatListInner;
chatListInner = function (who) {
  const h = _chatListInnerV28(who), hi = helloFor(who); if (!hi) return h;
  const b = bubbleHTML(who, { id: 'hello', role: 'coach', text: hi.text, at: hi.at }).replace('<div class="cmsg coach', '<div id="chatHello" class="cmsg coach hellomsg');
  return '<div class="ctime tiny muted">' + esc(chatWhen(hi.at)) + '</div>' + b + h.replace(/<p class="muted tiny" id="chatEmpty">[\s\S]*?<\/p>/, '');
};
// a hello saved with a reply keeps its look
const _bubbleHTMLV28 = bubbleHTML;
bubbleHTML = function (who, m, label) { const h = _bubbleHTMLV28(who, m, label); return m && m.hello ? h.replace('<div class="cmsg coach', '<div class="cmsg coach hellomsg') : h; };
const _chatSendV28 = ACT['chat-send'];
ACT['chat-send'] = async el => {
  const c = chatCtx();
  if (c && c.who !== 'team' && c.who === me() && !chatBusy[c.who] && caps.sample && String(el.dataset.text || c.text() || '').trim()) {
    const hi = helloFor(c.who); // saved with their reply, before it, at the time it was first shown
    if (hi && !(await write(chatPath(c.who, uid()), Object.assign({ v: 1, role: 'coach', text: hi.text, at: hi.at, hello: true }, hi.push ? { push: hi.push } : {})))) return;
  }
  return _chatSendV28(el);
};

/* --- nutrition, the 14 days before today, in that person's own chat only --- */
const idTime = id => { const n = parseInt(String(id || '').slice(0, 8), 36); return n > 1.6e12 && n < 2.2e12 ? new Date(n) : null; }; // an id made by uid() starts with the time it was made
function nutritionLines(pid) {
  const t = todayIso(), days = []; for (let i = 1; i <= 14; i++) days.push(addDays(t, -i));
  const logged = days.filter(d => dayTotals(pid, d).count > 0), nm = P(pid).name;
  if (!logged.length) return ['No food logged in the 14 days before today.'];
  const avg = f => Math.round(logged.reduce((a, d) => a + f(d), 0) / logged.length);
  const inRange = logged.filter(d => fuelParts(pid, d).cal === 1).length, protHit = logged.filter(d => fuelParts(pid, d).prot === 1).length;
  const wd = days.filter(d => dayTotals(pid, d).water > 0), foods = {}, rests = {}, times = { b: [], l: [], d: [], s: [] };
  days.forEach(d => (foodDay(pid, d).items || []).forEach(it => {
    if (!it) return; const n = String(it.name || '').trim(); if (n) foods[n] = (foods[n] || 0) + 1;
    if (it.rest) { const r = String(it.src || '').trim(); if (r && r !== 'Estimate') rests[r] = (rests[r] || 0) + 1; }
    const at = idTime(it.id); if (at && tzFmt.format(at) === d && times[it.meal]) { times[it.meal].push(Number(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).format(at).replace(':', '.'))); }
  }));
  const top = (o, k) => Object.keys(o).sort((a, b) => o[b] - o[a] || (a < b ? -1 : 1)).slice(0, k).map(x => x + ' (' + o[x] + ')');
  const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const clock = v => { const h = Math.floor(v), m = Math.round((v - h) * 100); return ((h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); };
  const usual = ['b', 'l', 'd', 's'].filter(k => times[k].length >= 3).map(k => MEAL_NAME[k].toLowerCase() + ' around ' + clock(med(times[k])));
  return [nm + ' logged food on ' + logged.length + ' of the 14 days.',
    'Average on those days: ' + commas(avg(d => dayTotals(pid, d).kcal)) + ' cal and ' + avg(d => dayTotals(pid, d).n[1]) + ' g protein.',
    'Days in the calorie range: ' + inRange + ' of ' + logged.length + '. Protein target hit: ' + protHit + ' of ' + logged.length + '.',
    wd.length ? 'Water: ' + Math.round(wd.reduce((a, d) => a + dayTotals(pid, d).water, 0) / wd.length) + ' oz a day on the ' + wd.length + ' days with water logged.' : 'Water: none logged.',
    'Most logged foods: ' + (top(foods, 6).join(', ') || 'none') + '.',
    'Restaurants: ' + (top(rests, 4).join(', ') || 'none logged') + '.',
    'Usual meal times (when logged as eaten): ' + (usual.join(', ') || 'not enough logged yet') + '.'];
}
const nutritionBlock = pid => '\n\nNUTRITION, the 14 days before today (' + P(pid).name + ' only; today is in THE APP\'S NUMBERS):\n' + nutritionLines(pid).join('\n');

/* --- memory catch-up: once per person, on their first private message after this version ---
   The coach also reads their earlier private messages (their own words only; shortened when long) and saves memory
   notes from them with the same rules as always. A mark on their profile says it is done; it is saved with that send. */
const CATCH_MAX = 12000;
const memCaught = pid => !!(state.data[pid] && state.data[pid].profile && state.data[pid].profile.coachMemCaught);
function catchUpBlock(pid) {
  const t = todayIso(), mine = chatMsgs(pid).filter(m => m.role === 'me' && msgDay(m) < t).reverse(); // newest first
  if (!mine.length) return '\n\nMEMORY CATCH-UP: there are no earlier private messages. Nothing to read.';
  const out = []; let len = 0, left = 0;
  mine.forEach(m => { const x = msgDay(m) + ': ' + String(m.text).replace(/\s+/g, ' ').slice(0, len > CATCH_MAX / 2 ? 160 : 400); if (len + x.length > CATCH_MAX) { left++; return; } out.push(x); len += x.length + 1; });
  return '\n\nMEMORY CATCH-UP (once): before replying, read ' + P(pid).name + '\'s earlier private messages below and save memory notes from them with remember, by the same rules as MEMORY NOTES: only lasting things they said about themselves, never guesses, never anything about ' + P(otherPid(pid)).name + '. If a later message changed something, keep the newest. Then answer their message as usual.\n' +
    'Their earlier messages, newest first' + (left ? ' (' + left + ' older ones left out; long ones shortened)' : '') + ':\n' + out.join('\n');
}
const _chatToolsV29a = chatTools;
chatTools = function (who, cards) { const list = _chatToolsV29a(who, cards); if (who !== 'team' && who === me() && !lockShowing() && !memCaught(who)) cards.catchup = true; return list; };
const _chatPromptV29a = chatPrompt;
chatPrompt = function (who, msgs) {
  const p = _chatPromptV29a(who, msgs); if (who === 'team') return p;
  const lv = who === me() ? liveContext(who) : ''; // version 29: a workout in progress, open or minimized
  const i = p.indexOf('\n\n--- EARLIER'), extra = (lv ? '\n\n' + lv : '') + nutritionBlock(who) + (who === me() && !memCaught(who) ? catchUpBlock(who) : '');
  return i >= 0 ? p.slice(0, i) + extra + p.slice(i) : p + extra;
};
async function memCaughtSave(pid) { return saveProfile(pid, { coachMemCaught: new Date().toISOString() }); }

/* --- the rest-end sound (Me > Workout), off unless turned on ---
   A short chime made here with Web Audio (no sound file) at 10 seconds left and at 0, only in a live workout. The audio
   starts on a tap (Start, or any tap in the workout), as browsers require. iPhone silent mode may mute it. */
WK_DEF.sound = false;
let chimeCtx = null;
function chimeUnlock() {
  if (!wkSet().sound) return;
  try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; if (!chimeCtx) chimeCtx = new AC(); if (chimeCtx.state === 'suspended') chimeCtx.resume(); } catch (e) { /* no Web Audio here */ }
}
function chime(why) {
  if (!chimeCtx) return;
  try {
    const c = chimeCtx, t0 = c.currentTime + 0.01, notes = why === '0' ? [784, 1175] : [988];
    notes.forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), s = t0 + i * 0.18; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.22, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.45); o.connect(g); g.connect(c.destination); o.start(s); o.stop(s + 0.5); });
    (window.__chime = window.__chime || []).push(why);
  } catch (e) { /* the sound is a nicety */ }
}
const _buzzV24 = buzz;
buzz = function (why) { _buzzV24(why); if ((why === '10s' || why === '0') && wm && wm.plan && wm.plan.kind === 'lift' && wkSet().sound) chime(why); };
const _wmOpenV28 = wmOpen;
wmOpen = function (plan, fromEl, resume, opts) { const r = _wmOpenV28(plan, fromEl, resume, opts); if (!resume) chimeUnlock(); return r; };
document.addEventListener('pointerdown', () => { if (wm && wkSet().sound && (!chimeCtx || chimeCtx.state === 'suspended')) chimeUnlock(); }, true);
const _workoutCardHTMLV24 = workoutCardHTML;
workoutCardHTML = function (pid) {
  const on = !!wkSet(pid).sound, b = (v, l) => '<button type="button" data-a="wk-set" data-k="sound" data-v="' + v + '" class="' + ((v === 1) === on ? 'on' : '') + '" aria-pressed="' + ((v === 1) === on) + '">' + l + '</button>';
  return _workoutCardHTMLV24(pid).replace(/<\/section>$/, '<div class="wkrow" id="wkSound"><span><b>Sound when rest ends</b><span class="tiny muted">A short chime at 10 seconds left and at 0, in a live workout. iPhone silent mode may mute it.</span></span><div class="seg" role="group">' + b(0, 'Off') + b(1, 'On') + '</div></div></section>');
};
