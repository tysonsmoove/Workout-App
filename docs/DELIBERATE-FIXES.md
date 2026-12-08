# Deliberate fixes

The rebuild must match Version 40 exactly: same screens, same text, same database writes. Bug fixes are the one
exception. Every place where the rebuild is meant to differ from Version 40 is listed here, with the recorded steps
(flow and step label in `tests/lab/flows/`) where the recordings differ on purpose. `tests/lab/parity-allow.json`
carries the same list for the comparer. Anything that differs and is not listed here is a regression.

Bugs are fixed in the rebuild only, never in Version 40.

Status: `found` (in Version 40, not yet fixed), `fixed` (in the rebuild, steps listed).

## Live workout (Tyson's six, all to be fixed)

| # | Bug in Version 40 | Rule after the fix | Steps that differ | Status |
|---|---|---|---|---|
| L1 | The coach tip bubble sits on top of the toast in live mode: after a swap, "Swapped to… Undo" cannot be tapped until the tip is dismissed. The finish tip covers the "Finish line" title and the Sets row. | A tip never covers a toast's Undo or a title. | 07-live-full `swapped-undo-under-the-tip`, finish steps | found |
| L2 | A tip about one exercise stays up (about 8 s) after moving to the next exercise. | A tip disappears the moment its exercise changes. | 07-live-full, the step after the swap | found |
| L3 | The finish tip says "Next: Full Body A"; Train after saving says "Next: Full Body B". | "Next" on the finish tip is the same as Train's. | 07-live-full finish steps | found |
| L4 | Minutes disagree: the day row says "0 min", the saved session has `liveMin: 6`, the recap says "7 min" (the warm-up). | **One source of truth (Tyson's decision):** the workout's actual elapsed time from the live timer, start to finish, with paused or minimized time counted the way the timer shows it, saved once on the session. The day row, the recap, the finish screen, History and scoring all read that saved value; nothing recomputes it. For a manual log with no timer, the minutes typed are the source. A session saved before the fix keeps being read the way Version 40 reads it, so no past week's score moves. | 07-live-full `train-saved-day`, next-morning recap | found |
| L5 | Warm-up minutes set with the stepper are lost on reload until Log Warm-Up is tapped. | Stepper warm-up minutes survive a reload. | 08-live-interrupts reload on warm-up | found |
| L6 | Leaving the page (`pagehide`) writes `wm.live: false` and `rest: null` into the draft; WebKit delivers that write on reload, Chromium drops it. | Leaving the page writes the same thing in WebKit and Chromium. | 08-live-interrupts reload steps (writes) | found |
| L7 | Resume depends on the order of two events when the page goes away. `pagehide` writes `wm.live: false` into the draft (`wmKeep`), `visibilitychange` (hidden) writes `live: true` again (`restStore`). After a reload the workout returns as the pill only if the last one written was `live: true`; if the page was hidden first and unloaded later, the draft ends `live: false` and only a "Resume Workout" offer shows on Today. | After any reload or time away, a live workout always comes back the same way: as the pill, with Resume. Whether a workout is live does not depend on which event came last. | 18-live-resume `live-reloaded-after-away` (`EXPECT_PILL_ALWAYS`) | found |
| L8 | A timed session (track walk, cardio, guided) left with "Keep it and leave" is stored only on the phone (`ml.wm`). When iOS reloads the page with the phone's storage gone, the session and its laps and time are lost: no Resume offer. A lift survives, because its draft is also kept in the account. | A timed session in progress is kept in the account's private drafts as well, and comes back after a reload with the phone's storage gone. The new field is additive; older versions ignore it. | 18-live-resume `wiped-no-resume-offered` | found |
| L10 | Under load, a swap during a live lift did not finish in time once: `v26b` section W, "W ran to the end: Timeout 4000ms exceeded", with the live screen up. Not flaky by rule (live workout): a timing bug. | A swap in a live workout completes whatever else the phone is doing; `v26b` passes under load every time. | none (suite `v26b` W) | seen once, to reproduce in the rebuild |

## Elsewhere (found by the lab; Tyson: fix all six)

| # | Bug in Version 40 | Rule after the fix | Steps that differ | Status |
|---|---|---|---|---|
| E1 | History day page: the "History" back button is dead after any tab switch (the title bar takes the tap). | The back button works. | 03-train-nav `history-day-back-button-tapped` | found |
| E2 | History rest-day page has no header or Back button; its first line runs under the avatar. | Same header and Back as any History day. | 03-train-nav `history-rest-day` | found |
| E3 | The Monday "Last week: provisional…" toast lies over the result pop-up's button for about 5 s. | A toast never covers a pop-up's button. | 17-midnight-week boot steps | found |
| E4 | A page opened less than a minute before midnight does not notice the new day until redrawn or brought back to the front. | The day rolls over at midnight whenever the page is open. | 17-midnight-week part (a) | found |
| E5 | Me jumps to the top on Save Passcode and on Ask Again on All Phones. | The page keeps its place. | 02-lock `recovery-code`, `ask-again-on-all-phones` | found |
| E6 | The lock screen is clipped (avatar cut off) while "Too many tries" shows. | The lock screen fits. | 02-lock `too-many-tries` | found |
| E7 | Me, "Set up the three reminders" open: the page becomes 508 px wide on a 393 px phone, in both engines. The long lines to copy do not wrap, and they push every card wider, so Me can be dragged sideways. (Found under standing bug rule: overlapping or cut-off layout.) | The page is never wider than the phone; a long line to copy scrolls inside its own box. | 15-me `reminder-steps`, `reminder-steps-end` | found |
| E8 | Coach and Me: the tab bar is sometimes in its small (scrolled) form and sometimes full size for the same screen and the same steps (class `mini` on `#tabs`). Which one shows depends on timing, in WebKit on Coach and in both engines on Me. | The tab bar's form follows one rule from where the chat is scrolled to; the same steps always give the same bar. | 15-me-looks `look-b-coach`, 20-week `mon-jacquie-coach-answered`, `thu-tyson-coach-answered`, 15-me-looks `tyson-keeps-his-look` (marked in `tests/lab/flaky.json` until fixed) | found |
| E9 | With a sheet open, putting the cursor in a text box sometimes scrolls the page behind the sheet (104 px in Meal Preps, WebKit), and the page stays there after the sheet closes. Whether it happens depends on timing. | The page behind a sheet does not move while the sheet is open; it is where it was when the sheet closes. | 11-meal-preps from `confirm-card-numbers-disagree` on (marked in `tests/lab/flaky.json` until fixed) | found |

## Coach tab (asked for by Tyson)

| # | Bug in Version 40 | Rule after the fix | Steps that differ | Status |
|---|---|---|---|---|
| C1 | The Me / Team switch scrolls away with the messages: in a long chat it can only be reached by scrolling all the way up. | The Me / Team switch stays pinned in the compact Coach header (under the title bar, above the "Today" bar) at any scroll position, each button at least 44 pt. A left or right swipe on the chat area also switches, without taking a sideways scroll inside a message or the system back-swipe from the screen edge. Each chat keeps its own scroll position when you switch away and back, and opens at the newest message the first time. | 12-coach-chat, the Me / Team steps (`EXPECT_SEG_PINNED`); every Coach tab screenshot (the header) | found |

## Coach tab, more (found by the lab; clear bugs under the standing rule)

| # | Bug in Version 40 | Rule after the fix | Steps that differ | Status |
|---|---|---|---|---|
| C2 | The tab bar shrinks to icons at random when a coach reply scrolls the chat (the app forgives only the first scroll event of a redraw). | A scroll the app makes itself never shrinks the tab bar. | 12-coach-chat, 13-coach-memory-push (`#tabs`, masked in the flows until fixed) | found |
| C3 | After the coach moves a body part, the Done card's undo list holds the same plan path twice. | Each document is in an undo list once. | 12-coach-chat, the move_body_part step (writes on Undo) | found |
| C4 | The Me / Team buttons are 32 px tall. | 44 pt (with C1). | 12-coach-chat | found |

## Me (found by the lab; clear bugs under the standing rule)

| # | Bug in Version 40 | Rule after the fix | Steps that differ | Status |
|---|---|---|---|---|
| M1 | Opening "Set up the three reminders" makes the page 508 px wide on a 393 px screen (a code block does not wrap); in WebKit the page pans sideways. | The page is never wider than the screen. | 15-me `reminder-steps`, `reminder-steps-end` | found |
| M2 | The backup says "Everything the app holds for both of you" but leaves out Meal Preps, coach chat, recaps and the Team chat. | The backup holds every document the app keeps in the shared account (added: `preps`, `profiles/<pid>/chat`, `profiles/<pid>/recaps`, `teamchat`). The other person's sleep and each person's private `data/users/<uid>/` stay out, and the card says so. | 15-me-backup (the JSON's `docs`; `#backupText` is masked) | found |
| M3 | The Dec 1 card reads "Now: 15 sets · 0 min" while its own text says the session "saved 1 minute". | The card's numbers agree with its text. | 15-me-backup s3 | found |

## Fuel (found by the lab; Tyson: fix all five)

| # | Bug in Version 40 | Rule after the fix | Steps that differ | Status |
|---|---|---|---|---|
| F1 | WebKit swallows the first tap on Add after a quantity is typed (`#foodAdd`, `#restAdd`): leaving the field rewrites the button under the finger and no tap lands. Chromium saves on the first tap. | The first tap saves, in both engines. | 09-fuel-basics `food-add-first-tap`; 10-fuel-snap-restaurants `own-place-dish-add-first-tap` | found |
| F2 | On a past day the protein chip says "counts today". | The chip names the day it counts for. | 09-fuel-basics `saved-meal-added-yesterday` | found |
| F3 | Customize line casing: "extra whopper Patty · No mayo · add american Cheese". | Each item keeps the restaurant's own capitalization, with the change word capitalized: "Extra Whopper patty · No mayo · Add American cheese". | 10-fuel-snap-restaurants `chain-item-customized` and the logged row | found |
| F4 | With Mayo set to None, a note says "Partial: Burger King gives no protein for Mayo, so that total leaves it out". | No note about an ingredient that was removed. | 10-fuel-snap-restaurants `chain-item-customized` | found |
| F5 | With a sheet open over a scrolled page, the top bar title ("Fuel") draws over body text. | The title bar never overlaps text. | 10-fuel-snap-restaurants steps 008, 009 | found |

## Workout Preview (found by the lab; clear bugs under the standing rule)

| # | Bug in Version 40 | Rule after the fix | Steps that differ | Status |
|---|---|---|---|---|
| P1 | "null" in the Why line after changing only sets: "Your plan for today: 4 × null @ 100 lb." | The line shows the reps the row shows. | 06-preview `a-sets-up`, `a-friday-sets-down` | found |
| P2 | After Sets +, the row says 4 × 8–12 @ 100 lb and the toast says "4 × 8–12 @ 105 lb". | The toast says what the row says. | 06-preview `a-sets-up` | found |
| P3 | Friday has two names: "Full Body B · about 45 min" on the week strip and plan sheet, "Full Body A · about 50 min" on the Next up card and the preview; an edit flips the strip to A, Undo back to B. | One name and one length for a day, everywhere. | 06-preview steps 31 to 36 | found |
| P4 | The minimized live pill draws on top of the open preview and covers part of the list. | The pill never covers a sheet's content. | 06-preview `a-preview-while-live` | found |
| P5 | After the person's own reorder the Train card still says "The workout the coach planned for Wednesday." | The card credits the coach only for a list the coach made. | 06-preview `c-move-down` | found |

## Live workout, more (clear bugs under the standing rule)

| # | Bug in Version 40 | Rule after the fix | Steps that differ | Status |
|---|---|---|---|---|
| L9 | The water toast is still showing over the restored live screen when the pill is tapped within 2.2 s. | A toast from the page does not cover the live workout. | 08-live-interrupts restore step | found |

## Train: lift sheet, activities, Health (found by the lab; clear bugs under the standing rule)

| # | Bug in Version 40 | Rule after the fix | Steps that differ | Status |
|---|---|---|---|---|
| T1 | In the lift sheet's rest bar, "+15 s" and "×" do nothing on a touch in WebKit: the tap gives touchstart and touchend but no click (`preventDefault` on pointerdown inside `#rest`). Chromium works. To be confirmed on a real iPhone; the fix makes the buttons act on the touch itself, so it holds either way. | Both buttons work on the first tap, in both engines. | 04-lift-log step 13 | found |
| T2 | WebKit swallows the first tap on "Log N min" (`cilog`) when it comes straight from the minutes or laps field: leaving the field rewrites the button under the finger. `#actLog` has the same rewrite. Same cause as F1. | The first tap logs, in both engines. | 05-activities-rest step 13 | found |
| T3 | Pasting the same Apple Health text a second time toasts "Imported for today: activity totals." and rewrites the day's document. | A paste that changes nothing says "Nothing new to import" and writes nothing. | 05-activities-rest, the second-paste step (one write fewer) | found |
| T4 | After today's Full Body A is saved, yesterday's day line still says "Full Body A is next." | "Next" names the next workout not yet done. | 04-lift-log, yesterday's recap steps | found |
| T5 | A toast covers the lift sheet's head (title and Go Live) while it shows. | A toast never covers a sheet's title or its buttons. | 04-lift-log step 24 | found |
| T6 | On a past day the "Today" pill overlaps "Add to Tue Dec 8". | The pill never overlaps a button. | 04-lift-log step 48 | found |

## Meal Preps (found by the lab; clear bugs under the standing rule)

| # | Bug in Version 40 | Rule after the fix | Steps that differ | Status |
|---|---|---|---|---|
| MP1 | With the Meal Preps sheet open, a serving the other person logs from a shared batch does not show: the sheet still says "9 of 10 left" until it is closed, while the Fuel chips say 8. | An open sheet shows the same count as the chips, as soon as the other phone's log arrives. | 11-meal-preps `tyson-open-sheet-after-jacquie-logged` | found |
| MP2 | A logged prep line changed to amount 2 shows 1,200 cal but still says "1 serving". | The line's label follows its amount. | 11-meal-preps `logged-line-updated` | found |
| MP3 | A bad recipe link leaves Save disabled with no reason shown: the message "That link doesn't look right" exists but can never appear on the card. | The card says why Save is off. | 11-meal-preps, the bad-link step | found |
| MP4 | The prep toast covers the prep chips, and the coach tip sits over the "Fuel" title (the same fault as L1). | A toast or tip never covers a title or the control just used. | 11-meal-preps step 39 | found |

## Taps that move the page (found by the tap auditor; clear bugs under the standing rule)

The auditor taps every control the flows reach (1,315 taps in WebKit on Version 40) and checks that a tap which
stays on the screen leaves every scroll position where it was. These do not. All are fixed by Phase 3 (a tap updates
the screen in place); the auditor is the check, in both engines.

| # | Tap | What Version 40 does | Step |
|---|---|---|---|
| S1 | Save Passcode (Me > Passcode sheet) | The page behind jumps about 3,170 px, to the top of Me. | 02-lock `hint-empty` |
| S2 | Ask Again on All Phones (Me) | The page jumps about 3,300 px, to the top of Me. | 02-lock `passcode-on-toast` |
| S3 | Restore Dec 1 (Train, the Dec 1 card) | The page jumps 226 px. | 15-me-backup `dec1-card` |
| S4 | "Session options" (lift sheet) | Opening it moves the sheet's list 87 px. | 04-lift-log `lift-sheet-open` |
| S5 | "Past preps" (Meal Preps sheet) | Opening it moves the sheet 278 px. | 11-meal-preps `preps-sheet` |
| S6 | "Set up the shortcut, once per iPhone" (Health import) | Opening it moves the sheet 66 px. | 15-me `health-import-sheet` |
| S7 | A menu group in a restaurant (Fuel) | Opening it moves the sheet 4 px. | 10-fuel-snap-restaurants `chain-menu` |
| S8 | Any of 646 taps | The tapped control is thrown away and drawn again (a whole-screen redraw). Nothing visible on its own, but it is what loses a scroll position, the keyboard and the pressed look. | every flow |
| S9 | "Delete this food" right after saving a food | The "saved" toast sits on top of the button for a few seconds: the tap lands on the toast. | 10-fuel-snap-restaurants `snap-label-food-saved` |

## The standing rule (Tyson, Dec 4)

Anything that is clearly a bug goes straight on this list and gets fixed, without asking: a tap that does nothing,
wrong or contradictory numbers or labels, text overlapping, a note that contradicts what was chosen, broken casing,
something that differs between WebKit and Chromium. Only real judgment calls go to Tyson, batched into one list per
phase report: changing how something is supposed to work, removing something, or a trade-off between two reasonable
options.

## Decided by Tyson (Dec 4)

| # | Version 40 | Decision | When | Steps that differ | Status |
|---|---|---|---|---|---|
| D1 | Removing the one chest exercise retitles the day "Full Body A · no legs and chest". | A day is titled "no X" only when the person asked for no X. Removing a single exercise does not retitle the day. | Part A | 06-preview `a-removed` | found |
| D2 | Nothing is pinned in the preview sheet: title, × and Start scroll with the list. | Pin the preview's title bar and Start. | Part B | 06-preview, every preview step | planned |
| D3 | Team week rows wrap the chip under the name and show no progress bar. | Fix in the Compete redesign. | Part B | 14-compete `team-week`, `team-week-jacquie-locked-in` | planned |
| D4 | A sideways swipe on a day with the finger moving left goes to the day before. | The iPhone convention: finger moves left = next day. The same direction everywhere the app swipes between days. | Part A | 03-train-nav, the day-swipe step (the flow's expected day changes) | found |
| D5 | A first open on a phone with history shows four pop-ups in a row (two badges, two final weeks). | One welcome-back card that combines what those pop-ups say, most important first, each part dismissible. With a flow step. | Part B | every flow's boot steps on a seeded account | planned |

## Added by Tyson's review (Dec 7)

| # | In Version 40 | Rule after the change | Phase | Lab | Status |
|---|---|---|---|---|---|
| Q1 | There is no offline queue. `put` and `write` in `src/00-core.js` put the old value back and toast "Could not save. Check your connection and try again." on any failure, so food and quick logs made at the gym on a weak signal vanish. | A save that fails for a network reason stays on the phone, shows "Saved on this phone, will sync", and is sent again when the connection is back, in order, per document. Only a real refusal (`not_granted`, `revoked`, an invalid document) rolls the entry back. A queued save survives a reload and a kill. A change from the other phone that arrives while a save is queued is not lost to it without the tolerant merge the document already has. | 2 | New week-flow day: the network is down for a whole workout and a meal, then back; every set, the finished workout and the meal are on the other phone afterwards, nothing twice. Also: a refusal during the outage still rolls back. | planned |
| Q2 | On load the app subscribes to every collection for both people (sessions, food, health, week goals, meals, plans, notes, sleep, chat, recaps and the shared ones) and every snapshot calls a full `render()`: one render per collection, twice with a cache. | The same data and the same subscriptions; one render when the first load has settled, then one render per change that arrives (changes in the same tick share a render). Nothing on screen differs. | 2 and 5 | Tripwire: no more than one full render between boot and ready; startup time before and after in the Phase 5 report. | planned |

## Decided by Tyson (Dec 7)

| # | In Version 40 | Rule after the change | Phase | Lab | Status |
|---|---|---|---|---|---|
| C5 | The `change_setting` tool result says "A card with a button button is shown". | "A card with a button is shown". Approved change to coach text. | Part A | coach flow: the tool result text in the recorded prompt | planned |
| C6 | The coach prompt says "Coach style Jacquie picked (Me > Coach): Gentle" when she never picked one. | When the style is only the default the prompt says "Coach style: Gentle (default)"; a picked style reads as before. Approved change to coach text. | Part A | coach flows: recorded prompt for a profile with no picked style | planned |
| C7 | Sunday's hello says "Today: Express Full Body A". | The hello names the same day and workout as Train, from the same source. Where they disagree in Version 40 it is a bug, and the hello is the one that changes. | Part A | a step on every weekday of the week flow: hello and Train agree | to check per weekday |
| F6 | Changing a logged prep line from 1 serving to 2, or removing the line later, does not move the batch's "left" count. | The shelf follows the log: editing to 2 takes one more, Remove puts it back. | Part A | 11-meal-preps: edit and remove steps check "left" | planned |

### Real privacy: Option A (its own small release after Part A is promoted, before Part B)

- Coach chat, sleep, day recaps and the Sunday coach note move to each person's private storage
  (`data/users/<id>/`). Food, sessions, health and week goals stay shared.
- Part A: the Phase 2 store supports private paths, but privacy is not switched on. Part A still matches the reference.
- The release has its own lab steps.
- The new version reads both places during the switch.
- Each phone copies only its own person's chats into that person's private storage, and checks the count matches
  before anything is removed.
- The shared copies are deleted only after both phones have run the new version for 7 days. This is the one approved
  exception to "never delete a database path", and it covers only these copies.
- The backup export includes the person's own private data when it is run on their phone, so a change of Claude
  account does not lose it.

### Data into staging

- A backup from the real app is restored into staging, after M2 (the backup holds every shared document).
- The app has no restore of its own and gets none in Part A: the backup file is loaded into the staging database from
  outside the app.
- Private per-person data stays out of staging. The two-minute checklist says so.

## Lab notes (not app bugs until seen on a real iPhone)

- Playwright's WebKit drops the click of a touch on an element whose `pointerdown` calls `preventDefault`
  (the chat's Send button, the rest bar's "+15 s" and "×": T1). Safari on a phone still clicks. It also drops a
  button tap made while a text field has focus (Update in the food line sheet, Send in the chat): the flows tap a
  neutral element first. The rebuild makes
  these buttons act without depending on that, and the two-minute iPhone checklist includes both.
- v16 "resuming keeps the laps and the time", run alone on a quiet machine (load about 1): Version 40 passed 3 of 3
  and the folded build passed 3 of 3 (163 checks each). The one failure seen earlier was on a machine at load 11.
  The same case is a permanent check in both engines: flow 18-live-resume.

## Later: Part C (after Part B ships; Tyson, Dec 7)

Not part of this job's Part A or B; listed so the plan is in one place.

- A Progress page: weight over time per machine, PRs, estimated strength, body weight, weekly calories and protein,
  with real charts. Today the only trends are inside the coach check-in.
- The weekly program review on Fable.
- Healthplex machine memory: seat and pin settings per machine.

## Version 41 (Tyson, Dec 7)

Version 41 (coach plan title and prescription, Start Workout, food dates and a move entry, swipe and name fixes) comes
from a separate builder session on `claude/morning-laps`. When Tyson says it is pushed: merge it into the rebuild
branch, run `tools/rebuild/run.js` on it again, record every flow again from it, and make it the parity reference.
Until then the fold and regroup stay off the branch.

## Version 42 (Tyson, Dec 8)

Version 42 will add the rest pill default and the machine photo beside the how-to in live mode. Both stay in Part B:
the redesign keeps them, and its live-mode layouts are drawn with the photo beside the how-to and the rest pill in
its default form.
