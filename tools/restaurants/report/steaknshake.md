# Steak 'n Shake (steaknshake)

- Result: LEFT OUT. No out/steaknshake.json was written.
- Reason: steaknshake.com does not publish full nutrition on its own site.
  - The site's "NUTRITION & ALLERGENS" nav link goes to `https://app.everybite.com/widget/steak-n-shake`, a calculator hosted by a third-party vendor (EveryBite). The rules allow only the chain's own site, its own PDF, or data its own nutrition page loads, so I did not use it.
  - The only first-party document is the national menu PDF, https://www.steaknshake.com/wp-content/uploads/2026/06/SNS_National_June2026_No_Price.pdf (saved in `raw/steaknshake/` with its text). It prints calories only (for example "Double Steakburger Double Cheese (660 cal)"), no protein, carbs, fat or sodium. The file format needs all four numbers, so it is not enough.
- URLs tried: /nutrition/ and /nutrition-allergens/ (both redirect to the home page), /menu/ (redirects to select-location), /sitemap.xml (no nutrition page listed), home page links, the menu PDF.
- Decision for you: if a vendor-hosted official calculator (EveryBite, branded for Steak 'n Shake and linked from the chain's own nav) counts as official, this chain can be built from it. I treated it the same as Culver's Nutritionix-hosted guide, which the rules exclude by name.
