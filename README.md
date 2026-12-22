# Morning Laps

A phone-first fitness tracker for two people, Tyson and Jacquie: workouts, nutrition, water, a weekly competition scored fairly against each person's own goals, badges, and a look each profile sets for itself.

- Live app: https://claude.ai/artifact/WpxQrh73Td3TuyfYKvHaMr
- Built page: `index.html` (generated; do not edit by hand) plus `foods.json`
- Source: `src/`, built with `node build.js`

## Layout of the repo

| Path | What it holds |
|---|---|
| `src/shell.html`, `src/style.css` | Page shell and styles |
| `src/00-core.js` | Dates, state, looks, the path-addressed store (account database or this browser) |
| `src/10-program.js` | Lifting program: Push / Pull / Legs rotation, drafts, weight suggestions |
| `src/20-activities.js` | Pick-your-own menu of gentle activities |
| `src/30-score.js` | Weekly targets locked per week, weekly score, coaching tips, competition history, team weeks, badges |
| `src/40-nutrition.js` | Calorie and water targets, food log, food search, Nutrition Facts label |
| `src/45-health.js`, `src/72-ui-health.js` | Apple Health import: parser for text pasted from a Shortcut, and the paste box |
| `src/50-fx.js` | Overlays, confetti, celebrations |
| `src/55-rest.js` | Rest timer: a bar in the foot of the lift sheet, patched in place, never part of the render loop |
| `src/60…80-ui-*.js` | Screens: Train, Fuel, Compete, Me |
| `src/57-moves.js` | The cool-down stretch sequence |
| `src/58-figure.js` | The articulated figure: joint solver, tempo, equipment shapes, the player (play, pause, slider, front view) |
| `src/59-figures.js` | One animation per exercise, circuit station and stretch |
| `src/59-guide-text.js` | The how-to card text for every move (`GUIDE`) |
| `src/66-guide.js` | The guide: the card, the muscle map, the guide sheet (`#gd`), the library, "My settings" |
| `src/63-nav.js` | The week strip, the month view, day swipes, the glass tab bar, sheet gestures |
| `src/68-sleep.js` | Sleep: the Today card question, the sheet, the goal, the check-in nudge, History and pattern lines |
| `src/76-eat.js` | Snap a meal, restaurants (`restaurants.json`), places we add, the builder, "my usual" |
| `src/67-plan.js` | Planning ahead: the Tomorrow section, the night-before list, the week strip, shared plans, cheers, patterns, the Sunday coach note |
| `src/61-ui-today.js` | Train: the Today card, the date sheet, the Add sheet, "Something else", the lift sheet |
| `src/62-ui-checkin.js` | Daily check-in, Healthplex cards and gym info, split and lift-goal settings, "Not at my gym" |
| `src/65-workout.js` | Workout mode: the full-screen guided session (`#wm`, outside `#main`) |
| `src/74-ui-scan.js` | Scan a barcode, read a Nutrition Facts label, describe a restaurant meal |
| `src/82-backup.js` | Backup: one JSON of every document, plus workouts and food as CSV |
| `src/89-v34.js` | Version 34: going live on a saved day, the Dec 1 restore, the coach and the live list, gap prompts, coach style, the past-day recap |
| `src/89-v35.js` | Version 35: tough love only when earned, left-out body parts, the workout preview, the Program tab's screens |
| `src/90-main.js` | Render loop, events, routing, boot |
| `tools/build_foods.py` | Builds `foods.json` from USDA FoodData Central downloads |
| `tests/` | Playwright suites |

`build.js` concatenates the numbered modules into one closure, so they share a scope in filename order.

## Profiles

Two fixed profiles, `tyson` and `jacquie`. The signed-in person's account remembers which one they use, so the chooser shows once (see "What the account remembers" below); the button at the top right switches. A profile holds its name, avatar, look, workout style, body numbers, doctor's numbers, weigh-ins, favorites and earned badges.

Workout style is a profile setting:

- **Lifting program** (Tyson by default): the Push → Pull → Legs rotation with an Apple Fitness+ treadmill block, weight suggestions, phases and drafts. Unchanged from the earlier single-user version.
- **Pick-your-own** (Jacquie by default): choose from about 35 low-impact activities (walks, stretching, easy cardio, light strength, recovery, everyday movement) and log minutes. A day counts as active at a personal minimum (10 minutes by default). Areas with old injuries can be marked; activities that load them are flagged, sorted lower and skipped by Surprise me.

## Weekly competition

Monday to Sunday, 100 points, each person scored against their own goals:

| Part | Points | How |
|---|---|---|
| Move | 50 | Share of the personal weekly goal. Lifting program: 30 for activity days + 20 for lift days (3). Pick-your-own: 50 for active days. On either style, a day with no lift counts as an activity day with a treadmill entry or the minimum minutes of anything else (10 on the lifting program). |
| Fuel | 20 | Weeks from Mon 2026-11-23 (scoring version 2): each day is 0.7 for the calorie range (80–110% of target; a logged day outside it earns half of that) plus 0.3 for reaching 90% of the person's protein target. Five full days fills it. Earlier weeks (version 1): the calorie range alone. |
| Water | 15 | Each day earns the share of the water goal drunk. Five full days fills it. |
| Bonus | 15 | 5 each: more active minutes than your own last week, three kinds of activity, moving on Saturday or Sunday. The Apple Watch top-up adds minutes but is not a kind of activity. |

Scores are derived from the saved logs, so edits never double-count. The Compete tab lists actions available today with the points each would add, and the shortest set that passes the other person.

**Targets lock per week.** The first time the app is opened in a week it stores each person's targets at `profiles/<pid>/weekgoals/<monday>`: plan, move goal, lift goal, minutes that count, calorie target and range, water, protein, and the scoring version. Everything that scores a week (`weekGoals` → `dayInfo`, `weekFacts`, `scoreFacts`, `fuelParts`, `waterFrac`, `coach`, badge stats, the Fuel rings) reads that snapshot, so a settings change starts the next Monday and the screen says so. The earliest snapshot is never rewritten, with one exception: a week locked on placeholder calorie targets takes the person's first real ones. Weeks from before snapshots existed use the earliest later one. Snapshots are created in `lockWeeks()` (from `openWeek`, on load and on a new day), never from `render()`.

**Provisional, then final.** A finished week stays open through Tuesday for late entries. Until then the app shows only a quiet "Provisional: … leads" line. From Wednesday `closeWeeks()` stores the result at `results/<monday>` (scores, winner, that week's stakes, whether it was a team week); only then is the winner announced, once per phone (`ml.seenFinalWeek`). A stored result is never changed.

**Stakes** belong to one week (`comp/settings.stakesBy[<monday>]`), are copied into the result when the week closes, and the new week starts empty.

**Team.** A team week is one where both fill their own Move score. The Team card shows this week's progress, the streak of team weeks in a row (badges at 2 and 4), and an optional shared countdown (`comp/settings.countdown`: date, label, the day it was set) with the team weeks banked since it was set. When the points race is out of reach, the coach points to the team week.

Badges are derived from the logs and recorded on the profile the day they are earned, so later goal changes do not remove them.

## Nutrition

- **Targets.** Calories: Mifflin-St Jeor resting energy × activity factor, adjusted for the chosen pace (±250 or −500 kcal), never below 1,200 (women) / 1,500 (men). Water: the National Academies beverage guideline by sex (about 9 cups / 72 oz for women, 13 cups / 104 oz for men), raised to half of body weight in ounces when that is more, capped at 128 oz. A calorie or water number entered from a doctor replaces the estimate. These are general estimates, not medical advice.
- **Food database.** `foods.json` holds 12,625 foods from USDA FoodData Central (FNDDS 2021–2023 and SR Legacy, public domain) with 14 nutrients per 100 g and up to five household portions each. Rebuild with:

  ```
  python3 tools/build_foods.py <sr_legacy_csv_dir> <fndds_csv_dir> foods.json
  ```

- **Logging.** Search, pick a portion and quantity, see the Nutrition Facts label, add to a meal. Logged items store their own nutrient values, so rebuilding the database, or editing or deleting a custom food, never changes history. Quick add and saved custom foods cover anything not in the list; a custom food's sheet has Edit and Delete, usable by either person.

## Lifting log extras

- **One day, two kinds of entry.** A lift or treadmill record can carry an `acts` list. The program content decides the kind; the activities are extras whose minutes and kinds count. `logActivity` adds to a program day, saving a lift keeps the day's activities, and removing the lift from a combined day keeps them too.
- **Apple Watch top-up.** The day's Exercise Minutes stay on `profiles/<pid>/health/<date>.exercise`. The `hk-exercise` entry holds only `max(0, Watch total − hand-logged movement minutes)` and is recomputed in the same write whenever an activity is added, changed or removed (`watchTopUp`). On a lift or treadmill day the Watch minutes are shown, not added.
- **Swaps.** `EX[k].alt` is a list. A swap is never offered to an exercise already planned in another slot of that day (for default swaps: in any phase the exercise appears in). If two slots would land on the same exercise, the later one goes back to its planned exercise (`settleSwaps`), so a day always keeps its full count.
- **Set shortcuts.** "Same as last time" fills the suggested weight and last session's reps into empty fields; "Repeat for all sets" copies set 1 into the empty sets.
- **Rest timer** (`src/55-rest.js`). Logging a set for today starts a countdown (60, 90 or 120 seconds for main lifts, set on the Program tab; 60 for core and bodyweight). It is its own element outside `#main` and never calls `render()`.
- **Gym.** `profile.place`, edited on Me, shown in the header and the morning plan.

## Additions that do not touch scoring (version 13)

None of these changes how points are scored. Weekly targets, scoring versions and stored results are read, never altered.

- **Saved meals and "Copy from yesterday"** (`src/70-ui-fuel.js`). A meal section offers the same meal from the day before, and "Save as a meal" keeps its items under a name at `profiles/<pid>/meals/<id>`. Add food lists "My meals" above Recent; one tap adds every item. Copies get new ids and keep the nutrition they were logged with; the whole meal is one write and one `celebrate()`.
- **Stalled lifts** (`stallFor`). Three normal sessions at one weight, none earning an increase, show "Stuck at … for 3 sessions" on the exercise: Reset (the next suggestion is about 90%, rounded to the exercise's step, `settings.resets`), Swap for 4 weeks (a default swap plus `settings.swapBack`, with an offer to switch back when the four weeks are up), or Dismiss (`settings.stallSeen`, hidden until three later sessions stall). Not for bodyweight moves or lifts marked "Can't go higher".
- **Deload weeks** (`deloadState`, `deloadOn`). After every 5 completed lift weeks the Train screen offers one: 2 sets per lift at about 90%. Sessions are saved with `deload: true`; `lastLog`, `suggest` and the stall check read past them, so the week after picks up from the last normal session. A deload set counts 4.5 minutes instead of 3, so a recovery week with the same lift days has the same minutes and the same points.
- **History, By exercise**: a trend line of weight over time with deload sessions drawn hollow, and the best set.
- **Reminders** (Me). Setup steps for three iOS Shortcuts automations, filled in with the times each person picks (`profile.reminders`). The times are only used for the instructions; the phone does the reminding.
- **Health import sheet.** The text box takes focus in the same tap that opens the sheet, so the iPhone's own Paste is one tap away. (Version 13 had a "Paste from clipboard" button; claude.ai does not let a page read the clipboard, so version 15 removed it.)
- **Last week's recap** (Compete, and the final-result announcement): active days, minutes, best weight increase, days in calorie range, days the water goal was met, badges earned. Provisional until the week is final.
- **IOUs** (Season). Every closed week with stakes and a winner, with a Paid toggle stored at `iou/<monday>`.
- **Goal nudge** (`goalNudge`). After three finished weeks in a row with a full Move score at the current goal, Train offers one more day (never past 7, or 6 on the lifting program). "Raise it" changes the setting, which locks next Monday like any goal change; "Not now" hides the card for 3 weeks (`profile.goalNudge`).
- **Pain notes** (`painNotes`). History counts "Something hurt" notes from the last 30 days by activity and by the body areas each activity loads. Two or more on one activity flag it in the menu, sort it last and keep Surprise me away from it.

## Version 15: fixes, scanning, estimates, undo, backup

Nothing here changes scoring. The weekly race, locked weekly targets, scoring versions, `results/` and `iou/` are read, never altered.

### Capabilities

The artifact declares `db`, `user`, `sample` (with images) and `downloads`, and since version 19 `assets` (see "A photo of the machine"). Declaring replaces the whole set, so `db` and `user` must always be restated; a republish that omits `capabilities` carries the stored set forward. `loadCaps()` asks for `sample` and `downloads` in the background (`caps` in `src/00-core.js`); either may resolve `null`, and nothing waits on them.

| Situation | Scan a barcode | Describe it | Backup |
|---|---|---|---|
| Available | A miss asks for a label photo and fills the form | Offered in Add food | "Download a backup" |
| `null` (not offered to this viewer) | A miss opens the blank form with the barcode | Hidden | "Copy backup", with its size |
| Declined (`not_granted`, `declined`) | Blank form with the barcode; no more questions this visit | Back to Add food, button hidden | "Not saved", button stays |
| Rate limited | Says so, keeps the controls | Says so, keeps the text | Says to wait, button stays |

`askJson()` never retries. A reply that is JSON wrapped in other text is unwrapped rather than asked for again.

### Fixes

- **Import from Health**: no clipboard button; the box has focus when the sheet opens; the empty box says "Tap here, then Paste".
- **Reset plus deload** (`suggest`): with a reset waiting during a deload week the suggestion is the lighter of the reset weight and 90% of the normal suggestion, not both applied. The reset stays waiting for the first normal session after the deload, because deload sessions are not read as the last session.
- **Stuck lifts** take one line under the exercise name, "Stuck at 50 lb · 3 sessions · Fix". Fix opens the Reset / Swap for 4 weeks / Dismiss choices in place (`state.stallOpen`).

### Scan a barcode (`src/74-ui-scan.js`)

- "Scan barcode" in Add food is a file input (`accept="image/*"`, `capture="environment"`) that covers its button, so the tap lands on the input itself.
- The photo is read in the page with ZXing, `@zxing/library@0.21.3` from cdn.jsdelivr.net, loaded the first time it is needed. It reads UPC-A, EAN-13 and EAN-8. That version's own UPC-E reader returns nothing, so UPC-E is read by `upceRow()` from the same binarized rows: guards, six digits, the parity pattern, clear space each side, a valid check digit, and agreement on two rows.
- Several looks at each photo: 1600, 1000 and 640 px, upright and turned 90°, and for a big photo the middle half at full detail.
- One stored form (`normBarcode`): 13 digits. A 12-digit UPC-A gets a leading 0, a UPC-E is expanded to UPC-A first, an EAN-8 stays 8 digits. The form shows a UPC-A as the 12 digits printed on the package.
- Custom foods (`foods/<id>`) carry an optional `barcode`. A match opens that food's sheet. A miss says "New product. Take a photo of the Nutrition Facts label.", shrinks the photo to about 1600 px, and asks Claude for JSON only: values per serving as printed, `null` for anything unreadable, never a guess. The Create a food form opens filled, with "Check these against the label." and "not read" marks on the null fields. A miss also offers "Link to a food we already made". Edit food shows the barcode and lets it be changed or cleared.
- An unreadable photo, or a reader that cannot load, falls back to typing the digits.
- Photos are held in memory for one read and never stored. Only confirmed numbers are saved.

### Describe a restaurant meal

"Describe it" (only when `sample` is available) takes a description and an optional plate photo, and returns an editable list: name, portion, calories, protein, carbs, fat. Logging writes the whole list to the chosen meal in one save with `src: "Estimate"`; those items show an "est." tag wherever they are listed.

### Undo after removing (`offerUndo`, `ACT.undo` in `src/50-fx.js`)

Removing a food, an activity, a rest day, a lift day, a saved meal or a custom food shows "Removed · Undo" for 6 seconds. Undo writes back the exact document that was there, in one write. If the document is no longer what the removal left, nothing is overwritten and it says "Can't undo, it changed on the other phone." A later change of our own to the same document withdraws the offer.

### Backup (`src/82-backup.js`, Me)

"Download a backup" saves three files named with today's date: `morning-laps-backup-<date>.json` (every shared document for both people, keyed by path: sessions, food, health, profiles, weekly goal snapshots, saved meals, shared foods, results, IOUs, competition settings), `morning-laps-workouts-<date>.csv` (one row per set, plus one per treadmill entry, activity and rest day) and `morning-laps-food-<date>.csv` (one row per item). Text cells that a spreadsheet would run as a formula get a leading apostrophe. Where files cannot be saved, "Copy backup" writes the same JSON to the clipboard inside the tap and says how big it is; if the clipboard refuses, the text is shown to copy by hand. The private per-account notes under `data/users/` are not part of the backup.

## Version 16: check-in, Full Body A/B, the Healthplex, workout mode

Scoring rules are unchanged. Goal changes still lock next Monday through the weekly snapshot.

### Split and goals (`src/10-program.js`)

- `settings.split`: `'full'` (Full Body A/B) or absent / `'ppl'` (Push / Pull / Legs). A profile that never chose keeps Push / Pull / Legs. Switching never rewrites a record: old days keep their `day`. `nextDayKey` follows `rotation()`; a day from the other split leads to the first day of the current one, so after switching the next lift is A.
- `DAYS.fba` and `DAYS.fbb` use the existing exercise keys, so weight history, swaps, stall checks and deloads carry over. Each slot has its own set count and rep range (`slots`); `specFor(key, date)` applies them, and the weight rule, the stall check and the set count read it. A 2-set slot moves up when both sets hit the top. Slots marked `optional` ("if there's time") are planned but not needed for `complete`.
- Phases do not apply to full-body days: the label is hidden, `phase` is still stored, earned phase badges stay.
- `deloadWeeks()` counts weeks that met the lift goal locked for that week (`weekGoals(pid, ws).liftGoal`). `completedWeeks()`, which drives phases, still uses 3.
- `settings.liftGoal`: 2 or 3, read by `liveGoals` and locked per week with the other targets.
- Full-body days open with a warm-up of 5 to 10 minutes, stored where treadmill minutes are (`treadmill.minutes`).
- "Not at my gym" (`notAtMyGym`) makes an exercise's free stand-in the default swap. `settleSwaps` means no slot is ever dropped.

### Daily check-in (`src/62-ui-checkin.js`)

Shown on Train for today: always on the lifting program, and for a pick-your-own profile once its gym is the Healthplex. Picking a choice only sets `state.ci`; nothing is written until a session is saved, and the saved day carries the answer as `checkin` (History shows "Felt: ..."). `checkinSuggest(pid, date)` applies the rules in order:

| Order | Lifting program | Suggests |
|---|---|---|
| 1 | The last saved day was sore (`checkin: 'sore'`, or an activity marked "Something hurt"), and the one before it was not | Recovery |
| 2 | Lifted yesterday | Cardio |
| 3 | Lifts still needed this week no longer fit with a day between them: `daysLeft <= 2 * need - 1` | Express lift |
| 4 | 3 or more days since the last lift | Full lift |
| 5 | Otherwise | Full lift on a weekday, cardio on a weekend |

Pick-your-own: sore last time, then active yesterday (low energy), otherwise feeling good. A choice whose activity loads a "Go easy on" area or has 2 or more recent pain notes is never suggested: a safe stand-in inside the choice is used, or the next gentlest choice, with the reason. An express session plans the first 3 lifts (`EXPRESS_LIFTS`). Classes and court games sit behind a smaller link and are never suggested.

### The Healthplex (`src/20-activities.js`)

Activities with `cat: 'healthplex'` show only when `atHealthplex(pid)` (the gym name contains "Healthplex"). `cls` marks group classes: tagged, never suggested, skipped by Surprise me, needed by no goal or badge. `heat` marks the sauna, steam room and whirlpool: `mv: false` recovery entries, default 10 minutes, capped at 20, with one safety line and a "+16.9 oz water" offer after logging. `TRACK_LAPS = 8` laps make a mile. The gym facts on the Program tab are from the Healthplex website, November 2026; no Healthplex artwork is used anywhere.

### Workout mode (`src/65-workout.js`)

`#wm` is a fixed, full-view element outside `#main`. While `wm` is set, `render()` returns at once, so the page behind is not redrawn; closing redraws it. It adds no data shape:

- **Lifts** write into the same draft as the lifting log (`draft.ex`, `draft.tm`), plus `draft.wm` to mark a session in progress, and finish through the same `save()`.
- **Cardio, guided and recovery sessions** are stages (`laps`, `lengths`, `timer`, `circuit`, `stretch`, `heat`). Progress is kept on the phone in `ml.wm`. Finishing logs every moving stage as one activity through `logActivity()`, with laps, miles or station sets in the note, and a recovery room as its own recovery entry. The treadmill finishes as the lifting log's own treadmill day.
- Start tries the Fullscreen API and a screen wake lock and ignores a refusal.
- `prefers-reduced-motion` skips the start sequence, shows each demo as a still of its key position and turns off bursts and pick animations.

## Version 17: log it or go live, calmer animations, a tidier Train

Scoring, the season, `results/` and `iou/` are untouched. Two fields are new, both on the profile and both optional: `trainMode` (`'log'` or `'live'`) and `motion` (`'subtle'`, `'full'` or `'off'`).

### Log it or go live (`src/62-ui-checkin.js`)

- **The switch.** `#modeSwitch` sits at the top of Train for both profiles. `modeOf(pid)` reads `profile.trainMode` and defaults to `'log'`. It only decides which of the two preview buttons is the primary one.
- **The preview** has two equal buttons, `#ciLog` and `#ciStart`. Rest keeps its single `#ciRest` button.
- **Log it, lifts.** The choice goes on the draft (`kindSel`, `checkin`), the check-in collapses to one line, the page scrolls to `#logHead` and the first weight field takes focus. Saving is the ordinary Save button. "Short on time" shows the first `EXPRESS_LIFTS` lifts; the rest sit in `#moreLifts` and save with the others when filled (`plannedFor` in `src/10-program.js`).
- **Log it, everything else.** `OV.cilog` is one sheet built from the same parts as the live session (`ciStages`): an activity picker, minutes, laps for the track or lengths for the pool, and for recovery an optional sauna, steam or whirlpool. It logs one activity through `logActivity()` with laps and miles in the note, plus a recovery entry (`mv: false`) for the room. The treadmill saves as the lifting log's own treadmill day; on a day that already holds lifts the minutes go into that lift day's treadmill field instead, so the lifts are kept (`treadmillDraft`, also used by a live treadmill session).
- **One line once answered.** With a record for today, or a choice on the draft, the check-in is `#ciDone` plus `#ciChange`. Past days show no check-in and no switch.
- **Live finish screens.** `wm.fin` holds the minutes, laps and lengths shown on a timed session's finish screen. Typing there changes what `wmStageOutcome()` logs and redraws the summary. Going back to the session drops it, so the next Finish starts from the clock again.

### Animations (`motionOf` in `src/00-core.js`, `src/50-fx.js`)

`motionOf(pid)` is `'off'` when the phone asks for reduced motion, otherwise the profile's `motion`, default `'subtle'`. It is mirrored to `<html data-motion>` for the stylesheet.

- **Full** is version 16's behavior: bursts, start lights, the flag, flips and bounces. The celebration style applies only here.
- **Subtle** never calls `burst()`. `milestone()` runs one 600 ms sweep of the accent color across the top with a check mark, at most once per 1.5 s, and only for a weight increase, a badge, a lead change, this person's own week win or a team week. Live mode opens with a 200 ms fade and slide, a logged set fills its pip in 150 ms, and the finish screen has a thin checkered stripe and numbers that count up once.
- **Off** stops every animation and transition.
- `state.fxn` counts bursts and milestone effects for the tests.

### The top of Train (`src/60-ui-train.js`)

The check-in comes first. The deload offer, a swap-back offer and the goal nudge are one-line rows in a single `#coach` card (`coachHTML`), each a `<details>` that opens to the same text and buttons as before. Then `#logHead`, "Log your workout".

## Version 18: Train is one Today card

A layout change. Data shapes, saving rules and scoring are exactly as they were: every sheet ends in the same `save()`, `logActivity()` or `logRest()` as before, and `tests/v18.test.js` compares what the new sheets save against what version 17's screens saved for the same inputs.

### The Today card (`todayHTML` in `src/61-ui-today.js`)

Train is the same for both profiles and for every date: the subnav, one card, then the Coach rows.

- **Head.** The date chip (`#dateChip`) opens `OV.day`: the 7-day strip and the date picker. The Log it / Go live switch sits on its right. The title is "Today", or the date for a past day.
- **Check-in.** While nothing is logged for today, the check-in (`checkinHTML`) sits inside the card. Once the day has a row it is gone.
- **Rows.** `todayRows` draws one row per logged thing: the lift, treadmill or rest entry (`data-row="prog"`), each activity, and a row for sets typed but not saved (`data-row="draft"`). A tap opens that item's editor: the lift sheet, or the activity sheet with its saved values.
- **Add.** One full-width button, "Add to today" or "Add to <date>".
- **Gone from Train:** the lift form, the date card with its week strip, the "Log your workout" header, the activity grid, the "This week" card, the page-level sauna chip. The morning plan is on the Program tab. The Apple Health import button is in the Add sheet (and still on Fuel).

### The Add sheet (`OV.add`)

Four choices. With Go live selected, Lift, Cardio and Recovery start live mode instead.

- **Lift** names the next day and opens the lift sheet. For a pick-your-own profile it is "Machine circuit", logged as minutes.
- **Cardio** and **Recovery** open the same short sheet the check-in's "Log it" opens (`OV.cilog`, through `openCilog`).
- **Something else** (`OV.more`) is the activity menu: search, six recent and favorite activities (`quickActs`), the categories, and "Show all" for the whole grid. Classes keep their tag.
- A rest day and the Apple Health import are at the foot of the sheet.

Saving from any sheet closes it and marks the new row (`markRow`) for one 250 ms fade and slide.

### The lift sheet (`OV.lift`)

The typed-in lift log (`liftLogHTML` in `src/60-ui-train.js`) is drawn in a full-height sheet, never on the page. It opens from Add, from a lift check-in choice with "Log it", from a lift row, and from History's Edit.

- Three parts: a head (title, "Go live" or "Resume workout", close), a body that scrolls (`.ls-body`), and a foot that does not (`.ls-foot`): the rest timer, then the Save bar with "Remove".
- It uses the same draft, the same field ids and the same `save()`. `bind(root)` attaches the form's listeners to whichever root holds it; `render()` redraws the sheet with the page while it is open, keeping its scroll position and open sections; the typing guard covers its text fields.
- Saving closes the sheet. Closing it any way (`liftClosed`) stops the rest timer and redraws the page. A draft that was typed and not saved stays on the phone and shows as a row.
- **Rest timer fix.** The bar is part of the sheet's foot, so nothing scrolls underneath it and it cannot cover a button. It stops when the lift is saved or the sheet closes.

### Tests

Suites written before version 18 set `legacyDefault` in `tests/helpers.js`: a call that names a control which now lives in a sheet opens that sheet first. The version 18 suite runs without it and goes through the real buttons.

## Version 19: a guide for every move

The app said what to do. Now it also shows how, and with which equipment. Scoring and saving are unchanged: the guide reads the program and writes one thing only, a person's own "My settings" line on their profile.

### The figure (`src/58-figure.js`, `src/59-figures.js`)

One animation per move in `FIG`: all 33 exercises in `EX`, the circuit's row machine, and the 8 stretches. The other three circuit stations use their lift's picture (`FIG_ALIAS`).

- **Drawn from joint angles.** A pose is a few numbers: where the body is anchored (foot, hip, hand, shoulder or toe), the lean of the torso, and for each limb either its two directions or the point its hand or foot must reach (`fgIK` solves the elbow or knee). `fgSolve` returns every joint; limb lengths never change. The box is 200 x 150 units, 1 unit is about 1.77 cm.
- **Tempo.** `FG_TEMPO`: about 2 s lowering, a 0.5 s pause, about 1 s lifting, 0.5 s before the next rep. Pulls, curls and raises lift first. A stretch eases in, holds, eases out. Each phase has a label ("Lower", "Drive up").
- **Views.** Side view by default. Front view only where the move is judged that way (lateral raise, cable lateral raise, face pull, pec deck, two stretches). Squats, lunges and the rear-delt fly have both, with a toggle.
- **Equipment** is drawn from a few shapes in `EQ`, to scale: bench, incline back, rack with safety bar, plate, dumbbell, kettlebell, cable with its attachment, weight stack, pads and rollers where they sit on the machine.
- **Markers.** One or two numbered dots on the body at the key position, with their text in a legend that is always listed and lights up when the dots show, so nothing changes height during a rep.
- **The player** (`figHTML`): play or pause, a slider to drag through the rep, the view toggle. One `requestAnimationFrame` loop repaints the players on screen at about 30 frames a second and stops when there are none. With Animations off, or the phone's reduce-motion setting, a player opens paused on the key position with its markers; the slider and Play still work by hand.

To check poses after a change, render the first, middle and key frame of every view on contact sheets and look at them.

### The how-to card (`GUIDE` in `src/59-guide-text.js`, `guideCardHTML` in `src/66-guide.js`)

Every move has: Equipment (what to grab and where it usually is), Set up (2 to 4 steps), Do it (3 to 5 steps), Breathe, Feel it in, Common mistakes (2, each with its fix), Easier and harder.

- **Feel it in** is a front and back body outline (`mmHTML`) with the main muscles filled and the helpers lighter, and the same in words.
- **Easier and harder** name an exercise from that exercise's own `alt` list where there is one. In an open workout the button is "Swap to it": this workout only, the same `draft.swaps` write as Swap in the exercise's menu. Elsewhere it is "See it".
- **Go easy on.** When a move's `stress` list meets an area the person marked under "Go easy on", the card opens with a note naming it.
- The four circuit stations (`st_*`) and the eight stretches (`sx_*`) have their own cards, written gently.

### Where it shows

- **Lift sheet.** The exercise name is a button, and the ··· menu starts with "How to". Both open the guide sheet (`#gd`, its own element above `#ov`), so the lift sheet under it keeps its typed sets, its place and its rest timer. Escape, the close button or a tap outside closes the guide only.
- **Live mode.** The demo is the first thing on every exercise, circuit and stretch screen. "How to" sits under the logging controls and opens the full card below them, so no logging control moves. Each screen keeps its own scroll position across redraws and rests. In the machine circuit the demo follows the machine last tapped, and each machine has its own "How to".
- **Program tab (Plan for a pick-your-own profile).** "Exercise guide" (`guideLibHTML`): every move in five groups (Full Body A, Full Body B, other lifts, stretches, Healthplex activities) with a search box that filters in place by name, equipment or body part.

### My settings

A text field on every exercise and station guide, up to 60 characters, for example "Seat 4 · back pad 2 · handles middle". Saved by the Save button or Enter with `saveProfile(pid, { gear })` as `profiles/<pid>.gear[<move>].note`, so it is per person. Once set it shows in one line under the exercise name in the lift sheet and in live mode. Clearing the field and saving removes it.

### A photo of the machine (`myPhotoHTML`, `gdPhotoPick`, `ACT['guide-photo-del']` in `src/66-guide.js`)

"Add a photo of the machine I use" sits under the settings field. It is a file input with `capture="environment"`, so a phone opens the back camera.

- The photo is drawn to a canvas no longer than 1200 px (`drawTo`, shared with barcode scanning) and re-encoded as a JPEG before it leaves the phone, which also drops the camera's location data.
- It is stored with the `assets` capability (`caps.assets`, asked for in `loadCaps`). The profile keeps only the returned id, as `gear[<move>].photo`, and the picture is shown from `"/_blob/" + id`.
- The capability is declared as `assets: {}`, which the platform gives to people who can edit the artifact. For everyone else `claude.use("assets")` resolves `null` and the photo controls are not drawn at all. A photo that is already stored still shows.
- **Replace** uploads the new photo, saves its id, then removes the replaced file. **Delete** takes the id off the profile, then removes the file. Nothing else deletes a photo: not clearing the settings line, not closing the guide.
- Next to the button: "Anyone who can open this app can see these photos. Keep people out of the shot."
- A refused upload leaves what was there and says why (`gdPhotoWhy`). `not_granted` and the two "not usable here" codes hide the controls for the rest of the visit. A stored photo that does not load is replaced by one line of text.

### Watch a demo (`watchUrl`, `watchHTML`)

A page on claude.ai cannot play outside video, so every card starts with a plain link: `https://www.youtube.com/results?search_query=<the exact move>+proper+form` (stretches: `+how+to`), with `target="_blank"` and `rel="noopener noreferrer"`. Nothing is embedded and nothing is fetched.

## Version 20: plan ahead

Plans, cheers and notes never change points, goals or badges. Nothing in `src/30-score.js` reads them, and planning a day never writes a session. Everything here is in `src/67-plan.js`.

### Tonight and tomorrow (`tomorrowHTML`)

On today's Today card, under the rows. Before 5 p.m. Indianapolis time it is one collapsed line; from 5 p.m. it is open.

- **The plan.** For the lifting program the next lift ("Full Body B · about 45 min"); for pick-your-own the check-in's own suggestion. One line for the morning from the morning plan times: "Healthplex opens 5:15 · up at 6:00 · lights out by 10:30 tonight" (7:00 before a weekend day).
- **Plan chips** (`planEditHTML`): Lift, Express, Cardio, Recovery, Rest, Long work day. A pick-your-own profile gets its check-in choices plus Rest and Long day. A tap saves `profiles/<pid>/plans/<date>` as `{ plan, act?, when?, with?, by?, at }`; a second tap on the chosen chip removes it. Some chips can be made of one of a few activities (`planOpts`), and a plan can be marked morning or evening.
- **The check-in starts from the plan** (`ciFrom`). The planned choice carries "Planned last night" (or "Planned") where "Suggested" would be, with the plan in place of the usual reason. Every choice can still be tapped. A long day starts on Express or easy cardio, never the full lift; for pick-your-own, on "Easy and short".
- **Night-before list** (`nightHTML`). The list is on the profile (`night`), edited in a sheet. Ticks are kept on the phone (`ml.night`) for that day only.

### Your week (`weekStripHTML`, `weekMath`)

At the top of the Program tab (Plan for pick-your-own): seven days, each done (what was logged), planned or open. Today and the days ahead open the same chips in a sheet (`OV.plan`). Above it one line of goal math from the week's locked goals and the same facts the score uses: "2 lifts and 1 active day to go · Wed, Fri and Sun are open". When the goal is out of reach it says so and points to the team week (`teamPointer`).

### Shared plans and cheers

- The Tomorrow section and the plan sheet show the other person's plan in one line. A track walk, the pool or a court game gets **Join** (`dayplan-join`): the same thing at the same time for you, and both plan documents tagged `with`. The "together" chip shows only while both plans still point at each other.
- **Cheers.** `otherTodayHTML` lists what the other person logged today, under the Today card and on Compete, each with a cheer button. A cheer is `cheers/<from>_<date>_<item>` with `from`, `to`, `date`, `item`. The receiver sees one quiet line on their Today card for that visit; which cheers a phone has shown is kept on the phone (`ml.cheersSeen`). Tapping again deletes the document.

### Your patterns (`patternsFor`)

A card on History with up to four lines, from that person's own log over whole weeks (the last 8 at most). It needs 4 weeks of history; under that there is no card. Each line shows only when its own data supports it:

- the most and least reliable weekday for an active day;
- the usual check-in pick, or the pick that owns one weekday;
- one main lift's weight over the last six weeks, deload sessions left out;
- average days a week in the protein range over the last four weeks.

### Sunday coach note (`coachNoteHTML`, `notePrompt`)

From Sunday 5 p.m. through Monday, the Today card offers "Write my note". A tap sends that person's facts only (last week's active days, lifts, minutes, protein days and check-in picks; the coming week's goals, plans and long days) to `sample` and asks for JSON: three short lines and a plan chip for each day. The answer is checked (`noteFrom`) and stored once at `profiles/<pid>/notes/<monday>`; a stored note is shown and never asked for again. "Use this plan" plans only the days that have no plan and no log. With `sample` null and no stored note there is no card; declined or rate limited, it says the note couldn't be written.

## Version 21: a phone app's chrome, sleep, Snap a meal, restaurants

Scoring is unchanged: nothing in `src/30-score.js` reads sleep, plans or where a food came from.

### Dates (`src/63-nav.js`)

There is no date sheet and no `<input type="date">` in Train or Fuel.

- **Week strip** (`dayStripHTML`), in the Today card under its header and at the top of Fuel: one page per week, Monday to Sunday, 8 weeks back and 1 ahead. It scrolls sideways and snaps to whole weeks (CSS scroll snap). Each pill has the day letter, the date and a dot: filled for a logged day, a ring for a planned day. The month and year sit above it and open the **month view** (`OV.month`): a grid the app draws, with arrows and swipes between months.
- **Day swipe.** A sideways swipe on the Today card (or on Fuel) moves one day: left is the day before, right the day after. Mostly vertical moves are scrolls. Nothing happens while a sheet or live mode is open or a field has the cursor. The day slides in 200 ms; with Animations Off it does not move.
- **Today pill**: a small glass pill above the tab bar whenever the selected day is not today.
- **A day ahead** shows only its plan ("Plan this day", the version 20 chips). Logging is blocked for it, on Train and on Fuel.

### The tab bar

A floating glass capsule at the bottom (`nav#tabs`): 14 px in from each side, 64 px tall, above the home indicator. `backdrop-filter: blur(24px) saturate(180%)`, a light top edge, a hairline and a soft shadow. A tinted bubble sits behind the active tab and slides to the tapped one (250 ms ease in Subtle, a slight spring in Full, none with Animations Off). Scrolling down shrinks the bar to icons; stopping brings the labels back.

The fill is `rgba(255,255,255,.72)` in light mode and `rgba(28,28,30,.8)` in dark mode. Those are above the .55 and .5 first asked for, because the text has to hold 4.5:1 over anything beneath: `tabOn()` moves the person's accent only as far as that needs, checked against black, greys and white under the fill, with and without the bubble. Where `backdrop-filter` is missing, or "reduce transparency" is on, the bar is a solid card (`.noglass`).

The header is the title, the avatar and the score line. Log / Program / History is a segmented control at the top of Train. The bar hides while a sheet, the guide or live mode is open. Each tab keeps its scroll position.

### Sheets and taps

Every bottom sheet gets a grab handle (`addGrab`) and closes on a downward swipe: past a quarter of its height, or a quick flick. The swipe starts only when everything under the finger is scrolled to the top. It is the same close as a tap on the backdrop, so the lift sheet keeps its draft. Buttons and rows show a pressed state.

### Sleep (`src/68-sleep.js`)

One entry per person per morning at `profiles/<pid>/sleep/<date>` (the date is the morning the person woke up): `{ bed, wake, mins, hours, feel, src }`.

- Until noon the Today card asks "How'd you sleep?" with 15-minute steppers that start from the usual times, three feel choices and Save. Tapping a time opens the sheet, where both times can be set to the minute. Saved, it is one line ("7 h 5 m · Rested"); tapping it edits. Past nights are reached through the week strip.
- The goal is on Me (7.5 hours to start). The Tomorrow section's night line follows it ("lights out by 10:30 for 7.5 h").
- **Apple Health.** A paste may carry `sleep: 7.2`, `sleep: 7h 12m` or `sleep: 7:12`; several lines add up. It fills that morning's sleep. Over an entry made by hand the row starts unticked, so nothing is replaced unless it is ticked. The in-app Shortcut recipe has no sleep steps: they could not be tested on an iPhone.
- **Check-in.** After a night under 6 hours the suggestion steps down from the full lift to Express (pick-your-own: to easy and short), with "Slept 5 h 40 m" as the reason. Every choice can still be tapped.
- History shows the night in each day's row. The patterns card gets a 2-week line, and with 4 weeks of nights one line when the logs support it. One badge: Well Rested (the goal on 5 nights of one week).
- Sleep is private: it is drawn only for its owner, never on Compete, and the badge is left out of the shared recap.

### Snap a meal (`src/76-eat.js`)

A "Snap a meal" button at the top of Fuel and of Add food: a file input with `accept="image/*"` and `capture="environment"`. The photo is shrunk to about 1600 px and sent once with `SNAP_PROMPT`, which answers with the kind of photo:

- `barcode`: the bars are read in the page from the same photo, then the usual barcode flow.
- `label`: the label is read with the existing Nutrition Facts prompt into the same form a scan fills.
- `single`: the food's name is looked up in `foods.json`; the sheet shows the USDA food and its portions. The numbers are the USDA's.
- `plate`: the same editable list Describe it shows, with ½×, 1×, 1.5× and 2× on every row.
- `menu`: handed to the menu reader below.
- `unknown`: says so and offers Describe it and search.

The button is hidden when `sample` or images are not available.

### Restaurants

- **`restaurants.json`** ships beside `foods.json` and is fetched only when Add food or Restaurants is opened. Each chain has its own published numbers, a `source` link and an `asOf` month, shown as "Official nutrition · Chipotle · as of Oct 2024". No number in it is estimated. Chains whose official numbers could not be reached are left out.
- **Build your own** (`OV.restbuild`, `buildSum`) for Chipotle, Qdoba, Subway and Penn Station: every ingredient with its own published numbers, added up. Jersey Mike's publishes whole subs by size and bread, so it has size variants and no builder.
- **Places we add** live at `restaurants/<id>` (`{ name, city, items }`), shared by both. Items come from a photo of the menu, a photo of a plate, a description or typing. Everything Claude estimated is tagged "est." until one of us marks it checked.
- **"Wrong? Fix it for us"** on a chain item saves our numbers at `restaurants/fix-<chain>`; `restaurants.json` is never changed.
- **My usual**: the day's order from a place, saved as a meal (`rest`, `usual`), logged again in one tap.
- The food search also lists restaurant items, with the restaurant's name. A logged item carries `rest`, `restName` and `src` (`Official`, `Ours`, `Checked` or `Estimate`).

## Version 34: rest is automatic, saved workouts stay saved

Scoring is unchanged. The one change in `src/30-score.js` is the Smart Rest badge: `autoRestDates(pid)` (past days from the start date with nothing logged) counts toward it. Badges already earned stay.

### Rest days (`restStatusHTML`, `draftNoteHTML` in `src/61-ui-today.js`; `dayDot` in `src/63-nav.js`; `restHistHTML` in `src/60-ui-train.js`)

- A day with nothing logged is a rest day. There is no "Log a rest day" button any more: not in the Add sheet, the lift sheet's kind switch, the check-in or a planned rest day's row. Each says there is nothing to log.
- The Today card shows a quiet "Rest day" status (`#restStatus`) until anything is logged. Days before the start date say "Nothing logged" instead and do not count.
- The week strip and month view give a past empty day the rest dot. History lists it as "Rest day", with "Add a workout" (`hist-add`, which opens the Add sheet for that day).
- Rest records saved before version 34 show the same way, count as nothing, and are never rewritten.

### Saved workouts stay saved (`src/89-v34.js`)

- Going live on a day with a lift saved asks first (`OV.livesaved`): add to this day's workout (`live-addto`), or start a new one (`live-new`, merged into the day on save). The saved minutes are kept and the session's minutes are added. A saved day is never re-timed to the live clock.
- "Unsaved changes" shows only when the draft really differs from the record (`draftDiffers`, comparing kind, treadmill, notes and every set as reps at weight). A stale past-day draft is a quiet note: "Draft from <day>, <time>", with Discard and Review.
- "Use N lb" never offers a starting guess below the weight logged (`useWHidden`).
- Dec 1: a card on that day (Tyson only, and only while the record still has the bad live save) shows the day and the week's Move minutes and score before and after. "Restore Dec 1" sets leg raises to one set and the time to 37 min. It writes only on that tap.

### The coach and the live workout (`src/89-v34.js`)

- The coach's context always names the exercise on screen, by name, key and set. "This one", "the one I'm on" and "it" mean that exercise (`swap_exercise` with `from: "current"`).
- `swap_exercise` reaches any exercise in the live list, coach-added ones too. With no `to`, it picks the best same-muscle option that fits the coach's memory notes (back-supported, machines, cables). A refusal lists real options.
- Lists the coach rebuilds (`fixKeys`) apply "never use" (the Default swaps). They also keep one exercise per small muscle (biceps, triceps, side delts, rear delts) unless the coach passes `allow_double`. The program's own days keep their pairs.
- A workout the coach plans for a later day is that day's workout on the Train card, the check-in, the Coach tab and the coach's own context (`planWorkoutFor`). A body part the coach moved in from another day (the plan's `add`) follows that list.
- New lifts: Biceps curl machine (preacher) and Incline dumbbell curl, each with its animation and how-to card.

### Gap prompts, coach style, the recap (`src/89-v34.js`)

- After any log, a usual meal (logged on at least 2 of the last 14 days) still missing at the next meal's time gets one toast with "Tell Coach". The morning hello asks once about yesterday's gaps. What was asked is kept on the phone only (`ml.gaps`).
- Me > Coach > Coach style: Tough love, Balanced or Gentle. Tyson defaults to Tough love and Jacquie to Gentle; nothing is saved until one is picked. Every style: no weight or body comments, lighter options for soreness, no pushing through pain, more understanding after a break, no swearing unless they swear first.
- A past day opens on its recap: title, big numbers, one row of stats (Move and Fuel points, food, protein, water, sleep), and a rule-based coach comment. "Coach's take" asks Claude only on a tap and saves the answer to `profiles/<pid>/recaps/<date>`. Edit opens the editor. Its container class is `dayrecap` (`.recap` is the Compete tab's last-week table).

## Version 41: coach plans show up correctly, one Start Workout button, coach food dates and moves, swipe and long names

- The coach's planned workout keeps its name, sets, reps and weights. `plan_workout` saves its `title` with the plan (and a cardio part done first as `pre`: name and minutes). For today it also keeps each exercise's sets, reps and weight on the day's rebuild (`rx`, `dayRebuild` in `src/89-auto.js`), and `pvEntry` (`src/89-v35.js`) reads them, so the lift sheet, the preview and live mode all show "2 × 12 @ 140 lb", not the program day's "3 sets · 8–12". A rebuild saved before Version 41 (no `rx`) takes them from the coach's plan it came from (`rbPlan41`, `src/89-one.js`).
- The name shows on the Train row, the lift sheet title and its day line ("The coach's plan for today" in place of "Full Body A day: Squat, press, pull, core"), the preview, the Coach Today bar, Next up, live mode and the day line under Add. A plan with no name shows as "The coach's workout".
- Sets already logged are never overwritten: when the coach plans today after sets were logged, the plan is saved with `choice: 'ask'` and Train and the Done card offer "Switch to the coach's plan (keeps your logged sets)" or "Keep what I started". The coach is told to say so.
- A cardio part first ("30 min treadmill first") is its own item on Today above the lift ("Treadmill run · 30 min") with a one-tap Log it, saved as the day's treadmill minutes.
- After the coach saves today's workout, the app checks that Train shows it (name, every exercise, the sets). If not, the Done card says "Not all applied" and what did not apply.
- One way to start: Train > Today's main button is **Start Workout** (live mode with the preview's list), with a small "Already done? Log it" (the lift sheet) and "Not today" under it. A plain lift day shows the day's workout as that row too. The Log It / Go Live switch left the Today card; it is at the top of the Add sheet ("Log It | Start Live"), so live cardio and recovery from Add still work. The preview's main button is Start Workout with a small "Log it instead"; the check-in's is Start Workout (or "Start Treadmill run") with "Already done? Log it". A cardio day's main action is "Start Treadmill run" and a rest day's is "Log activity". The Coach Today bar's Start does the same as Start Workout.
- The day: the coach reads the day from your words against the phone's date and time: "yesterday", "today", "this morning", "last night", a weekday name (the most recent one, never a future day), "the day before yesterday" or a date ("Dec 4", "12/4" after "on" or "for"). That day goes on every food, water, activity and lift in the message, and the coach is told to name it in its reply (`chatDayOf`, `logDayFill` in `src/87-coachlog.js`, set per message in `chatAsk`).
- Just after midnight (12:00 to 4:00 am) with no day named, food and workouts go on the day before, and the card asks first: "Logging to Friday, since it's just after midnight."
- Every log card shows the day on its own line ("Friday, Dec 4") with **Change Day** before Log it: today and the open days before it, never a future day. Picking one moves the whole card. The Done card shows the day line too.
- Moves: `log_it` takes a `move` entry (`to`, and `last: true` for what the coach just logged, or `ids` from `get_day` with `from`). Each food leaves its day and lands on the new one exactly once, with the same entry, in one apply; one Undo puts both days back. No count splits a move: a big one is one card with every food. After the move each food is checked (gone from the old day, once on the new one); if anything is off, both days go back and the card says so. The coach is told what it logged last, so "move all of that to Friday" is one move, never a copy.
- One food, one line: when two entries on a card are the same food (same day and meal, the same words), the card keeps the one closest to your words and offers "Switch to: …" on that line. Switching replaces it (on a Done card, in the log too) and never adds. The coach is told to say so in one sentence.
- Swiping a food row open and back: the red Delete layer is drawn only while the row moves or is open, and is clipped to the row's rounded corners, so no red shows at the corners once it closes (`src/83-swipe.js`).
- Long food names and servings: kept whole when saved (no 60 or 40 character cut; only runaway text over 160 or 120 characters is cut at a word, with "…", `clipWords` in `src/00-core.js`), and shown in full on Fuel, wrapping to two lines with a clean ellipsis after that.
- Tests: `tests/v41.test.js` (sections P, Q, O and R for the coach's plans and Start Workout, A to H for food), WebKit as an iPhone 15 with real taps and Chromium, on the deep-frozen test database.

## Version 40: Meal Preps in Fuel

- Fuel has a **Meal Preps** button on its own row under Snap a Meal and Restaurants, so those two keep their width (`src/89-v40.js`). A prep is one batch: name, servings, the numbers for one serving (calories, protein, carbs, fat), the day it was made and an optional recipe link. Preps are stored in the shared `preps` collection with their owner.
- Adding one: a screenshot of the recipe caption (read with the same AI image call as Snap a Meal), the caption pasted in (read in the page; Claude reads it only when the page finds no numbers), or typed in. Whole-batch numbers are divided by the servings; when a caption gives both and they are more than 5% apart, both are shown and Save waits for a pick. A link alone gets "I can't open Instagram or TikTok links. Add a screenshot of the caption and I'll read the numbers." and nothing is saved. Links are kept as "View recipe" and never opened.
- Every prep goes through a confirm card first: name, servings, per-serving or whole-batch numbers (a toggle that does the math), made date (today by default), link, and "Jacquie eats this too".
- The shelf: each prep shows "7 of 10 left" and counts down as servings are logged. It leaves the shelf at 0 servings or after a number of days, counting the day it was made (a setting in the Meal Preps sheet, 3 to 7, 5 by default; it applies to the preps you add). Past preps keep the rest, with "Made it again": a new batch with the same numbers, made today, full servings.
- Logging: active preps are chips ("name · 7 left") on the Fuel screen and at the top of every Add sheet. A tap logs 1 serving; long-press or ⋯ offers ½, 1, 1½ and 2. The food line reads "KFC Famous Bowl Casserole (meal prep) · 1 serving" with its numbers and counts toward the day like any other food. Undo takes the line back and puts the serving back.
- The coach: `log_it` takes an entry type `prep` (their words, servings, meal) and logs from the matching prep on the shelf; two matches make it ask, none makes it offer to add one from a screenshot or the pasted caption. `find_food` lists preps (ref `p:`). `save_food` kind `prep` adds one from a pasted caption, a caption screenshot or numbers. Undo on the Done card puts the servings back (or removes a prep it added). No new tools: still 16 at most, each description under 1 KB.
- Sharing: a prep is its owner's. "Jacquie eats this too" (or "Tyson eats this too") puts it on the other shelf as well, and servings either of them logs come out of the same batch. The prep stores only the count; each person's servings stay in their own food log.
- Known limit: removing or editing a logged prep serving on the Fuel screen (after the Undo toast is gone) does not change the batch's count.

## Version 39: the end-of-workout review stays put when you tap a rating

- Tapping Too easy / Right / Too hard or a thumb on "How was each one?" redrew the whole live screen, which moved the list. A tap that then landed on another row's selected option cleared that rating. Now `wm-rate` and `wm-thumb` save with `rateSet` and update only the tapped row in place (`on` and `aria-pressed` on its buttons): the scroll position does not move, nothing else redraws or replays (`src/71-live.js`). Tapping an option already on still clears it, for that row only. Nothing is focused, so nothing scrolls into view.
- The volume breakdown (Total volume ›) also opens and closes in place now; it was the only other control on the finish screen that redrew everything. The minutes − / + already changed only its number.
- The finish screen centered its content, so with a long review the title, the summary (with the minutes − / +) and the first rows overflowed above the top of the screen, out of reach. It now centers only when everything fits (`align-content: safe center`).

## Version 38: the real cause of the dead live-workout buttons (read-only database data)

- The cause: the database hands back read-only (frozen) data, and the app kept parts of it by reference. When iOS reloaded the page in the background, `adoptAccount` restored the live draft from the account's drafts doc with a shallow `Object.assign`, so `d.wm`, `d.tm`, the frozen list and the sets stayed read-only. Every live button that writes to them threw ("Attempted to assign to readonly property"), and starting again resumed the same draft. The tests missed it because the test database returned plain, writable objects. Version 37's iOS-tap theory was wrong; its safety net stays.
- Every document is deep-copied the moment it arrives from the database (`dbCopy` in `src/00-core.js`: `structuredClone`, else JSON), in `subCol`, `subDoc` and `subOwn`. Documents sent to the database are copies too (`put`, `acctFlush`).
- `adoptAccount` builds restored drafts from a deep copy.
- A draft that is already read-only (any part frozen, sealed or not writable) is replaced with a deep copy after the account's drafts are adopted, and again before live mode opens (Start, Resume, the pill). Nothing in it is lost (`src/89-v38.js`).
- The test database (`tests/helpers.js` `fakeDb`) now hands back deep-frozen copies on every snapshot, as the real runtime does (`window.__thawDb = true` turns that off). The whole suite runs that way.
- Standing rule: every version runs a live-workout smoke test in WebKit (iPhone 15, real taps) before publishing: start from the preview, log the warm-up, hide the page for 10 minutes, reload, resume, tap every button, finish (`tests/v38.test.js`, section K). If it fails, nothing is published.

## Version 37: live workout buttons after leaving the app, and a way out if anything breaks

- The problem (Dec 3): in live mode, after about ten minutes in another app, only ✕ in the top bar answered. The warm-up stepper, Log Warm-Up, Skip, and Leave and Back on "End early?" did nothing, even after reopening. A WebKit iPhone 15 run in the lab (preview with and without a drag, Start, hidden for ten minutes, back) did not reproduce it: every button worked and nothing threw. The pattern points to taps in the screen's scrolling body not turning into clicks on the iPhone after the return, because ✕ sits outside that body.
- Coming back from another app now redraws the live screen (main, rest or "End early?"), so a scroll area iOS left stuck is replaced with a fresh one (`src/89-v37.js`).
- A tap inside live mode that never becomes a click still runs its button: if no click arrives 350 ms after the finger lifts, and the finger did not move, the button is clicked for it. A real click in that time cancels this, so nothing runs twice.
- Every action in the click dispatcher (`src/90-main.js`), and the promise it returns, is in try/catch. A live-mode action that throws shows a banner inside live mode with the error and "Close live workout". That button closes live mode no matter what (it does not need `wmKeep` or a redraw), keeps the draft (warm-up minutes, the frozen list, every logged set) and leaves the normal app usable.
- Any other error, and any unhandled promise rejection, shows a dismissible banner: "Something broke: <message>".
- A saved live workout that fails to open (after a reload, from Resume or from the pill) opens the normal app with "Your workout is saved. Tap to resume."

## Version 36: drag to reorder in the Workout Preview, and a Today pill that stays put

- Dragging an exercise by its grip moves only that exercise. The grip never starts the swipe-down-to-close gesture (`data-nodrag`, and `src/63-nav.js` skips `[data-pvdrag]` and `.pvgrip`), and the page does not scroll under the finger. Near the top or bottom 60 px of the sheet's scrolling part, the sheet scrolls by itself, and the drop place follows. The other rows slide up or down by one row (150 ms, none with motion Off), so nothing overlaps, and the row drops into the gap. The save and its Undo are the same as before.
- The floating Today pill is centered with `translate`, so the press effect (`transform: scale(.975)`) no longer moves it half its width to the right. One tap goes to today. The live workout pill was checked and had no such problem.

## Version 35: earned tough love, left-out body parts, the workout preview, a shorter Program tab

Scoring is unchanged (`src/30-score.js` is not touched).

### Tough love only when it's earned (`src/89-v35.js`)

- Tough love's default voice is a direct, friendly coach: short, confident, a little funny.
- The app decides when a push is allowed (`pushVerdict`) and tells the coach in the prompt (`TOUGH LOVE NOW: yes` or `no`, with the reason). The triggers: a planned workout missed, two or more days in a row with nothing (`idleDays`), an excuse on a day the plan says go when not sore or hurt, protein missed three or more days this week, or being asked ("roast me", "get on me").
- Never a push for routine logging, questions, soreness, pain, a bad night's sleep, or a day the work got done (that gets a celebration).
- At most one push a day, enforced in the app: a reply that was allowed one is saved with `push`, and so is a morning hello that pushed. Once one is used, every later message that day gets `no (already pushed once today)`.
- Balanced and Gentle are unchanged.

### A body part left out of a day wins (`src/89-v35.js`)

- A day's plan can carry `no` (for example `no: ["legs"]`). Every list for that day leaves those muscles out: the Train card, the preview, live mode, the coach's next-workout card and the coach's context ("Left out by their request…"). Sets already logged stay.
- A save strips excluded exercises from anything moved onto that day (`add`). A move never lands on a day that leaves that body part out.
- The coach's tools: `change_today` keeps a dropped body part off today. When it is dropped because of soreness (`sore: true`, a sore check-in, or the message says so), nothing moves. The coach asks once ("Want legs on Saturday instead?"), and `move_body_part` moves it only after a yes. `plan_workout` and `plan_day` take `exclude`, and refuse exercises the day leaves out.

### The workout preview (`OV.pv` in `src/89-v35.js`)

- Tapping the Train Today card, the Coach tab's Today bar (`#coachPinOpen`; the chevron still folds the card open), a planned lift day in the week strip, or a Next up card opens the preview. It shows the name, about how long, the warm-up, and each exercise with sets × reps @ weight, equipment and its Why line. Tapping an exercise opens its how-to.
- One function (`pvPlan`) builds the list the way Start builds it: the program day, a rebuild or a planned workout, the coach's extra exercise and the coach's order. A planned or rebuilt list keeps its own order. Start pins the order shown (`pvStartFix` in `wmLiftInit`), so the preview, live mode and what Finish saves are the same list.
- Edits save to that day's plan at once, with Undo: swap (the same options as live mode), remove, move up or down or drag by the grip, and sets, reps or weight. The list is stored as the plan's `workout` (`[{key, sets, reps, w}]`, null meaning the usual). Live mode's targets read those numbers (`specFor`, `suggest`, `coachRx`). A coach rebuild of today made after an edit wins.
- "Ask the coach" opens the chat over the preview with the workout in the coach's context. Its changes show when the chat closes.
- Days ahead open the same preview, without Start, and with "Plan for this day" for the plan sheet. Today's preview has "Change today's plan" for the same sheet. Opening the preview writes nothing.

### The Program tab

- Top to bottom: This week (a planned lift day opens its preview), Next up (the next two planned lifts: name, length, first three exercises; with only one, the second space says no other lift is planned in the next two weeks), one Split row (its sheet has the choice and its explanation), then rows that each open their own screen: Exercise guide, Your gym (Healthplex only), Morning plan, How it works (the rotation, progress, Activity day / Lift day / Finished, and the weight rules), Program days, Default swaps, and Goals and rest timer.
- The content of each screen is the same as when it was on the page, with the same ids (`#guideLib`, `#gymInfo`, `#morningPlan`, `#nextLift`, `#splitCard`, `[data-swaprow]`, `#goalIn`, `#liftGoalRow`, `#restCard`).

## Apple Health and Apple Watch

A web page cannot read Apple Health. A Shortcut on the iPhone copies the day's Exercise Minutes, steps, active calories, water and weight as text, and the user pastes it into the app. The steps to build the Shortcut are in `docs/apple-health-shortcut.md` and inside the app under Me. Imports are idempotent: Exercise Minutes become one entry holding only the minutes not already logged by hand.

## Storage

One path-addressed document store, backed by the artifact database when signed in with write access, otherwise by this browser's localStorage.

| Path | Contents |
|---|---|
| `sessions/<date>`, `settings/program` | Tyson's lifting log and program settings (original location, kept) |
| `profiles/<pid>` | Profile. Since version 19 also `gear`: per move, that person's "My settings" line (`note`) and the id of their photo of the machine (`photo`) |
| `profiles/<pid>/sessions/<date>` | Other profile's workout log |
| `profiles/<pid>/food/<date>` | Food items and water for a day |
| `profiles/<pid>/health/<date>` | Steps, exercise minutes, active calories and distance imported from Apple Health |
| `profiles/<pid>/settings/program` | Lifting settings for a non-Tyson profile |
| `foods/<id>` | Custom foods, shared |
| `results/<monday>` | Final weekly results: scores, winner, stakes, team week. Written once, never changed |
| `iou/<monday>` | Whether what was on the line that week has been paid. Kept apart from `results/`, which is never modified |
| `profiles/<pid>/meals/<id>` | A person's saved meals: a name and a copy of the items |
| `profiles/<pid>/weekgoals/<monday>` | One snapshot of a person's targets for a week (see "Targets lock per week") |
| `comp/settings` | Competition start week, stakes per week (`stakesBy`), the shared countdown |
| `profiles/<pid>/plans/<date>` | What a person means to do on a day. Never scored |
| `profiles/<pid>/notes/<monday>` | The Sunday coach note for the week that starts that Monday |
| `cheers/<id>` | A cheer on something the other person logged |
| `profiles/<pid>/sleep/<date>` | One night, filed under the morning the person woke up. Private to that person, never scored |
| `restaurants/<id>` | A restaurant we added, with its menu. `restaurants/fix-<chain>` holds our corrected numbers for a chain's items |
| `data/users/<id>/prefs` | Private to one signed-in person: which profile they use and the last weekly result shown (both per kind of device), badges already celebrated |
| `data/users/<id>/drafts` | Private to one signed-in person: unsaved lifting drafts |

The artifact declares `db` with read and write at the `interact` level, so someone who only has a view link sees none of the health data. Unsaved lifting drafts stay in localStorage per profile and are mirrored to the account.

### What the account remembers

An iPhone can empty a page's own storage between visits. The profile choice, the weekly result and badges already shown, and unsaved lifting drafts are therefore also written to `data/users/<id>/`, which only that signed-in person can read. Device storage answers first when it still holds a value; the account fills in when it does not. The page is not drawn until a profile is known, and the chooser appears only when neither the device nor the account knows one, or the account cannot be reached within ten seconds. Drafts are written 1.5 seconds after typing stops and at once when the page goes to the background; a draft older than the day's saved record is ignored. Two identical phones signed in to the same Claude account cannot be told apart, so each person should use their own account.

"Today" is the calendar day in `America/Indiana/Indianapolis`; all other date math is pure calendar arithmetic.

## Tests

Serve a doctype-wrapped copy of `index.html` with `foods.json` beside it on `http://127.0.0.1:8765`, then:

```
node tests/test.js       # lifting program: drafts, classification, blank sets, progression, dates, layouts, sync (148 checks)
node tests/app.test.js   # profiles, looks, pick-your-own, nutrition, competition, badges, storage paths, Apple Health import, sync, layouts (162 checks)
node tests/review.test.js # review regressions: writes before the log loads, old-day drafts, double taps, day rollover, season tally, coach gains, calorie floor, plural food search, lead changes, a dead connection (50 checks)
node tests/account.test.js # account memory: profile choice, weekly result and badges shown once, unsaved drafts, on a phone that empties its storage (29 checks)
node tests/v12.test.js     # version 12: swaps, weekly locks, provisional/final results, Watch top-up, combined days, gym, stakes, custom foods, team, set shortcuts, rest timer, protein scoring, smoke of every tab (135 checks)
node tests/v13.test.js     # version 13: saved meals, stalled lifts, deload weeks, reminders, weekly recap, IOUs, goal nudge, pain notes, smoke of every tab (98 checks)
node tests/v16.test.js     # version 16: check-in rules, Full Body A/B, Healthplex activities, lift goal, gym info, Not at my gym, Jacquie's check-in, workout mode, animations, smoke of every tab and workout-mode screen
node tests/v21.test.js     # version 21: the week strip, month view and day swipes (real touch input), the glass tab bar and its contrast, sheets that close on a swipe, sleep, Snap a meal with a canned answer for each kind of photo, restaurants and restaurants.json, a smoke test of every tab, sheet and live screen
node tests/v20.test.js     # version 20: the Tomorrow section before and after 5 p.m., plan chips, the night-before list, "Planned last night", long days, the week strip and its goal math, Join, cheers, patterns against the seed, the coach note with sample available, null, declined and rate limited, smoke of every tab and new card
node tests/v19.test.js     # version 19: every animation's joints, tempo, views, equipment and markers; the player; the 47 how-to cards; the guide in the lift sheet, live mode and the library; My settings; the machine photo with `assets` null and available; Watch a demo; every guide swap on every day; records identical to before; smoke of every tab, sheet, guide and live screen
node tests/v18.test.js     # version 18: the Today card at 390 x 844, the lift sheet and its rest timer, the Add sheet in both modes, Jacquie's Train, past days, records identical to version 17's, smoke of every tab, sheet and live screen
node tests/v17.test.js     # version 17: the top of Train at 390 x 844, the Log it / Go live switch, logging every kind of session without live mode, live finish edits, Subtle / Full / Off animations, smoke of every tab, live screen and Log it sheet
ML_ZXING=/path/to/zxing/umd/index.min.js node tests/v15.test.js   # version 15: Health paste box, reset plus deload, stuck-lift lines, barcode scanning, meal estimates, undo, backup, smoke of every tab
node tests/v35.test.js     # version 35: tough love only when earned, left-out body parts and asked moves, the workout preview, the Program tab
node tests/v36.test.js     # version 36: drag to reorder in the preview (real touch), the Today pill centered and one tap to today
node tests/v37.test.js     # version 37: live buttons after leaving the app (WebKit iPhone 15 and Chromium), a full reload mid-warm-up, the safety-net banners
node tests/v38.test.js     # version 38: live workout restored from read-only account data (WebKit iPhone 15 and Chromium), the standing smoke test, read-only drafts repaired
node tests/v39.test.js     # version 39: ratings on the finish review change only their row, the screen never moves (WebKit iPhone 15 and Chromium), the smoke test with rating and save
node tests/v40.test.js     # version 40: Meal Preps: caption, whole batch, typed in, link only, chips (1 and ½), Undo, coach (log, ask, add), the shelf rules, sharing with Jacquie, screenshot; the smoke test (WebKit iPhone 15 and Chromium)
node tests/redraw.test.js       # a save that changes nothing on screen does not redraw the page under a tap (WebKit iPhone 15 and Chromium)
node tests/chat-sheet.test.js   # the coach chat sheet over a live workout: closing it with a swipe or the × when the chat is long (WebKit iPhone 15 and Chromium)
node tests/v34.test.js     # version 34: empty days are rest days, going live on a saved day, unsaved changes, starting guesses, the Dec 1 restore, the coach and the live list, the planned workout, gap prompts, coach style, the recap
```

Version 34: a past day opens on its recap. `tests/helpers.js` taps Edit for the suites written before it, so they reach the editor as before; `window.__keepRecap` keeps the recap for the suites that check it.
