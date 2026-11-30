#!/usr/bin/env python3
"""Portillo's: raw/portillos/nutrition.txt (pdftotext -layout of the official Nutrition and Allergen PDF)
-> out/portillos.json. Numbers are read from the text by code; only the pick list (names, groups) is chosen here.

Row: NAME then 15 numbers in the PDF's column order:
  total calories, fat calories, total fat g, saturated fat, trans fat, cholesterol, sodium mg, total carbs g,
  fiber g, sugars g, protein g, vit A, vit C, calcium, iron   (then allergen dots)"""
import json
import os
import re
import sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(R, 'raw', 'portillos', 'nutrition.txt')
OUT = os.path.join(R, 'out', 'portillos.json')
PDF = 'https://www.portillos.com/assets/1/6/Nutrition_and_Allergen_Information_9.29.26.pdf'
PAGE = 'https://www.portillos.com/nutrition/'
ROW = re.compile(r'^(.*?)((?:\s+[\d,]+(?:\.\d+)?){15})(?:\s+[•\s]*)?$')
SECTION = re.compile(r"^[A-Z][A-Z &'-]+( continued)?$")
HEADER = {'MENU ITEMS', 'NUTRITION', 'ALLERGENS', 'TOTAL CALORIES', 'SATURATED FAT', 'OTHER GLUTEN', 'SESAME SEEDS',
          'CHOLESTEROL', 'FAT CALORIES', 'SHELLFISH', 'TREE NUTS', 'SULFITES', 'PEANUTS', 'WHEAT', 'MILK', 'FISH',
          'MSG', 'EGG', 'SOY'}


def num(s):
    v = float(s.replace(',', ''))
    return int(v) if v == int(v) else v


def parse():
    rows = {}
    sec = None
    for line in open(RAW, encoding='utf-8'):
        s = line.strip()
        if not s:
            continue
        m = ROW.match(s)
        if not m:
            if SECTION.match(s) and s not in HEADER:
                sec = s.replace(' continued', '')
            continue
        name = re.sub(r'\s+', ' ', m.group(1)).strip()
        if not name:
            continue
        v = [num(x) for x in m.group(2).split()]
        row = {'k': v[0], 'kff': v[1], 'f': v[2], 'sat': v[3], 'na': v[6], 'c': v[7], 'fib': v[8], 'sug': v[9], 'p': v[10]}
        key = (sec, name)
        if key in rows and rows[key] != row:
            sys.exit('same row twice with different numbers: %r' % (key,))
        rows[key] = row
    return rows


BEEF, BOWL, DOG, BUR, CHK, SAL, SIDE, ADD, PASTA, DES, DRK = (
    'BEEF & SAUSAGE SANDWICHES', "PORTILLO'S BOWLS", 'HOT DOGS', 'BURGERS', 'CHICKEN & FISH', 'SALADS', 'SIDE ORDERS',
    'ADD-ONS & CONDIMENTS', "BARNELLI'S ENTREES & RIBS", 'HOMEMADE DESSERTS', 'DRINKS')


def one(disp, sec, src=None, serv=None):
    return (disp, [(None, (sec, src or disp), serv)])


def var(disp, sec, pairs):
    return (disp, [(lab, (sec, src), None) for lab, src in pairs])


def two(disp, sec, a='Regular', b='Large', src=None):
    src = src or disp
    return var(disp, sec, [(a, '%s (%s)' % (src, a)), (b, '%s (%s)' % (src, b))])


def dress(disp):
    return var(disp, SAL, [('Without dressing', disp + ' (without dressing)'), ('With dressing', disp + ' (with dressing)')])


PICK = [
    ('Beef & Sausage Sandwiches', [
        var('Italian Beef', BEEF, [('Regular', 'Italian Beef (Regular Sandwich)'), ('Big Beef', 'Italian Beef (Big Beef Sandwich)')]),
        var('Italian Beef and Sausage Combo Sandwich', BEEF, [
            ('Regular', 'Italian Beef and Sausage Combo Sandwich (Regular Sandwich)'),
            ('Big', 'Italian Beef and Sausage Combo Sandwich (Big Beef and Sausage Sandwich)')]),
        one('Char-Grilled Italian Sausage', BEEF),
        one('Beef N Cheddar Croissant', BEEF),
    ]),
    ("Portillo's Bowls", [
        one('Classic Beef Bowl', BOWL), one('Chicago Combo Bowl', BOWL), one('Italiano Bowl', BOWL),
    ]),
    ('Hot Dogs', [
        two('Hot Dog with Everything', DOG, 'Regular', 'Jumbo'),
        two('Chili Cheese Dog', DOG, 'Regular', 'Jumbo'),
        one('Maxwell Street Polish Sandwich (Plain)', DOG),
        one('Polish Sausage Sandwich with Everything', DOG),
        one('Plant-Based Garden Dog', DOG, 'Plant-Based Garden Dog*'),
    ]),
    ('Burgers', [
        two('Hamburger', BUR, 'Single', 'Double'),
        two('Bacon Burger', BUR, 'Single', 'Double'),
        two('Rodeo Burger', BUR, 'Single', 'Double'),
        one('Triple Cheeseburger', BUR),
        one('Slice of American Cheese', BUR),
    ]),
    ('Chicken & Fish', [
        one('Breaded Chicken Sandwich', CHK), one('Broiled Chicken Sandwich', CHK), one('Spicy Chicken Sandwich', CHK),
        var('Chicken Tenders', CHK, [('4 Piece', 'Chicken Tenders (4 Piece)'), ('6 Piece', 'Chicken Tenders (6 Piece)')]),
        one('Breaded Fish Sandwich', CHK),
    ]),
    ('Salads', [
        dress('Chopped Salad'), dress('Classic Caesar Salad'), dress('Classic Caesar Salad with Grilled Chicken'),
        dress('Greek Salad with Chicken'), dress('Spicy Chicken Chopped Salad'),
    ]),
    ('Side Orders', [
        two('French Fries', SIDE), two('Onion Rings', SIDE),
        one('Chili Cheese Fries', SIDE),
        one('Cup of Original Chili with Cheese and Onion', SIDE),
        one('Chicken Noodle Soup', SIDE), one('Tamale', SIDE), one('Gravy Bread', SIDE),
        one('Side Garden Salad (no dressing)', SIDE), one('Hot Peppers', ADD),
    ]),
    ("Barnelli's Entrees & Ribs", [
        var('Mostaccioli with Marinara Sauce', PASTA, [('Regular', 'Regular Mostaccioli (with Marinara Sauce)'),
                                                        ('Large', 'Large Mostaccioli (with Marinara Sauce)')]),
        var('Mostaccioli with Meat Sauce', PASTA, [('Regular', 'Regular Mostaccioli (with Meat Sauce)'),
                                                    ('Large', 'Large Mostaccioli (with Meat Sauce)')]),
        one('Fettuccine Alfredo', PASTA),
        var('Ribs', PASTA, [('Half Slab', 'Ribs (Half Slab)'), ('Full Slab', 'Ribs (Full Slab)')]),
        one('Meatball Sandwich', PASTA),
    ]),
    ('Homemade Desserts', [
        one("Portillo's Famous Chocolate Cake", DES, serv='1 serving'),
        one('Strawberry Shortcake', DES, serv='1 serving'),
        one('Lemon Cake', DES, serv='1 serving'),
        one('Chocolate Eclair Cake', DES, 'Chocolate Éclair Cake', serv='1 serving'),
    ]),
    ('Shakes', [
        two('Chocolate Cake Shake', DRK), two('Chocolate Shake', DRK), two('Vanilla Shake', DRK),
        two('Strawberry Shake', DRK, src='Stawberry Shake'),   # the PDF spells it "Stawberry"
        two('Vanilla Malt', DRK),
    ]),
    ('Drinks', [
        two('Coke', DRK), two('Diet Coke', DRK), two('Sprite', DRK), two('Dr. Pepper', DRK), two('Root Beer', DRK),
        two('Minute Maid Lemonade', DRK), two('Sweet Tea', DRK), two('Iced Tea', DRK),
    ]),
]


def main():
    rows = parse()
    if '--list' in sys.argv:
        for k in rows:
            print(k, rows[k])
        return

    def nums(key, serv):
        if key not in rows:
            sys.exit('picked row not found: %r' % (key,))
        r = rows[key]
        d = {}
        if serv:
            d['serv'] = serv
        d.update({'k': r['k'], 'p': r['p'], 'c': r['c'], 'f': r['f'], 'na': r['na']})
        return d

    groups = []
    for gname, items in PICK:
        out = []
        for disp, variants in items:
            if len(variants) == 1 and variants[0][0] is None:
                it = {'n': disp}
                it.update(nums(variants[0][1], variants[0][2]))
            else:
                it = {'n': disp, 'v': []}
                for label, key, serv in variants:
                    v = {'s': label}
                    v.update(nums(key, serv))
                    it['v'].append(v)
            out.append(it)
        groups.append({'name': gname, 'items': out})
    data = {
        'id': 'portillos',
        'name': "Portillo's",
        'source': PDF,
        'sources': [PDF, PAGE],
        'asOf': '2026-09',
        'asOfNote': 'PDF file name is dated 9.29.26 (PDF created 2026-09-29); no date printed inside',
        'evidence': 'downloaded',
        'groups': groups,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print('wrote', OUT, 'items', sum(len(g['items']) for g in groups), 'source rows', len(rows))


if __name__ == '__main__':
    main()
