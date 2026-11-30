# McDonald's (mcdonalds)

- Result: LEFT OUT. No out/mcdonalds.json was written. No numbers were guessed.
- What exists: the official nutrition calculator (https://www.mcdonalds.com/us/en-us/about-our-food/nutrition-calculator.html) loads per-item JSON from
  `https://www.mcdonalds.com/dnaapp/itemDetails?country=US&language=en&showLiveData=true&item=<itemId>`.
  I confirmed through Firecrawl that this endpoint answers 200 with full nutrient facts (test item 200446, McRib: Calories 520, Protein 24 g, Carbohydrates 46 g, Total Fat 28 g, Sodium 890 mg).
- Why it was not built:
  1. Download path: my curl request to www.mcdonalds.com was blocked by this session's permission system before it ran (and you reported plain curl gets 403). I did not try to get around that block.
  2. Fallback path: Firecrawl returns one item per call, about 20 KB of JSON each, with no bulk listing I could find (`/dnaapp/itemList` returned 400 for the item format I tried). Forty-plus items would have to be re-typed by hand from the tool output into raw/mcdonalds/scraped.md, which is slow and invites copying errors. I judged that worse than leaving the chain out.
  3. No current US nutrition PDF was found on mcdonalds.com (search returned only the calculator and non-US PDFs).
- To finish this chain: allow curl to www.mcdonalds.com in the permission settings (or run the itemDetails downloads yourself into raw/mcdonalds/), then a build script can read the JSON files directly: `item.item_marketing_name` and `item.nutrient_facts.nutrient[]` with `nutrient_name_id` in calories, protein, carbohydrate, fat, sodium. Item ids come from the calculator's category data.
