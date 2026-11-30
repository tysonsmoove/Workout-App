# Pizza Hut

- **Result:** LEFT OUT. No `out/pizzahut.json`, no `build/pizzahut.py`.
- **Reason:** Pizza Hut publishes no protein, carbohydrate, fat or sodium numbers on its own domain. Its own
  nutrition page (https://www.pizzahut.com/c/content/nutrition) prints no numbers and sends readers to a
  "Nutrition Portal" hosted on nutritionix.com (`/pizza-hut/portal/`, `/pizza-hut/menu/premium`,
  `/pizza-hut/nutrition-calculator/premium`). SCHEMA.md rule 1 names nutritionix as a banned source and
  `validate.py` rejects any nutritionix URL, so that portal was not opened and nothing was taken from it.
- **Decision for you:** that portal is Pizza Hut's officially designated nutrition tool (the chain links to it
  as "our Nutrition Portal"). If you accept it as official for this one chain, the rule and the validator's
  `THIRD` list need an exception; then per-slice numbers by size and crust are likely available there.
  I did not make that call.

## URLs tried

1. `https://www.pizzahut.com/c/content/nutrition` : curl fails (HTTP/2 INTERNAL_ERROR, then timeout on HTTP/1.1,
   with plain and browser User-Agent). Firecrawl scrape works: page has no numbers, links to nutritionix portal.
   Text saved in `raw/pizzahut/scraped.md`.
2. `https://www.pizzahut.com/` : curl fails the same way.
3. `https://www.pizzahut.com/assets/w/nutrition/BrandStandardNutritionalInformation.pdf` (old PDF path): curl
   timeout; Firecrawl gets 404 Not Found.
4. `https://www.pizzahut.com/c/assets/img/nutrition/PH_Nutrition.pdf` : curl timeout.
5. `https://quikorder.pizzahut.com/nutrition`, `https://m.pizzahut.com/c/content/nutrition` : expired TLS certificate.
6. `https://www.pizzahut.com/menu/wings` (Firecrawl): menu page, no nutrition numbers without a store; the
   site's own text says the menu shows calories only.
7. Firecrawl search `site:pizzahut.com nutrition pdf "Total Fat" "Sodium" slice`: no results.
8. Firecrawl web search for a Pizza Hut nutrition PDF: only third-party copies (scribd, myfooddata, dwlz,
   nutritionvalue). Not allowed, not used.
