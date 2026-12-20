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
| T2 | WebKit swallows the first tap on "Log N min" (`cilog`) when it comes straight from the minutes or laps field: leaving the field rewrites the button under the finger. `#actLog` has the same rewrite. Same cause as F1. | The first tap logs, in both engines. | 05-activities-rest step 13 | fixed in Version 42 (V42-5) |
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

The auditor taps every control the flows reach (on Version 40, Dec 19: 1,563 taps in each engine with all the flows
together, and about 4,800 in each engine one flow at a time) and checks that a tap which stays on the screen leaves
every scroll position where it was, is not covered by something else and does not move. These do not. All but S15 are
fixed by Phase 3 (a tap updates the screen in place); the auditor is the check, in both engines. S15 is meant (Version
33): it stays in the baseline until Tyson decides whether the check should leave the small tab bar's opening alone.
Since Version 42 (Tyson, Dec 19) a scroll that keeps the tapped control where it was on the screen is not a finding
(content came or went above it, and the screen scrolled by as much: Log Set under the rest pill), and a tapped control
that moves on the screen without any scroll is one (`moved`). The baseline (`tests/lab/audit-baseline.json`) was made
again from Version 40 with that check, Dec 19, from audits of all the flows together and of one flow at a time: the
flows share the taps, so a control is tapped by whichever flow reaches it first, and one run can miss what Version 40
does on another flow's screen. A count is the most seen in any one of those audits. Version 43 uses the same
baseline less its 126 entries for the controls Version 43 removed (the Fuel tab and its sheets, the nutrition targets
form: `tests/lab/retired/baseline-v43.txt`). S8 there counts 788 in WebKit and 785 in Chromium, not counting
Version 42's four.

| # | Tap | What Version 40 does | Step |
|---|---|---|---|
| S1 | Save Passcode (Me > Passcode sheet) | The page behind jumps about 3,170 px, to the top of Me. | 02-lock `hint-empty` |
| S2 | Ask Again on All Phones (Me) | The page jumps about 3,300 px, to the top of Me. | 02-lock `passcode-on-toast` |
| S3 | Restore Dec 1 (Train, the Dec 1 card) | The page jumps 226 px. | 15-me-backup `dec1-card` |
| S4 | "Session options" (lift sheet) | Opening it moves the sheet's list 87 px. | 04-lift-log `lift-sheet-open` |
| S5 | "Past preps" (Meal Preps sheet) | Opening it moves the sheet 278 px. | 11-meal-preps `preps-sheet` |
| S6 | "Set up the shortcut, once per iPhone" (Health import) | Closing the steps again (the second tap) moves the sheet 66 px: the sheet gets shorter and its scroll is cut back. | 05-activities-rest `health-paste-box` |
| S7 | A menu group in a restaurant (Fuel) | Opening it moves the sheet 4 px. | 10-fuel-snap-restaurants `chain-menu` |
| S8 | About 760 taps in one audit of all the flows together; the Dec 19 baseline counts 1,021 in WebKit and 1,018 in Chromium, not counting Version 42's four or Version 43's (the new Stair stepper option, check-in and cardio log sheet; Me > Plan > Pick-your-own reached by one more flow) | The tapped control is thrown away and drawn again (a whole-screen redraw). Nothing visible on its own, but it is what loses a scroll position, the keyboard and the pressed look. | every flow |
| S9 | "Delete this food" right after saving a food | The "saved" toast sits on top of the button for a few seconds: the tap lands on the toast. | 10-fuel-snap-restaurants `snap-label-food-saved` |
| S10 | "Total volume (weight × reps)" on the finish screen (live workout) | The finish screen is centred top to bottom: opening the breakdown under the button moves the button up 58 px. Found by the Dec 19 check (`moved`). | 08-live-interrupts `ended-early-saved` |
| S11 | "Set up the shortcut, once per iPhone" (Health import sheet) | The sheet grows up from the bottom of the screen: opening the steps moves the line up 225 px. Found by the Dec 19 check (`moved`); S6 is the second tap on the same line, which closes the steps again. | 05-activities-rest `health-paste-box` |
| S12 | "History" (the back button on a day in History) | The button sits under the top bar: the tap lands on the bar (the same fault as E1). In the baseline since Dec 8 without a line here. | 03-train-nav `history-day`, 12-coach-chat `open-history-day` |
| S13 | "Add that night's sleep" (Train) while the workout is down to its pill | The workout pill sits on top of the line: the tap lands on the pill. Found by an audit of one flow at a time (Dec 19). | 08-live-interrupts `reloaded-on-the-warm-up` |
| S14 | "Edit" on the recap card, and "👏 Cheered · take back" (Jacquie's Train), just after a message | The message sits on top of the button for a few seconds: the tap lands on the message (as S9). Found by audits of one flow at a time (Dec 19). | 15-me-backup `dec1-card`, 16-jacquie-day `train` |
| S15 | The tab in the small tab bar beside the workout pill (Fuel) | A tap opens the full tab bar, as meant since Version 33, so the tab moves 72 px sideways to its place in the bar. Meant, not a fault: listed because the Dec 19 check counts it (`moved`), and not fixed by Phase 3 unless Tyson says so. Found by an audit of one flow at a time (Dec 19). | 08-live-interrupts `fuel-with-the-pill` |
| S16 | The Classic and Soft looks (Me), in Chromium only | The page moves 4 to 32 px when the look changes; in WebKit it stays where it was (a difference between the engines). Tyson's Me since Dec 8 without a line here; Jacquie's Soft found by an audit of one flow at a time (Dec 19). | 02-lock `me-passcode-off`, 15-me-looks `look-card`, 16-jacquie-day `me-peony` |

## Version 42 (found by the lab; clear bugs under the standing rule)

| # | Tap | What Version 42 did before the fix | Fixed |
|---|---|---|---|
| V42-1 | −15, +15 or × on the rest pill right after a swap | In the live workout every message sits under the top strip, where the pill is. After a swap, "Swapped to …  Undo" stays for 10 seconds, so a set logged in that time put the pill under the message: the text overlapped and a tap on −15, +15 or × landed on the message and did nothing. | The message sits under the pill while the pill shows (`src/style.css`). `tests/v42.test.js` part T: a real swap, then Log Set, in both engines. Found by the tap auditor (06-preview `a-live-first-screen`). |
| V42-2 | Log Set in the live workout with the small pill on | Every Log Set, the pill running out, −15 and Skip on the pill drew the whole lift screen again: Log Set, the set circles and the steppers were thrown away and drawn new (S8; the tap check counted Log Set as new in Version 42), and the screen jumped back to its top, so whatever was under the finger moved. A tap landing while the screen was drawn again could be lost, and Log Set is tapped every set at the gym. Tyson, Dec 18: fix it now. | Those draws change the same lift screen in place (wmMorph): Log Set, the set circles and the steppers stay the same buttons, and Log Set stays where it is on the screen: when the pill comes in above it, goes, or changes size, the screen scrolls by as much (it first kept the scroll, so the pill coming in moved Log Set down 50 px, sometimes behind the buttons at the bottom; found by the lab review); while the pill counts down only its time changes. The pill stays at the top of the lift screen while it is scrolled down to Log Set, so its time, −15, +15, × and Go stay in view; it sits on a square band of the screen's own color, so what scrolls under it is hidden rather than showing around it (the band first had round ends, and bits of the line under it showed at the corners). When the green Go turns into "Rest done … ago" (a few px shorter) or that goes after 15 minutes, Log Set stays where it is too (they were changed by the clock, outside the redraw, and moved Log Set 5 and 35 px; found making V42-7). Tyson, Dec 19: the screen scrolling so that Log Set stays under the finger is right, and the tap check now says so (a scroll that keeps the tapped control in place is not a finding). A photo that cannot be loaded still says so after the screen changes in place. A rest screen brought back after a reload is named the rest screen it is, so the lift screen after Start Now is drawn new. Every other draw (another exercise, another view, Taken, How to, coming back from another app, Version 37) is still drawn new, as before. Tyson, Dec 18: Log Set fixed now; the four settings switches stay in the tap-check baseline (S8). `tests/v42.test.js` parts K and F, flows 07 and 18. |
| V42-6 | The weight and reps steppers after "How to", with the pill on | "How to" opens its card below the logging controls and moves the screen up so the controls sit at the top. With the pill stuck to the top (V42-2), that put the WEIGHT and REPS labels and the top of the − and + buttons behind the pill. Found by the lab review (07-live-full `how-to-open`). | The screen moves up only far enough that the controls sit just under the pill and its band (`src/65-workout.js` wmHowReveal). `tests/v42.test.js` part H, in both engines; it fails without the fix. |
| V42-7 | Scrolled down to Log Set after a rest | "Rest done … ago" stuck to the top for up to 15 minutes after each rest, like the running pill, and hid "LIFT 1 OF 7" and the lift's name while the screen was scrolled down to Log Set. Found by the lab review; Tyson, Dec 19: only the running pill and the green Go stick. | "Rest done … ago" stays in its place above the figure and scrolls away with the screen (`src/style.css` `#wmRestChip.done:not(.go)`); the running pill and the 5-second Go still stick to the top. "How to" with "Rest done … ago" puts the weight and reps controls at the top, leaving no room for a pill that is not stuck there (wmHowReveal). `tests/v42.test.js` part G, in both engines; it fails without the change. |
| V42-3 | Start Workout on the Workout Preview sheet | Every save redraws the page, and the page redrew the open preview sheet with it. After a fresh start the app locks past weeks one at a time, about once a second, so Start Workout was replaced about once a second and a tap could land on a button that had just been thrown away (the v39 suite and the standing smoke test failed this way about 1 run in 3 under load). | The sheet is drawn again only when what it shows changed (Tyson, Dec 18). `tests/v42.test.js` part V, v39 K and R. |
| V42-4 | −15, +15 or × on the rest pill while a coach tip shows | In the live workout a coach tip ("New best on Barbell back squat …") sat right under the top strip, on top of the pill: the text overlapped, and a tap on −15, +15 or × landed on the tip, which opened the coach chat instead of changing the rest. | The tip sits under the pill while the pill shows, and moves when the pill comes or goes (`src/84-tips.js`). `tests/v42.test.js` part K (the tip, in both engines). Found by the tap auditor (18-live-resume). |
| V42-5 | Log on the cardio sheet (Add > Cardio) or an activity's sheet, right after typing the minutes | Leaving the minutes field by tapping Log fires "change" during that tap, and the sheet wrote Log's text again then (even the same text). WebKit dropped the tap: nothing was saved and the sheet stayed open until Log was tapped a second time. Chromium kept the tap, so the two engines differed. Found again while adding the stair stepper (v43 suite); it is T2 on the rebuild's list, fixed here as a clear bug. | Log's text (and the sleep sheet's total) is written only when the words change (`src/62-ui-checkin.js`, `src/90-main.js`, `src/68-sleep.js`). `tests/v42.test.js` part L: one real tap after typing, in both engines; it fails in WebKit without the fix. |

## Version 43: workout only (asked for by Tyson, Dec 15)

The Fuel tab, food logging, water, nutrition targets and the coach's food side are gone. That retires F1-F5, MP1-MP4
and S9 with the screens they were on (flows 09, 10 and 11 are retired: `tests/lab/retired/`). The old food documents
stay in the database untouched; Version 43 reads them only for the backup and, until the publish week is final, that
week's scoring.

| # | What Version 43 does | Rule | Steps that differ | Status |
|---|---|---|---|---|
| M2 | The backup now includes `preps` (Meal Preps were never in a backup). Old food, saved meals, shared foods and restaurants are read once, when Me > Backup asks for them. | Everything the app ever kept in the shared account is in the backup. Chat, recaps and the Team chat are still left out (the rebuild's fix). | 15-me-backup (the JSON's `docs`) | partly fixed in Version 43 |
| V43-1 | Coach Done cards from before Version 43 that logged food, a prep serving or a food document. | Those items say "Stays as logged" and have no Undo, because Version 43 never writes a food path. A card with only those items shows no Undo; on a mixed card the toast says "Undone, except what stays as logged." | 12-coach-chat (old cards) | fixed |
| V43-2 | A held meal-prep card from before Version 43 (`xprep`). | Plain text, no "Do it": the action no longer exists. | none recorded | fixed |
| V43-3 | Copy backup while the old logs could not all be read. | Copy, the backup sheet and the size line all say the backup is partial, the same as the file download. | none recorded | fixed |
| V43-4 | Compete in the week Version 43 is published. | That week keeps the rules it started with (Move 50, Bonus 15, the rest under "Earlier rules"), and its Move line uses those numbers, not the new 77. The new rule shows as "Starts Mon Dec 21". | 14-compete fair rules | fixed |
| V43-5 | Closing the publish week. | The week becomes final only from food days the account itself answered on or after the close day, never from this phone's cache. | none recorded | fixed |
| V43-6 | Compete > How scoring stays fair in a week two or more before the new rules start (the lab's Dec 9). | Each person's Move line under "Move, 77 points." showed only this week's 30 + 20 or 50, because the new rule was shown only when next Monday already used it. The line now always ends with the new rule and "Starts Mon Dec 21"; a goal change made that week still shows first, from next Monday, under the rules then in force. | 14-compete 032 | fixed |
| V43-7 | A stair stepper as a workout (asked for by Tyson, Dec 18; the Healthplex has one). | `stairstep`, "Stair stepper, easy": Easy cardio, 10 min, gentle, loads knees, hips and ankles (so "Go easy" shows for anyone protecting them), the stairs icon. It is in every cardio list after the elliptical: Add > Cardio (Log It and Start Live, both people, at the Healthplex and elsewhere), the tired-day cardio a lifting profile picks, and the Cardio tile's line. The coach's Healthplex line names stair steppers, and its activity list (which comes from the menu) has the new key, so it can log one. An entry saves its name, minutes and `mv` like every activity, so an older phone shows it by name. | Add > Cardio lists and the Cardio tile wherever the lab opens them; the full menu | added |
| V43-8 | A coach tip read by VoiceOver (found by the Version 42 lab review; a clear bug under the standing rule). | The tip's label added ". Tap to open the chat." to text that already ends in a period, so it read "…this week.. Tap to open the chat.". The period is added only when the tip's text has none (`src/84-tips.js`). `tests/v43.test.js` part V. | every step with a coach tip (markup only) | fixed |
| V43-9 | The tab bar below the bottom of the screen (Version 42 live, Tyson's iPhone in the Claude app, Train > Log, Sat Dec 19 2:21 pm: only its top edge showed behind the home indicator and it could not be tapped). | Cause: the bar is lifted by how far the frame's bottom is below what shows, measured by an observer on a full-frame sentinel, which speaks only when the share of the frame on screen crosses a step. When the host moves a frame taller than the screen without that share changing (it slides), no event reaches the frame, so the old measure stayed and the bar sat off the screen; the once-a-second guard compared the bar with that same old measure and found nothing wrong. No dock or scroll code changed from Version 40 to 42, and the Version 41/42 page changes (the plain-day row and the rest) only change what is inside the page. Fix (`src/64-dock.js`): the guard asks the sentinel again every quarter second (a fresh answer each time), and a second observer watches the bar itself, so any clipping of it asks again at once. A cut made by the app outside the web page cannot be seen from the page; Me > Tab bar position > Top stays the way out. `tests/v43.test.js` part B (WebKit and Chromium, iPhone 15 size, under a 98 px header; Version 42 fails 18 of its checks). | none recorded (the lab's pages are not in a frame) | fixed |
| V43-10 | The tab bar shrinking on its own when a tab opens at its saved place down the page (found by the Version 43 lab: Chromium recorded 15-me-looks 048-tyson-keeps-his-look with a small bar once, WebKit never). | The app's own scroll (a tab's saved place, the newest chat message) is meant never to shrink the bar, but only a scroll event within 150 ms of it counted as the app's; a phone still busy drawing a long tab (or the lab's clock jump) took longer, so the bar shrank. Now the next scroll event that lands where the app put the page counts too, however late (`src/63-nav.js` barHush); a scroll by hand still shrinks it. `tests/v43.test.js` part M (Version 42 fails it in both engines). | none recorded (the lab's recordings show the full bar there) | fixed |
| V43-11 | The live workout pill in Top mode (found by the review of V43-9). | Top (Me > Tab bar position) is the way out when the bottom bar misbehaves, but in Top mode the pill was placed 16 px above the frame's bottom without the lift every other bottom item uses, so under the viewer's header it sat below the screen and could not be tapped. It is lifted like the rest now (`src/style.css`, `.tabtop #wmPill` and `.tabtop .wmpill`). `tests/v43.test.js` part B. | none recorded (the lab's pages are not in a frame, so the lift is 0) | fixed |
| V43-12 | The tab bar in Top mode once the page scrolls (found by the new check B). | Top puts the bar under the header (the v22 suite: "under the header ... covering nothing"), but it stuck 6 px from the top, and the header (48 px, sticky and drawn above it) covered it, so with the page scrolled its buttons could not be tapped. It sticks just below the header now (`src/style.css`, `.tabtop .tabbar`). The same layer had two more overlaps in Top mode: on a scrolled Coach tab the coach's pin (sticky at 48 px) sat on the bar, and a card scrolled to (12 px scroll padding) or a coach tip (placed under the header) landed under it. In Top mode the pin sticks below the bar (`.tabtop:not(.kbd) .cpin`), the scroll padding counts the bar (`html.tabtop:not(.kbd)`), a tap on the title goes to the chat's top below the bar (`coachTitleTap`, `src/79-coachtab.js`) and a tip sits under the bar (`tipTop`, `src/84-tips.js`). While typing the bar is not drawn (`.kbd .tabbar`), so then all three go back to the header alone. `tests/v43.test.js` part B (Version 42 fails it; the Coach steps fail on the pages before the pin fix and before the typing fix). | 15-me 022-tab-bar-top (already re-recorded for Version 43; the kind is listed) | fixed |
| V43-13 | A finger's tap on a button while typing could land on nothing (found by review; in Top mode the tap on the coach's pin did nothing). | Version 27 holds the layout while a finger is down, so a button tapped while typing stays under it until the click. That hold only worked for a mouse: a finger's tap sends its mouse events after the finger lifts (pointerup, then mousedown, where the field lets go, mouseup, click), so the bar came back and the page moved between mousedown and the click, and the click went to the page behind. Now a field let go of just after a finger lifted waits for that tap's click, or 400 ms if none comes (`src/64-dock.js`, focusout). The Send button keeps the keyboard, but this hold at first also caught Send's own redraw of the text box, after its click; fixed as V43-15. `tests/v43.test.js` part B, Top: a real tap on the pin's button while typing (the page before the fix fails it in both engines). | none | fixed |
| V43-14 | A coach's reply could vanish for a moment right after it showed (the lab's v28 suite failed on it; Version 42 has it too, less often). | A save shows on the phone at once and reaches the store a moment later. A snapshot sent for another save that landed first (the coach's memory notes) replaced the whole chat with the store's copy, which did not have the reply yet, so it went off the screen until its own save landed. Now the save layer remembers which documents this phone is still saving and what the latest save sent. A snapshot keeps this phone's copy of such a document until the store sends back that same copy; from then on every snapshot shows as it comes, so a change the other phone saves just after ours still shows. A copy held back is kept: if the store never sends the latest save back (it was refused, or the store's copy differs because the other phone's save merged in), the last copy the store sent shows when the saves finish, so the screen ends on what is stored and a later save builds on it (not when the store can no longer be reached: no newer copy is coming, so this phone's stays; `src/00-core.js`: `put`, `del`, `heldBack`, `dropUnsaved`, `replaceCol`, the document listener; copies are compared with `canon` from `src/50-fx.js`; a copy that cannot be compared is held until its save finishes). A refused save is put back by `write()` (and the removal in `removeRecord`) only when no later save of the same document is still on its way and no copy from the store was shown instead. Left for Fable, as in Version 42: when two saves of one document are both refused and the store sent nothing meanwhile, the phone shows the first one's value. Tyson chose this narrow fix in the save layer (Dec 19). `tests/v43.test.js` part D: the page before the fix fails it; a page without the refused-save guard fails its overlap check; a page that drops the held copy fails the two-saves-second-refused and store-copy-differs checks; a page whose `write()` puts its own old copy back over the store's, or that keeps that mark into the next save, fails the refused-save-while-the-other-phone-saved check. The put-back guard in `removeRecord` is the same as `write()`'s and has no check of its own (the test database never refuses a removal). v28 R and F passed 4 runs of 4 on the final page, 2 in each engine (5 of 8 runs failed before). | none | fixed |
| V43-15 | After sending to the coach with a finger, the reply did not scroll into view when it landed (the lab's Chromium caught it as a parity difference on 12-coach-chat 007; on the phone a finger's tap on Send does the same). | V43-13 holds the keyboard's layout when a text field lets go just after a finger lifted, until that tap's click lands. Send clears and redraws the text box while its own click runs, so the hold started after the click and waited 400 ms for one that never came. Meanwhile Send scrolled the chat to its end with the tab bar still hidden; when the bar came back the page grew, the reply then counted as not near the end and only lit the jump button. Now the hold starts only while a finger's tap still has its click to come (`src/64-dock.js`: `tapOpen`, set on the finger's pointerup and cleared by any click). `tests/v43.test.js` part B checks that the app letting go of the text box just after a finger tapped into it ends the keyboard's layout at once (the page before fails it in both engines); 12-coach-chat 007 scrolls to 431 in Chromium on 3 runs of 3 again, as in WebKit and before V43-13 (319 or 279 since). | none | fixed |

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

## Judgment calls for Tyson (next phase report)

- Coach wording. The rule is that the coach's prompts and tool texts stay as they are, so these two typos are not
  fixed without a yes: the change_setting tool result says "A card with a button button is shown"; the prompt says
  "Coach style Jacquie picked (Me > Coach): Gentle" when she never picked one (it is the default).
- Sunday's hello says "Today: Express Full Body A": to be checked against the program before calling it a bug.

- Meal Preps shelf count. Changing a logged prep line from 1 serving to 2, or removing the line later, does not move
  the batch's "left" count; only the toast's Undo (8 s) puts a serving back. Recommendation: the shelf follows the
  log (edit to 2 takes one more, Remove puts it back), because the count is otherwise wrong for both of you.

## Lab notes (not app bugs until seen on a real iPhone)

- Playwright's WebKit drops the click of a touch on an element whose `pointerdown` calls `preventDefault`
  (the chat's Send button, the rest bar's "+15 s" and "×": T1). Safari on a phone still clicks. It also drops a
  button tap made while a text field has focus (Update in the food line sheet, Send in the chat): the flows tap a
  neutral element first. The rebuild makes
  these buttons act without depending on that, and the two-minute iPhone checklist includes both.
- v16 "resuming keeps the laps and the time", run alone on a quiet machine (load about 1): Version 40 passed 3 of 3
  and the folded build passed 3 of 3 (163 checks each). The one failure seen earlier was on a machine at load 11.
  The same case is a permanent check in both engines: flow 18-live-resume.
