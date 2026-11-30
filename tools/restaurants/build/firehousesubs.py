#!/usr/bin/env python3
"""Build out/firehousesubs.json from raw/firehousesubs/sanity_menu.json (Firehouse Subs' own menu CMS data).

Numbers are copied by code from each item's `nutrition` object. This script holds only pick lists
(which menu sections to keep, group names, which items to skip).
"""
import json
import os
import re
import sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(R, 'raw', 'firehousesubs', 'sanity_menu.json')
OUT = os.path.join(R, 'out', 'firehousesubs.json')

SUB_SECTIONS = ['Station Classics', 'Hot Specialty Subs', 'Build Your Own Sub', 'Cold Subs']
SIZES = ['Small', 'Medium', 'Large']
# Rows left out because the source data is visibly inconsistent (not corrected, just not shipped). See the report.
SKIP_ITEMS = {
    'Pepperoni Pizza Meatball Sub',   # protein/carbs/fat/sodium identical to Firehouse Meatball, calories differ
    'Roast Beef',                     # Medium lists 1 g protein (Small 21 g, Large 62 g)
    "Smokin' Honey Steak Melt",       # every number identical to Smokin' Honey Chicken Melt
    "Smokin' Honey Chicken Melt",
    'Club on a Sub',                  # every number identical to Firehouse Captain's Club (same sub, old name)
}
SKIP_VARIANTS = {('Italian', 'Large')}  # protein/carbs/fat/sodium identical to Large Hook & Ladder, calories differ
SKIP_SIDES = {'Chips', 'Dessert Bundle', 'Pecan Pie Bar'}  # packaged chips, multi-packs, seasonal item


def tidy(name):
    name = re.sub('[®™©]', '', name).replace('’', "'").replace('‘', "'")
    return re.sub(r'\s+', ' ', name).strip()


def vals(nu):
    """Return the five numbers, or None when the source lacks protein, carbs or fat."""
    if not nu:
        return None
    keys = (('k', 'calories'), ('p', 'proteins'), ('c', 'carbohydrates'), ('f', 'fat'))
    if any(nu.get(src) is None for _, src in keys):
        return None
    d = {dst: nu[src] for dst, src in keys}
    if nu.get('sodium') is not None:
        d['na'] = nu['sodium']
    return d


def main():
    menu = json.load(open(RAW, encoding='utf-8'))['result']
    sections = {s['name']: s for s in menu['sections']}
    groups, skipped = [], []

    for sec in SUB_SECTIONS:
        items, seen = [], set()
        for pk in sections[sec]['options']:
            name = tidy(pk['name'])
            if name in seen or name in SKIP_ITEMS:  # the menu lists a few pickers twice
                continue
            seen.add(name)
            labels = {}
            for a in pk.get('aspects') or []:
                for o in a.get('opts') or []:
                    labels[(a['_id'], o['identifier'])] = o['name']
            v = {}
            for op in pk.get('options') or []:
                it = op.get('item') or {}
                if it.get('_type') != 'item':  # combos (sub + drink + side) are skipped
                    continue
                lab = [labels.get((m['aspect'], m['value'])) for m in op.get('map') or []]
                size = [x for x in lab if x in SIZES]
                if len(size) != 1:
                    raise SystemExit('no size for %s / %s' % (name, it.get('name')))
                if (name, size[0]) in SKIP_VARIANTS:
                    continue
                nv = vals(it.get('nutrition'))
                if nv is None:
                    skipped.append('%s (%s)' % (name, size[0]))
                    continue
                v[size[0]] = nv
            if v:
                items.append({'n': name, 'v': [dict(s=s, **v[s]) for s in SIZES if s in v]})
        groups.append({'name': sec, 'items': items})

    sal = []
    for it in sections['Salads']['options']:
        nv = vals(it.get('nutrition'))
        if nv is None:
            skipped.append(tidy(it['name']))
            continue
        sal.append(dict(n=tidy(it['name']), **nv))
    groups.append({'name': 'Salads', 'items': sal})

    sides = []
    for o in sections['Sides and Desserts']['options']:
        name = tidy(o['name'])
        if name in SKIP_SIDES:
            continue
        if o['_type'] == 'item':
            nv = vals(o.get('nutrition'))
            if nv is None:
                skipped.append(name)
            else:
                sides.append(dict(n=name, **nv))
            continue
        for op in o.get('options') or []:
            it = op.get('item') or {}
            nv = vals(it.get('nutrition'))
            if nv is None:
                skipped.append(tidy(it.get('name') or name))
            else:
                sides.append(dict(n=tidy(it['name']), **nv))
    groups.append({'name': 'Sides and Desserts', 'items': sides})

    out = {
        'id': 'firehousesubs',
        'name': 'Firehouse Subs',
        'source': 'https://www.firehousesubs.com/menu',
        'sources': ['https://www.firehousesubs.com/menu', 'https://www.firehousesubs.com/nutrition',
                    'https://czqk28jt.apicdn.sanity.io/v2021-03-25/data/query/prod_fhs_us'],
        'asOf': menu['_updatedAt'][:7],
        'asOfNote': 'menu document in the site CMS last updated ' + menu['_updatedAt'][:10] + '; fetched 2026-11-30',
        'evidence': 'downloaded',
        'groups': groups,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print('wrote', OUT)
    print('skipped (source has calories only or no nutrition):', '; '.join(skipped))


if __name__ == '__main__':
    sys.exit(main())
