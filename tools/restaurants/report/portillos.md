# portillos : Portillo's

- **Result:** included.
- **source:** https://www.portillos.com/assets/1/6/Nutrition_and_Allergen_Information_9.29.26.pdf
  (the PDF linked from https://www.portillos.com/nutrition/; page HTML kept as `raw/portillos/nutrition.html`).
- **asOf:** 2026-09. No date is printed inside the PDF. The file name is dated 9.29.26 and the PDF metadata
  says it was created on 2026-09-29, so that month is used.
- **evidence:** downloaded (curl, then `pdftotext -layout`). `build/portillos.py` reads the numbers from the text.
- **Menu items:** 58 in 11 groups (Beef & Sausage Sandwiches, Portillo's Bowls, Hot Dogs, Burgers, Chicken &
  Fish, Salads, Side Orders, Barnelli's Entrees & Ribs, Homemade Desserts, Shakes, Drinks). `build`: not
  present (not a builder chain).
- **Validator:** `OK portillos | menu items 58 | builder items 0 | warnings 0`

## Things a reader should know

- Portillo's publishes unrounded numbers (693 calories, 1237 mg sodium). They are copied as printed.
- Sodium is published and included. The PDF prints no serving weights; desserts are labeled "(1 Serving)",
  drinks and shakes only Regular / Large, so most rows have no `serv`.
- Column order used: total calories, fat calories, total fat, saturated fat, trans fat, cholesterol, sodium,
  total carbs, fiber, sugars, protein (then vitamins and minerals, not used). The rotated header words do not
  come out of the PDF in column order, so the order was confirmed with the numbers: fat calories = 9 x fat on
  every row checked, and calories match 4p + 4c + 9f (validator raised no warning on any of the 58 items).
- Source values that look odd but are what the PDF prints: French Fries (Regular) 54 mg sodium and (Large)
  77 mg (fries are listed unsalted, it seems); Classic Beef Bowl 0 g carbohydrate and 230 mg sodium.
  Worth a human look.
- Left out on purpose: Cheese Sauce (the Regular row prints 7 g protein / 0 g carbs and the Jumbo row 2 g
  protein / 9 g carbs for the same 9 g fat, which looks like a misprint), French Fries and Onion Rings
  "Jumbo" (2415 and 1590 calories, a shareable size), Chicken Tenders 20 piece.
- Skipped: Limited Time Offerings, breakfast and breakfast drinks (few locations), kids' meals, "Nudies"
  (bare proteins), breads, add-ons, dressings on their own, cake shakes other than Chocolate Cake Shake.
- The PDF spells "Stawberry Shake"; the display name is "Strawberry Shake".

## Spot checks (out/portillos.json against raw/portillos/nutrition.txt)

Raw columns: calories | fat calories | fat | sat | trans | chol | sodium | carbs | fiber | sugars | protein | ...

1. Italian Beef, Regular: raw line 108 `693 308 34 14 0 81 1237 59 0 2 33` -> k 693, f 34, na 1237, c 59, p 33. Match.
2. Hot Dog with Everything, Jumbo: raw line 330 `462 233 26 9 0 55 2062 40 2 14 19` -> k 462, f 26, na 2062, c 40, p 19. Match.
3. Hamburger, Double: raw line 443 `921 457 51 16 0 198 1918 50 3 8 62` -> k 921, f 51, na 1918, c 50, p 62. Match.
4. Chopped Salad, With dressing: raw line 668 `846 489 54 16 0 135 1962 45 6 14 42` -> k 846, f 54, na 1962, c 45, p 42. Match.
5. Portillo's Famous Chocolate Cake: raw line 1503 `718 329 37 11 0 119 780 86 4 64 6` -> k 718, f 37, na 780, c 86, p 6. Match.
   Also Chocolate Cake Shake, Regular: raw line 1992 `846 226 25 10 0 88 738 138 2 114 13` -> k 846, f 25, na 738, c 138, p 13. Match.
