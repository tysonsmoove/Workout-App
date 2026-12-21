/* ---------- Version 26: the Coach tab ---------- */
// Top to bottom: the large title, Me / Team, today's plan from the coach, "What the coach knows", the coach's offers and
// weekly note, then the chat in bubbles. The composer is pinned above the tab bar (above the keyboard while typing).
// Drawing it writes nothing: every change is a tap on Start, Apply, Send or an offer's own button.
const coachWho = () => (state.coachSeg === 'team' ? 'team' : me());
// a time label like Messages: "Today 7:42 AM", "Yesterday 6:10 PM", "Tue 7:00 AM", "Nov 3, 7:00 AM"
function chatWhen(iso) {
  const d = new Date(iso); if (!isFinite(d)) return '';
  const day = tzFmt.format(d), t = todayIso(), tm = tzTime.format(d), back = Math.round((Date.parse(t + 'T00:00:00Z') - Date.parse(day + 'T00:00:00Z')) / 86400000);
  return day === t ? 'Today ' + tm : back === 1 ? 'Yesterday ' + tm : back > 1 && back < 7 ? DOW[dow(day)] + ' ' + tm : MON[Number(day.slice(5, 7)) - 1] + ' ' + Number(day.slice(8)) + ', ' + tm;
}
const CHAT_GAP = 15 * 60000; // a new time group (and a new "session") after 15 quiet minutes
// one bubble. Coach and the other person on the left, you on the right. The first coach reply of a session says who wrote it.
function bubbleHTML(who, m, label) {
  const mine = m.role !== 'coach' && (who !== 'team' || !m.by || m.by === me()), side = m.role === 'coach' ? 'coach' : mine ? 'mine' : 'them';
  const name = side === 'them' ? (P(m.by) ? P(m.by).name : '') : who === 'team' && side === 'coach' ? 'Coach' : '';
  return '<div class="cmsg ' + side + (m.tip ? ' tipmsg' : '') + '" data-id="' + esc(m.id) + '">' + (name ? '<span class="cwho tiny">' + esc(name) + '</span>' : '') +
    (m.quote ? '<blockquote class="cquote tiny">' + esc(m.quote) + '</blockquote>' : '') + '<p class="ctext">' + esc(m.text).replace(/\n/g, '<br>') + '</p>' +
    (m.cards || []).map((c, i) => c.kind === 'log' || c.kind === 'done' ? logCardHTML(who, m, c, i) : '<div class="ccard' + (c.applied ? ' done' : '') + '" data-kind="' + esc(c.kind) + '"><span>' + esc(c.title) + '</span>' + (c.applied ? '<span class="chip good">Applied</span>' : '<button type="button" class="small tint" data-a="chat-apply" data-m="' + esc(m.id) + '" data-c="' + i + '">Apply</button>') + '</div>').join('') +
    '</div>' + (m.role === 'coach' && m.mem && m.mem.ops && m.mem.ops.length && who !== 'team' ? memTagHTML(m) : '');
}
function threadHTML(who) {
  const msgs = chatToday(who); let prev = 0, h = ''; // version 28: today's messages only
  msgs.forEach((m, i) => {
    const t = Date.parse(m.at) || 0;
    if (!prev || t - prev >= CHAT_GAP) h += '<div class="ctime tiny muted">' + esc(chatWhen(m.at)) + '</div>';
    prev = t;
    h += bubbleHTML(who, m);
    if (m.cut) h += '<p class="tiny muted chatcut"><span>That reply was cut short.</span>' + (i === msgs.length - 1 && !chatBusy[who] ? ' <button type="button" class="small tint" data-a="chat-send" data-text="Your last reply was cut short. Finish it.">Get the rest</button>' : '') + '</p>'; // Version 44 (V44-11)
  });
  return h;
}
const chatEmptyText = who => (who === 'team' ? 'Plan things together here: a partner day at the Healthplex, a walk, an easy week.' : 'Ask anything about your training. The coach knows your log, plans and scores.');
// version 29: the coach acts for you in your own chat, with Undo; the Team chat still asks with Apply
// version 43: the app tracks workouts only, so the Team line no longer names food
const chatPrivacyLine = who => 'Coach is the app\'s AI coach. ' + (who === 'team' ? 'Shared stats only: no sleep or weight. A plan for you both changes only when you tap Apply.'
  : 'It logs and changes things for you; tap Undo on any change. Your chat isn\'t shown to ' + esc(P(otherPid(me())).name) + '.');
const chatOff = () => !caps.sample || state.chatNote === 'off';
// the thread, the typing bubble and the notes: the part of the chat that changes while a reply comes in
function chatListInner(who) {
  const msgs = chatToday(who), busy = !!chatBusy[who], live = state.chatLive && state.chatLive.who === who ? state.chatLive.text : '';
  return (msgs.length ? threadHTML(who) : '<p class="muted tiny" id="chatEmpty">' + chatEmptyText(who) + '</p>') +
    // version 28: "Coach is typing" with the dots moving after it; the reply's words replace it as they arrive
    (busy ? '<div class="cmsg coach typing" id="chatTyping"><p id="chatLive">' + esc(live) + '</p><span class="typingl" id="chatTypingL" aria-label="Coach is typing…"' + (live ? ' hidden' : '') + '>Coach is typing<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></span></div>' : '') +
    (state.chatToolNote && state.chatToolNote.who === who && !busy ? '<p class="tiny muted chatwhy" id="chatToolNote">Details: ' + esc(state.chatToolNote.text) + '</p>' : '') +
    (state.chatNote === 'busy' ? '<p class="banner" id="chatBusyNote"><span>Try again in a minute. If it keeps saying this, your Claude usage limit has to reset first.</span>' + chatWhyHTML() + '<button type="button" class="small tint" data-a="chat-again">Ask again</button></p>'
      : state.chatNote === 'failed' ? '<p class="banner" id="chatFail"><span>The coach couldn\'t answer that time.</span>' + chatWhyHTML() + '<button type="button" class="small tint" data-a="chat-again">Ask again</button></p>' : '');
}
const chatWhyHTML = () => (state.chatWhy ? '<span class="tiny chatwhy" id="chatWhy">Details: ' + esc(state.chatWhy) + '</span>' : '');
// which suggested questions: the ones about the lift on screen while a lift is running
function chatChipSet(who) {
  if (who === 'team') return 'team'; if (!wm || wm.pid !== who || wm.saved || wm.plan.kind !== 'lift') return 'me';
  const p = wmSlots()[wm.i]; if (!p) return 'liveWarm'; const s = wmSets(p); return s.next < 0 ? 'liveDone' : s.done ? 'liveOn' : 'liveNew';
}
const chatChipsHTML = who => '<div class="chips" id="chatChips">' + CHAT_CHIPS[chatChipSet(who)].map(t => '<button type="button" data-a="chat-send" data-text="' + esc(t) + '"' + (chatBusy[who] ? ' disabled' : '') + '>' + esc(t) + '</button>').join('') + '</div>';
const chatOffHTML = () => '<p class="banner" id="chatOff">The coach can\'t answer right now. Everything else works as usual.</p>';
function chatGrow(t) { if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(140, Math.max(40, t.scrollHeight)) + 'px'; }

/* --- the tab --- */
function coachTodayHTML(pid) {
  const t = todayIso(), di = dayInfo(pid, t), p = planFor(pid, t), f = ciFrom(pid, t);
  let h = '<section class="card stack" id="coachToday"><div class="row between"><h3>Today</h3><span class="tiny muted">' + esc(nice(t)) + '</span></div>';
  if (di.logged) return h + '<p class="tiny" id="coachTodayLine">Done for today. ' + esc(dayLineText(pid, t)) + '</p></section>';
  if ((p && p.plan === 'rest') || f.choice === 'rest') {
    const why = p && p.plan === 'rest' ? (p.by === 'coach' ? 'The coach planned rest: recovery is when the work sticks.' : 'You planned rest. Recovery counts toward the week, too.') : 'Rest today. Recovery counts toward the week, too.';
    return h + '<p class="tiny" id="coachTodayLine">' + esc(why) + '</p></section>';
  }
  const pv = ciPreview(pid, t, f.choice, f.opt), nx = coachNext(pid, t)[0];
  const lines = P(pid).plan === 'program' ? (nx && nx.list || []).slice(0, 3).map(x => x.name + ' ' + (x.sets[0] ? (x.sets[0].w == null ? 'bodyweight' : x.sets[0].w) + ' × ' + x.sets[0].r : '')) : (nx && nx.why || []).slice(0, 1);
  return h + '<p class="tiny"><b id="coachTodayTitle">' + esc(pv.title || (nx && nx.name) || 'Your pick') + '</b></p>' + (lines.length ? '<ul class="cnlines tiny" id="coachTodayList">' + lines.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') +
    '<button type="button" class="primary" id="coachStart" data-a="plan-start">Start</button></section>';
}
function renderCoach() {
  const pid = me(), who = coachWho(), off = chatOff();
  let h = '<div class="seg segctl" role="group" aria-label="Chat" id="coachSeg">' + [['me', 'Me'], ['team', 'Team']].map(o => { const on = (who === 'team') === (o[0] === 'team'); return '<button type="button" data-a="coach-seg" data-v="' + o[0] + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '">' + o[1] + '</button>'; }).join('') + '</div>';
  if (who !== 'team') {
    h += coachPinHTML(pid);
    h += coachOffersHTML() + coachNoteHTML(pid).replace('class="stack cnote"', 'class="card stack cnote"');
  }
  h += '<section class="chatthread" id="coachChat" data-who="' + esc(who) + '" aria-label="' + (who === 'team' ? 'Team chat' : 'Coach chat') + '">';
  if (off) return h + chatOffHTML() + '</section>';
  h += '<div class="chatlist" id="chatList" aria-live="polite">' + chatListInner(who) + '</div><p class="tiny muted chatpriv">' + chatPrivacyLine(who) + '</p></section>';
  h += '<button type="button" class="chatjump" id="chatJump" data-a="chat-jump" aria-label="Jump to the newest message" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg><i class="jdot" id="chatJumpDot" hidden></i></button>';
  h += '<div class="composer" id="composer">' + chatChipsHTML(who) + chatPhotoChip(who) +
    '<div class="chatin">' + chatPhotoBtn(who) + '<textarea id="chatText" class="plaintext" data-form="chat" data-k="text" rows="1" maxlength="1000" placeholder="' + (who === 'team' ? 'Message the team' : 'Message the coach') + '" aria-label="Message">' + esc((state.forms.chat || {}).text || '') + '</textarea>' +
    '<button type="button" class="sendbtn" id="chatSend" data-a="chat-send" data-keepfocus aria-label="Send"' + (chatBusy[who] ? ' disabled' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></div></div>';
  return h;
}
/* --- Version 28: nothing to scroll back up for --- */
// Today's plan is a slim bar pinned under the title: "Today: Full Body B · Start" (the rest-day reason on a rest day).
// A tap opens the full card under it; scrolling folds it again.
function coachPinText(pid) {
  const t = todayIso(), di = dayInfo(pid, t), p = planFor(pid, t), f = ciFrom(pid, t);
  if (di.logged) return { text: 'Done for today', start: false };
  if ((p && p.plan === 'rest') || f.choice === 'rest') return { text: p && p.plan === 'rest' && p.by === 'coach' ? 'Rest: the coach planned recovery' : p && p.plan === 'rest' ? 'Rest: you planned recovery' : 'Rest: recovery counts too', start: false };
  const pv = ciPreview(pid, t, f.choice, f.opt), nx = coachNext(pid, t)[0];
  return { text: pv.title || (nx && nx.name) || 'Your pick', start: true };
}
function coachPinHTML(pid) {
  const x = coachPinText(pid), open = !!state.coachPinOpen;
  return '<div class="cpin' + (open ? ' open' : '') + '" id="coachPin"><div class="cpin-bar"><button type="button" class="cpin-t" id="coachPinBtn" data-a="coach-pin" aria-expanded="' + open + '" aria-controls="coachToday"><span class="eyebrow">Today</span> <span id="coachPinText">' + esc(x.text) + '</span><span class="chev" aria-hidden="true"></span></button>' +
    (x.start ? '<button type="button" class="small tint" id="coachPinStart" data-a="plan-start">Start</button>' : '') + '</div>' + (open ? coachTodayHTML(pid) : '') + '</div>';
}
ACT['coach-pin'] = () => { state.coachPinOpen = !state.coachPinOpen; state.coachPinY = null; const box = $('#coachPin'); if (box) box.outerHTML = coachPinHTML(me()); requestAnimationFrame(() => requestAnimationFrame(() => { state.coachPinY = window.scrollY; })); }; // measured after the card is drawn: the browser may shift the page to keep the chat in place
function coachPinFold() { if (!state.coachPinOpen || state.tab !== 'coach' || state.coachPinY == null) return; if (Math.abs(window.scrollY - (state.coachPinY || 0)) < 24) return; state.coachPinOpen = false; const box = $('#coachPin'); if (box) { box.outerHTML = coachPinHTML(me()); } }
// how far the page is from its end; the jump button shows when the newest message is out of sight
const chatNearEnd = () => state.tab !== 'coach' || document.documentElement.scrollHeight - (window.scrollY + window.innerHeight) < 160;
function chatJumpShow() {
  const b = $('#chatJump'); if (!b) return; const far = !chatNearEnd(); b.hidden = !far;
  if (!far) state.chatJumpDot = false; const d = $('#chatJumpDot'); if (d) d.hidden = !state.chatJumpDot;
}
ACT['chat-jump'] = () => { state.chatJumpDot = false; chatScroll(); chatJumpShow(); };
// a tap on the title bar goes to the top of today's chat (on the Coach tab)
function coachTitleTap(e) {
  if (state.tab !== 'coach' || (e.target.closest && e.target.closest('button'))) return;
  const l = $('#chatList'), nb = $('#navbar'), pin = $('#coachPin'); if (!l) return;
  const tb0 = document.documentElement.classList.contains('tabtop') ? $('#tabs') : null, tb = tb0 && tb0.getClientRects().length ? tb0 : null; // Version 43 (V43-12): in Top mode the bar sits between the header and the pin (unless typing hid it)
  const off = (tb ? Math.max(0, tb.getBoundingClientRect().bottom) + 2 : (nb ? nb.getBoundingClientRect().height : 0)) + (pin ? pin.getBoundingClientRect().height : 0) + 8;
  window.scrollTo(0, Math.max(0, window.scrollY + l.getBoundingClientRect().top - off));
}
window.addEventListener('scroll', () => { if (state.tab === 'coach') { coachPinFold(); chatJumpShow(); } }, { passive: true });
document.addEventListener('DOMContentLoaded', () => { const nb = $('#navbar'); if (nb) nb.addEventListener('click', coachTitleTap); });
if (document.readyState !== 'loading') { const nb = document.getElementById('navbar'); if (nb) nb.addEventListener('click', coachTitleTap); }
// at midnight the chat starts fresh, without a tap: the day is looked at twice a minute (drawing writes nothing)
let chatDay = null;
setInterval(() => { const t = todayIso(); if (chatDay && t !== chatDay && state.tab === 'coach' && state.ready && !typing) render(); chatDay = t; }, 30000);
// a reply landing, or the busy note changing: only the thread and the controls that depend on it are redrawn
function coachChatPatch() {
  const who = coachWho(), box = $('#coachChat'); if (!box || box.dataset.who !== who) { render(); return; }
  if (chatOff()) { render(); return; }
  const l = $('#chatList'); if (l) l.innerHTML = chatListInner(who);
  const pc = $('#chatPhotoChip'), pch = chatPhotoChip(who); // V43-16: a photo sent with a message takes its "Photo added" chip with it; V43-21: one whose call failed brings it back
  if (pc && !pch) pc.remove(); else if (!pc && pch) { const ci = $('#composer .chatin'); if (ci) ci.insertAdjacentHTML('beforebegin', pch); }
  const cp = $('#chatChips'), cs = CHAT_CHIPS[chatChipSet(who)]; if (cp && Array.from(cp.children).map(b => b.dataset.text).join('|') !== cs.join('|')) cp.outerHTML = chatChipsHTML(who); // Version 44: sets the coach just logged change which questions fit
  const busy = !!chatBusy[who]; document.querySelectorAll('#chatChips button').forEach(b => { b.disabled = busy; }); const sb = $('#chatSend'); if (sb) sb.disabled = busy;
}
function coachAfter() {
  if (state.coachDot) { state.coachDot = false; tabbarChrome(); }
  chatDay = todayIso(); chatJumpShow();
  const t = $('#chatText'); if (t && !t.dataset.grow) { t.dataset.grow = '1'; chatGrow(t); t.addEventListener('input', () => chatGrow(t)); }
}
ACT['coach-seg'] = el => { const v = el.dataset.v === 'team' ? 'team' : 'me'; if ((state.coachSeg || 'me') === v) return; state.coachSeg = v; state.chatNote = state.chatNote === 'off' ? 'off' : ''; state.chatJumpDot = false; render('[data-a="coach-seg"][data-v="' + v + '"]'); chatScroll(); chatJumpShow(); };
// the send button keeps the keyboard up, the way Messages does
document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('[data-keepfocus]') && document.activeElement && document.activeElement.id === 'chatText') e.preventDefault(); });
// the one coach line on Train's Today card; a tap opens the Coach tab
function coachLineText(pid) {
  const mon = noteWeek(), n = mon ? noteOf(pid, mon) : null; if (n) return n.ahead || n.well;
  if (P(pid).plan === 'program') { const st = deloadState(); if (st === 'offer') return 'A lighter deload week is on offer.'; if (st === 'on') return 'Deload week: 2 sets at about 90%.'; }
  const nd = goalNudge(pid); if (nd) return nd.kind === 'lift' ? 'Three weeks with 3 lifts: raise your lift goal?' : 'Three full weeks in a row: raise your goal?';
  const nx = coachNext(pid, todayIso())[0]; if (!nx) return '';
  const first = nx.list && nx.list[0]; return nx.name + ' next' + (first && first.sets[0] ? ': ' + first.name.toLowerCase() + ' ' + (first.sets[0].w == null ? 'bodyweight' : first.sets[0].w) + ' × ' + first.sets[0].r + ' first.' : '.');
}
function coachLineHTML(pid) {
  const t = coachLineText(pid); if (!t) return '';
  return '<a href="#coach" class="lrow coachline" id="coachLine"><span class="lr-i" aria-hidden="true">' + icon('whistle') + '</span><span class="lr-t"><span class="eyebrow">Coach</span> <span id="coachLineText">' + esc(t) + '</span></span><span class="chev" aria-hidden="true"></span></a>';
}
