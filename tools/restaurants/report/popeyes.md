# popeyes : Popeyes

- **Included.**
- **source:** https://www.popeyes.com/nutritional-information (official "Nutrition & Allergen Information" page). It links the PDF that was
  downloaded and parsed: https://plk-use1-prod.sites.rbictg.com/nutrition/PLK_Nutrition.pdf (rbictg.com is the platform of Popeyes' parent
  company that serves popeyes.com; the link is in Popeyes' own page content).
- **How it was reached:** popeyes.com is a JavaScript app, so curl returns only a shell (`raw/popeyes/nutrition-shell.html`). The page content
  comes from the site's own CMS; the page definition with the PDF link was downloaded from it by curl (`raw/popeyes/q_staticpage_nutrition.json`)
  and the rendered page was also checked once with Firecrawl (same two links). The PDF downloaded with plain curl (HTTP 200, 272,318 bytes).
- **asOf:** 2026-11. Printed on the PDF: title "Popeyes USA Nutrition Guide November 2026", footer on each page, and the note
  "is current as of November 2026". (PDF file created 2026-10-23.)
- **evidence:** downloaded. Raw: `PLK_Nutrition.pdf`, `PLK_Nutrition.txt` (pdftotext -layout). Build: `build/popeyes.py`.
- **Items:** 57 menu items in 12 groups (the PDF's own sections). All 69 data rows of the PDF were parsed; only Coffee (all zeros) was not used.
  No `build` (not a builder chain).
- **Validator:** `OK popeyes | menu items 57 | builder items 0 | warnings 0`

## Notes for the reader

- Column order in the PDF: Portion Size, Calories, Calories from Fat, Total fat, Saturated Fat, Trans Fat, Cholesterol, Sodium, Total Carb,
  Dietary Fiber, Total Sugar, Protein. Sodium is published and included.
- The PDF gives portions only as "1", "Reg", "Lg", "3 Pieces" and so on: no weights and no fluid ounces. `serv` uses that text; for "1" I wrote the
  obvious unit ("1 sandwich", "1 wrap", "1 pie", "1 piece", "1 biscuit") or left `serv` out (sauces, breakfast items, jalapeño).
- Beverages are listed in one size only ("Reg"), with no ounces. Larger sizes are not published in this guide.
- Signature Chicken and Tenders rows are "Classic or Spicy": one set of numbers for both, as published.
- Breakfast is marked "* Not available at all locations" in the PDF.
- Kids Meals rows are the entrée only ("see reg sides, kids beverages and sauces as listed"). The kids "Leg - Classic" row (190 cal, 11 g fat, 350 mg sodium)
  differs from the Signature Chicken leg row (200 cal, 12 g fat, 540 mg sodium); both are copied as published.
- The page text still says "(Size 188KB PDF)" while the file is 272 KB, and the PDF's internal title metadata says "Nutrition FEBRUARY 2023"
  (a stale title on a file created 2026-10-23); the printed date is November 2026.

## Spot checks (out value = `PLK_Nutrition.txt` row; row order: cal, cal from fat, fat, sat, trans, chol, sodium, carb, fiber, sugar, protein)

1. Signature Chicken, Thigh: 490 cal, F 34, Na 1120, C 18, P 25. Raw `THIGH (EACH) 1 490 310 34 15 1 110 1120 18 1 0 25`. Match.
2. Tenders - Blackened, 5 Pieces: 280 cal, F 9, Na 1430, C 4, P 47. Raw `TENDERS - BLACKENED 5 Pieces 280 80 9 4 0 140 1430 4 1 0 47`. Match.
3. Chicken Sandwich - Spicy: 700 cal, F 42, Na 1470, C 50, P 28. Raw `CHICKEN SANDWICH-SPICY 1 700 380 42 14 1.5 90 1470 50 2 8 28`. Match.
4. Cajun Fries, Large: 740 cal, F 41, Na 1720, C 86, P 9. Raw `CAJUN FRIES Lg 740 370 41 18 2 35 1720 86 8 1 9`. Match.
5. Sweet Heat sauce: 70 cal, F 0, Na 290, C 19, P 0. Raw `SWEET HEAT 1 70 0 0 0 0 0 290 19 0 16 0`. Match.
6. Egg & Sausage Biscuit: 690 cal, F 45, Na 1520, C 43, P 20. Raw `EGG & SAUSAGE BISCUIT 1 690 410 45 22 0 160 1520 43 1 2 20`. Match.
7. Frozen Premium Lemonade, Regular: 430 cal, F 0, Na 5, C 111, P 0. Raw `FROZEN PREMIUM LEMONADE Reg 430 0 0 0 0 0 5 111 0 105 0`. Match.
