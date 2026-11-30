# Penn Station East Coast Subs (pennstation)

- **Included.** Builder chain: Penn Station publishes nutrition by ingredient only.
- **source:** https://www.penn-station.com/menu_nutrition.php (plain curl, HTTP 200; `raw/pennstation/menu_nutrition.html`).
  Found from https://www.penn-station.com/menu.php. (`/nutrition`, `/menu`, `/nutrition-calculator` are 404.)
- **asOf:** 2026-11. The page prints no date (footer copyright says 2025); fetched 2026-11-30.
- **evidence:** downloaded. `build/pennstation.py` reads the page's 36 HTML tables by code.
- **Menu items:** 5 (Fries S / M / L, Bacon Cheese Sauce, Cookie, Lemonade and Sweet Tea in Regular / Large / Half Gallon).
  The validator warns "only 5 menu items". That is correct for this chain: the page says its information is "outlined by
  category, allowing customers to calculate values by ingredient rather than by sub with all items". No whole sub is
  published, so there is no standard-sub menu to list.
- **build:** present, 6 builders, 215 ingredient rows: "Sub, Snack", "Sub, Small", "Sub, Regular", "Sub, Large", "Wrap",
  "Salad". Steps: Bread (pick one: Bread or Multi-Grain Bread; Wrap has the wrap; Salad has none), Meat, Cheese,
  Veggies, Condiments, Butter Flavored Oil. Bread, cheese, veggie and condiment portions are the page's own per-size
  amounts.

## Things a reader should know

- **Meat is published per 1 oz, not per sub.** The page says: snack 1.0 oz of meat, small 2.5 oz, regular 4.0 oz, large
  5.5 oz; salad and wrap "contain the same ingredients as a regular sub". I did not multiply (rule 2). Each builder's meat
  step is named "Meat (numbers are per 1 oz; this size has N oz of meat)" and its items are the 1 oz rows, so the app or
  the user must apply the quantity. Bacon is per slice (0.53 oz). "Artichokes" sits in the page's Meats table and is kept there.
- **No builder test possible:** Penn Station publishes no whole-sub total to compare a built sub against.
- Butter Flavored Oil: the page says one 0.16 oz portion goes on the grill with steak, chicken, sausage or any veggies,
  two portions when those meats are ordered with vegetables.
- Values are unrounded decimals as printed (for example calories 234.4, sodium 126.5); kept as printed.
- Sodium is published. Portions are in `serv`.
- The FAQ tab also has a "9 Grain Bread, 1 slice" row; not used (not part of the sub sizes).
- Source oddity kept as printed: Cookie trans fat 6 g and Bacon Cheese Sauce trans fat 8 g (not stored fields).

## Spot checks (out/pennstation.json vs the page tables)

1. Sub, Regular / Bread / Bread: page "Regular | 4.84 oz | 352 | 52.2 | 1.1 | 5.9 | 823 | 0 | 63 | .03 | 2.3 | 12.2 | 0"
   -> JSON 4.84 oz, k 352, f 5.9, na 823, c 63, p 12.2. Match.
2. Sub, Regular / Cheese / Swiss: page "1.5 oz | 162 | 105 | 7.5 | 11.7 | 30 | 39 | 2.3 | .57 | 0 | 11.4 | .48"
   -> JSON k 162, f 11.7, na 30, c 2.3, p 11.4. Match.
3. Meat / Steak: page "1 oz | 35 | 11.25 | 0.5 | 1.25 | 125 | 15 | 0.25 | 0.25 | 0 | 5.5 | 0" -> JSON k 35, f 1.25,
   na 125, c 0.25, p 5.5. Match.
4. Sub, Large / Condiments / Honey Mustard: page "1 oz | 133.3 | 109 | 1.9 | 12.4 | 173 | 9.4 | 4.9 | 3.9 | 0 | .97 | 0"
   -> JSON k 133.3, f 12.4, na 173, c 4.9, p 0.97. Match.
5. Sides / Fries / Small: page "5.5 oz | 378 | 234 | 4.3 | 26 | 496 | 0 | 34 | .27 | 2.6 | 3.1 | .27" -> JSON k 378,
   f 26, na 496, c 34, p 3.1. Match.
6. Drinks / Lemonade / Large: page "24 oz | 212 | .14 | .03 | .15 | 14 | 0 | 55.2 | 52.4 | .2 | .2 | 0" -> JSON k 212,
   f 0.15, na 14, c 55.2, p 0.2. Match.

Validator: `OK pennstation | menu items 5 | builder items 215 | warnings 1`
