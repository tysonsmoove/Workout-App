#!/usr/bin/env python3
"""Noodles & Company: reads raw/noodles/nutrition.txt (pdftotext -layout of the official nutrition PDF)
and writes out/noodles.json. No nutrition numbers are typed here: only pick lists and display names."""
import json
import os
import re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(R, 'raw', 'noodles', 'nutrition.txt')
PDF = 'https://www.noodles.com/sites/default/files/2026-05/NTR_0526_R3.pdf'
# Column order (PDF header): Calories | Calories from Fat | Fat Total | Saturated Fat | Trans Fatty Acids | Cholesterol |
# Sodium | Total Carbs | Net Carbs | Dietary Fiber | Sugars | Protein. Two-size rows print each as REG then SM.
# The Kids Meals table has no "Calories from Fat" column (11 values).
SECTIONS = ['Culinary Classics', 'Chef-Curated with Protein', 'Mac & Cheese', 'Salad & Soup', 'Proteins', 'Sides', 'Desserts', 'Kids Meals']


def num(s):
    s = s.replace(',', '')
    if s.startswith('<'):
        return 0.5
    v = float(s)
    return int(v) if v == int(v) else v


def pick(v):
    """v: 12 values in column order."""
    return {'k': v[0], 'p': v[11], 'c': v[7], 'f': v[2], 'na': v[6]}


def parse():
    rows, sec = {}, None
    for line in open(RAW, encoding='utf-8'):
        s = line.strip()
        if s.startswith('Duos Bowls'):
            break                      # page 2 (Duos half portions) is not used
        hit = [x for x in SECTIONS if s.startswith(x)]
        if hit and not re.search(r'\d', s):
            sec = hit[0]
            continue
        m = re.match(r'^\s*(.*?)\s{2,}([\d<.,\s]+)', line)
        if not m:
            continue
        name = re.sub(r'\s+w$', '', m.group(1).strip()).rstrip('*')
        try:
            t = [num(x) for x in m.group(2).split()]
        except ValueError:
            continue
        if sec == 'Kids Meals' and len(t) == 11:
            rows[(sec, name)] = {'one': pick([t[0], None] + t[1:])}
        elif len(t) == 24:
            rows[(sec, name)] = {'Regular': pick(t[0::2]), 'Small': pick(t[1::2])}
        elif len(t) == 12:
            rows[(sec, name)] = {'one': pick(t)}
    return rows


ROWS = parse()


def it(sec, src, name=None, serv=None):
    r = ROWS[(sec, src)]
    if 'one' in r:
        o = {'n': name or src}
        if serv:
            o['serv'] = serv
        o.update(r['one'])
        return o
    return {'n': name or src, 'v': [dict({'s': 'Regular'}, **r['Regular']), dict({'s': 'Small'}, **r['Small'])]}


def main():
    def grp(sec, names, title=None, rename=None):
        rename = rename or {}
        return {'name': title or sec, 'items': [it(sec, n, rename.get(n)) for n in names]}
    groups = [
        grp('Culinary Classics', ['Chili Garlic Ramen', 'Pad Thai', 'Japanese Pan Noodles', 'Basil Pesto Cavatappi', 'Buttery Parmesan Noodles',
                                  'Pasta Fresca', 'Roasted Garlic Cream Tortelloni']),
        grp('Chef-Curated with Protein', ['Chicken Artichoke & Asparagus Rigatoni', 'Indonesian Peanut Chicken Sauté', 'Rigatoni Rosa with Parmesan Chicken',
                                          'Crispy Chicken Bacon Alfredo', 'Spicy Korean Steak Noodles', 'Chicken Parmesan', 'Spaghetti & Meatballs',
                                          'Cajun Shrimp Fettuccine', 'Lemon Garlic Shrimp Scampi']),
        grp('Mac & Cheese', ['Creamy Cheddar Mac', 'Buffalo Chicken Ranch Mac', 'Pulled Pork BBQ Mac', 'Garlic Bacon Crunch Mac']),
        grp('Salad & Soup', ['Chicken Caesar Salad', 'Mediterranean Chicken Salad', 'Chicken Noodle Soup']),
        grp('Proteins', ['Parmesan-Crusted Chicken', 'Grilled Chicken', 'Sautéed Shrimp', 'Marinated Steak', 'Pulled Pork', 'Oven-Roasted Meatballs',
                         'Seasoned Tofu'], 'Proteins (add-on)'),
        grp('Sides', ['Potstickers with dipping sauce', 'Cheesy Garlic Bread with marinara', 'Korean BBQ Meatballs', 'Garden Salad', 'Caesar Salad',
                      'Creamy Cheddar Mac', 'Lemon Parmesan Broccoli', 'Chicken Noodle Soup', 'Baguette'],
            rename={'Potstickers with dipping sauce': 'Potstickers with Dipping Sauce', 'Cheesy Garlic Bread with marinara': 'Cheesy Garlic Bread with Marinara',
                    'Caesar Salad': 'Caesar Salad (side)', 'Creamy Cheddar Mac': 'Creamy Cheddar Mac (side)', 'Chicken Noodle Soup': 'Chicken Noodle Soup (side)'}),
        grp('Desserts', ['Rice Crispy', 'Chocolate Chunk Cookie', 'Snoodle Doodle Cookie']),
        grp('Kids Meals', ['Buttery Parmesan Noodles', 'Creamy Cheddar Mac', 'Spaghetti & Meatballs', 'Grilled Chicken Breast with Dipping Marinara',
                           'Broccoli', 'Applesauce', 'Rice Crispy'],
            rename={'Buttery Parmesan Noodles': 'Kids Buttery Parmesan Noodles', 'Creamy Cheddar Mac': 'Kids Creamy Cheddar Mac',
                    'Spaghetti & Meatballs': 'Kids Spaghetti & Meatballs', 'Grilled Chicken Breast with Dipping Marinara': 'Kids Grilled Chicken Breast with Dipping Marinara',
                    'Broccoli': 'Kids Broccoli', 'Applesauce': 'Kids Applesauce', 'Rice Crispy': 'Kids Rice Crispy'}),
    ]
    out = {
        'id': 'noodles', 'name': 'Noodles & Company', 'source': PDF, 'sources': [PDF],
        'asOf': '2026-05', 'asOfNote': 'PDF footer code NTR.0526 (May 2026); file is in the 2026-05 folder on noodles.com',
        'evidence': 'downloaded', 'groups': groups,
    }
    json.dump(out, open(os.path.join(R, 'out', 'noodles.json'), 'w'), indent=1, ensure_ascii=False)


if __name__ == '__main__':
    main()
