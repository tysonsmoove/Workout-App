# Burger King (burgerking)

- Result: INCLUDED.
- source: https://www.bk.com/nutrition-explorer (official Nutrition Explorer).
- Numbers: the CMS data that page is built from, downloaded with curl from
  `https://kjfd81ul.apicdn.sanity.io/v2026-04-24/data/query/prod_bk_us` (project id seen in the rendered page's own asset URLs; URL pattern from the site's JavaScript). The query asks for the `nutrition-explorer` page's whitelisted sections and their items. Saved unchanged as `raw/burgerking/nutrition_explorer.json`.
- Field used: each item's `nutritionWithModifiers` (the item as served). The other field, `nutrition`, is a base figure without toppings and is NOT what the page shows. Checked: the rendered explorer page shows the same calories as `nutritionWithModifiers`.
- asOf: 2026-11. The data carries per-item update stamps; the latest is 2026-11-24. There is no printed "effective" date.
- evidence: downloaded.
- Items: 60 menu items in 6 groups (the explorer's own sections). `build`: not applicable.
- Notes: bk.com is an app shell (no numbers in the HTML) and no US nutrition PDF was found on bk.com. Sandwich numbers are the standard build. Limited-time items (Game Day, Texas Whopper, Have-sies) were skipped. A few source values are unrounded (not used here, e.g. Chocolate Milk).

## Spot checks (out vs raw/burgerking/nutrition_explorer.json, nutritionWithModifiers)

1. Whopper: 710 cal, P 34, C 57, F 42, Na 1250. Matches raw.
2. Big Fish: 570 / 19 / 58 / 30 / 1270. Matches raw.
3. French Fries, Medium: 370 / 5 / 50 / 17 / 330. Matches raw ("Medium French Fries").
4. Sausage Biscuit: 440 / 12 / 30 / 30 / 1150. Matches raw; rendered explorer page also shows 440 Cal.
5. Chocolate Shake: 590 / 13 / 103 / 14 / 420. Matches raw.
6. Rendered page calories also matched for Egg-Normous Burrito (800), Sausage, Egg, & Cheese Croissan'wich (500), Small Hash Browns (270), Pancake Platter (400).
