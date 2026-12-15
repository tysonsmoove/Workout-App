// Me, the look card, per person: every preset color, custom colors (the one color input; the neutral follows it),
// every heading font, corner shape and backdrop, every celebration style, Animations (Subtle / Full / Off), avatar and
// display name. Then Train, Coach and Compete under two looks (the Fuel steps were retired in Version 43), the same
// account in dark appearance, and Jacquie's phone on the same account: her look is her own and Tyson's phone keeps his.
// Soft and Classic load web fonts from Google; a step waits for them (ML_WEBFONTS=0 blocks them: fallback fonts).
const WEBFONTS = process.env.ML_WEBFONTS !== '0';
const toastIs = (S, text) => S.waitFn(t => { const e = document.getElementById('toast'); return !!e && !e.hidden && e.textContent.indexOf(t) >= 0; }, text);
const toastGone = async S => { await S.ff(6000); await S.waitFn(() => { const e = document.getElementById('toast'); return !e || e.hidden; }); };
// a scroll, the way a thumb would bring a card into view; then the page's own scroll handler has run (the title bar)
const show = async (S, sel) => { await S.loc(sel).scrollIntoViewIfNeeded(); await S.waitFn(() => { const n = document.getElementById('navbar'); return !n || n.classList.contains('scrolled') === (window.scrollY > 34); }); await S.wait(80); };
const ovClosed = S => S.waitFn(() => !window.MorningLaps.state.ov && document.getElementById('ov').hidden);
async function opening(S, n) { // the seeded account's opening pop-ups, each closed with its own button
  for (let i = 0; i < n; i++) {
    await S.waitFor('#ov:not([hidden]) .ov [data-a="ov-close"]');
    const sig = await S.M(() => { const o = document.getElementById('ov'); return o.dataset.type + '|' + o.textContent; });
    await S.tap('#ov [data-a="ov-close"]');
    await S.waitFn(was => { const o = document.getElementById('ov'); return (o.hidden ? '' : o.dataset.type + '|' + o.textContent) !== was; }, sig);
  }
  await ovClosed(S); await S.ff(1500);
}
const FACES = { soft: ['700 20px Quicksand', '400 16px Nunito', '700 16px Nunito'], classic: ['700 20px Fraunces'] };
async function fontReady(S, f) {
  if (!FACES[f]) return;
  await S.waitFn(x => !!document.getElementById('font-' + x), f);
  if (!WEBFONTS) return;
  await S.waitFn(faces => faces.every(x => document.fonts.check(x)) && document.fonts.status === 'loaded', FACES[f], { timeout: 20000 })
    .catch(() => { throw new Error('15-me-looks: the "' + f + '" web font did not load (network?). Rerun, or record with ML_WEBFONTS=0.'); });
}
const pick = async (S, k, v) => { const sel = '[data-a="skin-set"][data-k="' + k + '"][data-v="' + v + '"]'; await S.tap(sel); await S.waitFor(sel + '[aria-pressed="true"]'); if (k !== 'fx') await S.waitFn(([a, b]) => document.documentElement.dataset[a] === b, [k, v]); if (k === 'font') await fontReady(S, v); };
const preset = async (S, v) => { const sel = '[data-a="skin-preset"][data-v="' + v + '"]'; await S.tap(sel); await S.waitFor(sel + '[aria-pressed="true"]'); };
const custom = async (S, hex) => { await S.fill('#skinColor', hex); await S.waitFn(h => { const i = document.getElementById('skinColor'); return !!i && i.value.toLowerCase() === h && /box-shadow/.test(i.getAttribute('style') || '') && /Custom/.test(document.querySelector('#lookCard .row').textContent); }, hex); };
// a celebration draws on the #fx canvas frame by frame: run the frames out, so the step after it is still
async function fxDone(S) {
  for (let i = 0; i < 900; i++) {
    await S.ff(17);
    if (i % 12 === 11 && await S.M(() => { const c = document.getElementById('fx'); if (!c.width || !c.height) return true; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let j = 3; j < d.length; j += 4) if (d[j]) return false; return true; })) return;
  }
  throw new Error('the celebration never finished');
}
const tabs = async (S, tag) => {
  for (const t of ['train', 'fuel', 'coach', 'compete']) {
    if (t === 'fuel') { S.n++; continue; } // retired in Version 43: look-a-fuel, look-b-fuel
    await S.tab(t); await S.ff(600); await S.step(tag + '-' + t);
  }
  await S.tab('me'); await S.ff(600);
};

module.exports = {
  name: '15-me-looks',
  timeout: 300,
  async run(L) {
    const K = L.K, W = L.world(K.seed());
    const noFonts = async X => { if (!WEBFONTS) await X.page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort()); };
    const S = await L.open(W, { who: 'tyson', time: K.at(K.WED) });
    await noFonts(S);
    await opening(S, 4); await S.hold();
    await S.tab('me'); await S.ff(600);
    await show(S, '#lookCard');
    await S.step('look-card');

    /* every preset color */
    for (const k of ['peony', 'rose', 'lilac', 'grape', 'ocean', 'lagoon', 'forest', 'sunset', 'honey', 'brick']) { await preset(S, k); await S.step('preset-' + k); }
    /* any color: green, a yellow (dark text on the accent), a near-black navy (lightened to stay readable) */
    await custom(S, '#22aa66'); await S.step('custom-green');
    await custom(S, '#f5c400'); await S.step('custom-yellow');
    await custom(S, '#0a0a3c'); await S.step('custom-navy');
    await preset(S, 'ocean'); await S.step('preset-after-custom');

    /* headings, corners, backdrop */
    for (const f of ['soft', 'classic', 'sporty']) { await pick(S, 'font', f); await S.step('font-' + f); }
    for (const f of ['sharp', 'round', 'soft']) { await pick(S, 'shape', f); await S.step('shape-' + f); }
    for (const f of ['dots', 'stripes', 'checkers', 'plain']) { await pick(S, 'backdrop', f); await S.step('backdrop-' + f); }

    /* celebrations, with Subtle animations: the choice is saved, nothing plays */
    await show(S, '#fxRow');
    for (const f of ['hearts', 'stars', 'flags', 'confetti']) { await pick(S, 'fx', f); await S.step('celebration-' + f); }
    await S.tap('[data-a="fx-preview"]'); await toastIs(S, 'Celebration styles play with Full animations.');
    await S.step('celebration-preview-subtle');
    await toastGone(S);
    /* animations */
    await S.tap('[data-a="motion-set"][data-v="full"]'); await toastIs(S, 'Animations: Full.'); await S.waitFn(() => document.documentElement.dataset.motion === 'full');
    await S.step('animations-full');
    await toastGone(S);
    await pick(S, 'fx', 'hearts'); await fxDone(S); // picking a style plays it
    await S.step('celebration-hearts-full');
    await S.tap('[data-a="fx-preview"]'); await S.wait(120); await fxDone(S);
    await S.step('celebration-preview-full-over');
    await S.tap('[data-a="motion-set"][data-v="off"]'); await toastIs(S, 'Animations: Off.'); await S.waitFn(() => document.documentElement.dataset.motion === 'off');
    await S.step('animations-off');
    await toastGone(S);
    await S.tap('[data-a="motion-set"][data-v="subtle"]'); await toastIs(S, 'Animations: Subtle.'); await S.waitFn(() => document.documentElement.dataset.motion === 'subtle');
    await S.step('animations-subtle');
    await toastGone(S);

    /* avatar and display name */
    await S.tap('[data-a="avatar-set"][data-v="🏁"]'); await S.waitFor('[data-a="avatar-set"][data-v="🏁"][aria-pressed="true"]');
    await S.step('avatar-flag');
    await S.fill('#lookCard input[data-k="name"]', 'Ty');
    await S.tap('[data-a="name-save"]'); await toastIs(S, 'Saved');
    await S.step('name-saved');
    await toastGone(S);
    await S.fill('#lookCard input[data-k="name"]', 'Tyson');
    await S.tap('[data-a="name-save"]'); await toastIs(S, 'Saved'); await toastGone(S);
    await S.tap('[data-a="avatar-set"][data-v=""]'); await S.waitFor('[data-a="avatar-set"][data-v=""][aria-pressed="true"]');

    /* the other tabs under two looks */
    await show(S, '#lookCard');
    await pick(S, 'font', 'classic'); await pick(S, 'shape', 'round'); await pick(S, 'backdrop', 'stripes');
    await S.step('look-a-ocean-classic-round-stripes');
    await tabs(S, 'look-a');
    await show(S, '#lookCard');
    await preset(S, 'honey'); await pick(S, 'font', 'soft'); await pick(S, 'shape', 'sharp'); await pick(S, 'backdrop', 'checkers');
    await S.step('look-b-honey-soft-sharp-checkers');
    await tabs(S, 'look-b');

    /* the same account in dark appearance: four presets, the backdrops */
    const D = await L.open(W, { who: 'tyson', time: K.at(K.WED), scheme: 'dark' });
    await noFonts(D);
    await D.ff(1500); await fontReady(D, 'soft');
    await D.step('dark-train');
    await D.tab('me'); await D.ff(600);
    await show(D, '#lookCard');
    await D.step('dark-look-card');
    for (const k of ['brick', 'peony', 'lagoon', 'honey']) { await preset(D, k); await D.step('dark-preset-' + k); }
    for (const f of ['dots', 'stripes', 'plain', 'checkers']) { await pick(D, 'backdrop', f); await D.step('dark-backdrop-' + f); }

    /* Jacquie's phone, same account: her look is her own */
    const J = await L.open(W, { who: 'jacquie', time: K.at(K.WED) });
    await noFonts(J);
    await opening(J, 1); await J.hold();
    await J.tab('me'); await J.ff(600);
    await J.step('jacquie-me');
    await show(J, '#lookCard');
    await preset(J, 'peony'); await pick(J, 'font', 'classic'); await pick(J, 'backdrop', 'dots');
    await J.step('jacquie-peony-classic-dots');
    await J.tab('train'); await J.ff(600);
    await J.step('jacquie-train');
    /* Tyson's phone still has his */
    await S.ff(600); await show(S, '#lookCard');
    await S.step('tyson-keeps-his-look');
    await S.tap('#whoBtn'); await S.waitFor('#ov:not([hidden]) [data-a="who-pick"]');
    await S.step('switch-sheet-both-looks');
    await S.tap('#ov [data-a="ov-close"]'); await ovClosed(S);
  }
};
