# Taco Bell

- Result: included. READ THE FIRST NOTE: it needs a decision from you.
- source: https://www.tacobell.com/nutrition/info
- asOf: 2026-11. The page prints "Last Updated: 11/24/2026".
- evidence: transcribed. Plain curl returns HTTP 200 but only the page shell (raw/tacobell/info.html); the table shows only in a rendered page. Fetched with mcp__Firecrawl__firecrawl_scrape on the official URL (raw/tacobell/firecrawl_page.md, full page; raw/tacobell/scraped.md, the table verbatim). Built by code from scraped.md.
- Menu items: 60. build: not present (not a build-your-own chain).
- Validator: OK tacobell | menu items 60 | builder items 0 | warnings 0

Notes for the reader:
- IMPORTANT: the nutrition table on Taco Bell's official page is an iframe that the page loads from Nutritionix (IFrameModule type "NutritionX", url https://www.nutritionix.com/taco-bell/menu/premium, visible in the page's __NEXT_DATA__ in info.html; the table footer says "Powered by Nutritionix"). Taco Bell uses Nutritionix as its hosting vendor for its own official numbers. I treated it as "the data its own nutrition page loads" and scraped it only through the tacobell.com URL. SCHEMA.md lists nutritionix as a banned third-party site, so if you read that ban as covering this embedded official table too, delete out/tacobell.json. tacobell.com itself publishes calories only (product pages); no Taco Bell-hosted PDF with macros was found.
- Other URLs tried: https://www.tacobell.com/nutrition/calculator (same kind of iframe), https://www.tacobell.com/food/tacos/crunchy-taco and /food/tacos (calories only in page data), two searches for a tacobell.com PDF (none).
- Skipped: the "New" section (limited-time items), sauce packets, Live Mas Cafe, Dirty Sodas, Cantina alcohol lists, most fountain drinks.
- Serving sizes are not published in the table (only drink sizes in item names).
- Breakfast is marked "(Regional)" by the source. "Luxe Value Menu" is the source's section name.
- Grilled Cheese Burrito "Beef" is the source row named just "Grilled Cheese Burrito"; Nacho Fries "Regular" is the row named "Nacho Fries".
- Fountain values do not account for ice (source footnote).

Spot checks (out/tacobell.json against raw/tacobell/scraped.md; source column order: cal, fat, sat fat, trans, chol, sodium, carb, fiber, sugars, added sugars, protein):
1. Crunchy Taco: 170 | 9 | 4 | 0 | 25 | 310 | 13 | 3 | 0 | 0 | 7 -> k170 f9 na310 c13 p7. Match.
2. Crunchwrap Supreme: k530 f20 na1210 c74 p15. Match (see row).
3. Bean Burrito: k360 f10 na1080 c54 p13. Match.
4. Large Nacho Fries: k500 f29 na1090 c52 p6. Match.
5. Pepsi (20 fl oz): k250 f0 na50 c69 p0. Match.
