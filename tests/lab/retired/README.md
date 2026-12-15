# Retired lab flows

Version 43 made Morning Laps workout-only (no Fuel tab, no food or water logging). These three flows tested only what
that version removed, so the lab no longer runs them. They stay here, unchanged, as a record of what was covered:

- `09-fuel-basics.js`: the Fuel tab, water chips, food search and logging, targets on Fuel
- `10-fuel-snap-restaurants.js`: snap a meal, restaurant search and chain fixes
- `11-meal-preps.js`: meal preps (Version 40)

The Fuel steps in the other flows were retired in place: each one is now `X.n++; // retired in Version 43: <label>`,
so every later step keeps its id. `tests/lab/rerecorded-v43.json` lists every retired step.
