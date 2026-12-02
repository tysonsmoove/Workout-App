/* ---------- Version 28: the coach's memory ---------- */
// After a person sends a message in their own chat, the coach can save, change or remove short notes about them on its
// own (no card, no question), the way Claude's memory works: lasting things they said themselves (likes and dislikes,
// aches, schedule, equipment, goals, foods they avoid). The notes live on that person's profile (coachMem), are shown
// only to them (behind their passcode), go into every call in their own chat, and never into the other person's chat,
// the Team chat or the tips. Changes made during a reply are saved with it, as part of the send; the reply then shows
// "Memory updated", and a tap there shows what changed with Undo. "What the coach knows" lists every note to edit.
const MEM_MAX = 60, MEM_LEN = 160, MEM_MERGED = 220;
const memClean = x => String(x == null ? '' : x).replace(/\s+/g, ' ').trim();
function memNotes(pid) {
  const m = P(pid).coachMem, list = m && Array.isArray(m.notes) ? m.notes : [];
  return list.filter(n => n && typeof n.id === 'string' && typeof n.text === 'string' && n.text.trim()).map(n => ({ id: n.id, text: n.text, at: n.at || '', up: n.up || n.at || '' }));
}
const memNewest = list => list.slice().sort((a, b) => ((b.up || '') > (a.up || '') ? 1 : (b.up || '') < (a.up || '') ? -1 : 0));
const MEM_STOP = new Set('a an and the of to in on at for my i im i\'m is are was be it its with not no but or so me since about like likes doesnt doesn\'t dont don\'t do does'.split(' '));
const memWords = t => new Set(memClean(t).toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(' ').filter(w => w && !MEM_STOP.has(w)));
function memSim(a, b) { const x = memWords(a), y = memWords(b); if (!x.size || !y.size) return 0; let n = 0; x.forEach(w => { if (y.has(w)) n++; }); return n / (x.size + y.size - n); }
const memDay = () => todayIso();
// The notes block for the call in their own chat. Notes win over anything learned from the log.
function memNotesBlock(pid) {
  const nm = P(pid).name, o = P(otherPid(pid)).name, list = memNewest(memNotes(pid));
  return '\n\n--- MEMORY NOTES (what ' + nm + ' told you; these win over anything learned from the log) ---\n' + (list.length ? list.map(n => '[' + n.id + '] ' + n.text).join('\n') : '(none yet)') +
    '\nUse the remember tool on your own, with no card and no question, when ' + nm + ' tells you something lasting about themselves: likes and dislikes, injuries and aches, schedule and work hours, equipment preferences, goals, foods they avoid. One short line per note, in their words, e.g. "Doesn\'t like lunges", "Left knee sore since Dec 2", "Lifts after work on Wednesdays". ' +
    'Never save one-off chatter, your own guesses or conclusions, anything about ' + o + ', or anything from the Team chat. When something changes ("knee\'s fine now"), update or remove the old note by its id instead of adding a new one; never add a duplicate. At most ' + MEM_MAX + ' notes: when full, merge similar ones. Do not mention saving unless they ask.';
}
// the one tool: every change goes into this call's working copy, and is saved with the reply
function memTool(pid, cards) {
  if (!cards.mem) { const base = memNotes(pid); cards.mem = { work: base.map(n => Object.assign({}, n)), ops: [] }; }
  const M = cards.mem, other = new RegExp('\\b' + P(otherPid(pid)).name.replace(/[^A-Za-z]/g, '') + '\\b', 'i'), now = () => new Date().toISOString();
  const clean = t => { const x = memClean(t).slice(0, MEM_LEN); if (!x) throw new Error('A note needs a few words.'); if (other.test(x)) throw new Error('Notes are only about ' + P(pid).name + '. Leave out anything about ' + P(otherPid(pid)).name + '.'); return x; };
  return { name: 'remember', description: 'Save, update or remove this person\'s memory notes: lasting things they said about themselves (see MEMORY NOTES for what counts and what never does). add: new one-line notes. update: [{id, text}] to change a note that is no longer right. remove: [ids] of notes that are no longer true. Saved with their message; no card, no question.',
    inputSchema: { type: 'object', properties: { add: { type: 'array', items: { type: 'string' } }, update: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, text: { type: 'string' } }, required: ['id', 'text'] } }, remove: { type: 'array', items: { type: 'string' } } } },
    execute: i => {
      const done = [], find = id => M.work.find(n => n.id === String(id || ''));
      (Array.isArray(i.remove) ? i.remove : []).slice(0, 20).forEach(id => { const n = find(id); if (!n) throw new Error('No note with id ' + id + '.'); M.work = M.work.filter(x => x !== n); M.ops.push({ op: 'remove', id: n.id, text: n.text, at: n.at }); done.push('removed ' + n.id); });
      (Array.isArray(i.update) ? i.update : []).slice(0, 20).forEach(u => { const n = find(u && u.id); if (!n) throw new Error('No note with id ' + (u && u.id) + '.'); const t = clean(u.text); if (t === n.text) return; M.ops.push({ op: 'update', id: n.id, from: n.text, text: t }); n.text = t; n.up = now(); done.push('updated ' + n.id); });
      (Array.isArray(i.add) ? i.add : []).slice(0, 10).forEach(a => {
        const t = clean(a), same = M.work.find(n => n.text.toLowerCase() === t.toLowerCase()); if (same) { done.push('already saved as ' + same.id); return; }
        const near = M.work.map(n => ({ n, s: memSim(n.text, t) })).sort((x, y) => y.s - x.s)[0];
        if (near && near.s >= 0.75) { M.ops.push({ op: 'update', id: near.n.id, from: near.n.text, text: t }); near.n.text = t; near.n.up = now(); done.push('updated ' + near.n.id + ' (it said nearly the same)'); return; } // no duplicates
        const n = { id: 'm' + uid(), text: t, at: now(), up: now() }; M.work.push(n); M.ops.push({ op: 'add', id: n.id, text: t, at: n.at }); done.push('added ' + n.id);
      });
      return { ok: true, done, notes: M.work.length, max: MEM_MAX, full: M.work.length >= MEM_MAX ? 'Memory is full: merge similar notes with update and remove.' : undefined };
    } };
}
// Over the cap, the two most alike notes become one (oldest id kept), until it fits.
function memCap(list, ops) {
  while (list.length > MEM_MAX) {
    let best = null; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const s = memSim(list[i].text, list[j].text); if (!best || s > best.s) best = { i, j, s }; }
    const a = list[best.i], b = list[best.j], keep = (a.at || '') <= (b.at || '') ? a : b, drop = keep === a ? b : a;
    const text = (keep.text + '; ' + drop.text).slice(0, MEM_MERGED), from = [Object.assign({}, keep), Object.assign({}, drop)];
    keep.text = text; keep.up = new Date().toISOString(); list.splice(list.indexOf(drop), 1); ops.push({ op: 'merge', id: keep.id, text, from });
  }
  return list;
}
// Saved with the reply: the changes are replayed onto the notes as they are now (the other phone may have edited one).
async function memCommit(pid, M) {
  const list = memNotes(pid), ops = [];
  M.ops.forEach(o => {
    const n = list.find(x => x.id === o.id);
    if (o.op === 'add' && !n) { list.push({ id: o.id, text: o.text, at: o.at, up: o.at }); ops.push(o); }
    else if (o.op === 'update' && n) { ops.push(Object.assign({}, o, { from: n.text })); n.text = o.text; n.up = new Date().toISOString(); }
    else if (o.op === 'remove' && n) { list.splice(list.indexOf(n), 1); ops.push(Object.assign({}, o, { text: n.text, at: n.at })); }
  });
  memCap(list, ops);
  if (!ops.length) return [];
  return (await saveProfile(pid, { coachMem: { v: 1, notes: list } })) ? ops : null;
}
// Undo, newest change first: what was added goes, what was changed or merged goes back, what was removed comes back.
function memUndoList(list, ops) {
  ops.slice().reverse().forEach(o => {
    const n = list.find(x => x.id === o.id);
    if (o.op === 'add') { if (n) list.splice(list.indexOf(n), 1); }
    else if (o.op === 'update') { if (n) n.text = o.from; }
    else if (o.op === 'remove') { if (!n) list.push({ id: o.id, text: o.text, at: o.at, up: o.at }); }
    else if (o.op === 'merge') { if (n) Object.assign(n, o.from[0]); if (!list.find(x => x.id === o.from[1].id)) list.push(Object.assign({}, o.from[1])); }
  });
  return list;
}
const memOpText = o => o.op === 'add' ? 'Saved: ' + o.text : o.op === 'remove' ? 'Removed: ' + o.text : o.op === 'merge' ? 'Merged: ' + o.from.map(f => f.text).join(' + ') : 'Changed: ' + o.from + ' → ' + o.text;
const memTagHTML = m => (m.mem.undone ? '<span class="memtag tiny undone" data-m="' + esc(m.id) + '">Memory change undone</span>' : '<button type="button" class="memtag tiny" data-a="mem-show" data-m="' + esc(m.id) + '">Memory updated</button>');
OV.memchg = {
  html: o => {
    const cur = getDoc(chatPath(me(), o.m)), ops = cur && cur.mem ? cur.mem.ops : [], undone = !!(cur && cur.mem && cur.mem.undone);
    return '<div class="ov" role="dialog" aria-modal="true" aria-label="Memory updated" id="memChg">' + ovHead('Memory updated', 'What the coach saved from this message') +
      '<ul class="stack memops" id="memOps">' + ops.map(x => '<li>' + esc(memOpText(x)) + '</li>').join('') + '</ul>' +
      (undone ? '<p class="tiny muted">Undone.</p>' : '') + '<div class="row">' + (undone ? '' : '<button type="button" class="small tint" id="memUndo" data-a="mem-undo">Undo</button>') + '<button type="button" class="small" data-a="ov-close">Close</button></div></div>';
  }
};
ACT['mem-show'] = el => { if (coachWho() === 'team') return; openOv({ type: 'memchg', m: el.dataset.m }); };
ACT['mem-undo'] = async () => {
  const o = state.ov; if (!o || o.type !== 'memchg') return; const pid = me(), path = chatPath(pid, o.m), cur = getDoc(path);
  if (!cur || !cur.mem || cur.mem.undone || lockShowing()) return;
  if (!(await saveProfile(pid, { coachMem: { v: 1, notes: memUndoList(memNotes(pid), cur.mem.ops) } }))) return;
  if (!(await write(path, Object.assign({}, cur, { mem: Object.assign({}, cur.mem, { undone: true, undoneAt: new Date().toISOString() }) })))) return;
  closeOv(); chatRedraw(); toast('Memory change undone.');
};
// the coach's tool, in their own chat only (never the Team chat, never behind a lock screen)
const _chatToolsV26 = chatTools;
chatTools = function (who, cards) { const t = _chatToolsV26(who, cards); if (who !== 'team' && who === me() && !lockShowing()) t.push(memTool(who, cards)); return t; };
/* --- the Memory section of "What the coach knows" --- */
function memSectionHTML(o) {
  const pid = me(), list = memNewest(memNotes(pid));
  let h = '<div class="eyebrow">Memory</div><p class="tiny muted">Things you told the coach. They win over what it learned from your log. Only you see them.</p><div class="stack" id="memList">';
  if (!list.length) h += '<p class="tiny muted" id="memEmpty">Nothing yet. When you tell the coach something lasting, like a sore knee or a food you skip, it is saved here.</p>';
  list.forEach(n => {
    if (o.memEdit === n.id) { h += '<div class="ckrow memrow" data-id="' + esc(n.id) + '"><input type="text" id="memEd" data-ovf="memText" maxlength="' + MEM_LEN + '" value="' + esc(o.memText != null ? o.memText : n.text) + '" aria-label="Note"><div class="row"><button type="button" class="small tint" data-a="mem-save">Save</button><button type="button" class="small" data-a="mem-cancel">Cancel</button></div></div>'; return; }
    h += '<div class="ckrow memrow" data-id="' + esc(n.id) + '"><span><b class="memtext">' + esc(n.text) + '</b><span class="tiny muted">' + esc(n.up ? nice(tzFmt.format(new Date(n.up))) : '') + '</span></span><div class="row"><button type="button" class="small" data-a="mem-edit" data-id="' + esc(n.id) + '">Edit</button><button type="button" class="small" data-a="mem-del" data-id="' + esc(n.id) + '">Delete</button></div></div>';
  });
  h += '</div>';
  if (list.length) h += o.memClear ? '<div class="banner" id="memClearAsk"><span>Clear all ' + list.length + ' note' + (list.length === 1 ? '' : 's') + '? The coach forgets them.</span><div class="row"><button type="button" class="small danger" id="memClearYes" data-a="mem-clear-yes">Clear all</button><button type="button" class="small" data-a="mem-clear-no">Cancel</button></div></div>'
    : '<div class="row"><button type="button" class="small" id="memClear" data-a="mem-clear">Clear all</button></div>';
  return h;
}
const _knowHtml = OV.coachknow.html;
OV.coachknow.html = o => { const h = _knowHtml(o), i = h.indexOf('<div class="eyebrow">'); return i < 0 ? h : h.slice(0, i) + memSectionHTML(o) + h.slice(i); };
const memSave = async list => { if (lockShowing()) return false; return saveProfile(me(), { coachMem: { v: 1, notes: list } }); };
ACT['mem-edit'] = el => { const o = state.ov; if (!o || o.type !== 'coachknow') return; o.memEdit = el.dataset.id; o.memText = null; o.memClear = false; renderOv(); const i = $('#memEd'); if (i) i.focus(); };
ACT['mem-cancel'] = () => { const o = state.ov; if (!o) return; o.memEdit = null; o.memText = null; renderOv(); };
ACT['mem-save'] = async () => {
  const o = state.ov; if (!o || !o.memEdit) return; const i = $('#memEd'), t = memClean(i ? i.value : o.memText).slice(0, MEM_LEN), list = memNotes(me()), n = list.find(x => x.id === o.memEdit);
  if (!n) { o.memEdit = null; renderOv(); return; } if (!t) { toast('A note needs a few words. Delete it instead.'); return; }
  if (t !== n.text) { n.text = t; n.up = new Date().toISOString(); if (!(await memSave(list))) return; }
  o.memEdit = null; o.memText = null; renderOv();
};
ACT['mem-del'] = async el => { const list = memNotes(me()), next = list.filter(x => x.id !== el.dataset.id); if (next.length === list.length) return; if (await memSave(next)) { renderOv(); toast('Note deleted.'); } };
ACT['mem-clear'] = () => { const o = state.ov; if (!o) return; o.memClear = true; o.memEdit = null; renderOv(); };
ACT['mem-clear-no'] = () => { const o = state.ov; if (!o) return; o.memClear = false; renderOv(); };
ACT['mem-clear-yes'] = async () => { const o = state.ov; if (!o || !o.memClear) return; if (await memSave([])) { o.memClear = false; renderOv(); toast('Memory cleared.'); } };
