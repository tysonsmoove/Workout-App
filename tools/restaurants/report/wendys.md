# Wendy's (wendys)

- Result: INCLUDED.
- source: https://order.wendys.com/us/en/national/menu (official national menu; each item page has a Nutrition tab).
- Numbers: the JSON the item page's Nutrition tab loads,
  `https://api.app.prd.wendys.digital/web-client-gateway/NutritionServices/rest/nutritionalData?lang=en&cntry=US&data={"products":[{"id":"<externalId>","components":[]}]}`
  (endpoint and request shape read from the page's own JavaScript; `externalId` per size read from the item page). One raw file per size in `raw/wendys/nutrition/`.
- asOf: 2026-11. The source is undated live data, so this is the fetch month.
- evidence: downloaded (curl). `build/wendys_fetch.py` is the download helper; `build/wendys.py` builds the JSON from `raw/wendys/` only.
- Items: 60 menu items in 8 groups. `build`: not applicable (not a builder chain).
- Notes for a reader:
  - www.wendys.com/nutrition only links a UK PDF; the US numbers live on order.wendys.com. No US PDF found.
  - Salads: the number is the full default recipe, including one packet of the default dressing (checked: Cobb page shows Entree 410 + Dressing 250 = 660). `serv` says so.
  - Nuggets and tenders: entree only, no dipping sauce (the sauce choice has no default).
  - Vanilla Cold Brew with Cream: default recipe (cream and syrup included).
  - Serving weights are not published by this API (servingSize is 0), so `serv` is left out.
  - National menu; prices and participation vary by restaurant. Fountain drink numbers assume standard ice fill.
  - `raw/wendys/cat/` holds the category pages used to choose items. `bakery/cinnabon-pull-apart` was skipped (page data did not parse).

## Spot checks (out/wendys.json vs raw)

1. Dave's Single: 560 cal, P 31, C 37, F 34, Na 1170. `raw/wendys/nutrition/3835.json` matches; also matches the rendered item page (Calories 560, Total fat 34g, Sodium 1170mg, Total Carbohydrate 37g, Protein 31g).
2. Baconator: 890 / P 59 / C 36 / F 58 / Na 1580. `3838.json` matches; rendered page shows the same.
3. French Fries, Medium: 350 / P 5 / C 47 / F 16 / Na 550. `22.json` matches.
4. Chili, Small: 280 / P 19 / C 24 / F 12 / Na 1050. `29.json` matches.
5. Classic Chocolate Frosty, Small: 310 / P 9 / C 49 / F 9 / Na 180. `38.json` matches.
6. Cobb Salad: 660 / P 38 / C 18 / F 49 / Na 1180. `3271.json` matches; equals page's Entree (410, 23g fat) + Dressing packet (250, 26g fat).
