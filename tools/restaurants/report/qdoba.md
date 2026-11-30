# Qdoba

- Result: included.
- source: https://assets.ctfassets.net/0tc4847zqy12/bQFJBCmsAk4ww4qzdfAOm/43aa302d523214dcd4e395ec2207d81a/Nutrition_11.3.26__2_.pdf
  This is the "NUTRITION" PDF linked from https://www.qdoba.com/nutrition-allergens (Qdoba's own asset host). See raw/qdoba/source_link.md.
- URLs tried: https://www.qdoba.com/nutrition, /nutrition-information, /menu-nutrition, /nutrition-allergens: all HTTP 403 to plain curl. The PDF link was read from the official page through Firecrawl search; the PDF itself downloaded with curl (HTTP 200).
- asOf: 2026-11. The PDF is titled "Nutrition Facts 2026", the file name is Nutrition_11.3.26 (3 Nov 2026), PDF metadata says created 10 Nov 2026.
- evidence: downloaded (PDF by curl, pdftotext -layout, parsed by build/qdoba.py).
- Menu items: 69. Builder items: 180.
- build: present. Builders: "Burrito bowl", "Burrito" (adds tortilla step: 12.5 inch or 10 inch), "Salad" (romaine base, optional crunchy tortilla shell), "Nachos" (4 oz chips + 4 oz queso), "Kid's meal" (kids portions).
- Validator: OK qdoba | menu items 69 | builder items 180 | warnings 0

Notes for the reader:
- Qdoba's sheet says which tortilla sizes exist (5.5", 10", 12.5") but not which one each entree uses. Both large sizes are offered in the Burrito tortilla step. The published burrito range (610-640 cal for tortilla + rice + beans) fits the 12.5" tortilla (300).
- Salsa rows are per 1 oz, guacamole and queso topping rows per 2 oz, proteins per 3.5 oz (Impossible 3.1 oz): these are the portions the PDF prints.
- Grilled Steak is 360 cal / 28 g fat per 3.5 oz in the PDF (much higher than chicken at 190). That is what the source prints; the kids row (1.75 oz: 180 cal, 14 g fat) agrees.
- No tacos builder: taco shells and 5.5" tortillas are published per single shell. They are in the "Tortillas & Shells" group.
- Loaded Quesadilla / Cheese Crusted Quesadilla / Mini Bowls / Kid's Quesadilla have calorie ranges only (no macros). Left out. Quesabirria Quesadilla has a full row and is included.
- Limited Time Offerings section (Chicken Tinga, Churro Chips, Queso Fundido, Tortilla Soup) skipped. Canada-only rows skipped; "(US)" rows used where both exist.
- Signature Eats serving text is the published serving weight in grams.
- Breakfast items and bacon are "select locations".
- Fountain drinks: Regular 20 fl oz, Large 30 fl oz per the PDF. Only a few kept.
- Column order confirmed from header word positions: ... Total Carbohydrate, Dietary Fiber, Sugar, Protein, Sodium, Potassium.

Spot checks (out/qdoba.json against raw/qdoba/nutrition.txt):
1. Grilled Adobo Chicken (3.5 oz.): 190 cal, fat 12, carb 2, protein 19, sodium 440. Match.
2. Chicken Queso Bowl: 468 g, 750 cal, fat 33, carb 74, protein 43, sodium 1820. Match.
3. Tortilla Chips (4 oz.): 560 cal, fat 26, carb 75, protein 7, sodium 220. Match.
4. Flour Tortilla (12.5"): 102 g, 300 cal, fat 7, carb 52, protein 8, sodium 760. Match.
5. Sprite (Reg) 20 fl oz: 260 cal, fat 0, carb 67, protein 0, sodium 60. Match.
