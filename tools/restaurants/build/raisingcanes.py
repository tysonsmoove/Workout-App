#!/usr/bin/env python3
"""Raising Cane's: parse the official Allergen & Nutritional Information PDF (pdftotext -layout) into out/raisingcanes.json.
Column order (checked against the rotated header positions in raw/raisingcanes/page1-bbox.html):
name | Serving Size | Total Calories | Total Fat | Sat Fat | Trans Fat | Cholesterol | Sodium | Carbs | Dietary Fiber | Sugar | Protein | Allergen
No nutrition numbers are typed here."""
import json, os, re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = 'https://www.raisingcanes.com/allergens/'
PDF = 'https://raisingcanes.cdn.prismic.io/raisingcanes/IxTKraMRo_HyNWx2_Allergen%26NutritionalInformation_ALL_DIGITAL_8.26.pdf'
txt = open(os.path.join(R, 'raw/raisingcanes/allergen-nutrition-2026-08.txt'), encoding='utf-8').read()

assert 'AUGUST 2026 | Nutritional & Allergen Information (WEB)' in txt


def val(tok, grams):
    tok = tok.strip()
    if re.match(r'^<\s*1\s*g?$', tok):
        if not grams:
            raise ValueError(tok)
        return 0.5
    if re.match(r'^\d+(\.\d+)?$', tok):
        return float(tok) if '.' in tok else int(tok)
    raise ValueError(tok)


ROWS = {}
for line in txt.splitlines():
    s = line.strip()
    # glue the "< 5 mg" / "< 1 g" / "<1 g" tokens so they survive the column split
    s = re.sub(r'<\s*5\s*mg', '<5mg', s)
    s = re.sub(r'<\s*1\s*g\b', '<1g', s)
    parts = re.split(r'\s{2,}', s)
    if len(parts) != 13:
        continue
    name, serv = parts[0], parts[1]
    v = parts[2:12]
    try:
        row = {'serv': serv, 'k': val(v[0], False), 'p': val(v[9], True), 'c': val(v[6], True), 'f': val(v[1], True), 'na': val(v[5], False)}
    except ValueError:
        continue
    name = name.replace('’', "'")
    name = re.sub(r"\s*-\s+(Kid's|Regular|Large|Jug)$", r' - \1', name)   # the PDF has "Unsweet- Regular" in places
    if name in ROWS:
        raise SystemExit('duplicate row ' + name)
    ROWS[name] = row


def one(src, name=None):
    d = {'n': name or src}
    d.update(ROWS[src])
    return d


def drink(src, name=None, sizes=("Kid's", 'Regular', 'Large')):
    return {'n': name or src, 'v': [dict({'s': s}, **ROWS[src + ' - ' + s]) for s in sizes]}


groups = [
    ('Individual Items', [one('Chicken Finger'), one('Chicken Sandwich'), one('Crinkle-Cut Fries'), one('Texas Toast'), one('Coleslaw'), one("Cane's Sauce")]),
    ('Combination Meals', [one('3 Finger Combo'), one('Box Combo'), one('Caniac Combo'), one('Sandwich Combo'), one("Kid's Combo")]),
    ('Drinks', [
        drink('Sweet Tea'), drink('Unsweet Tea'), drink('Lemonade'),
        drink('Half Sweet/Half Lemonade'), drink('Half Unsweet/Half Lemonade'), drink('Half Sweet/Half Unsweet'),
        drink('Coca-Cola'), drink('Coca-Cola Zero'), drink('Diet Coke'), drink('Sprite'), drink('Dr Pepper'),
        drink("Barq's Root Beer"), drink('Fanta Orange'), drink('Hi-C Flashin Fruit Punch'), drink('Powerade Mtn Berry Blast'),
        drink('Pepsi'), drink('Pepsi Zero'), drink('Diet Pepsi'), drink('Mountain Dew'), drink('Starry'),
        one('Milk 1% Box'), one('Apple Juice Drink Pouch'),
    ]),
    ('Condiments', [one('Honey Mustard'), one('Ketchup (Dip N Squeeze Cup)')]),
]

out = {
    'id': 'raisingcanes',
    'name': "Raising Cane's",
    'source': PAGE,
    'sources': [PAGE, PDF],
    'asOf': '2026-08',
    'asOfNote': 'PDF footer: "AUGUST 2026 | Nutritional & Allergen Information (WEB)"',
    'evidence': 'downloaded',
    'groups': [{'name': n, 'items': its} for n, its in groups],
}
json.dump(out, open(os.path.join(R, 'out/raisingcanes.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('parsed rows', len(ROWS), '| wrote', sum(len(i) for _, i in groups), 'items')
