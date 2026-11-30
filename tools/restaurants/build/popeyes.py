#!/usr/bin/env python3
"""Popeyes: parse the official "Popeyes USA Nutrition Guide" PDF (pdftotext -layout) into out/popeyes.json.
Column order in the PDF (headers are rotated; order read from their horizontal positions in the layout text):
name | Portion Size | Calories | Calories from Fat | Total fat | Saturated Fat | Trans Fat | Cholesterol | Sodium | Total Carb | Dietary Fiber | Total Sugar | Protein
No nutrition numbers are typed here."""
import json, os, re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = 'https://www.popeyes.com/nutritional-information'
PDF = 'https://plk-use1-prod.sites.rbictg.com/nutrition/PLK_Nutrition.pdf'
txt = open(os.path.join(R, 'raw/popeyes/PLK_Nutrition.txt'), encoding='utf-8').read()
assert 'Popeyes Nutrition Guide November 2026' in txt

NUM = re.compile(r'^(\d+(\.\d+)?|<\s*1)$')
ROWS = {}   # (NAME, portion) -> numbers
for line in txt.splitlines():
    t = line.split()
    if len(t) < 13 or not all(NUM.match(x) for x in t[-11:]):
        continue
    head, v = t[:-11], t[-11:]
    if head[-1] == 'Pieces':
        portion, name = ' '.join(head[-2:]), ' '.join(head[:-2])
    else:
        portion, name = head[-1], ' '.join(head[:-1])
    name = re.sub(r'[®™]', '', name)

    def n(x, grams=True):
        if x.startswith('<'):
            return 0.5
        return float(x) if '.' in x else int(x)
    key = (name, portion)
    if key in ROWS:
        raise SystemExit('duplicate row %r' % (key,))
    ROWS[key] = {'k': n(v[0]), 'p': n(v[10]), 'c': n(v[7]), 'f': n(v[2]), 'na': n(v[6])}

SERV = {'Reg': 'Regular', 'Lg': 'Large'}


def one(src, name, portion='1', serv=None):
    d = {'n': name}
    if serv:
        d['serv'] = serv
    d.update(ROWS[(src, portion)])
    return d


def var(name, specs):
    """specs: list of (source name, portion, label, serv)"""
    vs = []
    for src, portion, label, serv in specs:
        v = {'s': label}
        if serv:
            v['serv'] = serv
        v.update(ROWS[(src, portion)])
        vs.append(v)
    return {'n': name, 'v': vs}


def side(src, name):
    return var(name, [(src, 'Reg', 'Regular', None), (src, 'Lg', 'Large', None)])


def bev(src, name):
    return one(src, name, 'Reg', 'Regular')


groups = [
    ('Signature Chicken', [
        var('Signature Chicken - Classic or Spicy', [('LEG (EACH)', '1', 'Leg', '1 piece'), ('THIGH (EACH)', '1', 'Thigh', '1 piece'),
                                                     ('BREAST (EACH)', '1', 'Breast', '1 piece'), ('WING (EACH)', '1', 'Wing', '1 piece')]),
    ]),
    ('Tenders', [
        var('Tenders - Classic or Spicy', [('TENDERS - CLASSIC OR SPICY', '3 Pieces', '3 Pieces', None), ('TENDERS - CLASSIC OR SPICY', '5 Pieces', '5 Pieces', None)]),
        var('Tenders - Blackened', [('TENDERS - BLACKENED', '3 Pieces', '3 Pieces', None), ('TENDERS - BLACKENED', '5 Pieces', '5 Pieces', None)]),
    ]),
    ('Wings', [
        one('CLASSIC BONE-IN WINGS', 'Classic Bone-In Wings', '6 Pieces', '6 Pieces'),
        one('GHOST PEPPER BONE-IN WINGS', 'Ghost Pepper Bone-In Wings', '6 Pieces', '6 Pieces'),
        one('HONEY BBQ BONE-IN WINGS', 'Honey BBQ Bone-In Wings', '6 Pieces', '6 Pieces'),
        one('SWEET & SPICY BONE-IN WINGS', 'Sweet & Spicy Bone-In Wings', '6 Pieces', '6 Pieces'),
    ]),
    ('Seafood', [one('BUTTERFLY SHRIMP', 'Butterfly Shrimp', '8 Pieces', '8 Pieces')]),
    ('Sandwiches', [
        one('CHICKEN SANDWICH-CLASSIC', 'Chicken Sandwich - Classic', serv='1 sandwich'),
        one('CHICKEN SANDWICH-SPICY', 'Chicken Sandwich - Spicy', serv='1 sandwich'),
        one('HONEY CHICKEN BISCUIT', 'Honey Chicken Biscuit'),
    ]),
    ('Wraps', [
        one('CLASSIC TENDER WRAP', 'Classic Tender Wrap', serv='1 wrap'),
        one('SPICY TENDER WRAP', 'Spicy Tender Wrap', serv='1 wrap'),
        one('CLASSIC TENDER BLACKENED RANCH WRAP', 'Classic Tender Blackened Ranch Wrap', serv='1 wrap'),
    ]),
    ('Signature Sides', [
        one('BISCUIT', 'Biscuit', serv='1 biscuit'),
        side('CAJUN FRIES', 'Cajun Fries'),
        side('HOMESTYLE MAC & CHEESE', 'Homestyle Mac & Cheese'),
        side('MASHED POTATOES WITH CAJUN GRAVY', 'Mashed Potatoes with Cajun Gravy'),
        side('RED BEANS & RICE', 'Red Beans & Rice'),
        side('COLESLAW', 'Coleslaw'),
        side('CAJUN RICE', 'Cajun Rice'),
        one('CAJUN GRAVY', 'Cajun Gravy', 'Reg', 'Regular'),
        one('JALAPEÑO', 'Jalapeño'),
    ]),
    ('Signature Dipping Sauces', [
        one('BAYOU BUFFALO', 'Bayou Buffalo'), one('BOLDBQ', 'BoldBQ'), one('BLACKENED RANCH', 'Blackened Ranch'),
        one('BUTTERMILK RANCH', 'Buttermilk Ranch'), one('MARDI GRAS MUSTARD', 'Mardi Gras Mustard'), one('SWEET HEAT', 'Sweet Heat'),
        one('WILD HONEY MUSTARD', 'Wild Honey Mustard'), one('COCKTAIL SAUCE', 'Cocktail Sauce'),
    ]),
    ('Breakfast', [
        one('CHICKEN BISCUIT', 'Chicken Biscuit'), one('SAUSAGE BISCUIT', 'Sausage Biscuit'), one('EGG BISCUIT', 'Egg Biscuit'),
        one('EGG & SAUSAGE BISCUIT', 'Egg & Sausage Biscuit'), one('BACON BISCUIT', 'Bacon Biscuit'),
        one('SAUSAGE & GRAVY BISCUIT', 'Sausage & Gravy Biscuit'), one('HASH ROUNDS', 'Hash Rounds'), one('ORANGE JUICE', 'Orange Juice'),
    ]),
    ('Beverages', [
        bev('COKE', 'Coke'), bev('DIET COKE', 'Diet Coke'), bev('SPRITE', 'Sprite'), bev('FANTA STRAWBERRY', 'Fanta Strawberry'),
        bev('FANTA ORANGE', 'Fanta Orange'), bev('DR PEPPER', 'Dr Pepper'), bev('PEPSI', 'Pepsi'), bev('DIET PEPSI', 'Diet Pepsi'),
        bev('MOUNTAIN DEW', 'Mountain Dew'), bev('MINUTE MAID LEMONADE', 'Minute Maid Lemonade'), bev('SWEET TEA', 'Sweet Tea'),
        bev('UNSWEETENED TEA', 'Unsweetened Tea'), bev('CHILLED PREMIUM LEMONADE', 'Chilled Premium Lemonade'),
        bev('FROZEN PREMIUM LEMONADE', 'Frozen Premium Lemonade'),
    ]),
    ('Desserts', [one('CINNAMON APPLE PIE', 'Cinnamon Apple Pie', serv='1 pie'), one('STRAWBERRY & CREAM CHEESE PIE', 'Strawberry & Cream Cheese Pie', serv='1 pie')]),
    ('Kids Meals', [one('TENDER - CLASSIC', 'Tender - Classic', serv='1 piece'), one('LEG - CLASSIC', 'Leg - Classic', serv='1 piece')]),
]

out = {
    'id': 'popeyes',
    'name': 'Popeyes',
    'source': PAGE,
    'sources': [PAGE, PDF],
    'asOf': '2026-11',
    'asOfNote': 'PDF is titled "Popeyes USA Nutrition Guide November 2026" and says "current as of November 2026"',
    'evidence': 'downloaded',
    'groups': [{'name': n, 'items': its} for n, its in groups],
}
json.dump(out, open(os.path.join(R, 'out/popeyes.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
used = sum(len(i) for _, i in groups)
print('parsed rows', len(ROWS), '| wrote', used, 'items')
