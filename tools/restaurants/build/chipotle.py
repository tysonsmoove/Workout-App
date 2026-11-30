#!/usr/bin/env python3
"""Chipotle: reads raw/chipotle/page2.txt (pdftotext -layout of page 2 of the official US nutrition PDF)
and writes out/chipotle.json. No nutrition numbers are typed here: only pick lists and display names."""
import json
import os
import re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(R, 'raw', 'chipotle', 'page2.txt')
PDF = 'https://www.chipotle.com/content/dam/chipotle/menu/nutrition/US-Nutrition-Facts-Paper-Menu-3-2025.pdf'
CALC = 'https://www.chipotle.com/nutrition-calculator'
FRAG = 'https://www.chipotle.com/graphql/execute.json/chipotle/nutrition-facts;region=en-us;'

# Column order in the PDF (checked against the header word x-positions):
# Portion | Calories | Calories From Fat | Total Fat | Saturated Fats | Trans Fat | Cholesterol |
# Sodium | Carbohydrates | Dietary Fiber | Sugar | Protein
COLS = ['k', 'kfat', 'f', 'sat', 'trans', 'chol', 'na', 'c', 'fiber', 'sugar', 'p']


def num(s):
    s = s.strip()
    if s.startswith('<'):
        return 0.5
    v = float(s)
    return int(v) if v == int(v) else v


def parse():
    """Returns (main, kids): dicts name -> list of rows {serv, k, p, c, f, na}."""
    main, kids = {}, {}
    cur = main
    last = None
    for line in open(RAW, encoding='utf-8'):
        if line.strip().lower().startswith('kids menu'):
            cur = kids
            last = None
            continue
        parts = [x for x in re.split(r'\s{2,}', line.rstrip('\n')) if x.strip()]
        if len(parts) == 13:
            name, portion, vals = parts[0].strip(), parts[1].strip(), parts[2:]
        elif len(parts) == 12 and line.startswith('      ') and last:
            name, portion, vals = last, parts[0].strip(), parts[1:]   # second size row of a drink
        else:
            continue
        try:
            d = dict(zip(COLS, [num(v) for v in vals]))
        except ValueError:
            continue
        last = name
        cur.setdefault(name, []).append({'serv': portion, 'k': d['k'], 'p': d['p'], 'c': d['c'], 'f': d['f'], 'na': d['na']})
    return main, kids


def serv_text(s):
    s = s.replace('1 ea', '1 each').replace('2 ea', '2 each')
    return re.sub(r'(\d)oz', r'\1 oz', s)


def it(table, src, name=None, idx=0):
    r = table[src][idx]
    return {'n': name or src, 'serv': serv_text(r['serv']), 'k': r['k'], 'p': r['p'], 'c': r['c'], 'f': r['f'], 'na': r['na']}


def sized(table, src, name, labels):
    return {'n': name, 'v': [dict({'s': lab, 'serv': serv_text(r['serv'])}, **{k: r[k] for k in ('k', 'p', 'c', 'f', 'na')})
                             for lab, r in zip(labels, table[src])]}


def main():
    M, K = parse()
    rice = [it(M, 'Cilantro-Lime White Rice'), it(M, 'Cilantro-Lime Brown Rice')]
    beans = [it(M, 'Black Beans'), it(M, 'Pinto Beans')]
    protein = [it(M, x) for x in ('Chicken', 'Steak', 'Barbacoa', 'Carnitas', 'Sofritas')]
    salsa = [it(M, x) for x in ('Fresh Tomato Salsa', 'Roasted Chili-Corn Salsa', 'Tomatillo-Green Chili Salsa', 'Tomatillo-Red Chili Salsa')]
    top = [it(M, 'Fajita Vegetables'), it(M, 'Cheese'), it(M, 'Sour Cream'),
           it(M, 'Guacamole (topping/side)', 'Guacamole'), it(M, 'Queso Blanco (entreé)', 'Queso Blanco'),
           it(M, 'Romaine Lettuce (tacos)', 'Romaine Lettuce')]
    greens = [it(M, 'Supergreens Salad Mix')]
    dressing = [it(M, 'Chipotle-Honey Vinaigrette')]
    burrito_tortilla = [it(M, 'Flour Tortilla (burrito)', 'Flour Tortilla (burrito size)')]
    sides = [it(M, 'Chips (regular)', 'Chips, regular'), it(M, 'Chips (large)', 'Chips, large'),
             it(M, 'Guacamole (topping/side)', 'Side of Guacamole'), it(M, 'Guacamole (large)', 'Large Guacamole'),
             it(M, 'Queso Blanco (side)', 'Side of Queso Blanco'), it(M, 'Queso Blanco (large)', 'Large Queso Blanco')]

    def bowl_steps(first=None):
        steps = [first] if first else []
        steps += [
            {'name': 'Rice', 'max': 1, 'items': rice},
            {'name': 'Beans', 'max': 1, 'items': beans},
            {'name': 'Protein', 'max': 0, 'items': protein},
            {'name': 'Salsas', 'max': 0, 'items': salsa},
            {'name': 'Toppings', 'max': 0, 'items': top},
            {'name': 'Sides', 'max': 0, 'items': sides},
        ]
        return steps

    kid_names = lambda xs: [it(K, x) for x in xs]
    build = [
        {'name': 'Burrito bowl', 'steps': bowl_steps()},
        {'name': 'Burrito', 'steps': bowl_steps({'name': 'Tortilla', 'max': 1, 'items': burrito_tortilla})},
        {'name': 'Salad', 'steps': [{'name': 'Greens', 'max': 1, 'items': greens}] + bowl_steps()[:5]
            + [{'name': 'Dressing', 'max': 1, 'items': dressing}, {'name': 'Sides', 'max': 0, 'items': sides}]},
        {'name': "Kid's build your own", 'steps': [
            {'name': 'Tortillas', 'max': 1, 'items': [it(K, 'Flour Tortilla (taco)', 'Soft Flour Tortillas'),
                                                     it(K, 'Crispy Corn Tortilla', 'Crispy Corn Tortillas')]},
            {'name': 'Rice', 'max': 1, 'items': kid_names(['Cilantro-Lime White Rice', 'Cilantro-Lime Brown Rice'])},
            {'name': 'Beans', 'max': 1, 'items': kid_names(['Black Beans', 'Pinto Beans'])},
            {'name': 'Protein', 'max': 0, 'items': kid_names(['Chicken', 'Steak', 'Barbacoa', 'Carnitas', 'Sofritas'])},
            {'name': 'Toppings', 'max': 0, 'items': kid_names(['Fajita Vegetables', 'Fresh Tomato Salsa', 'Roasted Chili-Corn Salsa',
                                                              'Tomatillo-Green Chili Salsa', 'Tomatillo-Red Chili Salsa', 'Cheese',
                                                              'Sour Cream', 'Guacamole', 'Queso Blanco', 'Romaine Lettuce'])},
            {'name': 'Side', 'max': 0, 'items': [it(K, 'Chips', "Kid's Chips"), it(K, 'Mandarins'), it(K, 'Blueberries')]},
            {'name': 'Drink', 'max': 1, 'items': kid_names(['Organic Milk', 'Organic Chocolate Milk', 'Organic Apple Juice'])},
        ]},
    ]

    sz = ['Regular', 'Large']
    groups = [
        {'name': 'Chips & Sides', 'items': [
            {'n': 'Chips', 'v': [dict(s='Regular', **{k: v for k, v in it(M, 'Chips (regular)').items() if k != 'n'}),
                                 dict(s='Large', **{k: v for k, v in it(M, 'Chips (large)').items() if k != 'n'})]},
            {'n': 'Guacamole', 'v': [dict(s='Side', **{k: v for k, v in it(M, 'Guacamole (topping/side)').items() if k != 'n'}),
                                     dict(s='Large', **{k: v for k, v in it(M, 'Guacamole (large)').items() if k != 'n'})]},
            {'n': 'Queso Blanco', 'v': [dict(s='Side', **{k: v for k, v in it(M, 'Queso Blanco (side)').items() if k != 'n'}),
                                        dict(s='Large', **{k: v for k, v in it(M, 'Queso Blanco (large)').items() if k != 'n'})]},
            it(M, 'Chipotle-Honey Vinaigrette'),
        ]},
        {'name': 'Tortillas', 'items': [
            it(M, 'Flour Tortilla (burrito)', 'Flour Tortilla (burrito size)'),
            it(M, 'Flour Tortilla (taco)', 'Soft Flour Tortilla (taco size)'),
            it(M, 'Crispy Corn Tortilla', 'Crispy Corn Tortilla (taco)'),
        ]},
        {'name': 'Rice & Beans', 'items': rice + beans},
        {'name': 'Proteins', 'items': protein},
        {'name': 'Salsas', 'items': salsa},
        {'name': 'Toppings', 'items': top + greens},
        {'name': "Kid's Menu", 'items': [
            it(K, 'Flour Tortilla (quesadilla)', "Kid's Quesadilla Flour Tortilla"),
            it(K, 'Chips', "Kid's Chips"), it(K, 'Mandarins'), it(K, 'Blueberries'),
            it(K, 'Organic Milk'), it(K, 'Organic Chocolate Milk'), it(K, 'Organic Apple Juice'),
        ]},
        {'name': 'Drinks', 'items': [
            sized(M, 'Chipotle Iced Tea', 'Chipotle Iced Tea', sz),
            sized(M, 'Chipotle Sweet Iced Tea', 'Chipotle Sweet Iced Tea', sz),
            sized(M, 'Tractor Lemonade', 'Tractor Lemonade', sz),
            sized(M, 'Tractor Berry Agua Fresca', 'Tractor Berry Agua Fresca', sz),
            sized(M, 'Tractor Watermelon Limeade', 'Tractor Watermelon Limeade', sz),
            sized(M, 'Coca-Cola Classic', 'Coca-Cola Classic', sz),
            sized(M, 'Diet Coke', 'Diet Coke', sz),
            sized(M, 'Coca-Cola Zero', 'Coca-Cola Zero', sz),
            sized(M, 'Sprite', 'Sprite', sz),
        ]},
    ]
    out = {
        'id': 'chipotle', 'name': 'Chipotle', 'source': PDF, 'sources': [PDF, FRAG, CALC],
        'asOf': '2024-10',
        'asOfNote': 'PDF footer code OCT-2024-US-CK (file name says 3-2025); it is the sheet chipotle.com linked in Nov 2026',
        'evidence': 'downloaded', 'groups': groups, 'build': build,
    }
    json.dump(out, open(os.path.join(R, 'out', 'chipotle.json'), 'w'), indent=1, ensure_ascii=False)


if __name__ == '__main__':
    main()
