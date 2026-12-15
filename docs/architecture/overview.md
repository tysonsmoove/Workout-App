# Morning Laps: architecture

This file maps the app as the source stands at the commit it is in. The first half is written by hand; the second
half ("Generated maps") is produced by `node tools/archdoc.js` and must be regenerated after any structural change.
The app's features are documented in `README.md`; this file is about how the code is put together.

## The page and its runtime

- One page. `node build.js` puts `src/shell.html`, `src/style.css` and every JavaScript module into `index.html`,
  the modules concatenated in build order inside one closure (`'use strict'`), so they share one scope.
- The artifact serves `index.html` inside a small wrapper of its own: `<!doctype html>`, a meta viewport
  (`width=device-width, initial-scale=1, viewport-fit=cover`), and a base stylesheet that includes
  `[hidden]:not([hidden=until-found i]) { display: none !important }`. **The app relies on that rule**: the overlay
  roots (`#ov`, `#gd`) are `display: flex` in `style.css` and are hidden only by the `hidden` attribute.
  `tests/serve.js` serves the page in the same wrapper (byte-identical to the live page, checked by sha256).
- Since Version 43 (workout only) the page fetches nothing beside itself, except Google Fonts for the chosen font.
  `foods.json` and `restaurants.json` are no longer fetched and are no longer published with the artifact; the repo keeps
  them because `tests/serve.js` serves them to the older versions the lab records (the Version 40 oracle and later layers).
- Capabilities, all through `claude.use(name)`, all optional at run time:
  `db` (the account database), `user` (`can('data.write')`, `id()`), `sample` (ask Claude: `sample.json` for
  estimates, `sample(input, { tools })` for the coach), `downloads` (backup and CSV files), `assets` (a stored photo
  of a machine). Everything they hand back is treated as read-only and copied before use.

## How a visit runs

1. **Boot** (`boot()` in the main module): read `ml.me` from this phone, apply the look (`applySkin`), set up the tab
   bar, listen for `hashchange`, `visibilitychange`, `pagehide`, `pageshow`, `focus`; `route()` draws once;
   `loadCaps()` asks for `sample`, `downloads`, `assets` (nothing waits on them); `connect()` opens the database.
2. **connect()**: restores drafts from this phone; asks for `db` and `user`. Without `db` (or without write access)
   the app runs in browser-only mode on `localStorage` (`ml.sessions`, `ml.settings`, `ml.kv`). With `db` it
   subscribes to every collection and document it uses (table below) except the old food family (`FOOD_PATH`:
   `profiles/<pid>/food`, `profiles/<pid>/meals`, `foods`, `restaurants`, `preps`), plus the signed-in person's private
   `data/users/<uid>/prefs` and `data/users/<uid>/drafts`. When every listener has delivered a server snapshot the
   app is **ready** (`state.ready`, `onReady()`); nothing is written before that. After 10 s without that, the page
   says the log is still loading.
3. **onReady()**: adopts the account's memory (`adoptAccount`: profile choice, drafts), closes finished weeks
   (`openWeek`: writes `results/<monday>` once, and each person's `weekgoals/<monday>` for every week that has none),
   restores a live workout that was in progress, and draws.
4. **Every snapshot** replaces that collection or document in `state` with a deep copy (`dbCopy`) and calls
   `render()`.
5. **Old food, read once** (Version 43): a week still scored under the earlier rules (`scoringFor(ws) < 3`, open weeks
   only) reads its days' `profiles/<pid>/food/<date>` documents once each (`readOldFood`, `snapOnce`: one snapshot,
   then let go) into `state.oldFood`; `src/31-old-weeks.js` scores them exactly as Version 42 did. A week is never made
   final from a cache-only answer (`state.oldFoodAt`). The backup reads the whole food family once, while a backup is
   made (`loadArchive`); nothing else reads it.

## Drawing

Four surfaces, each drawn from `state` by building an HTML string:

| Surface | Element | Drawn by | Notes |
|---|---|---|---|
| The page (a tab) | `#main` | `render()` | Waits while a text field has focus (`typing`), and while the live workout covers the page |
| A sheet or pop-up | `#ov` | `renderOv()` from `OV[type].html(o)` | `state.ov` is the open sheet's own state; `state.ovQ` queues pop-ups. `center` = pop-up, `push` = full-screen drill-in |
| The exercise guide | `#gd` | the guide module | Sits above sheets and the live workout |
| The live workout | `#wm` | `wmDraw()` | `wm` holds the session; minimized it becomes `#wmPill` |

Taps: one delegated `click` listener on `document` looks up `ACT[el.dataset.a]`. Handlers that save one thing per tap
are serialized (`ONE_AT_A_TIME`). Since Version 37 every handler runs inside a try/catch; a failure shows the error
banner (`#errBar`) and, in the live workout, "Close live workout" (`actFail`, `wmBail`).

## The data layer

- `state.data[pid]` holds one person's documents by kind; shared collections sit on `state` (`results`, `iou`,
  `cheers`, `teamchat`, `rests`, `comp`; `customFoods` and `preps` remain as slots but nothing fills them since
  Version 43).
- `slot(path)` maps a database path to its place in `state`; `getDoc`, `applyDoc`, `replaceCol` read and replace.
- `put(path, doc)` / `del(path)`: apply to `state` first, then write (`db.doc(path).set(copy)`), one write at a time
  per path (`queueWrite`). `write(path, doc)` wraps them for one-tap saves: on failure it puts the old value back
  and says so. In browser-only mode the same calls write `localStorage`.
- Private account memory: `prefSet` (debounced 300 ms to `data/users/<uid>/prefs`) and `persistDrafts`
  (drafts to this phone at once, to `data/users/<uid>/drafts` 1.5 s after the last change, and at once when the page
  is hidden).

### Database paths

| Path | Holds | Written by |
|---|---|---|
| `sessions/<date>` | Tyson's workout for a day (original location, kept) | saving a lift, treadmill, rest day or activity; the live workout's Save |
| `profiles/<pid>/sessions/<date>` | Jacquie's workout for a day | same |
| `settings/program`, `profiles/<pid>/settings/program` | Lifting settings: `startDate`, `goal`, `maxed`, `swaps`, `split`, lift goal, rest timer, deloads | Program tab, exercise menus |
| `profiles/<pid>` | The profile: `name`, `avatar`, `skin`, `plan`, `body`, `doctor`, `weighIns`, `badges`, `reminders`, `gear`, `place`, `trainMode`, coach memory, passcode (`lock`), and more | Me, and many one-tap settings (`saveProfile` merges) |
| `profiles/<pid>/food/<date>` | `items[]` and `water` for a day | Nothing since Version 43 (kept; read once for weeks still scored under the earlier rules, and for the backup) |
| `profiles/<pid>/health/<date>` | Apple Health import for a day | the paste box |
| `profiles/<pid>/weekgoals/<monday>` | One snapshot of a person's targets for a week, with `scoring` (3 from 2026-12-21); since Version 43 the old nutrition fields (`kcal`, `lo`, `hi`, `waterOz`, `protein`, `placeholder`) are carried over from the latest earlier snapshot for older cached versions | `openWeek` on load and on a new week; written once |
| `profiles/<pid>/meals/<id>` | A saved meal | Nothing since Version 43 (kept; in the backup) |
| `profiles/<pid>/plans/<date>` | What a person means to do on a day; since Version 35 also the planned workout list (`workout[]`, `no[]`) | planning, the check-in, the preview, the coach |
| `profiles/<pid>/notes/<monday>` | The Sunday coach note | the coach note card |
| `profiles/<pid>/sleep/<date>` | One night | the sleep sheet |
| `profiles/<pid>/chat/<id>` | One message of a person's chat with the coach | the Coach tab |
| `profiles/<pid>/recaps/<date>` | The coach's take on a past day | the recap |
| `foods/<id>` | A custom food, shared | Nothing since Version 43 (kept; in the backup) |
| `restaurants/<id>`, `restaurants/fix-<chain>` | A place we added; our corrected numbers for a chain | Nothing since Version 43 (kept; in the backup) |
| `preps/<id>` | A meal prep batch | Nothing since Version 43 (kept; in the backup since Version 43) |
| `results/<monday>` | Final result of a week; written once, never changed | `openWeek` |
| `iou/<monday>` | Whether that week's stake was paid | Compete |
| `cheers/<id>` | A cheer | Train, Compete |
| `teamchat/<id>` | One message of the Team chat | the Coach tab |
| `comp/settings` | Competition start, stakes, the shared countdown | Compete |
| `data/users/<uid>/prefs` | Private: profile choice and "already shown" marks per kind of device, badges celebrated | `prefSet` |
| `data/users/<uid>/drafts` | Private: unsaved lifting drafts for both profiles, including a live workout in progress (`wm`) | `persistDrafts` |

No path is ever renamed or deleted by the rebuild. `data/users/<uid>/` cannot be inspected from outside the
signed-in person's own session, so every shape the code has ever written there stays readable (below).

### Old shapes the readers accept

| Document | Old shape | How it is read today |
|---|---|---|
| `sessions/<date>` without `v: 2` | The first version stored blank sets as `0` | `normalize()` treats a legacy `0` as "not logged", derives `qualifies` from the count of main lifts logged, and marks the day `legacy`; History says so |
| `sessions/<date>` | `kind` of `strength`, `cardio`, `rest`, `activity`; `acts[]` beside lifting fields on a combined day | `normalize()` reads every kind and the combination |
| `profiles/<pid>` | No `skin`, or a `skin` with only some of `preset`, `custom`, `font`, `shape`, `backdrop`, `fx` | `P(pid)` fills defaults per person; `applySkin` falls back to `brick`, `sporty`, `soft`, `plain` for unknown values |
| `profiles/<pid>` | Missing `plan`, `move`, `body`, `doctor`, `weighIns`, `badges`, `reminders`, `gear` | defaults in `P(pid)`; `saveProfile` merges those sub-objects rather than replacing them |
| `profiles/<pid>/plans/<date>` | Before Version 35: no `workout[]`, no `no[]`; `v: 1` | the workout is built from the program for that day |
| `profiles/<pid>/food/<date>` | Every shape Version 1 to 42 wrote: items without `meal`, `n` as `[cal, protein, carbs, fat]`, `items` missing or null, water-only days, items without numbers, `rest`/`src`/`prep`/`rc` items | Read only by `src/31-old-weeks.js` (an earlier-rules week's score, by position, a missing meal is "other") and copied as they are into the backup |
| `profiles/<pid>/meals`, `foods`, `restaurants`, `preps` | Every shape earlier versions wrote | Never read except by the backup, which copies them as they are |
| `profiles/<pid>/weekgoals/<monday>` | No `scoring` (read as 1 or 2 by date), placeholder targets | `scoringFor`; old targets for an earlier-rules week come from that snapshot or a later one (`oldTargets`) |
| `profiles/<pid>` | `body`, `doctor`, `reminders.water`, `prepDays`, food badges (`water1`, `water5`, `fuel1`, `fuel5`, `fuel7`, `triple`) | Kept as they are and never shown; `saveProfile` merges, so they survive every write |
| `profiles/<pid>/chat/<id>` | Coach cards that name food or water (Done lines `food`, `water`, `wset`, `fedit`, `fmove`; held `xsave`, `xdel`, `xprep`; food settings and the Fuel button) | Drawn as plain text with no buttons; never acted on |
| `comp/settings` | Only `start` and `stakes`; later `stakesBy`, `countdown` | defaults for the missing fields |
| `data/users/<uid>/prefs` | `me_<device>`, `seenWeek_<device>`, `seenFinalWeek_<device>`, `badgesTyson`, `badgesJacquie`, `v`, `updatedAt` | `prefGet` reads this phone first, then the account |
| `data/users/<uid>/drafts` | `{ v, updatedAt, tyson: { <date>: draft }, jacquie: { ... } }`; a draft may carry `wm` (the live workout), `tm`, `ex`, `swaps`, `extra`, `closed`, `notes`, `kindSel`, `countAs`, frozen `list`; drafts written before Version 38 were restored shallow and can arrive read-only | `adoptAccount` copies deeply; `draftsThaw` repairs a read-only draft; a draft older than the day's saved record is ignored |

## Where the patches were (Version 40)

Through Version 40 most new behavior was added by a later file saving an earlier function under another name and
replacing it. "Wrapper chains" below lists every such chain as it stood. The rebuild folds each chain into the
module that owns the behavior; when that is done the list reads "None".
