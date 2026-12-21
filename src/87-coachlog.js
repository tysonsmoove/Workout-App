/* ---------- Version 26: the coach logs and edits for you ---------- */
// In a person's own chat, "I ran 20 minutes and slept 11 to 6" becomes ONE card that lists everything with its numbers.
// Nothing is written until Log it is tapped; then every line is saved in that one tap, with Undo for 10 seconds.
// Version 43: the app tracks workouts only. Food, water and estimates are never logged: a food or water entry is turned
// back with LOG_KIND_ERR (the coach says so once, kindly), and an old card's food or water line is shown as plain text and
// can only be removed, never logged. Only the profile that is open and unlocked; never the partner's, never from Team.
// Logged items are the same entries a manual log makes (so scores, badges and Move count them the same), marked
// by: 'coach' so their details can say so.
const LOG_UNDO_MS = 10000, LOG_MAX_DEL = 10;
V24_KEEP.push('coachEx'); // the lifts the coach logged on a day stay marked when the day is saved again
const logClone = x => (x == null ? null : JSON.parse(JSON.stringify(x)));
const lower = s => String(s == null ? '' : s).trim().toLowerCase();
// the late-entry window: this week, and last week through Tuesday (GRACE_DAYS), never the future
function logEarliest() { const t = todayIso(), ws = weekStart(t); return t < addDays(ws, GRACE_DAYS) ? addDays(ws, -7) : ws; }
const logDateOk = d => validIso(d) && d <= todayIso() && d >= logEarliest();
const planDelOk = d => planDateOk(d) || logDateOk(d); // Version 44 (V44-4): "cancel my Friday workout" was refused as a day in the future
const DOW_LONG = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
function logDate(s) { // today by default; "yesterday", "this morning", a weekday name ("Monday", "last Sunday"), or YYYY-MM-DD
  const t = todayIso(), v = lower(s).replace(/[.,]/g, '');
  if (!v || /^(today|this (morning|afternoon|evening)|tonight|earlier( today)?|now)$/.test(v)) return t;
  if (/^(yesterday|last night)$/.test(v)) return addDays(t, -1);
  if (validIso(v)) return v;
  const m = /^(last |this |on )?([a-z]+)$/.exec(v), i = m ? DOW_LONG.findIndex(w => w === m[2] || w.slice(0, 3) === m[2]) : -1;
  if (i >= 0) { let back = (dow(t) - i + 7) % 7; if (m[1] === 'last ' && back === 0) back = 7; return addDays(t, -back); }
  return null;
}
function logDateOrThrow(s) {
  const d = logDate(s); if (!d) throw new Error('Unknown date "' + s + '". Use today, yesterday, a weekday name, or YYYY-MM-DD.');
  if (d > todayIso()) throw new Error('That is in the future. Only today and earlier can be logged.');
  if (d < logEarliest()) throw new Error('That day is closed for late entries. The earliest day that can be logged is ' + logEarliest() + '.');
  return d;
}
/* --- Version 41: the day they mean, from their own words and the phone's clock --- */
// "yesterday", "last night", a weekday name (the most recent one, never a future day), "Dec 4", "12/4/2026" or
// YYYY-MM-DD. A message that names one day puts every entry with no day of its own on it. A message that names no day,
// sent between midnight and 4 am, is about the day before, and the card says so and asks first.
const LATE_HOURS = 4;
let logDayNow = null; // the day the message being answered is about (set when the coach is asked)
const dayFull = d => { const w = DOW_LONG[dow(d)]; return w.charAt(0).toUpperCase() + w.slice(1) + ', ' + MON[Number(d.slice(5, 7)) - 1] + ' ' + Number(d.slice(8)); };
const MON_RE = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const monOf = w => ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(w.slice(0, 3)) + 1;
function pastIso(m, d, y) { // month and day: that day this year, or last year when this year's is still ahead
  const t = todayIso(), two = n => String(n).padStart(2, '0'); if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  if (y) { const s = (y < 100 ? 2000 + y : y) + '-' + two(m) + '-' + two(d); return validIso(s) ? s : null; }
  let s = t.slice(0, 4) + '-' + two(m) + '-' + two(d); if (!validIso(s)) return null;
  if (s > t) s = (Number(t.slice(0, 4)) - 1) + s.slice(4); return validIso(s) ? s : null;
}
// Version 44 (V44-4): a day that is not the day of what they did is left out first: "sore from yesterday", "since Monday",
// and a day still to come ("plan legs for Friday", "I'm going to run on Friday", "next Friday"). "Biked 20 minutes. Plan
// legs for Friday" put the ride on last Friday.
const DAY_W = '(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)', DAY_ANY = '(?:the day before yesterday|yesterday|last night|today|(?:last |this |on )?' + DAY_W + ')(?:\'s)?';
const DAY_NOT = [
  new RegExp('\\b(?:sore|tired|hurt(?:s|ing)?|stiff|ach(?:e|es|y|ing)|achy|wiped|beat|tight|tender|exhausted|recover(?:ing|ed)?|dead)\\b[^.!?;\\n]{0,40}?\\bfrom (?:the |my )?[^.!?;,\\n]{0,20}?\\b' + DAY_ANY, 'g'),
  new RegExp('\\b(?:since|until|till|til|by) ' + DAY_ANY, 'g'),
  new RegExp('\\b(?:next|coming|this coming|upcoming) ' + DAY_W + '\\b', 'g'),
  new RegExp('\\b(?:plan|planning|schedule|going to|gonna|i\'ll|i will|we\'ll|we will|want to|wanna|let\'s|lets|remind me)\\b(?:(?!\\b(?:log|add|enter|record|was|were|did)\\b)[^.!?;\\n])*?\\b(?:on |for |this )?' + DAY_W + '\\b', 'g')];
const dayWords = text => DAY_NOT.reduce((v, re) => v.replace(re, ' '), lower(text).replace(/[’‘]/g, '\''));
function textDays(text) { // every day their words name, today or before: [{ date, word }]
  const t = todayIso(), v = dayWords(text), out = [];
  const add = (date, word) => { if (date && date <= t && !out.some(x => x.date === date)) out.push({ date, word }); };
  let m;
  if (/\b(the )?day before yesterday\b/.test(v)) add(addDays(t, -2), 'the day before yesterday');
  const y = /\b(yesterday|last night)\b/.exec(v.replace(/\b(the )?day before yesterday\b/g, '')); if (y) add(addDays(t, -1), y[1]);
  const td = /\b(today|tonight|this (?:morning|afternoon|evening))\b/.exec(v); if (td) add(t, td[1]);
  const wre = /\b(last |this |on )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/g;
  while ((m = wre.exec(v))) add(logDate((m[1] === 'last ' ? 'last ' : '') + m[2]), m[0].trim());
  const ire = /\b(\d{4}-\d{2}-\d{2})\b/g; while ((m = ire.exec(v))) if (validIso(m[1])) add(m[1], m[1]);
  const mre = new RegExp('\\b(' + MON_RE + ')\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b(?:,? (\\d{4}))?', 'g'); while ((m = mre.exec(v))) add(pastIso(monOf(m[1]), Number(m[2]), m[3] ? Number(m[3]) : 0), m[0]);
  const dre = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)? of (' + MON_RE + ')\\b', 'g'); while ((m = dre.exec(v))) add(pastIso(monOf(m[2]), Number(m[1]), 0), m[0]);
  const nre = /\b(?:on |for )(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b|\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/g; // 12/4 only after "on" or "for", so "1/2 cup" is never a date
  while ((m = nre.exec(v))) add(m[1] ? pastIso(Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : 0) : pastIso(Number(m[4]), Number(m[5]), Number(m[6])), m[0].trim());
  return out;
}
function chatDayOf(text) { // { date, src: word|late|now|mixed, word, text, night }
  const t = todayIso(), days = textDays(text), h = Number(tzHour.format(new Date())) % 24, s = String(text || ''), N = /\blast night\b/.test(lower(s)) ? { night: true } : null; // Version 44 (V44-5): "last night", for sleep
  if (days.length === 1) return Object.assign({ date: days[0].date, src: 'word', word: days[0].word, text: s }, N);
  if (days.length > 1) return Object.assign({ date: null, src: 'mixed', words: days.map(x => x.word), text: s }, N);
  if (h < LATE_HOURS) return Object.assign({ date: addDays(t, -1), src: 'late', text: s }, N);
  return Object.assign({ date: t, src: 'now', text: s }, N);
}
const LOG_LATE_T = ['activity', 'cardio', 'lift'];
function logDayFill(e) { // an entry the coach gave no day of its own (or "today") takes the day their message is about
  const D = logDayNow, ty = lower(e && e.type), v = lower(e && e.date), t = todayIso();
  if (e && (ty === 'sleep' || lower(e.what) === 'sleep') && (v === 'last night' || (D && D.night && (!v || logDate(v) === t)))) return { e: Object.assign({}, e, { date: t }), late: false }; // Version 44 (V44-5): last night's sleep goes on the morning they woke, today (it went on yesterday)
  if (!e || !D || !D.date || D.date === t || ty === 'plan' || ty === 'move') return { e, late: false };
  if (v && logDate(v) !== t) return { e, late: false }; // the coach named another day
  if (D.src === 'late' && !LOG_LATE_T.includes(ty)) return { e, late: false };
  return { e: Object.assign({}, e, { date: D.date }), late: D.src === 'late' };
}
async function logLinesFilled(pid, e, cache) { const f = logDayFill(e || {}), lines = await logLinesOf(pid, f.e || {}, cache); if (f.late) lines.forEach(l => { l.late = true; }); return lines; }
const lateWhy = d => 'Logging to ' + DOW_LONG[dow(d)].replace(/^./, c => c.toUpperCase()) + ', since it\'s just after midnight.';
const logExKey = x => (EX[x] ? x : Object.keys(EX).find(k => EX[k].name.toLowerCase() === lower(x)) || null);
function logActKey(x) { // a key from the activity list, or its name; anything else is "Something else" with that name
  const v = lower(x); if (ACTS[v] && v !== 'other') return v;
  return Object.keys(ACTS).find(k => k !== 'other' && ACTS[k].name.toLowerCase() === v) || null;
}
const num = x => { const n = typeof x === 'string' && x.trim() !== '' ? Number(x) : x; return typeof n === 'number' && isFinite(n) ? n : null; };

/* --- version 43: workouts only --- */
// the coach's tools get this for any food, drink or water entry: nothing is logged, and it gives the one kind reply
const LOG_KIND_ERR = 'The app tracks workouts only now, so nothing about food or water can be logged. Log nothing for it: say once, briefly and kindly, that the app only tracks workouts now, and carry on with the workout side.';
const LOG_FOOD_TYPES = ['food', 'estimate', 'label', 'prep', 'water', 'drink', 'meal'];
// a line from before version 43 (on an old card): shown as plain text, never logged
const logOldLine = l => !!l && (['food', 'water', 'wset', 'fedit', 'fmove'].includes(l.t) || (l.t === 'del' && (l.what === 'food' || l.what === 'water')));
const LOG_OLD_ERR = 'The app tracks workouts only now. Remove this line to log the rest.';
const liftSetsText = (key, sets) => sets.map(s => (EX[key] && EX[key].bw ? String(s.r) : s.w + '×' + s.r)).join(', ');
const hm12 = s => { const m = hmMin(s), h = Math.floor(m / 60) % 24; return ((h + 11) % 12 + 1) + ':' + String(m % 60).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); };
function logLineText(l) { // version 43: the food and water lines are only for old cards, as plain text
  if (l.t === 'food') return l.name + ' · ' + fmtQty(l.qty) + ' × ' + l.unit + ' · ' + MEAL_NAME[l.meal];
  if (l.t === 'water') return 'Water · ' + fmtQty(l.oz) + ' oz';
  if (l.t === 'wset') return 'Water for the day: ' + fmtQty(l.oz) + ' oz';
  if (l.t === 'act') return l.name + ' · ' + l.min + ' min' + (l.mi ? ' · ' + fmtQty(l.mi) + ' mi' : '');
  if (l.t === 'lift') return EX[l.ex].name + ' · ' + l.sets.length + ' set' + (l.sets.length === 1 ? '' : 's') + ' · ' + liftSetsText(l.ex, l.sets);
  if (l.t === 'sleep') return 'Sleep · ' + hm12(l.bed) + ' to ' + hm12(l.wake) + ' · ' + hmText(sleepSpan(l.bed, l.wake));
  if (l.t === 'weigh') return 'Weigh-in · ' + fmtQty(l.lb) + ' lb';
  if (l.t === 'plan') return 'Plan · ' + (PLAN_WORD[l.plan] || l.plan) + (l.when ? ', ' + WHEN[l.when] : '');
  if (l.t === 'fedit') return 'Change ' + l.name + ' to ' + fmtQty(l.qty) + ' × ' + l.unit + ' · ' + MEAL_NAME[l.meal];
  if (l.t === 'aedit') return 'Change ' + l.name + ' to ' + l.min + ' min' + (l.mi ? ' · ' + fmtQty(l.mi) + ' mi' : '');
  if (l.t === 'ledit') return 'Change ' + EX[l.ex].name + ' to ' + liftSetsText(l.ex, l.sets);
  if (l.t === 'del') return 'Delete ' + l.name;
  if (l.t === 'fmove') return 'Move ' + l.name + ' · ' + fmtQty(l.qty) + ' × ' + l.unit + ' · ' + MEAL_NAME[l.meal] + ' · from ' + nice(l.from);
  return '';
}
function logTotals(lines) { const o = { min: 0, sets: 0 }; lines.forEach(l => { if (l.t === 'act') o.min += l.min; if (l.t === 'lift') o.sets += l.sets.length; }); return o; }
const logTotalText = lines => { const t = logTotals(lines), a = []; if (t.min) a.push(t.min + ' min'); if (t.sets) a.push(t.sets + ' set' + (t.sets === 1 ? '' : 's')); return a.join(' · '); };

/* --- checking a line (when proposed, and again when Log it is tapped, after edits) --- */
function logCheck(l) { // an error message, or ''
  if (logOldLine(l)) return LOG_OLD_ERR; // version 43: the coach's tools turn this into LOG_KIND_ERR
  const live = l.t === 'plan' ? planDateOk(l.date) : l.t === 'del' && l.what === 'plan' ? planDelOk(l.date) : logDateOk(l.date);
  if (!live) return l.t === 'plan' || l.what === 'plan' ? 'Plans are for today and the next two weeks.' : 'That day is closed for late entries now.';
  if ((l.t === 'act' || l.t === 'aedit') && !(Number.isInteger(l.min) && l.min >= 1 && l.min <= 300)) return l.name + ': minutes from 1 to 300.';
  if ((l.t === 'act' || l.t === 'aedit') && l.mi != null && !(l.mi > 0 && l.mi <= 100)) return l.name + ': miles from 0.1 to 100.';
  if (l.t === 'lift' || l.t === 'ledit') {
    if (!l.sets.length || l.sets.length > MAX_SETS) return EX[l.ex].name + ': 1 to ' + MAX_SETS + ' sets.';
    if (l.sets.some(s => !(Number.isInteger(s.r) && s.r >= 0 && s.r <= 100) || (!EX[l.ex].bw && !(isNum(s.w) && s.w >= 0 && s.w <= 1500)))) return EX[l.ex].name + ': each set needs whole reps' + (EX[l.ex].bw ? '' : ' and a weight in lb') + '.';
  }
  if (l.t === 'sleep') { const m = hmValid(l.bed) && hmValid(l.wake) ? sleepSpan(l.bed, l.wake) : 0; if (!(m > 0 && m <= 960)) return 'Sleep: check the two times.'; }
  if (l.t === 'weigh' && !(l.lb >= 60 && l.lb <= 700)) return 'Weigh-in: 60 to 700 lb.';
  return '';
}

/* --- what the coach can look up --- */
function logGetDay(pid, date) { // version 43: workouts, sleep, weigh-in and plan; no food or water
  const rec = getDoc(PATH.session(pid, date)), m = model(date), s = sleepOn(pid, date), p = planOn(pid, date), w = P(pid).weighIns[date];
  return {
    date, open_for_logging: logDateOk(date),
    activities: (rec && Array.isArray(rec.acts) ? rec.acts.filter(a => a && !isHk(a)) : []).map(a => ({ id: a.id, name: a.name, minutes: a.min, note: a.note || '' })),
    lifts: Object.keys(m.ex).filter(k => EX[k] && m.ex[k].reps.some(r => r !== '' && r != null)).map(k => ({ id: k, exercise: EX[k].name, sets: m.ex[k].reps.map((r, i) => (r === '' || r == null ? null : { weight: EX[k].bw ? null : Number((m.ex[k].ws && m.ex[k].ws[i] !== '' && m.ex[k].ws[i] != null ? m.ex[k].ws[i] : m.ex[k].w)), reps: Number(r) })).filter(Boolean) })),
    sleep: s ? { bed: s.bed || null, wake: s.wake || null, hours: s.hours } : null,
    weigh_in_lb: isNum(w) ? w : null,
    plan: p ? chatPlanText(pid, date) : null
  };
}

/* --- turning the coach's entries into card lines --- */
// Version 44 (V44-4): a plan's weekday is the one still to come, today included (it was read as the one just past, and refused)
function planDateOf(s) {
  const t = todayIso(), v = lower(s).replace(/[.,]/g, ''); if (v === 'tomorrow') return addDays(t, 1); if (validIso(v)) return v;
  const m = /^(on |this |this coming |coming |next )?([a-z]+)$/.exec(v), i = m ? DOW_LONG.findIndex(w => w === m[2] || w.slice(0, 3) === m[2]) : -1; if (i < 0) return logDate(s);
  const f = (i - dow(t) + 7) % 7; return addDays(t, f === 0 && m[1] === 'next ' ? 7 : f);
}
const logSets = (key, sets) => (Array.isArray(sets) ? sets : []).slice(0, MAX_SETS + 1).map(s => ({ w: EX[key].bw ? null : num(s && (s.weight != null ? s.weight : s.w)), r: num(s && (s.reps != null ? s.reps : s.r)) }));

async function logLinesOf(pid, e, cache) { // one entry from propose_log, as card lines
  const type = lower(e && e.type), plan = type === 'plan', what0 = lower(e && e.what);
  if (LOG_FOOD_TYPES.includes(type) || (['edit', 'delete', 'move'].includes(type) && (what0 === 'food' || what0 === 'water' || (type === 'move' && !what0)))) throw new Error(LOG_KIND_ERR); // version 43 (a move was only ever for food: one with no what meant food)
  const date = plan || (type === 'delete' && what0 === 'plan') ? planDateOf(e.date) : logDateOrThrow(e.date);
  if (type === 'delete' && what0 === 'plan' ? !planDelOk(date) : plan && !planDateOk(date)) throw new Error('Plans are for today and the next two weeks.');
  if (type === 'activity' || type === 'cardio') {
    const k = logActKey(e.activity || e.key || e.name), name = k ? ACTS[k].name : String(e.activity || e.name || '').trim().replace(/^./, ch => ch.toUpperCase()).slice(0, 40);
    if (!name) throw new Error('Name the activity.');
    return [{ t: 'act', a: k || 'other', name, min: Math.round(num(e.minutes)), mi: num(e.miles) > 0 ? Math.round(num(e.miles) * 100) / 100 : null, date }];
  }
  if (type === 'lift') {
    if (P(pid).plan !== 'program') throw new Error('Lifts are logged on the lifting program only. Log this as an activity.');
    const key = logExKey(e.exercise); if (!key) throw new Error('Unknown exercise. Known: ' + Object.keys(EX).map(k => EX[k].name).join(', '));
    return [{ t: 'lift', ex: key, sets: logSets(key, e.sets), date }];
  }
  if (type === 'sleep') return [{ t: 'sleep', bed: String(e.bed || ''), wake: String(e.wake || ''), date }];
  if (type === 'weigh' || type === 'weigh_in') return [{ t: 'weigh', lb: num(e.lb != null ? e.lb : e.weight), date }];
  if (plan) { if (!planKeys(pid).includes(e.plan)) throw new Error('plan must be one of ' + planKeys(pid).join(', ')); return [{ t: 'plan', plan: e.plan, when: e.when === 'am' || e.when === 'pm' ? e.when : null, date }]; }
  const what = lower(e.what), id = String(e.id == null ? '' : e.id), g = logGetDay(pid, date);
  if (type === 'edit') {
    if (what === 'activity') { const a = g.activities.find(x => x.id === id); if (!a) throw new Error('No activity with that id on ' + date + '. Call get_day.'); return [{ t: 'aedit', id, name: a.name, min: e.minutes != null ? Math.round(num(e.minutes)) : a.minutes, mi: num(e.miles) > 0 ? Math.round(num(e.miles) * 100) / 100 : null, date }]; }
    if (what === 'lift') { const key = logExKey(id || e.exercise); if (!key || !g.lifts.some(x => x.id === key)) throw new Error('No lift with that id on ' + date + '. Call get_day.'); return [{ t: 'ledit', ex: key, sets: logSets(key, e.sets), date }]; }
    if (what === 'sleep') return [{ t: 'sleep', bed: String(e.bed || ''), wake: String(e.wake || ''), date }];
    if (what === 'weigh') return [{ t: 'weigh', lb: num(e.lb), date }];
    throw new Error('what must be activity, lift, sleep or weigh.');
  }
  if (type === 'delete') {
    const del = (what2, name, extra) => [Object.assign({ t: 'del', what: what2, id, name, date }, extra || {})];
    if (what === 'activity') { const a = g.activities.find(x => x.id === id); if (!a) throw new Error('No activity with that id on ' + date + '.'); return del('activity', a.name + ', ' + a.minutes + ' min'); }
    if (what === 'lift') { const key = logExKey(id || e.exercise); if (!key || !g.lifts.some(x => x.id === key)) throw new Error('No lift with that id on ' + date + '.'); return [{ t: 'del', what: 'lift', id: key, name: EX[key].name + ' sets', date }]; }
    if (what === 'sleep') { if (!g.sleep) throw new Error('No sleep logged for ' + date + '.'); return del('sleep', 'sleep'); }
    if (what === 'weigh') { if (g.weigh_in_lb == null) throw new Error('No weigh-in on ' + date + '.'); return del('weigh', 'weigh-in, ' + g.weigh_in_lb + ' lb'); }
    if (what === 'plan') { if (!planOn(pid, date)) throw new Error('No plan on ' + date + '.'); return del('plan', 'plan'); }
    throw new Error('what must be activity, lift, sleep, weigh or plan.');
  }
  throw new Error('type must be activity, lift, sleep, weigh, plan, edit or delete.');
}
const logTitle = lines => 'Log: ' + lines.slice(0, 4).map(l => (l.t === 'act' ? l.name + ' ' + l.min + ' min' : l.t === 'lift' ? EX[l.ex].name : l.t === 'del' ? 'delete ' + l.name : logLineText(l).split(' · ')[0])).join(', ') + (lines.length > 4 ? ' and ' + (lines.length - 4) + ' more' : '');

/* --- the tools, only in your own chat, on the profile that is open and unlocked --- */
const LOG_ACT_LIST = Object.keys(ACTS).filter(k => k !== 'other').map(k => k + ' (' + ACTS[k].name + ')').join(', ');
function logTools(pid, cards) {
  const cache = {}, mine = () => { if (me() !== pid || lockShowing()) throw new Error('This profile is not open now. Nothing can be logged.'); };
  return [
    { name: 'get_day', description: 'Everything on one of their days, with ids for edits and deletes: activities, lifts, sleep, weigh-in, plan. date: YYYY-MM-DD, today, yesterday or a weekday name.', inputSchema: { type: 'object', properties: { date: { type: 'string' } }, required: ['date'] },
      execute: i => { mine(); const d = logDate(i.date); if (!d) throw new Error('Use YYYY-MM-DD, today, yesterday or a weekday name.'); return logGetDay(pid, d); } },
    { name: 'propose_log', description: 'Show ONE card that logs or changes entries in their own log. Nothing is saved until they tap Log it. Put every entry from their message in one call. Each entry follows LOG ENTRIES in the instructions. Returns the lines the card shows.',
      inputSchema: { type: 'object', properties: { entries: { type: 'array', description: 'One object per entry, each with a type (activity, lift, sleep, weigh, plan, edit or delete) and the fields LOG ENTRIES lists.', items: { type: 'object' } } }, required: ['entries'] },
      execute: async i => {
        mine(); const list = Array.isArray(i.entries) ? i.entries.slice(0, 40) : []; if (!list.length) throw new Error('Give at least one entry.');
        const lines = []; for (const e of list) (await logLinesFilled(pid, e || {}, cache)).forEach(l => lines.push(l));
        const bad = lines.map(logCheck).find(Boolean); if (bad) throw new Error(bad === LOG_OLD_ERR ? LOG_KIND_ERR : bad);
        let c = cards.find(x => x.kind === 'log');
        if (c) c.lines = c.lines.concat(lines); else { c = { id: uid(), kind: 'log', pid, lines }; cards.push(c); }
        if (c.lines.filter(l => l.t === 'del').length > LOG_MAX_DEL) { c.lines = c.lines.filter(l => !lines.includes(l)); if (!c.lines.length) cards.splice(cards.indexOf(c), 1); throw new Error('At most ' + LOG_MAX_DEL + ' deletes at once.'); }
        c.title = logTitle(c.lines);
        const tot = logTotalText(c.lines);
        return { ok: true, shown: 'A card lists ' + c.lines.length + ' line' + (c.lines.length === 1 ? '' : 's') + (tot ? ' (' + tot + ')' : '') + '. Nothing is saved until they tap Log it, and they can edit or remove any line first.', lines: c.lines.map(l => (l.date !== todayIso() ? l.date + ': ' : '') + logLineText(l)) };
      } }
  ];
}
function logDayPrompt(who, msgs) { // Version 41: the day this message is about, worked out on the phone
  const last = (msgs || []).filter(m => m && m.role === 'me').slice(-1)[0], D = chatDayOf(last ? last.text : ''), t = todayIso();
  let h = '\nTHE DAY THIS MESSAGE IS ABOUT: ';
  if (D.src === 'word') h += dayFull(D.date) + ' (they said "' + D.word + '"). Every entry and anything about workouts ("I did not work out yesterday") is for that day.';
  else if (D.src === 'mixed') h += 'more than one day (' + D.words.join(', ') + '): give each entry its own date.';
  else if (D.src === 'late') h += dayFull(D.date) + '. It is just after midnight and they named no day, so it goes on ' + dayFull(D.date) + ': say so, and that they can switch the day on the card.';
  else h += 'today, ' + dayFull(t) + '.';
  if (D.night) h += ' Sleep from last night goes on today, ' + dayFull(t) + ', the morning they woke.'; // Version 44 (V44-5)
  h += ' A weekday in a plan is the coming one. Name the day in your reply.';
  return h;
}
const _chatToolsV25 = chatTools;
chatTools = function (who, cards) { const t = _chatToolsV25(who, cards); if (who !== 'team' && who === me() && !lockShowing()) logTools(who, cards).forEach(x => t.push(x)); return t; };
const _chatPromptV25 = chatPrompt;
chatPrompt = function (who, msgs) {
  const t = todayIso();
  return _chatPromptV25(who, msgs) + (who === 'team' ? '\nThis chat cannot log or change anyone\'s entries. If they ask, tell them to ask in their own chat on the Coach tab.'
    : '\nToday is ' + DOW_LONG[dow(t)] + ' ' + t + '. When they tell you what they did, log it for them: call get_day when you need ids, then call propose_log ONCE with every entry. Then say in a sentence what the card holds and that nothing is saved until they tap Log it. You cannot change passcodes, settings or sharing.' +
      '\nLOG ENTRIES (for propose_log). Each entry has a type and a date (the day their message names; yesterday, a weekday name, or YYYY-MM-DD; this week and, on Monday and Tuesday, last week). Types: ' +
      'activity {activity: a key or name from this list, or their own word like "run", minutes, miles (optional)}: ' + LOG_ACT_LIST + '; ' +
      'lift {exercise, sets: [{weight (lb), reps}]}; sleep {bed, wake: HH:MM 24-hour; date is the morning they woke}; weigh {lb}; plan {plan, when: am|pm, date today or later}; ' +
      'edit {what: activity|lift|sleep|weigh, id from get_day, then the new minutes, miles, sets, bed/wake or lb}; delete {what: activity|lift|sleep|weigh|plan, id from get_day}. At most ' + LOG_MAX_DEL + ' deletes.' + logDayPrompt(who, msgs));
};

/* --- the card --- */
const logKey = (path, ci) => path + '#' + ci;
function logSt(key, c) { state.logEd = state.logEd || {}; if (!state.logEd[key]) state.logEd[key] = { lines: logClone(c.lines || []), edit: null, confirm: false }; return state.logEd[key]; }
function logFieldsHTML(l, at) { // version 43: an old food or water line has no fields (it can only be removed)
  const f = (k, label, v, type) => '<label class="f">' + label + '<input type="' + (type || 'number') + '"' + (type ? '' : ' inputmode="decimal" min="0"') + ' data-lf="' + k + '" ' + at + ' value="' + esc(v == null ? '' : v) + '"></label>';
  if (l.t === 'act' || l.t === 'aedit') return f('min', 'Minutes', l.min) + f('mi', 'Miles (optional)', l.mi);
  if (l.t === 'lift' || l.t === 'ledit') return f('sets', EX[l.ex].bw ? 'Reps, one per set' : 'Sets: weight×reps', liftSetsText(l.ex, l.sets), 'text');
  if (l.t === 'sleep') return f('bed', 'Bed', l.bed, 'time') + f('wake', 'Woke', l.wake, 'time');
  if (l.t === 'weigh') return f('lb', 'Pounds', l.lb);
  return '';
}
// Version 41: the day a card logs to, as its own line, with Change Day before Log it
const LOG_DAY_T = ['act', 'lift', 'sleep', 'weigh'];
function logDayHTML(lines, st, at) {
  const days = Array.from(new Set(lines.filter(l => LOG_DAY_T.includes(l.t)).map(l => l.date))).sort(); if (!days.length) return '';
  const late = lines.find(l => l.late);
  let h = '<div class="lcday" data-days="' + esc(days.join(' ')) + '"><p class="lcdayline"><b class="lcdaytext">' + esc(days.map(dayFull).join(' and ')) + '</b>' +
    (st ? '<button type="button" class="small" data-a="log-day" ' + at + ' aria-expanded="' + !!st.dayOpen + '">' + (st.dayOpen ? 'Cancel' : 'Change Day') + '</button>' : '') + '</p>' +
    (late ? '<p class="tiny muted lclate">' + esc(lateWhy(late.date)) + '</p>' : '');
  if (st && st.dayOpen) {
    const out = [], t = todayIso(); for (let d = t; d >= logEarliest() && out.length < 9; d = addDays(d, -1)) out.push(d);
    h += '<div class="lcdays row">' + out.map(d => '<button type="button" class="small' + (days.length === 1 && days[0] === d ? ' tint' : '') + '" data-a="log-day" data-d="' + d + '" ' + at + '>' + esc(rel(d)) + '</button>').join('') + '</div>';
  }
  return h + '</div>';
}
function logCardHTML(who, m, c, ci) {
  const path = chatPath(who, m.id), key = logKey(path, ci), st = !c.applied && state.logEd && state.logEd[key], lines = (st ? st.lines : c.lines) || [], t = todayIso();
  const at = 'data-m="' + esc(m.id) + '" data-c="' + ci + '"', dels = lines.filter(l => l.t === 'del');
  const row = (l, li) => {
    const editing = st && st.edit === li, la = at + ' data-l="' + li + '"';
    return '<li class="lcline' + (l.t === 'del' ? ' del' : '') + '" data-l="' + li + '">' + '<span class="lctext">' + (l.date !== t ? '<span class="chip">' + esc(rel(l.date)) + '</span> ' : '') + esc(logLineText(l)) + '</span>' +
      (c.applied ? '' : '<span class="lcbtns">' + (logFieldsHTML(l, '') ? '<button type="button" class="small" data-a="log-ed" ' + la + ' aria-expanded="' + !!editing + '">' + (editing ? 'Done' : 'Edit') + '</button>' : '') + '<button type="button" class="small" data-a="log-rm" ' + la + ' aria-label="Remove this line">Remove</button></span>') +
      (editing ? '<div class="lcedit formgrid">' + logFieldsHTML(l, la) + '</div>' : '') + '</li>';
  };
  let h = '<div class="ccard logcard' + (c.applied ? ' done' : '') + '" data-kind="log" data-key="' + esc(key) + '"><div class="lchead"><b>' + 'Log for you' + '</b>' + (c.applied ? '<span class="chip good">Logged</span>' : '') + '</div>' + logDayHTML(lines, c.applied ? null : st || {}, at) +
    '<ul class="lclist">' + lines.map((l, li) => (l.t === 'del' ? '' : row(l, li))).join('') + '</ul>' +
    (dels.length ? '<p class="tiny lcdelhead">' + (c.applied ? 'Deleted' : 'Delete') + '</p><ul class="lclist">' + lines.map((l, li) => (l.t === 'del' ? row(l, li) : '')).join('') + '</ul>' : '') +
    '<p class="tiny muted num lctotal">' + esc(logTotalText(lines.filter(l => l.t !== 'del'))) + '</p>';
  if (!c.applied) {
    const err = lines.map(logCheck).find(Boolean);
    if (err) h += '<p class="tiny lcerr" role="status">' + esc(err) + '</p>';
    if (st && st.confirm && dels.length) h += '<p class="banner warn lcconfirm">Delete ' + dels.length + ' entr' + (dels.length === 1 ? 'y' : 'ies') + ' from your log?</p><div class="row"><button type="button" class="small danger" data-a="log-go" data-yes="1" ' + at + '>Delete and log</button><button type="button" class="small" data-a="log-cancel" ' + at + '>Cancel</button></div>';
    else h += '<div class="row"><button type="button" class="small tint" data-a="log-go" ' + at + (lines.length && !err ? '' : ' disabled') + '>Log it</button></div>';
  }
  return h + '</div>';
}
const logCtx = el => { const cx = chatCtx(), who = cx && cx.who, mid = el.dataset.m, ci = Number(el.dataset.c), path = who ? chatPath(who, mid) : null, cur = path && getDoc(path), c = cur && cur.cards && cur.cards[ci]; return c && c.kind === 'log' ? { who, mid, ci, path, cur, c, key: logKey(path, ci) } : null; };
ACT['log-ed'] = el => { const x = logCtx(el); if (!x || x.c.applied) return; const st = logSt(x.key, x.c), l = Number(el.dataset.l); st.edit = st.edit === l ? null : l; typing = false; chatRedraw(); };
ACT['log-rm'] = el => { const x = logCtx(el); if (!x || x.c.applied) return; const st = logSt(x.key, x.c), l = Number(el.dataset.l); st.lines.splice(l, 1); st.edit = null; st.confirm = false; typing = false; chatRedraw(); };
ACT['log-day'] = el => { // Version 41: the whole card moves to the day picked
  const x = logCtx(el); if (!x || x.c.applied) return; const st = logSt(x.key, x.c), d = el.dataset.d;
  if (!d) { st.dayOpen = !st.dayOpen; typing = false; chatRedraw(); return; }
  if (!logDateOk(d)) return;
  st.lines = st.lines.map(l => (LOG_DAY_T.includes(l.t) ? Object.assign({}, l, { date: d, late: false }) : l));
  st.dayOpen = false; st.confirm = false; typing = false; chatRedraw();
};
ACT['log-cancel'] = el => { const x = logCtx(el); if (!x) return; logSt(x.key, x.c).confirm = false; chatRedraw(); };
function logParseSets(key, s) { // "135x8, 135x8, 130x6" (or "12, 12, 10" for bodyweight)
  return String(s || '').split(/[,;]+/).map(x => x.trim()).filter(Boolean).map(x => { if (EX[key].bw) return { w: null, r: num(x) }; const m = /^(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+)$/i.exec(x); return m ? { w: Number(m[1]), r: Number(m[2]) } : { w: null, r: null }; });
}
// typing in a line's fields: the line and the totals are patched in place, so the keyboard stays up
function onLogField(e) {
  const el = e.target; if (!el.dataset || el.dataset.lf == null) return; const x = logCtx(el); if (!x || x.c.applied) return;
  const st = logSt(x.key, x.c), l = st.lines[Number(el.dataset.l)], k = el.dataset.lf, v = el.value; if (!l) return;
  if (k === 'sets') l.sets = logParseSets(l.ex, v);
  else if (k === 'bed' || k === 'wake') l[k] = v;
  else if (k === 'min') l.min = v === '' ? null : Math.round(Number(v));
  else if (k === 'mi') l.mi = v === '' || !(Number(v) > 0) ? null : Number(v);
  else l[k] = v === '' ? null : Number(v);
  st.confirm = false;
  const card = el.closest('.logcard'); if (!card) return;
  const li = card.querySelector('.lcline[data-l="' + el.dataset.l + '"] .lctext'); if (li) { const date = l.date !== todayIso() ? '<span class="chip">' + esc(rel(l.date)) + '</span> ' : ''; li.innerHTML = date + esc(logLineText(l)); }
  const tot = card.querySelector('.lctotal'); if (tot) tot.textContent = logTotalText(st.lines.filter(y => y.t !== 'del'));
  const err = st.lines.map(logCheck).find(Boolean), go = card.querySelector('[data-a="log-go"]'); if (go && !go.dataset.yes) go.disabled = !!err || !st.lines.length;
  let p = card.querySelector('.lcerr'); if (err && !p && go) { p = document.createElement('p'); p.className = 'tiny lcerr'; p.setAttribute('role', 'status'); go.closest('.row').before(p); } if (p) { if (err) p.textContent = err; else p.remove(); }
}
document.addEventListener('input', onLogField);
document.addEventListener('change', onLogField);

/* --- Log it: every line in one tap --- */
function liftInto(d, date, key, sets, replace) { // into a day's draft, after the sets already logged (or in their place)
  if (!DAYS[kindFor(date, d)]) { const nk = nextDayKey(date, me()); if (!DAYS[nk]) return false; d.kindSel = nk; }
  const kind = kindFor(date, d), slots = plannedFor(date, kind, d, true);
  let p = slots.find(x => x.key === key);
  if (!p) { const b = slots.find(x => x.base === key && !swapCut(d, x.key)); if (b) { d.swaps[b.base] = key; p = b; } }
  if (!p) d.split = (Array.isArray(d.split) ? d.split : []).filter(x => x.key !== key).concat([{ after: '', key, from: null }]);
  const e = d.ex[key] = d.ex[key] || { w: '', reps: [] }, keep = replace ? 0 : swapCut(d, key);
  const reps = e.reps.slice(0, keep), ws = reps.map((r, i) => (e.ws && e.ws[i] !== '' && e.ws[i] != null ? e.ws[i] : e.w));
  sets.forEach(s => { reps.push(String(s.r)); ws.push(EX[key].bw ? '' : String(s.w)); });
  e.reps = reps; if (!EX[key].bw) { e.ws = ws; e.w = ws[ws.length - 1] || e.w; }
  d.extra = Object.assign({}, d.extra, { [key]: Math.max((d.extra && d.extra[key]) || 0, reps.length) });
  if (d.cut && d.cut[key]) { d.cut = Object.assign({}, d.cut); delete d.cut[key]; }
  const rec = state.sessions[date]; d.coachEx = Array.from(new Set([].concat(d.coachEx || [], rec && rec.coachEx || [], [key])));
  return true;
}
async function logApply(pid, lines, snap) {
  const touch = p => { if (!(p in snap.docs)) snap.docs[p] = logClone(getDoc(p)); }, now = new Date().toISOString(), dates = Array.from(new Set(lines.map(l => l.date)));
  if (lines.some(logOldLine)) { snap.msg = LOG_OLD_ERR; return false; } // version 43: food and water are never written
  for (const date of dates) {
    const L = lines.filter(l => l.date === date), is = (t, w) => L.filter(l => l.t === t && (!w || l.what === w));
    // activities
    const spath = PATH.session(pid, date);
    for (const l of is('act')) { touch(spath); if (!(await logActivity(date, { id: uid(), a: l.a, name: l.name, min: l.min, feel: null, hurt: false, note: l.mi ? fmtQty(l.mi) + ' mi' : '', mv: (ACTS[l.a] || ACTS.other).mv !== false, at: now, by: 'coach' }))) return false; }
    for (const l of is('aedit')) { touch(spath); const cur = getDoc(spath), a = cur && (cur.acts || []).find(x => x && x.id === l.id); if (!a) return false; if (!(await logActivity(date, Object.assign({}, a, { min: l.min, note: l.mi ? fmtQty(l.mi) + ' mi' : a.note, by: 'coach' })))) return false; }
    for (const l of is('del', 'activity')) { touch(spath); if (!(await removeActivity(date, l.id))) return false; }
    // lifts: into the workout in progress, or the day's lift log
    const LL = L.filter(l => l.t === 'lift' || l.t === 'ledit' || (l.t === 'del' && l.what === 'lift'));
    if (LL.length) {
      touch(spath); if (!(date in snap.drafts)) snap.drafts[date] = logClone(state.drafts[date] || null);
      const live = liveOn(pid, date), d = draft(date);
      for (const l of LL) { if (l.t === 'del') { const e = d.ex[l.id]; if (e) e.reps = e.reps.map(() => ''); } else if (!liftInto(d, date, l.ex, l.sets, l.t === 'ledit')) { snap.msg = 'Lifts can only go on a lifting day.'; return false; } }
      d.recovered = false; d.updatedAt = Date.now();
      if (live) { persistDrafts(); snap.live = true; }
      else {
        const r = parseDraft(date, d);
        if (r.kind === 'none') { const cur = getDoc(spath); if (cur && ((cur.acts || []).some(a => a && !isHk(a)) || (cur.treadmill && cur.treadmill.minutes > 0))) { snap.msg = 'Remove that lift in the lift log: the day has other entries.'; return false; } if (!(await write(spath, null))) return false; delete state.drafts[date]; persistDrafts(); }
        else if (r.errors.length) { snap.msg = r.errors[0]; return false; }
        else { r.doc.coachEx = d.coachEx; await saveRecord(date, r.doc); if (state.status[date] && state.status[date].s === 'failed') return false; }
      }
    }
    // sleep, weigh-ins, plans
    for (const l of L.filter(x => x.t === 'sleep' || (x.t === 'del' && x.what === 'sleep'))) { const p = PATH.sleep(pid, date); touch(p); const mins = l.t === 'sleep' ? sleepSpan(l.bed, l.wake) : 0; if (!(await write(p, l.t === 'del' ? null : { v: 1, date, bed: l.bed, wake: l.wake, mins, hours: Math.round(mins / 60 * 100) / 100, feel: null, src: 'manual', by: 'coach', at: now }))) return false; }
    const W = L.filter(x => x.t === 'weigh' || (x.t === 'del' && x.what === 'weigh'));
    if (W.length) {
      const prof = logClone(state.data[pid].profile || {}); snap.weigh = snap.weigh || {}; if (!(date in snap.weigh)) snap.weigh[date] = { w: prof.weighIns ? prof.weighIns[date] : undefined, by: prof.weighBy ? prof.weighBy[date] : undefined, lb: prof.body ? prof.body.weightLb : undefined };
      W.forEach(l => { prof.weighIns = Object.assign({}, prof.weighIns); prof.weighBy = Object.assign({}, prof.weighBy); if (l.t === 'del') { delete prof.weighIns[date]; delete prof.weighBy[date]; } else { prof.weighIns[date] = l.lb; prof.weighBy[date] = 'coach'; if (date === todayIso()) prof.body = Object.assign({}, prof.body, { weightLb: l.lb }); } });
      prof.updatedAt = now; if (!(await write(PATH.profile(pid), prof))) return false;
    }
    for (const l of L.filter(x => x.t === 'plan' || (x.t === 'del' && x.what === 'plan'))) { const p = PATH.plan(pid, date); touch(p); if (!(await savePlan(pid, date, l.t === 'del' ? null : Object.assign({ plan: l.plan, when: l.when, act: null, with: null, by: 'coach' }, Array.isArray(l.no) ? { no: l.no } : {})))) return false; }
  }
  return true;
}
async function logRevert(pid, snap, careful) { // put every doc back as it was; careful: skip one that changed since
  let skipped = 0;
  for (const p of Object.keys(snap.docs)) { if (careful && snap.after && canon(getDoc(p)) !== snap.after[p]) { skipped++; continue; } await write(p, snap.docs[p]); }
  if (snap.weigh) { const prof = logClone(state.data[pid].profile || {}); Object.keys(snap.weigh).forEach(d => { const b = snap.weigh[d]; prof.weighIns = Object.assign({}, prof.weighIns); prof.weighBy = Object.assign({}, prof.weighBy); if (b.w === undefined) delete prof.weighIns[d]; else prof.weighIns[d] = b.w; if (b.by === undefined) delete prof.weighBy[d]; else prof.weighBy[d] = b.by; if (d === todayIso() && b.lb !== undefined) prof.body = Object.assign({}, prof.body, { weightLb: b.lb }); }); prof.updatedAt = new Date().toISOString(); await write(PATH.profile(pid), prof); }
  Object.keys(snap.drafts).forEach(d => { if (snap.drafts[d]) state.drafts[d] = Object.assign(logClone(snap.drafts[d]), { updatedAt: Date.now(), recovered: false }); else delete state.drafts[d]; });
  if (Object.keys(snap.drafts).length) persistDrafts();
  if (wm && snap.live) { wmLoadEx(); if (wm.mini) wmPillDraw(); else wmDraw(); }
  return skipped;
}
ACT['log-go'] = async el => {
  const x = logCtx(el); if (!x || x.c.applied) return;
  const pid = me(); if (x.who === 'team' || x.who !== pid || x.c.pid !== pid || lockShowing()) return; // only the profile that is open, never from Team
  const st = logSt(x.key, x.c), lines = st.lines.filter(Boolean); if (!lines.length) return;
  const err = lines.map(logCheck).find(Boolean); if (err) { toast(err, 3200); chatRedraw(); return; }
  const dels = lines.filter(l => l.t === 'del'); if (dels.length > LOG_MAX_DEL) { toast('At most ' + LOG_MAX_DEL + ' deletes at once.'); return; }
  if (dels.length && !el.dataset.yes) { st.confirm = true; chatRedraw(); return; } // deleting has its own confirm
  const before = scoreSnapshot(), snap = { docs: {}, drafts: {}, live: false };
  let ok = false; try { ok = await logApply(pid, lines, snap); } catch (e) { ok = false; }
  if (!ok) { await logRevert(pid, snap, false); render(); chatRedraw(); toast((snap.msg ? snap.msg + ' ' : '') + 'Nothing was logged.', 3600); return; }
  const cards = x.cur.cards.map((c, i) => (i === x.ci ? Object.assign({}, c, { lines, applied: true, appliedAt: new Date().toISOString(), appliedBy: pid }) : c));
  await write(x.path, Object.assign({}, getDoc(x.path) || x.cur, { cards }));
  snap.after = {}; Object.keys(snap.docs).forEach(p => { snap.after[p] = canon(getDoc(p)); });
  delete state.logEd[x.key];
  state.logUndo = { pid, snap, at: Date.now(), card: { path: x.path, i: x.ci } };
  if (snap.live && wm) { wmLoadEx(); if (wm.mini) wmPillDraw(); else wmDraw(); }
  render(); chatRedraw();
  const gained = celebrate('', { before }), n = lines.length;
  toastAction('Logged ' + n + ' item' + (n === 1 ? '' : 's') + (gained > 0 ? ' · +' + gained + ' pts' : ''), 'Undo', 'log-undo', LOG_UNDO_MS);
};
ACT['log-undo'] = async () => {
  const u = state.logUndo; state.logUndo = null; if (!u || Date.now() - u.at > LOG_UNDO_MS + 500 || u.pid !== me()) return;
  const t = $('#toast'); if (t) { t.hidden = true; t.classList.remove('act'); }
  const skipped = await logRevert(u.pid, u.snap, true);
  const cur = getDoc(u.card.path); if (cur && Array.isArray(cur.cards)) await write(u.card.path, Object.assign({}, cur, { cards: cur.cards.map((c, i) => { if (i !== u.card.i) return c; const n = Object.assign({}, c, { applied: false }); delete n.appliedAt; delete n.appliedBy; return n; }) }));
  settle(); render(); chatRedraw();
  toast(skipped ? 'Put back, except what changed on the other phone.' : 'Put back.', 3200);
};

/* --- "Logged by coach" in an entry's details --- */
const byCoachP = '<p class="tiny muted bycoach" id="byCoach">Logged by coach</p>';
const withByCoach = (html, yes) => (yes ? html.replace(/<\/div>\s*$/, byCoachP + '</div>') : html);
[['act', o => { const rec = o.id && getDoc(PATH.session(me(), o.date)), a = rec && (rec.acts || []).find(x => x && x.id === o.id); return !!(a && a.by === 'coach'); }],
 ['sleep', o => { const s = sleepOn(me(), o.date); return !!(s && s.by === 'coach'); }]].forEach(([k, test]) => {
  const ov = OV[k]; if (!ov || typeof ov.html !== 'function') return; const h0 = ov.html; ov.html = o => withByCoach(h0(o), test(o));
});
