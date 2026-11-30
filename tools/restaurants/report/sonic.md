# sonic : Sonic Drive-In

- **Result:** included.
- **source:** https://assets.ctfassets.net/whnlxz6bna9d/6HIGXI30iOwh14ZFFiNGe4/a5ae98f9a0fcb3dc66e14ff059852c4a/61557-2_FEE_1126_NUTBRO_NOVEMBER_FA_cp_WCAG.pdf
  This is the "Nutrition Guide" PDF that https://www.sonicdrivein.com/nutrition-allergen/ links to (Sonic's
  own Contentful asset host). The page HTML is kept as `raw/sonic/nutrition-allergen.html`.
- **asOf:** 2026-11. The brochure cover says "Nutritional Information, Fall 2026" (PDF title "SONIC National
  Fall 2026 Nutritional Brochure"); the file name carries "1126 ... NOVEMBER". No day or "effective" line is
  printed, so the month comes from the file name, which is also the month it was fetched.
- **evidence:** downloaded (curl, then `pdftotext -layout`). `build/sonic.py` reads the numbers from the text.
- **Menu items:** 61 in 9 groups (Burgers, Chicken, Hot Dogs, Breakfast, Snacks & Sides, Shakes, SONIC Blast &
  Sundaes, Slushes & Limeades, Drinks). `build`: not present (Sonic is not a builder chain).
- **Validator:** `OK sonic | menu items 61 | builder items 0 | warnings 0`

## Things a reader should know

- Sodium is published and included. The brochure prints no serving weights or fluid ounces, only size names
  (Mini, Small, Medium, Large, RT 44), so most rows have no `serv`; piece counts are kept where printed.
- Column order in the brochure: calories, total fat, saturated fat, trans fat, cholesterol, sodium, total
  carbohydrates, dietary fiber, sugar, protein. Checked with the calorie arithmetic on several rows.
- Jr Burger, Jr Cheeseburger, Chicken Tenders (2 pc.) come from the "Wacky Pack Kids Meals" table of the same
  brochure. "Grilled Cheese Sandwich" is listed under Sandwiches in the brochure; here it sits in Chicken
  with the Crispy Chicken Sandwich to avoid a one-item group.
- Skipped: the "Limited Time Only" table, items marked with a triangle (optional, not in all locations: Pepsi
  products, biscuit/brioche/CroisSONIC breakfast sandwiches, Toaster sandwiches, regional hot dogs), the
  Wacky Pack drink size, drink add-ins, condiments, the less common shake and Blast flavors.
- Flavored slushes are published as "Plain Slush" plus per-size flavor add-ins, not as finished drinks, so
  only the finished Cream Slushes are included.

## Spot checks (out/sonic.json against raw/sonic/nutrition_guide.txt)

Raw columns: calories | fat | sat | trans | chol | sodium | carb | fiber | sugar | protein.

1. Jr Burger: raw line 112 `250 12 3.5 0 20 600 24 2 6 11` -> k 250, f 12, na 600, c 24, p 11. Match.
2. Chicken Tenders, 5 pc.: raw line 153 `550 26 5 0 95 1710 44 3 0 34` -> k 550, f 26, na 1710, c 44, p 34. Match.
3. Chili Cheese Coney: raw line 166 `470 29 12 1.5 55 1200 34 2 4 18` -> k 470, f 29, na 1200, c 34, p 18. Match.
4. Tots, Medium: raw line 257 `360 19 3.5 0 0 890 43 4 0 3` -> k 360, f 19, na 890, c 43, p 3. Match.
5. Chocolate Shake, Large: raw line 293 `1050 39 28 0 155 1100 167 2 142 22` -> k 1050, f 39, na 1100, c 167, p 22. Match.
   Also Cherry Limeade, Route 44: raw line 642 `460 0 0 0 0 200 120 0 120 0` -> k 460, f 0, na 200, c 120, p 0. Match.
