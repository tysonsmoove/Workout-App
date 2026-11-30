# Papa Johns

- **Result:** included.
- **source:** https://www.papajohns.com/order/menu/pizza/cheese-pizza (one of 14 product pages; each has a
  "Nutritional Information" table; all URLs are in `sources` and in `raw/papajohns/scraped.md`), plus Papa
  Johns' own guide PDF https://www.papajohns.com/allergens/pdf/papa-johns-allergen-guide.pdf for papadias,
  desserts and dipping sauces.
- **asOf:** 2026-11. Product pages carry no date; this is the fetch month. The PDF carries only a footer code
  "220317" (possibly 17 March 2022), so the 12 PDF items may be older than the pizza numbers.
- **evidence:** transcribed. curl to www.papajohns.com gets a "Technical Difficulties" failover page (bot wall)
  for every URL, PDF included. Pages were read with Firecrawl; the tables were saved verbatim in
  `raw/papajohns/scraped.md`; `build/papajohns.py` reads numbers from that file by code.
- **Items:** 26 menu items (8 pizzas with 8 to 10 crust/size variants each, 4 sides, 2 wings, 4 papadias,
  2 desserts, 6 sauces). `build` not present (not a builder chain).
- **Validator:** `OK papajohns | menu items 26 | builder items 0 | warnings 0`

## Notes and things to double-check

- Pizza numbers are **per slice**. Variants are the page's crust rows: Original Crust (Individual, Small,
  Medium, Large, Extra Large), Pan Crust Medium, Thin Crust, Stuffed Crust Large, NY Style, and Gluten-Free
  where listed. Slices per pizza differ: 4 (Individual), 6 (Small), 8 (Medium, Large, Thin, Pan, Stuffed, NY),
  10 (Extra Large).
- **Cheese, Pepperoni and Sausage pages print coarse numbers on Original and Thin crust**: fat, carbs and
  protein in steps of 5 g and saturated fat 0 g (for example Cheese, Original Large: 270 cal, 10 g fat, 40 g
  carb, 10 g protein). That is what the official page shows, so it is what the file has. The specialty pizzas
  and the Stuffed/NY rows print normal 1 g precision. Treat the three basic pizzas as approximate.
- **Pepperoni, Pan Crust Medium is left out**: the page lists that row twice with different numbers (280 cal
  and 330 cal; the second has an obvious typo, "255g" carbs). The code skips a crust printed twice.
- Buffalo Boneless Wings page prints the piece count in the "Serving Size" column and grams under "Order
  Size"; the piece count is used as the variant label. Wings are per whole order (6, 8, 10, 16 wings).
- Garlic Knots: fiber cell is empty on the page (not used here).
- Papadia `serv` is the PDF gram weight of one papadia. PDF table headers are shifted one column in the
  scrape; the code aligns by position and checks units (g, mg).
- Not used: the PDF's pizza tables (Firecrawl's PDF parse scrambled the columns), and
  `https://www.papajohns.com/company/nutritional-details/index.html` (tables come through without pizza
  names and contain page typos).
- Tried without success: `/order/menu/sides/buffalo-wings`, `/order/menu/desserts/chocolate-chip-cookie`
  (redirect to category pages), `/nutrition/` (404). Bone-in wing flavors other than Honey Chipotle and other
  specialty pizzas (Ultimate Pepperoni, Philly Cheesesteak, ...) exist on the site and can be added the same way.
- Sodium is published for all items.

## Spot checks (out vs `raw/papajohns/scraped.md`, and vs a second official source where possible)

1. The Works, Original Crust Large: 340 / p13 / c39 / f14 / na890. scraped.md row: 340, 14g, 890mg, 39g, 13g. OK.
2. Pepperoni, NY Style: 360 / p14 / c39 / f16 / na910. scraped.md: 360, 16g, 910mg, 39g, 14g. OK.
3. BBQ Chicken Bacon, Thin Crust: 280 / p14 / c27 / f12 / na830. scraped.md: 280, 12g, 830mg, 27g, 14g. OK.
4. Original Breadsticks, 1 stick: 150 / p4 / c27 / f2 / na270. scraped.md: 150, 2g, 270mg, 27g, 4g. The PDF
   "Breadsticks 1 stick" row agrees (150, 2g, 270mg, 27g, 4g). OK.
5. Italian Papadia: 940 / p38 / c76 / f53 / na2670. scraped.md PDF row: 350g, 940, 480, 53g, 21g, 1g, 135mg, 2670mg, 76g, 4g, 8g, 38g. OK.
6. Cheesesticks 12 Inch, 1 stick: 110 / p4 / c13 / f5 / na260. scraped.md: 110, 5g, 260mg, 13g, 4g; PDF agrees. OK.
