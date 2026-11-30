# Dunkin'

- **Result:** included.
- **source:** https://www.dunkindonuts.com/en/menu/nutrition ("Get Nutrition PDF" link on that page), PDF:
  https://assets.ctfassets.net/ubkcphxhphh0/7rROjtYxvOHQdLBTpamhuC/bbe6e300983a1fb1b5beb76ab4879556/DD_W8_nutrition_guide.pdf
  (ctfassets.net is the asset host of Dunkin's own site; the link is in `raw/dunkin/nutrition_page.html`).
  `https://www.dunkindonuts.com/content/dam/dd/pdf/nutrition.pdf` now returns the HTML page, not a PDF.
- **asOf:** 2026-10. The PDF's first line: "The information below was last updated on 10-28-2026."
- **evidence:** downloaded (plain curl, 200, 49-page PDF). `raw/dunkin/` holds the PDF, `pdftotext -layout` text
  (`.txt`) and `pdftotext -tsv` word positions (`.tsv`). `build/dunkin_parse.py` assigns each printed number to
  its column by x position; `build/dunkin.py` holds the pick list (PDF row names only, no numbers).
- **Items:** 69 menu items. `build` not present (not a builder chain).
- **Validator:** `OK dunkin | menu items 69 | builder items 0 | warnings 0`

## Notes

- Only the main guide (PDF pages 13-49) is used. Pages 1-12 are headed "Limited Time Products" and are skipped.
- Drinks are per size (Small, Medium, Large; Extra Large too for hot coffee and hot chocolate) as variants.
  The PDF gives no fl oz for sizes, so variants have no `serv`.
- Dunkin' prints each milk or add-in as its own row ("Iced Latte with Oatmilk", "Hot Coffee with Cream"), so
  they are separate items, not `m` variants. Published milks for plain latte: whole, skim, oatmilk, almondmilk.
  Flavored lattes are published with whole and skim milk only; the whole-milk rows are in the file.
- Skipped: regional sections, kosher sandwiches, most of the 57 donuts and the swirl-flavor permutations
  (near-duplicates), Coolatta, packaged tea, hot tea (PDF: "no nutritional significance").
- "Coffee Chiller" is the PDF's name for the frozen coffee drink.
- Sodium is published for all items. "1,260" style numbers are read as 1260.
- The PDF has one garbled row name ("Matcha Iced Latte with Skim +H567+H563"); not used.
- Worth a look: the pick list is my choice of "core" items; popular flavors not included can be added by name.

## Spot checks (out vs `raw/dunkin/DD_W8_nutrition_guide.txt`)

1. Glazed Donut, 1 donut: 240 / p4 / c33 / f11 / na270. PDF line 3281: 240, fat 11, sodium 270, carb 33, protein 4. OK.
2. Hot Coffee with Cream, Medium: 90 / p2 / c1 / f9 / na40. PDF line 4387: 90, 9, 40, 1, 2. OK.
3. Iced Latte with Oatmilk, Large: 180 / p3 / c32 / f5 / na200. PDF line 6179: 180, 5, 200, 32, 3. OK.
4. Bacon, Egg and Cheese on a Plain Bagel: 540 / p24 / c67 / f19 / na1260. PDF line 7430: 540, 19, 1,260, 67, 24. OK.
5. Original Hot Chocolate, Extra Large: 500 / p4 / c89 / f15 / na480. PDF line 4163: 500, 15, 480, 89, 4. OK.
6. Hash Browns, 6 pieces: 110 / p1 / c13 / f6 / na360. PDF line 3815: 110, 6, 360, 13, 1. OK.
