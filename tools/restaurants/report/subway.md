# Subway (subway)

- **Included.** Official source reached by plain curl.
- **source:** https://media.subway.com/dam/urn:aaid:aem:f20a4541-8c88-496b-940d-4aa8318cae26/original/as/us-nutrition-en.pdf
  (linked from https://www.subway.com/en-us/menunutrition/nutrition, HTTP 200). Raw files: `raw/subway/nutrition.html`,
  `raw/subway/us-nutrition-en.pdf`, `raw/subway/us-nutrition-en.txt` (`pdftotext -layout`).
- **asOf:** 2026-10. The PDF header prints "U.S. NUTRITION INFORMATION October 2026". (PDF metadata: created 2026-09-18;
  the embedded document title is "CAN Nutrition 9.2025", a leftover file title. The printed header says U.S., and the
  file is the one Subway's US nutrition page links as "us-nutrition-en.pdf".)
- **evidence:** downloaded. All 210 data rows of the PDF text are parsed by `build/subway.py`; no numbers typed.
- **Menu items:** 62 (26 standard sandwiches with variants 6-inch sub / Wrap / Salad / Protein Bowl, 7 Fresh Fit,
  4 Protein Pockets, 3 Kids' Mini Subs, 4 Breakfast with 3 bread variants, 4 Pizza, 4 Sliders, 7 Cookies & Sides, 3 Soup).
- **build:** present. One builder, "Sub, 6-inch", 59 ingredient rows: Bread (5, pick one), Protein (18), Cheese (5),
  Vegetables (13), Sauces (15), Seasonings (3). Portions are the PDF's "amount on 6-inch sandwich".

## Things a reader should know

- **Footlong is not a separate row in the source.** The PDF prints 6-inch values only and says "Double values for
  footlong nutrition information (one footlong = two 6-inch servings)". I did not write doubled numbers into the file
  (rule 2: copy only). The app should log a footlong as 2 x the 6-inch entry; the same applies to the builder
  (the PDF says proteins are "amount on 6-inch sub or salad, double values for footlong or wrap").
- No "Sub, footlong" or wrap builder for the same reason. The 12-inch Wrap, 9-inch Wrap (Pocket) and Mini breads are
  published as bread rows in the PDF but are left out of the 6-inch builder (a wrap takes a footlong meat portion).
- Wrap values include 12-inch wrap, cheese, select vegetables and a footlong meat portion. Salad values exclude dressing
  unless noted (Meatball salads and bowls include MVP Parmesan Vinaigrette; the variant label says so). Protein Bowl
  values exclude dressing and cheese unless noted. Sauce rows are the 6-inch amount; the PDF says to double for a
  salad dressing portion.
- "Local Favorites", breakfast, pizza, sliders, soup, hash browns, applesauce and some ingredients are marked
  "at participating locations" in the PDF.
- `serv` is the PDF's serving size in grams. "<1" appears only in the fiber column, which is not stored.
- No drinks or chips in the PDF (third-party packaged products), so none in the file.
- Seasonings: "Salt" is 0 calories, 160 mg sodium in the PDF.

## Builder test (ingredient rows vs published sandwich)

Fresh Fit rows state their recipe ("Values include multigrain bread and all the fresh vegetables"). Built from
6-inch Hearty Multigrain Bread + protein + lettuce, baby spinach, tomatoes, onions, green peppers, cucumbers
(which vegetables count as "all the fresh vegetables" is my assumption; the PDF does not list them):

| Sub | Built k / p / c / f / na | Published k / p / c / f / na | Difference |
|---|---|---|---|
| Fresh Fit 6" Oven Roasted Turkey | 255 / 20 / 40 / 3 / 805 | 270 / 20 / 40 / 4 / 810 | -15 kcal, -1 g fat, -5 mg sodium |
| Fresh Fit 6" Black Forest Ham | 275 / 19 / 41 / 5 / 845 | 280 / 19 / 42 / 5 / 850 | -5 kcal, -1 g carb, -5 mg sodium |
| Fresh Fit 6" Veggie Delite | 205 / 9 / 39 / 3 / 355 | 220 / 10 / 40 / 3 / 360 | -15 kcal, -1 g protein, -1 g carb, -5 mg sodium |

The gap is rounding: each vegetable row is printed as 0 or 5 calories for a few grams, so the vegetables that add
about 15 to 20 kcal together sum to 5.

6" Meatball Marinara (recipe assumed, not stated in the PDF: Artisan Italian bread + meatballs + provolone + grated
parmesan): built 555 / 26 / 53 / 26 / 1325 vs published 550 / 26 / 52 / 27 / 1330. Difference +5 kcal, +1 g carb,
-1 g fat, -5 mg sodium.

## Spot checks (out/subway.json vs raw/subway/us-nutrition-en.txt)

1. Chicken / Sweet Onion Chicken Teriyaki, 6-inch sub: raw line 65 `256 430 11 5 0 70 1250 55 4 20 16 29 ...` ->
   JSON 256 g, k 430, f 11, na 1250, c 55, p 29. Match.
2. Clubs / Subway Club, Protein Bowl: raw line 205 `418 410 20 11 0 135 2270 16 3 9 3 45 ...` -> JSON 418 g, k 410,
   f 20, na 2270, c 16, p 45. Match.
3. Breakfast / Steak, Egg & Cheese, 6-inch Artisan Flatbread: raw line 227 `210 500 24 7 0 280 1040 43 2 3 2 27 ...`
   (columns printed close together in the text) -> JSON 210 g, k 500, f 24, na 1040, c 43, p 27. Match.
4. Pizza (8-inch) / Pepperoni: raw line 237 `311 780 29 12 1 70 1660 96 5 8 3 33 ...` -> JSON 311 g, k 780, f 29,
   na 1660, c 96, p 33. Match.
5. Soup / Chicken Noodle: raw line 327 `227 70 3 1 0 15 1160 6 <1 1 0 7 ...` -> JSON k 70, f 3, na 1160, c 6, p 7. Match.
6. Builder / Protein / Subway Club Meats (Turkey, Ham, Roast Beef): raw line 312 `92 100 3 1 0 45 690 3 0 2 1 17 ...`
   -> JSON 92 g, k 100, f 3, na 690, c 3, p 17. Match.

Validator: `OK subway | menu items 62 | builder items 59 | warnings 0`
