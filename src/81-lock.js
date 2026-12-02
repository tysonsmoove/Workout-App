/* ---------- Version 26: a passcode for each profile ---------- */
// Keeps the other profile out of your side of the app. It is not a password for a Claude account.
// On the profile doc: lock = { kind: '4' | '6' | 'custom', iter, salt, hash, rsalt, rhash, hint } (salted PBKDF2 hashes
// only; the hint as typed), lockVer (raised by change, reset, off and "Ask again on all phones"), and lockReset
// ({ at, dev } after "Reset anyway", until the owner taps the banner).
// On this phone only (never in the account log): localStorage ml.rem = { pid: lockVer } for "This is my phone",
// sessionStorage ml.unl = { pid: lockVer } for "unlocked until someone switches away", ml.lockfail for the waits,
// and ml.haslock, a hint that a profile has a passcode so it is covered before the account log arrives.
// Unlocking and remembering write nothing to the account log. Every write here is a tap on Save, Turn Off, Reset or
// Ask Again.
const LOCK_ITER = 150000;
const LOCK_KINDS = [['off', 'Off'], ['4', '4-Digit'], ['6', '6-Digit'], ['custom', 'Custom']];
const RC_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I, O, 0 or 1: easy to read back
const ssGet = (k, d) => { try { const v = sessionStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const ssSet = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode or blocked: memory only */ } };
const lockMem = { unl: {} }; // unlocked in this page, even where sessionStorage is blocked
const profDoc = pid => (state.data[pid] && state.data[pid].profile) || {};
const lockOf = pid => { const l = profDoc(pid).lock; return l && l.hash && l.salt && ['4', '6', 'custom'].includes(l.kind) ? l : null; };
const lockVer = pid => Number(profDoc(pid).lockVer) || 0;
const remMap = () => { const m = lsGet('ml.rem', {}); return m && typeof m === 'object' ? m : {}; };
// Version 30: the iPhone Claude app can empty this page's own storage when the app is closed, so "This is my phone" is
// also kept in the signed-in account's private corner (data/users/<id>/prefs, field rem = { pid: lockVer }). Another
// account has its own corner, so it is never remembered for this profile. It is written only on the unlock tap (and
// cleared by Forget This Phone or a passcode change on this phone); opening the app only reads it.
const acctRemMap = () => { const m = state.acct && state.acct.rem; return m && typeof m === 'object' ? m : {}; };
const remAt = (pid, v) => remMap()[pid] === v || acctRemMap()[pid] === v;
const isRemembered = pid => remAt(pid, lockVer(pid)) && !!lockOf(pid);
function remAcctSet(pid, on) {
  if (!acctPath) return; // no signed-in account store: this phone's storage only (before the account is ready, acctFlush waits for it)
  const m = Object.assign({}, acctRemMap()); if (on) { if (m[pid] === lockVer(pid)) return; m[pid] = lockVer(pid); } else { if (!(pid in m)) return; delete m[pid]; }
  state.acct.rem = m; acctLocal.rem = m; acctFlush(); // written now: the app may be closed right after
}
function remSet(pid, on, acct) { const m = remMap(); if (on) m[pid] = lockVer(pid); else delete m[pid]; lsSet('ml.rem', m); if (!on || acct) remAcctSet(pid, on); }
const unlMap = () => Object.assign({}, ssGet('ml.unl', {}), lockMem.unl);
function unlSet(pid, on) { const m = ssGet('ml.unl', {}); if (on) { m[pid] = lockVer(pid); lockMem.unl[pid] = lockVer(pid); } else { delete m[pid]; delete lockMem.unl[pid]; } ssSet('ml.unl', m); }
const hasLockHint = pid => !!lsGet('ml.haslock', {})[pid];
function lockHintSync() { const h = lsGet('ml.haslock', {}), want = {}; PIDS.forEach(p => { if (lockOf(p)) want[p] = true; }); if (JSON.stringify(h) !== JSON.stringify(want) && (state.ready || state.storage === 'local')) lsSet('ml.haslock', want); }
// Does showing this profile need the passcode first?
function lockNeeded(pid) {
  if (!pid) return false;
  const known = state.storage === 'local' || state.ready || !!(state.gotDoc && state.gotDoc[PATH.profile(pid)]);
  if (!known) return hasLockHint(pid) && !(remMap()[pid] != null) && !(acctRemMap()[pid] != null) && unlMap()[pid] == null; // not loaded yet: a profile seen with a passcode stays covered
  if (!lockOf(pid)) return false;
  const v = lockVer(pid); return !remAt(pid, v) && unlMap()[pid] !== v;
}
/* --- hashing: WebCrypto PBKDF2 (SHA-256), a random salt per profile --- */
const b64e = u8 => btoa(String.fromCharCode.apply(null, Array.from(u8)));
const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const lockCryptoOk = () => !!(window.crypto && crypto.subtle && crypto.getRandomValues);
const randB64 = n => b64e(crypto.getRandomValues(new Uint8Array(n)));
async function pbk(code, salt, iter) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(code)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64d(salt), iterations: iter }, key, 256);
  return b64e(new Uint8Array(bits));
}
const rcNorm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function rcMake() { const r = crypto.getRandomValues(new Uint8Array(12)); let s = ''; for (let i = 0; i < 12; i++) s += RC_ABC[r[i] % RC_ABC.length]; return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8); }
async function lockCheck(pid, code) { const l = lockOf(pid); if (!l || !code) return false; try { return (await pbk(code, l.salt, Number(l.iter) || LOCK_ITER)) === l.hash; } catch (e) { return false; } }
async function lockCheckRc(pid, code) { const l = lockOf(pid), c = rcNorm(code); if (!l || !l.rsalt || c.length !== 12) return false; try { return (await pbk(c, l.rsalt, Number(l.iter) || LOCK_ITER)) === l.rhash; } catch (e) { return false; } }
/* --- the waits: 5 wrong tries, a minute; 10 or more, five minutes. Kept on this phone so a reload does not skip them --- */
const failOf = pid => { const f = lsGet('ml.lockfail', {})[pid]; return f && typeof f === 'object' ? { n: Number(f.n) || 0, until: Number(f.until) || 0 } : { n: 0, until: 0 }; };
function failSet(pid, f) { const all = lsGet('ml.lockfail', {}); if (f) all[pid] = f; else delete all[pid]; lsSet('ml.lockfail', all); lockMem.fail = lockMem.fail || {}; lockMem.fail[pid] = f; }
const failNow = pid => { const f = (lockMem.fail && lockMem.fail[pid] !== undefined ? lockMem.fail[pid] : null) || failOf(pid); return f || { n: 0, until: 0 }; };
function failAdd(pid) { const f = failNow(pid), n = f.n + 1; failSet(pid, { n, until: n >= 10 ? Date.now() + 300000 : n === 5 ? Date.now() + 60000 : 0 }); }
const waitLeft = pid => Math.max(0, Math.ceil((failNow(pid).until - Date.now()) / 1000));
const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

/* --- the number pad and the dots, shared by the lock screen and the set-up sheet --- */
function lockPadHTML(n, val, act, off) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
  return '<div class="pdots" id="padDots" role="img" aria-label="' + val.length + ' of ' + n + ' entered">' + Array.from({ length: n }, (_, i) => '<i class="' + (i < val.length ? 'on' : '') + '"></i>').join('') + '</div>' +
    '<div class="pkeys" role="group" aria-label="Number pad">' + keys.map(k => k === '' ? '<span></span>' : '<button type="button" class="pkey' + (k === 'del' ? ' pdel' : '') + '" data-a="' + act + '" data-k="' + k + '"' + (off ? ' disabled' : '') + ' aria-label="' + (k === 'del' ? 'Delete' : k) + '">' + (k === 'del' ? '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M9 6h11v12H9l-6-6zM12.500 9.500l5 5M17.500 9.500l-5 5"/></svg>' : k) + '</button>').join('') + '</div>';
}
function dotsShake() { const d = $('#padDots') || $('#lockPw'); if (!d || motionOf() === 'off') return; d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake'); }
function dotsFill(val) { const d = $('#padDots'); if (!d) return; d.querySelectorAll('i').forEach((i, k) => i.classList.toggle('on', k < val.length)); d.setAttribute('aria-label', val.length + ' of ' + d.children.length + ' entered'); }

/* --- the lock screen --- */
const lk = { pid: null, input: '', busy: false, step: '', rem: false, t: 0 };
const lockRoot = () => { let r = $('#lock'); if (!r) { r = document.createElement('div'); r.id = 'lock'; r.className = 'lockroot'; r.hidden = true; r.setAttribute('role', 'dialog'); r.setAttribute('aria-modal', 'true'); document.body.appendChild(r); } return r; };
const lockShowing = () => { const r = $('#lock'); return !!(r && !r.hidden); };
// called from render(): true when the page must not be drawn for this profile yet
function lockGate() {
  const pid = state.pid, need = lockNeeded(pid), root = document.documentElement;
  root.classList.toggle('locked', need);
  if (!need) { if (lockShowing()) { lockRoot().hidden = true; lockRoot().innerHTML = ''; } lk.pid = null; lockHintSync(); return false; }
  if (lk.pid !== pid) { lk.pid = pid; lk.input = ''; lk.step = ''; lk.rem = false; }
  main.innerHTML = ''; drawnTab = null; lockDraw(); return true;
}
function lockDraw() {
  const r = lockRoot(), pid = lk.pid, p = P(pid), l = lockOf(pid), wait = waitLeft(pid);
  if (!pid) return;
  r.hidden = false; r.setAttribute('aria-label', 'Passcode for ' + p.name);
  let h = '<div class="lockpane">' + avatarHTML(pid, 'lg');
  if (!l) { // the account log has not arrived yet: a profile seen with a passcode on this phone waits behind this cover
    r.innerHTML = h + '<h2>' + esc(p.name) + '</h2><p class="tiny muted" id="lockLoading">Getting ready</p><button type="button" class="quiet" data-a="lock-cancel">Cancel</button></div>'; return;
  }
  if (lk.step === 'forgot' || lk.step === 'rc' || lk.step === 'reset') {
    h += '<h2>Forgot Passcode?</h2>';
    if (lk.step === 'forgot') h += (l.hint ? '<p id="lockHint">Hint: <b>' + esc(l.hint) + '</b></p>' : '<p class="tiny muted" id="lockNoHint">No hint was set.</p>') +
      '<div class="list card lockopts"><button type="button" class="lrow" data-a="lock-rc" id="lockUseRc"><span class="lr-t">Use Recovery Code</span><span class="chev" aria-hidden="true"></span></button><button type="button" class="lrow" data-a="lock-reset" id="lockReset"><span class="lr-t">Reset Anyway</span><span class="chev" aria-hidden="true"></span></button></div>';
    if (lk.step === 'rc') h += '<p class="tiny muted">The 12-letter code shown when the passcode was made.</p><input type="text" id="lockRc" class="lockin" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX" aria-label="Recovery code" maxlength="20"' + (wait ? ' disabled' : '') + '>' +
      '<button type="button" class="primary" id="lockRcGo" data-a="lock-rc-go"' + (wait ? ' disabled' : '') + '>Unlock</button>';
    if (lk.step === 'reset') h += '<p id="lockResetWhy">This turns off the passcode for ' + esc(p.name) + ' on every phone. ' + esc(p.name) + ' will see that it was reset.</p><button type="button" class="danger" id="lockResetGo" data-a="lock-reset-go">Reset Passcode</button>';
    h += (wait ? '<p class="lockwait" id="lockWait" aria-live="polite">Too many tries. Try again in ' + mmss(wait) + '.</p>' : '') + '<button type="button" class="quiet" data-a="lock-back">Back</button></div>';
    r.innerHTML = h; lockTick(); return;
  }
  h += '<h2 id="lockTitle">Enter Passcode</h2><p class="tiny muted">for ' + esc(p.name) + '</p>';
  if (wait) h += '<p class="lockwait" id="lockWait" aria-live="polite">Too many tries. Try again in ' + mmss(wait) + '.</p>';
  if (l.kind === 'custom') h += '<input type="password" id="lockPw" class="lockin" autocomplete="current-password" autocapitalize="off" spellcheck="false" maxlength="32" aria-label="Passcode"' + (wait ? ' disabled' : '') + '><button type="button" class="primary" id="lockGo" data-a="lock-go"' + (wait ? ' disabled' : '') + '>Unlock</button>';
  else h += lockPadHTML(Number(l.kind), lk.input, 'lock-key', !!wait || lk.busy);
  h += '<label class="remsw"><span>This is my phone. Don\'t ask again here.</span><input type="checkbox" role="switch" id="lockRem"' + (lk.rem ? ' checked' : '') + '><i aria-hidden="true"></i></label>' +
    '<div class="row lockfoot"><button type="button" class="plainbtn" id="lockForgot" data-a="lock-forgot">Forgot Passcode?</button><button type="button" class="plainbtn" id="lockCancel" data-a="lock-cancel">Cancel</button></div></div>';
  r.innerHTML = h; lockTick();
  const pw = $('#lockPw'); if (pw && !wait) pw.focus({ preventScroll: true });
}
function lockTick() { clearTimeout(lk.t); if (lk.pid && waitLeft(lk.pid) > 0) lk.t = setTimeout(() => { if (lockShowing()) lockDraw(); }, 1000); }
async function lockTry(code) {
  const pid = lk.pid; if (!pid || lk.busy || waitLeft(pid)) return;
  lk.busy = true; const ok = await lockCheck(pid, code); lk.busy = false;
  if (lk.pid !== pid) return;
  if (ok) { lockOpen(pid); return; }
  failAdd(pid); lk.input = ''; lockDraw(); dotsShake();
}
function lockOpen(pid) { // right code: unlocked here until someone switches away; remembered only if the switch is on
  failSet(pid, null); unlSet(pid, true); if (lk.rem) remSet(pid, true, true);
  lk.pid = null; lk.input = ''; lk.step = ''; lockRoot().hidden = true; lockRoot().innerHTML = '';
  render(); if (state.ready) announce();
}
document.addEventListener('change', e => { if (e.target && e.target.id === 'lockRem') lk.rem = !!e.target.checked; });
document.addEventListener('keydown', e => {
  if (!lockShowing() || e.key !== 'Enter') return;
  if (e.target.id === 'lockPw') { e.preventDefault(); ACT['lock-go'](); } else if (e.target.id === 'lockRc') { e.preventDefault(); ACT['lock-rc-go'](); }
});
ACT['lock-key'] = el => {
  const l = lockOf(lk.pid); if (!l || lk.busy || waitLeft(lk.pid)) return; const k = el.dataset.k, n = Number(l.kind);
  if (k === 'del') lk.input = lk.input.slice(0, -1); else if (lk.input.length < n) lk.input += k;
  dotsFill(lk.input); if (lk.input.length === n) lockTry(lk.input);
};
ACT['lock-go'] = () => { const pw = $('#lockPw'); if (pw && pw.value) lockTry(pw.value); };
ACT['lock-forgot'] = () => { lk.step = 'forgot'; lockDraw(); };
ACT['lock-back'] = () => { lk.step = lk.step === 'forgot' ? '' : 'forgot'; lockDraw(); };
ACT['lock-rc'] = () => { lk.step = 'rc'; lockDraw(); const i = $('#lockRc'); if (i && !i.disabled) i.focus({ preventScroll: true }); };
ACT['lock-rc-go'] = async () => {
  const pid = lk.pid, i = $('#lockRc'); if (!pid || !i || lk.busy || waitLeft(pid)) return;
  lk.busy = true; const ok = await lockCheckRc(pid, i.value); lk.busy = false;
  if (!ok) { failAdd(pid); lockDraw(); const j = $('#lockRc'); if (j) { j.classList.add('shake'); } return; }
  lockOpen(pid); lockSetOpen('new', { kind: lockOf(pid).kind, verified: true, fromRc: true }); // the right code: in, and asked for a new passcode
};
ACT['lock-reset'] = () => { lk.step = 'reset'; lockDraw(); };
ACT['lock-reset-go'] = async () => {
  const pid = lk.pid; if (!pid) return;
  const ok = await saveProfile(pid, { lock: null, lockVer: lockVer(pid) + 1, lockReset: { at: new Date().toISOString(), dev: phoneId(true) } });
  if (!ok) return; remSet(pid, false); lockOpen(pid); toast('Passcode reset. ' + P(pid).name + ' will see that it was.');
};
// Cancel: back to the profile you came from; at app open, the profile chooser
ACT['lock-cancel'] = () => {
  const back = state.lockFrom && state.lockFrom !== lk.pid && PIDS.includes(state.lockFrom) ? state.lockFrom : null;
  lk.pid = null; lockRoot().hidden = true; lockRoot().innerHTML = ''; document.documentElement.classList.remove('locked');
  if (back) { switchProfile(back); return; }
  state.pid = null; render(); openOv({ type: 'who', first: true });
};

/* --- Me > Passcode --- */
function lockCardHTML(pid) {
  const l = lockOf(pid), cur = l ? l.kind : 'off', rem = isRemembered(pid);
  let h = '<section class="card stack" id="lockCard"><h3>Passcode</h3><div class="seg" role="group" aria-label="Passcode" id="lockSeg">' + LOCK_KINDS.map(k => '<button type="button" data-a="lock-kind" data-v="' + k[0] + '" class="' + (cur === k[0] ? 'on' : '') + '" aria-pressed="' + (cur === k[0]) + '">' + k[1] + '</button>').join('') + '</div>' +
    '<p class="tiny muted" id="lockLine">Keeps the other profile out of your side of the app. It isn\'t a password for your account.</p>';
  if (!lockCryptoOk()) h += '<p class="banner" id="lockNoCrypto">This browser can\'t make a passcode here.</p>';
  if (l) h += '<div class="card list lockrows"><button type="button" class="lrow" data-a="lock-change" id="lockChange"><span class="lr-t">Change Passcode</span><span class="chev" aria-hidden="true"></span></button>' +
    '<button type="button" class="lrow" data-a="lock-askall" id="lockAskAll"><span class="lr-t">Ask Again on All Phones</span><span class="chev" aria-hidden="true"></span></button>' +
    (rem ? '<button type="button" class="lrow" data-a="lock-forget" id="lockForget"><span class="lr-t">Forget This Phone</span><span class="lr-v">Remembered</span><span class="chev" aria-hidden="true"></span></button>' : '') + '</div>';
  return h + '</section>';
}
// This phone's own id for the reset banner: random, kept in this browser, made only when this phone resets a code.
// (A fingerprint of the screen and browser is the same on two phones of the same model.)
function phoneId(make) { let v = lsGet('ml.phone', null); if (!v && make) { v = randB64(9); lsSet('ml.phone', v); } return v || null; }
// the banner the owner sees after "Reset anyway" on another phone, until they tap it
function lockResetBanner(pid) {
  const r = profDoc(pid).lockReset; if (!r || !r.at || lockOf(pid) || (r.dev && r.dev === phoneId(false))) return '';
  const d = new Date(r.at); if (!isFinite(d)) return '';
  return '<button type="button" class="banner bad lrow" id="lockResetBanner" data-a="lock-reset-seen"><span class="lr-t">Your passcode was reset on ' + esc(nice(tzFmt.format(d)) + ', ' + tzTime.format(d)) + '. Set a new one?</span><span class="chev" aria-hidden="true"></span></button>';
}
ACT['lock-reset-seen'] = async () => { const pid = me(); if (!(await saveProfile(pid, { lockReset: null }))) return; state.scrollTo = 'lockCard'; if (state.tab !== 'me') location.hash = 'me'; else render(); };
ACT['lock-kind'] = el => {
  const pid = me(), v = el.dataset.v, l = lockOf(pid), cur = l ? l.kind : 'off'; if (v === cur) return;
  if (!lockCryptoOk()) { toast('This browser can\'t make a passcode here.'); return; }
  if (v === 'off') lockSetOpen('verify', { goal: 'off' });
  else if (l) lockSetOpen('verify', { goal: 'change', kind: v });
  else lockSetOpen('new', { kind: v, goal: 'create' });
};
ACT['lock-change'] = () => { const l = lockOf(me()); if (l) lockSetOpen('verify', { goal: 'change', kind: l.kind }); };
ACT['lock-askall'] = async () => { const pid = me(); if (!lockOf(pid)) return; if (!(await saveProfile(pid, { lockVer: lockVer(pid) + 1 }))) return; unlSet(pid, true); remSet(pid, false); render('#lockAskAll'); toast('Every phone will ask for the passcode once more.'); };
ACT['lock-forget'] = () => { const pid = me(); unlSet(pid, true); remSet(pid, false); render(); toast('This phone will ask for the passcode.'); }; // already in: it asks from the next time someone switches to this profile

/* --- the set-up sheet: check the current code, enter a new one twice, an optional hint, then the recovery code once --- */
function lockSetOpen(step, o) { openOv(Object.assign({ type: 'lockset', step, input: '', first: '', err: '', hint: '', useRc: false }, o)); }
const lockKindName = k => k === 'custom' ? 'custom passcode' : k + '-digit passcode';
OV.lockset = {
  locked: o => o.step === 'saved', // the recovery code is only closed with "I saved it"
  html: o => {
    const pid = me(), l = lockOf(pid), digits = o.kind === '4' || o.kind === '6';
    let h = '<div class="ov lockset" role="dialog" aria-modal="true" aria-label="Passcode" id="lockSet">';
    if (o.step === 'saved') return h + '<h2>Recovery Code</h2><p>If the passcode is ever forgotten, this code gets back in. It is shown only this once.</p><p class="rcode" id="rcCode">' + esc(o.rc) + '</p>' +
      '<p class="tiny muted">Write it down, or keep it in Notes.</p><button type="button" class="primary" id="rcSaved" data-a="lock-rc-saved">I Saved It</button></div>';
    if (o.step === 'verify') {
      const lkind = l ? l.kind : '4';
      h += ovHead(o.goal === 'off' ? 'Turn Off Passcode' : 'Change Passcode', o.useRc ? 'Enter the recovery code' : 'Enter your current passcode');
      if (o.useRc) h += '<input type="text" id="setRc" class="lockin" data-ovf="input" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX" maxlength="20" aria-label="Recovery code" value="' + esc(o.input) + '"><button type="button" class="primary" data-a="lockset-go">Continue</button>';
      else if (lkind === 'custom') h += '<input type="password" id="setPw" class="lockin" data-ovf="input" autocomplete="current-password" maxlength="32" aria-label="Current passcode" value="' + esc(o.input) + '"><button type="button" class="primary" data-a="lockset-go">Continue</button>';
      else h += lockPadHTML(Number(lkind), o.input, 'lockset-key');
      return h + (o.err ? '<p class="lockerr" id="setErr" role="alert">' + esc(o.err) + '</p>' : '') + '<button type="button" class="plainbtn" data-a="lockset-rc">' + (o.useRc ? 'Use the Passcode' : 'Use Recovery Code') + '</button></div>';
    }
    if (o.step === 'new' || o.step === 'confirm') {
      h += ovHead(o.step === 'new' ? 'New ' + lockKindName(o.kind).replace(/^./, c => c.toUpperCase()) : 'Enter It Again', o.step === 'new' ? (digits ? o.kind + ' numbers' : '4 to 32 letters and numbers') : 'To make sure it is right');
      if (digits) h += lockPadHTML(Number(o.kind), o.input, 'lockset-key');
      else h += '<input type="password" id="setPw" class="lockin" data-ovf="input" autocomplete="new-password" autocapitalize="off" spellcheck="false" maxlength="32" aria-label="' + (o.step === 'new' ? 'New passcode' : 'New passcode again') + '" value="' + esc(o.input) + '"><button type="button" class="primary" data-a="lockset-go">Continue</button>';
      return h + (o.err ? '<p class="lockerr" id="setErr" role="alert">' + esc(o.err) + '</p>' : '') + '</div>';
    }
    // the hint
    return h + ovHead('Hint (Optional)', 'Shown only behind "Forgot passcode?"') + '<input type="text" id="setHint" data-ovf="hint" maxlength="60" autocomplete="off" placeholder="Something only you would get" aria-label="Hint" value="' + esc(o.hint) + '">' +
      (o.err ? '<p class="lockerr" id="setErr" role="alert">' + esc(o.err) + '</p>' : '') + '<button type="button" class="primary" id="lockSave" data-a="lockset-save">Save Passcode</button></div>';
  },
  after: o => { const f = $('#setPw') || $('#setRc') || $('#setHint'); if (f) f.focus({ preventScroll: true }); }
};
ACT['lockset-rc'] = () => { const o = state.ov; o.useRc = !o.useRc; o.input = ''; o.err = ''; renderOv(); };
ACT['lockset-key'] = el => {
  const o = state.ov; if (!o || o.busy) return; const n = o.step === 'verify' ? Number((lockOf(me()) || {}).kind) : Number(o.kind), k = el.dataset.k;
  if (k === 'del') o.input = o.input.slice(0, -1); else if (o.input.length < n) o.input += k;
  dotsFill(o.input); if (o.input.length === n) ACT['lockset-go']();
};
ACT['lockset-go'] = async () => {
  const o = state.ov, pid = me(); if (!o || o.type !== 'lockset' || o.busy) return;
  const val = String(o.input || '');
  if (o.step === 'verify') {
    if (waitLeft(pid)) { o.err = 'Too many tries. Try again in ' + mmss(waitLeft(pid)) + '.'; o.input = ''; renderOv(); return; }
    o.busy = true; const ok = o.useRc ? await lockCheckRc(pid, val) : await lockCheck(pid, val); o.busy = false;
    if (state.ov !== o) return;
    if (!ok) { failAdd(pid); o.err = o.useRc ? 'That recovery code isn\'t right.' : 'That passcode isn\'t right.'; o.input = ''; renderOv(); dotsShake(); return; }
    failSet(pid, null);
    if (o.goal === 'off') { const done = await saveProfile(pid, { lock: null, lockVer: lockVer(pid) + 1 }); if (!done) return; remSet(pid, false); closeOv(); render(); toast('Passcode off.'); return; }
    o.step = 'new'; o.input = ''; o.err = ''; o.verified = true; renderOv(); return;
  }
  if (o.step === 'new') {
    if (o.kind === 'custom' && !/^[A-Za-z0-9]{4,32}$/.test(val)) { o.err = 'Use 4 to 32 letters and numbers.'; renderOv(); return; }
    o.first = val; o.step = 'confirm'; o.input = ''; o.err = ''; renderOv(); return;
  }
  if (o.step === 'confirm') {
    if (val !== o.first) { o.step = 'new'; o.first = ''; o.input = ''; o.err = 'Those didn\'t match. Try again.'; renderOv(); dotsShake(); return; }
    o.step = 'hint'; o.input = ''; o.err = ''; renderOv();
  }
};
// the hint may not give the passcode away: not the code itself, nor its digits with spaces or dashes between them
const hintLeaks = (hint, code) => { const h = String(hint || '').toLowerCase(), c = String(code || '').toLowerCase(); return !!c && (h.includes(c) || h.replace(/[^a-z0-9]/g, '').includes(c)); };
ACT['lockset-save'] = async () => {
  const o = state.ov, pid = me(); if (!o || o.type !== 'lockset' || o.step !== 'hint' || o.busy) return;
  const hint = String(o.hint || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (hintLeaks(hint, o.first)) { o.err = 'The hint can\'t contain the passcode.'; renderOv(); return; }
  o.busy = true;
  try {
    const rc = rcMake(), salt = randB64(16), rsalt = randB64(16);
    const lock = { kind: o.kind, iter: LOCK_ITER, salt, hash: await pbk(o.first, salt, LOCK_ITER), rsalt, rhash: await pbk(rcNorm(rc), rsalt, LOCK_ITER) };
    if (hint) lock.hint = hint;
    const create = !lockOf(pid) && !o.fromRc && o.goal === 'create';
    const ok = await saveProfile(pid, { lock, lockVer: lockVer(pid) + 1, lockReset: null });
    o.busy = false; if (!ok || state.ov !== o) return;
    unlSet(pid, true); remSet(pid, create); // the phone that makes a passcode is remembered; a change asks every phone once more
    o.first = ''; o.input = ''; o.step = 'saved'; o.rc = rc; renderOv(); render();
  } catch (e) { o.busy = false; o.err = 'The passcode could not be made here.'; renderOv(); }
};
ACT['lock-rc-saved'] = () => { const o = state.ov; if (o && o.type === 'lockset') { o.rc = ''; closeOv(); toast('Passcode on.'); } };
// Enter in the set-up sheet's fields does what the button below it does
document.addEventListener('keydown', e => {
  const o = state.ov; if (e.key !== 'Enter' || !o || o.type !== 'lockset' || !e.target) return;
  if (e.target.id === 'setPw' || e.target.id === 'setRc') { e.preventDefault(); o.input = e.target.value; ACT['lockset-go'](); }
  else if (e.target.id === 'setHint') { e.preventDefault(); o.hint = e.target.value; ACT['lockset-save'](); }
});
