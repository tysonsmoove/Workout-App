"""Build out/wendys.json from raw/wendys/.

Numbers come only from raw/wendys/nutrition/<externalId>.json (the JSON Wendy's own item pages load
for their Nutrition tab). Item names and sizes come from raw/wendys/item/*.html (official item pages).
This script holds only the pick list: which items, display names, groups.
"""
import json
import re

R = '/tmp/claude-0/-home-user-Workout-App/703b709c-cc5f-5051-ba32-9593537ae205/scratchpad/rest/'
RAW = R + 'raw/wendys/'


def rsc(path):
    t = open(path, encoding='utf-8').read()
    parts = re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)</script>', t, flags=re.S)
    return ''.join(json.loads('"' + p + '"') for p in parts)


def page(cs):
    s = rsc(RAW + 'item/' + cs.replace('/', '__') + '.html')
    m = re.search(r'"product":\{"id":"(\d+)","type":"(\w+)","name":"([^"]*)".*?"availableVariants":"\$Q([0-9a-f]+)"', s)
    ref = m.group(4)
    i = s.find('\n' + ref + ':')
    j = s.find('\n', i + 1)
    arr = json.loads(s[i + len(ref) + 2:j])
    return m.group(3), [v for _, v in arr]


def tidy(name):
    name = re.sub(r'[®™©]', '', name)
    return re.sub(r'\s+', ' ', name).strip()


def num(x):
    x = float(x)
    return int(x) if x == int(x) else x


def facts(ext):
    d = json.load(open(RAW + 'nutrition/' + ext + '.json'))
    assert d['serviceStatus'] == 'SUCCESS', ext
    d = d['data']
    return {'k': num(d['calories']), 'p': num(d['protein']), 'c': num(d['carbohydrates']),
            'f': num(d['totalFat']), 'na': num(d['sodium'])}


# (slug) -> plain item, name from the page
# (slug, 'Display name') -> plain item with a chosen display name
# ('Display name', [(slug, 'label'), ...]) -> one item whose variants are separate pages (piece counts)
# sized pages (several variants on one page) become variants automatically
SALAD = '1 salad with its default dressing packet'
PICK = [
    ('Hamburgers', [
        'hamburgers/daves-single', 'hamburgers/daves-double', 'hamburgers/daves-triple',
        'hamburgers/baconator', 'hamburgers/son-of-baconator', 'hamburgers/big-bacon-classic',
        'hamburgers/jr-hamburger', 'hamburgers/jr-cheeseburger',
        'hamburgers/jr-bacon-cheeseburger', 'hamburgers/double-stack-tm', 'hamburgers/bacon-double-stack-tm',
    ]),
    ('Chicken, Nuggets & More', [
        'chicken-nuggets-more/classic-chicken-sandwich', 'chicken-nuggets-more/spicy-chicken-sandwich',
        'chicken-nuggets-more/crispy-chicken-sandwich', 'chicken-nuggets-more/crispy-chicken-blt',
        ('chicken-nuggets-more/asiago-ranch-club-sandwich-classic', 'Asiago Ranch Club Sandwich, Classic'),
        'chicken-nuggets-more/grilled-chicken-wrap',
        ('Chicken Nuggets', [('chicken-nuggets-more/4-pc-chicken-nuggets', '4 pc'),
                             ('chicken-nuggets-more/6-pc-chicken-nuggets', '6 pc'),
                             ('chicken-nuggets-more/10-pc-chicken-nuggets', '10 pc')]),
        ('Spicy Chicken Nuggets', [('chicken-nuggets-more/4-pc-spicy-chicken-nuggets', '4 pc'),
                                   ('chicken-nuggets-more/6-pc-spicy-chicken-nuggets', '6 pc'),
                                   ('chicken-nuggets-more/10-pc-spicy-chicken-nuggets', '10 pc')]),
        ('Tenders', [('tenders/3-pc-tenders', '3 pc'), ('tenders/4-pc-tenders', '4 pc')]),
    ]),
    ('Fresh-Made Salads', [
        'fresh-made-salads/apple-pecan-salad', 'fresh-made-salads/cobb-salad',
        'fresh-made-salads/parmesan-caesar-salad', 'fresh-made-salads/taco-salad',
    ]),
    ('Fries & Sides', [
        'fries-sides/french-fries', 'fries-sides/baconator-fries',
        'fries-sides/chili-cheese-fries', 'fries-sides/chili',
        'fries-sides/plain-baked-potato', 'fries-sides/sour-cream-and-chive-baked-potato',
        'fries-sides/cheese-baked-potato', 'fries-sides/bacon-cheese-baked-potato',
        'fries-sides/chili-cheese-baked-potato', 'fries-sides/apple-bites',
    ]),
    ('Breakfast', [
        'classics/breakfast-baconator',
        ('Homestyle French Toast Sticks', [('classics/homestyle-french-toast-sticks-4-pc', '4 pc'),
                                           ('classics/homestyle-french-toast-sticks-6-pc', '6 pc')]),
        'biscuits/bacon-egg-cheese-biscuit', 'biscuits/sausage-egg-cheese-biscuit',
        'biscuits/egg-cheese-biscuit', 'biscuits/sausage-biscuit', 'biscuits/honey-buddy-chicken-biscuit',
        'biscuits/honey-butter-biscuit',
        'croissants/bacon-egg-swiss-croissant', 'croissants/sausage-egg-swiss-croissant',
        'croissants/maple-bacon-chicken-croissant',
        'breakfast-burrito/breakfast-burrito-bacon', 'breakfast-burrito/breakfast-burrito-sausage',
        'sides-and-sweets/seasoned-potatoes',
    ]),
    ('Frosty', [
        ('frosty/classic-chocolate-frosty', 'Classic Chocolate Frosty'),
        'frosty/vanilla-frosty',
    ]),
    ('Bakery', ['bakery/chocolate-chunk-cookie']),
    ('Beverages', [
        'beverages/coca-cola', 'beverages/diet-coke', 'beverages/sprite', 'beverages/dr-pepper',
        'beverages/all-natural-lemonade', 'beverages/simply-orange-juice',
        'beverages/regular-hot-coffee',
        'coffee/cold-brew', 'coffee/vanilla-cold-brew-with-cream',
    ]),
]


def build_item(entry, group):
    if isinstance(entry, tuple) and isinstance(entry[1], list):
        vs = []
        for cs, label in entry[1]:
            _, variants = page(cs)
            assert len(variants) == 1, cs
            v = {'s': label}
            v.update(facts(variants[0]['externalId']))
            vs.append(v)
        return {'n': entry[0], 'v': vs}
    cs, disp = (entry, None) if isinstance(entry, str) else entry
    name, variants = page(cs)
    it = {'n': disp or tidy(name)}
    if len(variants) == 1:
        if group == 'Fresh-Made Salads':
            it['serv'] = SALAD
        it.update(facts(variants[0]['externalId']))
    else:
        it['v'] = []
        for v in variants:
            x = {'s': tidy(v['shortName'])}
            x.update(facts(v['externalId']))
            it['v'].append(x)
    return it


def main():
    groups = [{'name': g, 'items': [build_item(e, g) for e in items]} for g, items in PICK]
    out = {
        'id': 'wendys',
        'name': "Wendy's",
        'source': 'https://order.wendys.com/us/en/national/menu',
        'sources': [
            'https://order.wendys.com/us/en/national/menu',
            'https://api.app.prd.wendys.digital/web-client-gateway/NutritionServices/rest/nutritionalData',
        ],
        'asOf': '2026-11',
        'asOfNote': 'Undated live menu data; fetched November 2026',
        'evidence': 'downloaded',
        'groups': groups,
    }
    json.dump(out, open(R + 'out/wendys.json', 'w'), indent=1, ensure_ascii=False)
    print('items', sum(len(g['items']) for g in groups))


if __name__ == '__main__':
    main()
