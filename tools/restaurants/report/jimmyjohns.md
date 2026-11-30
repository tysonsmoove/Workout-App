# Jimmy John's (jimmyjohns)

- **Left out.** No `out/jimmyjohns.json`. Reason: Jimmy John's own website publishes calories only. Its full nutrition
  (protein, carbohydrate, fat, sodium) is published only through a calculator hosted on nutritionix.com, which the rules
  name as a banned source and which `validate.py` rejects in `source` / `sources`.
- **evidence:** none used. **Menu items:** 0. **build:** not applicable (not a builder chain).

## What was tried (2026-11-30)

1. `https://www.jimmyjohns.com/nutrition` : HTTP 200 but a JavaScript app shell, no data
   (`raw/jimmyjohns/nutrition_shell.html`; the same shell answers any path).
2. `https://www.jimmyjohns.com/menu` : same shell.
3. `https://www.jimmyjohns.com/downloads/nutritionguide.pdf`, `https://www.jimmyjohns.com/content/dam/jj/pdf/nutrition.pdf`
   (guessed old PDF paths) : same shell, no PDF.
4. The site's main script `https://www.jimmyjohns.com/assets/index-iV9Dfopr.js` : the footer menu it defines has exactly
   four links under "Our Menu": Print Menu (PDF) `/documents/print-menu`, Print Catering Menu (PDF)
   `/documents/print-catering-menu`, **Nutrition & Allergen Guide -> `https://restaurant.nutritionix.com/jimmy-johns/landing`**,
   Ingredient Guide -> `https://www.nutritionix.com/jimmy-johns/ingredient-search/premium`.
   The site's own menu data carries only `baseCalories` / `maxCalories` (calorie text), no macros.
5. `https://www.jimmyjohns.com/documents/print-menu` -> official PDF
   `https://assets.ctfassets.net/9sn0pujd2a4n/5Qlr8GdtJrZo4qPK1j6KPS/a8bd3bb2180a430ee19cebbe2211be98/2026_National_Print_Menu.pdf`
   (kept in `raw/jimmyjohns/` with its text). It prints calories only ("THE PEPE #1 ... 300/590/1180 cal" for
   Little John / Regular / Giant, add-on calories, sides, desserts). No protein, carbohydrate, fat or sodium anywhere.

The file format needs `k`, `p`, `c`, `f` for every item, so a calories-only file would fail the validator, and filling
the macros from anywhere else would break rule 2.

## Decision for the owner

The Nutritionix-hosted page is Jimmy John's official guide (it is the link Jimmy John's own footer labels
"Nutrition & Allergen Guide"), so it is "the chain's calculator" in substance, but it lives on a domain the rules ban by
name and the validator blocks. I did not fetch it. If you want Jimmy John's included, the choice is to allow
`restaurant.nutritionix.com/jimmy-johns` as this chain's official source (a rule and validator change), or accept a
calories-only entry from the print menu (a format change). Neither is mine to make.
