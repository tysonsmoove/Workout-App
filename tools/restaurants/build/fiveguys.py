"""Build out/fiveguys.json from raw/fiveguys/nutrition.txt (pdftotext -layout of the official PDF).

Five Guys publishes full nutrition per component (patty, bun, topping, fries size, shake base, mix-in),
not per assembled burger. Rows are copied as published; nothing is added up. This script holds only
the pick list (section, row name as printed, display name).
"""
import json
import re

R = '/tmp/claude-0/-home-user-Workout-App/703b709c-cc5f-5051-ba32-9593537ae205/scratchpad/rest/'
URL = 'https://www.fiveguys.com/wp-content/uploads/2025/07/five-guys-us-nutrition-allergen-guide-english-1-final.pdf'
NUM = r'(?:<\s*1|\d+(?:\.\d+)?(?:-\d+)?)'
ROW = re.compile(r'^\s*(\S.*?)\s{2,}(' + NUM + r'(?:\s+' + NUM + r'){11})\s*$')

rows = {}      # (section, occurrence index, name) -> values
section = None
seen = {}
for line in open(R + 'raw/fiveguys/nutrition.txt', encoding='utf-8'):
    if 'INGREDIENT LISTING' in line:
        break
    m = ROW.match(line)
    if not m:
        s = line.strip()
        if s and s.split(' (')[0].split(' - ')[0].isupper() and len(s) < 200 and 'NUTRITION' not in s:
            new = s.split(' (')[0].split(' - ')[0].strip()
            section = (section + ' MIX-INS') if new == 'MIX-INS' else new
            seen = {}
        continue
    name = re.sub(r'\s+', ' ', m.group(1))
    vals = re.findall(NUM, m.group(2))
    assert len(vals) == 12, line
    i = seen.get(name, 0)
    seen[name] = i + 1
    rows[(section, i, name)] = vals


def val(x):
    if x.replace(' ', '') == '<1':
        return 0.5
    x = float(x)
    return int(x) if x == int(x) else x


def facts(sec, name, i=0):
    v = rows[(sec, i, name)]
    # columns: serving g, calories, cal from fat, total fat, sat fat, trans fat, cholesterol, sodium,
    #          carbs, fiber, sugars, protein
    return {'serv': v[0] + ' g', 'k': val(v[1]), 'p': val(v[11]), 'c': val(v[8]), 'f': val(v[3]), 'na': val(v[7])}


def tidy(n):
    return re.sub(r'\s+', ' ', re.sub(r'[®™©]', '', n)).strip()


def plain(sec, name, disp=None, i=0):
    return dict({'n': disp or tidy(name)}, **{k: v for k, v in facts(sec, name, i).items()})


def sized(disp, sec, pairs):
    return {'n': disp, 'v': [dict({'s': lab}, **facts(sec, nm)) for nm, lab in pairs]}


F = 'FRIES'
groups = [
    {'name': 'Meat', 'items': [
        plain('MEAT', 'Hamburger Patty'),
        plain('MEAT', 'Mini Patty'),
        plain('MEAT', 'Bacon (2 pieces) (Supplier S)'),
        plain('MEAT', 'Bacon (2 pieces) (Supplier D)'),
        plain('MEAT', 'Hot Dog (Supplier H)'),
        plain('MEAT', 'Hot Dog (Supplier K)'),
    ]},
    {'name': 'Bun', 'items': [
        plain('BUN', 'Hamburger Bun'), plain('BUN', 'Mini Bun'), plain('BUN', 'Hot Dog Buns', 'Hot Dog Bun'),
    ]},
    {'name': 'Fries', 'items': [
        sized('Five Guys Style Fries', F, [('Little Five Guys Style', 'Little'),
                                           ('Regular Five Guys Style', 'Regular'),
                                           ('Large Five Guys Style', 'Large')]),
        sized('Cajun Style Fries', F, [('Little Cajun Style', 'Little'), ('Regular Cajun Style', 'Regular'),
                                       ('Large Cajun Style', 'Large')]),
    ]},
    {'name': 'Toppings', 'items': [plain('TOPPINGS', n) for n in [
        'Cheese (1 slice) (Supplier K)', 'Cheese (1 slice) (Supplier S)', 'Mayonnaise (Supplier K)',
        'Mayonnaise (Supplier S)', 'Ketchup', 'Mustard', 'Lettuce', 'Tomatoes', 'Pickles (Supplier M)',
        'Onions / Grilled Onions', 'Grilled Mushrooms', 'Jalapeño Peppers', 'Green Peppers', 'Relish',
        'BBQ Sauce', 'A.1.® Sauce', 'Hot Sauce']]},
    {'name': 'Milkshakes', 'items': [plain('MILKSHAKES', 'Vanilla Shake Base'),
                                    plain('MILKSHAKES', 'Whipped Cream (Supplier S)')] +
        [plain('MILKSHAKES MIX-INS', n, 'Shake Mix-In: ' + tidy(n)) for n in [
            'Chocolate', 'Strawberry', 'Banana Marinade', 'Coffee', 'Salted Caramel', 'Peanut Butter',
            'Oreo® Cookie Pieces', 'Oreo® Crème', 'Reese’s® Peanut Butter Cup', 'Blackberry Sauce']]},
    {'name': 'Sauces & Other', 'items': [
        plain('SAUCES', 'Five Guys Sauce'), plain('SAUCES', 'Cheese Sauce'),
        plain('PEANUTS', 'Bulk Peanuts (1oz.)', 'Peanuts (1 oz)'),
    ]},
    {'name': 'Drinks', 'items': [plain('DRINKS', n) for n in
                                 ['Chocolate Milk', 'Low Fat Milk', 'Apple Juice', 'Orange Juice Blend']]},
]
out = {
    'id': 'fiveguys', 'name': 'Five Guys', 'source': URL,
    'sources': [URL, 'https://www.fiveguys.com/nutritional-allergy-information/'],
    'asOf': '2026-11',
    'asOfNote': 'PDF has no printed date; fetched November 2026 (file metadata: modified 2026-09-02)',
    'evidence': 'downloaded', 'groups': groups,
}
json.dump(out, open(R + 'out/fiveguys.json', 'w'), indent=1, ensure_ascii=False)
print('items', sum(len(g['items']) for g in groups))
for g in groups:
    for it in g['items']:
        print(g['name'], '|', json.dumps(it, ensure_ascii=False)[:230])
