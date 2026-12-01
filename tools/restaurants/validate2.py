import json
import re
import sys

R = '/tmp/claude-0/-home-user-Workout-App/703b709c-cc5f-5051-ba32-9593537ae205/scratchpad/rest/'
THIRD = ['fastfoodnutrition', 'nutritionix', 'fatsecret', 'myfitnesspal', 'calorieking', 'menuwithprice', 'wikipedia', 'eatthismuch', 'nutritionvalue', 'fastfoodcalories', 'carbmanager']


def nums(x, where, errs, warns):
    for k in ('k', 'p', 'c', 'f'):
        if not isinstance(x.get(k), (int, float)) or isinstance(x.get(k), bool) or x[k] < 0:
            errs.append(where + ': missing or bad "' + k + '"')
            return
    if 'na' in x and (not isinstance(x['na'], (int, float)) or x['na'] < 0):
        errs.append(where + ': bad "na"')
    for k in x:
        if k not in ('n', 's', 'm', 'serv', 'k', 'p', 'c', 'f', 'na', 'ing', 'ingSrc', 'ingAsOf', 'lt', 'note', 'lvn', 'lv', 'on'):
            errs.append(where + ': unknown field "' + k + '"')
    if x['k'] > 3500:
        warns.append(where + ': ' + str(x['k']) + ' calories, check it is one serving')
    est = 4 * x['p'] + 4 * x['c'] + 9 * x['f']
    if x['k'] >= 80 and abs(est - x['k']) > max(60, 0.25 * x['k']):
        warns.append(where + ': calories ' + str(x['k']) + ' but 4p+4c+9f = ' + str(round(est)) + ' (re-check the row; alcohol, fiber and rounding can explain a gap)')


def ings(x, where, errs):
    for g in x.get('ing') or []:
        if not isinstance(g.get('n'), str) or not isinstance(g.get('on'), bool):
            errs.append(where + ': ingredient needs "n" and "on"')
            continue
        has = [k for k in ('k', 'p', 'c', 'f') if k in g]
        if has and len(has) != 4:
            errs.append(where + ' / ' + g['n'] + ': ingredient numbers need k, p, c and f together')
        if not has and g['on'] is False:
            errs.append(where + ' / ' + g['n'] + ': an add-on without official numbers must be left out')
        for k in has + (['na'] if 'na' in g else []):
            if not isinstance(g[k], (int, float)) or isinstance(g[k], bool) or g[k] < 0:
                errs.append(where + ' / ' + g['n'] + ': bad "' + k + '"')
    if x.get('ing') and not str(x.get('ingSrc', '')).startswith('https://'):
        errs.append(where + ': "ing" needs "ingSrc"')


def item(it, where, errs, warns, variants=True):
    if not isinstance(it.get('n'), str) or not it['n'].strip():
        errs.append(where + ': no name')
        return 0
    w = where + ' "' + it['n'] + '"'
    ings(it, w, errs)
    for v in it.get('v') or []:
        ings(v, w, errs)
    if re.search(r'[®™©]', it['n']):
        errs.append(w + ': remove trademark symbols')
    if 'v' in it:
        if not variants:
            errs.append(w + ': builder items have no variants')
            return 0
        if any(k in it for k in ('k', 'p', 'c', 'f')):
            errs.append(w + ': has both its own numbers and variants')
        if not isinstance(it['v'], list) or not it['v']:
            errs.append(w + ': empty variants')
            return 0
        seen = set()
        for v in it['v']:
            if not isinstance(v.get('s'), str) or not v['s'].strip():
                errs.append(w + ': variant without "s"')
                continue
            key = (v['s'], v.get('m', ''))
            if key in seen:
                errs.append(w + ': duplicate variant ' + str(key))
            seen.add(key)
            nums(v, w + ' [' + v['s'] + (' / ' + v['m'] if v.get('m') else '') + ']', errs, warns)
        for k in it:
            if k not in ('n', 'v', 'serv', 'ing', 'ingSrc', 'ingAsOf', 'lt', 'note'):
                errs.append(w + ': unknown field "' + k + '"')
    else:
        nums(it, w, errs, warns)
    return 1


def main(cid):
    errs, warns = [], []
    try:
        d = json.load(open(R + 'out/' + cid + '.json'))
    except Exception as e:
        print('FAIL', cid, 'cannot read out/' + cid + '.json:', e)
        return 1
    if d.get('id') != cid or not re.match(r'^[a-z0-9]+$', cid):
        errs.append('id must be "' + cid + '"')
    for k in ('name', 'source', 'asOf', 'asOfNote', 'evidence'):
        if not isinstance(d.get(k), str) or not d[k].strip():
            errs.append('missing "' + k + '"')
    if not re.match(r'^20\d\d-(0[1-9]|1[0-2])$', str(d.get('asOf', ''))):
        errs.append('asOf must be YYYY-MM')
    if d.get('evidence') not in ('downloaded', 'transcribed'):
        errs.append('evidence must be "downloaded" or "transcribed"')
    srcs = [d.get('source', '')] + list(d.get('sources') or [])
    for i, s in enumerate(srcs):
        if not str(s).startswith('https://'):
            errs.append('source is not an https URL: ' + str(s))
        if any(t in str(s).lower() for t in THIRD) and not (d.get('vendor') and i > 0):
            errs.append('third-party source is not allowed: ' + str(s))
    for k in d:
        if k not in ('id', 'name', 'source', 'sources', 'asOf', 'asOfNote', 'evidence', 'groups', 'build', 'vendor'):
            errs.append('unknown top-level field "' + k + '"')
    n = 0
    names = set()
    if not isinstance(d.get('groups'), list) or not d['groups']:
        errs.append('no groups')
    for g in d.get('groups') or []:
        if not isinstance(g.get('name'), str) or not isinstance(g.get('items'), list) or not g['items']:
            errs.append('group without a name or items')
            continue
        for it in g['items']:
            n += item(it, g['name'], errs, warns)
            key = (g['name'], it.get('n'))
            if key in names:
                errs.append(g['name'] + ' "' + str(it.get('n')) + '": listed twice')
            names.add(key)
    b = 0
    for bl in d.get('build') or []:
        if not isinstance(bl.get('name'), str) or not isinstance(bl.get('steps'), list) or not bl['steps']:
            errs.append('builder without a name or steps')
            continue
        for st in bl['steps']:
            if not isinstance(st.get('name'), str) or st.get('max') not in (0, 1, 2) or not isinstance(st.get('items'), list) or not st['items']:
                errs.append('builder "' + bl['name'] + '": step needs name, max (0, 1 or 2) and items')
                continue
            for it in st['items']:
                b += item(it, bl['name'] + ' / ' + st['name'], errs, warns, False)
    if n < 20:
        warns.append('only ' + str(n) + ' menu items (aim for 20 to 60)')
    if n > 70:
        warns.append(str(n) + ' menu items (aim for 20 to 60: trim near-duplicates)')
    import os
    if not os.path.isdir(R + 'raw/' + cid) or not os.listdir(R + 'raw/' + cid):
        errs.append('raw/' + cid + '/ is empty: keep the source files')
    if not os.path.exists(R + 'build/' + cid + '.py'):
        errs.append('build/' + cid + '.py is missing')
    for w in warns[:40]:
        print('  warn:', w)
    if len(warns) > 40:
        print('  ...', len(warns) - 40, 'more warnings')
    for e in errs:
        print('  ERROR:', e)
    print(('FAIL ' if errs else 'OK ') + cid, '| menu items', n, '| builder items', b, '| warnings', len(warns))
    return 1 if errs else 0


if __name__ == '__main__':
    sys.exit(max(main(c) for c in sys.argv[1:]))
