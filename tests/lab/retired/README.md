# Retired lab flows

Version 43 made Morning Laps workout-only (no Fuel tab, no food or water logging). These three flows tested only what
that version removed, so the lab no longer runs them. They stay here, unchanged, as a record of what was covered:

- `09-fuel-basics.js`: the Fuel tab, water chips, food search and logging, targets on Fuel
- `10-fuel-snap-restaurants.js`: snap a meal, restaurant search and chain fixes
- `11-meal-preps.js`: meal preps (Version 40)

The Fuel steps in the other flows were retired in place: each one is now `X.n++; // retired in Version 43: <label>`,
so every later step keeps its id. A retired step is never recorded, on any version (the oracle is the same flows
recorded on Version 40's page), so parity never compares it and it needs no re-recording.

A step that tested something the app still does was not retired: it keeps its number and runs a workout entry instead
of the food one, on every version. In `12-coach-chat.js` these are steps 010 to 013 (`get_day`, and a walk logged by
`log_it` with Edit and Undo on its Done card) and 033 to 035 (the delete that asks first, now Monday's shoulder press
sets).

The steps Version 43 changed on purpose (on Version 43's page they differ from the Version 40 oracle) are listed in
`tests/lab/rerecorded-v43.json`, named in `tests/lab/oracle.json` "rerecorded" with the version's commit (CLAUDE.md,
"Before every publish", rule 5).

The tap check's baseline (`tests/lab/audit-baseline.json`, Version 40's findings per control) no longer counts the
controls Version 43 removed: the Fuel tab and its sheets (food, restaurants, meal preps, snap, describe a meal) and the
nutrition targets form on Me. The 114 entries dropped from each engine are listed in `baseline-v43.txt`. Every other
entry is unchanged.
