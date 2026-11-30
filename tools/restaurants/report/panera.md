# panera : Panera Bread

- **Result:** included.
- **source:** https://www.panerabread.com/content/dam/panerabread/documents/c10-26-nutrition-guide.pdf
  (the "United States Nutrition Information Guide PDF" linked from
  https://www.panerabread.com/en-us/menu/nutritious-eating/allergen-and-nutrition-information.html)
- **asOf:** 2026-11. Every page of the PDF prints "Effective: 11/4/2026 Edition: 1".
- **evidence:** transcribed. `curl -A 'Mozilla/5.0'` gets HTTP 403 "Access Denied" (Akamai) on every
  panerabread.com URL tried (the PDF, the older `.../documents/nutrition/Panera-Nutrition.pdf` path, the
  nutrition page). The PDF was read with `mcp__Firecrawl__firecrawl_scrape` (36 pages). The tool's full
  response is kept unchanged in `raw/panera/firecrawl_c10-26-nutrition-guide.json`; its markdown, unchanged,
  with the URL on top, is `raw/panera/scraped.md`. `build/panera.py` reads the numbers from that file by code.
- **Menu items:** 62 in 9 groups (Bagels & Spreads, Breakfast, Sandwiches, Salads, Market Bowls, Soups & Mac,
  Sides, Pastries & Sweets, Drinks). `build`: not present (Panera is not a builder chain).
- **Validator:** `OK panera | menu items 62 | builder items 0 | warnings 0`

## Things a reader should know

- Sandwiches, salads and market bowls are published as Half and Whole; soups and mac as Cup, Bowl and Bread
  Bowl. These are variants. Sodium is published and included.
- The PDF-to-markdown conversion is not perfect: on 8 of the 36 pages the scraper shifted columns or merged
  rows. The build script uses a row only when it is structurally clean (name, serving, 12 value cells) and
  passes consistency checks (calories-from-fat against fat grams, saturated fat <= fat, sugar and fiber <=
  carbohydrate), and stops if a picked row is missing, repeated with different numbers, or fails a check.
  74 source rows were unusable and are simply not picked. Items left out for this reason:
  Cream of Chicken & Wild Rice soup (its labels were lost on the page), Bacon Mac & Cheese Bread Bowl (label
  repeated on three different rows), Madagascar Vanilla Latte 20 fl oz (shifted row), plain brewed coffee
  (shifted rows), all salad dressings.
- Because the numbers came through a scraper and not a direct download, a human check of a few rows against
  the PDF opened in a browser is worth doing. As a cross-check, eight rows that also appeared in an
  independent scrape of the previous edition (`c8-26-nutrition-guide.pdf`, effective 9/2/2026: Mac & Cheese
  Cup, Broccoli Cheddar Cup, Chocolate Chipper Cookie, Caesar Salad Half, Tuna Salad Half, Sweet Iced Tea
  20 fl oz, Grilled Cheese Whole, Tropical Green Smoothie) carry the same numbers.
- Seasonal rows in the guide (pumpkin spice, peppermint, pistachio drinks, Autumn Squash soup, holiday
  cookies), catering, group sizes, "Drive Thru ... with Ice" duplicates, bottled drinks, kids' items and
  Salad Stuffers were skipped. "Half" for the Turkey & Cheddar sandwich comes from a name the PDF wraps over
  two lines ("Turkey & Cheddar on Country Rustic" / "Sourdough - Half"); the script joins them.

## Spot checks (out/panera.json against raw/panera/scraped.md)

Columns in the raw row: serving | calories | cal from fat | fat | sat | trans | chol | sodium | carb | fiber | sugar | protein.

1. Cinnamon Crunch Bagel: raw line 14 `1 Bagel | 430 | 60 | 7 | 4 | 0 | 0 | 460 | 78 | 3 | 25 | 13` -> k 430, f 7, na 460, c 78, p 13. Match.
2. Bacon Turkey Bravo Sandwich on Tomato Basil, Whole: raw line 712 `1 Sandwich | 860 | 360 | 39 | 13 | 0.5 | 140 | 2430 | 80 | 6 | 14 | 47` -> k 860, f 39, na 2430, c 80, p 47. Match.
3. Fuji Apple Chicken Salad, Half: raw line 615 `1/2 Salad | 350 | 200 | 22 | 4 | 0 | 40 | 890 | 24 | 3 | 16 | 14` -> k 350, f 22, na 890, c 24, p 14. Match.
4. Mac & Cheese, Bowl: raw line 824 `About 2 Cups | 980 | 580 | 64 | 32 | 2 | 165 | 2300 | 68 | 0 | 15 | 32` -> k 980, f 64, na 2300, c 68, p 32. Match.
5. Mocha Latte, 20 fl oz: raw line 435 `20 fl oz (591 mL) | 430 | 100 | 11 | 7 | 0 | 40 | 210 | 69 | 2 | 48 | 13 | 137(caffeine)` -> k 430, f 11, na 210, c 69, p 13. Match.
   Also Kitchen Sink Cookie: raw line 583 `1 Cookie | 810 | 380 | 42 | 26 | 1 | 65 | 840 | 100 | 3 | 56 | 7` -> k 810, f 42, na 840, c 100, p 7. Match.
