#!/usr/bin/env python3
"""Panda Express: reads raw/pandaexpress/scraped.md (the table as rendered on the official
https://www.pandaexpress.com/nutritioninformation page) and writes out/pandaexpress.json.
No nutrition numbers are typed here: only pick lists and display names."""
import json
import os
import re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(R, 'raw', 'pandaexpress', 'scraped.md')
URL = 'https://www.pandaexpress.com/nutritioninformation'
LABELS = {'Portion (oz)': 'serv', 'Calories': 'k', 'Total Fat (g)': 'f', 'Sodium (mg)': 'na', 'Total Carb (g)': 'c', 'Protein (g)': 'p'}


def num(s):
    s = s.strip().replace(',', '')
    if s.startswith('<'):
        return 0.5
    v = float(s)
    return int(v) if v == int(v) else v


def parse():
    rows, sec = {}, None
    for line in open(RAW, encoding='utf-8'):
        if not line.startswith('|'):
            continue
        cells = [c.strip() for c in line.strip().strip('|').split(' | ')]
        m = re.match(r'## (.*)$', cells[0])
        if m:
            sec = m.group(1).replace('®', '').strip()
            continue
        if len(cells) < 13 or not cells[1].startswith('Portion (oz)') or cells[0] == 'Dish Name':
            continue
        name = re.sub(r'(\\\*)+$', '', cells[0]).strip()
        d = {}
        try:
            for c in cells[1:13]:
                for lab, key in LABELS.items():
                    if c.startswith(lab) and (key != 'k' or not c.startswith('Calories From')):
                        val = c[len(lab):].strip()
                        d[key] = val if key == 'serv' else num(val)
        except ValueError:
            continue
        if len(d) != 6:
            continue
        rows.setdefault((sec, name), []).append(d)
    return rows


ROWS = parse()


def serv_text(s):
    if s.startswith('.'):
        s = '0' + s
    return s + ' oz' if re.fullmatch(r'[\d.]+', s) else s


def nums(d):
    return {k: d[k] for k in ('k', 'p', 'c', 'f', 'na')}


def it(sec, src, name=None):
    rs = ROWS[(sec, src)]
    if len(rs) != 1:
        raise SystemExit('expected one row for ' + src)
    return dict({'n': name or src.replace('®', ''), 'serv': serv_text(rs[0]['serv'])}, **nums(rs[0]))


def drink(src, name=None):
    rs = ROWS[('Fountain & Panda Crafted Beverages', src)]
    return {'n': name or src, 'v': [dict({'s': r['serv'] + ' oz', 'serv': r['serv'] + ' fl oz'}, **nums(r)) for r in rs]}


def main():
    OC, TC, BB = 'The Original Orange Chicken Cub Meal', 'Grilled Teriyaki Chicken Cub Meal', 'Broccoli Beef Cub Meal'
    S = 'Sauces & More'
    groups = [
        {'name': 'Base', 'items': [it('Base', x) for x in ('Chow Mein', 'Fried Rice', 'White Steamed Rice', 'Super Greens')]
            + [it('Base', 'Chow Fun', 'Chow Fun (regional)'), it('Base', 'Quinoa Fried Rice', 'Quinoa Fried Rice (regional)')]},
        {'name': 'Chicken', 'items': [it('Chicken', 'The Original Orange Chicken®'), it('Chicken', 'Grilled Teriyaki Chicken'),
                                      it('Chicken', 'Kung Pao Chicken'), it('Chicken', 'Mushroom Chicken'),
                                      it('Chicken', 'Black Pepper Chicken', 'Black Pepper Chicken (regional)')]},
        {'name': 'Chicken Breast', 'items': [it('Chicken Breast', 'Honey Sesame Chicken Breast'), it('Chicken Breast', 'String Bean Chicken Breast'),
                                             it('Chicken Breast', 'SweetFire Chicken Breast®', 'SweetFire Chicken Breast (regional)')]},
        {'name': 'Beef', 'items': [it('Beef', 'Beijing Beef®'), it('Beef', 'Broccoli Beef'), it('Beef', 'Black Pepper Sirloin Steak')]},
        {'name': 'Seafood', 'items': [it('Seafood', 'Honey Walnut Shrimp')]},
        {'name': 'Vegetables', 'items': [it('Vegetables', 'Super Greens (Entree)'), it('Vegetables', 'Eggplant Tofu', 'Eggplant Tofu (regional)')]},
        {'name': 'Appetizers', 'items': [it('Appetizers', x) for x in ('Chicken Egg Roll', 'Cream Cheese Rangoon', 'Vegetable Spring Roll')]
            + [it('Appetizers', 'Chicken Potsticker', 'Chicken Potsticker (regional)')]},
        {'name': 'Soup', 'items': [{'n': 'Hot & Sour Soup (regional)', 'v': [
            dict({'s': 'Cup'}, **{k: v for k, v in it('Soup', 'Hot & Sour Soup (Cup)').items() if k != 'n'}),
            dict({'s': 'Bowl'}, **{k: v for k, v in it('Soup', 'Hot & Sour Soup (Bowl)').items() if k != 'n'})]}]},
        {'name': 'Sauces & More', 'items': [it(S, x) for x in ('Teriyaki Sauce', 'Sweet & Sour Sauce', 'Chili Sauce', 'Soy Sauce', 'Hot Mustard',
                                                               'Fortune Cookies', 'Tree Top Apple Crisps')]},
        {'name': 'Panda Cub Meal (kids portions)', 'items': [
            it(OC, 'The Original Orange Chicken®', 'Cub Meal Orange Chicken'), it(TC, 'Grilled Teriyaki Chicken', 'Cub Meal Grilled Teriyaki Chicken'),
            it(BB, 'Broccoli Beef', 'Cub Meal Broccoli Beef'), it(OC, 'White Steamed Rice', 'Cub Meal White Steamed Rice'),
            it(TC, 'Chow Mein', 'Cub Meal Chow Mein'), it(OC, 'Super Greens', 'Cub Meal Super Greens'),
            it(OC, 'Honest Kid’s Appley Ever After Juice', "Honest Kids Appley Ever After Juice"),
        ]},
        {'name': 'Fountain Beverages', 'items': [drink('Coca-Cola'), drink('Diet Coke'), drink('Coca-Cola Zero Sugar'), drink('Sprite'),
                                                 drink('Dr Pepper'), drink('Minute Maid Lemonade')]},
    ]
    out = {
        'id': 'pandaexpress', 'name': 'Panda Express', 'source': URL, 'sources': [URL],
        'asOf': '2026-11', 'asOfNote': 'Page is undated; fetched November 2026',
        'evidence': 'transcribed', 'groups': groups,
    }
    json.dump(out, open(os.path.join(R, 'out', 'pandaexpress.json'), 'w'), indent=1, ensure_ascii=False)


if __name__ == '__main__':
    main()
