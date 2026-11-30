# arbys : Arby's

- **Result:** included.
- **source:** https://assets.ctfassets.net/30q5w5l98nbx/6CplhZeKpu7X9ts2pSE3Lg/624b24407875e1dbdf6f07f0da28897e/Arbys_Nutritional_and_Allergen_NOV_2026.pdf
  This is the "Nutrition & Allergen Guide" PDF that https://www.arbys.com/nutrition/ links to (Arby's own
  Contentful asset host). The page HTML is kept as `raw/arbys/nutrition.html`.
- **asOf:** 2026-10. The PDF footer says "This information is effective as of October 2026". (The file name
  and PDF title say "NOV 2026"; the printed effective date was used.)
- **evidence:** downloaded (curl, then `pdftotext -layout`). `build/arbys.py` reads the numbers from the text.
- **Menu items:** 61 in 10 groups (Slow Roasted Beef, Arby's Cheesesteaks, Crispy Chicken, Crafted Sandwiches,
  Sliders & Wraps, Signature Sides, Sauces, Breakfast, Shakes & Desserts, Drinks). `build`: not present
  (Arby's is not a builder chain).
- **Validator:** `OK arbys | menu items 61 | builder items 0 | warnings 0`

## Things a reader should know

- Sodium is published and included. `serv` is the serving weight in grams as printed (food rows). Fountain
  drinks have only a size label in the PDF (Small, Med, Large, XL, "with 50% ice fill"), no ounces, so drink
  variants carry no `serv`.
- Column order (weight, calories, calories from fat, fat, saturated, trans, cholesterol, sodium, carbohydrate,
  fiber, sugars, protein) was checked against the x positions of the header words in the PDF.
- Two drink rows in the PDF look like misprints and were left out instead of being corrected:
  Classic Lemonade Large is printed as 400 calories / 103 g carbohydrate (more than its XL, 320 / 84, and equal
  to the Strawberry Lemonade XL row), and Sprite XL is printed with the same numbers as Sprite Large
  (250 / 68 / 130 mg). Mello Yello Medium is printed with 0 g carbohydrate at 200 calories and was not picked.
- Curly Fries Small is printed twice: 570 mg sodium in the Value Menu table, 560 mg in the Kids Menu table.
  The Value Menu row is used.
- Sizes pulled from other tables of the same PDF: Small fries come from the Value Menu table, Chicken
  Tenders (2) and Potato Cakes (2) from the Kids Menu table.
- Breakfast rows are marked in the PDF as "may not be available at all Arby's restaurants".
- Skipped: the "Limited Time Offers" table, the "Optional/Regional" table (ArbyQ, Super Roast Beef, Arby's
  Melt...), toppings, the remaining kids' drinks and the less common fountain flavors.

## Spot checks (out/arbys.json against raw/arbys/Arbys_Nutritional_and_Allergen_NOV_2026.txt)

Raw columns: weight | calories | cal from fat | fat | sat | trans | chol | sodium | carb | fiber | sugars | protein.

1. Classic Roast Beef: raw line 153 `154 360 120 14 5 0.5 50 970 37 2 5 23` -> k 360, f 14, na 970, c 37, p 23. Match.
2. Curly Fries, Large: raw line 254 `170 550 260 29 4 0 0 1250 65 6 0 6` -> k 550, f 29, na 1250, c 65, p 6. Match.
3. Mozzarella Sticks, 6 pieces: raw line 265 `206 650 310 35 14 1 55 2110 56 3 4 29` -> k 650, f 35, na 2110, c 56, p 29. Match.
4. Jamocha Shake, Medium: raw line 344 `490 700 180 20 13 0 65 420 116 1 97 15` -> k 700, f 20, na 420, c 116, p 15. Match.
5. Bacon, Egg & Cheese Biscuit: raw line 800 `166 470 250 28 14 0 145 1720 37 1 4 18` -> k 470, f 28, na 1720, c 37, p 18. Match.
   Drink row check, Sprite Large: raw line 634 `Large 250 0 0 0 0 0 130 68 1 68 0` -> k 250, f 0, na 130, c 68, p 0. Match.
