# Starbucks

- **Result:** included.
- **source:** https://www.starbucks.com/menu (numbers come from the product data that page loads:
  `https://www.starbucks.com/apiproxy/v1/ordering/<productNumber>/<hot|iced|single>`; each item's own page is
  `https://www.starbucks.com/menu/product/<productNumber>/<form>/nutrition`).
- **asOf:** 2026-11. The product data carries no date; this is the month it was fetched (2026-11-30).
- **evidence:** downloaded (plain curl, 200). Raw responses unchanged in `raw/starbucks/prod_<number>_<form>.json`;
  `build/starbucks.py` reads the numbers by code. No number is typed in the script.
- **Items:** 70 menu items (41 drinks, 29 food). `build` not present (not a builder chain).
- **Validator:** `OK starbucks | menu items 70 | builder items 0 | warnings 0`

## Milk and size: what is really published

- **Sizes with real published numbers:** Tall, Grande, Venti for every drink (Short and Trenta also exist in
  the raw files for some drinks; left out to match the brief).
- **Milk with real published numbers: only the standard-recipe (default) milk of each drink.** The `m` field
  holds that default milk, read from the recipe in the same raw file:
  - 2% Milk: Caffè Latte, Iced Caffè Latte, Cappuccino, Caramel Macchiato (hot and iced), Caffè Mocha (hot and
    iced), White Chocolate Mocha (hot and iced), Starbucks Blonde Vanilla Latte (hot and iced), Cinnamon Dolce
    Latte, Pumpkin Spice Latte (hot and iced), Chai Latte (hot and iced), Matcha Latte (hot and iced), London Fog
    Latte, Iced Shaken Espresso, Hot Chocolate.
  - Whole Milk: Flat White (hot and iced), all Frappuccinos.
  - Oatmilk: Iced Brown Sugar Oatmilk Shaken Espresso.
  - Coconutmilk: Pink Drink, Dragon Drink.
  - No `m`: drinks with no milk in the recipe (brewed coffee, Americano, Cold Brew, Iced Coffee, Iced Black Tea,
    plain Refreshers) and Vanilla Sweet Cream Cold Brew (its recipe names sweet cream, not a milk option).
- **NOT published, so NOT in the file:** whole, nonfat, oat, almond, soy and coconut versions of the 2%-milk
  drinks. **"Caffè Latte, Grande, oat milk" is not in the file because Starbucks does not publish it.**
  The file has Caffè Latte Grande with 2% Milk only (190 cal, 13 g protein, 19 g carb, 7 g fat, 170 mg sodium).
  Nothing was computed.

Why: the product API returns one nutrition block per size, for the default recipe. The milk options are listed
(2% Milk, Almondmilk, Coconutmilk, Breve, Heavy Cream, Nonfat Milk, Oatmilk, Protein-boosted Milk, Soymilk,
Whole Milk, ...) but carry no nutrition. The site's own text says so (strings in `raw/starbucks/menu.html` / `js/`):
"Nutrition information is based on standard recipes and does not reflect customizations" and
"Your customizations will affect your beverage's nutrition".

Tried for per-milk numbers, all without success:
1. `https://www.starbucks.com/bff/ordering/menu`, `/bff/ordering/418/hot`: 410 Gone.
2. `https://www.starbucks.com/apiproxy/v1/ordering/menu` and `/apiproxy/v1/ordering/<n>/<form>`: 200, default milk only.
3. All 11 page scripts (`raw/starbucks/js/`) searched for other nutrition endpoints: none (only `ordering/${id}`,
   `ordering/menu`, `ordering/pdh/menu`, `ordering/menu/holiday-toppings`).
4. `https://www.starbucks.com/menu/nutrition-info`, `/menu/catalog/nutrition`: app shell, no data.
5. `https://globalassets.starbucks.com/assets/94fbcc2ab1e24359850fa1870fc988bc.pdf` (old beverage PDF): 404.
6. `https://globalassets.starbucks.com/digitalassets/menus/nutrition.pdf`: 503. `https://www.starbucks.com/promo/nutrition`: 404.
7. Firecrawl search on starbucks.com, globalassets.starbucks.com, about.starbucks.com for a US beverage
   nutrition PDF by milk: none. about.starbucks.com has a June 2024 fact sheet with calories and sugar only for a
   few drinks (no protein, carbs, fat), not usable.
8. Official PDFs with milk columns exist only for other countries (starbucks.at, .ie, .fr, .mt): different
   recipes, sizes and milks, not the US menu. Not used. Copies of old US PDFs sit on third-party hosts
   (scribd, sodexo): not allowed, and they predate oatmilk.

## Other notes

- "Vanilla Latte": Starbucks lists it as "Starbucks Blonde Vanilla Latte" (hot and iced). Included under that name.
- "Chai Tea Latte" is now named "Chai Latte"; "Matcha Tea Latte" is "Matcha Latte".
- Pumpkin Spice Latte is listed (hot and iced) and included. Other holiday drinks left out as limited-time.
- Hot Venti is 20 fl oz, iced Venti is 24 fl oz (`serv` on each variant).
- Food `serv` is the published gram weight. Oatmeal (42 g, 160 cal) is the plain oatmeal without toppings.
- Brewed coffee is "Medium Roast - Pike Place Roast" on the menu; display name tidied.
- Sodium is published for all items.

## Spot checks (out vs raw file)

1. Caffè Latte, Grande, 2% Milk: 190 / p13 / c19 / f7 / na170. `prod_407_hot.json` Grande: calories 190,
   protein 13, totalCarbs 19, totalFat 7, sodium 170. OK.
2. Iced Brown Sugar Oatmilk Shaken Espresso, Venti, Oatmilk: 220 / p3 / c39 / f6 / na210.
   `prod_2123431_iced.json` Venti: 220, 3, 39, 6, 210. OK.
3. Caramel Frappuccino, Tall, Whole Milk: 260 / p3 / c38 / f11 / na160. `prod_424_iced.json` Tall: 260, 3, 38, 11, 160. OK.
4. Bacon & Gruyère Egg Bites (130 g): 300 / p19 / c9 / f20 / na680. `prod_2122116_single.json`: 300, 19, 9, 20, 680. OK.
5. Iced Lemon Loaf (115 g): 410 / p5 / c59 / f17 / na270. `prod_1254_single.json`: 410, 5, 59, 17, 270. OK.
6. Cross-check against the rendered page: starbucks.com/menu/product/468/hot/nutrition shows Matcha Latte Grande
   220 cal, carbs 31 g, protein 11 g, sodium 140 mg; file has the same.
