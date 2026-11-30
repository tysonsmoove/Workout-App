#!/usr/bin/env python3
"""Build out/jerseymikes.json from raw/jerseymikes/jm.txt
(pdftotext -layout of Jersey Mike's "Master Menu Label Report" PDF).

All nutrition numbers are read from the raw text by code. This script holds only pick lists:
display names for the numbered subs, group names, and the order of sizes and breads.
"""
import json
import os
import re
import sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(R, 'raw', 'jerseymikes', 'jm.txt')
OUT = os.path.join(R, 'out', 'jerseymikes.json')

PAGE = 'https://www.jerseymikes.com/menu/nutrition'
PDF = ('https://assets.ctfassets.net/lkal9b5unnor/4yCqomJo5gMpiUqaIrrqaD/'
       '65d392fba3b86d012e94644712de9774/Jersey_Mikes_Master_Menu_Label_Report_V2_final.pdf')

HEADER = ['Calories', 'Fat', 'Cal.', 'Total', 'Fat', 'Sat.', 'Fat', 'Trans', 'Fat', 'Chol.', 'Sodium',
          'Carbs', 'Fiber', 'Sugar', 'Protein']
# number row order: calories, fat cal, total fat, sat fat, trans fat, chol, sodium, carbs, fiber, sugar, protein
I_CAL, I_FAT, I_NA, I_CARB, I_PRO = 0, 2, 6, 7, 10

# Page furniture that can sit between a column header and its number row at a page break.
SKIP = ('*Please Note', '2,000 calories', 'Disclaimer:', 'techniques,', 'prepared on', "JERSEY MIKE'S |")

# The PDF identifies cold subs by menu number only. Display names are Jersey Mike's menu names for those
# numbers (names only, no numbers involved); each was checked against the PDF's ingredient statement.
COLD_NAMES = {
    1: 'BLT',
    2: "Jersey Shore's Favorite",
    3: 'Ham and Provolone',
    4: 'The Number Four',
    5: 'The Super Sub',
    6: 'Roast Beef and Provolone',
    7: 'Turkey and Provolone',
    8: 'Club Sub',
    9: 'Club Supreme',
    10: 'Tuna Fish',
    11: 'Stickball Special',
    12: 'Cancro Special',
    13: 'The Original Italian',
    14: 'The Veggie',
}
# Breakfast sandwiches are numbered only; the bracket text is the filling named in the PDF ingredient statement.
BREAKFAST_NAMES = {
    1: 'Pork Roll, Egg & Cheese',
    2: 'Bacon, Egg & Cheese',
    3: 'Sausage, Egg & Cheese',
    4: 'Ham, Egg & Cheese',
    5: 'Roast Beef, Egg & Cheese',
    6: 'Egg & Cheese',
}
SIZES = ['Mini', 'Regular', 'Giant']
BREADS = ['White Sub', 'Wheat Sub', 'Rosemary Parmesan', 'Gluten Free', 'Sub in a Tub',
          'White Wrap', 'Wheat Wrap', 'Spinach Wrap', 'Tomato Basil Wrap']


def num(tok):
    return float(tok) if '.' in tok else int(tok)


def parse():
    lines = open(RAW, encoding='utf-8').read().split('\n')
    recs = []
    for i, line in enumerate(lines):
        if line.split() != HEADER:
            continue
        title = lines[i - 1].strip().replace('’', "'")
        j = i + 1
        while j < len(lines) and (not lines[j].strip() or lines[j].strip().startswith(SKIP)):
            j += 1
        toks = lines[j].split()
        if len(toks) != 11 or not all(re.match(r'^\d+(\.\d+)?$', t) for t in toks):
            raise SystemExit('no number row for "%s" (line %d)' % (title, i + 1))
        recs.append((title, toks))
    return recs


def vals(t):
    return {'k': num(t[I_CAL]), 'p': num(t[I_PRO]), 'c': num(t[I_CARB]), 'f': num(t[I_FAT]), 'na': num(t[I_NA])}


def bread_label(b):
    b = b.strip()
    if b == 'Rosemary Parmesan Bread':
        b = 'Rosemary Parmesan'
    if b not in BREADS:
        raise SystemExit('unknown bread "%s"' % b)
    return b


def main():
    recs = parse()
    cold, hot, hot_names = {}, {}, {}
    breakfast, kids, desserts = [], {}, []
    for title, t in recs:
        title = re.sub(r'\s+Q[1-4] 20\d\d$', '', title)  # stray revision tag printed after one title
        m = re.match(r"^#(\d+) - (Mini|Regular|Giant) Mike's(?: Way)?(?: Cold)?\s*-\s*(.+)$", title)
        if m:
            cold.setdefault(int(m.group(1)), {})[(m.group(2), bread_label(m.group(3)))] = t
            continue
        m = re.match(r'^#(\d+) - Hot (Regular|Giant) - (.+) - (.+)$', title)
        if m:
            n = int(m.group(1))
            hot_names[n] = m.group(3)
            hot.setdefault(n, {})[(m.group(2), bread_label(m.group(4)))] = t
            continue
        m = re.match(r'^#(\d+) Breakfast Sandwich$', title)
        if m:
            breakfast.append((int(m.group(1)), t))
            continue
        m = re.match(r"^#(\d+) - Kid's Menu - (.+)$", title)
        if m:
            kids.setdefault(int(m.group(1)), {})[bread_label(m.group(2))] = t
            continue
        if title.startswith('#'):
            raise SystemExit('unparsed title: ' + title)
        desserts.append((title, t))

    def variants(d):
        v = []
        for s in SIZES:
            for b in BREADS:
                if (s, b) in d:
                    v.append(dict(s=s + ', ' + b, **vals(d[(s, b)])))
        if len(v) != len(d):
            raise SystemExit('variant lost')
        return v

    groups = [
        {'name': 'Cold Subs', 'items': [
            {'n': '#%d %s' % (n, COLD_NAMES[n]), 'v': variants(cold[n])} for n in sorted(cold)]},
        {'name': 'Hot Subs', 'items': [
            {'n': '#%d %s' % (n, hot_names[n]), 'v': variants(hot[n])} for n in sorted(hot)]},
        {'name': 'Breakfast', 'items': [
            dict(n='#%d Breakfast Sandwich (%s)' % (n, BREAKFAST_NAMES[n]), **vals(t)) for n, t in breakfast]},
        {'name': "Kid's Meal", 'items': [
            {'n': '#%d %s' % (n, COLD_NAMES[n]),
             'v': [dict(s=b, **vals(kids[n][b])) for b in BREADS if b in kids[n]]} for n in sorted(kids)]},
        {'name': 'Desserts', 'items': [dict(n=name, **vals(t)) for name, t in desserts]},
    ]

    used = (sum(len(i['v']) for g in groups for i in g['items'] if 'v' in i)
            + sum(1 for g in groups for i in g['items'] if 'v' not in i))
    if used != len(recs):
        raise SystemExit('rows used %d != rows parsed %d' % (used, len(recs)))

    out = {
        'id': 'jerseymikes',
        'name': "Jersey Mike's",
        'source': PDF,
        'sources': [PDF, PAGE],
        'asOf': '2026-11',
        'asOfNote': 'PDF prints no date; fetched November 2026 (PDF file metadata: created 2026-11-05)',
        'evidence': 'downloaded',
        'groups': groups,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print('wrote', OUT, '| rows parsed', len(recs))


if __name__ == '__main__':
    sys.exit(main())
