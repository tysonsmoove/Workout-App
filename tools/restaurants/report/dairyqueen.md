# dairyqueen : Dairy Queen

- **Result:** included.
- **source:** https://www.dairyqueen.com/en-us/nutrition/food-treats/ ("Nutrition Facts & Allergy Information
  For Food & Treats", linked from https://www.dairyqueen.com/en-us/nutrition/).
- **asOf:** 2024-08. The page itself prints "Nutrition and allergy information is current as of August 26,
  2024". That is the date on the source, so it is used, although the page was fetched live on 2026-11-30 and
  already lists newer items. The date line looks stale; see "double-check" below.
- **evidence:** transcribed. `curl -A 'Mozilla/5.0'` gets HTTP 403 (Cloudflare "Attention Required") on every
  dairyqueen.com URL tried (nutrition index, food-treats, menu, a guessed PDF path). The page was read with
  `mcp__Firecrawl__firecrawl_scrape` (live fetch, markdown). The tool's full response is kept unchanged in
  `raw/dairyqueen/firecrawl_food-treats.json`; its markdown, unchanged, with the URL on top, is
  `raw/dairyqueen/scraped.md`. `build/dairyqueen.py` reads the numbers from that file by code.
- **Menu items:** 50 in 9 groups (Signature Stackburgers, Chicken & Salads, Hot Dogs, Snacks and Sides, Sauces
  and Dips, Blizzard Treats, Shakes & Frozen Beverages, Sundaes, Cones). `build`: not present (not a builder
  chain).
- **Validator:** `OK dairyqueen | menu items 50 | builder items 0 | warnings 0`

## Things a reader should know

- Blizzards: 11 flavors from the page's standing "Blizzard Treats" table, each with Mini, Small, Medium and
  Large (Oreo Cookie, Reese's Peanut Butter Cups, Chocolate Chip Cookie Dough, M&M's, Butterfinger, Heath,
  Snickers, Turtle Pecan Cluster, Choco Brownie Extreme, and the two "Royal" filled Blizzards). These are all
  the flavors in that table. Limited-time Blizzards (Peppermint Bark, Peanut Butter Blossom) were skipped.
- Sodium is published and included. The page publishes no serving sizes or weights, so there is no `serv`.
- The page prints its tables twice (a food + treats listing, then a treats-only listing). Only the first is
  read; the duplicated rows checked carry the same numbers.
- Sizes pulled from another table of the same page: Chicken Strips 2 pc and Kids' Fries come from the
  "Kids' Meals" table.
- Skipped: "Limited Time" and "Local Favorites" tables, DQ Cakes, Orange Julius drinks and smoothies, 6-pack
  novelties, packaged chips, the less common shake/sundae flavors, Misty Freeze, Coffee Coolers.
- **Double-check:** (1) the asOf date, as noted above. (2) DQ's own product page for the Heath Blizzard
  (seen in a search excerpt of https://www.dairyqueen.com/en-us/menu/heath-blizzard-treat/) shows 370 cal /
  15 g fat / 53 g carbs / 8 g protein, while this nutrition table prints 360 / 14 / 52 / 8 for the Mini. So
  DQ's two official pages differ slightly; the table values are the ones used. (3) These numbers came through
  a scraper, so opening the page in a browser and checking a few rows is worth doing.

## Spot checks (out/dairyqueen.json against raw/dairyqueen/scraped.md)

Raw columns: calories | fat calories | fat | sat | trans | chol | sodium | carb | fiber | sugars | protein.

1. Original Cheeseburger, Double: raw line 39 `570 | 300 | 34 | 15 | 1.5 | 100 | 1530 | 38 | 1 | 8 | 29` -> k 570, f 34, na 1530, c 38, p 29. Match.
2. Chicken Strip Basket, 4 pc: raw line 49 `1020 | 430 | 48 | 8 | 0 | 60 | 2120 | 111 | 6 | 3 | 35` -> k 1020, f 48, na 2120, c 111, p 35. Match.
3. Fries, Regular: raw line 91 `280 | 110 | 13 | 2 | 0 | 0 | 590 | 36 | 3 | 0 | 5` -> k 280, f 13, na 590, c 36, p 5. Match.
4. Oreo Cookie Blizzard, Medium: raw line 151 `820 | 270 | 30 | 16 | 1 | 65 | 390 | 121 | 1 | 94 | 17` -> k 820, f 30, na 390, c 121, p 17. Match.
5. Hot Fudge Sundae, Small: raw line 261 `300 | 90 | 10 | 8 | 0 | 25 | 125 | 46 | 0 | 36 | 6` -> k 300, f 10, na 125, c 46, p 6. Match.
   Also Vanilla Cone, Medium: raw line 290 `320 | 90 | 10 | 6 | 0 | 30 | 130 | 50 | 0 | 36 | 8` -> k 320, f 10, na 130, c 50, p 8. Match.
