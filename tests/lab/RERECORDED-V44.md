# Steps Version 44 re-recorded on purpose

Steps and writes Version 44 changed on purpose (docs/DELIBERATE-FIXES.md, "Version 44"). Each listed step is compared with Version 44's own recording (made from ref); every other step with the layers before it (Versions 43, 42 and 41, then the Version 40 oracle). Kinds: what changed, and on how many steps per engine (a step can carry more than one).

| What changed | WebKit steps | Chromium steps |
|---|---|---|
| A muscle in the plural reads as one: "Calves are under their weekly sets", "Quads are ..., so they come early" (V44-12). The sentence is saved with the workout as the reason for the extra exercise | 18 | 18 |
| Live, a lift done for the first time starts at the top of its rep range, the number its card says to reach (12, not 8), and the reps, sets and total volume that follow from it (V44-13) | 28 | 28 |
| Live, a logged set opened again shows the weight it was done at (160 lb, not the last set's 152.5), so changing its reps keeps it, and the finish line, the volume, "Up from last time", the new best and the recap that follow from it (V44-15) | 10 | 10 |
| The coach opened during a lift suggests questions about the lift on screen (Coach upgrades) | 1 | 1 |
| The coach's "too many requests" note also names the usage limit (Coach upgrades) | 1 | 1 |
| What the coach is sent: a change that was undone is called undone, not applied (V44-9), and one line on what a weekday means in a plan (V44-6) | 27 | 27 |

## Steps

- **03-train-nav**, part 1 (both engines): 030-preview-open
- **06-preview**, part 1 (both engines): 032-a-friday-preview, 033-a-friday-edit-open, 035-a-friday-undone
- **06-preview**, part 2 (both engines): 003-b-preview-from-program, 004-b-preview-bottom, 005-b-edit-open, 007-b-remove-undone
- **07-live-full**, part 1 (both engines): 002-preview, 015-lift-2-rest-chip, 017-set-2-opened-to-change, 019-how-to-open, 020-figure-paused, 021-lift-2-lighter-10-reps, 022-lift-2-set-1-rest, 023-lift-2-set-3-after-full-rest, 026-come-back-to-it-next-lift, 027-swap-list, 030-swap-undone, 037-last-lift-the-extra-one, 038-not-feeling-this, 039-last-set-of-the-last-lift, 040-finish-line, 041-finish-volume-open, 042-finish-minutes-changed, 043-rate-row-1-right, 044-rate-row-3-too-hard, 045-rate-thumbs-and-row-2, 046-rate-row-3-cleared-last-row-right, 047-saved, 050-yesterday-recap
- **08-live-interrupts**, part 1 (both engines): 008-coach-with-the-pill, 014-skipped-ahead-after-away, 017-set-3-logged-after-reload, 019-back-after-plain-reload, 021-back-to-the-workout, 023-resumed-later, 024-ended-early-saved
- **12-coach-chat**, part 1 (both engines): 003-today-preview-sheet, 006-coach-is-typing, 008-chip-sore-check-in-done, 010-reply-get-day, 011-done-logged-walk, 015-done-planned-day-and-workout, 016-done-changed-today, 019-done-changed-today-sore-asks, 020-done-moved-body-part, 021-done-swapped-exercise, 022-open-card-start-workout, 023-done-check-in-and-pain-note, 025-open-cards-four-buttons, 028-apply-cards-settings, 031-done-cheer-sent, 032-reply-memory-updated, 033-ask-card-delete, 037-photo-sent-reply, 038-rate-limited, 039-ask-again-reply, 040-upstream-failed-trying-again, 041-upstream-retry-reply, 048-declined-chat-off
- **13-coach-memory-push**, part 1 (both engines): 003-wed-reply-memory-caught-up, 005-coach-knows-sheet, 006-memory-note-editing, 007-memory-note-edited, 008-memory-note-deleted, 009-memory-clear-all-asks, 010-wed-reply-remembered, 018-fri-sore-reply
- **13-coach-memory-push**, part 2 (both engines): 002-jacquie-wed-reply
- **16-jacquie-day**, part 1 (both engines): 043-coach-answered
- **18-live-resume**, part 2 (both engines): 007-set-3-logged-after-resume

## Writes

No write was added, removed or moved. What differs inside them: the reason saved with an extra exercise ("Calves are under their weekly sets"), the reps of a first-time lift, the weight of a set that was opened again, the workout's own name kept beside its title in the live draft ("name", an added field older versions do not read), and the memory note a pain note makes, now listed on the coach's card so its Undo takes it back too.

- WebKit, **06-preview**, world 1: #42, #43
- WebKit, **07-live-full**, world 1: #25, #26, #27, #28, #29, #30, #31, #32, #33, #34, #35, #36, #37, #38, #39, #40, #41, #42, #43, #44, #45, #46, #47
- WebKit, **07-live-full**, world 2: #25, #26
- WebKit, **08-live-interrupts**, world 1: #25, #26, #27, #28, #29, #30, #31, #32, #33, #34, #35, #36, #37, #38, #39, #40, #41, #42
- WebKit, **08-live-interrupts**, world 2: #25, #26, #27
- WebKit, **12-coach-chat**, world 1: #70
- WebKit, **18-live-resume**, world 2: #25, #26, #27, #28, #29, #30, #31
- WebKit, **18-live-resume**, world 3: #25, #26, #27, #28, #29, #30, #31, #32, #33
- Chromium, **06-preview**, world 1: #42, #43
- Chromium, **07-live-full**, world 1: #25, #26, #27, #28, #29, #30, #31, #32, #33, #34, #35, #36, #37, #38, #39, #40, #41, #42, #43, #44, #45, #46, #47
- Chromium, **07-live-full**, world 2: #25, #26
- Chromium, **08-live-interrupts**, world 1: #25, #26, #27, #28, #29, #30, #31, #32, #33, #34, #35, #36, #37, #38, #39
- Chromium, **08-live-interrupts**, world 2: #25, #26, #27
- Chromium, **12-coach-chat**, world 1: #70
- Chromium, **18-live-resume**, world 2: #25, #26, #27, #28, #29, #30, #31
- Chromium, **18-live-resume**, world 3: #25, #26, #27, #28, #29, #30, #31
