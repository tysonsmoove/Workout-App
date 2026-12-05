# The Morning Laps test lab

Everything here drives the built page the way an iPhone does: WebKit (and Chromium) with Playwright's iPhone 15
profile, touch input, real taps, the artifact's own wrapper (doctype, meta viewport, the `[hidden]` rule), and an
account database whose snapshots are deep-frozen, as in the real runtime.

| File | What it is |
|---|---|
| `kit.js` | `world()` (the account database, held in Node and shared by every page opened on it), `open()` (one phone), `S.step()` (record a step), tripwires, the seed |
| `record.js` | Runs the flows in `flows/` and records every step: screenshot, visible text, visible markup, database writes |
| `parity.js` | Compares two recordings (Version 40 against the rebuilt app) |
| `flows/*.js` | The scripted flows. The same files are the oracle (Phase 0) and the screens the tap auditor visits (Phase 1) |

Serve the page first: `node tests/serve.js` (port 8765). Then:

```
node tests/lab/record.js --out /some/dir [--engine webkit|chromium|both] [--no-shots] [flow-name-prefix ...]
node tests/lab/parity.js BEFORE_DIR AFTER_DIR [--engine webkit]
```

## Writing a flow

```js
module.exports = {
  name: '06-preview',                 // same as the file name without .js
  timeout: 240,                       // seconds (optional)
  async run(L) {
    const K = L.K;
    const W = L.world(K.seed({ docs: { ['profiles/tyson/plans/' + K.WED]: { ... } } }));   // the account at the start
    const S = await L.open(W, { who: 'tyson', time: K.at(K.WED, '19:30') });                // one phone, signed in
    await S.step('train');            // record what is on screen now
    await S.tap('#planRowTitle');     // a real touch
    await S.waitFor('#pvSheet');
    await S.step('preview-open');
  }
};
```

Rules for flows:

1. **Act like a person.** Use `S.tap`, `S.fill`, `S.type`, `S.page.touchscreen`, `S.page.keyboard`. Never call the app's
   functions or `ACT` handlers, and never set its state. `S.M(fn)` (page.evaluate) is for reading and waiting only,
   and for setting the mock globals of the AI stand-in (`window.__chatScript`, `window.__mealReply`, ...; see
   `capStub` in `tests/helpers.js`).
2. **Wait on the screen, not on time.** After a tap, wait for the element that proves the app reacted
   (`S.waitFor(selector)`, `S.waitFn(() => ...)`) before `S.step`. Use `S.ff(ms)` to move the app's clock (rest
   timers, toasts, debounced saves: a draft is written to the account 1.5 s after typing stops, prefs after 0.3 s);
   use `S.wait(ms)` only for real-time things (a CSS transition the next tap depends on).
3. **Be deterministic.** Recording the flow twice against the same build must give identical text, markup, writes
   and screenshots. Check with: record to two directories, then `parity.js A B` must report all zeros. Things that
   change on their own (a running clock, elapsed seconds, a rest countdown, a spinning figure, confetti) must be
   masked: `S.volatile.push('#selector')` for the whole flow, or `S.step(label, { mask: ['#selector'] })` for one
   step. A masked element is painted over in the screenshot and left out of the text and markup. Prefer
   `S.ff()` to a point where the display is stable over masking.
4. **Use selectors that are part of the page's markup** (ids, `data-a`, `data-*`, classes). Part A of the rebuild keeps
   the markup, so the same flow must run unchanged against the rebuilt app. For waits you may read
   `window.MorningLaps.state.{ready,tab,ov,pid,selDate}` and `window.MorningLaps.wmState()`; nothing else from
   `window.MorningLaps`.
5. **Step often, name steps plainly.** One `S.step('kebab-case-label')` for every distinct screen, sheet or visible
   change (a toast, a toggled chip, an Undo). 25 to 70 steps per flow. Labels must be unique within a flow.
6. **Keep a flow under about 90 seconds** of real time. Split a long subject into two flows.
7. **Tripwires are recorded, not thrown.** `S.trips` collects window errors, unhandled rejections, console.error and
   the safety banner. If Version 40 trips one in your flow, leave the flow as it is and report it: that is a real bug
   in production today.
8. **Two people**: open a second phone on the same world: `const J = await L.open(W, { who: 'jacquie' })`. A write
   on one phone reaches the other as a snapshot.
9. Only touch your own flow files. If the kit lacks something, put a helper in your flow file and say so in your
   report.

Useful parts of `S`: `page`, `tap(sel)`, `fill(sel, v)`, `type(sel, v)`, `has(sel)`, `visible(sel)`, `waitFor(sel, opts)`,
`waitFn(fn, arg)`, `M(fn, arg)`, `tab('fuel')` (taps the tab bar), `ff(ms)`, `wait(ms)`, `away(ms)` (the page goes to
the background for that long, then comes back), `reload({ wipe: true })` (iOS reloaded the page; `wipe` empties the
phone's own storage, the account keeps its copy), `keyboard(px)` (the on-screen keyboard covers px of the page),
`step(label, opts)`, `settle()`, `trips`, `volatile`.

Useful parts of `K`: `seed(opt)` (six weeks of history for both people plus Monday and Tuesday of this week; `opt.docs`
adds or replaces documents, `opt.thisWeek === false` leaves this week empty, `opt.tProfile` / `opt.jProfile` /
`opt.settings` are merged in), `WED` (`2026-12-09`, the default "today"), `at(date, 'HH:MM')` (a UTC time on a date;
Indianapolis is UTC-5 in December, so `'19:30'` is 2:30 p.m.), `plus(date, n)`, `UID` (the account ids).
`L.open` options: `who`, `me` (`null` = the phone has not picked a profile), `time`, `scheme` (`'dark'`),
`reducedMotion`, `globals` (set on `window` before the app runs, e.g. `{ __sampleMode: 'rate' }`), `storage`
(localStorage to start with), `caps: false` (no AI, downloads or photos), `db: false` (browser-only mode).
