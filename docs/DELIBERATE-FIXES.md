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

## Coach tab (asked for by Tyson)

| # | Bug in Version 40 | Rule after the fix | Steps that differ | Status |
|---|---|---|---|---|
| C1 | The Me / Team switch scrolls away with the messages: in a long chat it can only be reached by scrolling all the way up. | The Me / Team switch stays pinned in the compact Coach header (under the title bar, above the "Today" bar) at any scroll position, each button at least 44 pt. A left or right swipe on the chat area also switches, without taking a sideways scroll inside a message or the system back-swipe from the screen edge. Each chat keeps its own scroll position when you switch away and back, and opens at the newest message the first time. | 12-coach-chat, the Me / Team steps (`EXPECT_SEG_PINNED`); every Coach tab screenshot (the header) | found |

## Under review (may be intended)

- Team week rows on Compete: the chip wraps under the name and no progress bar shows (14-compete `team-week`).
- Tab bar labels disappear on Compete after scrolling (icons only).
- Sideways swipe on a day: finger moving left goes to the day before.
