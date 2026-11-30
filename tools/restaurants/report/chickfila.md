# chickfila : Chick-fil-A

- **Included.**
- **source:** https://www.chick-fil-a.com/nutrition-allergens (plain curl, HTTP 200, 5.9 MB). The numbers are read from the JSON state the page
  embeds (`<script id="wp-script-module-data-@wordpress/interactivity">`, key `nutrition-allergens-table-store.tableData.nutrition`),
  the same data the page's nutrition table renders.
- **asOf:** 2026-11. The page prints no date, so this is the fetch month (fetched 2026-11-30). The page metadata
  `og:updated_time` says 2026-10-08, noted in `asOfNote` but not used as the date.
- **evidence:** downloaded. Raw file: `raw/chickfila/nutrition-allergens.html`. Build: `build/chickfila.py`.
- **Items:** 67 menu items in 8 groups (Breakfast, Entrées, Salads, Sides, Treats, Drinks, Dipping Sauces, Dressings). No `build` (not a builder chain).
- **Validator:** `OK chickfila | menu items 67 | builder items 0 | warnings 0`

## Notes for the reader

- `serv` is the serving weight in grams as published (drinks too: Chick-fil-A lists grams, not fl oz).
- Sodium is published for every row and included.
- **Salad numbers include toppings and dressing.** The official product page says "Nutrition values are per Salad (includes toppings and
  dressing)" (`raw/chickfila/cobb-salad.html`, https://www.chick-fil-a.com/menu/salads/cobb-salad). Dressings are also listed separately in
  the Dressings group, so a user who logs a salad AND a dressing would double-count.
- Deluxe / Club sandwiches, Hash Brown Scramble Burrito / Bowl and salads are variants by cheese or by protein, as the source lists them.
  The "no hash browns" versions of the Scramble items were left out (near-duplicates).
- The "5 ct (Kid's Meal)" variants of Nuggets and Grilled Nuggets come from the source's Kid's Meals table ("nutrition per entrée only").
- "Milkshake", "Frosted Coffee", "Iced Coffee", "Cream Cold Brew" group the source's separate flavor rows as variants; "Original" is the
  source row with no flavor name.
- Left out: seasonal items (Pineapple Dragonfruit, Peppermint), Frosted Sodas (17 near-identical rows), gallon beverages, trays, catering,
  bun / protein / topping component rows, Chicken Tortilla Soup (seasonal), Hot Coffee, chips, kids' juice, bottled water.

## Spot checks (out value = raw value)

1. Chick-fil-A Chicken Sandwich: 183 g, 420 cal, P 29, C 41, F 16, Na 1470. Raw table row: "183g Serving Size, 420 Calories, 16 grams of fat, ... 1470 milligrams of sodium, 41 grams of carbohydrates, ... 29 grams of protein". Match.
2. Waffle Potato Fries, Large: 179 g, 600 cal, P 7, C 65, F 35, Na 340. Raw sub-item "Large Chick-fil-A Waffle Potato Fries": 179g, 600, fat 35, sodium 340, carbs 65, protein 7. Match.
3. Cobb Salad, Grilled Nuggets: 378 g, 630 cal, P 39, C 16, F 45, Na 1330. Raw "Cobb Salad w/ Grilled Nuggets": 378g, 630, fat 45, sodium 1330, carbs 16, protein 39. Match.
4. Milkshake, Chocolate: 409 g, 600 cal, P 12, C 93, F 22, Na 350. Raw "Chocolate Milkshake": 409g, 600 Calories, 22 g fat, 350 mg sodium, 93 g carbs, 12 g protein. Match.
5. Egg White Grill: 172 g, 300 cal, P 27, C 29, F 8, Na 990. Raw: 172g, 300 Calories, 8 g fat, 990 mg sodium, 29 g carbs, 27 g protein. Match.
6. Polynesian Sauce: 28 g, 110 cal, P 0, C 14, F 6, Na 210. Raw: 28g, 110 Calories, 6 g fat, 210 mg sodium, 14 g carbs, 0 g protein. Match.
