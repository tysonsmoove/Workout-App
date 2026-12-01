# Round 2 additions to the restaurant data (read SCHEMA.md first: all of its rules still hold)

Round 2 adds three things to the per-chain files in `out/<id>.json`. Work in the same folders
(`raw/<id>/`, `build/<id>.py`, `out/<id>.json`, `report/<id>.md`). Extend the chain's existing build script, or
add `build/<id>_r2.py` that reads the existing `out/<id>.json` plus new raw files and rewrites it. Keep every
row that is already there unless the source changed. Numbers still go from raw files into JSON by code.

Official sources only, as before. One clarification from the app's owner: when a chain's OWN website sends
visitors to a vendor-hosted table or calculator for its full nutrition (for example a "Nutrition" link on the
chain's site that opens a Nutritionix or EveryBite page for that chain), that table counts as the chain's
published nutrition. Use it, put the chain's own page in `source`, list the vendor URL in `sources`, and set
`"vendor": "Nutritionix"` (or the vendor's name) at the top level so the app can name it. A vendor page that
the chain's own site does not link to still does not count. Never use a third-party copy.

## 1. Ingredients of an item (`ing`)

For sandwiches, burgers, wraps, tacos, bowls and similar built items, the app lets a person remove or add
ingredients. For each such item (aim for the 10 to 25 most ordered built items of the chain), add:

```json
{ "n": "Whopper", "k": 670, "p": 31, "c": 54, "f": 41, "na": 1170,
  "ing": [
    { "n": "Sesame Seed Bun", "on": true, "k": 230, "p": 8, "c": 43, "f": 3.5, "na": 400 },
    { "n": "Ketchup", "on": true },
    { "n": "American Cheese", "on": false, "k": 70, "p": 4, "c": 1, "f": 6, "na": 320 }
  ],
  "ingSrc": "https://official.example/...", "ingAsOf": "2026-11" }
```

- `on: true` = part of the item as normally served. `on: false` = an add-on the chain offers for that item
  (cheese, bacon, extra patty, sauces).
- Numbers on an ingredient are the chain's OWN published numbers for the amount that goes on that item
  (from its nutrition calculator, its ingredient/component table, or the data its customize screen loads).
  If the chain publishes no number for an ingredient, list it with `n` and `on` only and NO numbers. Never
  estimate, never use USDA, never subtract one published item from another to get an ingredient.
- An add-on (`on: false`) without official numbers must be left out entirely.
- If the chain publishes a whole variant instead ("Whopper without mayo"), add it as an ordinary item or
  variant with its published numbers and mention it in the report.
- `lv: true` on an ingredient when the chain's own ordering/customize screen offers Light / Regular / Extra
  (or similar) for it. If the chain publishes numbers for those levels, add
  `"lvn": {"light": {k,p,c,f,na}, "extra": {k,p,c,f,na}}`.
- Variants: when the item has `v` (sizes), put `ing` on the item only if the ingredient numbers are the same
  for every variant; otherwise put `ing` inside each variant that has it.
- If a chain publishes no ingredient-level numbers at all, add ingredient NAME lists only where the chain
  itself lists them (its item page), and say so in the report.

## 2. Limited-time items

An item the chain sells for a limited time may now be included when asked for. Mark it `"lt": true` and, if
the number is not from the current sheet, add `"note": "..."` saying where and when the number is from.

## 3. Builder rules (build-your-own chains only)

A builder step may now carry rules, taken from how the chain's own app or site orders:

- `max`: 0 = any number, 1 = pick one, 2 = pick up to two.
- `half: true`: picking two means half a portion of each (unless doubled).
- `double: true`: the chain offers "Double" for this step.
- `none: true`: the step may be skipped.
- `lv: true`: the chain's app offers Light / Regular / Extra for this step's items. Add `lvn` on an item if the
  chain publishes numbers for those levels.
- A builder may carry `"kind"`: `burrito`, `bowl`, `salad`, `tacos`, `quesadilla`, `kids`.

## Validate

`python3 .../rest/validate2.py <id>` must print `OK <id>`. (It checks SCHEMA.md's rules plus these fields.)

## Report

Append a "Round 2" section to `report/<id>.md`: what was added, the source URL and date for ingredients,
how many items have `ing`, which ingredients have official numbers and which are names only, which add-ons
were left out for lack of numbers, and 5 spot checks of ingredient rows against the raw file.
