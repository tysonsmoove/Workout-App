# Chipotle

- Result: included.
- source: https://www.chipotle.com/content/dam/chipotle/menu/nutrition/US-Nutrition-Facts-Paper-Menu-3-2025.pdf
  (found through the calculator's own "Full Nutrition Facts" link: https://www.chipotle.com/graphql/execute.json/chipotle/nutrition-facts;region=en-us; , saved as raw/chipotle/nutrition-facts-fragment.json)
- asOf: 2024-10. The PDF footer prints "OCT-2024-US-CK" (PDF metadata: created 16 Oct 2024). The file name says "3-2025". It is the sheet chipotle.com linked on 2026-11-30.
- evidence: downloaded (curl PDF, pdftotext -layout, parsed by build/chipotle.py from raw/chipotle/page2.txt).
- Menu items: 43. Builder items: 105.
- build: present. Builders: "Burrito bowl", "Burrito" (adds flour tortilla step), "Salad" (Supergreens + vinaigrette), "Kid's build your own" (kids portions table).
- Validator: OK chipotle | menu items 43 | builder items 105 | warnings 0

Notes for the reader:
- The calculator's live data API (services.chipotle.com/menuinnovation/...) needs a subscription key header; the request was blocked in this session, so it was not used. All numbers come from the PDF.
- The PDF is the Oct 2024 sheet: newer or limited-time proteins and sauces (for example Chicken al Pastor, Honey Chicken, Adobo Ranch) are not in it and are not in the file.
- No full-size quesadilla row in the PDF (only the kids quesadilla tortilla). Left out.
- "Chips & Guacamole" and "Chips & Queso Blanco" have calories only on page 1 of the PDF (770/1270 and 780/1290), no macros. Left out as combined items: log Chips plus Guacamole or Queso Blanco (each has a full row).
- No tacos builder: tortillas are published per 1 tortilla (an order has 3). They are in the "Tortillas" group. Kids tortillas are published as "2 ea".
- "Veggie" has no row of its own (page 1: guacamole plus beans).
- Fountain drinks: the PDF has two regional pages (page 2 Coca-Cola restaurants, page 3 Pepsi restaurants). Page 2 was used. Page 3 has an OCR-style typo "10w" for Chipotle Iced Tea 22 fl oz; page 2 prints 10.
- "<1" in the source becomes 0.5 (kids Steak carbohydrate).
- Column order was confirmed from header word positions (Cholesterol, Sodium, Carbohydrates, Fiber, Sugar, Protein from left to right).

Spot checks (out/chipotle.json against raw/chipotle/page2.txt):
1. Chicken 4 oz: 180 cal, fat 7, sodium 310, carb 0, protein 32. Match.
2. Flour Tortilla (burrito) 1 ea: 320 cal, fat 9, sodium 600, carb 50, protein 8. Match.
3. Chips (large) 6 oz: 810 cal, fat 38, sodium 590, carb 110, protein 11. Match.
4. Sour Cream 2 oz: 110 cal, fat 9, sodium 30, carb 2, protein 2. Match.
5. Kids Organic Chocolate Milk 8oz: 160 cal, fat 3, sodium 220, carb 24, protein 9. Match.
