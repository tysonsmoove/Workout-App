/* ---------- Version 38: drafts restored from read-only database data ---------- */
// The cause of the dead live-workout buttons (Dec 3): the database hands back read-only (frozen) data. adoptAccount
// restored the account's draft copy with a shallow Object.assign, so the live workout's own parts (d.wm, d.tm, the
// frozen list, the sets) stayed the read-only originals, and every live button that writes to them threw
// ("Attempted to assign to readonly property"). 00-core.js now copies every document as it arrives (dbCopy).
// A draft that is already read-only when the page loads (or when live mode opens) is repaired here: it is replaced
// with a deep copy, so nothing in it is lost.
function deepWritable(v, seen) {
  if (v == null || typeof v !== 'object') return true;
  seen = seen || new Set(); if (seen.has(v)) return true; seen.add(v);
  if (Object.isFrozen(v) || Object.isSealed(v) || !Object.isExtensible(v)) return false;
  for (const k of Object.keys(v)) {
    const ds = Object.getOwnPropertyDescriptor(v, k);
    if (ds && 'value' in ds && !ds.writable) return false;
    if (!deepWritable(v[k], seen)) return false;
  }
  return true;
}
// every draft on this phone, or one day's: returns how many were repaired
function draftsThaw(date) {
  let n = 0;
  PIDS.forEach(pid => {
    const all = state.draftsBy[pid]; if (!all) return;
    if (!deepWritable(all)) { state.draftsBy[pid] = dbCopy(all); n++; }
    const m = state.draftsBy[pid];
    Object.keys(m).forEach(k => { if (date && k !== date) return; if (!deepWritable(m[k])) { m[k] = dbCopy(m[k]); n++; } });
  });
  if (n) { v38.thawed += n; try { persistDrafts(); } catch (e) { /* kept in memory */ } }
  return n;
}
const v38 = { thawed: 0 };
// after the account's drafts are adopted (load), before a live workout comes back
const _v38adopt = adoptAccount;
adoptAccount = function () { const r = _v38adopt.apply(this, arguments); draftsThaw(); return r; };
// before live mode opens (Start, Resume, the reload's own come-back) and before the pill brings it back
const _v38open = wmOpen;
wmOpen = function () { try { draftsThaw(state.selDate); } catch (e) { console.error(e); } return _v38open.apply(this, arguments); };
const _v38max = ACT['wm-max'];
ACT['wm-max'] = function () { try { if (wm) draftsThaw(wm.date); } catch (e) { console.error(e); } return _v38max.apply(this, arguments); };
