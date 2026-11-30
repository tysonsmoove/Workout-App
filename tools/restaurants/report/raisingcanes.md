# raisingcanes : Raising Cane's

- **Included.**
- **source:** https://www.raisingcanes.com/allergens/ (the official "Allergen and Nutrition" page). It embeds this PDF from the chain's own
  CMS host, which is what was downloaded and parsed:
  https://raisingcanes.cdn.prismic.io/raisingcanes/IxTKraMRo_HyNWx2_Allergen%26NutritionalInformation_ALL_DIGITAL_8.26.pdf
- **How it was reached:** www.raisingcanes.com answers 403 to curl from this container ("site is temporarily unavailable", every URL tried:
  /nutrition, /menu, /nutrition-allergens/, /allergens/, /page-data/allergens/page-data.json, order.raisingcanes.com). The page was read once
  with Firecrawl only to find the PDF link (saved in `raw/raisingcanes/allergens-page-links.txt`). The PDF itself downloaded with plain curl (HTTP 200, 289,447 bytes).
- **asOf:** 2026-08. Printed in the PDF footer on every page: "AUGUST 2026 | Nutritional & Allergen Information (WEB)" (PDF created 2026-08-06).
- **evidence:** downloaded. Raw: `allergen-nutrition-2026-08.pdf`, `allergen-nutrition-2026-08.txt` (pdftotext -layout),
  `page1-bbox.html` (pdftotext -bbox, used to confirm the order of the rotated column headers). Build: `build/raisingcanes.py`.
- **Items:** 35 menu items in 4 groups (Individual Items, Combination Meals, Drinks, Condiments). No `build` (not a builder chain).
- **Validator:** `OK raisingcanes | menu items 35 | builder items 0 | warnings 0`

## Notes for the reader

- Column order in the PDF: Serving Size, Total Calories, Total Fat, Sat Fat, Trans Fat, Cholesterol, Sodium, Carbs, Dietary Fiber, Sugar,
  Protein, Allergen. The headers are printed diagonally; the order was confirmed from their x positions.
- "<1 g" becomes 0.5 (Honey Mustard protein, Pepsi Zero Large carbs). Sodium is published and included.
- Drinks are "[excluding ice]" per the PDF, sizes Kid's 12 fl oz / Regular 22 fl oz / Large 32 fl oz. Gallon jugs left out. Fountain brands
  vary by restaurant (the PDF lists both Coca-Cola and Pepsi families); a common subset is kept.
- **Combination Meals:** the PDF gives one number per combo ("1 Combo"). The chain's menu page shows a range for each combo that starts at
  about the same number (3 Finger Combo "1050 - 1480 Cal" including the drink), so the PDF combo rows are the food without a drink.
- **Possible inconsistencies inside the chain's own material (kept the dated PDF's numbers, nothing adjusted):**
  - The website menu page (seen through Firecrawl search excerpts, not saved as a source) shows Crinkle-Cut Fries 400 Cal, Coleslaw 100 Cal,
    Sandwich 780 Cal; the August 2026 PDF says 420, 90 and 810.
  - Adding the PDF's individual rows for a 3 Finger Combo (3 fingers, fries, sauce, toast) gives 1150 cal, the PDF's combo row says 1050.
    Box Combo: parts add to 1370, combo row says 1270. The combo rows may be older than the item rows.
- Left out: Box Combo - The Posty Way, the two regional Kid's Combos (Louisville KY, Maryland), jugs, sugar / sweetener / salt / pepper
  packets, lemon wedge, hot sauce, mayonnaise, and the less common fountain flavors.

## Spot checks (out value = `allergen-nutrition-2026-08.txt` row)

1. Chicken Finger, 1.9 oz (55 g): 130 cal, F 6, Na 230, C 5, P 12. Raw row: `130  6  1  0  35  230  5  <1g  0  12`. Match.
2. Texas Toast, 1.7 oz (47 g): 150 cal, F 4.5, Na 300, C 23, P 4. Raw row: `150  4.5  2  0  < 5 mg  300  23  2  4  4`. Match.
3. Box Combo, 1 Combo: 1270 cal, F 70, Na 2360, C 99, P 60. Raw row: `1270  70  10  0  165  2360  99  11  16  60`. Match.
4. Lemonade, Large 32 fl oz: 420 cal, F 0, Na 35, C 111, P 0. Raw row: `420  0  0  0  0  35  111  0  107  0`. Match.
5. Honey Mustard, 1.7 oz (48 g): 140 cal, F 8, Na 240, C 16, P 0.5. Raw row: `140  8  2  0  10  240  16  <1g  13  <1g`. Match ("<1g" protein to 0.5).
6. Dr Pepper, Regular 22 fl oz: 260 cal, F 0, Na 80, C 72, P 0. Raw row: `260  0  0  0  0  80  72  0  70  0`. Match.
