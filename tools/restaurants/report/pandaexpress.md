# Panda Express

- Result: included.
- source: https://www.pandaexpress.com/nutritioninformation
- asOf: 2026-11. The page prints no date; this is the fetch month (2026-11-30).
- evidence: transcribed. Plain curl got HTTP 403 (captcha wall). Fetched with mcp__Firecrawl__firecrawl_scrape on the official URL (raw/pandaexpress/firecrawl_page.md full page; raw/pandaexpress/scraped.md the table verbatim). Built by code from scraped.md; each scraped cell carries its own column label ("Calories520", "Sodium (mg)1040"), so columns cannot shift.
- Menu items: 45. build: not present (not a build-your-own chain).
- Validator: OK pandaexpress | menu items 45 | builder items 0 | warnings 0

Notes for the reader:
- Portions are the source's: a Base (side) is 12 oz (Super Greens 10 oz), entrees are one entree serving (about 4.4 to 6.7 oz). A plate or bowl is logged as base + entrees.
- Items the source marks with * ("Regional Entrees / Limited time only") are kept with "(regional)" in the name: Chow Fun, Quinoa Fried Rice, Black Pepper Chicken, SweetFire Chicken Breast, Eggplant Tofu, Chicken Potsticker, Hot & Sour Soup. Drop them if you want only the national menu.
- "Panda Cub Meal (kids portions)" rows are the smaller kids portions the page lists per Cub Meal.
- Fountain drinks: 12/22/30/42 oz as listed; six kept. "Panda Crafted Beverages" has only a calorie range (140-240), left out. The page says promotional entrees are not included.

Spot checks (out/pandaexpress.json against raw/pandaexpress/scraped.md):
1. Chow Mein: Portion 12, Calories 520, Total Fat 12, Sodium 1040, Total Carb 89, Protein 14. Match.
2. The Original Orange Chicken: Portion 6.2, Calories 560, Total Fat 25, Sodium 1000, Total Carb 63, Protein 19. Match.
3. Honey Walnut Shrimp: Portion 4.4, Calories 340, Total Fat 20, Sodium 790, Total Carb 28, Protein 13. Match.
4. Chicken Egg Roll: 2.75 oz / 1 roll, Calories 200, Total Fat 10, Sodium 340, Total Carb 20, Protein 6. Match.
5. Sprite 22 oz: Calories 250, Total Fat 0, Sodium 125, Total Carb 67, Protein 0. Match.
