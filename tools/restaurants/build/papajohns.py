#!/usr/bin/env python3
"""Build out/papajohns.json from raw/papajohns/scraped.md.

scraped.md holds the "Nutritional Information" tables of Papa Johns' own product pages and three
tables of its own Nutrition Guide PDF, verbatim as scraped (evidence: transcribed).
All numbers are read from that file by code. The lists below only choose rows, names and groups.
"""
import json
import os
import re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(R, 'raw', 'papajohns', 'scraped.md')


def cells(line):
    return [c.strip() for c in line.strip().strip('|').split('|')]


def load():
    """-> list of blocks: {'kind': PAGE|PDF, 'url', 'title', 'header': [...], 'rows': [[...]]}"""
    blocks, url, kind, cur = [], None, None, None
    for line in open(SRC, encoding='utf-8'):
        line = line.rstrip('\n')
        m = re.match(r'^## (PAGE|PDF) (https://\S+)$', line)
        if m:
            kind, url, cur = m.group(1), m.group(2), None
            continue
        if url and line.startswith('# '):
            cur = {'kind': kind, 'url': url, 'title': line[2:].strip(), 'header': None, 'rows': []}
            blocks.append(cur)
            continue
        if cur is not None and line.startswith('|'):
            c = cells(line)
            if all(re.match(r'^-+$', x) for x in c):
                continue
            if cur['header'] is None:
                cur['header'] = c
            else:
                cur['rows'].append(c)
    return blocks


def grams(text, what):
    m = re.match(r'^(<?)(\d+(?:\.\d+)?)g$', text)
    if not m:
        raise SystemExit('bad gram value %r in %s' % (text, what))
    if m.group(1):
        return 0.5
    v = float(m.group(2))
    return int(v) if v == int(v) else v


def nums(get, what):
    k = get('Total Calories')
    if not re.match(r'^\d+$', k):
        raise SystemExit('bad calories %r in %s' % (k, what))
    na = re.match(r'^(\d+)mg$', get('Sodium'))
    if not na:
        raise SystemExit('bad sodium in ' + what)
    return {'k': int(k), 'p': grams(get('Protein'), what), 'c': grams(get('Total Carbohydrate'), what),
            'f': grams(get('Total Fat'), what), 'na': int(na.group(1))}


def page_rows(block):
    h = block['header']
    out = []
    for r in block['rows']:
        if len(r) != len(h):
            raise SystemExit('column count mismatch in ' + block['title'])
        d = dict(zip(h, r))
        out.append(d)
    return out


def pdf_rows(block):
    alias = {'Total Cal': 'Total Calories', 'Total Carb': 'Total Carbohydrate'}
    h = [alias.get(x, x) for x in block['header'] if x]
    out = {}
    for r in block['rows']:
        c = [x for x in r if x]
        if len(c) != len(h) + 1:
            raise SystemExit('column count mismatch in PDF table ' + block['title'])
        d = dict(zip(h, c[1:]))
        out[c[0].replace('&amp;', '&')] = d
    return out


PIZZAS = ['Cheese Pizza', 'Pepperoni Pizza', 'Sausage Pizza', 'The Works Pizza', 'The Meats Pizza',
          'Super Hawaiian Pizza', 'BBQ Chicken Bacon Pizza', 'Garden Fresh Pizza']
SIDES_SINGLE = ['Original Breadsticks', 'Garlic Parmesan Breadsticks', 'Garlic Knots']
PAPADIAS = ['Grilled BBQ Chicken & Bacon', 'Italian', 'Meatball Pepperoni', 'Philly Steak']
DESSERTS = ['Chocolate Chip Cookie', 'Double Chocolate Chip Brownie']
EXTRAS = ['Garlic Sauce', 'Ranch Sauce', 'Pizza Sauce', 'Blue Cheese Sauce', 'BBQ Sauce', 'Buffalo Sauce']


def main():
    blocks = {b['title']: b for b in load()}
    urls = []
    for b in blocks.values():
        if b['url'] not in urls:
            urls.append(b['url'])
    groups = []

    items = []
    for title in PIZZAS:
        rows = page_rows(blocks[title])
        labels = [re.sub(r'\s{2,}', ', ', r['Crust Type']) for r in rows]
        v = []
        for r, label in zip(rows, labels):
            if labels.count(label) > 1:      # page lists the same crust twice with different numbers: skip both
                continue
            row = {'s': label, 'serv': r['Serving Size'].lower()}
            row.update(nums(r.get, title + ' / ' + label))
            v.append(row)
        items.append({'n': title, 'v': v})
    groups.append({'name': 'Pizza (per slice, by crust and size)', 'items': items})

    items = []
    for title in SIDES_SINGLE:
        rows = page_rows(blocks[title])
        if len(rows) != 1:
            raise SystemExit('expected one row: ' + title)
        it = {'n': title, 'serv': rows[0]['Serving Size'].lower()}
        it.update(nums(rows[0].get, title))
        items.append(it)
    rows = page_rows(blocks['Cheesesticks'])
    items.append({'n': 'Cheesesticks', 'v': [dict({'s': r['Crust Type'], 'serv': r['Serving Size'].lower()},
                                                  **nums(r.get, 'Cheesesticks')) for r in rows]})
    groups.append({'name': 'Sides', 'items': items})

    items = []
    rows = page_rows(blocks['Honey Chipotle Wings'])
    items.append({'n': 'Honey Chipotle Wings', 'v': [dict({'s': r['Order Size']}, **nums(r.get, 'wings')) for r in rows]})
    rows = page_rows(blocks['Buffalo Boneless Wings'])       # this page prints the piece count under "Serving Size"
    items.append({'n': 'Buffalo Boneless Wings', 'v': [dict({'s': r['Serving Size']}, **nums(r.get, 'boneless')) for r in rows]})
    groups.append({'name': 'Wings', 'items': items})

    pap = pdf_rows(blocks['PAPADIA'])
    groups.append({'name': 'Papadias', 'items': [
        dict({'n': name + ' Papadia', 'serv': pap[name]['Serving Size']}, **nums(pap[name].get, name)) for name in PAPADIAS]})

    des = pdf_rows(blocks['DESSERTS'])
    items = []
    for name in DESSERTS:
        key = [k for k in des if k.startswith(name + ' ')]
        if len(key) != 1:
            raise SystemExit('dessert not found: ' + name)
        it = {'n': name, 'serv': key[0][len(name):].strip()}
        it.update(nums(des[key[0]].get, name))
        items.append(it)
    groups.append({'name': 'Desserts', 'items': items})

    ex = pdf_rows(blocks['EXTRAS'])
    groups.append({'name': 'Dipping Sauces', 'items': [
        dict({'n': name, 'serv': ex[name]['Serving Size']}, **nums(ex[name].get, name)) for name in EXTRAS]})

    out = {
        'id': 'papajohns', 'name': 'Papa Johns',
        'source': 'https://www.papajohns.com/order/menu/pizza/cheese-pizza',
        'sources': urls,
        'asOf': '2026-11',
        'asOfNote': 'Product pages are undated; fetched November 2026. Papadias, desserts, sauces from the PDF guide (footer code 220317)',
        'evidence': 'transcribed',
        'groups': groups,
    }
    with open(os.path.join(R, 'out', 'papajohns.json'), 'w') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print('items', sum(len(g['items']) for g in groups))


if __name__ == '__main__':
    main()
