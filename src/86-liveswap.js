/* ---------- Version 26: a swap reaches the workout in progress ---------- */
// One way in for every swap of a lift on a day: the live Swap list, Taken, Not feeling this, a tip's "Do it" and Apply
// in the coach chat. Sets already logged stay as they are: when the exercise being swapped out has sets, it is cut to
// the sets it has and the new one is added right after it, from its first set. With no sets yet it is a plain swap.
// Everything lives in the day's draft (the same one the live save reads), and every change bumps the draft's
// updatedAt, so an older copy of the draft (the account's mirror, another tab) never wins over it.
const SWAP_UNDO_MS = 10000;
const SWAP_F = ['swaps', 'split', 'cut', 'eqs', 'taken', 'park', 'wlist']; // Version 44 (V44-2): what a swap touches in the day's draft; a field missing from a saved copy was not there
const swapSnap = d => { const o = {}; SWAP_F.forEach(k => { o[k] = d[k] === undefined ? undefined : JSON.parse(JSON.stringify(d[k])); }); return o; };
// Version 44: the day's workout put back as it was before a change (Undo), field by field. V44-2: a field the copy does
// not have goes (a saved copy drops the ones that were not there). V44-25: sets logged since are never taken back: they
// stay as they are now, and an exercise that has some stays in the list.
function draftBack(date, d, fields, before) {
  const cur = d.ex || {}, b = before || {};
  fields.forEach(k => { if (b[k] === undefined) delete d[k]; else d[k] = logClone(b[k]); }); if (!d.swaps) d.swaps = {}; if (!d.ex) d.ex = {};
  if (fields.includes('ex')) Object.keys(Object.assign({}, cur, d.ex)).forEach(k => { if (setsLogged({ ex: cur }, k) || setsLogged(d, k)) { if (cur[k]) d.ex[k] = cur[k]; else delete d.ex[k]; } });
  const kind = kindFor(date, d); if (DAYS[kind]) {
    if (d.wm) liveFreeze(date); // a workout started since keeps a list of its own
    const have = plannedFor(date, kind, Object.assign({}, d, { ex: {} }), true).map(p => p.key); // what the list holds by itself
    Object.keys(d.ex).filter(k => EX[k] && setsLogged(d, k) && !have.includes(k)).forEach(k => {
      if (liveListOf(d)) d.wlist.list = d.wlist.list.concat([{ base: k, key: k, added: true }]); else d.split = (Array.isArray(d.split) ? d.split : []).filter(x => x.key !== k).concat([{ after: '', key: k, from: null }]);
      d.eqs = Object.assign({}, d.eqs, { [k]: (d.eqs || {})[k] || eqOf(k) });
    });
  }
  d.recovered = false; d.updatedAt = Date.now(); persistDrafts();
}
function swapCut(m, key) { const e = m.ex[key]; if (!e) return 0; let last = -1; e.reps.forEach((r, i) => { if (r !== '' && r != null) last = i; }); return last + 1; }
// The day's slot for an exercise: by its key, else by its base.
function swapSlot(date, ex) { const m = model(date), kind = kindFor(date, m); if (!DAYS[kind]) return null; const s = plannedFor(date, kind, m, true); return s.find(x => x.key === ex) || s.find(x => x.base === ex) || null; }
// Swap one slot of a day. Returns the draft as it was (for Undo), or null when nothing changed.
function daySwap(date, base, to) {
  if (!EX[to] || !validIso(date)) return null;
  const m0 = model(date), kind = kindFor(date, m0); if (!DAYS[kind]) return null;
  const slots = plannedFor(date, kind, m0, true), p = slots.find(x => x.base === base); if (!p || p.key === to) return null;
  if (slots.some(x => x !== p && x.key === to)) return null; // already in today's workout
  const d = draft(date), snap = swapSnap(d), done = swapCut(d, p.key); daySwap.from = p.key; // version 33: the live screen follows only a swap of the exercise on it
  if (done > 0) {
    d.cut = Object.assign({}, d.cut, { [p.key]: done });
    d.split = (Array.isArray(d.split) ? d.split : []).filter(x => x.key !== to).concat([{ after: p.after || p.base, key: to, from: p.key }]);
  } else d.swaps[base] = to;
  d.eqs = Object.assign({}, d.eqs, { [to]: eqOf(to) });
  d.recovered = false; d.updatedAt = Date.now(); persistDrafts();
  return snap;
}
// The live screen follows a swap at once: the new exercise is on screen, from its first set.
// Version 33: only when the exercise swapped out is the one on screen (or the one coming after this rest); any other
// swap leaves the screen on the same exercise and set.
function liveFollow(to) {
  if (!wm || wm.plan.kind !== 'lift') return;
  const from = daySwap.from || null; daySwap.from = null;
  const onIt = wm.i >= 0 && (!from || wm.cur === from), restOn = wm.rest && from && wm.rest.toKey === from;
  if (onIt && !(wm.view === 'rest' && wm.rest && wm.rest.toKey !== from)) wmGoKey(to);
  wm.takenOpen = false; wm.nfOpen = false; wm.swap = false; wm.edit = null; wm.err = '';
  if (!(wm.view === 'rest' && wm.rest) && wm.view !== 'finish') wm.view = 'main';
  if (wm.rest && (restOn || (onIt && wm.view !== 'rest'))) { wm.rest.toKey = to; }
  wmLoadEx(); if (wm.rest) restStore(); if (wm.mini) wmPillDraw(); else wmDraw();
}
const liveOn = (pid, date) => !!(wm && wm.plan.kind === 'lift' && wm.pid === pid && wm.date === date);
function swapUndoOffer(date, snap, to, extra) {
  state.swapUndo = Object.assign({ date, snap, i: null, at: Date.now() }, extra || {});
  toastAction('Swapped to ' + EX[to].name, 'Undo', 'swap-undo', SWAP_UNDO_MS);
}
// a swap in the workout in progress, from any of its buttons
function liveSwap(base, to) {
  if (!wm || wm.plan.kind !== 'lift') return false;
  const i0 = wm.i, snap = daySwap(wm.date, base, to); if (!snap) return false;
  liveFollow(to); swapUndoOffer(wm.date, snap, to, { i: i0 }); return true;
}
ACT['swap-undo'] = async () => {
  const u = state.swapUndo; state.swapUndo = null; if (!u || Date.now() - u.at > SWAP_UNDO_MS + 500) return;
  const t = $('#toast'); if (t) { t.hidden = true; t.classList.remove('act'); }
  const d = state.drafts[u.date];
  if (d && u.snap) draftBack(u.date, d, SWAP_F, u.snap);
  if (u.settingsSwaps) await saveSettings({ swaps: u.settingsSwaps });
  if (u.card) { const cur = getDoc(u.card.path); if (cur && Array.isArray(cur.cards)) await write(u.card.path, Object.assign({}, cur, { cards: cur.cards.map((x, i) => (i === u.card.i ? Object.assign({}, x, { applied: false }) : x)).map(x => { if (x.applied === false) { delete x.appliedAt; delete x.appliedBy; } return x; }) })); }
  if (wm && wm.date === u.date && wm.plan.kind === 'lift') { if (isNum(u.i)) wm.i = u.i; wm.takenOpen = false; wm.nfOpen = false; wm.swap = false; if (wm.rest) { wm.rest.to = wm.i; restStore(); } wmLoadEx(); if (wm.mini) { wmPillDraw(); render(); } else wmDraw(); }
  else render();
  if (typeof chatRedraw === 'function') chatRedraw();
  toast('Swap undone.');
};
// the live buttons
ACT['wm-takeswap'] = el => { const p = wmSlots()[wm.i]; if (!p) return; const d = draft(wm.date), before = swapSnap(d); takenNote(p.key); if (!liveSwap(el.dataset.base, el.dataset.to)) { wm.takenOpen = false; wmLoadEx(); wmDraw(); return; } if (state.swapUndo && state.swapUndo.snap) state.swapUndo.snap.taken = before.taken; };
ACT['wm-nfswap'] = el => { if (!liveSwap(el.dataset.base, el.dataset.to)) { wm.nfOpen = false; wmLoadEx(); wmDraw(); } };
ACT['wm-swapto'] = el => { const p = wmSlots()[wm.i]; if (p && el.dataset.to === p.base && p.key !== p.base && !swapCut(wmM(), p.key)) { const d = draft(wm.date), snap = swapSnap(d); daySwap.from = p.key; if (liveListOf(d)) d.swaps[p.base] = p.base; else delete d.swaps[p.base]; d.recovered = false; persistDrafts(); const i0 = wm.i; liveFollow(p.base); swapUndoOffer(wm.date, snap, p.base, { i: i0 }); return; } if (!liveSwap(el.dataset.base, el.dataset.to)) { wm.swap = false; wmDraw(); } };
// Apply in the coach chat: a swap for today reaches the workout in progress (or the day's lift log) at once
const _chatApply = ACT['chat-apply'];
ACT['chat-apply'] = async el => {
  const cx = chatCtx(), who = cx && cx.who, mid = el.dataset.m, ci = Number(el.dataset.c), path = chatPath(who, mid), cur = getDoc(path), c = cur && cur.cards && cur.cards[ci];
  if (!c || c.applied || c.kind !== 'swap') return _chatApply(el);
  if (who === 'team' || c.pid !== me()) return;
  const date = todayIso(), p = swapSlot(date, c.from), live = liveOn(me(), date);
  const prevSettings = JSON.parse(JSON.stringify(state.settings.swaps || {}));
  if (c.when === 'always') { if (!(await saveSettings({ swaps: Object.assign({}, state.settings.swaps, { [c.from]: c.to }) }))) return; }
  else if (!p) { toast(EX[c.from].name + ' is not in today\'s workout.'); return; }
  let snap = null; if (p && (live || c.when !== 'always' || state.drafts[date]) && !(c.when === 'always' && setsLogged(model(date), p.key))) snap = daySwap(date, p.base, c.to); // version 33: a started exercise stays as logged
  const cards = cur.cards.map((x, i) => (i === ci ? Object.assign({}, x, { applied: true, appliedAt: new Date().toISOString(), appliedBy: me() }) : x));
  if (!(await write(path, Object.assign({}, cur, { cards })))) return;
  const i0 = live ? wm.i : null; if (live && snap) liveFollow(c.to);
  render(); chatRedraw();
  swapUndoOffer(date, snap, c.to, { i: i0, card: { path, i: ci }, settingsSwaps: c.when === 'always' ? prevSettings : null });
};
