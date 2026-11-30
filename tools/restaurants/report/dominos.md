# Domino's

- **Result:** included.
- **source:** https://cache.dominos.com/olo/6_168_0/assets/build/market/US/_en/pdf/DominosNutritionGuide.pdf
  (Domino's own asset host; `6_168_0` is the build the live Cal-O-Meter page
  https://www.dominos.com/en/pages/content/nutritional/cal-o-meter loads its scripts from, see `raw/dominos/cal-o-meter.html`).
- **asOf:** 2025-11. PDF cover: "DOMINO'S NUTRITION GUIDE, November 2025 (Includes Specialty Pizza update)".
- **evidence:** downloaded (plain curl, 200, 21-page PDF). `raw/dominos/` has the PDF, `pdftotext -layout` text and
  `pdftotext -tsv` word positions. `build/dominos.py` reads numbers by column position; pick list has names only.
- **Items:** 50 menu items. `build` not present (not a builder chain).
- **Validator:** `OK dominos | menu items 50 | builder items 0 | warnings 0`

## What is in, and the limit you should know

- **Specialty pizzas (11): per slice, by size, Hand Tossed crust only.** The PDF heading is
  "SPECIALTY PIZZAS (info for Hand Tossed Crust)". Variants: Small 10" (1/4 pizza), Medium 12" (1/5 pizza),
  Large 14" (1/8 pizza), Extra Large 16" (1/8 pizza). Note the slice fraction differs by size (`serv`).
  No other crust is published for specialty pizzas.
- **NOT in the file: plain cheese and pepperoni pizza by size and crust.** Domino's publishes build-your-own
  pizzas only as separate components per slice (PDF pages 2-14: crust, sauce, cheese, each topping, for every
  size and crust: Hand Tossed, Crunchy Thin, New York Style, Pan, Parmesan Stuffed Crust, Gluten Free). A cheese
  slice is crust + sauce + cheese added together; the PDF prints no total, and the Cal-O-Meter adds them in the
  browser. Adding them here would be computing, so they were left out. The component rows are in the raw text
  if you want to allow that sum (it is how Domino's own calculator works).
- Wings (4 pieces, each sauce), boneless chicken, loaded chicken, breads (per piece or 4 pieces), loaded tots
  (1/4 order), oven-baked sandwiches (1/2 sandwich), pasta (dish and 1/2 bread bowl as variants), salads,
  desserts, dipping cups.
- Left out: salad dressings (the PDF text for the first dressing row is overprinted and unreadable by code),
  breakfast pizzas (select markets), extra dipping cups.
- PDF page 18 is an overprinted duplicate of page 17; page 17 is used.
- Sodium is published for all items.

## Spot checks (out vs `raw/dominos/DominosNutritionGuide.txt`)

1. ExtravaganZZa, Medium: 440 / p18 / c40 / f22 / na1040. PDF p15 "M (1/5 pizza) 174 440 22 9 0.5 50 1040 40 2 4 1 18". OK.
2. The People's Pizza - Deluxe, Large: 340 / p13 / c35 / f16 / na680. PDF "L (1/8 pizza) 135 340 16 7 0 35 680 35 1 ..." protein 13 (tsv). OK.
3. Plain Wings (No sauce), 4 pieces: 250 / p14 / c8 / f20 / na720. PDF p17: 91 250 20 5 0 110 720 8 0 0 0 14. OK.
4. Chicken Alfredo, 1 Dish: 590 / p24 / c60 / f28 / na1020. PDF: 326 590 28 17 0.5 100 1020 60 2 5 .. 24. OK.
5. Buffalo Chicken Sandwich, 1/2 sandwich: 420 / p20 / c39 / f20 / na1300. PDF: 174 420 20 7 0 55 1300 39 0 2 .. 20. OK.
6. Stuffed Cheesy Bread, 1 piece: 150 / c16 / f7 / na250. PDF: 49 150 7 3 0 15 250 16 1 1. OK.
