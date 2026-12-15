/* ---------- Weeks scored under the earlier rules (scoring 1 and 2): their Fuel and Water ---------- */
// Version 43 tracks workouts only. A week scored 1 or 2 keeps its exact old formula (Move 50 + Fuel 20 + Water 15 +
// Bonus 15). Until such a week is final, the food and water already logged in it still count: those days' food docs
// are read once, read-only, by document (readOldFood in the store, into state.oldFood), from openWeek through
// lockWeeks and closeWeeks, never from render. A final week's stored result is its number and needs no food. Once
// every week scored below 3 is final, nothing reads food at all. Only this file reads state.oldFood.
const NO_OLD_DAY = { cal: 0, prot: 0, water: 0 };
const oldDays = pid => (state.oldFood && state.oldFood[pid]) || {};
const oldAt = pid => (state.oldFoodAt && state.oldFoodAt[pid]) || {}; // date -> the day the account itself answered for it
// The nutrition targets a week locked. A key the week's own snapshot lacks comes from the earliest later lock that has
// it, as Version 42 did for a week with no snapshot. No live targets exist any more: a missing target scores 0.
function oldTargets(pid, ws) {
  return cached('ot:' + pid + ':' + ws, () => {
    const all = state.data[pid].weekgoals || {}, docs = [all[ws]].concat(Object.keys(all).filter(k => validIso(k) && k > ws).sort().map(k => all[k])).filter(s => s && typeof s === 'object'), g = {};
    ['kcal', 'lo', 'hi', 'waterOz', 'protein'].forEach(k => { const s = docs.find(x => isNum(x[k]) && x[k] > 0); g[k] = s ? s[k] : 0; });
    return g;
  });
}
// One day against its week's targets, exactly as Version 42 scored it.
// cal: 1 = logged and inside the calorie range, 0.5 = a real day of logging that missed the range, 0 = little or nothing logged.
// prot: 1 = at least 90% of the protein target. water: the share of the water target drunk, at most 1.
function oldDay(pid, date) {
  return cached('od:' + pid + ':' + date, () => {
    const d = oldDays(pid)[date]; if (!d || typeof d !== 'object') return NO_OLD_DAY;
    const g = oldTargets(pid, weekStart(date)), items = Array.isArray(d.items) ? d.items : []; let kcal = 0, prot = 0;
    items.forEach(it => { const n = it && Array.isArray(it.n) ? it.n : []; if (isNum(n[0])) kcal += n[0]; if (isNum(n[1])) prot += n[1]; });
    const cal = !items.length || !(g.kcal > 0) ? 0 : kcal >= g.lo && kcal <= g.hi ? 1 : kcal >= g.kcal * 0.5 ? 0.5 : 0;
    return { cal, prot: g.protein > 0 && prot >= g.protein * 0.9 ? 1 : 0, water: g.waterOz > 0 ? Math.min(1, (Number(d.water) || 0) / g.waterOz) : 0 };
  });
}
// Fuel and Water points for a week scored 1 or 2. Scoring 1: the calorie range is the whole day. Scoring 2: 0.7 for the
// calorie range, 0.3 for protein. Five full days fill each.
const fuelDay = (f, d) => f.scoring >= 2 ? 0.7 * d.cal + 0.3 * d.prot : d.cal;
const oldPoints = f => ({ fuel: 20 * Math.min(1, Math.round(sum(f.days, d => fuelDay(f, d)) * 100) / 100 / 5), water: 15 * Math.min(1, sum(f.days, d => d.water) / 5) });
// The weeks whose food still counts: this week and every finished week that is not final, while scored below 3.
function oldWeeksOpen() {
  const cur = weekStart(todayIso());
  return [cur].concat(compWeeks().filter(w => !w.final).map(w => w.ws)).filter((w, i, a) => a.indexOf(w) === i && PIDS.some(pid => weekGoals(pid, w).scoring < 3));
}
const oldWeekDates = ws => { const t = todayIso(), out = []; for (let i = 0; i < 7; i++) { const d = addDays(ws, i); if (d <= t) out.push(d); } return out; };
const oldCloseDay = ws => addDays(ws, 7 + GRACE_DAYS); // the day closeWeeks makes the week final
// For closeWeeks: true when the week does not need food, or every person's every day of it was answered by the account
// itself on or after the close day. Version 43: an answer from this phone's cache, or one read before the close day (a
// cached Version 42 phone may have logged since), never makes a result final; the week stays provisional until then.
const oldWeekRead = ws => PIDS.every(pid => weekGoals(pid, ws).scoring >= 3 || finalResult(ws) || oldWeekDates(ws).every(d => d in oldDays(pid) && (oldAt(pid)[d] || '') >= oldCloseDay(ws)));
// closing (closeWeeks): a week due to close also reads again each day the account has not answered for since its close day
async function readOldWeeks(closing) {
  const t = todayIso(), jobs = [];
  PIDS.forEach(pid => oldWeeksOpen().filter(ws => weekGoals(pid, ws).scoring < 3).forEach(ws => {
    const due = closing && t >= oldCloseDay(ws) ? oldCloseDay(ws) : '', want = oldWeekDates(ws).filter(d => !(d in oldDays(pid)) || (due && !((oldAt(pid)[d] || '') >= due)));
    if (want.length) jobs.push(readOldFood(pid, want, due));
  }));
  if (!jobs.length) return;
  // the store gives up on a read after 10 seconds; this is only a backstop so the visit never waits forever. A week
  // whose food could not be read stays provisional and is read again on the next visit.
  await Promise.race([Promise.all(jobs).catch(() => {}), new Promise(r => setTimeout(r, 15000))]);
  bump();
}
