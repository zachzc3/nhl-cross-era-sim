"""Download today's 32 team logos (96px PNGs from ESPN's public logo CDN) into logos/, for identification on the site.

python -I scripts/fetch_logos.py      (after build.py, which writes teams.json with each team's ESPN slug)
"""
import json
import os
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = 'https://a.espncdn.com/combiner/i?img=/i/teamlogos/nhl/500/{}.png&h=96&w=96'
os.makedirs(os.path.join(ROOT, 'logos'), exist_ok=True)
for t in json.load(open(os.path.join(ROOT, 'teams.json'), encoding='utf8')):
    if not t['cur']:
        continue
    req = urllib.request.Request(URL.format(t['logo']), headers={'User-Agent': 'sports-history-site-builder/1.0'})
    b = urllib.request.urlopen(req, timeout=30).read()
    assert b[:4] == b'\x89PNG', t['id']
    open(os.path.join(ROOT, 'logos', t['id'] + '.png'), 'wb').write(b)
    print(t['id'], len(b))
