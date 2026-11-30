# Jersey Mike's (jerseymikes)

- **Included.** Menu with size and bread variants. **No `build`** (see below).
- **source:** https://assets.ctfassets.net/lkal9b5unnor/4yCqomJo5gMpiUqaIrrqaD/65d392fba3b86d012e94644712de9774/Jersey_Mikes_Master_Menu_Label_Report_V2_final.pdf
  ("Jersey Mike's | Master Menu Label Report", 109 pages). It is the "nutrition guide" linked from Jersey Mike's own
  nutrition page https://www.jerseymikes.com/menu/nutrition (Contentful asset host used by jerseymikes.com).
- **How it was reached:** curl to jerseymikes.com returns HTTP 403 (DataDome bot wall; kept as
  `raw/jerseymikes/menu_nutrition_curl_403.html`). Firecrawl read the nutrition page, which says "Our nutrition calculator
  is currently unavailable ... click here to view our nutrition guide" and gives the PDF link. The PDF itself downloaded
  with plain curl (HTTP 200) and was parsed by code, so the numbers are **downloaded**, not transcribed.
- **asOf:** 2026-11. The PDF prints no date. Fetched 2026-11-30; the PDF file metadata says created 2026-11-05.
- **evidence:** downloaded. `build/jerseymikes.py` parses all 354 nutrition rows of `raw/jerseymikes/jm.txt`.
- **Menu items:** 34 (14 cold subs, 9 hot subs, 6 breakfast sandwiches, 2 kid's meal subs, 3 desserts), 354 number rows.
  Cold subs have 16 variants each: Mini (White, Wheat, Rosemary Parmesan), Regular (White, Wheat, Rosemary Parmesan,
  Gluten Free, Sub in a Tub, White / Wheat / Spinach / Tomato Basil Wrap), Giant (White, Wheat, Rosemary Parmesan,
  Gluten Free). Hot subs have 13 (no Mini in the PDF).
- **build: absent.** Jersey Mike's publishes whole subs by size and bread only. The PDF has no per-ingredient rows
  (no bread, meat, cheese or topping numbers), and the site's calculator offers only Category / Product / Size (and was
  down when fetched). So there is nothing official to build from, and no builder test.

## Things a reader should know

- Cold subs #2 to #14 are "Mike's Way" in the PDF (onions, lettuce, tomatoes, oil, vinegar, spices included). #1 BLT is
  "Mike's" (lettuce, tomato, mayo). So Mike's Way oil is already in the numbers; there is no "plain" version published.
- **Names:** the PDF identifies cold subs by number only. Display names ("#7 Turkey and Provolone") are Jersey Mike's
  menu names. Only #7, #8 and #12 were seen on official pages in this run (search result lines); the other names are the
  long-standing menu names, each checked against the PDF's ingredient statement. Details in
  `raw/jerseymikes/names_evidence.md`. No numbers depend on this. Worth a human glance.
- Breakfast sandwiches are numbered only in the PDF; the bracket text names the filling from the PDF ingredient statement.
  Breakfast is sold at few locations.
- No serving weights are published. No chips, drinks or sides in the PDF.
- High sodium values are real source values (for example #44 Buffalo Chicken Cheesesteak, Giant, Rosemary Parmesan:
  7340 mg; the Regular is 3590 mg).
- Some values are decimals in the source (fat 2.5 g); kept as printed.

## Spot checks (out/jerseymikes.json vs raw/jerseymikes/jm.txt; row order: Calories, Fat Cal., Total Fat, Sat. Fat,
Trans Fat, Chol., Sodium, Carbs, Fiber, Sugar, Protein)

1. Cold Subs / #13 The Original Italian / Regular, White Wrap: raw line 1232 `930 530 60 18 0 90 2420 60 4 9 43`
   -> JSON k 930, f 60, na 2420, c 60, p 43. Match.
2. Cold Subs / #7 Turkey and Provolone / Regular, Sub in a Tub: raw line 1972 `510 340 38 9 0 75 1280 7 2 4 34`
   -> JSON k 510, f 38, na 1280, c 7, p 34. Match.
3. Cold Subs / #4 The Number Four / Mini, White Sub (number row sits after a page break, raw line 394):
   `480 210 23 6 0 35 1110 46 3 5 22` -> JSON k 480, f 23, na 1110, c 46, p 22. Match.
4. Hot Subs / #17 Steak Philly / Regular, White Sub: raw line 2570 `750 270 30 14 1 120 2160 74 3 10 46`
   -> JSON k 750, f 30, na 2160, c 74, p 46. Match.
5. Hot Subs / #31 California Chicken Cheesesteak / Giant, Wheat Sub (after a page break):
   `1860 920 102 29 1 300 4260 140 12 19 99` -> JSON k 1860, f 102, na 4260, c 140, p 99. Match.
6. Breakfast / #3 Breakfast Sandwich: raw line 5136 `850 540 60 22 0.5 350 1600 41 2 3 33` -> JSON k 850, f 60,
   na 1600, c 41, p 33. Match.

Validator: `OK jerseymikes | menu items 34 | builder items 0 | warnings 0`
