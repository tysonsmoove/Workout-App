#!/usr/bin/env python3
"""Build out/dunkin.json from Dunkin's own nutrition guide PDF.

raw/dunkin/DD_W8_nutrition_guide.pdf  (linked from https://www.dunkindonuts.com/en/menu/nutrition)
raw/dunkin/DD_W8_nutrition_guide.tsv  = pdftotext -tsv of that PDF
dunkin_parse.py turns the tsv into rows by column position. Numbers are never typed here:
the pick list below only names the PDF rows to keep (exact PDF wording) and their group.
Only the main guide (PDF page 13 onward) is used; pages 1-12 are "Limited Time Products".
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dunkin_parse  # noqa: E402

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIZE_RE = re.compile(r'\s*-?\s*(Extra Large|Large|Medium|Small)$')
SIZE_ORDER = ['Small', 'Medium', 'Large', 'Extra Large']

# (group, PDF section, PDF name without the size suffix, display name or None)
PICK = [
    ('Hot Coffee', 'Hot Coffee', 'Hot Coffee', 'Hot Coffee, Black'),
    ('Hot Coffee', 'Hot Coffee', 'Hot Coffee with Cream', None),
    ('Hot Coffee', 'Hot Coffee', 'Hot Coffee with Cream and Sugar', None),
    ('Hot Coffee', 'Hot Coffee', 'Hot Coffee with Whole Milk', None),
    ('Hot Coffee', 'Hot Coffee', 'Hot Coffee with Oatmilk', None),
    ('Hot Coffee', 'Hot Coffee', 'Hot Coffee with AlmondMilk', 'Hot Coffee with Almondmilk'),
    ('Hot Coffee', 'Hot Coffee', 'Caramel Swirl Hot Coffee with Cream', None),
    ('Iced Coffee & Cold Brew', 'Iced Coffee', 'Iced Coffee', 'Iced Coffee, Black'),
    ('Iced Coffee & Cold Brew', 'Iced Coffee', 'Iced Coffee with Cream', None),
    ('Iced Coffee & Cold Brew', 'Iced Coffee', 'Iced Coffee with Cream and Sugar', None),
    ('Iced Coffee & Cold Brew', 'Iced Coffee', 'Iced Coffee with Whole Milk', None),
    ('Iced Coffee & Cold Brew', 'Iced Coffee', 'Iced Coffee with Oatmilk', None),
    ('Iced Coffee & Cold Brew', 'Iced Coffee', 'Iced Coffee with AlmondMilk', 'Iced Coffee with Almondmilk'),
    ('Iced Coffee & Cold Brew', 'Iced Coffee', 'Caramel Swirl Iced Coffee with Cream', None),
    ('Iced Coffee & Cold Brew', 'Iced Coffee', 'French Vanilla Swirl Iced Coffee with Cream', None),
    ('Iced Coffee & Cold Brew', 'Cold Brew Coffee', 'Cold Brew Coffee', 'Cold Brew Coffee, Black'),
    ('Iced Coffee & Cold Brew', 'Cold Brew Coffee', 'Cold Brew Coffee with Cream', None),
    ('Hot Espresso Drinks', 'Hot Latte', 'Hot Latte with Whole Milk', None),
    ('Hot Espresso Drinks', 'Hot Latte', 'Hot Latte with Skim Milk', None),
    ('Hot Espresso Drinks', 'Hot Latte', 'Hot Latte with Oatmilk', None),
    ('Hot Espresso Drinks', 'Hot Latte', 'Hot Latte with AlmondMilk', 'Hot Latte with Almondmilk'),
    ('Hot Espresso Drinks', 'Hot Latte', 'Caramel Swirl Hot Latte with Whole Milk', None),
    ('Hot Espresso Drinks', 'Hot Latte', 'Chai Hot Latte with Whole Milk', None),
    ('Hot Espresso Drinks', 'Hot Cappuccino', 'Cappuccino with Whole Milk', None),
    ('Hot Espresso Drinks', 'Hot Americano', 'Americano', None),
    ('Iced Espresso Drinks', 'Iced Latte', 'Iced Latte with Whole Milk', None),
    ('Iced Espresso Drinks', 'Iced Latte', 'Iced Latte with Skim Milk', None),
    ('Iced Espresso Drinks', 'Iced Latte', 'Iced Latte with Oatmilk', None),
    ('Iced Espresso Drinks', 'Iced Latte', 'Iced Latte with AlmondMilk', 'Iced Latte with Almondmilk'),
    ('Iced Espresso Drinks', 'Iced Latte', 'Caramel Swirl Iced Latte with Whole Milk', None),
    ('Iced Espresso Drinks', 'Iced Latte', 'French Vanilla Swirl Iced Latte with Whole Milk', None),
    ('Iced Espresso Drinks', 'Iced Latte', 'Mocha Swirl Iced Latte with Whole Milk', None),
    ('Iced Espresso Drinks', 'Iced Latte', 'Caramel Craze Signature Iced Latte with Whole Milk', None),
    ('Iced Espresso Drinks', 'Iced Latte', 'Chai Iced Latte with Whole Milk', None),
    ('Iced Espresso Drinks', 'Iced Latte', 'Matcha Iced Latte with Whole Milk', None),
    ('Iced Espresso Drinks', 'Iced Macchiato', 'Caramel Swirl Iced Macchiato with Whole Milk', None),
    ('Iced Espresso Drinks', 'Iced Americano', 'Iced Americano', None),
    ('Iced Espresso Drinks', 'Iced Espresso', "Brown Sugar Shakin' Espresso", None),
    ('Teas, Refreshers & Frozen', 'Iced Tea', 'Iced Tea Unsweetened', None),
    ('Teas, Refreshers & Frozen', 'Iced Tea', 'Iced Tea Sweetened', None),
    ('Teas, Refreshers & Frozen', "Dunkin' Refreshers", "Strawberry Dragonfruit Dunkin' Refresher", None),
    ('Teas, Refreshers & Frozen', "Dunkin' Refreshers", "Mango Pineapple Dunkin' Refresher", None),
    ('Teas, Refreshers & Frozen', 'Hot Chocolate', 'Original Hot Chocolate', None),
    ('Teas, Refreshers & Frozen', 'Coffee Chiller', 'Coffee Chiller with Cream', None),
    ('Sandwiches & Wraps', 'Sandwiches', 'Bacon, Egg and Cheese on Croissant', None),
    ('Sandwiches & Wraps', 'Sandwiches', 'Bacon, Egg and Cheese on English Muffin', None),
    ('Sandwiches & Wraps', 'Sandwiches', 'Bacon, Egg and Cheese on a Plain Bagel', None),
    ('Sandwiches & Wraps', 'Sandwiches', 'Sausage, Egg and Cheese on English Muffin', None),
    ('Sandwiches & Wraps', 'Sandwiches', 'Sausage, Egg and Cheese on a Plain Bagel', None),
    ('Sandwiches & Wraps', 'Sandwiches', 'Egg and Cheese on English Muffin', None),
    ('Sandwiches & Wraps', 'Sandwiches', 'Sourdough Breakfast Sandwich', None),
    ('Sandwiches & Wraps', 'Sandwiches', 'Bacon, Egg and Cheese Wake-Up Wrap', None),
    ('Sandwiches & Wraps', 'Sandwiches', 'Sausage, Egg and Cheese Wake-Up Wrap', None),
    ('Sandwiches & Wraps', 'Sandwiches', 'Egg and Cheese Wake-Up Wrap', None),
    ('Sandwiches & Wraps', 'Hash Browns', 'Hash Browns', None),
    ('Sandwiches & Wraps', 'Avocado Toast', 'Avocado Toast', None),
    ('Bagels & Bakery', 'Bagels', 'Plain Bagel', None),
    ('Bagels & Bakery', 'Bagels', 'Everything Bagel', None),
    ('Bagels & Bakery', 'Cream Cheese Spread', 'Classic Plain Cream Cheese Spread', None),
    ('Bagels & Bakery', 'Other Bakery', 'Plain Butter Croissant', None),
    ('Bagels & Bakery', 'Muffins', 'Blueberry Muffin', None),
    ('Donuts & Munchkins', 'Donuts', 'Glazed Donut', None),
    ('Donuts & Munchkins', 'Donuts', 'Boston Kreme Donut', None),
    ('Donuts & Munchkins', 'Donuts', 'Chocolate Frosted Donut', None),
    ('Donuts & Munchkins', 'Donuts', 'Strawberry Frosted with Sprinkles Donut', None),
    ('Donuts & Munchkins', 'Donuts', 'Jelly Donut', None),
    ('Donuts & Munchkins', 'Donuts', 'Old Fashioned Donut', None),
    ('Donuts & Munchkins', 'Donuts', 'Glazed Chocolate Donut', None),
    ('Donuts & Munchkins', 'Munchkins', 'Glazed Munchkins', None),
]


def num(text, grams):
    t = text.replace(',', '')
    if t.startswith('<'):
        if not grams:
            raise SystemExit('unexpected "<" in a non-gram column: ' + text)
        return 0.5
    v = float(t)
    return int(v) if v == int(v) else v


def numbers(r):
    out = {'k': num(r['Calories'], False), 'p': num(r['Protein (g)'], True),
           'c': num(r['Total Carb (g)'], True), 'f': num(r['Total Fat (g)'], True)}
    if 'Sodium (mg)' in r:
        out['na'] = num(r['Sodium (mg)'], False)
    return out


def tidy(s):
    return re.sub(r'\s+', ' ', re.sub(r'[®™©]|\(R\)', '', s)).strip()


def main():
    index = {}
    for r in dunkin_parse.parse():
        if r['page'] < 13:            # limited-time section
            continue
        name = r['name']
        m = SIZE_RE.search(name)
        base, size = (name[:m.start()].strip(), m.group(1)) if m else (name, None)
        key = (r['section'], base)
        slot = index.setdefault(key, {})
        if size in slot:
            same = all(slot[size].get(c) == r.get(c) for c in dunkin_parse.COLS)
            if not same:
                raise SystemExit('conflicting duplicate rows: %r %r' % (key, size))
            continue
        slot[size] = r
    groups, order = {}, []
    for group, section, base, display in PICK:
        slot = index.get((section, base))
        if not slot:
            raise SystemExit('not found in PDF: %s / %s' % (section, base))
        item = {'n': display or tidy(base)}
        if None in slot:
            if len(slot) != 1:
                raise SystemExit('mixed sized and unsized rows: ' + base)
            item['serv'] = slot[None]['serv'].lower()
            item.update(numbers(slot[None]))
        else:
            if not all(s in slot for s in ('Small', 'Medium', 'Large')):
                raise SystemExit('missing a size: %s %r' % (base, list(slot)))
            item['v'] = [dict({'s': s}, **numbers(slot[s])) for s in SIZE_ORDER if s in slot]
        if group not in groups:
            groups[group] = []
            order.append(group)
        groups[group].append(item)
    pdf = 'https://assets.ctfassets.net/ubkcphxhphh0/7rROjtYxvOHQdLBTpamhuC/bbe6e300983a1fb1b5beb76ab4879556/DD_W8_nutrition_guide.pdf'
    out = {
        'id': 'dunkin', 'name': "Dunkin'",
        'source': 'https://www.dunkindonuts.com/en/menu/nutrition',
        'sources': ['https://www.dunkindonuts.com/en/menu/nutrition', pdf],
        'asOf': '2026-10',
        'asOfNote': 'PDF says "last updated on 10-28-2026"',
        'evidence': 'downloaded',
        'groups': [{'name': g, 'items': groups[g]} for g in order],
    }
    with open(os.path.join(R, 'out', 'dunkin.json'), 'w') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print('items', sum(len(v) for v in groups.values()))


if __name__ == '__main__':
    main()
