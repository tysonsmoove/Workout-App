# Firehouse Subs (firehousesubs)

- **Included, with a data-quality warning** (read the section below before shipping).
- **source:** https://www.firehousesubs.com/menu (the site's menu / item screens show these numbers). Data file:
  the site's own menu CMS, `https://czqk28jt.apicdn.sanity.io/v2021-03-25/data/query/prod_fhs_us` (Sanity project
  `czqk28jt`, dataset `prod_fhs_us`, both named in the site's own script; see `raw/firehousesubs/README_source.md`).
- **asOf:** 2026-10. The menu document's `_updatedAt` is 2026-10-27. Fetched 2026-11-30. Individual item records carry
  older edit dates (some 2024).
- **evidence:** downloaded (`raw/firehousesubs/sanity_menu.json`, plain curl; built by `build/firehousesubs.py`).
- **Menu items:** 42. Station Classics 3, Hot Specialty Subs 14, Build Your Own Sub 6, Cold Subs 1 (all with Small /
  Medium / Large), Salads 6, Sides and Desserts 12.
- **build:** absent (not a builder chain).

## Data-quality warning

`https://www.firehousesubs.com/nutrition` is an app shell. Firehouse's "Nutritional Information" page
(`raw/firehousesubs/static_nutrition_pages.json`) only links out to nutritionix.com, which the rules ban; not used.
The numbers here come from the nutrition fields in Firehouse's own menu CMS instead. That data has visible entry
errors. I did not correct anything; I left these rows out (list is in the build script):

- Pepperoni Pizza Meatball Sub: protein / carbs / fat / sodium identical to Firehouse Meatball at every size, calories differ.
- Roast Beef (Build Your Own): Medium lists 1 g protein (Small 21 g, Large 62 g).
- Smokin' Honey Steak Melt and Smokin' Honey Chicken Melt: every number identical to each other.
- Club on a Sub: every number identical to Firehouse Captain's Club (kept Captain's Club).
- Italian, Large only: protein / carbs / fat / sodium identical to Large Hook & Ladder, calories differ (Small and Medium kept).
- French Fries, Large French Fries, Garlic White / Wheat Bread: calories only in the source, no macros.

Other rows passed the validator's calorie arithmetic with 0 warnings, but given the errors above, the remaining rows
deserve a human comparison against Firehouse's official guide before release.

Also left out by choice: Rookies (smaller size of the same subs), Featured Flavors (limited time), catering, hot sauce
bottles, bagged chips, bottled and fountain drinks, dessert bundles, kid's combos (no nutrition in the menu tree).
Sub numbers are for the default build of each size. No serving weights published.

## Spot checks (out/firehousesubs.json vs raw/firehousesubs/sanity_menu.json)

1. Hot Specialty Subs / Hook & Ladder / Medium: raw "Medium Hook & Ladder" calories 720, proteins 36, carbohydrates 62,
   fat 36, sodium 1900 -> JSON 720 / 36 / 62 / 36 / 1900. Match.
2. Station Classics / Station Italian / Large: raw calories 1640, proteins 70, carbohydrates 118, fat 102, sodium 3810
   -> JSON same. Match.
3. Salads / Firehouse Salad with Turkey: raw 220, proteins 29, carbohydrates 15, fat 7, sodium 1020 -> JSON same. Match.
4. Sides and Desserts / Firehouse Chili - Cup: raw 180, proteins 11, carbohydrates 13, fat 9, sodium 510 -> JSON same. Match.
5. Sides and Desserts / Brownie: raw 430, proteins 4, carbohydrates 61, fat 20, sodium 240 -> JSON same. Match.

Validator: `OK firehousesubs | menu items 42 | builder items 0 | warnings 0`
