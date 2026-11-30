#!/usr/bin/env python3
"""Taco Bell: reads raw/tacobell/scraped.md (the table as rendered on the official
https://www.tacobell.com/nutrition/info page) and writes out/tacobell.json.
No nutrition numbers are typed here: only pick lists and display names."""
import json
import os
import re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(R, 'raw', 'tacobell', 'scraped.md')
URL = 'https://www.tacobell.com/nutrition/info'
# Header row of the table: Calories | Total Fat | Saturated Fat | Trans Fat | Cholesterol | Sodium |
# Total Carbohydrates | Dietary Fiber | Sugars | Added Sugars | Protein
EXPECT = ['Calories', 'Total Fat (g)', 'Saturated Fat (g)', 'Trans Fat (g)', 'Cholesterol (mg)', 'Sodium (mg)',
          'Total Carbohydrates (g)', 'Dietary Fiber (g)', 'Sugars (g)', 'Added Sugars (g)', 'Protein (g)']


def num(s):
    s = s.strip().replace(',', '')
    if s.startswith('<'):
        return 0.5
    v = float(s)
    return int(v) if v == int(v) else v


def parse():
    rows, sec, header_ok = {}, None, False
    for line in open(RAW, encoding='utf-8'):
        line = line.rstrip('\n')
        if not line.startswith('|'):
            continue
        if 'Sort by' in line:
            cols = re.findall(r'\[((?:[A-Za-z ]+ \(m?g\))|Calories) ?Sort by', line)
            if cols != EXPECT:
                raise SystemExit('unexpected header: ' + str(cols))
            header_ok = True
            continue
        cells = [c.strip() for c in line.strip().strip('|').split(' | ')]
        m = re.match(r'### (.*)$', cells[0])
        if m and len(cells) == 1:
            sec = re.sub(r'<br>.*$', '', m.group(1)).strip()
            continue
        m = re.match(r'\[([^\]]*)\]\(', cells[0])
        if not m or len(cells) != 12:
            continue
        try:
            v = [num(x) for x in cells[1:]]
        except ValueError:
            continue
        key = (sec, m.group(1).strip())
        if key in rows and rows[key] != v:
            raise SystemExit('conflicting duplicate ' + str(key))
        rows[key] = v
    if not header_ok:
        raise SystemExit('header row not found')
    return rows


ROWS = parse()


def nums(sec, src):
    v = ROWS[(sec, src)]
    return {'k': v[0], 'p': v[10], 'c': v[6], 'f': v[1], 'na': v[5]}


def it(sec, src, name=None, serv=None):
    o = {'n': name or re.sub(r'\s*\(V\)$', '', re.sub(r'[®™]', '', src)).strip()}
    if serv:
        o['serv'] = serv
    o.update(nums(sec, src))
    return o


def vs(sec, name, pairs, serv=None):
    out = []
    for label, src in pairs:
        v = {'s': label}
        if isinstance(serv, dict) and serv.get(label):
            v['serv'] = serv[label]
        v.update(nums(sec, src))
        out.append(v)
    return {'n': name, 'v': out}


def fountain(name, src16):
    pairs = []
    for oz in ('16', '20', '30'):
        sec = 'Fountain Beverages (%s oz)' % oz
        src = src16.replace('16', oz)
        pairs.append((oz + ' oz', sec, src))
    return {'n': name, 'v': [dict({'s': lab, 'serv': lab.replace(' oz', ' fl oz')}, **nums(sec, src)) for lab, sec, src in pairs]}


def main():
    T, B, C, N, Q, S, SS, V, VG, BK, D = ('Tacos', 'Burritos', 'Cantina Chicken Menu', 'Nachos', 'Quesadillas', 'Specialties',
                                          'Sides & Sweets', 'Luxe Value Menu', 'Veggie Cravings', 'Breakfast (Regional)', 'Drinks')
    VGSEC = [k[0] for k in ROWS if k[0] and k[0].startswith('Veggie Cravings')][0]
    groups = [
        {'name': 'Tacos', 'items': [
            it(T, 'Crunchy Taco'), it(T, 'Crunchy Taco Supreme®'),
            vs(T, 'Soft Taco', [('Beef', 'Soft Taco - Beef'), ('Chicken', 'Soft Taco - Chicken')]),
            vs(T, 'Soft Taco Supreme', [('Beef', 'Soft Taco Supreme® - Beef'), ('Chicken', 'Soft Taco Supreme® - Chicken')]),
            it(T, 'Nacho Cheese Doritos® Locos Taco'), it(T, 'Nacho Cheese Doritos® Locos Taco Supreme®'),
            vs(T, 'Chalupa Supreme', [('Beef', 'Chalupa Supreme® - Beef'), ('Chicken', 'Chalupa Supreme® - Chicken'),
                                      ('Steak', 'Chalupa Supreme® - Steak'), ('Black Bean', 'Black Bean Chalupa Supreme® (V)')]),
            it(T, 'Cheesy Gordita Crunch'), it(T, 'Double Stacked Taco'), it(T, 'Spicy Potato Soft Taco (V)'),
        ]},
        {'name': 'Burritos', 'items': [
            it(B, 'Bean Burrito (V)'), it(B, 'Beefy 5-Layer Burrito'),
            vs(B, 'Burrito Supreme', [('Beef', 'Burrito Supreme® - Beef'), ('Chicken', 'Burrito Supreme® - Chicken'), ('Steak', 'Burrito Supreme® - Steak')]),
            it(B, 'Cheesy Bean & Rice Burrito (V)'), it(B, 'Cheesy Double Beef Burrito'), it(B, 'Chicken Enchilada Burrito'),
            vs(B, 'Grilled Cheese Burrito', [('Beef', 'Grilled Cheese Burrito'), ('Chicken', 'Grilled Cheese Burrito - Chicken'),
                                             ('Steak', 'Grilled Cheese Burrito - Steak'), ('Black Bean', 'Black Bean Grilled Cheese Burrito')]),
        ]},
        {'name': 'Cantina Chicken Menu', 'items': [
            it(C, 'Cantina Chicken Bowl'), it(C, 'Cantina Chicken Burrito'), it(C, 'Cantina Chicken Crispy Taco'),
            it(C, 'Cantina Chicken Soft Taco'), it(C, 'Cantina Chicken Rolled Quesadilla'),
        ]},
        {'name': 'Nachos', 'items': [
            it(N, 'Chips and Nacho Cheese Sauce (V)'),
            vs(N, 'Nachos BellGrande', [('Beef', 'Nachos BellGrande® - Beef'), ('Chicken', 'Nachos BellGrande® - Chicken'), ('Steak', 'Nachos BellGrande® - Steak')]),
            it(N, 'Loaded Beef Nachos'),
        ]},
        {'name': 'Quesadillas', 'items': [
            vs(Q, 'Quesadilla', [('Cheese', 'Quesadilla - Cheese (V)'), ('Chicken', 'Quesadilla - Chicken'), ('Steak', 'Quesadilla - Steak')]),
        ]},
        {'name': 'Specialties', 'items': [
            it(S, 'Crunchwrap Supreme®'), it(S, 'Black Bean Crunchwrap Supreme® (V)'), it(S, 'Mexican Pizza'), it(S, 'Veggie Mexican Pizza (V)'),
            it(S, 'Cheesy Roll Up (V)'), it(S, '3-Cheese Chicken Flatbread Melt'), it(S, 'Stacker'),
            it(VGSEC, 'Veggie Bowl'),
        ]},
        {'name': 'Luxe Value Menu', 'items': [
            it(V, 'Beefy Potato Loaded Griller'), it(V, 'Avocado Ranch Chicken Stacker'), it(V, 'Chicken Crunchadilla'),
            it(V, 'Crispy Chicken Roll Up'), it(V, 'Crunchwrap Dipper'), it(V, 'Mini Taco Salad'), it(V, 'Chips and Nacho Supreme Dip'),
        ]},
        {'name': 'Sides & Sweets', 'items': [
            vs(SS, 'Nacho Fries', [('Regular', 'Nacho Fries'), ('Large', 'Large Nacho Fries')]),
            it(SS, 'Cheesy Fiesta Potatoes (V)'), it(SS, 'Black Beans & Rice (V)'), it(SS, 'Black Beans (V)'), it(SS, 'Pintos N Cheese (V)'),
            it(SS, 'Cinnamon Twists (V)'),
            vs(SS, 'Cinnabon Delights', [('2 Pack', 'Cinnabon® Delights™ (2 Pk) (V)'), ('12 Pack (serves 4)', 'Cinnabon® Delights™ (12 Pk - Serves 4) (V)')]),
        ]},
        {'name': 'Breakfast (Regional)', 'items': [
            vs(BK, 'Breakfast Crunchwrap', [('Bacon', 'Breakfast Crunchwrap - Bacon'), ('Sausage', 'Breakfast Crunchwrap - Sausage Patty'), ('Steak', 'Breakfast Crunchwrap - Steak')]),
            vs(BK, 'Breakfast Quesadilla', [('Bacon', 'Breakfast Quesadilla - Bacon'), ('Sausage', 'Breakfast Quesadilla - Sausage'), ('Steak', 'Breakfast Quesadilla - Steak')]),
            vs(BK, 'Cheesy Toasted Breakfast Burrito', [('Bacon', 'Cheesy Toasted Breakfast Burrito - Bacon'), ('Sausage', 'Cheesy Toasted Breakfast Burrito - Sausage'),
                                                        ('Fiesta Potato', 'Cheesy Toasted Breakfast Burrito - Fiesta Potato (V)')]),
            vs(BK, 'Grande Toasted Breakfast Burrito', [('Bacon', 'Grande Toasted Breakfast Burrito - Bacon'), ('Sausage', 'Grande Toasted Breakfast Burrito - Sausage'),
                                                        ('Steak', 'Grande Toasted Breakfast Burrito - Steak')]),
            vs(BK, 'Hash Brown Toasted Breakfast Burrito', [('Bacon', 'Hash Brown Toasted Breakfast Burrito - Bacon'), ('Sausage', 'Hash Brown Toasted Breakfast Burrito - Sausage'),
                                                            ('Steak', 'Hash Brown Toasted Breakfast Burrito - Steak')]),
            it(BK, 'Hash Brown (V)'),
        ]},
        {'name': 'Drinks', 'items': [
            vs(D, 'Mtn Dew Baja Blast Freeze', [('16 oz', 'Mtn Dew® Baja Blast Freeze™ (16 oz)'), ('20 oz', 'Mtn Dew® Baja Blast Freeze™ (20 oz)')],
               {'16 oz': '16 fl oz', '20 oz': '20 fl oz'}),
            fountain('Mtn Dew Baja Blast', 'Mtn Dew® Baja Blast™ (16 fl oz)'),
            fountain('Mtn Dew Baja Blast Zero Sugar', 'Mtn Dew® Baja Blast Zero Sugar (16 fl oz)'),
            fountain('Pepsi', 'Pepsi® (16 fl oz)'),
            fountain('Diet Pepsi', 'Diet Pepsi® (16 fl oz)'),
            fountain('Lipton Unsweetened Iced Tea', 'Lipton Unsweetened Iced Tea (16 fl oz)'),
        ]},
    ]
    out = {
        'id': 'tacobell', 'name': 'Taco Bell', 'source': URL, 'sources': [URL],
        'asOf': '2026-11', 'asOfNote': 'Page prints "Last Updated: 11/24/2026"',
        'evidence': 'transcribed', 'groups': groups,
    }
    json.dump(out, open(os.path.join(R, 'out', 'tacobell.json'), 'w'), indent=1, ensure_ascii=False)


if __name__ == '__main__':
    main()
