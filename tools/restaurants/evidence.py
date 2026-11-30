"""Independent check of the chain files against their raw sources.
For every item (or variant) the four numbers must appear, as printed numbers, close after some word of the item's
name in the chain's raw source text. This does not prove a row is right; it catches numbers that are in no source."""
import glob
import json
import os
import re
import subprocess
import sys

R = '/tmp/claude-0/-home-user-Workout-App/703b709c-cc5f-5051-ba32-9593537ae205/scratchpad/rest/'


def raw_text(cid):
    out = []
    for p in sorted(glob.glob(R + 'raw/' + cid + '/**/*', recursive=True)):
        if os.path.isdir(p):
            continue
        low = p.lower()
        try:
            if low.endswith('.pdf'):
                out.append(subprocess.run(['pdftotext', '-layout', p, '-'], capture_output=True, timeout=120).stdout.decode('utf8', 'ignore'))
            elif os.path.getsize(p) < 80_000_000:
                out.append(open(p, 'rb').read().decode('utf8', 'ignore'))
        except Exception as e:
            print('  cannot read', p, e)
    t = '\n'.join(out)
    return t


def fmt(n):
    n = float(n)
    forms = set()
    if n == int(n):
        forms.add(str(int(n)))
        forms.add(str(int(n)) + '.0')
    forms.add(repr(n).rstrip('0').rstrip('.'))
    forms.add('%.1f' % n)
    forms.add('%.2f' % n)
    if n == 0.5:
        forms.add('<1')
        forms.add('&lt;1')
    return forms


def has_num(win, n):
    for f in fmt(n):
        if re.search(r'(?<![\d.])' + re.escape(f) + r'(?![\d])', win.replace(',', '')):
            return True
    return False


def check(cid):
    d = json.load(open(R + 'out/' + cid + '.json'))
    t = raw_text(cid)
    low = t.lower()
    rows = []
    for g in d.get('groups', []):
        for it in g['items']:
            for v in (it.get('v') or [it]):
                rows.append((it['n'], v))
    for b in d.get('build', []) or []:
        for st in b['steps']:
            for it in st['items']:
                rows.append((it['n'], it))
    ok = 0
    bad = []
    for name, v in rows:
        words = sorted(set(w for w in re.findall(r"[a-z0-9']+", name.lower()) if len(w) >= 4), key=len, reverse=True)[:3] or re.findall(r"[a-z0-9']+", name.lower())[:1]
        found = False
        for w in words:
            for m in re.finditer(re.escape(w), low):
                win = t[max(0, m.start() - 300): m.start() + 2500]
                if all(has_num(win, v[k]) for k in ('k', 'p', 'c', 'f')):
                    found = True
                    break
            if found:
                break
        if found:
            ok += 1
        else:
            bad.append(name + (' [' + v.get('s', '') + (' / ' + v['m'] if v.get('m') else '') + ']' if 's' in v else '') + ' ' + '/'.join(str(v[k]) for k in ('k', 'p', 'c', 'f')))
    print('%-14s rows %4d  found near the name in raw %4d  (%3d%%)  raw text %.1f MB' % (cid, len(rows), ok, round(100 * ok / max(1, len(rows))), len(t) / 1e6))
    for b in bad[:int(os.environ.get('SHOW', '4'))]:
        print('      not found:', b)
    return len(rows), ok


if __name__ == '__main__':
    ids = sys.argv[1:] or sorted(os.path.basename(p)[:-5] for p in glob.glob(R + 'out/*.json'))
    for c in ids:
        try:
            check(c)
        except Exception as e:
            print(c, 'ERROR', e)
