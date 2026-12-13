"""draft.json: every pick of the NHL amateur (1963-78) and entry (1979 on) drafts, with each amateur club placed at its
Wikipedia coordinates (or its city's, from the club article's infobox) and Hockey Hall of Famers marked.

python -I scripts/build_draft.py raw .      (after parse_draft.py and the coordinate fetches in the README)
Wikipedia text and coordinates are CC BY-SA 4.0.
"""
import json
import os
import re
import sys

RAW, OUT = sys.argv[1], sys.argv[2]
rows = json.load(open(os.path.join(RAW, 'draft_rows.json'), encoding='utf8'))
cc = json.load(open(os.path.join(RAW, 'club_coords.json'), encoding='utf8'))['pages']
city = json.load(open(os.path.join(RAW, 'club_city.json'), encoding='utf8'))
cityc = json.load(open(os.path.join(RAW, 'city_coords.json'), encoding='utf8'))['pages']
hoft = list(json.load(open(os.path.join(RAW, 'wiki_hof.json'), encoding='utf8'))['pages'].values())[0]['text']
i = hoft.find('===Players===')
j = hoft.find('\n===', i + 10)
hof = {m.strip() for m in re.findall(r'\[\[([^|\]]+)', hoft[i:j])}
for a, b, c in re.findall(r'\{\{sortname\|([^|}]+)\|([^|}]+)(?:\|([^|}]+))?', hoft[i:j]):
    hof.add((c or f'{a} {b}').strip())

clubs, cix = [], {}


def club(r):
    key = r['ct'] or r['club']
    if key in cix:
        return cix[key]
    lat = lon = None
    if r['ct'] and r['ct'] in cc and cc[r['ct']]['lat'] is not None:
        lat, lon = cc[r['ct']]['lat'], cc[r['ct']]['lon']
    elif r['ct'] in city and city[r['ct']] in cityc and cityc[city[r['ct']]]['lat'] is not None:
        c = cityc[city[r['ct']]]
        lat, lon = c['lat'], c['lon']
    cix[key] = len(clubs)
    clubs.append([r['club'], round(lat, 3) if lat is not None else None, round(lon, 3) if lon is not None else None])
    return cix[key]


POS = {'C': 'C', 'LW': 'LW', 'RW': 'RW', 'W': 'W', 'D': 'D', 'G': 'G', 'F': 'F', 'L': 'LW', 'R': 'RW'}
out = []
for r in rows:
    pos = POS.get(r['pos'].split('/')[0], r['pos'] or '')
    out.append([r['y'], r['r'], r['p'], r['name'], pos, r['nat'] or '', r['t'], club(r), r['lg'], 1 if r['pt'] in hof else 0])
json.dump(dict(cols=['year', 'round', 'pick', 'player', 'pos', 'nation', 'team', 'club', 'league', 'hof'], p=out, c=clubs),
          open(os.path.join(OUT, 'draft.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
placed = sum(1 for p in out if clubs[p[7]][1] is not None)
print('picks', len(out), 'clubs', len(clubs), 'picks placed', placed, 'hall of famers', sum(p[9] for p in out))
