# Morning Laps: rules for anyone (or any agent) changing this app

Tyson and Jacquie use this app every day on an iPhone, inside the Claude app, in the middle of a workout.
A broken build costs them a set. These rules are standing orders from Tyson.

## Before every publish

1. `node build.js`, then `npm test` (`node tests/run-all.js`). It runs the per-version suites, every lab flow in
   **WebKit and Chromium** on the iPhone 15 profile, the tripwires, parity against the reference version and the tap
   auditor, and prints a summary for each engine.
2. **A failure blocks the publish.** Do not publish a page unless `.lab/last-run.json` says `"pass": true` for the
   sha256 of that exact `index.html`. Do not skip, disable or loosen a check to get a pass; fix the app, or ask Tyson.
3. Publish to the private staging artifact ("Morning Laps (staging)") first. The real artifact is only published
   over when Tyson says "promote", in the evening, never right before his workout.
4. The published page is `index.html` inside the runtime's wrapper. `tests/serve.js` holds the exact wrapper
   (`wrap()`); the lab always tests the wrapped page.

5. Flaky has rules. A suite that fails under load counts as flaky only if it then passes alone three times in a row,
   and each one is logged with suite, check and error (`.lab/flaky-log.json`). Never for the live workout: anything
   touching live mode, resume, the rest timer or saving a workout (v16, flows 04, 06, 07, 08, 18 and the like) must
   pass under load; a failure there is a timing bug to fix in the app. A screen that differs between two runs is app
   behaviour that is not deterministic: it goes on `docs/DELIBERATE-FIXES.md`, not only in `tests/lab/flaky.json`.
   `tests/lab/flaky.json` must be empty before Part A ships; every entry is fixed or explained in the final report.

## Data

- Existing data must keep working. Read every document shape that was ever written (see "Old shapes the readers
  accept" in `docs/ARCHITECTURE.md`). Never delete or rename a database path. A write keeps the fields older versions
  read, because a phone can run a cached older version during a switch.
- `data/users/<id>/` is private even from the owner and cannot be inspected: handle every shape the code has ever
  written there.
- Everything from `claude.use` (db snapshots, sample results, other capabilities) is read-only and platform-owned:
  deep-copy before keeping it. Only `src/store/` talks to the database.
- Every coach tool description stays under 1 KB (one over that size broke the coach in Version 26).
- No network fetches beyond `foods.json`, `restaurants.json` and the chosen web font.

## Bugs

- A clear bug goes on `docs/DELIBERATE-FIXES.md` and gets fixed without asking: a tap that does nothing, wrong or
  contradictory numbers or labels, overlapping text, a note that contradicts a choice, broken casing, a difference
  between WebKit and Chromium. Ask Tyson only about judgment calls (changing how something is meant to work,
  removing something, a trade-off between two reasonable options), batched into one list per report.

## Code

- Do not add behaviour by saving a function under another name and replacing it: change the function where it
  lives. `node tools/map.js` counts those reassignments; the rebuild takes the count to 0 and it stays there.
- After a structural change run `node tools/archdoc.js` to refresh `docs/ARCHITECTURE.md`.
- The coach's prompts, tools and behaviour, the scoring rules and the Tyson-vs-Jacquie competition do not change
  unless Tyson asks for that specifically.
