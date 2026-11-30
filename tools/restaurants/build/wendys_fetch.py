"""Download helper for Wendy's (not the build step).

For each item slug on the official national menu (order.wendys.com) it saves the item page
unchanged to raw/wendys/item/, reads the product variants (sizes) from the page data, and for
each variant downloads the JSON that the item page's own "Nutrition" tab loads:
  https://api.app.prd.wendys.digital/web-client-gateway/NutritionServices/rest/nutritionalData
saved unchanged to raw/wendys/nutrition/<externalId>.json.
"""
import json
import os
import re
import subprocess
import sys
import urllib.parse

R = '/tmp/claude-0/-home-user-Workout-App/703b709c-cc5f-5051-ba32-9593537ae205/scratchpad/rest/'
RAW = R + 'raw/wendys/'
BASE = 'https://order.wendys.com/us/en/national/menu/'
API = 'https://api.app.prd.wendys.digital/web-client-gateway/NutritionServices/rest/nutritionalData?lang=en&cntry=US&data='


def curl(url, out):
    subprocess.run(['curl', '-sL', '-A', 'Mozilla/5.0', '--max-time', '60', '-o', out, url], check=False)


def rsc(path):
    t = open(path, encoding='utf-8').read()
    parts = re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)</script>', t, flags=re.S)
    return ''.join(json.loads('"' + p + '"') for p in parts)


def variants(path):
    """Return (product name, [variant dicts]) from an item page."""
    s = rsc(path)
    m = re.search(r'"product":\{"id":"(\d+)","type":"(\w+)","name":"([^"]*)".*?"availableVariants":"\$Q([0-9a-f]+)"', s)
    if not m:
        return None, []
    ref = m.group(4)
    i = s.find('\n' + ref + ':')
    j = s.find('\n', i + 1)
    arr = json.loads(s[i + len(ref) + 2:j])
    return m.group(3), [v for _, v in arr]


def main(slugs):
    os.makedirs(RAW + 'item', exist_ok=True)
    os.makedirs(RAW + 'nutrition', exist_ok=True)
    for cs in slugs:
        f = RAW + 'item/' + cs.replace('/', '__') + '.html'
        if not os.path.exists(f) or os.path.getsize(f) < 1000:
            curl(BASE + cs, f)
        name, vs = variants(f)
        print(cs, '|', name, '|', [(v.get('shortName'), v.get('externalId'), v.get('baseCalories')) for v in vs])
        for v in vs:
            ext = v.get('externalId')
            if not ext:
                continue
            o = RAW + 'nutrition/' + ext + '.json'
            if os.path.exists(o) and os.path.getsize(o) > 50:
                continue
            data = json.dumps({'products': [{'id': ext, 'components': []}]}, separators=(',', ':'))
            curl(API + urllib.parse.quote(data), o)


if __name__ == '__main__':
    main(sys.argv[1:])
