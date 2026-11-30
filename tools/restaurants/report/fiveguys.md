# Five Guys (fiveguys)

- Result: INCLUDED, but as published components only (read the note below).
- source: https://www.fiveguys.com/wp-content/uploads/2025/07/five-guys-us-nutrition-allergen-guide-english-1-final.pdf (official "Nutrition & Allergen Information, USA" PDF, linked from https://www.fiveguys.com/nutritional-allergy-information/).
- asOf: 2026-11 = fetch month. The PDF prints no date. File metadata says modified 2026-09-02; the URL folder is 2025/07.
- evidence: downloaded (curl got the PDF with 200; the HTML pages returned 403 to curl). `raw/fiveguys/nutrition.pdf` and `nutrition.txt` (pdftotext -layout).
- Items: 47 in 7 groups (the PDF's own sections). `build`: not applicable (not in the builder list).
- IMPORTANT: Five Guys does not publish protein/carbs/fat for assembled burgers. The PDF lists each component (Hamburger Patty, Bun, Cheese slice, Bacon, each topping, shake base, each mix-in). The website menu shows calories only for assembled burgers (for example Hamburger 840 Cal, Cheeseburger 980, Little Hamburger 540 on https://www.fiveguys.com/menu/burgers/). I did not add components together, because that would be a computed number, not a published one. So this file has no "Cheeseburger" item; a user logs patty + bun + cheese + toppings. Decide whether the app wants this chain in that form.
- Other notes:
  - "Hamburger Patty" is one patty (65 g); a regular burger has two, a Little burger one.
  - Where the PDF lists two suppliers (bacon, cheese, mayo, hot dog) both rows are kept with the PDF's supplier label.
  - Shake = "Vanilla Shake Base" plus mix-ins (regular-size rows used; the PDF also has mini-shake rows, left out).
  - Fries: Mini size left out because the PDF labels the Mini Cajun row "Mini Five Guys Style" (source typo); Little, Regular, Large kept.
  - "<1" in the PDF is stored as 0.5.
  - Validator warning: Hamburger Patty 302 cal vs 4p+4c+9f = 217. The PDF row really says 302 cal, 17 g fat, 16 g protein; kept as published.
  - Fountain drinks are not in the PDF.

## Spot checks (out vs raw/fiveguys/nutrition.txt)

1. Hamburger Patty: 65 g, 302 cal, P 16, C 0, F 17, Na 50. Line 22 matches.
2. Five Guys Style Fries, Regular: 411 g, 953 cal, P 15, C 131, F 41, Na 962. Line 35 matches.
3. Ketchup: 17 g, 30 cal, P 0, C 5, F 0, Na 160. Line 53 matches.
4. Vanilla Shake Base: 315 g, 524 cal, P 10, C 65, F 25, Na 317. Line 66 matches.
5. Shake Mix-In: Peanut Butter: 50 g, 322 cal, P 9, C 9, F 29, Na 218. Line 79 matches (regular-shake section, not the mini row on line 98).
6. Five Guys Sauce: 35 g, 169 cal, P 0.5 ("<1"), C 4, F 15, Na 300. Line 113 matches.
