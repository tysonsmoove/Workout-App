#!/usr/bin/env python3
"""Panera Bread: raw/panera/scraped.md (Firecrawl markdown of the official nutrition guide PDF)
-> out/panera.json. Numbers are read from the scraped table rows by code; only names/groups are picked here.

The PDF-to-markdown conversion shifted columns on a few pages, so a row is used only when it is
structurally clean (name, serving, then exactly 12 value cells) and passes internal consistency checks
(calories-from-fat vs fat, saturated <= total fat, sugars and fiber <= carbohydrate). A picked row that
is missing, mislabeled (same name with different numbers) or fails a check stops the build."""
import html
import json
import os
import re
import sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(R, 'raw', 'panera', 'scraped.md')
OUT = os.path.join(R, 'out', 'panera.json')
URL = 'https://www.panerabread.com/content/dam/panerabread/documents/c10-26-nutrition-guide.pdf'
PAGE = 'https://www.panerabread.com/en-us/menu/nutritious-eating/allergen-and-nutrition-information.html'

NUM = re.compile(r'^\d+(\.\d+)?$')
COLS = ['k', 'kff', 'f', 'sat', 'trans', 'chol', 'na', 'c', 'fib', 'sug', 'p']


def num(s):
    # '<1' on the source becomes 0.5 (SCHEMA rule); a blank cell in a column we do not output becomes None
    if s == '':
        return None
    if s.startswith('<'):
        return float(s[1:]) / 2
    v = float(s)
    return int(v) if v == int(v) else v


def cell_ok(i, x):
    # value cells 0..10 = COLS. The five output-relevant columns (k, kff, f, na, c, p) must be plain numbers;
    # the others may also be blank or '<n'.
    if NUM.match(x):
        return True
    return COLS[i] in ('sat', 'trans', 'chol', 'fib', 'sug') and (x == '' or re.match(r'^<\d+$', x))


def parse():
    rows = {}      # name -> list of (serv, values dict)
    bad = {}       # name -> reason
    prev = None    # last data row name (for wrapped names)
    effective = None
    for line in open(RAW, encoding='utf-8'):
        m = re.search(r'Effective:\s*(\d+)/(\d+)/(\d{4})', line)
        if m:
            eff = '%s-%02d' % (m.group(3), int(m.group(1)))
            if effective and eff != effective:
                sys.exit('conflicting effective dates')
            effective = eff
        if not line.startswith('|'):
            continue
        c = [html.unescape(x.strip()) for x in line.strip().strip('|').split('|')]
        if c[0] == '---' or 'Serving Size' in c:
            prev = None
            continue
        while c and c[-1] == '':
            c.pop()
        if not c:
            continue
        if len(c) == 1:
            # a section heading (upper case) or the wrapped second line of the previous row's name
            if not c[0].isupper() and prev is not None:
                name, entry = prev
                rows[name].remove(entry)
                if not rows[name]:
                    del rows[name]
                name2 = name + ' ' + c[0]
                rows.setdefault(name2, []).append(entry)
            prev = None
            continue
        name = c[0]
        if len(c) != 14 or not all(cell_ok(i, x) for i, x in enumerate(c[2:13])):
            bad[name] = 'row is not name + serving + 12 clean cells: ' + ' | '.join(c)
            prev = None
            continue
        v = dict(zip(COLS, [num(x) for x in c[2:13]]))
        entry = (c[1], v)
        rows.setdefault(name, []).append(entry)
        prev = (name, entry)
    return rows, bad, effective


def check(name, v):
    if abs(v['kff'] - 9 * v['f']) > max(12, 0.08 * v['kff']):
        return 'calories from fat %s vs fat %s g' % (v['kff'], v['f'])
    if (v['sat'] or 0) > v['f'] + 0.5 or (v['sug'] or 0) > v['c'] + 1 or (v['fib'] or 0) > v['c'] + 1:
        return 'saturated/sugar/fiber larger than its total'
    if v['kff'] > v['k'] + 10:
        return 'calories from fat above calories'
    return None


# ---- pick list: (display name, [(variant label, exact source row name), ...]) ; one entry = no variants
H, W = 'Half', 'Whole'


def hw(disp, src):
    return (disp, [(H, src + ' - Half'), (W, src + ' - Whole')])


PICK = [
    ('Bagels & Spreads', [
        ('Plain Bagel', [(None, 'Plain Bagel')]),
        ('Everything Bagel', [(None, 'Everything Bagel')]),
        ('Asiago Cheese Bagel', [(None, 'Asiago Cheese Bagel')]),
        ('Cinnamon Crunch Bagel', [(None, 'Cinnamon Crunch Bagel')]),
        ('Blueberry Bagel', [(None, 'Blueberry Bagel')]),
        ('Plain Cream Cheese Spread', [(None, 'Plain Cream Cheese Spread - 1.5 oz')]),
    ]),
    ('Breakfast', [
        ('Bacon, Egg & Cheese on Artisan Ciabatta', [(None, 'Bacon, Egg & Cheese on Artisan Ciabatta')]),
        ('Sausage, Egg & Cheese on Artisan Ciabatta', [(None, 'Sausage, Egg & Cheese on Artisan Ciabatta')]),
        ('Bacon, Egg & Cheese on Croissant', [(None, 'Bacon, Egg & Cheese on Croissant')]),
        ('Sausage, Egg & Cheese on Croissant', [(None, 'Sausage, Egg & Cheese on Croissant')]),
        ('Four Cheese Souffle', [(None, 'Souffle - Four Cheese')]),
        ('Spinach & Bacon Souffle', [(None, 'Souffle - Spinach & Bacon')]),
        ('Steel Cut Oatmeal with Strawberries, Pecans & Cinnamon Crunch Topping',
         [(None, 'Steel Cut Oatmeal with Strawberries, Pecans & Cinnamon Crunch Topping')]),
    ]),
    ('Sandwiches', [
        hw('Chicken Bacon Rancher on Black Pepper Focaccia', 'Chicken Bacon Rancher on Black Pepper Focaccia'),
        hw('Bacon Turkey Bravo Sandwich on Tomato Basil', 'Bacon Turkey Bravo® Sandwich on Tomato Basil'),
        hw('Toasted Frontega Chicken on Black Pepper Focaccia', 'Toasted Frontega Chicken on Black Pepper Focaccia'),
        hw('Chipotle Chicken Avo Melt on Black Pepper Focaccia Round', 'Chipotle Chicken Avo Melt on Black Pepper Focaccia Round'),
        hw('Grilled Chicken & Avo BLT on Country Rustic Sourdough', 'Grilled Chicken & Avo BLT on Country Rustic Sourdough'),
        hw('Smokehouse BBQ Chicken on Artisan Ciabatta', 'Smokehouse BBQ Chicken on Artisan Ciabatta'),
        hw('Toasted Italiano on Baguette', 'Toasted Italiano on Baguette'),
        hw('Ciabatta Cheesesteak on Ciabatta', 'Ciabatta Cheesesteak on Ciabatta'),
        hw('Turkey & Cheddar on Country Rustic Sourdough', 'Turkey & Cheddar on Country Rustic Sourdough'),
        hw('Tuna Salad on Country Rustic Sourdough', 'Tuna Salad on Country Rustic Sourdough'),
        hw('Mediterranean Veggie on Tomato Basil', 'Mediterranean Veggie on Tomato Basil'),
        hw('Grilled Cheese on Classic White Loaf', 'Grilled Cheese on Classic White Loaf'),
    ]),
    ('Salads', [
        hw('Caesar Salad', 'Caesar Salad'),
        hw('Caesar with Chicken Salad', 'Caesar with Chicken Salad'),
        hw('Greek Salad', 'Greek Salad'),
        hw('Greek Salad with Chicken', 'Greek Salad with Chicken'),
        hw('Fuji Apple Chicken Salad', 'Fuji Apple Chicken Salad'),
        hw('Asian Sesame Chicken Salad', 'Asian Sesame Chicken'),
        hw('Green Goddess Cobb Salad with Chicken', 'Green Goddess Cobb Salad with Chicken'),
        hw('Southwest Chicken Ranch Salad', 'Southwest Chicken Ranch Salad'),
    ]),
    ('Market Bowls', [
        hw('Sesame Ginger Chicken Market Bowl', 'Market Bowl - Sesame Ginger Chicken'),
    ]),
    ('Soups & Mac', [
        ('Broccoli Cheddar Soup', [('Cup', 'Broccoli Cheddar - Cup'), ('Bowl', 'Broccoli Cheddar - Bowl'),
                                   ('Bread Bowl', 'Broccoli Cheddar Soup - Bread Bowl')]),
        ('Vegetarian Creamy Tomato Soup with Croissant Croutons', [
            ('Cup', 'Vegetarian Creamy Tomato Soup with Croissant Croutons - Cup'),
            ('Bowl', 'Vegetarian Creamy Tomato Soup with Croissant Croutons - Bowl'),
            ('Bread Bowl', 'Vegetarian Creamy Tomato with Croissant Croutons - Bread Bowl')]),
        ('Homestyle Chicken Noodle Soup', [('Cup', 'Homestyle Chicken Noodle Soup - Cup'),
                                           ('Bowl', 'Homestyle Chicken Noodle Soup - Bowl'),
                                           ('Bread Bowl', 'Homestyle Chicken Noodle Soup - Bread Bowl')]),
        ('Bistro French Onion Soup', [('Cup', 'Bistro French Onion - Cup'), ('Bowl', 'Bistro French Onion - Bowl'),
                                      ('Bread Bowl', 'Bistro French Onion - Bread Bowl')]),
        ('Mac & Cheese', [('Cup', 'Mac & Cheese - Cup'), ('Bowl', 'Mac & Cheese - Bowl'),
                          ('Bread Bowl', 'Mac & Cheese - Bread Bowl')]),
        ('Bacon Mac & Cheese', [('Cup', 'Bacon Mac & Cheese - Cup'), ('Bowl', 'Bacon Mac & Cheese - Bowl')]),
    ]),
    ('Sides', [
        ('French Baguette - Side Portion', [(None, 'French Baguette - Side Portion')]),
        ('Kettle Cooked Potato Chips', [(None, 'Kettle Cooked Potato Chips')]),
        ('Apple', [(None, 'Side - Apple')]),
        ('Greek Yogurt with Berries', [(None, 'Greek Yogurt with Berries')]),
    ]),
    ('Pastries & Sweets', [
        ('Chocolate Chipper Cookie', [(None, 'Cookie - Chocolate Chipper')]),
        ('Kitchen Sink Cookie', [(None, 'Cookie - Kitchen Sink')]),
        ('Brownie', [(None, 'Brownie')]),
        ('Blueberry Muffin', [(None, 'Muffin - Blueberry')]),
        ('Cinnamon Roll', [(None, 'Cinnamon Roll')]),
        ('Chocolate Croissant', [(None, 'Pastry - Chocolate Croissant')]),
    ]),
    ('Drinks', [
        ('Caffe Latte', [('16 fl oz', 'Caffe Latte - 16 fl oz'), ('20 fl oz', 'Caffe Latte - 20 fl oz')]),
        ('Caramel Latte', [('16 fl oz', 'Caramel Latte - 16 fl oz'), ('20 fl oz', 'Caramel Latte - 20 fl oz')]),
        ('Mocha Latte', [('16 fl oz', 'Mocha Latte - 16 fl oz'), ('20 fl oz', 'Mocha Latte - 20 fl oz')]),
        ('Chai Tea Latte', [('16 fl oz', 'Chai Tea Latte - 16 fl oz'), ('20 fl oz', 'Chai Tea Latte - 20 fl oz')]),
        ('Signature Hot Chocolate', [('16 fl oz', 'Signature Hot Chocolate - 16 fl oz'),
                                     ('20 fl oz', 'Signature Hot Chocolate - 20 fl oz')]),
        ('Cafe Frozen Java', [('20 fl oz', 'Cafe Frozen Java - 20 fl oz')]),
        ('Strawberry Smoothie with Greek Yogurt', [(None, 'Strawberry Smoothie with Greek Yogurt - 16 fl oz')]),
        ('Strawberry Banana Smoothie with Greek Yogurt', [(None, 'Strawberry Banana Smoothie with Greek Yogurt - 16 fl oz')]),
        ('Mango Smoothie with Greek Yogurt', [(None, 'Mango Smoothie with Greek Yogurt - 16 fl oz')]),
        ('Agave Lemonade', [('20 fl oz', 'Agave Lemonade - 20 fl oz'), ('30 fl oz', 'Agave Lemonade - 30 fl oz')]),
        ('Sweet Iced Tea', [('20 fl oz', 'Sweet Iced Tea - 20 fl oz'), ('30 fl oz', 'Sweet Iced Tea - 30 fl oz')]),
        ('Unsweetened Iced Tea', [('20 fl oz', 'Unsweetened Iced Tea - 20 fl oz'), ('30 fl oz', 'Unsweetened Iced Tea - 30 fl oz')]),
    ]),
]


def main():
    rows, bad, effective = parse()
    if not effective:
        sys.exit('no effective date found')

    def get(src):
        if src not in rows:
            sys.exit('picked row not usable: %r (%s)' % (src, bad.get(src, 'not found')))
        ents = rows[src]
        if any(e != ents[0] for e in ents):
            sys.exit('picked row is ambiguous (same name, different numbers): %r' % src)
        serv, v = ents[0]
        why = check(src, v)
        if why:
            sys.exit('picked row fails consistency check: %r: %s' % (src, why))
        return serv, v

    def nums(serv, v):
        d = {}
        if serv:
            d['serv'] = serv
        d.update({'k': v['k'], 'p': v['p'], 'c': v['c'], 'f': v['f'], 'na': v['na']})
        return d

    groups = []
    for gname, items in PICK:
        out = []
        for disp, variants in items:
            if len(variants) == 1 and variants[0][0] is None:
                serv, v = get(variants[0][1])
                it = {'n': disp}
                it.update(nums(serv, v))
            else:
                it = {'n': disp, 'v': []}
                for label, src in variants:
                    serv, v = get(src)
                    var = {'s': label}
                    var.update(nums(serv, v))
                    it['v'].append(var)
            out.append(it)
        groups.append({'name': gname, 'items': out})

    data = {
        'id': 'panera',
        'name': 'Panera Bread',
        'source': URL,
        'sources': [URL, PAGE],
        'asOf': effective,
        'asOfNote': 'PDF header prints "Effective: 11/4/2026 Edition: 1" on every page',
        'evidence': 'transcribed',
        'groups': groups,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print('wrote', OUT, 'items', sum(len(g['items']) for g in groups), 'asOf', effective,
          '| unusable source rows skipped:', len(bad))


if __name__ == '__main__':
    main()
