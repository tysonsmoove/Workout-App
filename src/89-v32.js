/* ---------- Version 32 ---------- */
// Item 1 (the tab bar coming back from another app) is in 64-dock.js, and its coach setting in 89-v31.js (tab_bar).

/* --- 3: the Today card does not repeat the plan ---
   With today's plan showing above it, the check-in folds into one row: the choice the plan starts from ("Feeling
   strong ›"). A tap opens the other choices. Without a plan the list shows as before. */
const v32PlanShown = (pid, date) => !!planRowHTML(pid, date);
const _checkinHTMLV31 = checkinHTML;
checkinHTML = function () {
  const pid = me(), date = state.selDate, open = !!(state.ci && state.ci.date === date && state.ci.pid === pid);
  if (open || state.ciAll === date + ':' + pid || !v32PlanShown(pid, date)) return _checkinHTMLV31();
  const sg = ciFrom(pid, date), c = ciList(pid).find(x => x[0] === sg.choice); if (!c) return _checkinHTMLV31();
  return '<div class="stack ci" id="checkin" data-folded="1"><button type="button" class="cic cifold" id="ciFold" data-a="ci-unfold" aria-expanded="false" aria-label="How are you feeling? ' + esc(c[2]) + '. Show the other choices.">' +
    '<span class="ci-i" aria-hidden="true">' + c[1] + '</span><span class="ci-t"><b>' + esc(c[2]) + '</b></span><span class="chev" aria-hidden="true"></span></button></div>';
};
ACT['ci-unfold'] = () => { state.ciAll = state.selDate + ':' + me(); render('#checkin [data-a="ci-pick"]'); };

/* --- 4: the Coach tab, less clutter ---
   The coach's offers (deload, rotate, raise the goal, switch back) ride in the morning hello as one message with their
   buttons. With no hello on screen, two or more offers fold into one "3 suggestions ›" row that opens in place. One
   offer alone stays the single closed line it was. */
function v32HelloOn(pid) { return coachWho() !== 'team' && !chatOff() && !lockShowing() && (!!helloFor(pid) || chatToday(pid).some(m => m.hello)); }
function v32OfferRows() { // the offers as the Coach card draws them: [{ attrs, body }]
  const h = _coachOffersHTMLV31(); if (!h) return [];
  const t = document.createElement('template'); t.innerHTML = h;
  return Array.from(t.content.querySelectorAll('details.coachrow')).map(d => { const at = Array.from(d.attributes).filter(a => a.name !== 'class' && a.name !== 'open').map(a => a.name + '="' + esc(a.value) + '"').join(' '); return { attrs: at, body: d.querySelector('.coachbody').innerHTML }; });
}
const _coachOffersHTMLV31 = coachOffersHTML;
coachOffersHTML = function () {
  const h = _coachOffersHTMLV31(); if (!h) return h;
  if (v32HelloOn(me())) return ''; // they are in the hello
  const n = (h.match(/<details class="plain coachrow"/g) || []).length; if (n < 2) return h;
  return h.replace(/^(<section class="card coach" id="coach"[^>]*>)/, '$1<details class="plain coachsum" id="coachSum"' + (state.coachSumOpen ? ' open' : '') + '><summary><span class="eyebrow">Coach</span> <span id="coachSumText">' + n + ' suggestions</span><span class="chev" aria-hidden="true"></span></summary><div class="stack coachsumbody">').replace(/<\/section>$/, '</div></details></section>');
};
document.addEventListener('toggle', e => { if (e.target && e.target.id === 'coachSum') state.coachSumOpen = e.target.open; }, true);
const _chatListInnerV31 = chatListInner;
chatListInner = function (who) {
  const h = _chatListInnerV31(who); if (who === 'team' || who !== me() || state.tab !== 'coach' || chatSheetOpen() || !v32HelloOn(who)) return h;
  const rows = v32OfferRows(); if (!rows.length) return h;
  const box = '<div class="hsugs" id="coach" aria-label="Coach suggestions"><p class="ctext hsuglead">' + (rows.length === 1 ? 'One thing for you:' : rows.length + ' things for you:') + '</p>' + rows.map(r => '<div class="hsug" ' + r.attrs + '>' + r.body + '</div>').join('') + '</div>';
  const m = /<div[^>]*class="cmsg coach[^"]*hellomsg[^"]*"[^>]*>[\s\S]*?<p class="ctext">[\s\S]*?<\/p>/.exec(h);
  return m ? h.slice(0, m.index + m[0].length) + box + h.slice(m.index + m[0].length) : h;
};

// version 43: section 6 (build-your-own chain orders for the coach's food search) is gone with the food log.
