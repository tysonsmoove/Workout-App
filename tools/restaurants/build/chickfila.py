#!/usr/bin/env python3
"""Chick-fil-A: read the JSON state embedded in the official nutrition page and write out/chickfila.json.
No nutrition numbers are typed here: the pick list below only names rows of the source."""
import json, os, re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = 'https://www.chick-fil-a.com/nutrition-allergens'
html = open(os.path.join(R, 'raw/chickfila/nutrition-allergens.html'), encoding='utf-8').read()
m = re.search(r'<script id="wp-script-module-data-@wordpress/interactivity" type="application/json">(.*?)</script>', html, re.S)
state = json.loads(m.group(1))['state']['nutrition-allergens-table-store']['tableData']['nutrition']

ROWS = {}   # (menu, title) -> row ; (menu, parent title, sub title) -> row
for g in state:
    for it in g['items']:
        ROWS[(g['menu'], it['title'])] = it
        for s in it['sub_items']:
            ROWS[(g['menu'], it['title'], s['title'])] = s


def clean(t):
    t = re.sub(r'[®™©]', '', t).replace('’', "'")
    return re.sub(r'\s+', ' ', t).strip()


def nums(row):
    f = {x['label']: x['value'] for x in row['fields']}
    out = {}
    sv = str(f['Serving Size']).strip()
    mm = re.match(r'^(\d+(?:\.\d+)?)\s*g$', sv)
    if mm:
        out['serv'] = mm.group(1) + ' g'
    elif sv:
        out['serv'] = sv
    for key, lab in (('k', 'Calories'), ('p', 'Protein (g)'), ('c', 'Carbohydrates (g)'), ('f', 'Fat (g)'), ('na', 'Sodium (mg)')):
        v = f[lab]
        if isinstance(v, bool) or not isinstance(v, (int, float)):
            raise SystemExit('non-numeric %s for %s' % (lab, row['title']))
        out[key] = v
    return out


def one(menu, title, name=None):
    r = ROWS[(menu, title)]
    d = {'n': name or clean(title)}
    d.update(nums(r))
    return d


def var(menu, title, subs, name=None, extra=()):
    """subs: list of (source sub-item title, label). extra: list of (menu, title, label) rows from elsewhere."""
    vs = []
    for st, lab in subs:
        v = {'s': lab}
        v.update(nums(ROWS[(menu, title, st)]))
        vs.append(v)
    for em, et, lab in extra:
        v = {'s': lab}
        v.update(nums(ROWS[(em, et)]))
        vs.append(v)
    return {'n': name or clean(title), 'v': vs}


def sizes(menu, title, labels=('Small', 'Medium', 'Large'), name=None):
    return var(menu, title, [(l + ' ' + title, l) for l in labels], name)


B, E, S, SD, K, T, D, C = 'Breakfast', 'Entrées', 'Salads', 'Sides', "Kid's Meals (nutrition per entrée only)", 'Treats', 'Drinks', 'Coffee'
HB = 'Hash Brown Scramble '
MEATS = [('Nuggets', 'Nuggets'), ('Sausage', 'Sausage'), ('Grilled Filet', 'Grilled Filet'), ('Spicy Chicken', 'Spicy Chicken'), ('Bacon', 'Bacon'), ('No Meat', 'No Meat')]
SAL = [('Nuggets', 'Nuggets'), ('Grilled Nuggets', 'Grilled Nuggets'), ('Chick-fil-A Chick-n-Strips®', 'Chick-n-Strips'),
       ('Grilled Filet (Cold)', 'Grilled Filet (Cold)'), ('Grilled Filet (Warm)', 'Grilled Filet (Warm)'),
       ('Spicy Grilled Filet (Cold)', 'Spicy Grilled Filet (Cold)'), ('No Chicken', 'No Chicken')]
CHEESE = [('American', 'American'), ('Colby Jack', 'Colby Jack'), ('Pepper Jack', 'Pepper Jack'), ('No Cheese', 'No Cheese')]


def burrito_subs():
    out = []
    for src, lab in MEATS:
        t = HB + 'Burrito w/ ' + src
        if (B, HB + 'Burrito', t) not in ROWS:      # the source has a double space in one title
            t = HB + 'Burrito w/  ' + src
        out.append((t, lab))
    return out


groups = [
    ('Breakfast', [
        one(B, 'Chick-fil-A® Chicken Biscuit'),
        one(B, 'Spicy Chicken Biscuit'),
        var(B, 'Chick-fil-A Chick-n-Minis®', [('4 ct Chick-fil-A Chick-n-Minis®', '4 ct'), ('10 ct Chick-fil-A Chick-n-Minis®', '10 ct')]),
        one(B, 'Egg White Grill'),
        one(B, 'Bacon, Egg & Cheese Biscuit'),
        one(B, 'Sausage, Egg & Cheese Biscuit'),
        one(B, 'Chicken, Egg & Cheese Biscuit'),
        one(B, 'Bacon, Egg & Cheese Muffin'),
        one(B, 'Sausage, Egg & Cheese Muffin'),
        one(B, 'Chicken, Egg & Cheese Muffin'),
        var(B, HB + 'Burrito', burrito_subs()),
        var(B, HB + 'Bowl', [(HB + 'Bowl w/ ' + s, l) for s, l in MEATS]),
        sizes(B, 'Hash Browns', ('Small', 'Large')),
    ]),
    ('Entrées', [
        one(E, 'Chick-fil-A® Chicken Sandwich'),
        var(E, 'Chick-fil-A® Deluxe Sandwich', [('Chick-fil-A® Deluxe Sandwich w/ ' + s, l) for s, l in CHEESE]),
        one(E, 'Spicy Chicken Sandwich'),
        var(E, 'Spicy Deluxe Sandwich', [('Spicy Deluxe Sandwich w/ ' + s, l) for s, l in CHEESE]),
        one(E, 'Grilled Chicken Sandwich'),
        var(E, 'Chick-fil-A® Grilled Chicken Club Sandwich', [('Grilled Chicken Club w/ ' + s, l) for s, l in CHEESE]),
        var(E, 'Chick-fil-A® Nuggets', [('%d ct Chick-fil-A® Nuggets' % n, '%d ct' % n) for n in (8, 12, 30)],
            extra=[(K, "5 Ct Nuggets Kid's Meal", "5 ct (Kid's Meal)")]),
        var(E, 'Grilled Nuggets', [('%d ct Grilled Nuggets' % n, '%d ct' % n) for n in (8, 12, 30)],
            extra=[(K, "5 Ct Grilled Nuggets Kid's Meal", "5 ct (Kid's Meal)")]),
        var(E, 'Chick-fil-A Chick-n-Strips®', [('%d ct Chick-fil-A Chick-n-Strips®' % n, '%d ct' % n) for n in (2, 3, 4)]),
        one(E, 'Chick-fil-A Cool Wrap®'),
    ]),
    ('Salads', [
        var(S, 'Cobb Salad', [('Cobb Salad w/ ' + s, l) for s, l in SAL]),
        var(S, 'Spicy Southwest Salad', [('Spicy Southwest Salad w/ ' + s, l) for s, l in SAL]),
        var(S, 'Market Salad', [('Market Salad w/ ' + s, l) for s, l in SAL]),
    ]),
    ('Sides', [
        sizes(SD, 'Chick-fil-A Waffle Potato Fries®'),
        sizes(SD, 'Mac & Cheese', ('Small', 'Medium')),
        sizes(SD, 'Fruit Cup'),
        one(SD, 'Kale Crunch Side'),
        one(SD, 'Side Salad'),
        var(SD, 'Chicken Noodle Soup', [('Cup of Chicken Noodle Soup', 'Cup'), ('Bowl of Chicken Noodle Soup', 'Bowl')]),
        var(SD, 'Berry Parfait', [('Berry Parfait w/ Granola', 'Granola'), ('Berry Parfait w/ Cookie Crumbs', 'Cookie Crumbs')]),
    ]),
    ('Treats', [
        var(T, 'Frosted Lemonade', [('Frosted Lemonade', 'Lemonade'), ('Frosted Lemonade w/ Diet Lemonade', 'Diet Lemonade')]),
        var(C, 'Frosted Coffee', [('Frosted Coffee', 'Original'), ('Vanilla Frosted Coffee', 'Vanilla'), ('Mocha Frosted Coffee', 'Mocha'), ('Caramel Frosted Coffee', 'Caramel')]),
        {'n': 'Milkshake', 'v': [dict({'s': lab}, **nums(ROWS[(T, lab + ' Milkshake')])) for lab in ('Vanilla', 'Chocolate', 'Strawberry', 'Cookies & Cream')]},
        one(T, 'Chick-fil-A® Icedream® Cone'),
        one(T, 'Chick-fil-A® Icedream® Cup'),
        one(T, 'Chocolate Chunk Cookie'),
        one(T, 'Chocolate Fudge Brownie'),
    ]),
    ('Drinks', [
        sizes(D, 'Chick-fil-A® Lemonade'),
        sizes(D, 'Chick-fil-A® Diet Lemonade'),
        sizes(D, 'Freshly-Brewed Sweetened Iced Tea'),
        sizes(D, 'Freshly-Brewed Unsweetened Iced Tea'),
        sizes(D, 'Sunjoy® (1/2 Sweet Tea, 1/2 Lemonade)'),
        sizes(D, 'Coca-Cola®'),
        sizes(D, 'Dr Pepper®'),
        var(C, 'Iced Coffee', [('Iced Coffee', 'Original'), ('Vanilla Iced Coffee', 'Vanilla'), ('Mocha Iced Coffee', 'Mocha'), ('Caramel Iced Coffee', 'Caramel')]),
        var(C, 'Cream Cold Brew', [('Cream Cold Brew', 'Original'), ('Vanilla Cream Cold Brew', 'Vanilla'), ('Mocha Cream Cold Brew', 'Mocha'), ('Caramel Cream Cold Brew', 'Caramel')]),
        one(D, 'Simply Orange®'),
        one(D, '1% Milk'),
        one(D, '1% Chocolate Milk'),
    ]),
    ('Dipping Sauces', [one('Dipping Sauces', t) for t in (
        'Chick-fil-A® Sauce', 'Spicy Chick-fil-A® Sauce', 'Polynesian Sauce', 'Barbeque Sauce', 'Honey Mustard Sauce',
        'Garden Herb Ranch Sauce', 'Zesty Buffalo Sauce', 'Sweet & Spicy Sriracha Sauce')]),
    ('Dressings', [one('Dressings', t) for t in (
        'Avocado Lime Ranch Dressing', 'Creamy Salsa Dressing', 'Garden Herb Ranch Dressing', 'Zesty Apple Cider Vinaigrette Dressing',
        'Light Balsamic Vinaigrette Dressing', 'Light Italian Dressing', 'Fat-Free Honey Mustard Dressing')]),
]

out = {
    'id': 'chickfila',
    'name': 'Chick-fil-A',
    'source': URL,
    'sources': [URL],
    'asOf': '2026-11',
    'asOfNote': 'No date printed on the page; fetched 2026-11-30 (page metadata og:updated_time is 2026-10-08)',
    'evidence': 'downloaded',
    'groups': [{'name': n, 'items': its} for n, its in groups],
}
json.dump(out, open(os.path.join(R, 'out/chickfila.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('wrote', sum(len(i) for _, i in groups), 'items')
