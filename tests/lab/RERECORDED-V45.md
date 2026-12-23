# Steps Version 45 re-recorded on purpose

Steps Version 45 changed on purpose: the new live workout look that Tyson approved, and what follows from it (docs/DELIBERATE-FIXES.md, "Version 45"). Each listed step is compared with Version 45's own recording (made from ref); every other step with the layers before it (the glass tab bar, Versions 44, 43, 42 and 41, then the Version 40 oracle). Kinds: what changed, and on how many steps per engine.

| What changed | WebKit steps | Chromium steps |
|---|---|---|
| Me, the Workout card: the rest timer starts on Full screen, its line says "Fills the screen, with the next set on it.", and the choice for after an exercise's last set starts on the full rest screen | 154 | 154 |
| The live lift screen: a large figure with the working muscles lit and the cues beside it, the lap strip with the workout's name, set boxes with last time's numbers, the plates for each side, Log Set kept in view, and one Change button for Taken, Swap, Not feeling this and Not at my gym | 36 | 36 |
| The rest screen: the clock on its oval, "How was that set?", the next set with a +5 lb button, green at zero until it is tapped | 14 | 14 |
| The Change sheet, in place of the lists that opened inside the lift screen and the coach's "Best swap" note | 5 | 5 |
| How to is a sheet over the live lift | 2 | 2 |
| The finish screen: one card with every set of each lift and how it compares with last time | 9 | 9 |
| The warm-up and the walks: a figure for walking, the lap strip, "Lap Done" | 11 | 11 |
| The exercise guide: cues start with a capital, and the figure is 3 px shorter | 3 | 3 |
| The Coach tab stays at the newest message when a reply lands, with the keyboard up, and when it closes (CS3; behind an open sheet too, where only the scroll position differs) | 26 | 8 |

## Steps

- **01-first-launch**, part 1 (both engines): 006-tab-me
- **02-lock**, part 1 (both engines): 001-me-passcode-off, 002-new-4-digit, 003-enter-it-again, 004-did-not-match, 005-hint-empty, 006-hint-gives-it-away, 007-recovery-code, 008-passcode-on-toast, 009-passcode-card-4-digit, 010-switched-to-jacquie, 011-switch-sheet, 012-maker-phone-not-asked, 013-forget-this-phone, 018-cancel-back-to-jacquie, 019-unlocked, 021-unlocked-and-remembered, 022-remembered-not-asked, 023-passcode-card-remembered, 024-ask-again-on-all-phones, 029-recovery-code-accepted-new-passcode, 030-recovery-code-second, 031-change-enter-current, 032-change-old-code-refused, 033-change-use-recovery-code, 034-change-new-code, 035-recovery-code-after-change, 036-new-custom, 037-custom-too-short, 038-custom-enter-again, 039-recovery-code-custom, 040-passcode-card-custom, 043-custom-unlocked, 044-turn-off-enter-current, 045-passcode-off, 046-new-6-digit, 047-recovery-code-6-digit, 048-passcode-card-6-digit, 049-reset-banner-on-me, 051-reset-banner-tapped
- **03-train-nav**, part 1 (both engines): 036-guide-squat
- **06-preview**, part 1 (both engines): 004-a-how-to, 039-a-live-first-screen, 042-a-live-back
- **07-live-full**, part 1 (both engines): 003-warm-up, 004-warm-up-7-minutes, 005-lift-1-first-up, 006-set-1-rest-next-up, 007-rest-plus-15, 008-rest-last-seconds, 009-rest-over-go-set-2, 010-set-2-heavier-fewer-reps, 011-set-2-rest, 012-rest-skipped-set-3, 013-number-pad-weight, 014-set-3-typed-152-5-x-9, 015-lift-2-rest-chip, 016-lift-1-all-sets-logged, 017-set-2-opened-to-change, 018-set-2-updated-9-reps, 019-how-to-open, 020-figure-paused, 021-lift-2-lighter-10-reps, 022-lift-2-set-1-rest, 023-lift-2-set-3-after-full-rest, 024-lift-3-lat-pulldown, 025-taken-swap-or-come-back, 026-come-back-to-it-next-lift, 027-swap-list, 028-swapped-undo-under-the-tip, 029-swapped-with-undo, 030-swap-undone, 031-swapped-again, 032-parked-machine-open-now, 033-still-taken-skip-or-swap, 034-taken-swapped-for-now, 035-after-the-swapped-lift, 036-lift-skipped-bodyweight-next, 037-last-lift-the-extra-one, 038-not-feeling-this, 039-last-set-of-the-last-lift, 040-finish-line, 041-finish-volume-open, 042-finish-minutes-changed, 043-rate-row-1-right, 044-rate-row-3-too-hard, 045-rate-thumbs-and-row-2, 046-rate-row-3-cleared-last-row-right, 047-saved
- **07-live-full**, part 2 (both engines): 001-start-from-the-plan-row, 002-warm-up-skipped
- **08-live-interrupts**, part 1 (both engines): 001-warm-up-6-minutes, 003-warm-up-back-after-reload, 004-set-1-resting, 009-restored-from-the-pill, 010-rest-over-back-on-the-lift, 011-back-after-11-minutes, 012-set-2-logged-after-away, 013-swap-list-after-away, 014-skipped-ahead-after-away, 016-mid-exercise-back-after-reload, 017-set-3-logged-after-reload, 019-back-after-plain-reload, 021-back-to-the-workout, 023-resumed-later, 024-ended-early-saved
- **08-live-interrupts**, part 2 (both engines): 001-one-set-logged
- **12-coach-chat**, part 1 (both engines): 005-typing-keyboard-up, 006-coach-is-typing, 026-open-how-to-guide, 038-rate-limited, 040-upstream-failed-trying-again
- **12-coach-chat**, part 1 (WebKit only): 010-reply-get-day, 015-done-planned-day-and-workout, 016-done-changed-today, 017-today-card-changed-workout, 019-done-changed-today-sore-asks, 021-done-swapped-exercise, 022-open-card-start-workout, 023-done-check-in-and-pain-note, 025-open-cards-four-buttons, 028-apply-cards-settings, 033-ask-card-delete, 037-photo-sent-reply, 045-team-reply-partner-day-card, 046-team-card-jacquie-applied, 047-team-card-applied-both
- **13-coach-memory-push**, part 1 (both engines): 007-memory-note-edited, 008-memory-note-deleted, 009-memory-clear-all-asks, 013-me-coach-style-tough, 014-me-coach-style-gentle, 015-me-coach-style-tough-again
- **13-coach-memory-push**, part 1 (WebKit only): 003-wed-reply-memory-caught-up
- **13-coach-memory-push**, part 2 (both engines): 004-jacquie-me-coach-style
- **13-coach-memory-push**, part 2 (WebKit only): 002-jacquie-wed-reply, 003-jacquie-today-card
- **15-me**, part 1 (both engines): 001-me-top, 002-switch-sheet, 003-badge-earned, 004-badge-locked, 005-badges-rest, 006-gym-card, 007-gym-saved, 008-gym-healthplex, 009-workout-card, 010-rest-big-longer, 011-rest-small-shorter-core-longer, 012-auto-rest-off, 013-after-last-set-full-rest, 014-haptics-off-sound-on, 015-sleep-goal-up, 016-sleep-goal-down, 017-coach-style-balanced, 018-coach-style-gentle, 019-coach-tips-more, 020-coach-tips-off, 021-passcode-sheet, 022-tab-bar-top, 023-tab-bar-bottom, 034-weigh-ins-card, 035-weigh-in-refused, 036-weigh-in-logged, 037-health-shortcut-steps, 038-health-shortcut-steps-end, 039-health-import-sheet, 040-reminders-card, 041-reminders-saved, 042-reminder-steps, 043-reminder-steps-end, 044-workout-style, 045-pick-your-own, 047-me-top-pick-your-own, 048-lifting-program-again, 049-two-phones-one-log
- **15-me-backup**, part 1 (both engines): 001-backup-card, 002-backup-three-files-saved, 003-workouts-spreadsheet-saved, 004-food-spreadsheet-saved, 005-backup-declined, 006-backup-busy, 007-backup-saving-gone, 008-backup-copied
- **15-me-backup**, part 2 (both engines): 001-no-downloads-backup-card, 002-copy-backup-sheet, 003-copy-backup-sheet-closed
- **15-me-backup**, part 5 (both engines): 002-browser-only-me, 003-browser-only-weigh-in, 004-browser-only-two-phones-card, 005-browser-only-after-reload, 006-browser-only-backup-saved
- **15-me-looks**, part 1 (both engines): 001-look-card, 002-preset-peony, 003-preset-rose, 004-preset-lilac, 005-preset-grape, 006-preset-ocean, 007-preset-lagoon, 008-preset-forest, 009-preset-sunset, 010-preset-honey, 011-preset-brick, 012-custom-green, 013-custom-yellow, 014-custom-navy, 015-preset-after-custom, 016-font-soft, 017-font-classic, 018-font-sporty, 019-shape-sharp, 020-shape-round, 021-shape-soft, 022-backdrop-dots, 023-backdrop-stripes, 024-backdrop-checkers, 025-backdrop-plain, 026-celebration-hearts, 027-celebration-stars, 028-celebration-flags, 029-celebration-confetti, 030-celebration-preview-subtle, 031-animations-full, 032-celebration-hearts-full, 033-celebration-preview-full-over, 034-animations-off, 035-animations-subtle, 036-avatar-flag, 037-name-saved, 038-look-a-ocean-classic-round-stripes, 043-look-b-honey-soft-sharp-checkers, 048-tyson-keeps-his-look, 049-switch-sheet-both-looks
- **15-me-looks**, part 2 (both engines): 002-dark-look-card, 003-dark-preset-brick, 004-dark-preset-peony, 005-dark-preset-lagoon, 006-dark-preset-honey, 007-dark-backdrop-dots, 008-dark-backdrop-stripes, 009-dark-backdrop-plain, 010-dark-backdrop-checkers
- **15-me-looks**, part 3 (both engines): 001-jacquie-me, 002-jacquie-peony-classic-dots
- **16-jacquie-day**, part 1 (both engines): 043-coach-answered, 044-me-peony, 045-look-lilac, 046-look-soft-headings-dots
- **16-jacquie-day**, part 2 (both engines): 007-tyson-me-his-own-look
- **18-live-resume**, part 1 (both engines): 002-track-walk-start, 003-16-laps-16-minutes, 006-resumed-after-reload, 008-resumed-after-11-minutes
- **18-live-resume**, part 2 (both engines): 001-two-sets-logged, 004-lift-resumed-after-reload, 006-lift-resumed-after-wipe, 007-set-3-logged-after-resume
- **18-live-resume**, part 3 (both engines): 001-live-one-set-logged, 003-live-reloaded-opened, 004-live-back-after-11-minutes, 006-live-reloaded-after-away-opened

## Writes

One save of the draft is added in 07-live-full, on the 91 second rest of lift 2, and nothing inside any other write changed. The lab jumps those 91 seconds at once: before, the rest ended by itself in the same jump and its save took the place of the one for set 2; now the green screen waits for the tap, so set 2's save stands on its own. On a phone both versions save 1.5 seconds after a set.

- WebKit, **07-live-full**, world 1: all (one was added, so the rest moved by one)
- Chromium, **07-live-full**, world 1: all (one was added, so the rest moved by one)
