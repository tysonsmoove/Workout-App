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

## Generated maps

Everything below is generated by `node tools/archdoc.js` from the source as it is now. Do not edit by hand.

| Measure | Count |
|---|---|
| Modules | 48 |
| Lines of JavaScript | 12508 |
| Bytes of JavaScript | 1227639 |
| Function reassignments (a file replacing a function an earlier file defined) | 80 in 51 chains |
| `ACT` handlers | 295 (14 re-definitions) |
| Sheets (`OV`) | 28 (2 sheet methods replaced after the fact) |
| Timer call sites | 61 |
| Event listener call sites | 125 |
| Observers | 4 |
| Database listeners (`onSnapshot` call sites) | 4 |

### Modules, in build order

| File | Lines | KB | First comment |
|---|---|---|---|
| `00-core.js` | 581 | 43.4 | Dates (calendar math in UTC, "today" in Indianapolis) |
| `05-icons.js` | 61 | 6.2 | Version 26: one set of line icons, drawn here, in the tab bar's style |
| `10-program.js` | 576 | 50.4 | Lifting program (Push / Pull / Legs) |
| `20-activities.js` | 169 | 20.3 | Pick-your-own activities: a gentle menu, logged by minutes |
| `30-score.js` | 332 | 28.3 | Weekly targets, locked per week |
| `31-old-weeks.js` | 59 | 4.9 | Weeks scored under the earlier rules (scoring 1 and 2): their Fuel and Water |
| `45-health.js` | 146 | 10.9 | Apple Health import: text copied by a Shortcut, pasted into the app |
| `50-fx.js` | 218 | 17.3 | Overlays, celebrations, and the action registry |
| `55-rest.js` | 46 | 3.8 | Rest timer: a bar in the foot of the lift sheet |
| `57-moves.js` | 16 | 1.3 | 57-moves.js: the cool-down stretch sequence of a guided session. |
| `58-figure.js` | 268 | 29.7 | 58-figure.js: an articulated figure, drawn from joint angles, with the equipment to scale |
| `59-figures.js` | 252 | 30.1 | 59-figures.js: one animation for every exercise, station and stretch |
| `59-guide-text.js` | 1204 | 59.0 | 59-guide-text.js: full how-to card text. Pure data, and the only top-level name is GUIDE. |
| `60-ui-train.js` | 567 | 67.8 | Train: shared pieces |
| `61-ui-today.js` | 313 | 30.7 | Train: the Today card, the date sheet, the Add sheet, the lift sheet |
| `62-ui-checkin.js` | 318 | 35.7 | The daily check-in, the Healthplex, and the settings that go with them |
| `63-nav.js` | 322 | 27.5 | Version 21: the week strip, the month view, day swipes, the tab bar, sheet gestures |
| `64-dock.js` | 172 | 14.5 | Version 22: keeping the tab bar on the part of the screen that can be seen |
| `65-workout.js` | 586 | 65.1 | Workout mode: a full-screen, guided session |
| `66-guide.js` | 262 | 26.6 | 66-guide.js: the guide for every move |
| `67-plan.js` | 365 | 42.3 | 67-plan.js: tomorrow, the week, shared plans, cheers, patterns, the Sunday note |
| `68-sleep.js` | 134 | 13.8 | Version 21: sleep |
| `69-coach.js` | 310 | 34.4 | Version 24: a coach that knows each of us, from what is already logged |
| `71-live.js` | 266 | 35.4 | Version 24: rest lengths, haptics, "Next up", minimize, the number pad, Taken, Not feeling this |
| `72-ui-health.js` | 82 | 8.3 | Apple Health import: the paste box and the shortcut recipe |
| `74-ui-scan.js` | 42 | 3.1 | Photos: the machine photo and the chat photo |
| `75-ui-compete.js` | 133 | 17.3 | Compete: the weekly race, and the team week you win together |
| `78-chat.js` | 352 | 41.7 | Version 25: talk to the coach (text only) |
| `79-coachtab.js` | 157 | 16.7 | Version 26: the Coach tab |
| `80-ui-me.js` | 128 | 17.3 | Me: profile, badges, look, weigh-ins |
| `81-lock.js` | 277 | 26.2 | Version 26: a passcode for each profile |
| `82-backup.js` | 124 | 10.5 | Backup: everything the app holds, as files you keep |
| `83-swipe.js` | 56 | 4.8 | Version 26: swipe a logged row left for Edit and Delete |
| `84-tips.js` | 221 | 18.0 | Version 26: coach tips that pop up while you train and log |
| `85-motion.js` | 117 | 8.0 | Version 26: fun animations |
| `86-liveswap.js` | 102 | 8.9 | Version 26: a swap reaches the workout in progress |
| `87-coachlog.js` | 427 | 42.6 | Version 26: the coach logs and edits for you |
| `88-memory.js` | 130 | 13.8 | Version 28: the coach's memory |
| `89-auto.js` | 469 | 53.8 | Version 29: the coach does it for you, with Undo |
| `89-more.js` | 104 | 8.6 | Version 29: morning hello, memory catch-up, rest-end sound (version 43: no nutrition block for the coach) |
| `89-one.js` | 189 | 17.9 | Version 30: one workout everywhere, and smart replacements from the week |
| `89-v31.js` | 431 | 48.5 | Version 31: the coach can do what the app can do |
| `89-v32.js` | 46 | 4.0 | Version 32 |
| `89-v34.js` | 417 | 38.9 | Version 34: saved workouts stay saved, the Dec 1 restore |
| `89-v35.js` | 455 | 45.7 | Version 35: tough love only when it's earned |
| `89-v37.js` | 130 | 8.7 | Version 37: live workout buttons keep working after leaving the app, and a way out if anything breaks |
| `89-v38.js` | 40 | 2.3 | Version 38: drafts restored from read-only database data |
| `90-main.js` | 336 | 34.4 | Page chrome and the render loop |

### Wrapper chains, in the order they run

A chain reads top to bottom in load order: the base definition, then each file that saves the function under another name and replaces it. At run time the **last** step runs first and calls the one above it.

**`adoptAccount`** (1 re-definition)

1. base: `10-program.js:525`
2. `89-v38.js:34`, keeps the earlier one as `_v38adopt`: after the account's drafts are adopted (load), before a live workout comes back

**`autoCommit`** (1 re-definition)

1. base: `89-auto.js:285`
2. `89-v31.js:314`, keeps the earlier one as `_autoCommitV31`: (section) Undo knows the new kinds: a profile field, and a cheer only for its first 10 seconds

**`autoPush`** (1 re-definition)

1. base: `89-auto.js:20`
2. `89-v34.js:191`, keeps the earlier one as `_autoPush34`: (section) that is saved

**`autoRevert`** (1 re-definition)

1. base: `89-auto.js:384`
2. `89-v31.js:306`, keeps the earlier one as `_autoRevertV31`: (section) Undo knows the new kinds: a profile field, and a cheer only for its first 10 seconds

**`autoState`** (1 re-definition)

1. base: `89-auto.js:374`
2. `89-v31.js:298`, keeps the earlier one as `_autoStateV31`: Undo knows the new kinds: a profile field, and a cheer only for its first 10 seconds

**`autoToast`** (1 re-definition)

1. base: `89-auto.js:344`
2. `89-v31.js:334`, keeps the earlier one as `_autoToastV31`: (section) Undo knows the new kinds: a profile field, and a cheer only for its first 10 seconds

**`bubbleHTML`** (2 re-definitions)

1. base: `79-coachtab.js:14`
2. `89-more.js:42`, keeps the earlier one as `_bubbleHTMLV28`: a hello saved with a reply keeps its look
3. `89-v31.js:373`, keeps the earlier one as `_bubbleHTMLV31`: (section) the cards in a bubble ---

**`buzz`** (1 re-definition)

1. base: `71-live.js:15`
2. `89-more.js:95`, keeps the earlier one as `_buzzV24`: (section) the rest-end sound (Me > Workout), off unless turned on

**`chatContext`** (2 re-definitions)

1. base: `78-chat.js:93`
2. `89-v34.js:340`, keeps the earlier one as `_chatContext34`: (section) Version 34: coach style, per person ----------
3. `89-v35.js:122`, keeps the earlier one as `_chatContext35`: (section) the lists for a day (card, preview, live start, coach context) leave out what the day excludes; sets already logged stay

**`chatListInner`** (2 re-definitions)

1. base: `79-coachtab.js:40`
2. `89-more.js:35`, keeps the earlier one as `_chatListInnerV28`: (section) the morning hello
3. `89-v32.js:37`, keeps the earlier one as `_chatListInnerV31`: (section) 4: the Coach tab, less clutter

**`chatPrompt`** (9 re-definitions)

1. base: `78-chat.js:121`
2. `87-coachlog.js:240`, keeps the earlier one as `_chatPromptV25`: (section) the tools, only in your own chat, on the profile that is open and unlocked ---
3. `89-auto.js:142`, keeps the earlier one as `_chatPromptV28`: (section) Version 30: rebuilt from the week, not just cut down
4. `89-more.js:69`, keeps the earlier one as `_chatPromptV29a`: (section) memory catch-up: once per person, on their first private message after this version
5. `89-one.js:184`, keeps the earlier one as `_chatPromptV30`: (section) what the coach knows each screen shows, read from the same functions the screens use ---
6. `89-v31.js:424`, keeps the earlier one as `_chatPromptV31p`: (section) what the coach is told it can do ---
7. `89-v34.js:283`, keeps the earlier one as `_chatPrompt34`: (section) version 44: the numbers the person sees: what each set was done at, the next set, the rest left, last time, the clock
8. `89-v34.js:335`, keeps the earlier one as `_chatPromptStyle34`: (section) Version 34: coach style, per person ----------
9. `89-v35.js:57`, keeps the earlier one as `_chatPrompt35`: (section) the verdict for one message (text) or for the hello (text null): { push: trigger or null, mode, why }
10. `89-v35.js:362`, keeps the earlier one as `_chatPrompt35b`: (section) Ask the coach: the chat sheet over the preview, with this workout in the coach's context; closing it goes back to the preview

**`chatTools`** (7 re-definitions)

1. base: `78-chat.js:139`
2. `87-coachlog.js:238`, keeps the earlier one as `_chatToolsV25`: (section) the tools, only in your own chat, on the profile that is open and unlocked ---
3. `88-memory.js:100`, keeps the earlier one as `_chatToolsV26`: the coach's tool, in their own chat only (never the Team chat, never behind a lock screen)
4. `89-auto.js:79`, keeps the earlier one as `_chatToolsV28`: (section) exercise that was swapped out right back). An exercise with sets logged stays, and the new one comes after it.
5. `89-more.js:67`, keeps the earlier one as `_chatToolsV29a`: (section) memory catch-up: once per person, on their first private message after this version
6. `89-v31.js:395`, keeps the earlier one as `_chatToolsV31`: --- the tool list: grouped, the most used first, every one checked for the 1 KB limit ---
7. `89-v34.js:217`, keeps the earlier one as `_chatTools34`: (section) alternatives for an exercise: same muscle, not already in the list, fitting what the coach knows ---
8. `89-v35.js:139`, keeps the earlier one as `_chatTools35`: (section) the move the coach offered in its last reply before their latest message

**`checkinHTML`** (1 re-definition)

1. base: `62-ui-checkin.js:184`
2. `89-v32.js:9`, keeps the earlier one as `_checkinHTMLV31`: (section) 3: the Today card does not repeat the plan

**`ciFrom`** (2 re-definitions)

1. base: `67-plan.js:138`
2. `89-one.js:127`, keeps the earlier one as `_ciFromV30`: the check-in and the Coach Today bar start from the changed workout
3. `89-v31.js:68`, keeps the earlier one as `_ciFromV31`: the check-in they gave the coach is today's suggestion (until they pick another on the card)

**`ciPreview`** (1 re-definition)

1. base: `62-ui-checkin.js:146`
2. `89-one.js:132`, keeps the earlier one as `_ciPreviewV30`: (section) the check-in and the Coach Today bar start from the changed workout

**`coachNext`** (1 re-definition)

1. base: `69-coach.js:238`
2. `89-v34.js:291`, keeps the earlier one as `_coachNext34`: The coach card and tips: the next lift is the one actually planned, never the template

**`coachOffersHTML`** (1 re-definition)

1. base: `60-ui-train.js:96`
2. `89-v32.js:29`, keeps the earlier one as `_coachOffersHTMLV31`: (section) 4: the Coach tab, less clutter

**`coachPinHTML`** (1 re-definition)

1. base: `79-coachtab.js:99`
2. `89-v35.js:408`, keeps the earlier one as `_coachPinHTML35`: (section) where the preview opens: the Train "Today" card, the Coach tab's Today bar, the week strip and the Program tab's Next up

**`coachRx`** (1 re-definition)

1. base: `69-coach.js:206`
2. `89-v35.js:270`, keeps the earlier one as `_coachRx35`: (section) one saved before version 41 takes them from the coach's plan it was made from

**`coachTipsHTML`** (1 re-definition)

1. base: `84-tips.js:103`
2. `89-v34.js:346`, keeps the earlier one as `_coachTipsHTML34`: Me > Coach: the style, one tap. Saved on the profile only when picked.

**`coachTodayHTML`** (1 re-definition)

1. base: `79-coachtab.js:60`
2. `89-one.js:139`, keeps the earlier one as `_coachTodayHTMLV30`: the Coach tab's Today panel lists the changed workout itself

**`dayRebuild`** (1 re-definition)

1. base: `89-auto.js:191`
2. `89-v34.js:200`, keeps the earlier one as `_dayRebuild34`: (section) that is saved

**`dayWorkout`** (2 re-definitions)

1. base: `89-one.js:101`
2. `89-v34.js:180`, keeps the earlier one as `_dayWorkout34`: (section) a workout the coach planned for a day (plan_workout for a later day): that day's list when it comes
3. `89-v35.js:193`, keeps the earlier one as `_dayWorkout35`: a lift day that leaves a body part out has its own list (the program's day without it), on every screen

**`helloFor`** (1 re-definition)

1. base: `89-more.js:28`
2. `89-v35.js:81`, keeps the earlier one as `_helloFor35`: (section) the hello: the push line only on a trigger, once a day, never on a sore day or after a bad night

**`helloText`** (1 re-definition)

1. base: `89-more.js:18`
2. `89-v35.js:65`, replaces it outright: the hello: the push line only on a trigger, once a day, never on a sore day or after a bad night

**`liveContext`** (1 re-definition)

1. base: `89-auto.js:220`
2. `89-v34.js:264`, keeps the earlier one as `_liveContext34`: What the coach sees of a workout in progress: always, whatever day it is for, with the exercise on screen by key and set, and what it could be swapped for.

**`liveRebuildFollow`** (1 re-definition)

1. base: `89-auto.js:209`
2. `89-one.js:166`, keeps the earlier one as `_liveRebuildFollowV30`: the live workout's name follows the change too (a workout started before the change keeps its sets)

**`logActivity`** (1 re-definition)

1. base: `20-activities.js:139`
2. `84-tips.js:186`, keeps the earlier one as `_logActivity`: --- logging tips ---

**`logCardHTML`** (1 re-definition)

1. base: `87-coachlog.js:275`
2. `89-auto.js:371`, keeps the earlier one as `_logCardHTMLV26`: (section) restaurant or meal prep document (k 'doc' on a food path). A card with only these shows no Undo.

**`logLineText`** (1 re-definition)

1. base: `87-coachlog.js:108`
2. `89-v31.js:19`, keeps the earlier one as `_logLineTextV31`: the new kinds of change are lines that carry their own text (version 43: the "from your label" food line is gone)

**`logTools`** (1 re-definition)

1. base: `87-coachlog.js:206`
2. `89-auto.js:45`, keeps the earlier one as `_logToolsV26`: --- the tools: same lookups as before; the ones that changed things now do it ---

**`painNotes`** (1 re-definition)

1. base: `20-activities.js:110`
2. `89-v31.js:74`, keeps the earlier one as `_painNotesV31`: (section) the check-in they gave the coach is today's suggestion (until they pick another on the card)

**`parseDraft`** (1 re-definition)

1. base: `10-program.js:433`
2. `89-v34.js:59`, keeps the earlier one as `_parseDraft34`: (section) the save: the saved minutes are never replaced by the live clock ---

**`planRowHTML`** (2 re-definitions)

1. base: `67-plan.js:343`
2. `89-one.js:147`, keeps the earlier one as `_planRowHTMLV30`: Train's Today card: a changed workout shows as today's plan even when no plan was saved
3. `89-v35.js:403`, keeps the earlier one as `_planRowHTML35`: where the preview opens: the Train "Today" card, the Coach tab's Today bar, the week strip and the Program tab's Next up

**`planText`** (2 re-definitions)

1. base: `67-plan.js:35`
2. `89-one.js:119`, keeps the earlier one as `_planTextV30`: (section) a later day that the coach moved something to ("Legs moved to Saturday")
3. `89-v35.js:117`, keeps the earlier one as `_planText35`: (section) the lists for a day (card, preview, live start, coach context) leave out what the day excludes; sets already logged stay

**`planWorkoutFor`** (1 re-definition)

1. base: `89-v34.js:157`
2. `89-v35.js:112`, keeps the earlier one as `_planWorkoutFor35`: (section) the lists for a day (card, preview, live start, coach context) leave out what the day excludes; sets already logged stay

**`plannedFor`** (2 re-definitions)

1. base: `10-program.js:371`
2. `89-v34.js:166`, keeps the earlier one as `_plannedFor34`: (section) a workout the coach planned for a day (plan_workout for a later day): that day's list when it comes
3. `89-v35.js:106`, keeps the earlier one as `_plannedFor35`: the lists for a day (card, preview, live start, coach context) leave out what the day excludes; sets already logged stay

**`render`** (1 re-definition)

1. base: `90-main.js:54`
2. `89-v35.js:444`, keeps the earlier one as `_render35`: a screen open over the page shows what the page shows: it is redrawn with it (the search box keeps its text and focus)

**`savePlan`** (1 re-definition)

1. base: `67-plan.js:52`
2. `89-v35.js:96`, keeps the earlier one as `_savePlan35`: (section) leaves those muscles out, a move never lands there, and a save strips them from anything moved there (`add`).

**`specFor`** (1 re-definition)

1. base: `10-program.js:251`
2. `89-v35.js:260`, keeps the earlier one as `_specFor35`: (section) one saved before version 41 takes them from the coach's plan it was made from

**`suggest`** (1 re-definition)

1. base: `10-program.js:257`
2. `89-v35.js:265`, keeps the earlier one as `_suggest35`: (section) one saved before version 41 takes them from the coach's plan it was made from

**`todayHTML`** (2 re-definitions)

1. base: `61-ui-today.js:68`
2. `89-v34.js:131`, keeps the earlier one as `_todayHTML34`: (section) the week's Move minutes and score with the day as it is, and as it would be: read only, nothing is written
3. `89-v34.js:398`, keeps the earlier one as `_todayHTMLRecap34`: (section) coach only on a tap and keeps the answer with the day. Edit opens the editor as before.

**`weekStripHTML`** (1 re-definition)

1. base: `67-plan.js:165`
2. `89-one.js:159`, keeps the earlier one as `_weekStripHTMLV30`: the This week strip (Train and the Program tab): today's cell names the changed workout

**`wmCountUp`** (1 re-definition)

1. base: `65-workout.js:167`
2. `85-motion.js:91`, replaces it outright: the odometer on the finish line runs for Full too

**`wmDraw`** (2 re-definitions)

1. base: `65-workout.js:83`
2. `84-tips.js:220`, keeps the earlier one as `_wmDrawV29`: Version 29: the start tip waits for the first exercise's screen (after the warm-up is logged or skipped)
3. `85-motion.js:68`, keeps the earlier one as `_fxWmDraw`: a new exercise: the old card slides away and the next slides in

**`wmGo`** (1 re-definition)

1. base: `65-workout.js:42`
2. `84-tips.js:133`, keeps the earlier one as `_wmGo`: (section) Never when coming back to a workout already going.

**`wmOpen`** (5 re-definitions)

1. base: `65-workout.js:22`
2. `84-tips.js:135`, keeps the earlier one as `_wmOpen`: (section) Never when coming back to a workout already going.
3. `89-more.js:97`, keeps the earlier one as `_wmOpenV28`: (section) the rest-end sound (Me > Workout), off unless turned on
4. `89-v34.js:10`, keeps the earlier one as `_wmOpen34`: (section) going live on a day that already has a lift saved ---
5. `89-v37.js:81`, keeps the earlier one as `_v37wmOpen`: a saved live workout that fails to open: the normal app, and a way back in
6. `89-v38.js:37`, keeps the earlier one as `_v38open`: before live mode opens (Start, Resume, the reload's own come-back) and before the pill brings it back

**`wmRestEnd`** (2 re-definitions)

1. base: `65-workout.js:381`
2. `84-tips.js:163`, keeps the earlier one as `_wmRestEnd`: an applied "+5 lb next set" (wm.bump) holds through the rest, which reloads the steppers, for that one set: see wmSetW
3. `85-motion.js:40`, keeps the earlier one as `_fxRestEnd`: (section) a logged set: its dot fills and a check draws; a new best gets the banner, the car and (Full) the flags (with auto rest the rest screen comes first, so the dot fills when the lift comes back after it)

**`wmRestTick`** (1 re-definition)

1. base: `65-workout.js:374`
2. `85-motion.js:61`, keeps the earlier one as `_fxRestTick`: rest: the last three seconds pulse

**`wmSlots`** (1 re-definition)

1. base: not a function declaration
2. `89-v37.js:129`, keeps the earlier one as `_v37slots`: for the tests only: make the list of exercises throw, as a broken draft would

**`workoutCardHTML`** (1 re-definition)

1. base: `71-live.js:240`
2. `89-more.js:100`, keeps the earlier one as `_workoutCardHTMLV24`: (section) the rest-end sound (Me > Workout), off unless turned on

#### `ACT` handlers defined more than once

| Action | Definitions, in load order (the last one wins and usually calls the one before) |
|---|---|
| `wm-log` | `65-workout.js:351` → `84-tips.js:137` (keeps `_wmLog`) → `85-motion.js:47` (keeps `_fxWmLog`) |
| `wm-swapto` | `65-workout.js:369` → `86-liveswap.js:84` |
| `wm-finish` | `65-workout.js:425` → `84-tips.js:177` (keeps `_wmFinish`) |
| `dayplan-open` | `67-plan.js:180` → `89-v35.js:414` (keeps `_dayplanOpen35`) |
| `sleep-save` | `68-sleep.js:76` → `84-tips.js:199` (keeps `_sleepSave`) |
| `wm-max` | `71-live.js:156` → `89-v37.js:91` (keeps `_v37max`) → `89-v38.js:39` (keeps `_v38max`) |
| `wm-takeswap` | `71-live.js:192` → `86-liveswap.js:82` |
| `wm-nfswap` | `71-live.js:211` → `86-liveswap.js:83` |
| `chat-send` | `78-chat.js:291` → `89-more.js:44` (keeps `_chatSendV28`) |
| `chat-apply` | `78-chat.js:302` → `86-liveswap.js:87` (keeps `_chatApply`) → `89-auto.js:459` (keeps `_chatApplyV29`) → `89-v31.js:382` (keeps `_chatApplyV31`) |

#### Sheet methods replaced after the fact

| Method | Where | Keeps the earlier one as | Why |
|---|---|---|---|
| `OV.coachknow.html` | `88-memory.js:116` | `_knowHtml` | (section) the Memory section of "What the coach knows" --- |
| `OV.plan.html` | `89-one.js:154` | `_planOvV30` | the Plan sheet: the changed workout, its exercises and why |

### Every `ACT` action and where it is finally defined

`data-a="name"` on an element routes its tap to `ACT[name]` (one delegated click listener).

| Action | Final definition | Definitions |
|---|---|---|
| `a` | `85-motion.js:35` | 1 |
| `act` | `60-ui-train.js:301` | 1 |
| `act-del` | `60-ui-train.js:327` | 1 |
| `act-edit` | `60-ui-train.js:302` | 1 |
| `act-fav` | `60-ui-train.js:310` | 1 |
| `act-feel` | `60-ui-train.js:308` | 1 |
| `act-hurt` | `60-ui-train.js:309` | 1 |
| `act-log` | `60-ui-train.js:314` | 1 |
| `act-min` | `60-ui-train.js:307` | 1 |
| `add-back` | `61-ui-today.js:205` | 1 |
| `add-cardio` | `61-ui-today.js:225` | 1 |
| `add-cardio-live` | `61-ui-today.js:230` | 1 |
| `add-lift` | `61-ui-today.js:212` | 1 |
| `add-more` | `61-ui-today.js:276` | 1 |
| `add-open` | `61-ui-today.js:204` | 1 |
| `add-recovery` | `61-ui-today.js:231` | 1 |
| `add-rest` | `61-ui-today.js:236` | 1 |
| `auto-cancel` | `89-auto.js:442` | 1 |
| `auto-edit` | `89-auto.js:445` | 1 |
| `auto-undo` | `89-auto.js:441` | 1 |
| `auto-undo-last` | `89-auto.js:443` | 1 |
| `avatar-set` | `80-ui-me.js:62` | 1 |
| `backup-all` | `82-backup.js:92` | 1 |
| `backup-copy` | `82-backup.js:97` | 1 |
| `backup-food` | `82-backup.js:94` | 1 |
| `backup-workouts` | `82-backup.js:93` | 1 |
| `badge` | `80-ui-me.js:57` | 1 |
| `cd-cancel` | `75-ui-compete.js:118` | 1 |
| `cd-clear` | `75-ui-compete.js:128` | 1 |
| `cd-edit` | `75-ui-compete.js:117` | 1 |
| `cd-save` | `75-ui-compete.js:119` | 1 |
| `chat-again` | `78-chat.js:300` | 1 |
| `chat-apply` | `89-v31.js:382` | 4 |
| `chat-jump` | `79-coachtab.js:112` | 1 |
| `chat-open` | `78-chat.js:347` | 1 |
| `chat-photo-x` | `78-chat.js:182` | 1 |
| `chat-send` | `89-more.js:44` | 2 |
| `cheer` | `67-plan.js:193` | 1 |
| `ci-back` | `62-ui-checkin.js:215` | 1 |
| `ci-log` | `62-ui-checkin.js:232` | 1 |
| `ci-opt` | `62-ui-checkin.js:214` | 1 |
| `ci-pick` | `62-ui-checkin.js:207` | 1 |
| `ci-rest` | `62-ui-checkin.js:222` | 1 |
| `ci-start` | `62-ui-checkin.js:216` | 1 |
| `ci-unfold` | `89-v32.js:16` | 1 |
| `cilog-back` | `61-ui-today.js:206` | 1 |
| `cilog-opt` | `62-ui-checkin.js:273` | 1 |
| `cilog-room` | `62-ui-checkin.js:274` | 1 |
| `cilog-save` | `62-ui-checkin.js:289` | 1 |
| `ck-busy` | `69-coach.js:309` | 1 |
| `ck-eq` | `69-coach.js:308` | 1 |
| `coach-know` | `69-coach.js:306` | 1 |
| `coach-pin` | `79-coachtab.js:104` | 1 |
| `coach-seg` | `79-coachtab.js:142` | 1 |
| `coach-style` | `89-v34.js:352` | 1 |
| `day-today` | `63-nav.js:79` | 1 |
| `dayplan-act` | `67-plan.js:63` | 1 |
| `dayplan-join` | `67-plan.js:68` | 1 |
| `dayplan-open` | `89-v35.js:414` | 2 |
| `dayplan-set` | `67-plan.js:61` | 1 |
| `dayplan-when` | `67-plan.js:65` | 1 |
| `dec1-restore` | `89-v34.js:121` | 1 |
| `deload-off` | `60-ui-train.js:128` | 1 |
| `deload-skip` | `60-ui-train.js:127` | 1 |
| `deload-take` | `60-ui-train.js:126` | 1 |
| `draft-discard` | `61-ui-today.js:158` | 1 |
| `err-resume` | `89-v37.js:27` | 1 |
| `err-x` | `89-v37.js:26` | 1 |
| `fig-play` | `58-figure.js:258` | 1 |
| `fig-view` | `58-figure.js:261` | 1 |
| `filter` | `60-ui-train.js:329` | 1 |
| `filter-fav` | `60-ui-train.js:331` | 1 |
| `filter-quick` | `60-ui-train.js:330` | 1 |
| `fx-preview` | `80-ui-me.js:60` | 1 |
| `go-history` | `60-ui-train.js:278` | 1 |
| `guide-close` | `66-guide.js:219` | 1 |
| `guide-open` | `66-guide.js:216` | 1 |
| `guide-photo-del` | `66-guide.js:146` | 1 |
| `guide-set-save` | `66-guide.js:77` | 1 |
| `guide-swap` | `66-guide.js:223` | 1 |
| `gym-hp` | `80-ui-me.js:90` | 1 |
| `gym-save` | `80-ui-me.js:94` | 1 |
| `health` | `72-ui-health.js:53` | 1 |
| `heat-open` | `62-ui-checkin.js:72` | 1 |
| `heat-pick` | `62-ui-checkin.js:73` | 1 |
| `hist-add` | `60-ui-train.js:496` | 1 |
| `hist-back` | `60-ui-train.js:280` | 1 |
| `hk-import` | `72-ui-health.js:55` | 1 |
| `hk-info` | `72-ui-health.js:75` | 1 |
| `hk-off` | `72-ui-health.js:76` | 1 |
| `hk-toggle` | `72-ui-health.js:54` | 1 |
| `hp-extra` | `62-ui-checkin.js:95` | 1 |
| `hp-flip` | `62-ui-checkin.js:86` | 1 |
| `hp-start` | `62-ui-checkin.js:87` | 1 |
| `hpextra-pick` | `62-ui-checkin.js:96` | 1 |
| `iou-toggle` | `75-ui-compete.js:105` | 1 |
| `lift-goal` | `62-ui-checkin.js:12` | 1 |
| `lift-open` | `61-ui-today.js:310` | 1 |
| `live-addto` | `89-v34.js:27` | 1 |
| `live-new` | `89-v34.js:34` | 1 |
| `lock-askall` | `81-lock.js:192` | 1 |
| `lock-back` | `81-lock.js:141` | 1 |
| `lock-cancel` | `81-lock.js:156` | 1 |
| `lock-change` | `81-lock.js:191` | 1 |
| `lock-forget` | `81-lock.js:193` | 1 |
| `lock-forgot` | `81-lock.js:140` | 1 |
| `lock-go` | `81-lock.js:139` | 1 |
| `lock-key` | `81-lock.js:134` | 1 |
| `lock-kind` | `81-lock.js:184` | 1 |
| `lock-rc` | `81-lock.js:142` | 1 |
| `lock-rc-go` | `81-lock.js:143` | 1 |
| `lock-rc-saved` | `81-lock.js:270` | 1 |
| `lock-reset` | `81-lock.js:149` | 1 |
| `lock-reset-go` | `81-lock.js:150` | 1 |
| `lock-reset-seen` | `81-lock.js:183` | 1 |
| `lockset-go` | `81-lock.js:231` | 1 |
| `lockset-key` | `81-lock.js:226` | 1 |
| `lockset-rc` | `81-lock.js:225` | 1 |
| `lockset-save` | `81-lock.js:254` | 1 |
| `log-cancel` | `87-coachlog.js:306` | 1 |
| `log-day` | `87-coachlog.js:299` | 1 |
| `log-ed` | `87-coachlog.js:297` | 1 |
| `log-go` | `87-coachlog.js:391` | 1 |
| `log-rm` | `87-coachlog.js:298` | 1 |
| `log-undo` | `87-coachlog.js:411` | 1 |
| `mem-cancel` | `88-memory.js:119` | 1 |
| `mem-clear` | `88-memory.js:127` | 1 |
| `mem-clear-no` | `88-memory.js:128` | 1 |
| `mem-clear-yes` | `88-memory.js:129` | 1 |
| `mem-del` | `88-memory.js:126` | 1 |
| `mem-edit` | `88-memory.js:118` | 1 |
| `mem-save` | `88-memory.js:120` | 1 |
| `mem-show` | `88-memory.js:90` | 1 |
| `mem-undo` | `88-memory.js:91` | 1 |
| `mode-set` | `62-ui-checkin.js:176` | 1 |
| `month-nav` | `63-nav.js:108` | 1 |
| `month-open` | `63-nav.js:102` | 1 |
| `more-all` | `61-ui-today.js:277` | 1 |
| `motion-set` | `80-ui-me.js:61` | 1 |
| `move-goal` | `60-ui-train.js:453` | 1 |
| `move-min` | `60-ui-train.js:454` | 1 |
| `name-save` | `80-ui-me.js:63` | 1 |
| `night-edit` | `67-plan.js:123` | 1 |
| `night-reset` | `67-plan.js:127` | 1 |
| `night-save` | `67-plan.js:124` | 1 |
| `night-tick` | `67-plan.js:117` | 1 |
| `note-use` | `67-plan.js:330` | 1 |
| `note-write` | `67-plan.js:318` | 1 |
| `nudge-no` | `60-ui-train.js:157` | 1 |
| `nudge-yes` | `60-ui-train.js:151` | 1 |
| `ov-back` | `50-fx.js:35` | 1 |
| `ov-close` | `50-fx.js:34` | 1 |
| `pg-open` | `89-v35.js:434` | 1 |
| `pg-split` | `89-v35.js:435` | 1 |
| `plan-keep` | `61-ui-today.js:127` | 1 |
| `plan-log` | `67-plan.js:362` | 1 |
| `plan-rest` | `67-plan.js:363` | 1 |
| `plan-set` | `80-ui-me.js:101` | 1 |
| `plan-skip` | `67-plan.js:364` | 1 |
| `plan-start` | `67-plan.js:361` | 1 |
| `plan-switch` | `61-ui-today.js:119` | 1 |
| `pre-log` | `61-ui-today.js:108` | 1 |
| `protect` | `60-ui-train.js:456` | 1 |
| `pv-ask` | `89-v35.js:360` | 1 |
| `pv-edit` | `89-v35.js:316` | 1 |
| `pv-log` | `89-v35.js:358` | 1 |
| `pv-move` | `89-v35.js:337` | 1 |
| `pv-open` | `89-v35.js:315` | 1 |
| `pv-plan` | `89-v35.js:317` | 1 |
| `pv-remove` | `89-v35.js:336` | 1 |
| `pv-start` | `89-v35.js:349` | 1 |
| `pv-step` | `89-v35.js:340` | 1 |
| `pv-swap` | `89-v35.js:339` | 1 |
| `pv-undo` | `89-v35.js:330` | 1 |
| `recap-edit` | `89-v34.js:403` | 1 |
| `recap-take` | `89-v34.js:404` | 1 |
| `rem-save` | `80-ui-me.js:84` | 1 |
| `rest` | `60-ui-train.js:332` | 1 |
| `rest-adopt` | `71-live.js:48` | 1 |
| `rest-len` | `60-ui-train.js:455` | 1 |
| `rest-open` | `61-ui-today.js:285` | 1 |
| `rest-undo` | `60-ui-train.js:333` | 1 |
| `rotate-no` | `69-coach.js:165` | 1 |
| `rotate-yes` | `69-coach.js:164` | 1 |
| `skin-preset` | `80-ui-me.js:58` | 1 |
| `skin-set` | `80-ui-me.js:59` | 1 |
| `sleep-del` | `68-sleep.js:84` | 1 |
| `sleep-feel` | `68-sleep.js:71` | 1 |
| `sleep-open` | `68-sleep.js:58` | 1 |
| `sleep-save` | `84-tips.js:199` | 2 |
| `sleep-step` | `68-sleep.js:66` | 1 |
| `sleepgoal` | `68-sleep.js:130` | 1 |
| `split-set` | `62-ui-checkin.js:7` | 1 |
| `stakes-edit` | `75-ui-compete.js:106` | 1 |
| `stakes-save` | `75-ui-compete.js:107` | 1 |
| `stall-open` | `60-ui-train.js:125` | 1 |
| `stall-reset` | `60-ui-train.js:130` | 1 |
| `stall-swap` | `60-ui-train.js:135` | 1 |
| `stall-x` | `60-ui-train.js:129` | 1 |
| `surprise` | `60-ui-train.js:328` | 1 |
| `sw-del` | `83-swipe.js:49` | 1 |
| `sw-edit` | `83-swipe.js:48` | 1 |
| `swap-undo` | `86-liveswap.js:69` | 1 |
| `swapback-no` | `60-ui-train.js:150` | 1 |
| `swapback-yes` | `60-ui-train.js:144` | 1 |
| `tabpos` | `64-dock.js:171` | 1 |
| `timer-add` | `55-rest.js:37` | 1 |
| `timer-x` | `55-rest.js:43` | 1 |
| `tip-act` | `84-tips.js:96` | 1 |
| `tip-open` | `84-tips.js:89` | 1 |
| `tip-x` | `84-tips.js:87` | 1 |
| `tips-set` | `84-tips.js:109` | 1 |
| `undo` | `50-fx.js:93` | 1 |
| `v31-held` | `89-v31.js:345` | 1 |
| `v31-open` | `89-v31.js:218` | 1 |
| `v31-set` | `89-v31.js:222` | 1 |
| `v31-set-undo` | `89-v31.js:234` | 1 |
| `weigh-save` | `80-ui-me.js:102` | 1 |
| `who` | `80-ui-me.js:117` | 1 |
| `who-pick` | `80-ui-me.js:118` | 1 |
| `wk-ownclear` | `71-live.js:256` | 1 |
| `wk-rest` | `71-live.js:255` | 1 |
| `wk-set` | `71-live.js:254` | 1 |
| `wm-bail` | `89-v37.js:52` | 1 |
| `wm-bump` | `71-live.js:100` | 1 |
| `wm-comeback` | `71-live.js:193` | 1 |
| `wm-del` | `65-workout.js:366` | 1 |
| `wm-done` | `65-workout.js:442` | 1 |
| `wm-drop` | `65-workout.js:195` | 1 |
| `wm-editx` | `65-workout.js:340` | 1 |
| `wm-failx` | `89-v37.js:53` | 1 |
| `wm-felt` | `71-live.js:97` | 1 |
| `wm-finish` | `84-tips.js:177` | 2 |
| `wm-fmin` | `65-workout.js:424` | 1 |
| `wm-go` | `65-workout.js:43` | 1 |
| `wm-goto` | `65-workout.js:368` | 1 |
| `wm-heat` | `65-workout.js:443` | 1 |
| `wm-heatmin` | `65-workout.js:524` | 1 |
| `wm-howto` | `65-workout.js:165` | 1 |
| `wm-iv` | `65-workout.js:521` | 1 |
| `wm-lap` | `65-workout.js:517` | 1 |
| `wm-lapundo` | `65-workout.js:518` | 1 |
| `wm-leave` | `65-workout.js:193` | 1 |
| `wm-lift` | `65-workout.js:66` | 1 |
| `wm-log` | `85-motion.js:47` | 3 |
| `wm-max` | `89-v38.js:39` | 3 |
| `wm-mini` | `71-live.js:155` | 1 |
| `wm-next` | `65-workout.js:372` | 1 |
| `wm-nfday` | `71-live.js:213` | 1 |
| `wm-nfplan` | `71-live.js:214` | 1 |
| `wm-nfswap` | `86-liveswap.js:83` | 2 |
| `wm-nfx` | `71-live.js:210` | 1 |
| `wm-notfeel` | `71-live.js:209` | 1 |
| `wm-notgym` | `65-workout.js:370` | 1 |
| `wm-pad` | `71-live.js:166` | 1 |
| `wm-padkey` | `71-live.js:167` | 1 |
| `wm-padok` | `71-live.js:169` | 1 |
| `wm-padx` | `71-live.js:168` | 1 |
| `wm-parknow` | `71-live.js:197` | 1 |
| `wm-parkskip` | `71-live.js:199` | 1 |
| `wm-parkstill` | `71-live.js:198` | 1 |
| `wm-photo-open` | `66-guide.js:143` | 1 |
| `wm-photo-x` | `66-guide.js:144` | 1 |
| `wm-pip` | `65-workout.js:339` | 1 |
| `wm-prev` | `65-workout.js:371` | 1 |
| `wm-quit` | `65-workout.js:191` | 1 |
| `wm-r` | `65-workout.js:338` | 1 |
| `wm-rate` | `71-live.js:236` | 1 |
| `wm-restadd` | `65-workout.js:387` | 1 |
| `wm-restless` | `71-live.js:141` | 1 |
| `wm-restskip` | `65-workout.js:388` | 1 |
| `wm-resume` | `65-workout.js:60` | 1 |
| `wm-room` | `65-workout.js:523` | 1 |
| `wm-save` | `65-workout.js:431` | 1 |
| `wm-sfinish` | `65-workout.js:556` | 1 |
| `wm-sheetx` | `65-workout.js:155` | 1 |
| `wm-snext` | `65-workout.js:526` | 1 |
| `wm-sprev` | `65-workout.js:525` | 1 |
| `wm-stagelog` | `65-workout.js:569` | 1 |
| `wm-station` | `65-workout.js:519` | 1 |
| `wm-sthow` | `65-workout.js:520` | 1 |
| `wm-stretchnext` | `65-workout.js:522` | 1 |
| `wm-swap` | `65-workout.js:367` | 1 |
| `wm-swapall` | `71-live.js:189` | 1 |
| `wm-swapto` | `86-liveswap.js:84` | 2 |
| `wm-taken` | `71-live.js:191` | 1 |
| `wm-takeswap` | `86-liveswap.js:82` | 2 |
| `wm-thumb` | `71-live.js:237` | 1 |
| `wm-toggle` | `65-workout.js:516` | 1 |
| `wm-unfinish` | `65-workout.js:426` | 1 |
| `wm-unquit` | `65-workout.js:192` | 1 |
| `wm-vol` | `65-workout.js:417` | 1 |
| `wm-w` | `65-workout.js:337` | 1 |
| `wm-warm` | `65-workout.js:335` | 1 |
| `wm-warmlog` | `65-workout.js:336` | 1 |

### Every sheet (`OV`)

| Sheet type | Defined |
|---|---|
| `act` | `60-ui-train.js:283` |
| `add` | `61-ui-today.js:185` |
| `backuptext` | `82-backup.js:102` |
| `badge` | `50-fx.js:195` |
| `badgeinfo` | `50-fx.js:200` |
| `chat` | `78-chat.js:333` |
| `cilog` | `62-ui-checkin.js:257` |
| `coachknow` | `69-coach.js:276` |
| `health` | `72-ui-health.js:42` |
| `heat` | `62-ui-checkin.js:67` |
| `hkinfo` | `72-ui-health.js:65` |
| `hpextra` | `62-ui-checkin.js:89` |
| `lead` | `50-fx.js:204` |
| `lift` | `61-ui-today.js:299` |
| `livesaved` | `89-v34.js:17` |
| `lockset` | `81-lock.js:198` |
| `memchg` | `88-memory.js:82` |
| `month` | `63-nav.js:85` |
| `more` | `61-ui-today.js:271` |
| `night` | `67-plan.js:120` |
| `pg` | `89-v35.js:428` |
| `pgsplit` | `89-v35.js:433` |
| `plan` | `67-plan.js:176` |
| `pv` | `89-v35.js:287` |
| `restday` | `61-ui-today.js:281` |
| `sleep` | `68-sleep.js:52` |
| `weekwin` | `50-fx.js:209` |
| `who` | `80-ui-me.js:112` |

### Database call sites

Reads arrive through the listeners in `connect()`; these are the places that write.

| Call | Path argument | In function | Where |
|---|---|---|---|
| `db.doc` | `path` | `(anonymous)` | `00-core.js:344` |
| `db.doc` | `path` | `(anonymous)` | `00-core.js:351` |
| `del` | `path` | `write` | `00-core.js:356` |
| `put` | `path` | `write` | `00-core.js:356` |
| `write` | `PATH.profile(pid)` | `saveProfile` | `00-core.js:368` |
| `db.doc` | `acctPath` | `(anonymous)` | `00-core.js:436` |
| `db.doc` | `acctDraftsPath` | `(anonymous)` | `00-core.js:444` |
| `put` | `p` | `importLocal` | `00-core.js:471` |
| `db.doc` | `PATH.food(pid, d)` | `(anonymous)` | `00-core.js:503` |
| `db.collection` | `c[0]` | `(anonymous)` | `00-core.js:528` |
| `db.collection` | `colPath` | `subCol` | `00-core.js:552` |
| `db.doc` | `path` | `subDoc` | `00-core.js:560` |
| `db.doc` | `path` | `subOwn` | `00-core.js:571` |
| `put` | `path` | `saveRecord` | `10-program.js:508` |
| `put` | `path` | `removeRecord` | `10-program.js:566` |
| `del` | `path` | `removeRecord` | `10-program.js:566` |
| `put` | `path` | `saveSettings` | `10-program.js:574` |
| `write` | `path` | `logActivity` | `20-activities.js:145` |
| `write` | `path` | `removeActivity` | `20-activities.js:151` |
| `write` | `path` | `syncWatch` | `20-activities.js:163` |
| `write` | `PATH.session(me(), date)` | `logRest` | `20-activities.js:167` |
| `put` | `path` | `lockWeeks` | `30-score.js:50` |
| `put` | `'results/' + w.ws` | `closeWeeks` | `30-score.js:187` |
| `write` | `path` | `applyHealthImport` | `45-health.js:129` |
| `write` | `PATH.sleep(pid, date)` | `applyHealthImport` | `45-health.js:140` |
| `write` | `u.path` | `ACT.undo` | `50-fx.js:97` |
| `put` | `PATH.profile(pid)` | `keepBadges` | `50-fx.js:108` |
| `write` | `path` | `ACT['rest-undo']` | `60-ui-train.js:333` |
| `write` | `PATH.plan(pid, date)` | `savePlan` | `67-plan.js:54` |
| `write` | `PATH.plan(pid, date)` | `savePlan` | `67-plan.js:57` |
| `write` | `PATH.plan(o, date)` | `ACT['dayplan-join']` | `67-plan.js:76` |
| `write` | `'cheers/' + id` | `ACT.cheer` | `67-plan.js:195` |
| `write` | `'cheers/' + id` | `ACT.cheer` | `67-plan.js:197` |
| `write` | `PATH.note(pid, mon)` | `ACT['note-write']` | `67-plan.js:322` |
| `write` | `PATH.note(pid, mon)` | `ACT['note-write']` | `67-plan.js:328` |
| `write` | `PATH.sleep(pid, date)` | `ACT['sleep-save']` | `68-sleep.js:80` |
| `write` | `PATH.sleep(pid, date)` | `ACT['sleep-del']` | `68-sleep.js:86` |
| `write` | `path` | `ACT['hk-off']` | `72-ui-health.js:78` |
| `write` | `'iou/' + ws` | `ACT['iou-toggle']` | `75-ui-compete.js:105` |
| `write` | `'comp/settings'` | `ACT['stakes-save']` | `75-ui-compete.js:113` |
| `write` | `'comp/settings'` | `ACT['cd-save']` | `75-ui-compete.js:124` |
| `write` | `'comp/settings'` | `ACT['cd-clear']` | `75-ui-compete.js:130` |
| `write` | `chatPath(who, id)` | `chatAsk` | `78-chat.js:285` |
| `write` | `chatPath(who, uid())` | `ACT['chat-send']` | `78-chat.js:297` |
| `write` | `path` | `ACT['chat-apply']` | `78-chat.js:315` |
| `write` | `chatPath(pid, uid())` | `ACT['tip-open']` | `84-tips.js:93` |
| `write` | `u.card.path` | `ACT['swap-undo']` | `86-liveswap.js:75` |
| `write` | `path` | `ACT['chat-apply']` | `86-liveswap.js:97` |
| `del` | `'activity'` | `logLinesOf` | `87-coachlog.js:193` |
| `del` | `'sleep'` | `logLinesOf` | `87-coachlog.js:195` |
| `del` | `'weigh'` | `logLinesOf` | `87-coachlog.js:196` |
| `del` | `'plan'` | `logLinesOf` | `87-coachlog.js:197` |
| `write` | `spath` | `logApply` | `87-coachlog.js:365` |
| `write` | `p` | `logApply` | `87-coachlog.js:371` |
| `write` | `PATH.profile(pid)` | `logApply` | `87-coachlog.js:376` |
| `write` | `p` | `logRevert` | `87-coachlog.js:384` |
| `write` | `PATH.profile(pid)` | `logRevert` | `87-coachlog.js:385` |
| `write` | `x.path` | `ACT['log-go']` | `87-coachlog.js:402` |
| `write` | `u.card.path` | `ACT['log-undo']` | `87-coachlog.js:415` |
| `write` | `path` | `ACT['mem-undo']` | `88-memory.js:95` |
| `write` | `spath` | `(anonymous)` | `89-auto.js:158` |
| `write` | `it.path` | `autoRevert` | `89-auto.js:416` |
| `write` | `PATH.profile(pid)` | `autoRevert` | `89-auto.js:421` |
| `write` | `x.path` | `autoUndo` | `89-auto.js:437` |
| `write` | `path` | `ACT['chat-apply']` | `89-auto.js:465` |
| `write` | `chatPath(c.who, uid())` | `ACT['chat-send']` | `89-more.js:48` |
| `write` | `PATH.profile(pid)` | `v31SetRevert` | `89-v31.js:186` |
| `write` | `path` | `ACT['v31-set']` | `89-v31.js:229` |
| `write` | `u.path` | `ACT['v31-set-undo']` | `89-v31.js:238` |
| `write` | `path` | `v31Do` | `89-v31.js:256` |
| `write` | `PATH.profile(pid)` | `autoRevert` | `89-v31.js:309` |
| `write` | `path` | `mark` | `89-v31.js:348` |
| `write` | `path` | `ACT['chat-apply']` | `89-v31.js:389` |
| `write` | `PATH.recap(pid, date)` | `ACT['recap-take']` | `89-v34.js:415` |
| `write` | `u.path` | `ACT['pv-undo']` | `89-v35.js:332` |

### Database listeners

| Target | In function | Where |
|---|---|---|
| `ref` | `(anonymous)` | `00-core.js:487` |
| `db.collection(colPath)` | `subCol` | `00-core.js:552` |
| `db.doc(path)` | `subDoc` | `00-core.js:560` |
| `db.doc(path)` | `subOwn` | `00-core.js:571` |

### This phone's storage (localStorage)

| Key | Calls | Where |
|---|---|---|
| `'ml.badges.' + pid` | prefGet, prefSet | `50-fx.js` |
| `'ml.cheersSeen'` | lsGet, lsSet | `67-plan.js` |
| `'ml.haslock'` | lsGet, lsSet | `81-lock.js` |
| `'ml.kv'` | lsGet, lsSet | `00-core.js` |
| `'ml.lockfail'` | lsGet, lsSet | `81-lock.js` |
| `'ml.me'` | prefGet, lsSet, prefSet, lsGet | `10-program.js` `80-ui-me.js` `90-main.js` |
| `'ml.night'` | lsGet, lsSet | `67-plan.js` |
| `'ml.phone'` | lsGet, lsSet | `81-lock.js` |
| `'ml.planskip'` | lsGet, lsSet | `67-plan.js` |
| `'ml.rem'` | lsGet, lsSet | `81-lock.js` |
| `'ml.seenFinalWeek'` | prefGet, prefSet | `50-fx.js` |
| `'ml.seenWeek'` | prefGet, prefSet | `50-fx.js` |
| `'ml.sessions'` | lsGet, lsSet | `00-core.js` |
| `'ml.settings'` | lsSet, lsGet | `00-core.js` |
| `'ml.tabpos'` | lsGet, lsSet | `64-dock.js` |
| `'ml.ui'` | lsSet, lsGet | `00-core.js` |
| `GAP_KEY` | lsGet, lsSet | `89-v34.js` |
| `NOPHOTO_KEY` | lsGet, lsSet | `78-chat.js` |
| `W.l` | lsSet | `89-v31.js` |
| `WM_KEY` | lsGet, lsSet | `65-workout.js` |
| `k` | localStorage.getItem, localStorage.setItem, lsGet, lsSet, sessionStorage.getItem, sessionStorage.setItem | `00-core.js` `81-lock.js` `89-v31.js` |
| `pid === 'tyson' ? 'ml.drafts' : 'ml.drafts.' + pid` | lsSet, lsGet | `00-core.js` |
| `tipDayKey(pid)` | lsGet, lsSet | `84-tips.js` |

### Timers

| Kind | Delay | In function | Where |
|---|---|---|---|
| setTimeout | `ms \|\| 2200` | `toast` | `00-core.js:41` |
| setTimeout | `300` | `prefSet` | `00-core.js:430` |
| setTimeout | `1500` | `persistDrafts` | `00-core.js:453` |
| setTimeout | `10000` | `(anonymous)` | `00-core.js:486` |
| setTimeout | `10000` | `connect` | `00-core.js:536` |
| setTimeout | `15000` | `(anonymous)` | `31-old-weeks.js:56` |
| setTimeout | `0` | `renderOv` | `50-fx.js:7` |
| requestAnimationFrame | `` | `burst` | `50-fx.js:56` |
| requestAnimationFrame | `` | `fxTick` | `50-fx.js:69` |
| setTimeout | `6000` | `offerUndo` | `50-fx.js:85` |
| setTimeout | `ms \|\| 6000` | `toastAction` | `50-fx.js:91` |
| setTimeout | `900` | `milestone` | `50-fx.js:130` |
| setTimeout | `8000` | `restDraw` | `55-rest.js:23` |
| setInterval | `250` | `restStart` | `55-rest.js:31` |
| setInterval | `250` | `ACT['timer-add']` | `55-rest.js:40` |
| requestAnimationFrame | `` | `figTick` | `58-figure.js:252` |
| requestAnimationFrame | `` | `figKick` | `58-figure.js:254` |
| setTimeout | `90` | `(anonymous)` | `63-nav.js:59` |
| requestAnimationFrame | `` | `tbStep` | `63-nav.js:193` |
| requestAnimationFrame | `` | `tbLift` | `63-nav.js:209` |
| setTimeout | `140` | `(anonymous)` | `63-nav.js:225` |
| setTimeout | `200` | `sheetBack` | `63-nav.js:268` |
| setTimeout | `ms` | `(anonymous)` | `64-dock.js:45` |
| setTimeout | `ms` | `(anonymous)` | `64-dock.js:69` |
| setTimeout | `0` | `up` | `64-dock.js:96` |
| setTimeout | `0` | `tapDone` | `64-dock.js:106` |
| setTimeout | `400` | `(anonymous)` | `64-dock.js:110` |
| setTimeout | `300` | `(anonymous)` | `64-dock.js:116` |
| setInterval | `250` | `dockStart` | `64-dock.js:122` |
| setInterval | `1000` | `dockWake` | `64-dock.js:127` |
| setInterval | `250` | `wmOpen` | `65-workout.js:38` |
| setTimeout | `2500` | `wmOpen` | `65-workout.js:39` |
| setInterval | `30` | `wmCountUp` | `65-workout.js:172` |
| setTimeout | `900` | `(anonymous)` | `66-guide.js:116` |
| setTimeout | `0` | `cheerLinesHTML` | `67-plan.js:216` |
| setInterval | `60000` | `(top level)` | `67-plan.js:338` |
| setTimeout | `CHAT_RETRY_MS` | `(anonymous)` | `78-chat.js:262` |
| requestAnimationFrame | `` | `(anonymous)` | `79-coachtab.js:104` |
| requestAnimationFrame | `` | `ACT['coach-pin']` | `79-coachtab.js:104` |
| setInterval | `30000` | `(top level)` | `79-coachtab.js:126` |
| setTimeout | `1000` | `lockTick` | `81-lock.js:116` |
| setTimeout | `260` | `swipeClose` | `83-swipe.js:20` |
| setTimeout | `700` | `tipPump` | `84-tips.js:40` |
| setTimeout | `TIP_MS + (t.acts && t.acts.length ? 2000` | `tipDraw` | `84-tips.js:65` |
| setTimeout | `400` | `tipHide` | `84-tips.js:70` |
| setTimeout | `400` | `wmOpen` | `84-tips.js:135` |
| setTimeout | `250` | `wmDraw` | `84-tips.js:220` |
| setTimeout | `ms` | `fxOverlay` | `85-motion.js:27` |
| setTimeout | `600` | `wmDraw` | `85-motion.js:81` |
| setTimeout | `1600` | `(anonymous)` | `89-v31.js:210` |
| setTimeout | `260` | `toCard` | `89-v31.js:210` |
| setTimeout | `260` | `v31Open` | `89-v31.js:212` |
| requestAnimationFrame | `` | `tick` | `89-v35.js:389` |
| requestAnimationFrame | `` | `g.onpointerdown` | `89-v35.js:391` |
| setTimeout | `160` | `g.onpointercancel` | `89-v35.js:396` |
| setTimeout | `350` | `(anonymous)` | `89-v37.js:120` |
| setTimeout | `0` | `render` | `90-main.js:62` |
| setTimeout | `Math.max(50, skelUntil - Date.now())` | `render` | `90-main.js:67` |
| setTimeout | `260` | `onLogChange` | `90-main.js:132` |
| setTimeout | `260` | `onLogChange` | `90-main.js:133` |
| setTimeout | `300` | `(anonymous)` | `90-main.js:160` |

### Event listeners

| Target | Event | In function | Where |
|---|---|---|---|
| `document` | 'pointerdown' | `(top level)` | `55-rest.js:45` |
| `document` | 'input' | `(top level)` | `58-figure.js:265` |
| `document` | 'visibilitychange' | `(top level)` | `58-figure.js:267` |
| `el` | ev | `(anonymous)` | `63-nav.js:56` |
| `el` | 'scroll' | `stripPlace` | `63-nav.js:57` |
| `document` | 'click' | `(top level)` | `63-nav.js:150` |
| `document` | 'pointerdown' | `(top level)` | `63-nav.js:222` |
| `document` | 'pointermove' | `(top level)` | `63-nav.js:227` |
| `document` | 'pointerup' | `(top level)` | `63-nav.js:232` |
| `document` | 'pointercancel' | `(top level)` | `63-nav.js:233` |
| `document` | 'dragstart' | `(top level)` | `63-nav.js:234` |
| `document` | 'contextmenu' | `(top level)` | `63-nav.js:235` |
| `document` | 'click' | `(top level)` | `63-nav.js:236` |
| `window` | 'scroll' | `(top level)` | `63-nav.js:246` |
| `document` | 'touchstart' | `(top level)` | `63-nav.js:269` |
| `document` | 'touchmove' | `(top level)` | `63-nav.js:287` |
| `document` | 'touchend' | `(top level)` | `63-nav.js:308` |
| `document` | 'touchcancel' | `(top level)` | `63-nav.js:321` |
| `window` | ev | `(anonymous)` | `64-dock.js:88` |
| `window.visualViewport` | ev | `(anonymous)` | `64-dock.js:89` |
| `document` | 'focusin' | `dockStart` | `64-dock.js:90` |
| `document` | 'pointerdown' | `dockStart` | `64-dock.js:95` |
| `document` | 'pointerup' | `dockStart` | `64-dock.js:97` |
| `document` | 'pointercancel' | `dockStart` | `64-dock.js:97` |
| `document` | 'click' | `dockStart` | `64-dock.js:105` |
| `document` | 'click' | `(anonymous)` | `64-dock.js:110` |
| `document` | 'focusout' | `dockStart` | `64-dock.js:107` |
| `window` | 'resize' | `dockStart` | `64-dock.js:113` |
| `window.visualViewport` | 'resize' | `dockStart` | `64-dock.js:114` |
| `document` | 'visibilitychange' | `dockStart` | `64-dock.js:120` |
| `window` | 'focus' | `dockStart` | `64-dock.js:121` |
| `wmEl` | 'click' | `(top level)` | `65-workout.js:156` |
| `wmEl` | 'input' | `(top level)` | `65-workout.js:562` |
| `document` | 'input' | `(top level)` | `66-guide.js:62` |
| `document` | 'keydown' | `(top level)` | `66-guide.js:63` |
| `document` | 'change' | `(top level)` | `66-guide.js:124` |
| `document` | 'error' | `(top level)` | `66-guide.js:154` |
| `gdEl` | 'click' | `(top level)` | `66-guide.js:220` |
| `document` | 'keydown' | `(top level)` | `66-guide.js:221` |
| `document` | 'input' | `(top level)` | `66-guide.js:261` |
| `document` | 'visibilitychange' | `(top level)` | `71-live.js:157` |
| `document` | 'change' | `(top level)` | `74-ui-scan.js:37` |
| `window` | 'scroll' | `(top level)` | `79-coachtab.js:121` |
| `nb` | 'click' | `(anonymous)` | `79-coachtab.js:122` |
| `document` | 'DOMContentLoaded' | `(top level)` | `79-coachtab.js:122` |
| `nb` | 'click' | `(top level)` | `79-coachtab.js:123` |
| `t` | 'input' | `coachAfter` | `79-coachtab.js:140` |
| `document` | 'pointerdown' | `(top level)` | `79-coachtab.js:144` |
| `document` | 'change' | `(top level)` | `81-lock.js:129` |
| `document` | 'keydown' | `(top level)` | `81-lock.js:130` |
| `document` | 'keydown' | `(top level)` | `81-lock.js:272` |
| `r` | 'transitionend' | `swipeClose` | `83-swipe.js:20` |
| `document` | 'touchstart' | `(top level)` | `83-swipe.js:24` |
| `document` | 'touchmove' | `(top level)` | `83-swipe.js:31` |
| `document` | 'touchend' | `(top level)` | `83-swipe.js:38` |
| `document` | 'click' | `(top level)` | `83-swipe.js:44` |
| `el` | 'touchstart' | `tipTouch` | `84-tips.js:82` |
| `el` | 'touchmove' | `tipTouch` | `84-tips.js:83` |
| `el` | 'touchend' | `tipTouch` | `84-tips.js:85` |
| `el` | 'touchcancel' | `tipTouch` | `84-tips.js:85` |
| `el` | 'animationend' | `fxAdd` | `85-motion.js:12` |
| `document` | 'pointerdown' | `fxOverlay` | `85-motion.js:27` |
| `el` | 'animationend' | `fxOverlay` | `85-motion.js:27` |
| `g` | 'animationend' | `wmDraw` | `85-motion.js:81` |
| `document` | 'input' | `(top level)` | `87-coachlog.js:326` |
| `document` | 'change' | `(top level)` | `87-coachlog.js:327` |
| `document` | 'pointerdown' | `(top level)` | `89-more.js:98` |
| `document` | 'toggle' | `(top level)` | `89-v32.js:35` |
| `g` | 'touchmove' | `(anonymous)` | `89-v35.js:371` |
| `goal` | 'change' | `pgWire` | `89-v35.js:439` |
| `b` | 'click' | `(anonymous)` | `89-v35.js:440` |
| `window` | 'error' | `(top level)` | `89-v37.js:69` |
| `window` | 'unhandledrejection' | `(top level)` | `89-v37.js:74` |
| `document` | 'visibilitychange' | `(top level)` | `89-v37.js:104` |
| `window` | 'pageshow' | `(top level)` | `89-v37.js:105` |
| `wmEl` | 'touchstart' | `(top level)` | `89-v37.js:107` |
| `wmEl` | 'touchmove' | `(top level)` | `89-v37.js:112` |
| `wmEl` | 'touchcancel' | `(top level)` | `89-v37.js:116` |
| `wmEl` | 'touchend' | `(top level)` | `89-v37.js:117` |
| `document` | 'click' | `(top level)` | `89-v37.js:126` |
| `window` | 'scroll' | `(top level)` | `90-main.js:20` |
| `cb` | 'click' | `(anonymous)` | `90-main.js:100` |
| `rb` | 'click' | `(anonymous)` | `90-main.js:100` |
| `r` | 'input' | `(anonymous)` | `90-main.js:135` |
| `r` | 'change' | `(anonymous)` | `90-main.js:135` |
| `document` | 'input' | `(top level)` | `90-main.js:151` |
| `document` | 'change' | `(top level)` | `90-main.js:152` |
| `r` | 'focusin' | `(anonymous)` | `90-main.js:155` |
| `r` | 'focusout' | `(anonymous)` | `90-main.js:156` |
| `document` | 'click' | `(top level)` | `90-main.js:168` |
| `ovRoot` | 'input' | `(top level)` | `90-main.js:196` |
| `ovRoot` | 'change' | `(top level)` | `90-main.js:197` |
| `ovRoot` | 'click' | `(top level)` | `90-main.js:198` |
| `document` | 'change' | `(top level)` | `90-main.js:199` |
| `document` | 'input' | `(top level)` | `90-main.js:200` |
| `document` | 'click' | `(top level)` | `90-main.js:207` |
| `document` | 'keydown' | `(top level)` | `90-main.js:208` |
| `b` | 'click' | `(anonymous)` | `90-main.js:239` |
| `b` | 'click' | `(anonymous)` | `90-main.js:240` |
| `b` | 'click' | `(anonymous)` | `90-main.js:241` |
| `b` | 'click' | `(anonymous)` | `90-main.js:242` |
| `b` | 'click' | `(anonymous)` | `90-main.js:243` |
| `b` | 'click' | `(anonymous)` | `90-main.js:244` |
| `b` | 'click' | `(anonymous)` | `90-main.js:245` |
| `b` | 'click' | `(anonymous)` | `90-main.js:246` |
| `b` | 'click' | `(anonymous)` | `90-main.js:247` |
| `b` | 'click' | `(anonymous)` | `90-main.js:248` |
| `b` | 'click' | `(anonymous)` | `90-main.js:250` |
| `b` | 'click' | `(anonymous)` | `90-main.js:251` |
| `goal` | 'change' | `bind` | `90-main.js:254` |
| `form` | 'submit' | `bind` | `90-main.js:255` |
| `ca` | 'change' | `bind` | `90-main.js:256` |
| `dd` | 'click' | `bind` | `90-main.js:257` |
| `eh` | 'change' | `bind` | `90-main.js:258` |
| `ib` | 'click' | `bind` | `90-main.js:259` |
| `idm` | 'click' | `bind` | `90-main.js:260` |
| `iok` | 'click' | `bind` | `90-main.js:261` |
| `sb` | 'click' | `bindSaveBar` | `90-main.js:264` |
| `del` | 'click' | `bindSaveBar` | `90-main.js:265` |
| `mq` | 'change' | `boot` | `90-main.js:324` |
| `window` | 'hashchange' | `boot` | `90-main.js:325` |
| `document` | 'visibilitychange' | `boot` | `90-main.js:328` |
| `window` | 'pagehide' | `boot` | `90-main.js:329` |
| `window` | 'pageshow' | `boot` | `90-main.js:330` |
| `window` | 'focus' | `boot` | `90-main.js:331` |

### Observers

| Kind | In function | Where |
|---|---|---|
| IntersectionObserver | `dockStart` | `64-dock.js:79` |
| IntersectionObserver | `dockStart` | `64-dock.js:86` |
| MutationObserver | `dockStart` | `64-dock.js:116` |
| MutationObserver | `` | `84-tips.js:74` |

