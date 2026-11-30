#!/usr/bin/env python3
"""Qdoba: reads raw/qdoba/nutrition.txt (pdftotext -layout of the official nutrition PDF) and writes
out/qdoba.json. No nutrition numbers are typed here: only pick lists and display names."""
import json
import os
import re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(R, 'raw', 'qdoba', 'nutrition.txt')
PDF = 'https://assets.ctfassets.net/0tc4847zqy12/bQFJBCmsAk4ww4qzdfAOm/43aa302d523214dcd4e395ec2207d81a/Nutrition_11.3.26__2_.pdf'
PAGE = 'https://www.qdoba.com/nutrition-allergens'

# Column order (checked against header word x-positions on page 1):
# name | Allergens | Serving Size (g) | Calories | Calories from Fat | Total Fat | Saturated Fat | Trans Fat |
# Cholesterol | Total Carbohydrate | Dietary Fiber | Sugar | Protein | Sodium | Potassium
SECTIONS = ['Ingredients for Entrées', 'Signature Eats', 'Small Bites', 'Limited Time Offerings',
            'Ingredients for Kids Items', 'Fountain Beverages', 'Bottled Beverages', 'Dessert']


def num(s):
    s = s.strip()
    if s.startswith('<'):
        return 0.5
    v = float(s)
    return int(v) if v == int(v) else v


def parse():
    rows = {}
    dup = set()
    sec = None
    for line in open(RAW, encoding='utf-8'):
        parts = [x.strip() for x in re.split(r'\s{2,}', line.rstrip()) if x.strip()]
        if parts and re.fullmatch(r'\dof\d', parts[-1]):
            parts = parts[:-1]
        if not parts:
            continue
        hit = [s for s in SECTIONS if parts[0].startswith(s)]
        if hit and len(parts) <= 2:
            sec = hit[0]
            continue
        if len(parts) != 15:
            continue
        try:
            v = [num(x) for x in parts[2:]]
        except ValueError:
            continue
        key = (sec, parts[0])
        if key in rows:
            dup.add(key)   # same name printed twice in one section: ambiguous, never picked
        rows[key] = {'size': v[0], 'k': v[1], 'f': v[3], 'c': v[7], 'p': v[10], 'na': v[11]}
    for key in dup:
        del rows[key]
    return rows


ROWS = parse()
E, S, KD, FB, BB, DS = SECTIONS[0], SECTIONS[1], SECTIONS[4], SECTIONS[5], SECTIONS[6], SECTIONS[7]


def oz_serv(src):
    """Serving text from the portion printed in the item name, for example '(3.5 oz.)' -> '3.5 oz'."""
    m = re.search(r'\(\s*([\d.]+)\s*(fl\.?\s*)?oz\.?\s*\)', src, re.I)
    if not m:
        return None
    q = m.group(1)
    if q.startswith('.'):
        q = '0' + q
    if q.endswith('.0'):
        q = q[:-2]
    return q + (' fl oz' if m.group(2) else ' oz')


def it(sec, src, name, serv='auto'):
    r = ROWS[(sec, src)]
    o = {'n': name}
    if serv == 'auto':
        serv = oz_serv(src)
    elif serv == 'g':
        serv = str(r['size']) + ' g'
    elif serv == 'floz':
        serv = str(r['size']) + ' fl oz'
    if serv:
        o['serv'] = serv
    o.update({k: r[k] for k in ('k', 'p', 'c', 'f', 'na')})
    return o


def var(label, sec, src, serv='auto'):
    o = it(sec, src, 'x', serv)
    del o['n']
    return dict({'s': label}, **o)


def main():
    e = lambda src, name, serv='auto': it(E, src, name, serv)
    rice = [e('Cilantro Lime Rice (4 oz.) (v)', 'Cilantro Lime Rice'), e('Seasoned Brown Rice (4 oz.) (v)', 'Seasoned Brown Rice')]
    beans = [e('Black Beans (4 oz.) (v)', 'Black Beans'), e('Pinto Beans (4 oz.) (v)', 'Pinto Beans')]
    protein = [
        e('Grilled Adobo Chicken (3.5 oz.)', 'Grilled Adobo Chicken'),
        e('Grilled Steak (3.5 oz.)', 'Grilled Steak'),
        e('Ground Beef (3.5 oz.)', 'Ground Beef'),
        e('Pork Carnitas (3.5 oz.)', 'Pork Carnitas'),
        e('Brisket Birria (3.5 oz)', 'Brisket Birria'),
        e('Plant-Based Impossible™ (3.1 oz.) *select locations only*', 'Plant-Based Impossible (select locations)'),
    ]
    queso = [e('Three Cheese Queso (2 oz.)', 'Three Cheese Queso'), e('Queso Diablo (2 oz.)', 'Queso Diablo')]
    queso4 = [e('Three Cheese Queso (4 oz.)', 'Three Cheese Queso, 4 oz'), e('Queso Diablo (4 oz.)', 'Queso Diablo, 4 oz')]
    salsa = [
        e('Pico de Gallo (1 oz.)', 'Pico de Gallo'), e('Chile Corn Salsa (1 oz.)', 'Chile Corn Salsa'),
        e('Salsa Verde (1 oz.)', 'Salsa Verde'), e('Salsa Roja (1 oz.)', 'Salsa Roja'),
        e('Roasted Tomato Salsa (1 oz.)', 'Roasted Tomato Salsa'), e('Habanero Salsa (1 oz.)', 'Habanero Salsa'),
    ]
    top = [
        e('Hand Crafted Guacamole (2 oz.)', 'Hand Crafted Guacamole'),
        e('Shredded Cheese (1.0 oz.)', 'Shredded Cheese'), e('Sour Cream, (1 oz.)', 'Sour Cream'),
        e('Fajita Veggies (2 oz.)', 'Fajita Veggies'), e('Romaine Lettuce (0.25 oz.)', 'Romaine Lettuce'),
        e('Cotija Cheese (.25 oz.)', 'Cotija Cheese'), e('Pickled Jalapenos (1 oz.)', 'Pickled Jalapenos'),
        e('Pickled Red Onion (0.8 oz)', 'Pickled Red Onion'), e('Chopped Cilantro (.12 oz )', 'Chopped Cilantro'),
        e('Tortilla Strips (0.5 oz.)', 'Tortilla Strips'), e('Chile Crema (1 oz)', 'Chile Crema'),
    ]
    dressing = [e('Citrus Vinaigrette (1.5 oz.) (US)', 'Citrus Vinaigrette'), e('Picante Ranch Dressing (1.5 oz.)', 'Picante Ranch Dressing')]
    breakfast = [
        e('Eggs (6 oz.)', 'Eggs'), e('Seasoned Potatoes (2 oz.)', 'Seasoned Potatoes'),
        e('Bacon (Select Locations) (1 oz.)', 'Bacon, 1 oz'), e('Bacon (Select Locations) (2 oz.)', 'Bacon, 2 oz'),
        e('Chorizo (1.5 oz.)', 'Chorizo, 1.5 oz'), e('Chorizo (3.0 oz.)', 'Chorizo, 3 oz'),
    ]
    burrito_tort = [e('Flour Tortilla (12.5")', 'Flour Tortilla, 12.5 inch', 'g'), e('Flour Tortilla (10")', 'Flour Tortilla, 10 inch', 'g')]
    taco_tort = [e('Flour Tortilla (5.5")', 'Flour Tortilla, 5.5 inch (taco)', 'g'), e('Crispy Taco Shell**', 'Crispy Taco Shell', 'g')]
    chips = e('Tortilla Chips (4 oz.)', 'Tortilla Chips')
    sides = [chips, e('Hand Crafted Guacamole (4 oz.)', 'Hand Crafted Guacamole, 4 oz')] + queso4

    def common(with_sides=True):
        st = [
            {'name': 'Rice', 'max': 1, 'items': rice},
            {'name': 'Beans', 'max': 1, 'items': beans},
            {'name': 'Protein', 'max': 0, 'items': protein},
            {'name': 'Queso', 'max': 0, 'items': queso},
            {'name': 'Salsas', 'max': 0, 'items': salsa},
            {'name': 'Toppings', 'max': 0, 'items': top},
            {'name': 'Dressings', 'max': 0, 'items': dressing},
            {'name': 'Breakfast items (select locations)', 'max': 0, 'items': breakfast},
        ]
        if with_sides:
            st.append({'name': 'Sides', 'max': 0, 'items': sides})
        return st

    k = lambda src, name, serv='auto': it(KD, src, name, serv)
    build = [
        {'name': 'Burrito bowl', 'steps': common()},
        {'name': 'Burrito', 'steps': [{'name': 'Tortilla', 'max': 1, 'items': burrito_tort}] + common()},
        {'name': 'Salad', 'steps': [
            {'name': 'Base', 'max': 0, 'items': [e('Romaine Lettuce for Salad (3.5 oz)', 'Romaine Lettuce for Salad'),
                                                 e('Crunchy Tortilla Shell', 'Crunchy Tortilla Shell', 'g')]}] + common()},
        {'name': 'Nachos', 'steps': [
            {'name': 'Chips', 'max': 1, 'items': [chips]},
            {'name': 'Queso', 'max': 1, 'items': queso4}] + [s for s in common(False) if s['name'] != 'Queso']},
        {'name': "Kid's meal", 'steps': [
            {'name': 'Base', 'max': 0, 'items': [k('Flour Tortilla (5.5")', 'Flour Tortilla, 5.5 inch', 'g'), k('Tortilla Chips (2 oz.)', 'Tortilla Chips')]},
            {'name': 'Rice', 'max': 1, 'items': [k('Cilantro Lime Rice (2 oz.)', 'Cilantro Lime Rice'), k('Seasoned Brown Rice (2 oz.)', 'Seasoned Brown Rice')]},
            {'name': 'Beans', 'max': 1, 'items': [k('Black Beans (2 oz.)', 'Black Beans'), k('Pinto Beans (2 oz.)', 'Pinto Beans')]},
            {'name': 'Protein', 'max': 0, 'items': [k('Grilled Chicken (1.75 oz.)', 'Grilled Chicken'), k('Grilled Steak (1.75 oz.)', 'Grilled Steak'),
                                                    k('Pork Carnitas (2 oz.)', 'Pork Carnitas')]},
            {'name': 'Toppings', 'max': 0, 'items': [k('Shredded Cheese (0.5 oz.)', 'Shredded Cheese'), k('Three Cheese Queso (1 oz.)', 'Three Cheese Queso'),
                                                     k('Sour Cream (1 oz.)', 'Sour Cream'), k('Hand Smashed Guac (1 oz.)', 'Hand Smashed Guac')]},
            {'name': 'Sides', 'max': 0, 'items': [k('Apple Sauce, Natural', 'Apple Sauce, Natural', 'g'),
                                                  k('Side (black beans w/ cheese)', 'Side of Black Beans with Cheese', 'g')]},
        ]},
    ]

    s = lambda src, name: it(S, src, name, 'g')
    fz = lambda name, src: {'n': name, 'v': [var('Regular', FB, src + ' (Reg)', 'floz'), var('Large', FB, src + ' (Lrg)', 'floz')]}
    groups = [
        {'name': 'Signature Eats', 'items': [
            s('Chicken Queso Bowl', 'Chicken Queso Bowl'), s('Chicken Queso Burrito', 'Chicken Queso Burrito'),
            s('Citrus Lime Chicken Salad', 'Citrus Lime Chicken Salad'),
            s('Double Protein Bowl - Chicken', 'Double Protein Bowl, Chicken'), s('Double Protein Bowl - Steak', 'Double Protein Bowl, Steak'),
            s('Fajita Vegan Bowl', 'Fajita Vegan Bowl'),
            s('Impossible™ Taco Salad *select locations only*', 'Impossible Taco Salad (select locations)'),
            s('Keto Bowl - Chicken', 'Keto Bowl, Chicken'), s('Keto Bowl - Steak', 'Keto Bowl, Steak'),
            s('Keto Bowl - Brisket Birria', 'Keto Bowl, Brisket Birria'),
            s('Quesabirria Burrito', 'Quesabirria Burrito'), s('Quesabirria Quesadilla', 'Quesabirria Quesadilla'),
            s('Southwest Steak Burrito', 'Southwest Steak Burrito'),
            s('Street Style Chicken Tacos (3) Flour', 'Street Style Chicken Tacos (3), Flour'),
            s('Street Style Pork Carnitas Tacos (3) Flour', 'Street Style Pork Carnitas Tacos (3), Flour'),
        ]},
        {'name': 'Chips & Dips', 'items': [
            chips,
            {'n': 'Hand Crafted Guacamole', 'v': [var('2 oz', E, 'Hand Crafted Guacamole (2 oz.)'), var('4 oz', E, 'Hand Crafted Guacamole (4 oz.)')]},
            {'n': 'Three Cheese Queso', 'v': [var('2 oz', E, 'Three Cheese Queso (2 oz.)'), var('4 oz', E, 'Three Cheese Queso (4 oz.)')]},
            {'n': 'Queso Diablo', 'v': [var('2 oz', E, 'Queso Diablo (2 oz.)'), var('4 oz', E, 'Queso Diablo (4 oz.)')]},
        ]},
        {'name': 'Tortillas & Shells', 'items': burrito_tort + taco_tort + [e('Crunchy Tortilla Shell', 'Crunchy Tortilla Shell', 'g')]},
        {'name': 'Rice & Beans', 'items': rice + beans},
        {'name': 'Proteins', 'items': protein},
        {'name': 'Salsas', 'items': salsa},
        {'name': 'Toppings & Dressings', 'items': [x for x in top if x['n'] not in ('Hand Crafted Guacamole', 'Chopped Cilantro', 'Romaine Lettuce')] + dressing},
        {'name': 'Breakfast (select locations)', 'items': breakfast[:2] + [
            {'n': 'Bacon', 'v': [var('1 oz', E, 'Bacon (Select Locations) (1 oz.)'), var('2 oz', E, 'Bacon (Select Locations) (2 oz.)')]},
            {'n': 'Chorizo', 'v': [var('1.5 oz', E, 'Chorizo (1.5 oz.)'), var('3 oz', E, 'Chorizo (3.0 oz.)')]}]},
        {'name': "Kid's Menu", 'items': [
            k('Grilled Chicken (1.75 oz.)', "Kid's Grilled Chicken"), k('Grilled Steak (1.75 oz.)', "Kid's Grilled Steak"),
            k('Tortilla Chips (2 oz.)', "Kid's Tortilla Chips"),
            k('Side (black beans w/ cheese)', "Kid's Side of Black Beans with Cheese", 'g'),
            k('Apple Sauce, Natural', 'Apple Sauce, Natural', 'g'),
        ]},
        {'name': 'Desserts', 'items': [
            it(DS, 'Double Chocolate Brownie (US)', 'Double Chocolate Brownie', 'g'),
            it(DS, 'Chocolate Chunk Cookie (US)', 'Chocolate Chunk Cookie', 'g'),
        ]},
        {'name': 'Drinks', 'items': [
            fz('Coca-Cola', 'Coca-Cola'), fz('Diet Coke', 'Diet Coke'), fz('Sprite', 'Sprite'),
            fz('Gold Peak Classic Blend Tea', 'Gold Peak Classic Blend Tea'), fz('Gold Peak Classic Sweet Tea', 'Gold Peak Classic Sweet Tea'),
            it(BB, 'Milk, White lowfat 1% (8 fl. oz.)/ Fed Standards', 'Milk, White Lowfat 1%'),
            it(BB, 'Milk, Chocolate lowfat 1% (8 fl. oz.)/ Fed Standards', 'Milk, Chocolate Lowfat 1%'),
            it(BB, "Minute Maid Kid's Apple Juice Box (6 fl. oz.)", "Minute Maid Kid's Apple Juice Box"),
        ]},
    ]
    out = {
        'id': 'qdoba', 'name': 'Qdoba', 'source': PDF, 'sources': [PDF, PAGE],
        'asOf': '2026-11',
        'asOfNote': 'PDF titled "Nutrition Facts 2026", file name Nutrition_11.3.26 (3 Nov 2026), PDF created 10 Nov 2026',
        'evidence': 'downloaded', 'groups': groups, 'build': build,
    }
    json.dump(out, open(os.path.join(R, 'out', 'qdoba.json'), 'w'), indent=1, ensure_ascii=False)


if __name__ == '__main__':
    main()
