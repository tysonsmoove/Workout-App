#!/usr/bin/env python3
"""Sonic Drive-In: raw/sonic/nutrition_guide.txt (pdftotext -layout of the official "Nutrition Guide" PDF)
-> out/sonic.json. Numbers are read from the text by code; only the pick list (names, groups) is chosen here.

Row: NAME then 10 numbers in the brochure's column order:
  calories, total fat, saturated fat, trans fat, cholesterol, sodium, total carbohydrates, dietary fiber, sugar, protein
A few names are printed on their own line (followed by a lone "(R)" line) with the numbers on the next line."""
import json
import os
import re
import sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(R, 'raw', 'sonic', 'nutrition_guide.txt')
OUT = os.path.join(R, 'out', 'sonic.json')
PDF = ('https://assets.ctfassets.net/whnlxz6bna9d/6HIGXI30iOwh14ZFFiNGe4/a5ae98f9a0fcb3dc66e14ff059852c4a/'
       '61557-2_FEE_1126_NUTBRO_NOVEMBER_FA_cp_WCAG.pdf')
PAGE = 'https://www.sonicdrivein.com/nutrition-allergen/'

ROW = re.compile(r'^(.*?)((?:\s+\d+(?:\.\d+)?){10})\s*$')
HEADER = {'CARBOHYDRATES (G)', 'CHOLESTEROL (MG)', 'SATURATED FAT (G)', 'DIETARY FIBER (G)', 'TRANS FAT (G)',
          'TOTAL FAT (G)', 'SODIUM (MG)', 'PROTEIN (G)', 'SUGAR (G)', 'CALORIES', 'TOTAL'}


def norm(s):
    s = s.replace('®', ' ').replace('™', ' ').replace('∆', ' ').replace('Δ', ' ')
    s = s.replace('’', "'").replace('‘', "'")
    return re.sub(r'\s+', ' ', s).strip()


def num(s):
    v = float(s)
    return int(v) if v == int(v) else v


def parse():
    rows = {}
    pending = None
    for line in open(RAW, encoding='utf-8'):
        s = line.strip()
        if not s or s == '®':
            continue
        m = ROW.match(' ' + s)
        if not m:
            n = norm(s)
            # a name on its own line: upper case, no lower-case words, not a column header
            u = n.replace('SuperSONIC', 'SUPERSONIC')
            pending = n if (n and n not in HEADER and u == u.upper() and len(n) < 80) else None
            continue
        name = norm(m.group(1))
        if not name:
            name = pending
        pending = None
        if not name:
            continue
        k, f, sat, trans, chol, na, c, fib, sug, p = [num(x) for x in m.group(2).split()]
        row = {'k': k, 'f': f, 'sat': sat, 'na': na, 'c': c, 'fib': fib, 'sug': sug, 'p': p}
        if name in rows and rows[name] != row:
            sys.exit('same row twice with different numbers: %r' % name)
        rows[name] = row
    return rows


def one(disp, src, serv=None):
    return (disp, [(None, src, serv)])


def sized(disp, src, sizes):
    lab = {'MINI': 'Mini', 'SMALL': 'Small', 'MEDIUM': 'Medium', 'LARGE': 'Large', 'RT 44': 'Route 44'}
    return (disp, [(lab[s], src + ' ' + s, None) for s in sizes])


SML = ('SMALL', 'MEDIUM', 'LARGE')
DRINK = ('SMALL', 'MEDIUM', 'LARGE', 'RT 44')
SHAKE = ('MINI', 'SMALL', 'MEDIUM', 'LARGE')
BLAST = ('MINI', 'SMALL', 'MEDIUM')

PICK = [
    ('Burgers', [
        one('SONIC Cheeseburger with Ketchup & Mayo', 'SONIC CHEESEBURGER WITH KETCHUP & MAYO'),
        one('SuperSONIC Double Cheeseburger with Ketchup & Mayo', 'SuperSONIC DOUBLE CHEESEBURGER WITH KETCHUP & MAYO'),
        ('Original SONIC Smasher', [('Double', 'ORIGINAL SONIC SMASHER (DOUBLE)', None),
                                    ('Triple', 'ORIGINAL SONIC SMASHER (TRIPLE)', None)]),
        ('All-American SONIC Smasher', [('Double', 'ALL-AMERICAN SONIC SMASHER (DOUBLE)', None),
                                        ('Triple', 'ALL-AMERICAN SONIC SMASHER (TRIPLE)', None)]),
        one('Jr Burger', 'JR BURGER'),
        one('Jr Cheeseburger', 'JR CHEESEBURGER'),
        one('Jr Double Cheeseburger', 'JR DOUBLE CHEESEBURGER'),
        one('Jr Bacon Cheeseburger', 'JR BACON CHEESEBURGER'),
    ]),
    ('Chicken', [
        ('Chicken Tenders', [('2 pc.', 'CHICKEN TENDERS (2 PC.)', None), ('3 pc.', 'CHICKEN TENDERS (3 PC.)', None),
                             ('5 pc.', 'CHICKEN TENDERS (5 PC.)', None)]),
        sized('Premium Chicken Bites', 'PREMIUM CHICKEN BITES', SML),
        one('Crispy Chicken Sandwich', 'CRISPY CHICKEN SANDWICH'),
        one('Cheesy Baja Tender Wrap', 'CHEESY BAJA TENDER WRAP'),
        one('Garlic Parmesan Ranch Tender Wrap', 'GARLIC PARMESAN RANCH TENDER WRAP'),
        one('Grilled Cheese Sandwich', 'GRILLED CHEESE SANDWICH'),
    ]),
    ('Hot Dogs', [
        one('All-American Hot Dog', 'ALL-AMERICAN HOT DOG'),
        one('Chili Cheese Coney', 'CHILI CHEESE CONEY'),
        one('Footlong Quarter Pound Coney', 'FOOTLONG QUARTER POUND CONEY'),
        one('Regular Hot Dog', 'REGULAR HOT DOG'),
        one('Corn Dog', 'CORN DOG'),
    ]),
    ('Breakfast', [
        one('Breakfast Burrito Bacon', 'BREAKFAST BURRITO BACON'),
        one('Breakfast Burrito Sausage', 'BREAKFAST BURRITO SAUSAGE'),
        one('Jr Breakfast Burrito Bacon', 'JR BREAKFAST BURRITO BACON'),
        one('Jr Breakfast Burrito Sausage', 'JR BREAKFAST BURRITO SAUSAGE'),
        one('SuperSONIC Breakfast Burrito', 'SuperSONIC BREAKFAST BURRITO'),
        one('Ultimate Meat & Cheese Breakfast Burrito', 'ULTIMATE MEAT & CHEESE BREAKFAST BURRITO'),
        one('Breakfast Toaster Bacon', 'BREAKFAST TOASTER BACON'),
        one('Breakfast Toaster Sausage', 'BREAKFAST TOASTER SAUSAGE'),
        one('French Toast Sticks without Syrup', 'FRENCH TOAST STICKS WITHOUT SYRUP (4 PC.)', '4 pc.'),
    ]),
    ('Snacks & Sides', [
        sized('Tots', 'TOTS', SML),
        sized('Groovy Fries', 'GROOVY FRIES', SML),
        sized('Onion Rings', 'ONION RINGS', SML),
        sized('Cheese Tots', 'CHEESE TOTS', SML),
        sized('Chili Cheese Tots', 'CHILI CHEESE TOTS', SML),
        sized('Chili Cheese Groovy Fries', 'CHILI CHEESE GROOVY FRIES', SML),
        ('Mozzarella Sticks', [('Small', 'MOZZARELLA STICKS (4 PC.) SMALL', '4 pc.'),
                               ('Medium', 'MOZZARELLA STICKS (6 PC.) MEDIUM', '6 pc.'),
                               ('Large', 'MOZZARELLA STICKS (8 PC.) LARGE', '8 pc.')]),
        ("Ched 'R' Peppers", [('Small', "CHED 'R' PEPPERS (4 PC.) SMALL", '4 pc.'),
                              ('Medium', "CHED 'R' PEPPERS (6 PC.) MEDIUM", '6 pc.'),
                              ('Large', "CHED 'R' PEPPERS (8 PC.) LARGE", '8 pc.')]),
        one('Soft Pretzel Twist', 'SOFT PRETZEL TWIST'),
    ]),
    ('Shakes', [
        sized('Vanilla Shake', 'VANILLA SHAKE', SHAKE),
        sized('Chocolate Shake', 'CHOCOLATE SHAKE', SHAKE),
        sized('Strawberry Shake', 'STRAWBERRY SHAKE', SHAKE),
        sized('Oreo Cheesecake Shake', 'OREO CHEESECAKE SHAKE', SHAKE),
    ]),
    ('SONIC Blast & Sundaes', [
        sized('SONIC Blast with Oreo Cookie Pieces', 'SONIC BLAST WITH OREO COOKIE PIECES', BLAST),
        sized("SONIC Blast with M&M's Minis Chocolate Candies", "SONIC BLAST WITH M&M'S MINIS CHOCOLATE CANDIES", BLAST),
        sized("SONIC Blast with Reese's Peanut Butter Cups", "SONIC BLAST WITH REESE'S PEANUT BUTTER CUPS", BLAST),
        one('Hot Fudge Sundae', 'HOT FUDGE SUNDAE'),
        one('Vanilla Soft Serve Cup', 'VANILLA SOFT SERVE CUP'),
    ]),
    ('Slushes & Limeades', [
        sized('Cherry Limeade', 'CHERRY LIMEADE', DRINK),
        sized('Diet Cherry Limeade', 'DIET CHERRY LIMEADE', DRINK),
        sized('Strawberry Limeade', 'STRAWBERRY LIMEADE', DRINK),
        sized('Limeade', 'LIMEADE', DRINK),
        sized('Ocean Water', 'OCEAN WATER', DRINK),
        sized('Strawberry Cream Slush', 'STRAWBERRY CREAM SLUSH', SML),
        sized('Blue Coconut Cream Slush', 'BLUE COCONUT CREAM SLUSH', SML),
    ]),
    ('Drinks', [
        sized('All-Natural Lemonade', 'ALL-NATURAL LEMONADE', DRINK),
        sized('Sweet Iced Tea', 'SWEET ICED TEA', DRINK),
        sized('Unsweet Iced Tea', 'UNSWEET ICED TEA', DRINK),
        sized('Coca-Cola', 'COCA-COLA', DRINK),
        sized('Dr Pepper', 'DR PEPPER', DRINK),
        sized('Sprite', 'SPRITE', DRINK),
        sized("Barq's Root Beer", "BARQ'S ROOT BEER", DRINK),
        sized('Original Cold Brew Iced Coffee', 'ORIGINAL COLD BREW ICED COFFEE', DRINK),
    ]),
]


def main():
    rows = parse()
    if '--list' in sys.argv:
        for k in rows:
            print(k, rows[k])
        return

    def nums(src, serv):
        if src not in rows:
            sys.exit('picked row not found: %r' % src)
        r = rows[src]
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
                for label, src, serv in variants:
                    v = {'s': label}
                    v.update(nums(src, serv))
                    it['v'].append(v)
            out.append(it)
        groups.append({'name': gname, 'items': out})
    data = {
        'id': 'sonic',
        'name': 'Sonic Drive-In',
        'source': PDF,
        'sources': [PDF, PAGE],
        'asOf': '2026-11',
        'asOfNote': 'Brochure cover says "Fall 2026"; file is named NOVEMBER (1126); no day printed',
        'evidence': 'downloaded',
        'groups': groups,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print('wrote', OUT, 'items', sum(len(g['items']) for g in groups), 'source rows', len(rows))


if __name__ == '__main__':
    main()
