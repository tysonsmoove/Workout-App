#!/usr/bin/env python3
"""Build out/subway.json from raw/subway/us-nutrition-en.txt (pdftotext -layout of Subway's US nutrition PDF).

All nutrition numbers are read from the raw text by code. This script only holds the pick lists
(which sections and rows to keep, display names, groups).
"""
import json
import os
import re
import sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(R, 'raw', 'subway', 'us-nutrition-en.txt')
OUT = os.path.join(R, 'out', 'subway.json')

PAGE = 'https://www.subway.com/en-us/menunutrition/nutrition'
PDF = 'https://media.subway.com/dam/urn:aaid:aem:f20a4541-8c88-496b-940d-4aa8318cae26/original/as/us-nutrition-en.pdf'

# Column order after the item name (16 numbers):
# serving g, calories, total fat, sat fat, trans fat, cholesterol, sodium, carbohydrate, fiber,
# sugars, added sugars, protein, vit A, vit C, calcium, iron
I_SERV, I_CAL, I_FAT, I_NA, I_CARB, I_PRO = 0, 1, 2, 6, 7, 11

SECTIONS = [  # header text as printed (after symbol cleanup) -> section key
    ('6" Sandwiches', 'sub6'),
    ('Fresh Fit', 'freshfit'),
    ("Kids' Mini Sub", 'kids'),
    ('Wraps', 'wrap'),
    ('Protein Pockets', 'pocket'),
    ('Salads', 'salad'),
    ('PROTEIN BOWLS', 'bowl'),
    ('Egg Patty on 6" Artisan Italian', 'bf_italian'),
    ('Egg Patty on 6" Artisan Flatbread', 'bf_flat'),
    ('Egg Patty on 12" Wrap', 'bf_wrap'),
    ('8" Pizza', 'pizza'),
    ('Sliders', 'sliders'),
    ('Breads', 'breads'),
    ('Sandwich Condiments and Toppings', 'sauces'),
    ('Seasonings and Spices', 'seasonings'),
    ('Vegetables', 'vegetables'),
    ('Cheese', 'cheese'),
    ('Individual Proteins', 'proteins'),
    ('Cookies & Sides', 'cookies'),
    ('Soup (8 oz. bowl)', 'soup'),
]
SUBSECTIONS = ['Cheesesteaks', 'Chicken', 'Italians', 'Deli Classics', 'Clubs', 'Local Favorites']


def clean(name):
    name = name.replace('®', '').replace('™', '')
    name = re.sub(r'\*+', '', name)
    name = re.sub(r'\s+', ' ', name).strip()
    name = name.replace(' ,', ',').replace('( ', '(').replace(' )', ')')
    return name


def num(tok):
    if tok.startswith('<'):
        return 0.5
    return int(tok)


def parse():
    rows = []  # (section, subsection, name, [16 raw tokens])
    sec = sub = None
    for line in open(RAW, encoding='utf-8'):
        line = line.rstrip('\n')
        if not line.strip():
            continue
        toks = line.split()
        if len(toks) > 16 and all(re.match(r'^<?\d+$', t) for t in toks[-16:]):
            name = clean(' '.join(toks[:-16]))
            rows.append((sec, sub, name, toks[-16:]))
            continue
        head = clean(re.split(r'\s{3,}', line.strip())[0])
        for text, key in SECTIONS:
            if head == text:
                sec, sub = key, None
                break
        else:
            if head in SUBSECTIONS:
                sub = head
    return rows


def vals(t, serv_prefix=None, with_serv=True):
    d = {}
    if with_serv:
        g = t[I_SERV] + ' g'
        d['serv'] = (serv_prefix + ', ' + g) if serv_prefix else g
    d['k'] = num(t[I_CAL])
    d['p'] = num(t[I_PRO])
    d['c'] = num(t[I_CARB])
    d['f'] = num(t[I_FAT])
    d['na'] = num(t[I_NA])
    return d


def main():
    rows = parse()
    by = {}
    for sec, sub, name, t in rows:
        by.setdefault(sec, []).append((sub, name, t))

    def find(sec, name, sub=None):
        hits = [t for s, n, t in by[sec] if n == name and (sub is None or s == sub)]
        if len(hits) != 1:
            raise SystemExit('expected exactly one row for %s / %s / %s, got %d' % (sec, sub, name, len(hits)))
        return hits[0]

    groups = []

    # --- Standard sandwiches: one item per sandwich, variants = the forms Subway publishes it in.
    # Names differ slightly between sections; map 6" name -> name in the other sections.
    ALIAS = {
        'Oven-Roasted Turkey & Ham': 'Turkey & Ham',
    }
    SALAD_SUFFIX = ' with MVP Parmesan Vinaigrette'
    for subsec in SUBSECTIONS:
        items = []
        for s, n, t in by['sub6']:
            if s != subsec:
                continue
            base = re.sub(r'^6" ', '', n)
            other = ALIAS.get(base, base)
            v = [dict(s='6-inch sub', **vals(t))]
            for sec, label in (('wrap', 'Wrap'), ('salad', 'Salad'), ('bowl', 'Protein Bowl')):
                for s2, n2, t2 in by[sec]:
                    if s2 != subsec:
                        continue
                    if n2 == other:
                        v.append(dict(s=label, **vals(t2)))
                    elif n2 == other + SALAD_SUFFIX:
                        v.append(dict(s=label + ' (with MVP Parmesan Vinaigrette)', **vals(t2)))
            items.append({'n': base, 'v': v})
        groups.append({'name': subsec, 'items': items})

    # sanity: every wrap / salad / bowl row was attached to a sandwich
    used = sum(len(it['v']) for g in groups for it in g['items'])
    total = len(by['sub6']) + len(by['wrap']) + len(by['salad']) + len(by['bowl'])
    if used != total:
        raise SystemExit('variant mapping lost rows: used %d of %d' % (used, total))

    groups.append({'name': 'Fresh Fit', 'items': [
        dict(n=re.sub(r'^6" ', '', n), **vals(t, '6-inch sub on multigrain with all fresh vegetables'))
        for s, n, t in by['freshfit']]})
    groups.append({'name': 'Protein Pockets', 'items': [dict(n=n, **vals(t)) for s, n, t in by['pocket']]})
    groups.append({'name': "Kids' Mini Subs", 'items': [dict(n=n, **vals(t)) for s, n, t in by['kids']]})

    bf = []
    for s, n, t in by['bf_italian']:
        base = re.sub(r'^6" ', '', n)
        v = [dict(s='6-inch Artisan Italian', **vals(t)),
             dict(s='6-inch Artisan Flatbread', **vals(find('bf_flat', n))),
             dict(s='12-inch Wrap', **vals(find('bf_wrap', base)))]
        bf.append({'n': base, 'v': v})
    groups.append({'name': 'Breakfast', 'items': bf})

    groups.append({'name': 'Pizza (8-inch)', 'items': [dict(n=n, **vals(t)) for s, n, t in by['pizza']]})
    groups.append({'name': 'Sliders', 'items': [dict(n=n, **vals(t)) for s, n, t in by['sliders']]})
    groups.append({'name': 'Cookies & Sides', 'items': [dict(n=n, **vals(t)) for s, n, t in by['cookies']]})
    groups.append({'name': 'Soup', 'items': [dict(n=n, **vals(t, '8 oz bowl')) for s, n, t in by['soup']]})

    # --- Builder: 6-inch sub by ingredient (PDF: "Amount on 6\" sandwich"; double for footlong).
    BREADS = ['6" Artisan Italian Bread', '6" Hearty Multigrain Bread', '6" Italian Herbs & Cheese Bread',
              '6" Jalapeño Cheddar Bread', '6" Artisan Flatbread']

    def step(name, mx, sec, pick=None):
        its = []
        for s, n, t in by[sec]:
            if pick is not None and n not in pick:
                continue
            its.append(dict(n=n, **vals(t)))
        if pick is not None and len(its) != len(pick):
            raise SystemExit('builder step %s: pick list did not match' % name)
        return {'name': name, 'max': mx, 'items': its}

    build = [{'name': 'Sub, 6-inch', 'steps': [
        step('Bread', 1, 'breads', BREADS),
        step('Protein', 0, 'proteins'),
        step('Cheese', 0, 'cheese'),
        step('Vegetables', 0, 'vegetables'),
        step('Sauces', 0, 'sauces'),
        step('Seasonings', 0, 'seasonings'),
    ]}]

    out = {
        'id': 'subway',
        'name': 'Subway',
        'source': PDF,
        'sources': [PDF, PAGE],
        'asOf': '2026-10',
        'asOfNote': 'PDF header prints "U.S. NUTRITION INFORMATION October 2026"',
        'evidence': 'downloaded',
        'groups': groups,
        'build': build,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print('wrote', OUT, '| rows parsed', len(rows))


if __name__ == '__main__':
    sys.exit(main())
