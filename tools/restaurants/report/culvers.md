# Culver's (culvers)

- Result: INCLUDED. Cheese curds are included (Wisconsin Cheese Curds, Medium and Large).
- source: https://cdn.culvers.com/menu/docs/guide-nutrition-allergen.pdf (Culver's own "Nutrition & Allergen Guide" PDF on Culver's CDN).
- asOf: 2025-07. The PDF footer prints "7/2025" (and "© 2025"). The file on the CDN was last modified 2026-01-15.
- evidence: downloaded (curl, then pdftotext -layout). `raw/culvers/guide-nutrition-allergen.pdf` and `.txt`.
- Items: 61 menu items in 9 groups. `build`: not applicable.
- Notes for a reader:
  - The interactive guide at https://www.culvers.com/nutrition-and-allergen-guide and the "nutrition" link on each culvers.com item page are hosted by Nutritionix (a third party), so they were NOT used. culvers.com item pages themselves carry calories only. The PDF is the only first-party source of full numbers, and it is 16 months old: newer items may be missing and recipes may have changed. Worth a double-check.
  - Column order was confirmed on the rendered page header (Calories, Total Fat, Sat Fat, Trans Fat, Cholesterol, Sodium, Carbohydrate, Dietary Fiber, Sugar, Protein), because the header text is rotated and does not extract.
  - PDF footnotes: Dinners (*) count only the protein, lemon wedge, dinner roll and butter, not the two sides. Shrimp basket (**) counts only the shrimp and lemon wedge.
  - Soups and some sides are listed by size ("Medium"); Concrete Mixer rows are the plain custard base before mix-ins.
  - Serving weights are not published; no `serv`.

## Spot checks (out vs raw/culvers/guide-nutrition-allergen.txt)

1. Wisconsin Cheese Curds, Medium: 490 cal, P 17, C 46, F 27, Na 1520. Line 644 matches.
2. The Culver's Deluxe, Double: 820 / 41 / 42 / 53 / 1240. Line 318 matches.
3. Crispy Chicken Sandwich: 690 / 28 / 65 / 35 / 1590. Line 335 matches.
4. Crinkle Cut Fries, Medium: 350 / 4 / 50 / 14 / 650. Line 630 matches.
5. Vanilla Custard, Dish, 2 scoop: 600 / 11 / 60 / 35 / 160. Line 958 matches.
6. Culver's Root Beer, Medium: 300 / 0 / 81 / 0 / 150. Line 1567 matches.
7. ButterBurger, Single (390 / 20 / 38 / 17 / 480) also matches the rendered PDF page image.
