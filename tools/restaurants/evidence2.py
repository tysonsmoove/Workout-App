"""Second check for chains whose sources are tables or JSON where the name is far from the numbers: the four numbers
of each row must appear together, within a short span, somewhere in the chain's raw source."""
import json, re, sys
sys.path.insert(0, '/tmp/claude-0/-home-user-Workout-App/703b709c-cc5f-5051-ba32-9593537ae205/scratchpad/rest')
from evidence import raw_text, fmt, R
def near(t, v, span):
    pats = {k: [re.compile(r'(?<![\d.])' + re.escape(f) + r'(?![\d])') for f in fmt(v[k])] for k in ('k', 'p', 'c', 'f')}
    for p in pats['k']:
        for m in p.finditer(t):
            win = t[max(0, m.start() - span): m.start() + span]
            if all(any(q.search(win) for q in pats[k]) for k in ('p', 'c', 'f')):
                return True
    return False
for cid in sys.argv[1:]:
    d = json.load(open(R + 'out/' + cid + '.json')); t = raw_text(cid).replace(',', ''); rows = []
    for g in d.get('groups', []):
        for it in g['items']:
            for v in (it.get('v') or [it]): rows.append((it['n'], v))
    for b in d.get('build', []) or []:
        for st in b['steps']:
            for it in st['items']: rows.append((it['n'], it))
    span = 12000 if cid in ('wendys', 'starbucks') else 500
    bad = [n + ' ' + str([v[k] for k in 'kpcf']) for n, v in rows if not near(t, v, span)]
    print(cid, 'rows', len(rows), 'four numbers found together in raw:', len(rows) - len(bad), 'missing:', bad[:4])
