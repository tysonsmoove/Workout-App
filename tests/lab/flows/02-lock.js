// Profile pick and passcode (src/81-lock.js). Tyson's phone on the seeded account: Me > Passcode, a 4-digit code with
// a hint and its recovery code, the lock screen after a switch (wrong code, "Too many tries", Cancel, unlock, "This
// is my phone"), Forgot Passcode (hint, recovery code), Change Passcode, a custom code, turning it off, a 6-digit
// code. Then Jacquie's phone resets Tyson's code and Tyson's phone shows the "Your passcode was reset" banner.
//
// Helpers the kit does not have (see the report):
//  - lockToo(): the passcode screen (#lock) is appended to <body>, outside the roots S.screen() reads, so its text and
//    markup would be missing from every lock-screen step. This adds them, with the kit's own rules.
//  - quiet(): waits until the account has stopped receiving writes (start-up housekeeping, debounced prefs).
const lockToo = S => {
  const base = S.screen;
  S.screen = async () => {
    const rec = await base();
    const x = await S.M(vol => {
      const r = document.getElementById('lock'); if (!r || r.hidden) return null;
      const skip = el => vol.some(s => { try { return el.matches(s); } catch (e) { return false; } });
      const shown = el => { if (el.hidden) return false; const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden'; };
      const text = [];
      const walk = el => {
        if (el.nodeType === 3) { const t = el.nodeValue.replace(/\s+/g, ' ').trim(); if (t) text.push(t); return; }
        if (el.nodeType !== 1 || !shown(el) || skip(el)) return;
        if (el.tagName === 'INPUT') { text.push('[' + el.type + (el.type === 'checkbox' ? (el.checked ? ' on' : ' off') : ' "' + (el.type === 'password' ? '•'.repeat(el.value.length) : el.value) + '"' + (el.placeholder ? ' ph "' + el.placeholder + '"' : '')) + (el.disabled ? ' disabled' : '') + ']'); return; }
        if (el.tagName === 'svg' || el.tagName === 'SVG') return;
        el.childNodes.forEach(walk);
      };
      const strip = el => {
        if (el.nodeType === 3) return el.nodeValue.replace(/\s+/g, ' ');
        if (el.nodeType !== 1 || !shown(el)) return '';
        if (skip(el)) return '<' + el.tagName.toLowerCase() + ' volatile>';
        const at = Array.from(el.attributes).map(a => a.name + '="' + a.value + '"').sort().join(' ');
        if (el.tagName === 'svg' || el.tagName === 'SVG') return '<svg ' + at + '>';
        return '<' + el.tagName.toLowerCase() + (at ? ' ' + at : '') + '>' + Array.from(el.childNodes).map(strip).join('') + '</' + el.tagName.toLowerCase() + '>';
      };
      walk(r);
      return { text, html: strip(r) };
    }, S.volatile);
    if (x) { rec.text = rec.text.concat(['[passcode screen]'], x.text); rec.html += '\n' + x.html; }
    return rec;
  };
};
const quiet = async S => { let n = -1, same = 0; while (same < 3) { await S.wait(100); const m = S.W.writes.length; same = m === n ? same + 1 : 0; n = m; } };
const ovIs = (S, s) => S.waitFn(x => { const o = window.MorningLaps.state.ov; return !!o && (o.type + ':' + (o.step || '')) === x; }, s);
const noOv = S => S.waitFn(() => !window.MorningLaps.state.ov);
// the start-of-visit news (last week's result, badges): close each one with its own button
const closeNews = async S => {
  for (;;) {
    const sig = await S.M(() => (window.MorningLaps.state.ov ? document.getElementById('ov').textContent : null));
    if (sig == null) break;
    await S.tap('#ov [data-a="ov-close"]');
    await S.waitFn(s => !window.MorningLaps.state.ov || document.getElementById('ov').textContent !== s, sig);
    await S.settle();
  }
};
const pad = async (S, scope, digits) => { for (const d of String(digits)) await S.tap(scope + ' .pkey[data-k="' + d + '"]'); };
const locked = S => S.waitFor('#lock:not([hidden]) #lockTitle');
const unlocked = S => S.waitFn(() => { const l = document.getElementById('lock'); return (!l || l.hidden) && !document.documentElement.classList.contains('locked') && !!document.querySelector('#main .card'); });
const wrongPad = S => S.waitFn(() => { const d = document.getElementById('padDots'); return !!d && d.classList.contains('shake') && !d.querySelector('i.on'); });
const switchTo = async (S, pid) => {
  await S.tap('#whoBtn'); await S.waitFor('#ov:not([hidden]) [data-a="who-pick"]');
  await S.tap('[data-a="who-pick"][data-pid="' + pid + '"]');
  await S.waitFn(p => window.MorningLaps.state.pid === p && !window.MorningLaps.state.ov, pid);
  await S.ff(500); await quiet(S); // the phone's "who is logging" is written to the account 0.3 s later
};
const awayAndBack = async S => { await switchTo(S, 'jacquie'); await switchTo(S, 'tyson'); };
const passcodeCard = async S => { await S.tab('me'); await S.waitFor('#lockCard'); await S.loc('#lockCard').scrollIntoViewIfNeeded(); };
const toastGone = async S => { await S.ff(2600); await S.waitFn(() => document.getElementById('toast').hidden); };
const toastIs = (S, t) => S.waitFn(x => { const e = document.getElementById('toast'); return !e.hidden && e.textContent.indexOf(x) >= 0; }, t);

module.exports = {
  name: '02-lock',
  timeout: 240,
  async run(L) {
    const K = L.K, W = L.world(K.seed());
    const S = await L.open(W, { who: 'tyson', time: K.at(K.WED) });
    lockToo(S); S.volatile.push('#lockWait'); // the countdown ("Try again in 0:59") runs on its own
    await quiet(S); await S.ff(1500); await quiet(S); await closeNews(S); await S.ff(1200);

    /* --- Me > Passcode: a 4-digit code, a hint, the recovery code --- */
    await passcodeCard(S);
    await S.step('me-passcode-off');
    await S.tap('#lockSeg [data-v="4"]'); await ovIs(S, 'lockset:new');
    await S.step('new-4-digit');
    await pad(S, '#lockSet', '2468'); await ovIs(S, 'lockset:confirm');
    await S.step('enter-it-again');
    await pad(S, '#lockSet', '2469'); await ovIs(S, 'lockset:new'); await S.waitFor('#setErr');
    await S.step('did-not-match');
    await pad(S, '#lockSet', '2468'); await ovIs(S, 'lockset:confirm'); await pad(S, '#lockSet', '2468'); await ovIs(S, 'lockset:hint');
    await S.step('hint-empty');
    await S.fill('#setHint', 'it is 2-4-6-8'); await S.tap('#lockSave'); await S.waitFor('#setErr');
    await S.step('hint-gives-it-away');
    await S.fill('#setHint', 'even steps'); await S.tap('#lockSave'); await ovIs(S, 'lockset:saved'); await quiet(S);
    const rc1 = (await S.loc('#rcCode').textContent()).trim();
    await S.step('recovery-code');
    await S.tap('#rcSaved'); await noOv(S); await toastIs(S, 'Passcode on.');
    await S.step('passcode-on-toast');
    await toastGone(S);
    await S.loc('#lockCard').scrollIntoViewIfNeeded(); // Version 40 leaves the Me tab at the top after Save Passcode
    await S.step('passcode-card-4-digit');

    /* --- the phone that made the code is remembered: a switch away and back does not ask --- */
    await switchTo(S, 'jacquie');
    await S.step('switched-to-jacquie');
    await S.tap('#whoBtn'); await S.waitFor('#ov:not([hidden]) [data-a="who-pick"]');
    await S.step('switch-sheet');
    await S.tap('[data-a="who-pick"][data-pid="tyson"]'); await S.waitFn(() => window.MorningLaps.state.pid === 'tyson' && !window.MorningLaps.state.ov);
    await S.ff(500); await quiet(S); await unlocked(S);
    await S.step('maker-phone-not-asked');

    /* --- Forget This Phone, then the lock screen asks --- */
    await passcodeCard(S);
    await S.tap('#lockForget'); await toastIs(S, 'This phone will ask');
    await S.step('forget-this-phone');
    await toastGone(S);
    await awayAndBack(S); await locked(S);
    await S.step('lock-screen');
    await pad(S, '#lock', '1111'); await wrongPad(S);
    await S.step('wrong-passcode');
    for (let i = 0; i < 3; i++) { await pad(S, '#lock', '1111'); await wrongPad(S); await S.settle(); }
    await pad(S, '#lock', '1111'); await S.waitFor('#lockWait');
    await S.step('too-many-tries');
    await S.ff(61000); await S.waitFn(() => !document.getElementById('lockWait') && !document.querySelector('#lock .pkey[disabled]'));
    await S.step('wait-over');
    await S.tap('#lockCancel'); await S.waitFn(() => window.MorningLaps.state.pid === 'jacquie' && !document.documentElement.classList.contains('locked'));
    await S.ff(500); await quiet(S);
    await S.step('cancel-back-to-jacquie');
    await switchTo(S, 'tyson'); await locked(S);
    await pad(S, '#lock', '2468'); await unlocked(S);
    await S.step('unlocked');

    /* --- "This is my phone. Don't ask again here." --- */
    await awayAndBack(S); await locked(S);
    await S.tap('.remsw'); await S.waitFn(() => document.getElementById('lockRem').checked);
    await S.step('this-is-my-phone-on');
    await pad(S, '#lock', '2468'); await unlocked(S); await S.ff(500); await quiet(S);
    await S.step('unlocked-and-remembered');
    await awayAndBack(S); await unlocked(S);
    await S.step('remembered-not-asked');

    /* --- Ask Again on All Phones, then Forgot Passcode: the hint and the recovery code --- */
    await passcodeCard(S);
    await S.step('passcode-card-remembered');
    await S.tap('#lockAskAll'); await toastIs(S, 'Every phone will ask'); await quiet(S);
    await S.step('ask-again-on-all-phones');
    await toastGone(S); await quiet(S);
    await awayAndBack(S); await locked(S);
    await S.tap('#lockForgot'); await S.waitFor('#lockHint');
    await S.step('forgot-hint');
    await S.tap('#lockUseRc'); await S.waitFor('#lockRc');
    await S.step('recovery-code-entry');
    await S.fill('#lockRc', 'AAAA-BBBB-CCCC'); await S.tap('#lockRcGo'); await S.waitFor('#lockRc.shake');
    await S.step('wrong-recovery-code');
    await S.tap('#lock [data-a="lock-back"]'); await S.waitFor('#lockUseRc');
    await S.tap('#lock [data-a="lock-back"]'); await S.waitFor('#lockTitle');
    await S.step('back-to-lock-screen');
    await S.tap('#lockForgot'); await S.waitFor('#lockUseRc'); await S.tap('#lockUseRc'); await S.waitFor('#lockRc');
    await S.fill('#lockRc', rc1.toLowerCase()); await S.tap('#lockRcGo'); await ovIs(S, 'lockset:new'); await unlocked(S);
    await S.step('recovery-code-accepted-new-passcode');
    await pad(S, '#lockSet', '1357'); await ovIs(S, 'lockset:confirm'); await pad(S, '#lockSet', '1357'); await ovIs(S, 'lockset:hint');
    await S.tap('#lockSave'); await ovIs(S, 'lockset:saved'); await quiet(S);
    await S.step('recovery-code-second');
    await S.tap('#rcSaved'); await noOv(S); await toastGone(S);

    /* --- Change Passcode: needs the current one --- */
    await passcodeCard(S);
    await S.tap('#lockChange'); await ovIs(S, 'lockset:verify');
    await S.step('change-enter-current');
    await pad(S, '#lockSet', '2468'); await S.waitFor('#setErr');
    await S.step('change-old-code-refused');
    await S.tap('#lockSet [data-a="lockset-rc"]'); await S.waitFor('#setRc');
    await S.step('change-use-recovery-code');
    await S.tap('#lockSet [data-a="lockset-rc"]'); await S.waitFor('#lockSet #padDots');
    await pad(S, '#lockSet', '1357'); await ovIs(S, 'lockset:new');
    await S.step('change-new-code');
    await pad(S, '#lockSet', '8642'); await ovIs(S, 'lockset:confirm'); await pad(S, '#lockSet', '8642'); await ovIs(S, 'lockset:hint');
    await S.fill('#setHint', 'the usual'); await S.tap('#lockSave'); await ovIs(S, 'lockset:saved'); await quiet(S);
    await S.step('recovery-code-after-change');
    await S.tap('#rcSaved'); await noOv(S); await toastGone(S);

    /* --- a custom passcode --- */
    await S.tap('#lockSeg [data-v="custom"]'); await ovIs(S, 'lockset:verify');
    await pad(S, '#lockSet', '8642'); await ovIs(S, 'lockset:new'); await S.waitFor('#setPw');
    await S.step('new-custom');
    await S.fill('#setPw', 'ab'); await S.tap('#lockSet [data-a="lockset-go"]'); await S.waitFor('#setErr');
    await S.step('custom-too-short');
    await S.fill('#setPw', 'Pit5top'); await S.tap('#lockSet [data-a="lockset-go"]'); await ovIs(S, 'lockset:confirm');
    await S.step('custom-enter-again');
    await S.fill('#setPw', 'Pit5top'); await S.tap('#lockSet [data-a="lockset-go"]'); await ovIs(S, 'lockset:hint');
    await S.fill('#setHint', 'pit lane'); await S.tap('#lockSave'); await ovIs(S, 'lockset:saved'); await quiet(S);
    const rc4 = (await S.loc('#rcCode').textContent()).trim();
    await S.step('recovery-code-custom');
    await S.tap('#rcSaved'); await noOv(S); await toastGone(S);
    await S.loc('#lockCard').scrollIntoViewIfNeeded();
    await S.step('passcode-card-custom');
    await awayAndBack(S); await locked(S);
    await S.step('lock-screen-custom');
    await S.fill('#lockPw', 'pit5top'); await S.tap('#lockGo'); await S.waitFor('#lockPw.shake');
    await S.step('custom-wrong-case');
    await S.fill('#lockPw', 'Pit5top'); await S.tap('#lockGo'); await unlocked(S);
    await S.step('custom-unlocked');

    /* --- turning it off (with the recovery code), then a 6-digit code --- */
    await passcodeCard(S);
    await S.tap('#lockSeg [data-v="off"]'); await ovIs(S, 'lockset:verify');
    await S.step('turn-off-enter-current');
    await S.tap('#lockSet [data-a="lockset-rc"]'); await S.waitFor('#setRc');
    await S.fill('#setRc', rc4); await S.tap('#lockSet [data-a="lockset-go"]'); await noOv(S); await toastIs(S, 'Passcode off.'); await quiet(S);
    await S.step('passcode-off');
    await toastGone(S);
    await S.tap('#lockSeg [data-v="6"]'); await ovIs(S, 'lockset:new');
    await S.step('new-6-digit');
    await pad(S, '#lockSet', '135790'); await ovIs(S, 'lockset:confirm'); await pad(S, '#lockSet', '135790'); await ovIs(S, 'lockset:hint');
    await S.tap('#lockSave'); await ovIs(S, 'lockset:saved'); await quiet(S);
    await S.step('recovery-code-6-digit');
    await S.tap('#rcSaved'); await noOv(S); await toastGone(S);
    await S.loc('#lockCard').scrollIntoViewIfNeeded();
    await S.step('passcode-card-6-digit');

    /* --- Jacquie's phone: Forgot Passcode > Reset Anyway. Tyson's phone then shows the banner --- */
    const J = await L.open(W, { who: 'jacquie', time: K.at(K.WED, '19:40') });
    lockToo(J); J.volatile.push('#lockWait');
    await quiet(J); await J.ff(1500); await quiet(J); await closeNews(J); await J.ff(1200);
    await J.step('second-phone-jacquie');
    await switchTo(J, 'tyson'); await locked(J);
    await J.step('second-phone-lock-screen-6-digit');
    await J.tap('#lockForgot'); await J.waitFor('#lockNoHint');
    await J.step('second-phone-forgot-no-hint');
    await J.tap('#lockReset'); await J.waitFor('#lockResetGo');
    await J.step('second-phone-reset-anyway');
    await J.tap('#lockResetGo'); await unlocked(J); await toastIs(J, 'Passcode reset.'); await quiet(J);
    await J.step('second-phone-reset-done');
    await toastGone(J);
    await S.waitFor('#lockResetBanner');
    await S.step('reset-banner-on-me');
    await S.tab('train'); await S.waitFor('#lockResetBanner'); await S.ff(600);
    await S.step('reset-banner-on-train');
    await S.tap('#lockResetBanner'); await S.waitFn(() => window.MorningLaps.state.tab === 'me' && !document.getElementById('lockResetBanner') && !!document.getElementById('lockCard')); await quiet(S); await S.ff(600);
    await S.step('reset-banner-tapped');
  }
};
