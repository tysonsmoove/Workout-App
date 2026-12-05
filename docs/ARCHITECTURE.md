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
- Beside the page: `foods.json` (USDA foods, fetched on first search) and `restaurants.json` (chains and menus,
  fetched when Restaurants opens). No other network requests, except Google Fonts for the chosen font.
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
   subscribes to every collection and document it uses (table below), plus the signed-in person's private
   `data/users/<uid>/prefs` and `data/users/<uid>/drafts`. When every listener has delivered a server snapshot the
   app is **ready** (`state.ready`, `onReady()`); nothing is written before that. After 10 s without that, the page
   says the log is still loading.
3. **onReady()**: adopts the account's memory (`adoptAccount`: profile choice, drafts), closes finished weeks
   (`openWeek`: writes `results/<monday>` once, and each person's `weekgoals/<monday>` for every week that has none),
   restores a live workout that was in progress, and draws.
4. **Every snapshot** replaces that collection or document in `state` with a deep copy (`dbCopy`) and calls
   `render()`.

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

- `state.data[pid]` holds one person's documents by kind; shared collections sit on `state` (`customFoods`,
  `results`, `iou`, `cheers`, `teamchat`, `rests`, `preps`, `comp`).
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
| `profiles/<pid>/food/<date>` | `items[]` and `water` for a day | Fuel, Snap a Meal, restaurants, meal preps, the coach |
| `profiles/<pid>/health/<date>` | Apple Health import for a day | the paste box |
| `profiles/<pid>/weekgoals/<monday>` | One snapshot of a person's targets for a week | `openWeek` on load and on a new week; written once |
| `profiles/<pid>/meals/<id>` | A saved meal | Fuel |
| `profiles/<pid>/plans/<date>` | What a person means to do on a day; since Version 35 also the planned workout list (`workout[]`, `no[]`) | planning, the check-in, the preview, the coach |
| `profiles/<pid>/notes/<monday>` | The Sunday coach note | the coach note card |
| `profiles/<pid>/sleep/<date>` | One night | the sleep sheet |
| `profiles/<pid>/chat/<id>` | One message of a person's chat with the coach | the Coach tab |
| `profiles/<pid>/recaps/<date>` | The coach's take on a past day | the recap |
| `foods/<id>` | A custom food, shared | Fuel |
| `restaurants/<id>`, `restaurants/fix-<chain>` | A place we added; our corrected numbers for a chain | Restaurants |
| `preps/<id>` | A meal prep batch | Meal Preps |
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
| `profiles/<pid>/food/<date>` | Items without `meal`, with `n` as `[cal, protein, carbs, fat]` | `n` is read by position; a missing meal is "other" |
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
| Modules | 52 |
| Lines of JavaScript | 14136 |
| Bytes of JavaScript | 1392305 |
| Function reassignments (a file replacing a function an earlier file defined) | 100 in 65 chains |
| `ACT` handlers | 382 (15 re-definitions) |
| Sheets (`OV`) | 46 (3 sheet methods replaced after the fact) |
| Timer call sites | 58 |
| Event listener call sites | 124 |
| Observers | 3 |
| Database listeners (`onSnapshot` call sites) | 3 |

### Modules, in build order

| File | Lines | KB | First comment |
|---|---|---|---|
| `00-core.js` | 479 | 34.2 | Dates (calendar math in UTC, "today" in Indianapolis) |
| `05-icons.js` | 63 | 6.4 | Version 26: one set of line icons, drawn here, in the tab bar's style |
| `10-program.js` | 551 | 48.0 | Lifting program (Push / Pull / Legs) |
| `20-activities.js` | 168 | 20.1 | Pick-your-own activities: a gentle menu, logged by minutes |
| `30-score.js` | 335 | 28.7 | Weekly targets, locked per week |
| `40-nutrition.js` | 214 | 15.2 | Nutrition: daily targets, food log, food database |
| `45-health.js` | 154 | 11.5 | Apple Health import: text copied by a Shortcut, pasted into the app |
| `50-fx.js` | 214 | 16.8 | Overlays, celebrations, and the action registry |
| `55-rest.js` | 46 | 3.8 | Rest timer: a bar in the foot of the lift sheet |
| `57-moves.js` | 16 | 1.3 | 57-moves.js: the cool-down stretch sequence of a guided session. |
| `58-figure.js` | 200 | 19.9 | 58-figure.js: an articulated figure, drawn from joint angles, with the equipment to scale |
| `59-figures.js` | 229 | 25.4 | 59-figures.js: one animation for every exercise, station and stretch |
| `59-guide-text.js` | 1204 | 59.0 | 59-guide-text.js: full how-to card text. Pure data, and the only top-level name is GUIDE. |
| `60-ui-train.js` | 566 | 67.8 | Train: shared pieces |
| `61-ui-today.js` | 259 | 24.3 | Train: the Today card, the date sheet, the Add sheet, the lift sheet |
| `62-ui-checkin.js` | 313 | 34.0 | The daily check-in, the Healthplex, and the settings that go with them |
| `63-nav.js` | 238 | 20.0 | Version 21: the week strip, the month view, day swipes, the tab bar, sheet gestures |
| `64-dock.js` | 129 | 10.5 | Version 22: keeping the tab bar on the part of the screen that can be seen |
| `65-workout.js` | 503 | 55.8 | Workout mode: a full-screen, guided session |
| `66-guide.js` | 243 | 24.1 | 66-guide.js: the guide for every move |
| `67-plan.js` | 357 | 42.0 | 67-plan.js: tomorrow, the week, shared plans, cheers, patterns, the Sunday note |
| `68-sleep.js` | 134 | 13.7 | Version 21: sleep |
| `69-coach.js` | 309 | 34.5 | Version 24: a coach that knows each of us, from what is already logged |
| `70-ui-fuel.js` | 260 | 32.1 | Fuel: calories, water, food log |
| `71-live.js` | 194 | 24.1 | Version 24: rest lengths, haptics, "Next up", minimize, the number pad, Taken, Not feeling this |
| `72-ui-health.js` | 83 | 8.3 | Apple Health import: the paste box and the shortcut recipe |
| `74-ui-scan.js` | 329 | 28.4 | Scan a barcode, read a label, describe a meal |
| `75-ui-compete.js` | 129 | 16.6 | Compete: the weekly race, and the team week you win together |
| `76-eat.js` | 491 | 55.8 | Version 21: Snap a meal, and restaurants |
| `77-order.js` | 219 | 22.9 | Version 23: customize a restaurant item, builder rules, the Restaurants hub |
| `78-chat.js` | 313 | 36.2 | Version 25: talk to the coach (text only) |
| `79-coachtab.js` | 146 | 15.0 | Version 26: the Coach tab |
| `80-ui-me.js` | 189 | 25.7 | Me: profile, badges, look, daily targets |
| `81-lock.js` | 277 | 26.2 | Version 26: a passcode for each profile |
| `82-backup.js` | 107 | 8.3 | Backup: everything the app holds, as files you keep |
| `83-swipe.js` | 52 | 4.3 | Version 26: swipe a logged row left for Edit and Delete |
| `84-tips.js` | 239 | 18.5 | Version 26: coach tips that pop up while you train and log |
| `85-motion.js` | 135 | 9.5 | Version 26: fun animations |
| `86-liveswap.js` | 84 | 7.5 | Version 26: a swap reaches the workout in progress |
| `87-coachlog.js` | 433 | 45.4 | Version 26: the coach logs and edits for you |
| `88-memory.js` | 130 | 13.8 | Version 28: the coach's memory |
| `89-auto.js` | 438 | 48.3 | Version 29: the coach does it for you, with Undo |
| `89-more.js` | 132 | 11.5 | Version 29: morning hello, nutrition for the coach, memory catch-up, rest-end sound |
| `89-one.js` | 183 | 17.1 | Version 30: one workout everywhere, and smart replacements from the week |
| `89-v31.js` | 606 | 71.7 | Version 31: the coach can do what the app can do |
| `89-v32.js` | 170 | 17.8 | Version 32 |
| `89-v34.js` | 454 | 41.5 | Version 34: saved workouts stay saved, the Dec 1 restore |
| `89-v35.js` | 448 | 44.8 | Version 35: tough love only when it's earned |
| `89-v37.js` | 130 | 8.7 | Version 37: live workout buttons keep working after leaving the app, and a way out if anything breaks |
| `89-v38.js` | 40 | 2.3 | Version 38: drafts restored from read-only database data |
| `89-v40.js` | 472 | 46.0 | Version 40: Meal Preps in Fuel |
| `90-main.js` | 329 | 34.5 | Page chrome and the render loop |

### Wrapper chains, in the order they run

A chain reads top to bottom in load order: the base definition, then each file that saves the function under another name and replaces it. At run time the **last** step runs first and calls the one above it.

**`addFoodItem`** (1 re-definition)

1. base: `40-nutrition.js:74`
2. `84-tips.js:195`, keeps the earlier one as `_addFoodItem`: (section) logging tips ---

**`addFoodItems`** (1 re-definition)

1. base: `40-nutrition.js:79`
2. `84-tips.js:197`, keeps the earlier one as `_addFoodItems`: (section) logging tips ---

**`addWater`** (1 re-definition)

1. base: `40-nutrition.js:95`
2. `84-tips.js:199`, keeps the earlier one as `_addWater`: (section) logging tips ---

**`adoptAccount`** (1 re-definition)

1. base: `10-program.js:500`
2. `89-v38.js:34`, keeps the earlier one as `_v38adopt`: after the account's drafts are adopted (load), before a live workout comes back

**`autoCardHTML`** (1 re-definition)

1. base: `89-auto.js:322`
2. `89-v31.js:496`, keeps the earlier one as `_autoCardHTMLV31`: the Done card: "from your label" on label rows, and the day's totals after the change

**`autoCommit`** (1 re-definition)

1. base: `89-auto.js:259`
2. `89-v31.js:469`, keeps the earlier one as `_autoCommitV31`: (section) Undo knows the new kinds: a profile field, and a cheer only for its first 10 seconds

**`autoPush`** (1 re-definition)

1. base: `89-auto.js:20`
2. `89-v34.js:190`, keeps the earlier one as `_autoPush34`: (section) that is saved

**`autoRevert`** (2 re-definitions)

1. base: `89-auto.js:347`
2. `89-v31.js:462`, keeps the earlier one as `_autoRevertV31`: (section) Undo knows the new kinds: a profile field, and a cheer only for its first 10 seconds
3. `89-v40.js:408`, keeps the earlier one as `_autoRevertV40`: (section) Undo on the Done card puts the servings back on the shelf (added back, so a serving the other person logged since stays logged)

**`autoState`** (2 re-definitions)

1. base: `89-auto.js:335`
2. `89-v31.js:456`, keeps the earlier one as `_autoStateV31`: Undo knows the new kinds: a profile field, and a cheer only for its first 10 seconds
3. `89-v40.js:406`, keeps the earlier one as `_autoStateV40`: (section) Undo on the Done card puts the servings back on the shelf (added back, so a serving the other person logged since stays logged)

**`autoToast`** (1 re-definition)

1. base: `89-auto.js:314`
2. `89-v31.js:489`, keeps the earlier one as `_autoToastV31`: (section) Undo knows the new kinds: a profile field, and a cheer only for its first 10 seconds

**`autoUndoData`** (1 re-definition)

1. base: `89-auto.js:184`
2. `89-v40.js:399`, keeps the earlier one as `_autoUndoDataV40`: Undo on the Done card puts the servings back on the shelf (added back, so a serving the other person logged since stays logged)

**`bubbleHTML`** (2 re-definitions)

1. base: `79-coachtab.js:14`
2. `89-more.js:42`, keeps the earlier one as `_bubbleHTMLV28`: a hello saved with a reply keeps its look
3. `89-v31.js:540`, keeps the earlier one as `_bubbleHTMLV31`: (section) the cards in a bubble ---

**`buzz`** (1 re-definition)

1. base: `71-live.js:15`
2. `89-more.js:123`, keeps the earlier one as `_buzzV24`: (section) the rest-end sound (Me > Workout), off unless turned on

**`chatContext`** (2 re-definitions)

1. base: `78-chat.js:85`
2. `89-v34.js:363`, keeps the earlier one as `_chatContext34`: (section) Version 34: coach style, per person ----------
3. `89-v35.js:125`, keeps the earlier one as `_chatContext35`: (section) the lists for a day (card, preview, live start, coach context) leave out what the day excludes; sets already logged stay

**`chatListInner`** (2 re-definitions)

1. base: `79-coachtab.js:38`
2. `89-more.js:35`, keeps the earlier one as `_chatListInnerV28`: (section) the morning hello
3. `89-v32.js:37`, keeps the earlier one as `_chatListInnerV31`: (section) 4: the Coach tab, less clutter

**`chatPrompt`** (10 re-definitions)

1. base: `78-chat.js:107`
2. `87-coachlog.js:247`, keeps the earlier one as `_chatPromptV25`: (section) the tools, only in your own chat, on the profile that is open and unlocked ---
3. `89-auto.js:114`, keeps the earlier one as `_chatPromptV28`: (section) Version 30: rebuilt from the week, not just cut down
4. `89-more.js:97`, keeps the earlier one as `_chatPromptV29a`: (section) memory catch-up: once per person, on their first private message after this version
5. `89-one.js:178`, keeps the earlier one as `_chatPromptV30`: (section) what the coach knows each screen shows, read from the same functions the screens use ---
6. `89-v31.js:598`, keeps the earlier one as `_chatPromptV31p`: (section) what the coach is told it can do ---
7. `89-v34.js:276`, keeps the earlier one as `_chatPrompt34`: (section) and set, and what it could be swapped for.
8. `89-v34.js:358`, keeps the earlier one as `_chatPromptStyle34`: (section) Version 34: coach style, per person ----------
9. `89-v35.js:59`, keeps the earlier one as `_chatPrompt35`: (section) the verdict for one message (text) or for the hello (text null): { push: trigger or null, mode, why }
10. `89-v35.js:359`, keeps the earlier one as `_chatPrompt35b`: (section) Ask the coach: the chat sheet over the preview, with this workout in the coach's context; closing it goes back to the preview
11. `89-v40.js:465`, keeps the earlier one as `_chatPromptV40`

**`chatTools`** (8 re-definitions)

1. base: `78-chat.js:124`
2. `87-coachlog.js:245`, keeps the earlier one as `_chatToolsV25`: (section) the tools, only in your own chat, on the profile that is open and unlocked ---
3. `88-memory.js:100`, keeps the earlier one as `_chatToolsV26`: the coach's tool, in their own chat only (never the Team chat, never behind a lock screen)
4. `89-auto.js:52`, keeps the earlier one as `_chatToolsV28`: (section) the tools: same lookups as before; the ones that changed things now do it ---
5. `89-more.js:95`, keeps the earlier one as `_chatToolsV29a`: (section) memory catch-up: once per person, on their first private message after this version
6. `89-v31.js:562`, keeps the earlier one as `_chatToolsV31`: --- the tool list: grouped, the most used first, every one checked for the 1 KB limit ---
7. `89-v34.js:216`, keeps the earlier one as `_chatTools34`: (section) alternatives for an exercise: same muscle, not already in the list, fitting what the coach knows ---
8. `89-v35.js:142`, keeps the earlier one as `_chatTools35`: (section) the move the coach offered in its last reply before their latest message
9. `89-v40.js:451`, keeps the earlier one as `_chatToolsV40`: (section) a prep the coach adds: saved as part of the message, with Undo (the prep is removed again)

**`checkinHTML`** (1 re-definition)

1. base: `62-ui-checkin.js:188`
2. `89-v32.js:9`, keeps the earlier one as `_checkinHTMLV31`: (section) 3: the Today card does not repeat the plan

**`ciFrom`** (2 re-definitions)

1. base: `67-plan.js:138`
2. `89-one.js:119`, keeps the earlier one as `_ciFromV30`: the check-in and the Coach Today bar start from the changed workout
3. `89-v31.js:198`, keeps the earlier one as `_ciFromV31`: the check-in they gave the coach is today's suggestion (until they pick another on the card)

**`ciPreview`** (1 re-definition)

1. base: `62-ui-checkin.js:151`
2. `89-one.js:124`, keeps the earlier one as `_ciPreviewV30`: (section) the check-in and the Coach Today bar start from the changed workout

**`coachNext`** (1 re-definition)

1. base: `69-coach.js:237`
2. `89-v34.js:284`, keeps the earlier one as `_coachNext34`: The coach card and tips: the next lift is the one actually planned, never the template

**`coachOffersHTML`** (1 re-definition)

1. base: `60-ui-train.js:96`
2. `89-v32.js:29`, keeps the earlier one as `_coachOffersHTMLV31`: (section) 4: the Coach tab, less clutter

**`coachPinHTML`** (1 re-definition)

1. base: `79-coachtab.js:92`
2. `89-v35.js:405`, keeps the earlier one as `_coachPinHTML35`: (section) where the preview opens: the Train "Today" card, the Coach tab's Today bar, the week strip and the Program tab's Next up

**`coachRx`** (1 re-definition)

1. base: `69-coach.js:204`
2. `89-v35.js:270`, keeps the earlier one as `_coachRx35`: (section) what the day's plan says for one exercise (a preview edit or the coach's planned workout); a coach rebuild of today wins

**`coachTipsHTML`** (1 re-definition)

1. base: `84-tips.js:97`
2. `89-v34.js:378`, keeps the earlier one as `_coachTipsHTML34`: Me > Coach: the style, one tap. Saved on the profile only when picked.

**`coachTodayHTML`** (1 re-definition)

1. base: `79-coachtab.js:53`
2. `89-one.js:131`, keeps the earlier one as `_coachTodayHTMLV30`: the Coach tab's Today panel lists the changed workout itself

**`dayRebuild`** (1 re-definition)

1. base: `89-auto.js:144`
2. `89-v34.js:199`, keeps the earlier one as `_dayRebuild34`: (section) that is saved

**`dayWorkout`** (2 re-definitions)

1. base: `89-one.js:101`
2. `89-v34.js:179`, keeps the earlier one as `_dayWorkout34`: (section) a workout the coach planned for a day (plan_workout for a later day): that day's list when it comes
3. `89-v35.js:196`, keeps the earlier one as `_dayWorkout35`: a lift day that leaves a body part out has its own list (the program's day without it), on every screen

**`helloFor`** (1 re-definition)

1. base: `89-more.js:28`
2. `89-v35.js:84`, keeps the earlier one as `_helloFor35`: (section) the hello: the push line only on a trigger, once a day, never on a sore day or after a bad night

**`helloText`** (2 re-definitions)

1. base: `89-more.js:18`
2. `89-v34.js:367`, keeps the earlier one as `_helloText34`: (section) days in a row with nothing active before today (for the tough-love nudge)
3. `89-v35.js:67`, replaces it outright: the hello: the push line only on a trigger, once a day, never on a sore day or after a bad night

**`liveContext`** (1 re-definition)

1. base: `89-auto.js:172`
2. `89-v34.js:263`, keeps the earlier one as `_liveContext34`: What the coach sees of a workout in progress: always, whatever day it is for, with the exercise on screen by key and set, and what it could be swapped for.

**`liveRebuildFollow`** (1 re-definition)

1. base: `89-auto.js:161`
2. `89-one.js:160`, keeps the earlier one as `_liveRebuildFollowV30`: the live workout's name follows the change too (a workout started before the change keeps its sets)

**`logActivity`** (1 re-definition)

1. base: `20-activities.js:138`
2. `84-tips.js:208`, keeps the earlier one as `_logActivity`: (section) logging tips ---

**`logApply`** (1 re-definition)

1. base: `87-coachlog.js:338`
2. `89-v40.js:387`, keeps the earlier one as `_logApplyV40`: saving: the servings come off the batch, after the food is in (a failed save puts both back: logRevert)

**`logCardHTML`** (1 re-definition)

1. base: `87-coachlog.js:273`
2. `89-auto.js:332`, keeps the earlier one as `_logCardHTMLV26`: (section) the Done card ---

**`logFindFood`** (1 re-definition)

1. base: `87-coachlog.js:99`
2. `89-v32.js:162`, keeps the earlier one as `_logFindFoodV31`

**`logFoodLines`** (1 re-definition)

1. base: `87-coachlog.js:138`
2. `89-v32.js:164`, keeps the earlier one as `_logFoodLinesV31`

**`logItem`** (1 re-definition)

1. base: `87-coachlog.js:51`
2. `89-v40.js:384`, keeps the earlier one as `_logItemV40`: (section) the coach: log a serving from the shelf, add a prep ---

**`logLineText`** (1 re-definition)

1. base: `87-coachlog.js:56`
2. `89-v31.js:55`, keeps the earlier one as `_logLineTextV31`: (section) A1: numbers from a label are exact ---

**`logLinesOf`** (2 re-definitions)

1. base: `87-coachlog.js:176`
2. `89-v31.js:48`, keeps the earlier one as `_logLinesOfV31`: (section) A1: numbers from a label are exact ---
3. `89-v40.js:369`, keeps the earlier one as `_logLinesOfV40`: (section) the coach: log a serving from the shelf, add a prep ---

**`logTools`** (1 re-definition)

1. base: `87-coachlog.js:223`
2. `89-auto.js:42`, keeps the earlier one as `_logToolsV26`: --- the tools: same lookups as before; the ones that changed things now do it ---

**`painNotes`** (1 re-definition)

1. base: `20-activities.js:109`
2. `89-v31.js:204`, keeps the earlier one as `_painNotesV31`: (section) the check-in they gave the coach is today's suggestion (until they pick another on the card)

**`parseDraft`** (1 re-definition)

1. base: `10-program.js:409`
2. `89-v34.js:59`, keeps the earlier one as `_parseDraft34`: (section) the save: the saved minutes are never replaced by the live clock ---

**`planRowHTML`** (2 re-definitions)

1. base: `67-plan.js:345`
2. `89-one.js:139`, keeps the earlier one as `_planRowHTMLV30`: Train's Today card: a changed workout shows as today's plan even when no plan was saved
3. `89-v35.js:400`, keeps the earlier one as `_planRowHTML35`: where the preview opens: the Train "Today" card, the Coach tab's Today bar, the week strip and the Program tab's Next up

**`planText`** (2 re-definitions)

1. base: `67-plan.js:35`
2. `89-one.js:111`, keeps the earlier one as `_planTextV30`: (section) a later day that the coach moved something to ("Legs moved to Saturday")
3. `89-v35.js:120`, keeps the earlier one as `_planText35`: (section) the lists for a day (card, preview, live start, coach context) leave out what the day excludes; sets already logged stay

**`planWorkoutFor`** (1 re-definition)

1. base: `89-v34.js:156`
2. `89-v35.js:115`, keeps the earlier one as `_planWorkoutFor35`: (section) the lists for a day (card, preview, live start, coach context) leave out what the day excludes; sets already logged stay

**`plannedFor`** (2 re-definitions)

1. base: `10-program.js:347`
2. `89-v34.js:165`, keeps the earlier one as `_plannedFor34`: (section) a workout the coach planned for a day (plan_workout for a later day): that day's list when it comes
3. `89-v35.js:109`, keeps the earlier one as `_plannedFor35`: the lists for a day (card, preview, live start, coach context) leave out what the day excludes; sets already logged stay

**`put`** (1 re-definition)

1. base: `00-core.js:298`
2. `89-v34.js:329`, keeps the earlier one as `_put34`: (section) a meal is usual when it was logged on at least 2 of the 14 days before

**`render`** (1 re-definition)

1. base: `90-main.js:49`
2. `89-v35.js:441`, keeps the earlier one as `_render35`: a screen open over the page shows what the page shows: it is redrawn with it (the search box keeps its text and focus)

**`renderFuel`** (1 re-definition)

1. base: `70-ui-fuel.js:9`
2. `89-v40.js:342`, keeps the earlier one as `_renderFuelV40`: --- where the chips show: the Fuel screen and the top of every Add sheet ---

**`savePlan`** (1 re-definition)

1. base: `67-plan.js:52`
2. `89-v35.js:99`, keeps the earlier one as `_savePlan35`: (section) leaves those muscles out, a move never lands there, and a save strips them from anything moved there (`add`).

**`specFor`** (1 re-definition)

1. base: `10-program.js:234`
2. `89-v35.js:260`, keeps the earlier one as `_specFor35`: (section) what the day's plan says for one exercise (a preview edit or the coach's planned workout); a coach rebuild of today wins

**`suggest`** (1 re-definition)

1. base: `10-program.js:240`
2. `89-v35.js:265`, keeps the earlier one as `_suggest35`: (section) what the day's plan says for one exercise (a preview edit or the coach's planned workout); a coach rebuild of today wins

**`todayHTML`** (2 re-definitions)

1. base: `61-ui-today.js:67`
2. `89-v34.js:130`, keeps the earlier one as `_todayHTML34`: (section) the week's Move minutes and score with the day as it is, and as it would be: read only, nothing is written
3. `89-v34.js:435`, keeps the earlier one as `_todayHTMLRecap34`

**`v31Do`** (1 re-definition)

1. base: `89-v31.js:373`
2. `89-v40.js:416`, keeps the earlier one as `_v31DoV40`: a prep the coach adds: saved as part of the message, with Undo (the prep is removed again)

**`weekStripHTML`** (1 re-definition)

1. base: `67-plan.js:165`
2. `89-one.js:153`, keeps the earlier one as `_weekStripHTMLV30`: the This week strip (Train and the Program tab): today's cell names the changed workout

**`wmCountUp`** (1 re-definition)

1. base: `65-workout.js:109`
2. `85-motion.js:91`, replaces it outright: the odometer on the finish line runs for Full too

**`wmDraw`** (2 re-definitions)

1. base: `65-workout.js:80`
2. `84-tips.js:238`, keeps the earlier one as `_wmDrawV29`: Version 29: the start tip waits for the first exercise's screen (after the warm-up is logged or skipped)
3. `85-motion.js:68`, keeps the earlier one as `_fxWmDraw`: a new exercise: the old card slides away and the next slides in

**`wmGo`** (1 re-definition)

1. base: `65-workout.js:41`
2. `84-tips.js:127`, keeps the earlier one as `_wmGo`: (section) Never when coming back to a workout already going.

**`wmLoadEx`** (1 re-definition)

1. base: `65-workout.js:208`
2. `84-tips.js:157`, keeps the earlier one as `_wmLoadEx`: an applied "+5 lb next set" holds through the rest, which reloads the steppers

**`wmOpen`** (5 re-definitions)

1. base: `65-workout.js:21`
2. `84-tips.js:129`, keeps the earlier one as `_wmOpen`: (section) Never when coming back to a workout already going.
3. `89-more.js:125`, keeps the earlier one as `_wmOpenV28`: (section) the rest-end sound (Me > Workout), off unless turned on
4. `89-v34.js:10`, keeps the earlier one as `_wmOpen34`: (section) going live on a day that already has a lift saved ---
5. `89-v37.js:81`, keeps the earlier one as `_v37wmOpen`: a saved live workout that fails to open: the normal app, and a way back in
6. `89-v38.js:37`, keeps the earlier one as `_v38open`: before live mode opens (Start, Resume, the reload's own come-back) and before the pill brings it back

**`wmRestEnd`** (2 re-definitions)

1. base: `65-workout.js:303`
2. `84-tips.js:159`, keeps the earlier one as `_wmRestEnd`: (section) an applied "+5 lb next set" holds through the rest, which reloads the steppers
3. `85-motion.js:40`, keeps the earlier one as `_fxRestEnd`: (section) a logged set: its dot fills and a check draws; a new best gets the banner, the car and (Full) the flags (with auto rest the rest screen comes first, so the dot fills when the lift comes back after it)

**`wmRestTick`** (1 re-definition)

1. base: `65-workout.js:297`
2. `85-motion.js:61`, keeps the earlier one as `_fxRestTick`: rest: the last three seconds pulse

**`wmSlots`** (1 re-definition)

1. base: not a function declaration
2. `89-v37.js:129`, keeps the earlier one as `_v37slots`: for the tests only: make the list of exercises throw, as a broken draft would

**`workoutCardHTML`** (1 re-definition)

1. base: `71-live.js:174`
2. `89-more.js:128`, keeps the earlier one as `_workoutCardHTMLV24`: (section) the rest-end sound (Me > Workout), off unless turned on

#### `ACT` handlers defined more than once

| Action | Definitions, in load order (the last one wins and usually calls the one before) |
|---|---|
| `wm-log` | `65-workout.js:275` → `84-tips.js:131` (keeps `_wmLog`) → `85-motion.js:47` (keeps `_fxWmLog`) |
| `wm-swapto` | `65-workout.js:291` → `86-liveswap.js:66` |
| `wm-finish` | `65-workout.js:347` → `84-tips.js:173` (keeps `_wmFinish`) |
| `dayplan-open` | `67-plan.js:180` → `89-v35.js:411` (keeps `_dayplanOpen35`) |
| `sleep-save` | `68-sleep.js:76` → `84-tips.js:217` (keeps `_sleepSave`) |
| `wm-max` | `71-live.js:95` → `89-v37.js:91` (keeps `_v37max`) → `89-v38.js:39` (keeps `_v38max`) |
| `wm-taken` | `71-live.js:118` → `84-tips.js:166` (keeps `_wmTaken`) |
| `wm-takeswap` | `71-live.js:120` → `86-liveswap.js:64` |
| `wm-nfswap` | `71-live.js:147` → `86-liveswap.js:65` |
| `chat-send` | `78-chat.js:263` → `89-more.js:44` (keeps `_chatSendV28`) |
| `chat-apply` | `78-chat.js:274` → `86-liveswap.js:69` (keeps `_chatApply`) → `89-auto.js:428` (keeps `_chatApplyV29`) → `89-v31.js:549` (keeps `_chatApplyV31`) |

#### Sheet methods replaced after the fact

| Method | Where | Keeps the earlier one as | Why |
|---|---|---|---|
| `OV.coachknow.html` | `88-memory.js:116` | `_knowHtml` | (section) the Memory section of "What the coach knows" --- |
| `OV.plan.html` | `89-one.js:148` | `_planOvV30` | the Plan sheet: the changed workout, its exercises and why |
| `OV.food.html` | `89-v40.js:348` | `_foodOvV40` | (section) where the chips show: the Fuel screen and the top of every Add sheet --- |

### Every `ACT` action and where it is finally defined

`data-a="name"` on an element routes its tap to `ACT[name]` (one delegated click listener).

| Action | Final definition | Definitions |
|---|---|---|
| `a` | `85-motion.js:35` | 1 |
| `act` | `60-ui-train.js:300` | 1 |
| `act-del` | `60-ui-train.js:326` | 1 |
| `act-edit` | `60-ui-train.js:301` | 1 |
| `act-fav` | `60-ui-train.js:309` | 1 |
| `act-feel` | `60-ui-train.js:307` | 1 |
| `act-hurt` | `60-ui-train.js:308` | 1 |
| `act-log` | `60-ui-train.js:313` | 1 |
| `act-min` | `60-ui-train.js:306` | 1 |
| `add-back` | `61-ui-today.js:151` | 1 |
| `add-cardio` | `61-ui-today.js:171` | 1 |
| `add-cardio-live` | `61-ui-today.js:176` | 1 |
| `add-lift` | `61-ui-today.js:158` | 1 |
| `add-more` | `61-ui-today.js:222` | 1 |
| `add-open` | `61-ui-today.js:150` | 1 |
| `add-recovery` | `61-ui-today.js:177` | 1 |
| `add-rest` | `61-ui-today.js:182` | 1 |
| `auto-cancel` | `89-auto.js:410` | 1 |
| `auto-edit` | `89-auto.js:413` | 1 |
| `auto-undo` | `89-auto.js:409` | 1 |
| `auto-undo-last` | `89-auto.js:411` | 1 |
| `avatar-set` | `80-ui-me.js:99` | 1 |
| `backup-all` | `82-backup.js:80` | 1 |
| `backup-copy` | `82-backup.js:84` | 1 |
| `backup-food` | `82-backup.js:82` | 1 |
| `backup-workouts` | `82-backup.js:81` | 1 |
| `badge` | `80-ui-me.js:94` | 1 |
| `body-save` | `80-ui-me.js:141` | 1 |
| `cd-cancel` | `75-ui-compete.js:114` | 1 |
| `cd-clear` | `75-ui-compete.js:124` | 1 |
| `cd-edit` | `75-ui-compete.js:113` | 1 |
| `cd-save` | `75-ui-compete.js:115` | 1 |
| `chain-open` | `77-order.js:213` | 1 |
| `chat-again` | `78-chat.js:272` | 1 |
| `chat-apply` | `89-v31.js:549` | 4 |
| `chat-jump` | `79-coachtab.js:105` | 1 |
| `chat-open` | `78-chat.js:308` | 1 |
| `chat-photo-x` | `78-chat.js:169` | 1 |
| `chat-send` | `89-more.js:44` | 2 |
| `cheer` | `67-plan.js:193` | 1 |
| `ci-back` | `62-ui-checkin.js:218` | 1 |
| `ci-log` | `62-ui-checkin.js:235` | 1 |
| `ci-opt` | `62-ui-checkin.js:217` | 1 |
| `ci-pick` | `62-ui-checkin.js:210` | 1 |
| `ci-rest` | `62-ui-checkin.js:225` | 1 |
| `ci-start` | `62-ui-checkin.js:219` | 1 |
| `ci-unfold` | `89-v32.js:16` | 1 |
| `cilog-back` | `61-ui-today.js:152` | 1 |
| `cilog-opt` | `62-ui-checkin.js:274` | 1 |
| `cilog-room` | `62-ui-checkin.js:275` | 1 |
| `cilog-save` | `62-ui-checkin.js:284` | 1 |
| `ck-busy` | `69-coach.js:308` | 1 |
| `ck-eq` | `69-coach.js:307` | 1 |
| `coach-know` | `69-coach.js:305` | 1 |
| `coach-pin` | `79-coachtab.js:97` | 1 |
| `coach-seg` | `79-coachtab.js:131` | 1 |
| `coach-style` | `89-v34.js:384` | 1 |
| `custom-del` | `70-ui-fuel.js:232` | 1 |
| `custom-edit` | `70-ui-fuel.js:227` | 1 |
| `custom-save` | `70-ui-fuel.js:241` | 1 |
| `day-today` | `63-nav.js:81` | 1 |
| `dayplan-act` | `67-plan.js:63` | 1 |
| `dayplan-join` | `67-plan.js:68` | 1 |
| `dayplan-open` | `89-v35.js:411` | 2 |
| `dayplan-set` | `67-plan.js:61` | 1 |
| `dayplan-when` | `67-plan.js:65` | 1 |
| `dec1-restore` | `89-v34.js:120` | 1 |
| `deload-off` | `60-ui-train.js:128` | 1 |
| `deload-skip` | `60-ui-train.js:127` | 1 |
| `deload-take` | `60-ui-train.js:126` | 1 |
| `describe-again` | `74-ui-scan.js:293` | 1 |
| `describe-go` | `74-ui-scan.js:295` | 1 |
| `describe-log` | `74-ui-scan.js:314` | 1 |
| `describe-nophoto` | `74-ui-scan.js:292` | 1 |
| `describe-open` | `74-ui-scan.js:285` | 1 |
| `describe-rm` | `74-ui-scan.js:294` | 1 |
| `draft-discard` | `61-ui-today.js:105` | 1 |
| `err-resume` | `89-v37.js:27` | 1 |
| `err-x` | `89-v37.js:26` | 1 |
| `est-mult` | `76-eat.js:484` | 1 |
| `fig-play` | `58-figure.js:190` | 1 |
| `fig-view` | `58-figure.js:193` | 1 |
| `filter` | `60-ui-train.js:328` | 1 |
| `filter-fav` | `60-ui-train.js:330` | 1 |
| `filter-quick` | `60-ui-train.js:329` | 1 |
| `food-add` | `70-ui-fuel.js:49` | 1 |
| `food-again` | `70-ui-fuel.js:150` | 1 |
| `food-again-open` | `77-order.js:214` | 1 |
| `food-back` | `70-ui-fuel.js:184` | 1 |
| `food-custom` | `70-ui-fuel.js:240` | 1 |
| `food-del` | `70-ui-fuel.js:197` | 1 |
| `food-item` | `70-ui-fuel.js:50` | 1 |
| `food-pick` | `70-ui-fuel.js:146` | 1 |
| `food-quick` | `70-ui-fuel.js:206` | 1 |
| `food-save` | `70-ui-fuel.js:185` | 1 |
| `form-set` | `80-ui-me.js:139` | 1 |
| `fuel-rests` | `77-order.js:204` | 1 |
| `fx-preview` | `80-ui-me.js:97` | 1 |
| `gap-tell` | `89-v34.js:334` | 1 |
| `go-body` | `70-ui-fuel.js:41` | 1 |
| `go-history` | `60-ui-train.js:277` | 1 |
| `guide-close` | `66-guide.js:200` | 1 |
| `guide-open` | `66-guide.js:197` | 1 |
| `guide-photo-del` | `66-guide.js:127` | 1 |
| `guide-set-save` | `66-guide.js:77` | 1 |
| `guide-swap` | `66-guide.js:204` | 1 |
| `gym-hp` | `80-ui-me.js:128` | 1 |
| `gym-save` | `80-ui-me.js:132` | 1 |
| `health` | `72-ui-health.js:54` | 1 |
| `heat-open` | `62-ui-checkin.js:71` | 1 |
| `heat-pick` | `62-ui-checkin.js:72` | 1 |
| `hist-add` | `60-ui-train.js:495` | 1 |
| `hist-back` | `60-ui-train.js:279` | 1 |
| `hk-import` | `72-ui-health.js:56` | 1 |
| `hk-info` | `72-ui-health.js:76` | 1 |
| `hk-off` | `72-ui-health.js:77` | 1 |
| `hk-toggle` | `72-ui-health.js:55` | 1 |
| `hp-extra` | `62-ui-checkin.js:100` | 1 |
| `hp-flip` | `62-ui-checkin.js:91` | 1 |
| `hp-start` | `62-ui-checkin.js:92` | 1 |
| `hpextra-pick` | `62-ui-checkin.js:101` | 1 |
| `ing-lv` | `76-eat.js:177` | 1 |
| `iou-toggle` | `75-ui-compete.js:101` | 1 |
| `lift-goal` | `62-ui-checkin.js:12` | 1 |
| `lift-open` | `61-ui-today.js:256` | 1 |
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
| `log-cancel` | `87-coachlog.js:298` | 1 |
| `log-ed` | `87-coachlog.js:296` | 1 |
| `log-go` | `87-coachlog.js:396` | 1 |
| `log-rm` | `87-coachlog.js:297` | 1 |
| `log-undo` | `87-coachlog.js:416` | 1 |
| `meal-add` | `70-ui-fuel.js:120` | 1 |
| `meal-copy` | `70-ui-fuel.js:96` | 1 |
| `meal-del` | `70-ui-fuel.js:140` | 1 |
| `meal-edit` | `70-ui-fuel.js:133` | 1 |
| `meal-rename` | `70-ui-fuel.js:134` | 1 |
| `meal-save` | `70-ui-fuel.js:111` | 1 |
| `meal-saveas` | `70-ui-fuel.js:110` | 1 |
| `mem-cancel` | `88-memory.js:119` | 1 |
| `mem-clear` | `88-memory.js:127` | 1 |
| `mem-clear-no` | `88-memory.js:128` | 1 |
| `mem-clear-yes` | `88-memory.js:129` | 1 |
| `mem-del` | `88-memory.js:126` | 1 |
| `mem-edit` | `88-memory.js:118` | 1 |
| `mem-save` | `88-memory.js:120` | 1 |
| `mem-show` | `88-memory.js:90` | 1 |
| `mem-undo` | `88-memory.js:91` | 1 |
| `menu-sort` | `77-order.js:203` | 1 |
| `mode-set` | `62-ui-checkin.js:180` | 1 |
| `month-nav` | `63-nav.js:110` | 1 |
| `month-open` | `63-nav.js:104` | 1 |
| `more-all` | `61-ui-today.js:223` | 1 |
| `motion-set` | `80-ui-me.js:98` | 1 |
| `move-goal` | `60-ui-train.js:452` | 1 |
| `move-min` | `60-ui-train.js:453` | 1 |
| `name-save` | `80-ui-me.js:100` | 1 |
| `night-edit` | `67-plan.js:123` | 1 |
| `night-reset` | `67-plan.js:127` | 1 |
| `night-save` | `67-plan.js:124` | 1 |
| `night-tick` | `67-plan.js:117` | 1 |
| `note-use` | `67-plan.js:332` | 1 |
| `note-write` | `67-plan.js:320` | 1 |
| `nudge-no` | `60-ui-train.js:157` | 1 |
| `nudge-yes` | `60-ui-train.js:151` | 1 |
| `order-del` | `77-order.js:172` | 1 |
| `ov-back` | `50-fx.js:33` | 1 |
| `ov-close` | `50-fx.js:32` | 1 |
| `ov-meal` | `70-ui-fuel.js:85` | 1 |
| `pg-open` | `89-v35.js:431` | 1 |
| `pg-split` | `89-v35.js:432` | 1 |
| `place-open` | `76-eat.js:111` | 1 |
| `plan-log` | `67-plan.js:354` | 1 |
| `plan-rest` | `67-plan.js:355` | 1 |
| `plan-set` | `80-ui-me.js:140` | 1 |
| `plan-skip` | `67-plan.js:356` | 1 |
| `plan-start` | `67-plan.js:353` | 1 |
| `prep-again` | `89-v40.js:270` | 1 |
| `prep-amt` | `89-v40.js:322` | 1 |
| `prep-back` | `89-v40.js:180` | 1 |
| `prep-log` | `89-v40.js:301` | 1 |
| `prep-menu` | `89-v40.js:321` | 1 |
| `prep-menu-x` | `89-v40.js:323` | 1 |
| `prep-mode` | `89-v40.js:174` | 1 |
| `prep-pick` | `89-v40.js:175` | 1 |
| `prep-read` | `89-v40.js:241` | 1 |
| `prep-save` | `89-v40.js:181` | 1 |
| `prep-share` | `89-v40.js:265` | 1 |
| `prep-share-new` | `89-v40.js:179` | 1 |
| `prep-type` | `89-v40.js:234` | 1 |
| `prep-undo` | `89-v40.js:302` | 1 |
| `preps-open` | `89-v40.js:233` | 1 |
| `protect` | `60-ui-train.js:455` | 1 |
| `pv-ask` | `89-v35.js:357` | 1 |
| `pv-edit` | `89-v35.js:315` | 1 |
| `pv-move` | `89-v35.js:336` | 1 |
| `pv-open` | `89-v35.js:314` | 1 |
| `pv-plan` | `89-v35.js:316` | 1 |
| `pv-remove` | `89-v35.js:335` | 1 |
| `pv-start` | `89-v35.js:348` | 1 |
| `pv-step` | `89-v35.js:339` | 1 |
| `pv-swap` | `89-v35.js:338` | 1 |
| `pv-undo` | `89-v35.js:329` | 1 |
| `quick-save` | `70-ui-fuel.js:207` | 1 |
| `rb-add` | `76-eat.js:315` | 1 |
| `rb-dbl` | `77-order.js:151` | 1 |
| `rb-lv` | `77-order.js:150` | 1 |
| `rb-next` | `77-order.js:146` | 1 |
| `rb-none` | `77-order.js:152` | 1 |
| `rb-pick` | `76-eat.js:306` | 1 |
| `rb-prev` | `77-order.js:147` | 1 |
| `rb-step` | `77-order.js:148` | 1 |
| `recap-edit` | `89-v34.js:440` | 1 |
| `recap-take` | `89-v34.js:441` | 1 |
| `rem-save` | `80-ui-me.js:122` | 1 |
| `rest` | `60-ui-train.js:331` | 1 |
| `rest-add` | `76-eat.js:224` | 1 |
| `rest-adopt` | `71-live.js:48` | 1 |
| `rest-build` | `76-eat.js:143` | 1 |
| `rest-chk` | `76-eat.js:252` | 1 |
| `rest-describe` | `76-eat.js:372` | 1 |
| `rest-edit` | `76-eat.js:247` | 1 |
| `rest-edit-off` | `76-eat.js:251` | 1 |
| `rest-edit-save` | `76-eat.js:260` | 1 |
| `rest-fav` | `76-eat.js:107` | 1 |
| `rest-fix-clear` | `76-eat.js:275` | 1 |
| `rest-hand` | `76-eat.js:373` | 1 |
| `rest-hit` | `76-eat.js:73` | 1 |
| `rest-item` | `76-eat.js:141` | 1 |
| `rest-len` | `60-ui-train.js:454` | 1 |
| `rest-litem` | `76-eat.js:142` | 1 |
| `rest-litem-del` | `76-eat.js:281` | 1 |
| `rest-new` | `76-eat.js:330` | 1 |
| `rest-new-save` | `76-eat.js:332` | 1 |
| `rest-open` | `61-ui-today.js:231` | 1 |
| `rest-qty` | `76-eat.js:223` | 1 |
| `rest-rename` | `76-eat.js:331` | 1 |
| `rest-undo` | `60-ui-train.js:332` | 1 |
| `restadd-all` | `76-eat.js:376` | 1 |
| `restadd-go` | `76-eat.js:374` | 1 |
| `restadd-save` | `76-eat.js:397` | 1 |
| `restadd-tick` | `76-eat.js:375` | 1 |
| `rests-open` | `76-eat.js:106` | 1 |
| `rotate-no` | `69-coach.js:163` | 1 |
| `rotate-yes` | `69-coach.js:162` | 1 |
| `scan-blank` | `74-ui-scan.js:215` | 1 |
| `scan-digits` | `74-ui-scan.js:210` | 1 |
| `scan-link` | `74-ui-scan.js:216` | 1 |
| `scan-link-pick` | `74-ui-scan.js:222` | 1 |
| `scan-prev` | `74-ui-scan.js:221` | 1 |
| `skin-preset` | `80-ui-me.js:95` | 1 |
| `skin-set` | `80-ui-me.js:96` | 1 |
| `sleep-del` | `68-sleep.js:84` | 1 |
| `sleep-feel` | `68-sleep.js:71` | 1 |
| `sleep-open` | `68-sleep.js:58` | 1 |
| `sleep-save` | `84-tips.js:217` | 2 |
| `sleep-step` | `68-sleep.js:66` | 1 |
| `sleepgoal` | `68-sleep.js:130` | 1 |
| `snap-search` | `76-eat.js:441` | 1 |
| `split-set` | `62-ui-checkin.js:7` | 1 |
| `stakes-edit` | `75-ui-compete.js:102` | 1 |
| `stakes-save` | `75-ui-compete.js:103` | 1 |
| `stall-open` | `60-ui-train.js:125` | 1 |
| `stall-reset` | `60-ui-train.js:130` | 1 |
| `stall-swap` | `60-ui-train.js:135` | 1 |
| `stall-x` | `60-ui-train.js:129` | 1 |
| `surprise` | `60-ui-train.js:327` | 1 |
| `sw-del` | `83-swipe.js:45` | 1 |
| `sw-edit` | `83-swipe.js:44` | 1 |
| `swap-undo` | `86-liveswap.js:51` | 1 |
| `swapback-no` | `60-ui-train.js:150` | 1 |
| `swapback-yes` | `60-ui-train.js:144` | 1 |
| `tabpos` | `64-dock.js:128` | 1 |
| `timer-add` | `55-rest.js:37` | 1 |
| `timer-x` | `55-rest.js:43` | 1 |
| `tip-act` | `84-tips.js:90` | 1 |
| `tip-open` | `84-tips.js:83` | 1 |
| `tip-x` | `84-tips.js:81` | 1 |
| `tips-set` | `84-tips.js:103` | 1 |
| `undo` | `50-fx.js:89` | 1 |
| `usual-ask` | `76-eat.js:239` | 1 |
| `usual-log` | `77-order.js:174` | 1 |
| `usual-one` | `76-eat.js:240` | 1 |
| `usual-save` | `76-eat.js:144` | 1 |
| `v31-held` | `89-v31.js:511` | 1 |
| `v31-open` | `89-v31.js:347` | 1 |
| `v31-set` | `89-v31.js:351` | 1 |
| `v31-set-undo` | `89-v31.js:363` | 1 |
| `water` | `70-ui-fuel.js:42` | 1 |
| `water-bottle` | `62-ui-checkin.js:73` | 1 |
| `weigh-save` | `80-ui-me.js:163` | 1 |
| `who` | `80-ui-me.js:178` | 1 |
| `who-pick` | `80-ui-me.js:179` | 1 |
| `wk-ownclear` | `71-live.js:188` | 1 |
| `wk-rest` | `71-live.js:187` | 1 |
| `wk-set` | `71-live.js:186` | 1 |
| `wm-bail` | `89-v37.js:52` | 1 |
| `wm-comeback` | `71-live.js:121` | 1 |
| `wm-del` | `65-workout.js:289` | 1 |
| `wm-done` | `65-workout.js:359` | 1 |
| `wm-drop` | `65-workout.js:137` | 1 |
| `wm-editx` | `65-workout.js:266` | 1 |
| `wm-failx` | `89-v37.js:53` | 1 |
| `wm-finish` | `84-tips.js:173` | 2 |
| `wm-fmin` | `65-workout.js:346` | 1 |
| `wm-go` | `65-workout.js:42` | 1 |
| `wm-heat` | `65-workout.js:360` | 1 |
| `wm-heatmin` | `65-workout.js:440` | 1 |
| `wm-howto` | `65-workout.js:107` | 1 |
| `wm-iv` | `65-workout.js:437` | 1 |
| `wm-lap` | `65-workout.js:432` | 1 |
| `wm-lapundo` | `65-workout.js:433` | 1 |
| `wm-leave` | `65-workout.js:135` | 1 |
| `wm-lift` | `65-workout.js:65` | 1 |
| `wm-log` | `85-motion.js:47` | 3 |
| `wm-max` | `89-v38.js:39` | 3 |
| `wm-mini` | `71-live.js:94` | 1 |
| `wm-next` | `65-workout.js:294` | 1 |
| `wm-nfday` | `71-live.js:149` | 1 |
| `wm-nfplan` | `71-live.js:150` | 1 |
| `wm-nfswap` | `86-liveswap.js:65` | 2 |
| `wm-nfx` | `71-live.js:146` | 1 |
| `wm-notfeel` | `71-live.js:145` | 1 |
| `wm-notgym` | `65-workout.js:292` | 1 |
| `wm-pad` | `71-live.js:105` | 1 |
| `wm-padkey` | `71-live.js:106` | 1 |
| `wm-padok` | `71-live.js:108` | 1 |
| `wm-padx` | `71-live.js:107` | 1 |
| `wm-parknow` | `71-live.js:125` | 1 |
| `wm-parkskip` | `71-live.js:127` | 1 |
| `wm-parkstill` | `71-live.js:126` | 1 |
| `wm-pip` | `65-workout.js:265` | 1 |
| `wm-prev` | `65-workout.js:293` | 1 |
| `wm-quit` | `65-workout.js:133` | 1 |
| `wm-r` | `65-workout.js:264` | 1 |
| `wm-rate` | `71-live.js:170` | 1 |
| `wm-restadd` | `65-workout.js:309` | 1 |
| `wm-restless` | `71-live.js:80` | 1 |
| `wm-restskip` | `65-workout.js:310` | 1 |
| `wm-resume` | `65-workout.js:59` | 1 |
| `wm-room` | `65-workout.js:439` | 1 |
| `wm-save` | `65-workout.js:349` | 1 |
| `wm-sfinish` | `65-workout.js:473` | 1 |
| `wm-snext` | `65-workout.js:443` | 1 |
| `wm-sprev` | `65-workout.js:442` | 1 |
| `wm-stagelog` | `65-workout.js:486` | 1 |
| `wm-station` | `65-workout.js:434` | 1 |
| `wm-sthow` | `65-workout.js:435` | 1 |
| `wm-stretchnext` | `65-workout.js:438` | 1 |
| `wm-swap` | `65-workout.js:290` | 1 |
| `wm-swapto` | `86-liveswap.js:66` | 2 |
| `wm-taken` | `84-tips.js:166` | 2 |
| `wm-takenx` | `71-live.js:119` | 1 |
| `wm-takeswap` | `86-liveswap.js:64` | 2 |
| `wm-thumb` | `71-live.js:171` | 1 |
| `wm-toggle` | `65-workout.js:431` | 1 |
| `wm-unfinish` | `65-workout.js:348` | 1 |
| `wm-unquit` | `65-workout.js:134` | 1 |
| `wm-vol` | `65-workout.js:339` | 1 |
| `wm-w` | `65-workout.js:263` | 1 |
| `wm-warm` | `65-workout.js:261` | 1 |
| `wm-warmlog` | `65-workout.js:262` | 1 |
| `wm-water` | `65-workout.js:441` | 1 |

### Every sheet (`OV`)

| Sheet type | Defined |
|---|---|
| `act` | `60-ui-train.js:282` |
| `add` | `61-ui-today.js:131` |
| `backuptext` | `82-backup.js:89` |
| `badge` | `50-fx.js:191` |
| `badgeinfo` | `50-fx.js:196` |
| `chat` | `78-chat.js:295` |
| `cilog` | `62-ui-checkin.js:258` |
| `coachknow` | `69-coach.js:275` |
| `custom` | `70-ui-fuel.js:216` |
| `describe` | `74-ui-scan.js:262` |
| `food` | `70-ui-fuel.js:86` |
| `fooditem` | `70-ui-fuel.js:169` |
| `health` | `72-ui-health.js:43` |
| `heat` | `62-ui-checkin.js:66` |
| `hkinfo` | `72-ui-health.js:66` |
| `hpextra` | `62-ui-checkin.js:94` |
| `lead` | `50-fx.js:200` |
| `lift` | `61-ui-today.js:245` |
| `livesaved` | `89-v34.js:17` |
| `lockset` | `81-lock.js:198` |
| `mealedit` | `70-ui-fuel.js:126` |
| `mealname` | `70-ui-fuel.js:103` |
| `memchg` | `88-memory.js:82` |
| `month` | `63-nav.js:87` |
| `more` | `61-ui-today.js:217` |
| `night` | `67-plan.js:120` |
| `pg` | `89-v35.js:425` |
| `pgsplit` | `89-v35.js:430` |
| `plan` | `67-plan.js:176` |
| `prepmenu` | `89-v40.js:311` |
| `prepnew` | `89-v40.js:141` |
| `preps` | `89-v40.js:207` |
| `pv` | `89-v35.js:286` |
| `quick` | `70-ui-fuel.js:201` |
| `rest` | `76-eat.js:116` |
| `restadd` | `76-eat.js:377` |
| `restbuild` | `76-eat.js:292` |
| `restday` | `61-ui-today.js:227` |
| `restitem` | `76-eat.js:191` |
| `restnew` | `76-eat.js:324` |
| `rests` | `76-eat.js:98` |
| `scan` | `74-ui-scan.js:185` |
| `sleep` | `68-sleep.js:52` |
| `snap` | `76-eat.js:433` |
| `weekwin` | `50-fx.js:205` |
| `who` | `80-ui-me.js:173` |

### Database call sites

Reads arrive through the listeners in `connect()`; these are the places that write.

| Call | Path argument | In function | Where |
|---|---|---|---|
| `db.doc` | `path` | `(anonymous)` | `00-core.js:302` |
| `db.doc` | `path` | `(anonymous)` | `00-core.js:308` |
| `del` | `path` | `write` | `00-core.js:313` |
| `put` | `path` | `write` | `00-core.js:313` |
| `write` | `PATH.profile(pid)` | `saveProfile` | `00-core.js:325` |
| `db.doc` | `acctPath` | `(anonymous)` | `00-core.js:393` |
| `db.doc` | `acctDraftsPath` | `(anonymous)` | `00-core.js:401` |
| `put` | `p` | `importLocal` | `00-core.js:427` |
| `db.collection` | `colPath` | `subCol` | `00-core.js:453` |
| `db.doc` | `path` | `subDoc` | `00-core.js:461` |
| `db.doc` | `path` | `subOwn` | `00-core.js:470` |
| `put` | `path` | `saveRecord` | `10-program.js:483` |
| `put` | `path` | `removeRecord` | `10-program.js:541` |
| `del` | `path` | `removeRecord` | `10-program.js:541` |
| `put` | `path` | `saveSettings` | `10-program.js:549` |
| `write` | `path` | `logActivity` | `20-activities.js:144` |
| `write` | `path` | `removeActivity` | `20-activities.js:150` |
| `write` | `path` | `syncWatch` | `20-activities.js:162` |
| `write` | `PATH.session(me(), date)` | `logRest` | `20-activities.js:166` |
| `put` | `path` | `lockWeeks` | `30-score.js:45` |
| `put` | `path` | `lockWeeks` | `30-score.js:46` |
| `put` | `'results/' + w.ws` | `closeWeeks` | `30-score.js:179` |
| `write` | `path` | `addFoodItem` | `40-nutrition.js:76` |
| `write` | `path` | `addFoodItems` | `40-nutrition.js:81` |
| `write` | `path` | `changeFoodItem` | `40-nutrition.js:93` |
| `write` | `path` | `addWater` | `40-nutrition.js:97` |
| `write` | `path` | `applyHealthImport` | `45-health.js:134` |
| `write` | `path` | `applyHealthImport` | `45-health.js:142` |
| `write` | `PATH.sleep(pid, date)` | `applyHealthImport` | `45-health.js:148` |
| `write` | `u.path` | `ACT.undo` | `50-fx.js:93` |
| `put` | `PATH.profile(pid)` | `keepBadges` | `50-fx.js:104` |
| `write` | `path` | `ACT['rest-undo']` | `60-ui-train.js:332` |
| `write` | `PATH.plan(pid, date)` | `savePlan` | `67-plan.js:54` |
| `write` | `PATH.plan(pid, date)` | `savePlan` | `67-plan.js:57` |
| `write` | `PATH.plan(o, date)` | `ACT['dayplan-join']` | `67-plan.js:76` |
| `write` | `'cheers/' + id` | `ACT.cheer` | `67-plan.js:195` |
| `write` | `'cheers/' + id` | `ACT.cheer` | `67-plan.js:197` |
| `write` | `PATH.note(pid, mon)` | `ACT['note-write']` | `67-plan.js:324` |
| `write` | `PATH.note(pid, mon)` | `ACT['note-write']` | `67-plan.js:330` |
| `write` | `PATH.sleep(pid, date)` | `ACT['sleep-save']` | `68-sleep.js:80` |
| `write` | `PATH.sleep(pid, date)` | `ACT['sleep-del']` | `68-sleep.js:86` |
| `write` | `PATH.meal(pid, uid())` | `ACT['meal-save']` | `70-ui-fuel.js:117` |
| `write` | `PATH.meal(pid, o.id)` | `ACT['meal-rename']` | `70-ui-fuel.js:137` |
| `write` | `path` | `ACT['meal-del']` | `70-ui-fuel.js:143` |
| `write` | `path` | `ACT['custom-del']` | `70-ui-fuel.js:236` |
| `write` | `'foods/' + id` | `ACT['custom-save']` | `70-ui-fuel.js:256` |
| `write` | `path` | `ACT['hk-off']` | `72-ui-health.js:79` |
| `write` | `'foods/' + id` | `ACT['scan-link-pick']` | `74-ui-scan.js:224` |
| `write` | `'iou/' + ws` | `ACT['iou-toggle']` | `75-ui-compete.js:101` |
| `write` | `'comp/settings'` | `ACT['stakes-save']` | `75-ui-compete.js:109` |
| `write` | `'comp/settings'` | `ACT['cd-save']` | `75-ui-compete.js:120` |
| `write` | `'comp/settings'` | `ACT['cd-clear']` | `75-ui-compete.js:126` |
| `write` | `PATH.meal(pid, id)` | `ACT['usual-save']` | `76-eat.js:148` |
| `write` | `PATH.meal(pid, uid())` | `ACT['usual-one']` | `76-eat.js:244` |
| `write` | `path` | `ACT['rest-edit-save']` | `76-eat.js:266` |
| `write` | `path` | `ACT['rest-edit-save']` | `76-eat.js:272` |
| `write` | `path` | `ACT['rest-fix-clear']` | `76-eat.js:278` |
| `write` | `path` | `ACT['rest-litem-del']` | `76-eat.js:285` |
| `write` | `'restaurants/' + id` | `ACT['rest-new-save']` | `76-eat.js:335` |
| `write` | `'restaurants/' + id` | `ACT['restadd-save']` | `76-eat.js:410` |
| `write` | `chatPath(who, id)` | `chatAsk` | `78-chat.js:257` |
| `write` | `chatPath(who, uid())` | `ACT['chat-send']` | `78-chat.js:269` |
| `write` | `path` | `ACT['chat-apply']` | `78-chat.js:287` |
| `write` | `chatPath(pid, uid())` | `ACT['tip-open']` | `84-tips.js:87` |
| `write` | `u.card.path` | `ACT['swap-undo']` | `86-liveswap.js:57` |
| `write` | `path` | `ACT['chat-apply']` | `86-liveswap.js:79` |
| `del` | `'food'` | `logLinesOf` | `87-coachlog.js:208` |
| `del` | `'activity'` | `logLinesOf` | `87-coachlog.js:209` |
| `del` | `'water'` | `logLinesOf` | `87-coachlog.js:211` |
| `del` | `'sleep'` | `logLinesOf` | `87-coachlog.js:212` |
| `del` | `'weigh'` | `logLinesOf` | `87-coachlog.js:213` |
| `del` | `'plan'` | `logLinesOf` | `87-coachlog.js:214` |
| `write` | `path` | `logApply` | `87-coachlog.js:353` |
| `write` | `spath` | `logApply` | `87-coachlog.js:370` |
| `write` | `p` | `logApply` | `87-coachlog.js:376` |
| `write` | `PATH.profile(pid)` | `logApply` | `87-coachlog.js:381` |
| `write` | `p` | `logRevert` | `87-coachlog.js:389` |
| `write` | `PATH.profile(pid)` | `logRevert` | `87-coachlog.js:390` |
| `write` | `x.path` | `ACT['log-go']` | `87-coachlog.js:407` |
| `write` | `u.card.path` | `ACT['log-undo']` | `87-coachlog.js:420` |
| `write` | `path` | `ACT['mem-undo']` | `88-memory.js:95` |
| `write` | `spath` | `(anonymous)` | `89-auto.js:130` |
| `write` | `path` | `autoRevert` | `89-auto.js:358` |
| `write` | `it.path` | `autoRevert` | `89-auto.js:376` |
| `write` | `PATH.profile(pid)` | `autoRevert` | `89-auto.js:381` |
| `write` | `x.path` | `autoUndo` | `89-auto.js:405` |
| `write` | `path` | `ACT['chat-apply']` | `89-auto.js:434` |
| `write` | `chatPath(c.who, uid())` | `ACT['chat-send']` | `89-more.js:48` |
| `write` | `PATH.profile(pid)` | `v31SetRevert` | `89-v31.js:314` |
| `write` | `path` | `ACT['v31-set']` | `89-v31.js:358` |
| `write` | `u.path` | `ACT['v31-set-undo']` | `89-v31.js:367` |
| `write` | `path` | `v31Do` | `89-v31.js:380` |
| `write` | `path` | `v31Do` | `89-v31.js:384` |
| `write` | `path` | `v31Do` | `89-v31.js:387` |
| `write` | `path` | `v31Do` | `89-v31.js:394` |
| `write` | `path` | `v31Do` | `89-v31.js:397` |
| `write` | `path` | `v31Do` | `89-v31.js:403` |
| `write` | `path` | `v31Do` | `89-v31.js:414` |
| `write` | `PATH.profile(pid)` | `autoRevert` | `89-v31.js:464` |
| `write` | `path` | `mark` | `89-v31.js:514` |
| `write` | `l.path` | `ACT['v31-held']` | `89-v31.js:520` |
| `write` | `path` | `ACT['chat-apply']` | `89-v31.js:556` |
| `write` | `PATH.recap(pid, date)` | `ACT['recap-take']` | `89-v34.js:452` |
| `write` | `u.path` | `ACT['pv-undo']` | `89-v35.js:331` |
| `write` | `prepPath(id)` | `ACT['prep-save']` | `89-v40.js:187` |
| `write` | `prepPath(id)` | `ACT['prep-share']` | `89-v40.js:267` |
| `write` | `prepPath(id)` | `ACT['prep-again']` | `89-v40.js:274` |
| `write` | `prepPath(id)` | `prepLog` | `89-v40.js:293` |
| `write` | `prepPath(u.id)` | `ACT['prep-undo']` | `89-v40.js:307` |
| `write` | `path` | `logApply` | `89-v40.js:393` |
| `write` | `prepPath(it.id)` | `autoRevert` | `89-v40.js:411` |
| `write` | `path` | `v31Do` | `89-v40.js:419` |

### Database listeners

| Target | In function | Where |
|---|---|---|
| `db.collection(colPath)` | `subCol` | `00-core.js:453` |
| `db.doc(path)` | `subDoc` | `00-core.js:461` |
| `db.doc(path)` | `subOwn` | `00-core.js:470` |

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
| `W.l` | lsSet | `89-v31.js` |
| `WM_KEY` | lsGet, lsSet | `65-workout.js` |
| `k` | localStorage.getItem, localStorage.setItem, lsGet, lsSet, sessionStorage.getItem, sessionStorage.setItem | `00-core.js` `81-lock.js` `89-v31.js` |
| `pid === 'tyson' ? 'ml.drafts' : 'ml.drafts.' + pid` | lsSet, lsGet | `00-core.js` |
| `tipDayKey(pid)` | lsGet, lsSet | `84-tips.js` |

### Timers

| Kind | Delay | In function | Where |
|---|---|---|---|
| setTimeout | `ms \|\| 2200` | `toast` | `00-core.js:37` |
| setTimeout | `300` | `prefSet` | `00-core.js:387` |
| setTimeout | `1500` | `persistDrafts` | `00-core.js:410` |
| setTimeout | `10000` | `connect` | `00-core.js:437` |
| requestAnimationFrame | `` | `burst` | `50-fx.js:54` |
| requestAnimationFrame | `` | `fxTick` | `50-fx.js:67` |
| setTimeout | `6000` | `offerUndo` | `50-fx.js:81` |
| setTimeout | `ms \|\| 6000` | `toastAction` | `50-fx.js:87` |
| setTimeout | `900` | `milestone` | `50-fx.js:126` |
| setTimeout | `8000` | `restDraw` | `55-rest.js:23` |
| setInterval | `250` | `restStart` | `55-rest.js:31` |
| setInterval | `250` | `ACT['timer-add']` | `55-rest.js:40` |
| requestAnimationFrame | `` | `figTick` | `58-figure.js:184` |
| requestAnimationFrame | `` | `figKick` | `58-figure.js:186` |
| setTimeout | `90` | `(anonymous)` | `63-nav.js:61` |
| setTimeout | `200` | `sheetBack` | `63-nav.js:184` |
| setTimeout | `ms` | `(anonymous)` | `64-dock.js:38` |
| setTimeout | `ms` | `(anonymous)` | `64-dock.js:50` |
| setTimeout | `0` | `up` | `64-dock.js:71` |
| setTimeout | `300` | `(anonymous)` | `64-dock.js:77` |
| setInterval | `250` | `dockStart` | `64-dock.js:83` |
| setInterval | `1000` | `dockWake` | `64-dock.js:88` |
| setInterval | `250` | `wmOpen` | `65-workout.js:37` |
| setTimeout | `2500` | `wmOpen` | `65-workout.js:38` |
| setInterval | `30` | `wmCountUp` | `65-workout.js:114` |
| setTimeout | `900` | `(anonymous)` | `66-guide.js:116` |
| setTimeout | `0` | `cheerLinesHTML` | `67-plan.js:216` |
| setInterval | `60000` | `(top level)` | `67-plan.js:340` |
| setTimeout | `15000` | `(anonymous)` | `74-ui-scan.js:49` |
| setTimeout | `0` | `(anonymous)` | `74-ui-scan.js:117` |
| setTimeout | `CHAT_RETRY_MS` | `(anonymous)` | `78-chat.js:237` |
| requestAnimationFrame | `` | `(anonymous)` | `79-coachtab.js:97` |
| requestAnimationFrame | `` | `ACT['coach-pin']` | `79-coachtab.js:97` |
| setInterval | `30000` | `(top level)` | `79-coachtab.js:118` |
| setTimeout | `1000` | `lockTick` | `81-lock.js:116` |
| setTimeout | `700` | `tipPump` | `84-tips.js:39` |
| setTimeout | `TIP_MS + (t.acts && t.acts.length ? 2000` | `tipDraw` | `84-tips.js:59` |
| setTimeout | `400` | `tipHide` | `84-tips.js:64` |
| setTimeout | `400` | `wmOpen` | `84-tips.js:129` |
| setTimeout | `250` | `wmDraw` | `84-tips.js:238` |
| setTimeout | `ms` | `fxOverlay` | `85-motion.js:27` |
| setTimeout | `600` | `wmDraw` | `85-motion.js:81` |
| setTimeout | `1600` | `(anonymous)` | `89-v31.js:337` |
| setTimeout | `260` | `toCard` | `89-v31.js:337` |
| setTimeout | `260` | `v31Open` | `89-v31.js:341` |
| setTimeout | `2500` | `put` | `89-v34.js:331` |
| setTimeout | `120` | `ACT['gap-tell']` | `89-v34.js:336` |
| requestAnimationFrame | `` | `tick` | `89-v35.js:386` |
| requestAnimationFrame | `` | `g.onpointerdown` | `89-v35.js:388` |
| setTimeout | `160` | `g.onpointercancel` | `89-v35.js:393` |
| setTimeout | `350` | `(anonymous)` | `89-v37.js:120` |
| setTimeout | `500` | `(anonymous)` | `89-v40.js:331` |
| setTimeout | `0` | `render` | `90-main.js:54` |
| setTimeout | `Math.max(50, skelUntil - Date.now())` | `render` | `90-main.js:59` |
| setTimeout | `260` | `onLogChange` | `90-main.js:118` |
| setTimeout | `260` | `onLogChange` | `90-main.js:119` |
| setTimeout | `300` | `(anonymous)` | `90-main.js:146` |
| setTimeout | `90` | `onOvInput` | `90-main.js:177` |

### Event listeners

| Target | Event | In function | Where |
|---|---|---|---|
| `document` | 'pointerdown' | `(top level)` | `55-rest.js:45` |
| `document` | 'input' | `(top level)` | `58-figure.js:197` |
| `document` | 'visibilitychange' | `(top level)` | `58-figure.js:199` |
| `el` | ev | `(anonymous)` | `63-nav.js:58` |
| `el` | 'scroll' | `stripPlace` | `63-nav.js:59` |
| `document` | 'click' | `(top level)` | `63-nav.js:150` |
| `window` | 'scroll' | `(top level)` | `63-nav.js:165` |
| `document` | 'touchstart' | `(top level)` | `63-nav.js:185` |
| `document` | 'touchmove' | `(top level)` | `63-nav.js:203` |
| `document` | 'touchend' | `(top level)` | `63-nav.js:224` |
| `document` | 'touchcancel' | `(top level)` | `63-nav.js:237` |
| `window` | ev | `(anonymous)` | `64-dock.js:63` |
| `window.visualViewport` | ev | `(anonymous)` | `64-dock.js:64` |
| `document` | 'focusin' | `dockStart` | `64-dock.js:65` |
| `document` | 'pointerdown' | `dockStart` | `64-dock.js:70` |
| `document` | 'pointerup' | `dockStart` | `64-dock.js:72` |
| `document` | 'pointercancel' | `dockStart` | `64-dock.js:72` |
| `document` | 'focusout' | `dockStart` | `64-dock.js:73` |
| `window` | 'resize' | `dockStart` | `64-dock.js:74` |
| `window.visualViewport` | 'resize' | `dockStart` | `64-dock.js:75` |
| `document` | 'visibilitychange' | `dockStart` | `64-dock.js:81` |
| `window` | 'focus' | `dockStart` | `64-dock.js:82` |
| `wmEl` | 'input' | `(top level)` | `65-workout.js:479` |
| `document` | 'input' | `(top level)` | `66-guide.js:62` |
| `document` | 'keydown' | `(top level)` | `66-guide.js:63` |
| `document` | 'change' | `(top level)` | `66-guide.js:124` |
| `document` | 'error' | `(top level)` | `66-guide.js:135` |
| `gdEl` | 'click' | `(top level)` | `66-guide.js:201` |
| `document` | 'keydown' | `(top level)` | `66-guide.js:202` |
| `document` | 'input' | `(top level)` | `66-guide.js:242` |
| `document` | 'visibilitychange' | `(top level)` | `71-live.js:96` |
| `document` | 'change' | `(top level)` | `74-ui-scan.js:37` |
| `document` | 'click' | `(top level)` | `74-ui-scan.js:58` |
| `window` | 'scroll' | `(top level)` | `79-coachtab.js:113` |
| `nb` | 'click' | `(anonymous)` | `79-coachtab.js:114` |
| `document` | 'DOMContentLoaded' | `(top level)` | `79-coachtab.js:114` |
| `nb` | 'click' | `(top level)` | `79-coachtab.js:115` |
| `t` | 'input' | `coachAfter` | `79-coachtab.js:129` |
| `document` | 'pointerdown' | `(top level)` | `79-coachtab.js:133` |
| `document` | 'change' | `(top level)` | `81-lock.js:129` |
| `document` | 'keydown' | `(top level)` | `81-lock.js:130` |
| `document` | 'keydown' | `(top level)` | `81-lock.js:272` |
| `document` | 'touchstart' | `(top level)` | `83-swipe.js:20` |
| `document` | 'touchmove' | `(top level)` | `83-swipe.js:27` |
| `document` | 'touchend' | `(top level)` | `83-swipe.js:34` |
| `document` | 'click' | `(top level)` | `83-swipe.js:40` |
| `el` | 'touchstart' | `tipTouch` | `84-tips.js:76` |
| `el` | 'touchmove' | `tipTouch` | `84-tips.js:77` |
| `el` | 'touchend' | `tipTouch` | `84-tips.js:79` |
| `el` | 'touchcancel' | `tipTouch` | `84-tips.js:79` |
| `el` | 'animationend' | `fxAdd` | `85-motion.js:12` |
| `document` | 'pointerdown' | `fxOverlay` | `85-motion.js:27` |
| `el` | 'animationend' | `fxOverlay` | `85-motion.js:27` |
| `g` | 'animationend' | `wmDraw` | `85-motion.js:81` |
| `document` | 'input' | `(top level)` | `87-coachlog.js:319` |
| `document` | 'change' | `(top level)` | `87-coachlog.js:320` |
| `document` | 'pointerdown' | `(top level)` | `89-more.js:126` |
| `document` | 'toggle' | `(top level)` | `89-v32.js:35` |
| `g` | 'touchmove' | `(anonymous)` | `89-v35.js:368` |
| `goal` | 'change' | `pgWire` | `89-v35.js:436` |
| `b` | 'click' | `(anonymous)` | `89-v35.js:437` |
| `window` | 'error' | `(top level)` | `89-v37.js:69` |
| `window` | 'unhandledrejection' | `(top level)` | `89-v37.js:74` |
| `document` | 'visibilitychange' | `(top level)` | `89-v37.js:104` |
| `window` | 'pageshow' | `(top level)` | `89-v37.js:105` |
| `wmEl` | 'touchstart' | `(top level)` | `89-v37.js:107` |
| `wmEl` | 'touchmove' | `(top level)` | `89-v37.js:112` |
| `wmEl` | 'touchcancel' | `(top level)` | `89-v37.js:116` |
| `wmEl` | 'touchend' | `(top level)` | `89-v37.js:117` |
| `document` | 'click' | `(top level)` | `89-v37.js:126` |
| `document` | 'input' | `(top level)` | `89-v40.js:172` |
| `document` | 'change' | `(top level)` | `89-v40.js:173` |
| `document` | 'change' | `(top level)` | `89-v40.js:227` |
| `document` | 'pointerdown' | `(top level)` | `89-v40.js:326` |
| `document` | 'pointerup' | `(top level)` | `89-v40.js:334` |
| `document` | 'pointercancel' | `(top level)` | `89-v40.js:335` |
| `document` | 'pointermove' | `(top level)` | `89-v40.js:336` |
| `document` | 'contextmenu' | `(top level)` | `89-v40.js:337` |
| `document` | 'click' | `(top level)` | `89-v40.js:338` |
| `window` | 'scroll' | `(top level)` | `90-main.js:20` |
| `cb` | 'click' | `(anonymous)` | `90-main.js:89` |
| `rb` | 'click' | `(anonymous)` | `90-main.js:89` |
| `r` | 'input' | `(anonymous)` | `90-main.js:121` |
| `r` | 'change' | `(anonymous)` | `90-main.js:121` |
| `document` | 'input' | `(top level)` | `90-main.js:137` |
| `document` | 'change' | `(top level)` | `90-main.js:138` |
| `r` | 'focusin' | `(anonymous)` | `90-main.js:141` |
| `r` | 'focusout' | `(anonymous)` | `90-main.js:142` |
| `document` | 'click' | `(top level)` | `90-main.js:154` |
| `ovRoot` | 'input' | `(top level)` | `90-main.js:190` |
| `ovRoot` | 'change' | `(top level)` | `90-main.js:191` |
| `ovRoot` | 'click' | `(top level)` | `90-main.js:192` |
| `document` | 'change' | `(top level)` | `90-main.js:193` |
| `document` | 'input' | `(top level)` | `90-main.js:194` |
| `document` | 'click' | `(top level)` | `90-main.js:201` |
| `document` | 'keydown' | `(top level)` | `90-main.js:202` |
| `b` | 'click' | `(anonymous)` | `90-main.js:233` |
| `b` | 'click' | `(anonymous)` | `90-main.js:234` |
| `b` | 'click' | `(anonymous)` | `90-main.js:235` |
| `b` | 'click' | `(anonymous)` | `90-main.js:236` |
| `b` | 'click' | `(anonymous)` | `90-main.js:237` |
| `b` | 'click' | `(anonymous)` | `90-main.js:238` |
| `b` | 'click' | `(anonymous)` | `90-main.js:239` |
| `b` | 'click' | `(anonymous)` | `90-main.js:240` |
| `b` | 'click' | `(anonymous)` | `90-main.js:241` |
| `b` | 'click' | `(anonymous)` | `90-main.js:242` |
| `b` | 'click' | `(anonymous)` | `90-main.js:244` |
| `b` | 'click' | `(anonymous)` | `90-main.js:245` |
| `goal` | 'change' | `bind` | `90-main.js:248` |
| `form` | 'submit' | `bind` | `90-main.js:249` |
| `ca` | 'change' | `bind` | `90-main.js:250` |
| `dd` | 'click' | `bind` | `90-main.js:251` |
| `eh` | 'change' | `bind` | `90-main.js:252` |
| `ib` | 'click' | `bind` | `90-main.js:253` |
| `idm` | 'click' | `bind` | `90-main.js:254` |
| `iok` | 'click' | `bind` | `90-main.js:255` |
| `sb` | 'click' | `bindSaveBar` | `90-main.js:258` |
| `del` | 'click' | `bindSaveBar` | `90-main.js:259` |
| `mq` | 'change' | `boot` | `90-main.js:317` |
| `window` | 'hashchange' | `boot` | `90-main.js:318` |
| `document` | 'visibilitychange' | `boot` | `90-main.js:321` |
| `window` | 'pagehide' | `boot` | `90-main.js:322` |
| `window` | 'pageshow' | `boot` | `90-main.js:323` |
| `window` | 'focus' | `boot` | `90-main.js:324` |

### Observers

| Kind | In function | Where |
|---|---|---|
| IntersectionObserver | `dockStart` | `64-dock.js:60` |
| MutationObserver | `dockStart` | `64-dock.js:77` |
| MutationObserver | `` | `84-tips.js:68` |

### Document shapes written (from the recorded flows)

Every field the recorded flows wrote, per path, with the types seen (1260 writes). A field missing here can still exist in older documents: see "Old shapes the readers accept" above.

**`cheers/<id>`**

`at`: string · `date`: string · `from`: string · `item`: string · `to`: string · `v`: number · `what`: string

**`comp/settings`**

`countdown`: object · `countdown.date`: string · `countdown.label`: string · `countdown.setAt`: string · `stakes`: string · `stakesBy`: object · `stakesBy.<date>`: string · `start`: string

**`data/users/<uid>/drafts`**

`jacquie`: object · `tyson`: object · `tyson.<date>`: object · `tyson.<date>.addon`: string · `tyson.<date>.addonWhy`: string · `tyson.<date>.checkin`: string · `tyson.<date>.closed`: object · `tyson.<date>.countAs`: null · `tyson.<date>.created`: number · `tyson.<date>.eqs`: object · `tyson.<date>.ex`: object · `tyson.<date>.extra`: object · `tyson.<date>.fromRecord`: boolean · `tyson.<date>.kindSel`: null or string · `tyson.<date>.liveTm`: boolean · `tyson.<date>.notes`: string · `tyson.<date>.order`: array · `tyson.<date>.park`: array · `tyson.<date>.rate`: object · `tyson.<date>.rebuild`: object · `tyson.<date>.recovered`: boolean · `tyson.<date>.rest`: object · `tyson.<date>.seed`: object · `tyson.<date>.swaps`: object · `tyson.<date>.taken`: array · `tyson.<date>.tm`: object · `tyson.<date>.updatedAt`: number · `tyson.<date>.wlist`: object · `tyson.<date>.wm`: object · `updatedAt`: string · `v`: number

**`data/users/<uid>/prefs`**

`badgesJacquie`: array · `badgesTyson`: array · `me_1m3zdm`: string · `rem`: object · `rem.tyson`: number · `seenFinalWeek_1m3zdm`: string · `seenWeek_1m3zdm`: string · `updatedAt`: string · `v`: number

**`foods/<id>`**

`by`: string · `createdAt`: string · `n`: array · `name`: string · `serving`: string · `src`: string · `updatedAt`: string · `updatedBy`: string

**`iou/<date>`**

`at`: string · `by`: string · `paid`: boolean · `ws`: string

**`preps/<id>`**

`createdAt`: string · `from`: string · `left`: number · `link`: string · `made`: string · `name`: string · `owner`: string · `per`: object · `per.c`: number · `per.f`: number · `per.kcal`: number · `per.p`: number · `servings`: number · `shared`: boolean · `src`: string · `updatedAt`: string · `v`: number

**`profiles/<pid>`**

`avatar`: string · `badges`: object · `badges.fuel1`: string · `badges.goal`: string · `badges.goal2`: string · `badges.goal4`: string · `badges.green`: string · `badges.lift1`: string · `badges.min100`: string · `badges.min500`: string · `badges.phase2`: string · `badges.photo`: string · `badges.pr`: string · `badges.rest`: string · `badges.rotation`: string · `badges.streak3`: string · `badges.team2`: string · `badges.teamday`: string · `badges.teamweek`: string · `badges.three`: string · `badges.water1`: string · `badges.win1`: string · `badges.win3`: string · `body`: object · `body.activity`: string · `body.age`: number · `body.heightIn`: number · `body.pace`: string · `body.sex`: string · `body.weightLb`: number · `coachCi`: object · `coachCi.at`: string · `coachCi.by`: string · `coachCi.choice`: string · `coachCi.date`: string · `coachMem`: object · `coachMem.notes`: array · `coachMem.notes[].at`: string · `coachMem.notes[].id`: string · `coachMem.notes[].text`: string · `coachMem.notes[].up`: string · `coachMem.v`: number · `coachMemCaught`: string · `coachStyle`: string · `doctor`: object · `doctor.kcal`: null or number · `doctor.protein`: null or number · `doctor.waterOz`: null or number · `favorites`: array · `lock`: null or object · `lock.hash`: string · `lock.hint`: string · `lock.iter`: number · `lock.kind`: string · `lock.rhash`: string · `lock.rsalt`: string · `lock.salt`: string · `lockReset`: null or object · `lockReset.at`: string · `lockReset.dev`: string · `lockVer`: number · `motion`: string · `move`: object · `move.protect`: array · `name`: string · `painNotes`: array · `painNotes[].area`: string · `painNotes[].at`: string · `painNotes[].by`: string · `painNotes[].date`: string · `painNotes[].text`: string · `place`: string · `placeSince`: string · `plan`: string · `prepDays`: number · `reminders`: object · `reminders.morning`: string · `reminders.water`: string · `skin`: object · `skin.backdrop`: string · `skin.custom`: null or string · `skin.font`: string · `skin.fx`: string · `skin.preset`: string · `skin.shape`: string · `sleepGoal`: number · `tips`: string · `updatedAt`: string · `weighIns`: object · `weighIns.<date>`: number · `workout`: object · `workout.after`: string · `workout.auto`: boolean · `workout.big`: number · `workout.core`: number · `workout.haptics`: boolean · `workout.small`: number · `workout.sound`: boolean

**`profiles/<pid>/chat/<id>`**

`at`: string · `cards`: array · `cards[].applied`: boolean · `cards[].appliedAt`: string · `cards[].appliedBy`: string · `cards[].arg`: string · `cards[].dayNow`: object · `cards[].dayNow.kcal`: number · `cards[].dayNow.p`: number · `cards[].dayNow.tk`: number · `cards[].dayNow.tp`: number · `cards[].id`: string · `cards[].key`: string · `cards[].kind`: string · `cards[].label`: string · `cards[].lines`: array · `cards[].lines[].date`: string · `cards[].lines[].id`: string · `cards[].lines[].name`: string · `cards[].lines[].t`: string · `cards[].lines[].what`: string · `cards[].pid`: string · `cards[].rows`: array · `cards[].rows[].date`: string · `cards[].rows[].day`: string · `cards[].rows[].edit`: string · `cards[].rows[].est`: boolean · `cards[].rows[].id`: null · `cards[].rows[].ids`: array or null · `cards[].rows[].label`: boolean · `cards[].rows[].num`: string · `cards[].rows[].text`: string · `cards[].screen`: string · `cards[].title`: string · `cards[].undo`: object · `cards[].undo.items`: array · `cards[].undone`: boolean · `cards[].undoneAt`: string · `cards[].value`: string · `hello`: boolean · `mem`: object · `mem.ops`: array · `mem.ops[].at`: string · `mem.ops[].id`: string · `mem.ops[].op`: string · `mem.ops[].text`: string · `mem.undone`: boolean · `mem.undoneAt`: string · `memory`: string · `offer`: object · `offer.date`: string · `offer.from`: string · `offer.keys`: array · `offer.word`: string · `photo`: boolean · `push`: string · `role`: string · `text`: string · `v`: number

**`profiles/<pid>/food/<date>`**

`date`: string · `items`: array · `items[].by`: string · `items[].grams`: null or number · `items[].id`: string · `items[].meal`: string · `items[].n`: array · `items[].name`: string · `items[].prep`: string · `items[].qty`: number · `items[].src`: string · `items[].sub`: string · `items[].unit`: string · `updatedAt`: string · `v`: number · `water`: number

**`profiles/<pid>/health/<date>`**

`active`: number · `date`: string · `exercise`: number · `importedAt`: string · `steps`: number · `v`: number

**`profiles/<pid>/meals/<id>`**

`createdAt`: string · `custom`: boolean · `items`: array · `items[].grams`: null · `items[].n`: array · `items[].name`: string · `items[].partial`: string · `items[].qty`: number · `items[].rc`: object · `items[].rc.g`: string · `items[].rc.mods`: object · `items[].rc.n`: string · `items[].rc.v`: string · `items[].rest`: string · `items[].restName`: string · `items[].src`: string · `items[].sub`: string · `items[].unit`: string · `name`: string · `rest`: string · `updatedAt`: string · `usual`: boolean · `v`: number

**`profiles/<pid>/notes/<date>`**

`ahead`: string · `at`: string · `fix`: string · `plan`: object · `plan.<date>`: string · `v`: number · `well`: string · `ws`: string

**`profiles/<pid>/plans/<date>`**

`act`: string · `add`: array · `addFrom`: string · `addWord`: string · `at`: string · `by`: string · `date`: string · `no`: array · `plan`: string · `v`: number · `when`: string · `with`: string · `workout`: array · `workout[].key`: string · `workout[].reps`: null or number · `workout[].sets`: null or number · `workout[].w`: null or number

**`profiles/<pid>/recaps/<date>`**

`at`: string · `date`: string · `text`: string · `v`: number

**`profiles/<pid>/sessions/<date>`**

`acts`: array · `acts[].a`: string · `acts[].at`: string · `acts[].feel`: null or string · `acts[].hurt`: boolean · `acts[].id`: string · `acts[].min`: number · `acts[].mv`: boolean · `acts[].name`: string · `acts[].note`: string · `checkin`: string · `date`: string · `kind`: string · `savedAt`: string · `updatedAt`: string · `v`: number

**`profiles/<pid>/sleep/<date>`**

`at`: string · `bed`: string · `date`: string · `feel`: string · `hours`: number · `mins`: number · `src`: string · `v`: number · `wake`: string

**`profiles/<pid>/weekgoals/<date>`**

`goal`: number · `hi`: number · `kcal`: number · `liftGoal`: number · `lo`: number · `lockedAt`: string · `minMin`: number · `placeholder`: boolean · `plan`: string · `protein`: number · `scoring`: number · `v`: number · `waterOz`: number · `ws`: string

**`restaurants/<id>`**

`city`: string · `createdAt`: string · `createdBy`: string · `items`: array · `items[].at`: string · `items[].by`: string · `items[].c`: number · `items[].checked`: boolean · `items[].f`: number · `items[].id`: string · `items[].k`: number · `items[].n`: string · `items[].p`: number · `items[].serv`: string · `name`: string · `updatedAt`: string · `v`: number

**`restaurants/fix-<chain>`**

`chain`: string · `fixes`: object · `fixes.<key>`: object · `fixes.<key>.at`: string · `fixes.<key>.by`: string · `fixes.<key>.c`: number · `fixes.<key>.f`: number · `fixes.<key>.k`: number · `fixes.<key>.na`: number · `fixes.<key>.p`: number · `updatedAt`: string · `v`: number

**`results/<date>`**

`closedAt`: string · `final`: boolean · `jacquie`: number · `played`: boolean · `stakes`: string · `teamWeek`: boolean · `tyson`: number · `winner`: string · `ws`: string

**`sessions/<date>`**

`acts`: array · `acts[].a`: string · `acts[].at`: string · `acts[].by`: string · `acts[].feel`: null or string · `acts[].hurt`: boolean · `acts[].id`: string · `acts[].min`: number · `acts[].mv`: boolean · `acts[].name`: string · `acts[].note`: string · `addon`: string · `checkin`: string · `complete`: boolean · `date`: string · `day`: string · `ex`: object · `ex.calf`: object · `ex.calf.eq`: string · `ex.calf.reps`: array · `ex.calf.w`: number · `ex.chestpress`: object · `ex.chestpress.reps`: array · `ex.chestpress.w`: number · `ex.dbbench`: object · `ex.dbbench.eq`: string · `ex.dbbench.reps`: array · `ex.dbbench.w`: number · `ex.latpull`: object · `ex.latpull.reps`: array · `ex.latpull.w`: number · `ex.legcurl`: object · `ex.legcurl.reps`: array · `ex.legcurl.w`: number · `ex.legpress`: object · `ex.legpress.reps`: array · `ex.legpress.w`: number · `ex.legraise`: object · `ex.legraise.reps`: array · `ex.seatedrow`: object · `ex.seatedrow.eq`: string · `ex.seatedrow.reps`: array · `ex.seatedrow.w`: number · `ex.shoulderpress`: object · `ex.shoulderpress.eq`: string · `ex.shoulderpress.reps`: array · `ex.shoulderpress.w`: number · `ex.squat`: object · `ex.squat.eq`: string · `ex.squat.reps`: array · `ex.squat.w`: number · `ex.squat.ws`: array · `kind`: string · `liveMin`: number · `liveTm`: boolean · `notes`: string · `phase`: number · `planned`: array · `plannedBase`: array · `progAt`: string · `qualifies`: boolean · `qualifyOverride`: null · `rate`: object · `rate.calf`: object · `rate.calf.f`: string · `rate.chestpress`: string · `rate.dbbench`: object · `rate.dbbench.f`: string · `rate.dbbench.t`: number · `rate.latpull`: string · `rate.legcurl`: string · `rate.legpress`: string · `rate.legraise`: string · `rate.shoulderpress`: string · `rate.squat`: object · `rate.squat.f`: string · `rate.squat.t`: number · `rest`: object · `rest.squat`: number · `savedAt`: string · `swaps`: object · `swaps.dbbench`: string · `swaps.dbshoulder`: string · `swaps.latpull`: string · `swaps.squat`: string · `taken`: array · `taken[].at`: string · `taken[].ex`: string · `treadmill`: object · `treadmill.minutes`: number · `treadmill.solo`: boolean · `treadmill.title`: string · `updatedAt`: string · `v`: number

**`settings/program`**

`goal`: number · `maxed`: object · `maxed.legcurl`: boolean · `resets`: object · `resets.shoulderpress`: object · `resets.shoulderpress.at`: string · `resets.shoulderpress.from`: number · `resets.shoulderpress.w`: number · `rotateSeen`: object · `rotateSeen.dbcurl`: string · `split`: string · `stallSeen`: object · `stallSeen.legcurl`: string · `startDate`: string · `swaps`: object · `swaps.dbshoulder`: string

**`teamchat/<id>`**

`at`: string · `by`: string · `cards`: array · `cards[].applied`: boolean · `cards[].appliedAt`: string · `cards[].appliedBy`: string · `cards[].date`: string · `cards[].id`: string · `cards[].kind`: string · `cards[].note`: string · `cards[].okBy`: array · `cards[].plans`: object · `cards[].plans.jacquie`: string · `cards[].plans.tyson`: string · `cards[].title`: string · `cards[].when`: string · `memory`: string · `role`: string · `text`: string · `v`: number

