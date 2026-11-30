# kfc : KFC

- **Included.**
- **source:** https://www.kfc.com/full-nutrition-guide (KFC's own "Full Nutrition Guide" page; the table is printed on that page).
- **How it was reached:** curl gets HTTP 403 "Access Denied" (Akamai) on every kfc.com URL tried (/nutrition, /full-nutrition-guide,
  /nutrition/full-nutrition-guide, /menu, /sitemap.xml, with plain and full browser headers). The page was read with Firecrawl scrape and the
  whole scraped markdown saved unchanged, URL at the top, in `raw/kfc/scraped.md`.
- **asOf:** 2026-11. The page prints "Last Updated: 11/23/2026".
- **evidence:** transcribed. Build: `build/kfc.py` (parses `raw/kfc/scraped.md`; no numbers typed).
- **Items:** 64 menu items in 10 groups. The page has 224 rows; all were parsed. No `build` (not a builder chain).
- **Validator:** `OK kfc | menu items 64 | builder items 0 | warnings 0`

## Notes for the reader

- **Please double-check the source decision.** The table on kfc.com is an embedded widget supplied by Nutritionix (the item links inside the
  scraped table point to nutritionix.com). The numbers were taken only from the kfc.com page, where KFC publishes them as its official guide, not from
  the nutritionix.com site. If "powered by a vendor" counts as third-party for you, drop this chain.
- Firecrawl served a cached copy of the page from 2026-11-29 (after the 11/23/2026 update date).
- Page columns: Calories, Total Fat, Saturated Fat, Trans Fat, Cholesterol, Sodium, Total Carbohydrates, Dietary Fiber, Sugars, Added Sugars,
  Protein. Sodium is included. Thousands separators ("2,120") were removed by code. "<1" would become 0.5 (none of the kept rows needed it for p/c/f).
- **No serving weights are published** in the table. `serv` is set only where the row name states it ("(each)", "(1)", "(1 Slice)", "(12 fl oz)");
  chicken pieces are "1 piece". Sides have no weight: variants are "Individual" and "Family" (the page's two side tables).
- Tenders and nuggets are per single piece (170 cal per tender, 35 cal per nugget); the app must multiply.
- Salads "do not include dressing or croutons" (page heading); those are separate rows.
- "Kids Meal" rows are as printed (the page does not say what is included). Kids drinks are placed in the same group.
- Left out: the whole "Limited Time Offers" section (33 rows, including wings, popcorn chicken, potato wedges, Go Buckets, Big Boxes, Dirty
  sodas), "Regional Menu Items", gallon / half-gallon drinks, the less common fountain flavors, Supergirl promo sauces, jelly / jam / lemon
  packets, Spicy Zinger Mayo (590 cal row, unit unclear), mini cakes, applesauce.

## Spot checks (out value = row in `raw/kfc/scraped.md`; row order: cal, fat, sat, trans, chol, sodium, carb, fiber, sugars, added sugars, protein)

1. Original Recipe Chicken, Breast: 390 cal, F 21, Na 1190, C 11, P 39. Raw `Original Recipe® Chicken Breast | 390 | 21 | 4 | 0 | 120 | 1,190 | 11 | 2 | 0 | 0 | 39`. Match.
2. KFC Famous Bowl: 590 cal, F 22, Na 2160, C 67, P 31. Raw `KFC® Famous Bowl | 590 | 22 | 5 | 0 | 85 | 2,160 | 67 | 4 | 3 | 0 | 31`. Match.
3. Secret Recipe Fries, Family: 840 cal, F 40, Na 2890, C 108, P 13. Raw `Secret Recipe Fries (Family) | 840 | 40 | 5 | 0 | 0 | 2,890 | 108 | 9 | 0 | 0 | 13`. Match.
4. Coleslaw, Individual: 170 cal, F 12, Na 180, C 14, P 1. Raw `Coleslaw | 170 | 12 | 2 | 0 | <5 | 180 | 14 | 4 | 10 | 0 | 1`. Match.
5. KFC Sauce - Dipping Sauce Cup: 90 cal, F 8, Na 170, C 5, P 0. Raw `KFC Sauce - Dipping Sauce Cup | 90 | 8 | 1.5 | 0 | 10 | 170 | 5 | 0 | 5 | 0 | 0`. Match.
6. Pepsi, 12 fl oz: 150 cal, F 0, Na 30, C 41, P 0. Raw `Pepsi® (12 fl oz) | 150 | 0 | 0 | 0 | 0 | 30 | 41 | 0 | 41 | 0 | 0`. Match.
