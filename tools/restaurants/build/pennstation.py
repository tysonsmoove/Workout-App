#!/usr/bin/env python3
"""Build out/pennstation.json from raw/pennstation/menu_nutrition.html
(https://www.penn-station.com/menu_nutrition.php, downloaded with curl).

Numbers are read from the page's HTML tables by code. This script holds only pick lists:
which tab becomes which builder, step names and order, and how the "Other" table is grouped.
"""
import html
import json
import os
import re
import sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(R, 'raw', 'pennstation', 'menu_nutrition.html')
OUT = os.path.join(R, 'out', 'pennstation.json')
URL = 'https://www.penn-station.com/menu_nutrition.php'

COLS = ['Portion', 'Calories', 'Calories from Fat', 'Saturated Fat (g)', 'Total Fat (g)', 'Sodium (mg)',
        'Cholesterol (mg)', 'Carbs (g)', 'Sugar (g)', 'Dietary Fiber (g)', 'Protein (g)', 'Trans Fat (g)']
# tab id -> (builder name, ounces of meat the page states for that size)
TABS = [('45', 'Sub, Snack', '1.0'), ('52', 'Sub, Small', '2.5'), ('33', 'Sub, Regular', '4.0'),
        ('34', 'Sub, Large', '5.5'), ('50', 'Wrap', '4.0'), ('51', 'Salad', '4.0')]
MEAT_TAB, OTHER_TAB = '37', '38'
# table title prefix -> (step name, max)
STEPS = [('Bread', 'Bread', 1), ('Multi-Grain Bread', 'Bread', 1), ('Wrap', 'Wrap', 1), ('Cheeses', 'Cheese', 0),
         ('Veggies', 'Veggies', 0), ('Condiments', 'Condiments', 0), ('Butter Flavored Oil', 'Butter Flavored Oil', 0)]
STEP_ORDER = ['Bread', 'Wrap', 'Meat', 'Cheese', 'Veggies', 'Condiments', 'Butter Flavored Oil']
OTHER_GROUPS = [('Sides', ['Fries', 'Bacon Cheese Sauce (where available)']), ('Desserts', ['Cookie']),
                ('Drinks', ['Lemonade', 'Sweet Tea'])]


def txt(x):
    return html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', x))).replace('®', '').strip()


def num(s):
    return float(s) if '.' in s else int(s)


def tables(seg):
    """Yield (title, [(name, portion, values dict)]) for each nutrition table in a tab."""
    for t in re.findall(r'(?s)<table class="table table-bordered.*?</table>', seg):
        rows = [[txt(c) for c in re.findall(r'(?s)<t[dh].*?</t[dh]>', r)] for r in re.findall(r'(?s)<tr.*?</tr>', t)]
        head = rows[0]
        if head[1:] != COLS:
            raise SystemExit('unexpected columns: %r' % head)
        out = []
        for r in rows[1:]:
            if len(r) != 13 or not r[2]:
                continue  # spacer rows and footnotes
            v = dict(zip(COLS, r[1:]))
            if not all(re.match(r'^\d*\.?\d+$', v[c]) for c in COLS[1:]):
                raise SystemExit('bad number row: %r' % r)
            item = {'serv': re.sub(r'(\d)oz', r'\1 oz', v['Portion']),
                    'k': num(v['Calories']), 'p': num(v['Protein (g)']), 'c': num(v['Carbs (g)']),
                    'f': num(v['Total Fat (g)']), 'na': num(v['Sodium (mg)'])}
            out.append((r[0].rstrip('*'), item))
        yield head[0], out


def main():
    s = open(RAW, encoding='utf-8', errors='replace').read()

    def tab(i):
        a = s.index('id="snav-content%s"' % i)
        b = s.find('id="snav-content', a + 20)
        return s[a:b if b > 0 else len(s)]

    meats = [dict(n=n, **it) for title, rows in tables(tab(MEAT_TAB)) for n, it in rows]
    build = []
    for tid, bname, oz in TABS:
        seg = tab(tid)
        if ('contains %s ounces of meat' % oz) not in txt(tab(MEAT_TAB)) and bname.startswith('Sub'):
            raise SystemExit('meat ounces text not found for ' + bname)
        steps = {'Meat': {'name': 'Meat (numbers are per 1 oz; this size has %s oz of meat)' % oz, 'max': 0,
                          'items': [dict(m) for m in meats]}}
        for title, rows in tables(seg):
            base = re.sub(r'\s*\((Snack|Small|Regular|Large|Wrap|Salad)\)$', '', title)
            hit = [(sn, mx) for pre, sn, mx in STEPS if pre == base]
            if not hit:
                raise SystemExit('unknown table "%s" in %s' % (title, bname))
            sn, mx = hit[0]
            st = steps.setdefault(sn, {'name': sn, 'max': mx, 'items': []})
            for n, it in rows:
                if sn == 'Bread':
                    n = 'Multi-Grain Bread' if base.startswith('Multi') else 'White Bread'
                    if base == 'Bread':
                        n = 'Bread'
                elif sn == 'Wrap':
                    n = 'Wrap'
                st['items'].append(dict(n=n, **it))
        build.append({'name': bname, 'steps': [steps[k] for k in STEP_ORDER if k in steps]})

    other = [(n, it) for title, rows in tables(tab(OTHER_TAB)) for n, it in rows]
    groups, used = [], 0
    for gname, names in OTHER_GROUPS:
        items = []
        for want in names:
            exact = [it for n, it in other if n == want]
            sized = [(re.match(r'^%s \((.+)\)$' % re.escape(want), n), it) for n, it in other]
            sized = [(m.group(1), it) for m, it in sized if m]
            if exact:
                items.append(dict(n=want.replace(' (where available)', ''), **exact[0]))
                used += 1
            elif sized:
                items.append({'n': want, 'v': [dict(s=sz, **it) for sz, it in sized]})
                used += len(sized)
            else:
                raise SystemExit('not found: ' + want)
        groups.append({'name': gname, 'items': items})
    if used != len(other):
        raise SystemExit('other rows used %d of %d' % (used, len(other)))

    out = {
        'id': 'pennstation',
        'name': 'Penn Station East Coast Subs',
        'source': URL,
        'sources': [URL],
        'asOf': '2026-11',
        'asOfNote': 'page prints no date; fetched November 2026',
        'evidence': 'downloaded',
        'groups': groups,
        'build': build,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print('wrote', OUT)


if __name__ == '__main__':
    sys.exit(main())
