#!/usr/bin/env python3
"""KFC: build out/kfc.json from raw/kfc/scraped.md (the nutrition table printed on https://www.kfc.com/full-nutrition-guide,
saved verbatim as scraped). Columns on the page:
item | Calories | Total Fat (g) | Saturated Fat (g) | Trans Fat (g) | Cholesterol (mg) | Sodium (mg) | Total Carbohydrates (g) |
Dietary Fiber (g) | Sugars (g) | Added Sugars (g) | Protein (g)
No nutrition numbers are typed here."""
import json, os, re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = 'https://www.kfc.com/full-nutrition-guide'
md = open(os.path.join(R, 'raw/kfc/scraped.md'), encoding='utf-8').read()
assert '**Last Updated:**\n11/23/2026' in md
assert 'Calories Sort by Calories' in md and md.index('Total Fat (g)') < md.index('Sodium (mg)') < md.index('Total Carbohydrates (g)') < md.index('Protein (g)Sort')


def num(x, grams):
    x = x.strip()
    if x == '<1' and grams:
        return 0.5
    x = x.replace(',', '')          # the page prints 2,120 for 2120
    if not re.match(r'^\d+(\.\d+)?$', x):
        raise SystemExit('bad number ' + x)
    return float(x) if '.' in x else int(x)


ROWS = {}   # (section, item name as printed) -> numbers
section = None
for line in md.splitlines():
    m = re.match(r'^\| ### (.*?) \|$', line)
    if m:
        section = m.group(1)
        continue
    m = re.match(r'^\| \[(.+?)\]\(https://www\.nutritionix\.com/kfc/menu/viewLabel "[^"]*"\).*?\|(.*)\|$', line)
    if not m:
        continue
    cells = [c.strip() for c in m.group(2).split('|')]
    if len(cells) != 11:
        raise SystemExit('unexpected row: ' + line[:120])
    key = (section, m.group(1))
    if key in ROWS:
        raise SystemExit('duplicate ' + str(key))
    ROWS[key] = {'k': num(cells[0], False), 'p': num(cells[10], True), 'c': num(cells[6], True), 'f': num(cells[1], True), 'na': num(cells[5], False)}


def clean(t):
    return re.sub(r'\s+', ' ', re.sub(r'[®™©]', '', t)).strip()


def one(sec, src, name=None, serv=None):
    d = {'n': name or clean(src)}
    if serv:
        d['serv'] = serv
    d.update(ROWS[(sec, src)])
    return d


def var(name, specs):
    """specs: (section, source name, label, serv or None)"""
    vs = []
    for sec, src, label, serv in specs:
        v = {'s': label}
        if serv:
            v['serv'] = serv
        v.update(ROWS[(sec, src)])
        vs.append(v)
    return {'n': name, 'v': vs}


def pieces(sec, prefix, name):
    return var(name, [(sec, prefix + ' ' + p, p, '1 piece') for p in ('Breast', 'Thigh', 'Drumstick', 'Whole Wing')])


SI, SF = 'Homestyle Sides (Individual)', 'Homestyle Sides (Family)'


def side(src, family=True):
    if not family:
        return one(SI, src)
    return var(clean(src), [(SI, src, 'Individual', None), (SF, src + ' (Family)', 'Family', None)])


BV = 'Beverages'


def drink(src, name=None, sizes=(12, 16, 20, 30)):
    return var(name or clean(src), [(BV, '%s (%d fl oz)' % (src, s), '%d fl oz' % s, '%d fl oz' % s) for s in sizes])


DS = 'Dipping Sauces & Condiments'
groups = [
    ('Chicken', [
        pieces('Original Recipe Chicken', 'Original Recipe® Chicken', 'Original Recipe Chicken'),
        pieces('Extra Crispy Chicken', 'Extra Crispy™ Chicken', 'Extra Crispy Chicken'),
        pieces('Kentucky Grilled Chicken', 'Kentucky Grilled Chicken®', 'Kentucky Grilled Chicken'),
        pieces('Spicy Crispy Chicken', 'Spicy Crispy Chicken', 'Spicy Crispy Chicken'),
        one('Original Recipe® Tenders', 'NEW! Original Recipe® Tender (each)', 'Original Recipe Tender', '1 tender'),
        one('Kentucky Fried Nuggets', 'Kentucky Fried Nuggets (1)', 'Kentucky Fried Nuggets', '1 nugget'),
    ]),
    ('Sandwiches', [one('Sandwiches', s) for s in ('Classic Chicken Sandwich', 'Spicy Chicken Sandwich', 'KFC Snacker', 'Twister®')]),
    ('Pot Pie and Bowls', [one('Pot Pie and Bowls', 'Chicken Pot Pie'), one('Pot Pie and Bowls', 'KFC® Famous Bowl')]),
    ('Homestyle Sides', [
        side('Secret Recipe Fries'), side('Mashed Potatoes With Gravy'), side('Mashed Potatoes'), side('Macaroni & Cheese'),
        side('Coleslaw'), side('Sweet Kernel Corn'), side('Corn on the Cob'), side('Green Beans'), side('BBQ Baked Beans'),
        side('Biscuit', False), side('KFC® Cornbread Muffin', False), side('Cheese Curds', False), side('Cheese Curd Snack Box', False),
    ]),
    ('Salads (does not include dressing or croutons)', [
        one('Salads<br>(Does not include dressing or croutons)', 'Caesar Side Salad'),
        one('Salads<br>(Does not include dressing or croutons)', 'House Side Salad'),
    ]),
    ('Dressing and Croutons', [one('Dressing and Croutons', s) for s in (
        'KFC® Creamy Parmesan Caesar Dressing', 'Heinz Buttermilk Dressing', 'Hidden Valley The Original Ranch Fat Free Dressing',
        'Marzetti Light Italian Dressing', 'Parmesan Garlic Croutons')]),
    ('Dipping Sauces & Condiments', [one(DS, s) for s in (
        'KFC Sauce - Dipping Sauce Cup', 'Ranch - Dipping Sauce Cup', 'Honey Mustard - Dipping Sauce Cup', 'BBQ - Dipping Sauce Cup',
        'Buffalo Ranch - Dipping Sauce Cup', 'Comeback Sauce - Dipping Sauce Cup', "Sticky Chicky Sweet n' Sour Dipping Sauce Cup",
        'Honey Sauce Packet', 'Ketchup', "Colonel's Buttery Spread")]),
    ('Desserts', [
        one('Desserts', 'Apple Turnover'), one('Desserts', 'Chocolate Chunk Cookie'),
        one('Desserts', 'Café Valley Chocolate Chip Cake (1 Slice)', 'Café Valley Chocolate Chip Cake', '1 slice'),
        one('Desserts', 'Café Valley Lemon Cake (1 Slice)', 'Café Valley Lemon Cake', '1 slice'),
    ]),
    ('Kids Meal', [
        one('Kids Meal', 'Kentucky Fried Chicken Nuggets Kids Meal'), one('Kids Meal', 'Original Recipe® Tenders Kids Meal'),
        one('Kids Drinks', 'Milk 1%'), one('Kids Drinks', 'Chocolate Milk 1%'), one('Kids Drinks', 'Capri Sun® 100% Juice Fruit Punch'),
    ]),
    ('Beverages', [
        drink('Pepsi®'), drink('Pepsi Zero Sugar®'), drink('Mountain Dew®'), drink('Diet Mountain Dew®'), drink('Dr Pepper®'),
        drink('Starry®'), drink('Mug Root Beer®'), drink('Tropicana® Fruit Punch'), drink('Tropicana® Pink Lemonade'),
        drink('Lipton® Brisk® Sweet Iced Tea'), drink('Lipton® Brisk® Unsweetened No Lemon Iced Tea'), drink('Southern Iced Tea'),
        one(BV, 'Classic Lemonade (20 fl oz)', 'Classic Lemonade', '20 fl oz'),
    ]),
]

out = {
    'id': 'kfc',
    'name': 'KFC',
    'source': URL,
    'sources': [URL],
    'asOf': '2026-11',
    'asOfNote': 'Page prints "Last Updated: 11/23/2026"',
    'evidence': 'transcribed',
    'groups': [{'name': n, 'items': its} for n, its in groups],
}
json.dump(out, open(os.path.join(R, 'out/kfc.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('parsed rows', len(ROWS), '| wrote', sum(len(i) for _, i in groups), 'items')
