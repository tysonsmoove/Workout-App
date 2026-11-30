#!/usr/bin/env python3
"""Wingstop: parse the official Nutritional Guide PDF (pdftotext -layout) into out/wingstop.json.
Food table columns: name | Serving Size | Calories | Total Fat g | Saturated Fat g | Trans Fat g | Cholesterol mg | Sodium mg |
Total Carbohydrate g | Dietary Fiber g | Total Sugars g | Add Sugars g | Protein g | Vitamin D | Calcium | Iron | Potassium
The four flavor tables come in this order in the PDF: CLASSIC WINGS, BONELESS WINGS, CHICKEN TENDERS, CHICKEN SANDWICH.
No nutrition numbers are typed here."""
import json, os, re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = 'https://www.wingstop.com/nutrition'
PDF = 'https://s3.amazonaws.com/wingstop.com/assets/static/WSR18-0009-Corporate-NutritionalGuide-JumboWings-HR_OFFICAL.pdf'
txt = open(os.path.join(R, 'raw/wingstop/NutritionalGuide.txt'), encoding='utf-8').read()

# the section titles must appear in this order, each before its table
pos = [txt.index('CLASSIC WINGS'), txt.index('BONELESS'), txt.index('TENDERS'), txt.index('SANDWICH'), txt.index('SIDES'), txt.index('BEVERAGES')]
assert pos == sorted(pos)
SECTIONS = ['Classic Wings', 'Boneless Wings', 'Chicken Tenders', 'Chicken Sandwich']

ROW = re.compile(r'^(\S.*?)\s{2,}(\S.*?\(\d+(?:\.\d+)?g\))\s+((?:\d+(?:\.\d+)?\s+){14}\d+(?:\.\d+)?)\s*$')


def n(x):
    return float(x) if '.' in x else int(x)


flavors = {s: [] for s in SECTIONS}   # section -> [(flavor, row)]
sides = {}
block = -1
offset = 0
for line in txt.splitlines(keepends=True):
    here = offset
    offset += len(line)
    m = ROW.match(line.strip())
    if not m:
        continue
    name, serv, v = m.group(1), m.group(2), m.group(3).split()
    row = {'serv': serv, 'k': n(v[0]), 'p': n(v[10]), 'c': n(v[6]), 'f': n(v[1]), 'na': n(v[5])}
    if here > pos[4]:
        if name in sides:
            raise SystemExit('duplicate ' + name)
        sides[name] = row
    else:
        if name == 'Atomic':
            block += 1
        sec = SECTIONS[block]
        # the row must sit after its section title and before the next one
        assert here > pos[block] and here < pos[block + 1], (sec, name)
        flavors[sec].append((name, row))

for s in SECTIONS:
    assert len(flavors[s]) == 13, (s, len(flavors[s]))


def fl(sec, name):
    return {'n': name, 'v': [dict({'s': f}, **row) for f, row in flavors[sec]]}


def one(src, name=None):
    d = {'n': name or src}
    d.update(sides[src])
    return d


def rl(src):
    return {'n': src, 'v': [dict({'s': 'Regular'}, **sides[src + ' Regular']), dict({'s': 'Large'}, **sides[src + ' Large'])]}


groups = [
    ('Wings', [fl('Classic Wings', 'Classic Wings'), fl('Boneless Wings', 'Boneless Wings')]),
    ('Tenders & Sandwich', [fl('Chicken Tenders', 'Chicken Tenders'), fl('Chicken Sandwich', 'Chicken Sandwich')]),
    ('Sides', [
        rl('Seasoned Fries'), rl('Cheese Fries'), rl('Buffalo Ranch Fries'), rl('Louisiana Voodoo Fries'), rl('Fried Corn'),
        one('Veggie Sticks Celery'), one('Veggie Sticks Carrots'), one('Brownie'),
    ]),
    ('Dips', [one('Ranch Dip'), one('Blue Cheese Dip'), one('Honey Mustard Dip'), one('Cheddar Cheese Sauce Dip')]),
]

out = {
    'id': 'wingstop',
    'name': 'Wingstop',
    'source': PAGE,
    'sources': [PAGE, PDF],
    'asOf': '2026-11',
    'asOfNote': 'PDF prints no date; fetched 2026-11-30 (PDF file metadata: created 2025-04-11)',
    'evidence': 'downloaded',
    'groups': [{'name': g, 'items': its} for g, its in groups],
}
json.dump(out, open(os.path.join(R, 'out/wingstop.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('flavor rows', sum(len(v) for v in flavors.values()), '| side rows', len(sides), '| wrote', sum(len(i) for _, i in groups), 'items')
