#!/usr/bin/env python3
"""Build out/dominos.json from Domino's own Nutrition Guide PDF (November 2025).

raw/dominos/DominosNutritionGuide.pdf, and its `pdftotext -tsv` word positions (.tsv).
Pages used: 15 (Specialty Pizzas, per slice by size, Hand Tossed crust) and
17 (Sandwiches, Pasta, Chicken & Sides). Numbers are read from the tsv by column position.
The pick list below only names rows (PDF wording) and groups. No numbers are typed here.
Pages 2-14 (build-your-own, published per component: crust, sauce, cheese, each topping)
are not used: a whole cheese or pepperoni slice would have to be added up, which is not allowed.
"""
import json
import os
import re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TSV = os.path.join(R, 'raw', 'dominos', 'DominosNutritionGuide.tsv')
COLS = ['weight', 'k', 'f', 'sat', 'trans', 'chol', 'na', 'c', 'fiber', 'sugars', 'added', 'p']
# layout constants (x positions in points), not nutrition data
LAYOUT = {15: {'name_max': 160, 'serv_max': 228}, 17: {'name_max': 188, 'serv_max': 258}}
NUM = re.compile(r'^\d+(\.\d+)?$')
SIZES = {'S': 'Small (10")', 'M': 'Medium (12")', 'L': 'Large (14")', 'XL': 'Extra Large (16")'}


def load(page):
    words = []
    for line in open(TSV, encoding='utf-8'):
        t = line.rstrip('\n').split('\t')
        if len(t) >= 12 and t[0] == '5' and int(t[1]) == page:
            words.append((float(t[7]), float(t[6]), float(t[8]), float(t[9]), t[11]))
    return words


def parse(page):
    lay = LAYOUT[page]
    words = load(page)
    # column centres from the rotated header words (top of page)
    head = {}
    for top, left, width, height, text in words:
        if top < 140 and text in ('Calories', 'Protein') and text not in head:
            head[text] = left + width / 2
    step = (head['Protein'] - head['Calories']) / 10.0
    rows, names, section = [], [], None
    lines = []
    for w in sorted(words):
        if w[0] < 94:      # header band (rotated column titles, page title) is above y=94
            continue
        if lines and abs(w[0] - lines[-1][0]) < 1.0:
            lines[-1][1].append(w)
        else:
            lines.append([w[0], [w]])
    for top, ws in lines:
        ws.sort(key=lambda w: w[1])
        name = ' '.join(w[4] for w in ws if w[1] < lay['name_max'])
        serv = ' '.join(w[4] for w in ws if lay['name_max'] <= w[1] < lay['serv_max'])
        vals, bad = {}, False
        for _, left, width, _, text in ws:
            if left < lay['serv_max']:
                continue
            i = round((left + width / 2 - head['Calories']) / step) + 1
            if not (0 <= i < len(COLS)) or COLS[i] in vals or not NUM.match(text):
                bad = True
                continue
            vals[COLS[i]] = text
        if vals:
            rows.append({'y': top, 'name': name, 'serv': serv, 'vals': vals, 'bad': bad or len(vals) != len(COLS),
                         'section': section})
        elif name:
            names.append((top, name))
        elif serv and not name and rows and abs(top - rows[-1]['y']) < 1.5 and not rows[-1]['serv']:
            rows[-1]['serv'] = serv
        elif ws and ws[0][1] > 200 and all(w[4].upper() == w[4] for w in ws):
            section = ' '.join(w[4] for w in ws)
    # serving text / names printed on a slightly different baseline than the numbers
    for r in rows:
        if not r['name']:
            near = [n for y, n in names if abs(y - r['y']) < 16.5]
            if len(near) == 1:
                r['name'] = near[0]
    # a name printed once for two stacked rows (pasta: bread bowl / dish) sits on one of them
    named = [(r['y'], r['name']) for r in rows if r['name']]
    for r in rows:
        if not r['name']:
            near = [n for y, n in named if abs(y - r['y']) < 11.5]
            if len(near) == 1:
                r['name'] = near[0]
    return rows


def num(text):
    v = float(text)
    return int(v) if v == int(v) else v


def numbers(r, what):
    if r['bad']:
        raise SystemExit('unclean row in PDF text, refusing: ' + what)
    v = r['vals']
    return {'k': num(v['k']), 'p': num(v['p']), 'c': num(v['c']), 'f': num(v['f']), 'na': num(v['na'])}


SPECIALTY = ["The People's Pizza – Deluxe", 'ExtravaganZZa', 'Honolulu Hawaiian', 'MeatZZa', 'Memphis BBQ Chicken',
             'Pacific Veggie', 'Philly Cheese Steak', 'Spicy Chicken Bacon Ranch', 'Spinach & Feta',
             'Ultimate Pepperoni', 'Wisconsin 6 Cheese']
# (group, PDF section, PDF row name, display name or None)
SIDES = [
    ('Chicken', 'CHICKEN', 'Boneless Chicken', None),
    ('Chicken', 'CHICKEN', 'Plain Wings (No sauce)', None),
    ('Chicken', 'CHICKEN', 'Hot Buffalo Wings', None),
    ('Chicken', 'CHICKEN', 'Mild Buffalo Wings', None),
    ('Chicken', 'CHICKEN', 'Honey BBQ Wings', None),
    ('Chicken', 'CHICKEN', 'Garlic Parmesan Wings', None),
    ('Chicken', 'CHICKEN', 'Sweet Mango Habanero Wings', None),
    ('Chicken', 'CHICKEN', 'Classic Hot Buffalo Loaded Chicken', None),
    ('Chicken', 'CHICKEN', 'Crispy Bacon & Tomato Loaded Chicken', None),
    ('Chicken', 'CHICKEN', 'Sweet BBQ Bacon Loaded Chicken', None),
    ('Breads', 'BREADS', 'Garlic Bread Bites', None),
    ('Breads', 'BREADS', 'Parmesan Bread Bites', None),
    ('Breads', 'BREADS', 'Stuffed Cheesy Bread', None),
    ('Breads', 'BREADS', 'Bacon & Jalapeno Stuffed Cheesy Bread', None),
    ('Breads', 'BREADS', 'Pepperoni Stuffed Cheesy Bread', None),
    ('Breads', 'BREADS', 'Spinach & Feta Stuffed Cheesy Bread', None),
    ('Loaded Tots', 'LOADED TOTS', 'Cheddar Bacon Loaded Tots', None),
    ('Loaded Tots', 'LOADED TOTS', 'Melty 3-Cheese Loaded Tots', None),
    ('Loaded Tots', 'LOADED TOTS', 'Philly Cheese Steak Loaded Tots', None),
    ('Oven-Baked Sandwiches', 'OVEN-BAKED SANDWICHES', 'Buffalo Chicken', 'Buffalo Chicken Sandwich'),
    ('Oven-Baked Sandwiches', 'OVEN-BAKED SANDWICHES', 'Chicken Bacon Ranch', 'Chicken Bacon Ranch Sandwich'),
    ('Oven-Baked Sandwiches', 'OVEN-BAKED SANDWICHES', 'Chicken Parm', 'Chicken Parm Sandwich'),
    ('Oven-Baked Sandwiches', 'OVEN-BAKED SANDWICHES', 'Italian', 'Italian Sandwich'),
    ('Oven-Baked Sandwiches', 'OVEN-BAKED SANDWICHES', 'Philly Cheese Steak', 'Philly Cheese Steak Sandwich'),
    ('Oven-Baked Sandwiches', 'OVEN-BAKED SANDWICHES', 'Sweet & Spicy Chicken Habanero', 'Sweet & Spicy Chicken Habanero Sandwich'),
    ('Penne Pasta', 'PENNE PASTA', 'Chicken Alfredo', 'Chicken Alfredo Pasta'),
    ('Penne Pasta', 'PENNE PASTA', 'Italian Sausage Marinara', 'Italian Sausage Marinara Pasta'),
    ('Penne Pasta', 'PENNE PASTA', '5-Cheese Mac & Cheese', None),
    ('Penne Pasta', 'PENNE PASTA', 'Spicy Buffalo 5-Cheese Mac & Cheese', None),
    ('Salads', 'SALADS', 'Classic Garden Salad', None),
    ('Salads', 'SALADS', 'Chicken Caesar Salad', None),
    ('Desserts', 'DESSERTS', 'Chocolate Lava Crunch Cake', None),
    ('Desserts', 'DESSERTS', 'Marbled Cookie Brownie', None),
    ('Desserts', 'DESSERTS', 'Cinnamon Bread Bites', None),
    ('Dipping Cups', 'DIPPING CUPS', 'Ranch', 'Ranch Dipping Cup'),
    ('Dipping Cups', 'DIPPING CUPS', 'Garlic', 'Garlic Dipping Cup'),
    ('Dipping Cups', 'DIPPING CUPS', 'Marinara', 'Marinara Dipping Cup'),
    ('Dipping Cups', 'DIPPING CUPS', 'Blue Cheese', 'Blue Cheese Dipping Cup'),
    ('Dipping Cups', 'DIPPING CUPS', 'Sweet Icing', 'Sweet Icing Dipping Cup'),
]


def main():
    groups, order = {}, []

    def add(group, item):
        if group not in groups:
            groups[group] = []
            order.append(group)
        groups[group].append(item)

    p15 = parse(15)
    for name in SPECIALTY:
        rs = [r for r in p15 if r['name'] == name]
        if len(rs) != 4:
            raise SystemExit('expected 4 size rows for %s, got %d' % (name, len(rs)))
        v = []
        for r in rs:
            m = re.match(r'^(S|M|L|XL) \((1/\d pizza)\)$', r['serv'])
            if not m:
                raise SystemExit('bad serving text: %r' % r['serv'])
            row = {'s': SIZES[m.group(1)], 'serv': m.group(2)}
            row.update(numbers(r, name + ' ' + r['serv']))
            v.append(row)
        if [x['s'] for x in v] != list(SIZES.values()):
            raise SystemExit('size order wrong for ' + name)
        add('Specialty Pizzas (Hand Tossed, per slice)', {'n': name.replace(' – ', ' - ') + ('' if 'Pizza' in name else ' Pizza'), 'v': v})

    p17 = parse(17)
    for group, section, name, display in SIDES:
        rs = [r for r in p17 if r['section'] == section and r['name'] == name]
        if not rs:
            raise SystemExit('not found: %s / %s' % (section, name))
        item = {'n': display or name}
        if len(rs) == 1:
            item['serv'] = rs[0]['serv'].lower()
            item.update(numbers(rs[0], name))
        else:
            item['v'] = [dict({'s': r['serv'][0].upper() + r['serv'][1:]}, **numbers(r, name)) for r in rs]
        add(group, item)

    pdf = 'https://cache.dominos.com/olo/6_168_0/assets/build/market/US/_en/pdf/DominosNutritionGuide.pdf'
    out = {
        'id': 'dominos', 'name': "Domino's",
        'source': pdf,
        'sources': [pdf, 'https://www.dominos.com/en/pages/content/nutritional/cal-o-meter'],
        'asOf': '2025-11',
        'asOfNote': 'PDF cover says "November 2025"',
        'evidence': 'downloaded',
        'groups': [{'name': g, 'items': groups[g]} for g in order],
    }
    with open(os.path.join(R, 'out', 'dominos.json'), 'w') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print('items', sum(len(v) for v in groups.values()))


if __name__ == '__main__':
    main()
