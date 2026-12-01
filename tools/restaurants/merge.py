"""Merge the per-chain files into restaurants.json. No nutrition number is typed here: the only arithmetic is the
chain's own published rule (Penn Station meat per ounce times its published ounces; Subway's "double for a footlong")."""
import copy
import json
import os
import re
import subprocess
import sys

R = '/tmp/claude-0/-home-user-Workout-App/703b709c-cc5f-5051-ba32-9593537ae205/scratchpad/rest/'
OUT = '/home/user/Workout-App/restaurants.json'
ORDER = ['mcdonalds', 'chickfila', 'tacobell', 'wendys', 'burgerking', 'subway', 'jerseymikes', 'jimmyjohns', 'firehousesubs', 'pennstation', 'chipotle', 'qdoba', 'panera', 'fiveguys', 'culvers', 'steaknshake', 'portillos',
         'raisingcanes', 'popeyes', 'kfc', 'wingstop', 'pandaexpress', 'arbys', 'sonic', 'dairyqueen', 'dominos', 'pizzahut', 'papajohns', 'noodles', 'starbucks', 'dunkin']
SKIP = {'firehousesubs': 'its menu data has visible entry errors and the page showing these numbers could not be confirmed'}
NOTE = {
    'starbucks': 'Numbers are for the standard recipe with the milk shown. Starbucks gives other-milk numbers for three hot drinks only; every other milk swap is an estimate.',
    'fiveguys': 'Five Guys publishes each part on its own: add the patties, bun, cheese and toppings you had.',
    'wingstop': 'Wings, boneless wings and tenders are per piece.',
    'pennstation': 'Penn Station publishes by ingredient, so subs are built from their parts.',
    'subway': 'Subway publishes 6-inch numbers and says to double them for a footlong.',
    'chickfila': 'Salads include their toppings and dressing.',
    'wendys': 'Salads include one packet of the default dressing.',
    'culvers': 'Dinners are without the two sides.',
    'raisingcanes': 'Combos are food without the drink.',
    'kfc': 'Tenders and nuggets are per piece.',
    'jerseymikes': 'Cold subs are Mike\'s Way (with oil and vinegar).',
    'dairyqueen': 'Dairy Queen\'s page says its numbers are current as of August 2024.',
    'tacobell': 'From the nutrition calculator Taco Bell\'s own site links to.',
    'chipotle': 'Two proteins are half a portion of each unless you pick Double. Smoked Brisket is from the calculator on chipotle.com, read Nov 2026.',
    'burgerking': 'Ingredient numbers are from Burger King\'s own menu data. Where it gives no value for a nutrient, that nutrient counts as zero.',
    'wendys': 'Ingredient numbers are from Wendy\'s own nutrition service, one ingredient at a time.',
}
NUM = ('k', 'p', 'c', 'f', 'na')


def r2(x):
    x = round(float(x), 2)
    return int(x) if x == int(x) else x


def scale(it, m, serv=None):
    o = dict(it)
    for k in NUM:
        if k in o:
            o[k] = r2(o[k] * m)
    if serv:
        o['serv'] = serv
    return o


def main():
    chains, left = [], []
    for cid in ORDER:
        p = R + 'out/' + cid + '.json'
        if cid in SKIP:
            left.append((cid, SKIP[cid]))
            continue
        if not os.path.exists(p):
            left.append((cid, 'no official numbers reached'))
            continue
        if subprocess.run([sys.executable, R + 'validate2.py', cid], capture_output=True).returncode != 0:
            left.append((cid, 'failed validation'))
            continue
        d = json.load(open(p))
        c = {'id': d['id'], 'name': d['name'].replace(' East Coast Subs', '').replace(' Drive-In', ''), 'source': d['source'], 'asOf': d['asOf']}
        if cid in NOTE:
            c['note'] = NOTE[cid]
        if d.get('vendor'):
            c['vendor'] = d['vendor']
        c['groups'] = copy.deepcopy(d['groups'])
        # ingredient lists: each distinct ingredient is stored once per chain (ix), items point at it: [index, on, index, on, ...]
        ix, at = [], {}
        def pack(x):
            if 'ing' not in x:
                return
            flat = []
            for g in x['ing']:
                y = {k: v for k, v in g.items() if k != 'on'}
                key = json.dumps(y, sort_keys=True)
                if key not in at:
                    at[key] = len(ix)
                    ix.append(y)
                flat += [at[key], 1 if g['on'] else 0]
            x['ing'] = flat
        for g in c['groups']:
            for it in g['items']:
                pack(it)
                for v in it.get('v') or []:
                    pack(v)
        if ix:
            c['ix'] = ix
        if cid == 'starbucks':
            m = json.load(open(R + 'out/starbucks_milk.json'))
            c['milk'] = {'asOf': m['asOf'], 'rows': [[r['n'], r['s'], r['m'], r['k'], r['p'], r['f']] for r in m['drinkMilk'] if r['form'] == 'hot']}
            assert len(c['milk']['rows']) == len(m['drinkMilk'])
        build = copy.deepcopy(d.get('build') or [])
        if cid == 'pennstation':
            for b in build:
                for st in b['steps']:
                    m = re.match(r'Meat \(numbers are per 1 oz; this size has ([\d.]+) oz of meat\)', st['name'])
                    if m:
                        oz = float(m.group(1))
                        st['name'] = 'Meat'
                        st['items'] = [scale(it, oz, r2(oz) and (str(r2(oz)) + ' oz')) if it.get('serv') == '1 oz' else it for it in st['items']]
                assert all('per 1 oz' not in st['name'] for st in b['steps'])
        if cid == 'subway':
            six = [b for b in build if b['name'] == 'Sub, 6-inch']
            assert len(six) == 1
            foot = copy.deepcopy(six[0])
            foot['name'] = 'Sub, footlong'
            for st in foot['steps']:
                st['items'] = [scale(it, 2) for it in st['items']]
                for it in st['items']:
                    it.pop('serv', None)
            build.append(foot)
        if build:
            c['build'] = build
        chains.append(c)
    out = {'v': 2, 'built': '2026-11-30', 'chains': chains}
    json.dump(out, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
    n = sum(len(g['items']) for c in chains for g in c['groups'])
    print('restaurants.json', os.path.getsize(OUT), 'bytes |', len(chains), 'chains |', n, 'menu items')
    for c in chains:
        print('  in :', c['id'].ljust(14), c['name'].ljust(20), c['asOf'], '| items', sum(len(g['items']) for g in c['groups']), '| builders', len(c.get('build', [])), '| with ingredients', sum(1 for g in c['groups'] for it in g['items'] if 'ing' in it or any('ing' in v for v in it.get('v') or [])), '|', len(json.dumps(c)))
    for cid, why in left:
        print('  OUT:', cid.ljust(14), why)


main()
