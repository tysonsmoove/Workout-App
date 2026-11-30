#!/usr/bin/env python3
"""Arby's: raw/arbys/Arbys_Nutritional_and_Allergen_NOV_2026.txt (pdftotext -layout of the official PDF)
-> out/arbys.json. Numbers are read from the text by code; only the pick list (names, groups) is chosen here.

Food row: name [allergen text] then 12 numbers:
  serving weight g, calories, calories from fat, fat, sat fat, trans fat, cholesterol, sodium, carb, fiber, sugars, protein
Drink row: name, size label (Small/Med/Large/XL/8oz), then the same columns without the weight (11 numbers).
(Column order was checked against the x positions of the rotated header words in the PDF.)"""
import json
import os
import re
import sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(R, 'raw', 'arbys', 'Arbys_Nutritional_and_Allergen_NOV_2026.txt')
OUT = os.path.join(R, 'out', 'arbys.json')
PDF = ('https://assets.ctfassets.net/30q5w5l98nbx/6CplhZeKpu7X9ts2pSE3Lg/624b24407875e1dbdf6f07f0da28897e/'
       'Arbys_Nutritional_and_Allergen_NOV_2026.pdf')
PAGE = 'https://www.arbys.com/nutrition/'

NUM = re.compile(r'^\d+(\.\d+)?$')
SIZES = {'Small': 'Small', 'Med': 'Medium', 'Large': 'Large', 'XL': 'XL', '8oz': '8 oz'}
MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october',
          'november', 'december']


def num(s):
    v = float(s)
    return int(v) if v == int(v) else v


def clean_name(s):
    s = re.split(r'Contains:|May contain|†', s)[0]
    s = s.replace('®', '').replace('™', '').replace('°', '')
    s = s.replace('‘', "'").replace('’', "'").replace('–', '-')
    s = re.sub(r'^[\s•*]+', '', s)          # leading bullet / asterisk footnote marks
    s = re.sub(r'\s+u$', '', s.strip())          # "u" = recommended-portion footnote mark on fries
    s = re.sub(r'\s+Adds$', '', s)               # sauces are printed as "<Sauce> Adds"
    return re.sub(r'\s+', ' ', s).strip()


def parse():
    rows = {}          # (section, name) -> dict
    section = None
    pending = None     # a name printed on its own line, numbers follow on a later line
    effective = None
    for line in open(RAW, encoding='utf-8'):
        m = re.search(r'effective as of (\w+) (\d{4})', line)
        if m and m.group(1).lower() in MONTHS:
            effective = '%s-%02d' % (m.group(2), MONTHS.index(m.group(1).lower()) + 1)
        s = line.replace('\t', ' ').strip()
        if not s or s == '®':
            continue
        toks = s.split()
        tail = []
        while toks and NUM.match(toks[-1].rstrip('+')):
            tail.insert(0, toks.pop().rstrip('+'))
        name = clean_name(' '.join(toks))
        if not tail:
            if re.match(r"^[A-Z][A-Z /’']+$", s) and len(s) < 40:
                section = s.replace('’', "'")
                pending = None
            elif 'Contains:' in s and name:
                pending = name
            else:
                pending = None
            continue
        size = None
        if toks and toks[-1] in SIZES and len(tail) == 11:
            size = SIZES[toks[-1]]
            name = clean_name(' '.join(toks[:-1]))
            vals = tail
            weight = None
        elif len(tail) == 12:
            weight, vals = tail[0], tail[1:]
        else:
            pending = None
            continue
        if not name:
            if not pending:
                continue
            name = pending
        pending = None
        k, kff, f, sat, trans, chol, na, c, fib, sug, p = [num(x) for x in vals]
        row = {'k': k, 'kff': kff, 'f': f, 'sat': sat, 'na': na, 'c': c, 'fib': fib, 'sug': sug, 'p': p,
               'g': weight, 'size': size}
        key = (section, name) if size is None else (section, name, size)
        if key in rows and rows[key] != row:
            sys.exit('same row twice with different numbers: %r' % (key,))
        rows[key] = row
    return rows, effective


# ---- pick list. Source = (section, row name) for food, (section, row name, size) for drinks.
SRB, CHS, CHK, CRF, SID, SHK, VAL, KID, BRK = ('SLOW ROASTED BEEF', "ARBY'S CHEESESTEAKS", 'CRISPY CHICKEN',
                                                'CRAFTED SANDWICHES', 'SIGNATURE SIDES', 'SHAKES', 'VALUE MENU',
                                                'KIDS MENU', 'BREAKFAST')


def one(disp, sec, src=None):
    return (disp, [(None, (sec, src or disp))])


def sml(disp, sec):
    return (disp, [(s, (sec, '%s - %s' % (disp, s))) for s in ('Small', 'Medium', 'Large')])


def drink(disp, src, skip=()):
    # skip = sizes left out because the PDF row looks like a misprint (see report/arbys.md); nothing is corrected
    v = [('Small', ('SMALL DRINKS', src, 'Small')), ('Medium', ('MEDIUM DRINKS', src, 'Medium')),
         ('Large', ('LARGE DRINKS', src, 'Large')), ('XL', ('XL DRINKS', src, 'XL'))]
    return (disp, [x for x in v if x[0] not in skip])


PICK = [
    ('Slow Roasted Beef', [
        one('Classic Roast Beef', SRB), one('Double Roast Beef', SRB), one('Half Pound Roast Beef', SRB),
        one("Classic Beef 'n Cheddar", SRB), one("Double Beef 'n Cheddar", SRB), one("Half Pound Beef 'n Cheddar", SRB),
        one('Classic French Dip & Swiss/Au Jus', SRB),
    ]),
    ("Arby's Cheesesteaks", [
        one('Angus Cheesesteak', CHS), one('Angus Cheesesteak Half Pound', CHS), one('Spicy Angus Cheesesteak', CHS),
    ]),
    ('Crispy Chicken', [
        one('Crispy Chicken', CHK), one('Buffalo Chicken', CHK), one('Chicken Bacon Swiss', CHK),
        one('Chicken Cordon Bleu', CHK),
        ('Chicken Tenders', [('2 pieces', (KID, 'Chicken Tenders (2)')), ('3 pieces', (CHK, 'Chicken Tenders (3)')),
                             ('5 pieces', (CHK, 'Chicken Tenders (5)'))]),
    ]),
    ('Crafted Sandwiches', [
        one('Greek Gyro', CRF), one('Reuben', CRF), one('Turkey Ranch & Bacon Sandwich', CRF),
        one('Ham & Swiss Melt', CRF),
    ]),
    ('Sliders & Wraps', [
        one('Roast Beef Slider', VAL), one('Chicken Slider', VAL), one('Ham Slider', VAL),
        one('Buffalo Chicken Slider', VAL), one('Ranch Chicken Wrap', VAL), one('Honey Mustard Chicken Wrap', VAL),
    ]),
    ('Signature Sides', [
        ('Curly Fries', [('Small', (VAL, 'Curly Fries - Small')), ('Medium', (SID, 'Curly Fries - Medium')),
                         ('Large', (SID, 'Curly Fries - Large')), ('XL', (SID, 'Curly Fries - XL'))]),
        ('Crinkle Fries', [('Small', (VAL, 'Crinkle Fries - Small')), ('Medium', (SID, 'Crinkle Fries - Medium')),
                           ('Large', (SID, 'Crinkle Fries - Large')), ('XL', (SID, 'Crinkle Fries -XL'))]),
        ('Potato Cakes', [('2 pieces', (KID, 'Potato Cakes (2)')), ('3 pieces', (SID, 'Potato Cakes (3)')),
                          ('4 pieces', (SID, 'Potato Cakes (4)')), ('5 pieces', (SID, 'Potato Cakes (5)'))]),
        ('Mozzarella Sticks', [('4 pieces', (SID, 'Mozzarella Sticks (4)')), ('6 pieces', (SID, 'Mozzarella Sticks (6)'))]),
        ('Jalapeno Bites', [('5 pieces', (SID, 'Jalapeno Bites (5)')), ('8 pieces', (SID, 'Jalapeno Bites (8)'))]),
        one("White Cheddar Mac 'n Cheese", SID),
    ]),
    ('Sauces', [
        one("Arby's Sauce", SRB), one('Horsey Sauce', SRB), one('Cheddar Cheese Sauce', SID),
        one('BBQ Dipping Sauce', CHK), one('Buffalo Dipping Sauce', CHK), one('Honey Mustard Dipping Sauce', CHK),
        one('Ranch Dipping Sauce', CHK), one('Marinara Sauce', SID), one('Bronco Berry Sauce', SID),
    ]),
    ('Breakfast', [
        one('Bacon, Egg & Cheese Biscuit', BRK), one('Bacon, Egg & Cheese Croissant', BRK),
        one('Sausage, Egg & Cheese Biscuit', BRK), one('Sausage, Egg & Cheese Croissant', BRK),
        one('Ham, Egg & Cheese Croissant', BRK), one('Sausage Biscuit', BRK), one('French Toast Sticks', BRK),
    ]),
    ('Shakes & Desserts', [
        sml('Jamocha Shake', SHK), sml('Chocolate Shake', SHK), sml('Vanilla Shake', SHK),
        one('Apple Turnover', VAL), one('Cherry Turnover', VAL),
    ]),
    ('Drinks', [
        drink('Coca-Cola', 'Coca-Cola'), drink('Diet Coke', 'Diet Coke'), drink('Sprite', 'Sprite', skip=('XL',)),
        drink('Dr Pepper', 'Dr Pepper'), drink("Barq's Root Beer", "Barq's Root Beer"),
        drink('Classic Lemonade', 'Classic Lemonade', skip=('Large',)), drink('Strawberry Lemonade', 'Strawberry Lemonade'),
        drink('Brewed Sweet Tea', 'Brewed Sweet Tea'), drink('Brewed Unsweet Tea', 'Brewed Unsweet Tea'),
    ]),
]


def main():
    rows, effective = parse()
    if not effective:
        sys.exit('no "effective as of" date found')
    if '--list' in sys.argv:
        for k in rows:
            print(k, rows[k])
        return

    def nums(key):
        if key not in rows:
            sys.exit('picked row not found: %r' % (key,))
        r = rows[key]
        d = {}
        if r['g'] is not None:
            d['serv'] = r['g'] + ' g'
        d.update({'k': r['k'], 'p': r['p'], 'c': r['c'], 'f': r['f'], 'na': r['na']})
        return d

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
        'id': 'arbys',
        'name': "Arby's",
        'source': PDF,
        'sources': [PDF, PAGE],
        'asOf': effective,
        'asOfNote': 'PDF footer: "This information is effective as of October 2026" (file is titled NOV 2026)',
        'evidence': 'downloaded',
        'groups': groups,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print('wrote', OUT, 'items', sum(len(g['items']) for g in groups), 'asOf', effective, 'source rows', len(rows))


if __name__ == '__main__':
    main()
