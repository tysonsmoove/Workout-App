#!/usr/bin/env python3
"""Dairy Queen: raw/dairyqueen/scraped.md (Firecrawl markdown of the official Food & Treats nutrition page)
-> out/dairyqueen.json. Numbers are read from the scraped table rows by code; only names/groups are picked here.

Table columns on the page: Menu Item | Calories | Fat Calories | Total Fat | Saturated Fat | Trans Fat |
Cholesterol | Sodium | Carbohydrates | Fiber | Sugars | Protein | Allergens.
The page prints the tables twice (a food+treats listing, then a treats listing). Only the first is read."""
import json
import os
import re
import sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(R, 'raw', 'dairyqueen', 'scraped.md')
OUT = os.path.join(R, 'out', 'dairyqueen.json')
URL = 'https://www.dairyqueen.com/en-us/nutrition/food-treats/'
INDEX = 'https://www.dairyqueen.com/en-us/nutrition/'
NUM = re.compile(r'^\d+(\.\d+)?$')
HEAD = ['Menu Item', 'Calories (kcal)', 'Fat Calories (kcal)', 'Total Fat (g)', 'Saturated Fat (g)', 'Trans Fat (g)',
        'Cholesterol (mg)', 'Sodium (mg)', 'Carbohydrates (g)', 'Fiber (g)', 'Sugars (g)', 'Protein (g)']
MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october',
          'november', 'december']


def num(s):
    v = float(s)
    return int(v) if v == int(v) else v


def clean(s):
    s = s.replace('®', '').replace('™', '').replace('’', "'")
    return re.sub(r'\s+', ' ', s).strip()


def parse():
    rows, bad = {}, {}
    block, sec, asof, note, header_ok = 0, None, None, None, False
    for line in open(RAW, encoding='utf-8'):
        line = line.rstrip('\n')
        m = re.search(r'current as of (\w+) (\d+), (\d{4})', line)
        if m and m.group(1).lower() in MONTHS:
            asof = '%s-%02d' % (m.group(3), MONTHS.index(m.group(1).lower()) + 1)
            note = m.group(0)
        if line.startswith('## '):
            if 'Food & Nutrition & Allergens' in line:
                block += 1
            elif block:
                block = 99
            continue
        if line.startswith('### '):
            sec = clean(line[4:].split('(See table')[0])
            continue
        if block != 1 or not line.startswith('|'):
            continue
        c = [x.strip() for x in line.strip().strip('|').split('|')]
        if c[0] == 'Menu Item':
            header_ok = c[:12] == HEAD
            if not header_ok:
                sys.exit('unexpected table header: %r' % c)
            continue
        if set(c[0]) <= set('-: '):
            continue
        key = (sec, clean(c[0]))
        if not header_ok or len(c) < 12 or not all(NUM.match(x) for x in c[1:12]):
            bad[key] = ' | '.join(c)
            continue
        k, kff, f, sat, trans, chol, na, carb, fib, sug, p = [num(x) for x in c[1:12]]
        row = {'k': k, 'kff': kff, 'f': f, 'sat': sat, 'na': na, 'c': carb, 'fib': fib, 'sug': sug, 'p': p}
        if key in rows and rows[key] != row:
            sys.exit('same row twice with different numbers: %r' % (key,))
        rows[key] = row
    return rows, bad, asof, note


BUR, CHK, DOG, KID, SID, SAU = ('Signature Stackburgers (precooked weight)', 'Chicken & Salads', 'Hot Dogs',
                                "Kids' Meals", 'Snacks and Sides', 'Dressing, Sauces, and Dips')
BLZ, SHK, MOO, MST, CRL, SUN, CON = ('Blizzard Treats', 'Shakes', 'MooLatté Frozen Beverages', 'Misty Slush',
                                     'Curl on Top Treats', 'Sundaes', 'Cones')


def one(disp, sec, src=None):
    return (disp, [(None, (sec, src or disp))])


def sizes(disp, sec, src, labels):
    return (disp, [(s, (sec, '%s - %s' % (src, s))) for s in labels])


B4 = ('Mini', 'Small', 'Medium', 'Large')
S3 = ('Small', 'Medium', 'Large')
C4 = ("Kids'", 'Small', 'Medium', 'Large')
DT = ('Double', 'Triple')

PICK = [
    ('Signature Stackburgers', [
        ('Hamburger', [('Single', (BUR, 'Hamburger')), ('Double', (BUR, 'Hamburger - Double')),
                       ('Triple', (BUR, 'Hamburger - Triple'))]),
        ('Original Cheeseburger', [('Single', (BUR, 'Original Cheeseburger - Single')),
                                   ('Double', (BUR, 'Original Cheeseburger - Double')),
                                   ('Triple', (BUR, 'Original Cheeseburger -Triple'))]),
        sizes('Two Cheese Deluxe Burger', BUR, 'Two Cheese Deluxe Burger', DT),
        sizes('Bacon Two Cheese Deluxe Burger', BUR, 'Bacon Two Cheese Deluxe Burger', DT),
        sizes('FlameThrower Burger', BUR, 'FlameThrower Burger', DT),
        sizes('Backyard Bacon Ranch Burger', BUR, 'Backyard Bacon Ranch Burger', DT),
    ]),
    ('Chicken & Salads', [
        ('Chicken Strip Basket', [('4 pc', (CHK, 'Chicken Strip Basket - 4 pc')), ('6 pc', (CHK, 'Chicken Strip Basket - 6 pc'))]),
        ('Chicken Strips', [('2 pc', (KID, 'Chicken Strips - 2 pc')), ('3 pc', (CHK, 'Chicken Strips - 3 pc'))]),
        ('Sauced & Tossed Honey BBQ Chicken Strip Basket', [
            ('4 pc', (CHK, 'Sauced & Tossed Honey BBQ Chicken Strip Basket - 4 Piece')),
            ('6 pc', (CHK, 'Sauced & Tossed Honey BBQ Chicken Strip Basket - 6 Piece'))]),
        one('Original Chicken Strip Sandwich', CHK),
        one('Spicy Chicken Strip Sandwich', CHK),
        one('Side Salad', CHK),
    ]),
    ('Hot Dogs', [
        one('Hot Dog', DOG), one('Cheese Dog', DOG), one('Chili Dog', DOG), one('Chili Cheese Dog', DOG),
    ]),
    ('Snacks and Sides', [
        ('Fries', [("Kids'", (KID, "Fries, Kids'")), ('Regular', (SID, 'Fries, Regular')), ('Large', (SID, 'Fries, Large'))]),
        ('Onion Rings', [('Regular', (SID, 'Onion Rings, Regular')), ('Large', (SID, 'Onion Rings, Large'))]),
        ('Cheese Curds', [('Regular', (SID, 'Cheese Curds - Regular')), ('Large', (SID, 'Cheese Curds - Large'))]),
        one('Soft Pretzel Sticks with Zesty Queso', SID),
    ]),
    ('Sauces and Dips', [
        one('House Made Hidden Valley Ranch Dipping Sauce Cup', SAU), one('BBQ Dipping Sauce Cup', SAU),
        one('Honey Mustard Dipping Sauce Cup', SAU), one('Country Gravy Dipping Sauce', SAU),
    ]),
    ('Blizzard Treats', [
        sizes('Oreo Cookie Blizzard', BLZ, 'OREO Cookie Blizzard', B4),
        sizes("Reese's Peanut Butter Cups Blizzard", BLZ, "Reese's Peanut Butter Cups Blizzard", B4),
        sizes('Chocolate Chip Cookie Dough Blizzard', BLZ, 'Chocolate Chip Cookie Dough Blizzard', B4),
        ("M&M's Chocolate Candy Blizzard", [('Mini', (BLZ, "M&M's Chocolate Candy Blizzard -Mini")),
                                        ('Small', (BLZ, "M&M's Chocolate Candy Blizzard - Small")),
                                        ('Medium', (BLZ, "M&M's Chocolate Candy Blizzard - Medium")),
                                        ('Large', (BLZ, "M&M's Chocolate Candy Blizzard - Large"))]),
        sizes('Butterfinger Blizzard', BLZ, 'Butterfinger Blizzard', B4),
        sizes('Heath Blizzard', BLZ, 'Heath Blizzard', B4),
        sizes('Snickers Blizzard', BLZ, 'Snickers Blizzard', B4),
        sizes('Turtle Pecan Cluster Blizzard', BLZ, 'Turtle Pecan Cluster Blizzard', B4),
        sizes('Choco Brownie Extreme Blizzard', BLZ, 'Choco Brownie Extreme Blizzard', B4),
        sizes('Royal New York Cheesecake Blizzard Filled with Strawberry', BLZ,
              'Royal New York Cheesecake Blizzard Filled with Strawberry', B4),
        sizes('Royal Ultimate Choco Brownie Blizzard Filled with Fudge', BLZ,
              'Royal Ultimate Choco Brownie Blizzard Filled with Fudge', B4),
    ]),
    ('Shakes & Frozen Beverages', [
        sizes('Vanilla Shake', SHK, 'Vanilla Shake', S3),
        sizes('Chocolate Shake', SHK, 'Chocolate Shake', S3),
        sizes('Strawberry Shake', SHK, 'Strawberry Shake', S3),
        sizes('Caramel MooLatte', MOO, 'Caramel MooLatte', S3),
        sizes('Mocha MooLatte', MOO, 'Mocha MooLatte', S3),
        sizes('Misty Slush', MST, 'Misty Slush', S3),
    ]),
    ('Sundaes', [
        sizes('Hot Fudge Sundae', SUN, 'Hot Fudge Sundae', S3),
        sizes('Caramel Sundae', SUN, 'Caramel Sundae', S3),
        sizes('Chocolate Sundae', SUN, 'Chocolate Sundae', S3),
        sizes('Strawberry Sundae', SUN, 'Strawberry Sundae', S3),
        one('Banana Split', CRL),
        one('Peanut Buster Parfait', CRL),
    ]),
    ('Cones', [
        sizes('Vanilla Cone', CON, 'Vanilla Cone', C4),
        sizes('Chocolate Cone', CON, 'Chocolate Cone', C4),
        sizes('Dipped Cone, Chocolate', CON, 'Dipped Cone, Chocolate', C4),
    ]),
]


def main():
    rows, bad, asof, note = parse()
    if not asof:
        sys.exit('no "current as of" date found')
    if '--list' in sys.argv:
        for k in rows:
            print(k, rows[k])
        return

    def nums(key):
        if key not in rows:
            sys.exit('picked row not usable: %r (%s)' % (key, bad.get(key, 'not found')))
        r = rows[key]
        return {'k': r['k'], 'p': r['p'], 'c': r['c'], 'f': r['f'], 'na': r['na']}

    groups = []
    for gname, items in PICK:
        out = []
        for disp, variants in items:
            if len(variants) == 1 and variants[0][0] is None:
                it = {'n': disp}
                it.update(nums(variants[0][1]))
            else:
                it = {'n': disp, 'v': []}
                for label, key in variants:
                    v = {'s': label}
                    v.update(nums(key))
                    it['v'].append(v)
            out.append(it)
        groups.append({'name': gname, 'items': out})
    data = {
        'id': 'dairyqueen',
        'name': 'Dairy Queen',
        'source': URL,
        'sources': [URL, INDEX],
        'asOf': asof,
        'asOfNote': 'Page says "Nutrition and allergy information is %s"' % note,
        'evidence': 'transcribed',
        'groups': groups,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print('wrote', OUT, 'items', sum(len(g['items']) for g in groups), 'asOf', asof, 'rows', len(rows), 'bad', len(bad))


if __name__ == '__main__':
    main()
