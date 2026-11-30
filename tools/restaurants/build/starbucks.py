#!/usr/bin/env python3
"""Build out/starbucks.json from raw/starbucks/prod_<productNumber>_<form>.json.

Each raw file is the unchanged response of
  https://www.starbucks.com/apiproxy/v1/ordering/<productNumber>/<form>
(the product data the starbucks.com menu pages load). All numbers are read from
those files by code. The pick list below only chooses items, names and groups.

Starbucks publishes nutrition per size for the STANDARD recipe only (the default
milk). The milk label `m` is the default milk named in that size's recipe.
No other milk is published, so no other milk appears here.
"""
import json
import os
import re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(R, 'raw', 'starbucks')
SIZES = ('Tall', 'Grande', 'Venti')

# (group, productNumber, form, display name or None to use the API name)
PICK = [
    ('Hot Coffee & Espresso', 480, 'hot', 'Pike Place Roast (Medium Roast Brewed Coffee)'),
    ('Hot Coffee & Espresso', 406, 'hot', None),
    ('Hot Coffee & Espresso', 407, 'hot', None),
    ('Hot Coffee & Espresso', 409, 'hot', None),
    ('Hot Coffee & Espresso', 565, 'hot', None),
    ('Hot Coffee & Espresso', 413, 'hot', None),
    ('Hot Coffee & Espresso', 408, 'hot', None),
    ('Hot Coffee & Espresso', 420, 'hot', None),
    ('Hot Coffee & Espresso', 2122164, 'hot', None),
    ('Hot Coffee & Espresso', 414, 'hot', None),
    ('Hot Coffee & Espresso', 418, 'hot', None),
    ('Cold Coffee & Espresso', 407, 'iced', None),
    ('Cold Coffee & Espresso', 413, 'iced', None),
    ('Cold Coffee & Espresso', 408, 'iced', None),
    ('Cold Coffee & Espresso', 420, 'iced', None),
    ('Cold Coffee & Espresso', 2122164, 'iced', None),
    ('Cold Coffee & Espresso', 565, 'iced', None),
    ('Cold Coffee & Espresso', 406, 'iced', None),
    ('Cold Coffee & Espresso', 2123425, 'iced', None),
    ('Cold Coffee & Espresso', 2123431, 'iced', None),
    ('Cold Coffee & Espresso', 2123863, 'iced', None),
    ('Cold Coffee & Espresso', 2121255, 'iced', None),
    ('Cold Coffee & Espresso', 2121859, 'iced', None),
    ('Cold Coffee & Espresso', 418, 'iced', None),
    ('Tea', 466, 'hot', None),
    ('Tea', 466, 'iced', None),
    ('Tea', 468, 'hot', None),
    ('Tea', 468, 'iced', None),
    ('Tea', 477, 'hot', None),
    ('Tea', 457, 'iced', None),
    ('Refreshers', 2121342, 'iced', None),
    ('Refreshers', 2122677, 'iced', None),
    ('Refreshers', 2122725, 'iced', None),
    ('Refreshers', 2122275, 'iced', None),
    ('Refreshers', 2122756, 'iced', None),
    ('Frappuccino Blended Beverages', 424, 'iced', None),
    ('Frappuccino Blended Beverages', 426, 'iced', None),
    ('Frappuccino Blended Beverages', 483, 'iced', None),
    ('Frappuccino Blended Beverages', 440, 'iced', None),
    ('Frappuccino Blended Beverages', 956, 'iced', None),
    ('Hot Chocolate', 471, 'hot', None),
    ('Breakfast', 2121219, 'single', None),
    ('Breakfast', 369, 'single', None),
    ('Breakfast', 367, 'single', None),
    ('Breakfast', 368, 'single', None),
    ('Breakfast', 2123885, 'single', None),
    ('Breakfast', 2122132, 'single', None),
    ('Breakfast', 2123236, 'single', None),
    ('Breakfast', 2123181, 'single', None),
    ('Breakfast', 371, 'single', None),
    ('Breakfast', 2122116, 'single', None),
    ('Breakfast', 2122117, 'single', None),
    ('Breakfast', 2123269, 'single', None),
    ('Breakfast', 301, 'single', None),
    ('Bakery', 1033, 'single', None),
    ('Bakery', 1028, 'single', None),
    ('Bakery', 1040, 'single', None),
    ('Bakery', 321, 'single', None),
    ('Bakery', 324, 'single', None),
    ('Bakery', 1256, 'single', None),
    ('Bakery', 1254, 'single', None),
    ('Bakery', 2123882, 'single', None),
    ('Bakery', 1021, 'single', None),
    ('Treats', 784, 'single', None),
    ('Treats', 2122714, 'single', None),
    ('Treats', 1130, 'single', None),
    ('Lunch & Protein Boxes', 2123039, 'single', None),
    ('Lunch & Protein Boxes', 573, 'single', None),
    ('Lunch & Protein Boxes', 41046, 'single', None),
    ('Lunch & Protein Boxes', 2123222, 'single', None),
]


def tidy(name):
    return re.sub(r'\s+', ' ', re.sub(r'[®™©]', '', name)).strip()


def milk_names(product):
    out = {}

    def walk(o):
        if o.get('name') == 'Milk Options':
            for x in o.get('products', []):
                out[x['productNumber']] = x['form']['name']
        for c in o.get('children', []):
            walk(c)
    for o in product.get('productOptions', []):
        walk(o)
    return out


def numbers(size):
    n = size['nutrition']
    facts = {a['id']: a['value'] for a in n['additionalFacts']}
    row = {
        'serv': n['servingSize']['displayValue'].strip(),
        'k': n['calories']['displayValue'],
        'p': facts['protein'],
        'c': facts['totalCarbs'],
        'f': facts['totalFat'],
    }
    if facts.get('sodium') is not None:
        row['na'] = facts['sodium']
    for key in ('k', 'p', 'c', 'f'):
        if not isinstance(row[key], (int, float)) or isinstance(row[key], bool):
            raise SystemExit('non-numeric %s in %r' % (key, size.get('name')))
    return row


def main():
    groups, order, urls = {}, [], []
    for group, num, form, display in PICK:
        url = 'https://www.starbucks.com/apiproxy/v1/ordering/%d/%s' % (num, form)
        urls.append(url)
        d = json.load(open(os.path.join(RAW, 'prod_%d_%s.json' % (num, form))))
        p = d['products'][0]
        if p['productNumber'] != num:
            raise SystemExit('product number mismatch in %d/%s' % (num, form))
        item = {'n': display or tidy(p['name'])}
        if form == 'single':
            if len(p['sizes']) != 1:
                raise SystemExit('expected one size for %d' % num)
            item.update(numbers(p['sizes'][0]))
        else:
            milks = milk_names(p)
            v = []
            for s in p['sizes']:
                if s['name'] not in SIZES:
                    continue
                default_milk = [milks[r['productOption']['productNumber']]
                                for r in (s.get('recipe') or {}).get('default', [])
                                if r['productOption']['productNumber'] in milks]
                if len(default_milk) > 1:
                    raise SystemExit('more than one default milk in %d/%s' % (num, form))
                row = {'s': s['name']}
                if default_milk:
                    row['m'] = default_milk[0]
                row.update(numbers(s))
                v.append(row)
            if [x['s'] for x in v] != list(SIZES):
                raise SystemExit('sizes missing for %d/%s: %r' % (num, form, [x['s'] for x in v]))
            item['v'] = v
        if group not in groups:
            groups[group] = []
            order.append(group)
        groups[group].append(item)

    out = {
        'id': 'starbucks',
        'name': 'Starbucks',
        'source': 'https://www.starbucks.com/menu',
        'sources': ['https://www.starbucks.com/menu',
                    'https://www.starbucks.com/apiproxy/v1/ordering/menu'] + urls,
        'asOf': '2026-11',
        'asOfNote': 'Undated product data; fetched November 2026. Standard recipe (default milk) only',
        'evidence': 'downloaded',
        'groups': [{'name': g, 'items': groups[g]} for g in order],
    }
    with open(os.path.join(R, 'out', 'starbucks.json'), 'w') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print('items', sum(len(groups[g]) for g in order))


if __name__ == '__main__':
    main()
