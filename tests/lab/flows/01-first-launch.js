// First launch: an empty account on a phone that has never opened the app. The chooser, picking a profile, the first
// Train screen, each tab once, then the profile switch to Jacquie and back.
module.exports = {
  name: '01-first-launch',
  async run(L) {
    const K = L.K, W = L.world({}); // nothing in the account yet
    const S = await L.open(W, { who: 'tyson', me: null, time: K.at(K.WED) });
    await S.step('chooser');
    await S.tap('[data-a="who-pick"][data-pid="tyson"]');
    await S.waitFor('html:not(.nopid) #main .card');
    await S.waitFn(() => window.MorningLaps.state.ready && !window.MorningLaps.state.ov);
    await S.ff(1500);
    await S.step('train-first');
    for (const t of ['fuel', 'coach', 'compete', 'me', 'train']) {
      if (t === 'fuel') { S.n++; continue; } // retired in Version 43: tab-fuel
      await S.tab(t); await S.ff(600); await S.step('tab-' + t);
    }
    await S.tap('#whoBtn'); await S.waitFor('#ov:not([hidden]) [data-a="who-pick"]');
    await S.step('switch-sheet');
    await S.tap('[data-a="who-pick"][data-pid="jacquie"]');
    await S.waitFn(() => window.MorningLaps.state.pid === 'jacquie' && !window.MorningLaps.state.ov);
    await S.ff(1500);
    await S.step('train-jacquie');
  }
};
