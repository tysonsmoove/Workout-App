# wingstop : Wingstop

- **Included** (food only; beverages left out, see below).
- **source:** https://www.wingstop.com/nutrition (official "Nutritional Facts" page). Its "Nutritional Facts" link is the PDF that was
  downloaded and parsed: https://s3.amazonaws.com/wingstop.com/assets/static/WSR18-0009-Corporate-NutritionalGuide-JumboWings-HR_OFFICAL.pdf
  (Wingstop's own storage bucket, named wingstop.com).
- **How it was reached:** wingstop.com is a JavaScript app, curl returns only the shell (`raw/wingstop/nutrition-shell.html`). The page was
  rendered once with Firecrawl to read the PDF link (`raw/wingstop/nutrition-page-link.txt`). The PDF downloaded with plain curl (HTTP 200, 440,958 bytes).
- **asOf:** 2026-11. The PDF prints no date, so this is the fetch month (fetched 2026-11-30). The file's metadata says it was created 2025-04-11.
- **evidence:** downloaded. Raw: `NutritionalGuide.pdf`, `NutritionalGuide.txt` (pdftotext -layout). Build: `build/wingstop.py`.
- **Items:** 16 menu items in 4 groups, holding 69 published rows: Classic Wings, Boneless Wings, Chicken Tenders and Chicken Sandwich each
  have 13 flavor variants; 5 sides with Regular / Large; veggie sticks, brownie, 4 dips. No `build` (not a builder chain).
- **Validator:** `OK wingstop | menu items 16 | builder items 0 | warnings 1` (warning: "only 16 menu items (aim for 20 to 60)").
  Checked: this is the whole food menu in the guide. Flavors are variants of four products, not separate items.

## Notes for the reader

- **Wings, boneless wings and tenders are per single piece** ("1ea"). The app must multiply by the count ordered.
- The Chicken Sandwich is per sandwich, by flavor.
- Dips are per 3.25 oz cup. Fries: Regular 10 oz, Large 18 oz. Fried Corn: 5 or 10 pieces.
- Sodium is published and included. Serving text is copied as printed ("1ea (38.77g)").
- **Beverages left out.** The PDF's beverage table has no protein column (only calories, fat, saturated fat, sugars, sodium, carbs), and the
  file format requires protein. Nothing was filled in.
- The flavor tables' headers are garbled in the text extraction for three of the four tables. The build script assigns tables by their order
  in the PDF (Classic Wings, Boneless Wings, Chicken Tenders, Chicken Sandwich) and asserts each row sits between the right section titles;
  serving weights agree (about 30-40 g wing, 27-34 g boneless, 58-76 g tender, 241-313 g sandwich). Worth one look at the PDF by eye.
- The guide may be older than the current menu (file from April 2025; file name still says "WSR18"). Newer flavors or items on the menu that
  are not in the PDF are not included.

## Spot checks (out value = `NutritionalGuide.txt` row; row order: serving, cal, fat, sat, trans, chol, sodium, carb, fiber, sugars, add sugars, protein, ...)

1. Classic Wings, Lemon Pepper: 1ea (34.91g), 120 cal, F 8, Na 210, C 0, P 10. Raw `Lemon Pepper 1ea (34.91g) 120 8 2 0 45 210 0 0 0 0 10 ...`. Match.
2. Boneless Wings, Plain: 1ea (27.14g), 80 cal, F 4.5, Na 230, C 6, P 4. Raw `Plain 1ea (27.14g) 80 4.5 1 0 10 230 6 0 0 0 4 ...`. Match.
3. Chicken Tenders, Spicy Korean Q: 1ea (74.51g), 170 cal, F 7, Na 680, C 16, P 10. Raw `Spicy Korean Q 1ea (74.51g) 170 7 1 0 30 680 16 0 6 5 10 ...`. Match.
4. Chicken Sandwich, Plain: 1ea (241g), 610 cal, F 24, Na 1720, C 66, P 32. Raw `Plain 1ea (241g) 610 24 4.5 0 80 1720 66 2 10 8 32 ...`. Match.
5. Seasoned Fries, Large: 18oz (346g), 900 cal, F 37, Na 1060, C 126, P 14. Raw `Seasoned Fries Large 18oz (346g) 900 37 7 0 0 1060 126 0 6 3 14 ...`. Match.
6. Ranch Dip: 3.25oz Cup (85g), 320 cal, F 34, Na 870, C 2, P 1. Raw `Ranch Dip 3.25oz Cup (85g) 320 34 5 0 35 870 2 0 2 0 1 ...`. Match.
