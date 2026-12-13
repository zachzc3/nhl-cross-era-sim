"""arenas.json: every home arena named in the team-season infoboxes, placed at its Wikipedia coordinates, with its
opening and closing years and hockey capacity (the arena article's infobox), tenants, home record and home edge.

python -I scripts/build_arenas.py raw .     (after build.py and build_leads.py)
Wikipedia text and coordinates are CC BY-SA 4.0.
"""
import json
import os
import re
import sys
from collections import defaultdict

RAW, OUT = sys.argv[1], sys.argv[2]
coords = json.load(open(os.path.join(RAW, 'arena_coords.json'), encoding='utf8'))['pages']
leads = json.load(open(os.path.join(RAW, 'wiki_arenas.json'), encoding='utf8'))['pages']
seasons = json.load(open(os.path.join(OUT, 'seasons.json'), encoding='utf8'))
G = json.load(open(os.path.join(OUT, 'games.json'), encoding='utf8'))
meta = json.load(open(os.path.join(OUT, 'meta.json'), encoding='utf8'))


def fld(text, key):
    m = re.search(r'\n\s*\|\s*' + key + r'\s*=(.*)', text)
    return m.group(1).strip() if m else ''


def year(s):
    m = re.search(r'(1[89]\d\d|20\d\d)', s)
    return int(m.group(1)) if m else None


def capacity(text):
    raw = fld(text, 'capacity')
    # the infobox often lists several sports: take the ice hockey figure
    block = re.search(r'capacity\s*=(.*?)\n\s*\|\s*(?!\s)', text, flags=re.S)
    b = block.group(1) if block else raw
    b = re.sub(r'<ref.*?</ref>|<ref[^>]*/>', '', b, flags=re.S)
    m = re.search(r'(?:[Hh]ockey|NHL)[^0-9]{0,40}?(\d{1,3}(?:,\d{3})+|\d{4,5})', b)
    if not m:
        m = re.search(r'(\d{1,3},\d{3}|\d{4,5})', b)
    return int(m.group(1).replace(',', '')) if m else None


arenas = {}
alias = {}
for key, c in coords.items():
    title = c['title']
    alias[key] = title
    if title not in arenas:
        lt = leads.get(key) or next((v for v in leads.values() if v['title'] == title), None)
        text = lt['text'] if lt else ''
        loc = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', fld(text, 'location'))
        loc = re.sub(r'\{\{[^}]*\}\}|<[^>]+>', '', loc).strip()
        arenas[title] = dict(id=title, lat=c['lat'], lon=c['lon'], opened=year(fld(text, 'opened')),
                             closed=year(fld(text, 'closed') or fld(text, 'demolished')), cap=capacity(text),
                             loc=loc[:60], names={}, ten=defaultdict(list))

ts = {}
for x in seasons:
    if 'ar' not in x:
        continue
    t = alias.get(x['ar'])
    if not t:
        print('unplaced', x['ar'])
        continue
    a = arenas[t]
    a['names'][x['arn']] = a['names'].get(x['arn'], []) + [x['s']]
    a['ten'][x['id']].append(x['s'])
    ts[f"{x['id']}|{x['s']}"] = t
    x['ar'] = t

# home games, record and edge: goals better than the two teams' Elo predicted on neutral ice
tids = G['t']
hfa, b = meta['elo']['HFA'], meta['gdPerElo']
stat = defaultdict(lambda: dict(g=0, w=0, l=0, t=0, gd=0.0, ex=0.0, po=0))
for i in range(len(G['s'])):
    if G['x'][i] // 10 % 10:  # neutral
        continue
    h = tids[G['h'][i]]
    t = ts.get(f"{h}|{G['s'][i]}")
    if not t:
        continue
    st = stat[t]
    st['g'] += 1
    hs, as_ = G['hs'][i], G['as'][i]
    st['w' if hs > as_ else 'l' if hs < as_ else 't'] += 1
    st['gd'] += hs - as_
    st['ex'] += (G['eh'][i] - G['ea'][i]) * b
    if G['x'][i] >= 100:
        st['po'] += 1

out = []
for t, a in arenas.items():
    if not a['ten']:
        continue
    st = stat[t]
    yrs = sorted({y for v in a['ten'].values() for y in v})
    if a['cap'] and not 3000 <= a['cap'] <= 22000:
        a['cap'] = None  # a stadium or a non-hockey figure
    out.append(dict(id=t, lat=round(a['lat'], 4), lon=round(a['lon'], 4), opened=a['opened'], closed=a['closed'], cap=a['cap'],
                    loc=a['loc'], names=sorted(a['names'], key=lambda n: min(a['names'][n])),
                    ten={k: [min(v), max(v), len(v)] for k, v in a['ten'].items()}, first=yrs[0], last=yrs[-1],
                    g=st['g'], w=st['w'], l=st['l'], t=st['t'], edge=round((st['gd'] - st['ex']) / st['g'], 3) if st['g'] else None))
out.sort(key=lambda a: a['first'])
json.dump(dict(a=out, ts=ts), open(os.path.join(OUT, 'arenas.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
json.dump(seasons, open(os.path.join(OUT, 'seasons.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('arenas', len(out), 'team-seasons placed', len(ts), 'of', len(seasons))
print([(a['id'], a['cap'], a['opened']) for a in out[-8:]])
