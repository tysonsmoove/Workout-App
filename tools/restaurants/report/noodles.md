# Noodles & Company

- Result: included.
- source: https://www.noodles.com/sites/default/files/2026-05/NTR_0526_R3.pdf
- asOf: 2026-05. PDF footer code "NTR.0526"; file sits in the 2026-05 folder on noodles.com (PDF metadata created 12 Mar 2026).
- evidence: downloaded (curl PDF HTTP 200, pdftotext -layout, parsed by build/noodles.py from raw/noodles/nutrition.txt).
- Menu items: 49. build: not present (not a build-your-own chain).
- Validator: OK noodles | menu items 49 | builder items 0 | warnings 0

Notes for the reader:
- The PDF was found by search on noodles.com. The site's own pages (https://www.noodles.com/eat-well, saved in raw) link only to an interactive calculator on a vendor host (noodles.mymenuhd.com), which was not used. An older PDF (2026-01 "Menu Nutritionals 1.14.pdf") also exists; the newer 0526 one was used. Worth a glance that no newer sheet has replaced it.
- No serving weights are published; dishes come as Regular and Small (variants). Chicken Parmesan, salads, soup, proteins, sides and desserts have one size.
- "Proteins (add-on)" are the add-to-any-dish protein portions.
- Page 2 of the PDF ("Duos" half-portion bowls, sides and proteins) is skipped as near-duplicates of the Small sizes.
- Kids Meals table has no "Calories from Fat" column; handled in the parser.
- Rows were parsed by value count (24 = Regular/Small pairs, 12 = one size); every picked row had exactly the expected count.

Spot checks (out/noodles.json against raw/noodles/nutrition.txt; column order cal, cal from fat, fat, sat, trans, chol, sodium, carbs, net carbs, fiber, sugars, protein):
1. Pad Thai: 1040 520 | 380 190 | 42 21 | 8 4 | 0 0 | 340 170 | 2020 1010 | 143 72 | 139 70 | 4 2 | 44 22 | 20 10 -> Regular k1040 f42 na2020 c143 p20; Small k520 f21 na1010 c72 p10. Match.
2. Chicken Parmesan: 940 292 32 12 1 90 1840 115 107 8 15 51 -> k940 f32 na1840 c115 p51. Match.
3. Grilled Chicken (protein): 150 40 4 1 0 105 540 0 0 1 0 27 -> k150 f4 na540 c0 p27. Match.
4. Cheesy Garlic Bread with marinara: 610 220 25 14 1 55 1610 78 78 0 10 21 -> k610 f25 na1610 c78 p21. Match.
5. Kids Spaghetti & Meatballs: 520 26 10 1 60 760 51 49 2 8 19 -> k520 f26 na760 c51 p19. Match.
