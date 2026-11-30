"""Parse raw/dunkin/DD_W8_nutrition_guide.tsv (pdftotext -tsv of Dunkin's own PDF) into rows.

Returns a list of dicts: page, section, name, serv, and the nutrient columns as printed.
Column positions are fixed in the PDF: the rotated header "Calories" sits at x=239.81 and
each following column is 37.396 pt to the right.
"""
import os

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TSV = os.path.join(R, 'raw', 'dunkin', 'DD_W8_nutrition_guide.tsv')
COLS = ['Calories', 'Total Fat (g)', 'Saturated Fat (g)', 'Trans Fat (g)', 'Cholesterol (mg)',
        'Sodium (mg)', 'Total Carb (g)', 'Dietary Fiber (g)', 'Total Sugars (g)',
        'Added Sugars (g)', 'Protein (g)']
X0 = 239.81 + 3.15   # centre of the Calories column
STEP = 37.396


def parse():
    pages = {}
    for line in open(TSV, encoding='utf-8'):
        t = line.rstrip('\n').split('\t')
        if len(t) < 12 or t[0] != '5':
            continue
        page, left, top, width, height, text = int(t[1]), float(t[6]), float(t[7]), float(t[8]), float(t[9]), t[11]
        if abs(height - 6.30) > 0.05:      # rotated header words and footnotes have other heights
            continue
        pages.setdefault(page, []).append((top, left, width, text))
    rows = []
    for page in sorted(pages):
        words = sorted(pages[page])
        lines = []
        for top, left, width, text in words:
            if lines and abs(top - lines[-1][0]) < 0.6:
                lines[-1][1].append((left, width, text))
            else:
                lines.append([top, [(left, width, text)]])
        section, prev_y, prev_kind, cur = None, None, None, None
        for top, ws in lines:
            ws.sort()
            name = ' '.join(w[2] for w in ws if w[0] < 172)
            serv = ' '.join(w[2] for w in ws if 172 <= w[0] < 232)
            vals = {}
            for left, width, text in ws:
                if left < 232:
                    continue
                i = round((left + width / 2 - X0) / STEP)
                if 0 <= i < len(COLS):
                    if COLS[i] in vals:
                        raise SystemExit('two values in one cell: page %d y %.1f' % (page, top))
                    vals[COLS[i]] = text
            if 'Calories' in vals:
                cur = {'page': page, 'section': section, 'name': name, 'serv': serv}
                cur.update(vals)
                rows.append(cur)
                prev_kind = 'row'
            elif name and not vals and not serv:
                gap = None if prev_y is None else top - prev_y
                if gap is not None and gap < 9.4 and prev_kind in ('row', 'cont') and cur is not None:
                    cur['name'] = (cur['name'] + ' ' + name).strip()
                    prev_kind = 'cont'
                elif gap is not None and gap < 9.4 and prev_kind == 'head':
                    section = section + ' ' + name
                else:
                    section, cur, prev_kind = name, None, 'head'
            else:
                prev_kind = 'other'
            prev_y = top
    return rows


if __name__ == '__main__':
    for r in parse():
        print('%2d | %s | %s | %s | k=%s f=%s na=%s c=%s p=%s' % (
            r['page'], r['section'], r['name'], r['serv'], r.get('Calories'), r.get('Total Fat (g)'),
            r.get('Sodium (mg)'), r.get('Total Carb (g)'), r.get('Protein (g)')))
