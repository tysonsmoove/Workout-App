"""Build out/burgerking.json from raw/burgerking/nutrition_explorer.json.

The raw file is the CMS data behind Burger King's own Nutrition Explorer page
(https://www.bk.com/nutrition-explorer): its whitelisted menu sections and their items.
Numbers are each item's "nutritionWithModifiers" (the item as served; this is the calorie figure
the Nutrition Explorer page displays). This script holds only the pick list.
"""
import json
import re

R = '/tmp/claude-0/-home-user-Workout-App/703b709c-cc5f-5051-ba32-9593537ae205/scratchpad/rest/'
d = json.load(open(R + 'raw/burgerking/nutrition_explorer.json'))['result']
SRC = {}
for s in d['sections']:
    for o in s['options']:
        SRC[(s['name'], re.sub(r'\s+', ' ', o['name']).strip())] = o


def tidy(n):
    return re.sub(r'\s+', ' ', re.sub(r'[®™©]', '', n)).strip()


def num(x):
    x = float(x)
    return int(x) if x == int(x) else x


def facts(sec, name):
    n = SRC[(sec, name)]['nutritionWithModifiers']
    return {'k': num(n['calories']), 'p': num(n['proteins']), 'c': num(n['carbohydrates']),
            'f': num(n['fat']), 'na': num(n['sodium'])}


def sized(disp, pattern, sizes):
    """One item with variants; source names are pattern.format(size)."""
    return (disp, [(pattern.format(s), s) for s in sizes])


VSML = ['Value', 'Small', 'Medium', 'Large']
SML = ['Small', 'Medium', 'Large']
PICK = [
    ('Flame Grilled Burgers', 'Flame Grilled Burgers', [
        'Whopper', 'Whopper with Cheese', 'Impossible™ Whopper',
        'Double Whopper', 'Triple Whopper®', 'Bacon King',
        'Whopper Jr.®', 'Whopper Jr.® with Cheese', 'Hamburger', 'Cheeseburger', 'Double Cheeseburger',
        'Bacon Cheeseburger', 'Bacon Double Cheeseburger', 'Rodeo Burger',
    ]),
    ('Chicken & Fish', 'Chicken & Fish', [
        'Original Chicken Sandwich', 'Royal Crispy Chicken', 'Spicy Royal Crispy Chicken',
        'Bacon and Swiss Royal Crispy Chicken', 'Chicken Jr.', 'Flame-Grilled Chicken Sandwich',
        'Royal Crispy Wrap', 'Spicy Royal Crispy Wrap',
        'Big Fish',
        ('Chicken Nuggets', [('4 Pc. Chicken Nuggets', '4 pc'), ('6 Pc. Chicken Nuggets', '6 pc'),
                             ('10 Pc. Chicken Nuggets', '10 pc'), ('20 Pc. Chicken Nuggets', '20 pc')]),
        ('Chicken Fries', [('4 Pc. Chicken Fries', '4 pc'), ('8 Pc. Chicken Fries', '8 pc'),
                           ('12 Pc. Chicken Fries', '12 pc')]),
    ]),
    ('Sides', 'Sides', [
        sized('French Fries', '{} French Fries', VSML),
        sized('Onion Rings', '{} Onion Rings', VSML),
        ('Mozzarella Fries', [('4 Pc. Mozzarella Fries', '4 pc'), ('8 Pc. Mozzarella Fries', '8 pc'),
                              ('12 Pc. Mozzarella Fries', '12 pc')]),
        "Mott's® Applesauce",
    ]),
    ('Breakfast', 'Breakfast', [
        "Sausage, Egg, & Cheese Croissan'wich", "Bacon, Egg, & Cheese Croissan'wich",
        "Ham, Egg, & Cheese Croissan'wich", "Egg & Cheese Croissan'wich",
        "Double Sausage, Egg, & Cheese Croissan'wich",
        'Sausage, Egg, & Cheese Biscuit', 'Bacon, Egg, & Cheese Biscuit', 'Sausage Biscuit',
        'Egg-Normous Burrito', 'Breakfast Burrito Jr.', 'Pancake Platter', 'Pancake & Sausage Platter',
        ('French Toast Sticks', [('3 Pc. French Toast Sticks', '3 pc'), ('5 Pc. French Toast Sticks', '5 pc')]),
        sized('Hash Browns', '{} Hash Browns', SML),
    ]),
    ('Drinks & Coffee', 'Drinks & Coffee', [
        sized('Coca-Cola', '{} Coca-Cola', VSML),
        sized('Diet Coke', '{} Diet Coke', VSML),
        sized('Sprite', '{} Sprite', VSML),
        sized('Dr Pepper', '{} Dr Pepper®', VSML),
        sized('Sweetened Iced Tea', '{} Sweetened Iced Tea', VSML),
        sized('Minute Maid Lemonade', '{} Minute Maid® Lemonade', SML),
        sized('Coke Freezee King', '{} Coke® Freezee King', SML),
        sized('Plain Iced Coffee', '{} Plain Iced Coffee', SML),
        'Simply® Orange Juice', 'Fat Free Milk',
    ]),
    ('Sweets', 'Sweets', [
        'Chocolate Shake', 'Vanilla Shake', 'Strawberry Shake', 'Classic Oreo® Shake',
        "HERSHEY'S® Sundae Pie", 'Soft Serve Cone', '2 Chocolate Chip Cookies',
    ]),
]

groups = []
for gname, sec, entries in PICK:
    items = []
    for e in entries:
        if isinstance(e, tuple):
            items.append({'n': e[0], 'v': [dict({'s': lab}, **facts(sec, src)) for src, lab in e[1]]})
        else:
            disp, _, src = e.rpartition(':')
            src = src if disp else e
            items.append(dict({'n': tidy(disp or src)}, **facts(sec, src)))
    groups.append({'name': gname, 'items': items})

upd = max(o['_updatedAt'] for s in d['sections'] for o in s['options'])
out = {
    'id': 'burgerking', 'name': 'Burger King',
    'source': 'https://www.bk.com/nutrition-explorer',
    'sources': ['https://www.bk.com/nutrition-explorer',
                'https://kjfd81ul.apicdn.sanity.io/v2026-04-24/data/query/prod_bk_us'],
    'asOf': upd[:7],
    'asOfNote': 'Latest item update stamp in the Nutrition Explorer data is ' + upd[:10],
    'evidence': 'downloaded',
    'groups': groups,
}
json.dump(out, open(R + 'out/burgerking.json', 'w'), indent=1, ensure_ascii=False)
print('items', sum(len(g['items']) for g in groups))
