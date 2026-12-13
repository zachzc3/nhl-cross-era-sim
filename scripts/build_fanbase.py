"""Build the fan map's geography and inputs: counties.json (U.S. counties), canada.json (Canadian census divisions),
fanbase.json (population by census year, Hispanic share, birthplaces, team homes, page views).

python -I scripts/build_fanbase.py raw .      (after build.py, build_leads.py and build_arenas.py)

Inputs:
  raw/census/counties-10m.json   us-atlas 3 county shapes (ISC; U.S. Census Bureau cartographic boundaries)
  raw/census/co-est2020.csv      Census Bureau county population estimates, vintage 2020 (public domain)
  raw/demog/history.json, demog.json, births.json   from the site owner's state-migration repo (Census Bureau tables and
                                 IPUMS USA samples): county population at every census, Hispanic share, state of birth
  raw/statcan/lcd/lcd_000b21a_e.shp   Statistics Canada, 2021 Census Divisions cartographic boundary file (Statistics Canada
                                 Open Licence; the unchanged file, from the dataforcanada archive at data.source.coop)
  raw/statcan/wiki_cdpop.json    Wikipedia: "List of census divisions of Canada by population" (2006, 2011, 2016 census
                                 counts) and "Population of Canada by province and territory" (each province at every census)
  raw/pageviews.json             English Wikipedia views of each team's article, 2023-25 (CC0)
"""
import csv
import json
import math
import os
import re
import sys

import numpy as np
import shapefile
from shapely.geometry import MultiPolygon, Polygon, mapping, shape

RAW, OUT = sys.argv[1], sys.argv[2]

# ---------------- U.S. counties (as on the NFL site)
topo = json.load(open(os.path.join(RAW, 'census', 'counties-10m.json'), encoding='utf-8'))
topo['objects'].pop('nation', None)
ids = {g['id'] for g in topo['objects']['counties']['geometries']}
pop = {}
with open(os.path.join(RAW, 'census', 'co-est2020.csv'), encoding='latin-1') as f:
    for r in csv.DictReader(f):
        if r['SUMLEV'] == '050':
            pop[r['STATE'] + r['COUNTY']] = int(r['POPESTIMATE2020'])
pop.setdefault('46113', pop.get('46102', 0))
pop.setdefault('02270', pop.get('02158', 0))
if '02261' in ids and '02261' not in pop:
    pop['02261'] = pop.get('02063', 0) + pop.get('02066', 0)
json.dump(topo, open(os.path.join(OUT, 'counties.json'), 'w'), separators=(',', ':'))

hist = json.load(open(os.path.join(RAW, 'demog', 'history.json'), encoding='utf-8'))
dem = json.load(open(os.path.join(RAW, 'demog', 'demog.json'), encoding='utf-8'))
keep = [i for i, y in enumerate(hist['cy']) if y >= 1920]
cy = [hist['cy'][i] for i in keep]
ph, hs = {}, {}
for k in ids:
    if k in hist['c']:
        ph[k] = [hist['c'][k][i] or 0 for i in keep]
    if k in dem['c']:
        hs[k] = [round(1000 * r[1] / r[0]) if r and r[0] else 0 for r in dem['c'][k]]
births = json.load(open(os.path.join(RAW, 'demog', 'births.json'), encoding='utf-8'))['years']
SF = sorted({k[:2] for k in ids})
by = [int(y) for y in births if int(y) >= 1920]
bp = {f: [] for f in SF}
hg = {f: [] for f in SF}
for y in by:
    tot, m, own = {}, {}, {}
    for r, b, n in births[str(y)]:
        tot[r] = tot.get(r, 0) + n
        if b == r:
            own[r] = n
        if b <= 50 and b != r:
            m[(r, b)] = n
    for r, f in enumerate(SF):
        bp[f].append([[SF[b], round(1000 * n / tot[r])] for (rr, b), n in sorted(m.items()) if rr == r and 1000 * n / tot[r] >= 1])
        hg[f].append(round(1000 * own.get(r, 0) / tot[r]) if tot.get(r) else 0)

# ---------------- Canadian census divisions
# Statistics Canada Lambert conformal conic (NAD83 / GRS80), inverse projection (Snyder 1987, eq. 15-9 to 15-11 and 7-9)
A, FL = 6378137.0, 1 / 298.2572221008916
E = math.sqrt(2 * FL - FL * FL)
P1, P2, P0, L0 = map(math.radians, (49, 77, 63.390675, -91.86666666666666))
FE, FN = 6200000.0, 3000000.0
mf = lambda p: math.cos(p) / math.sqrt(1 - (E * math.sin(p)) ** 2)
tf = lambda p: math.tan(math.pi / 4 - p / 2) / ((1 - E * math.sin(p)) / (1 + E * math.sin(p))) ** (E / 2)
N_ = (math.log(mf(P1)) - math.log(mf(P2))) / (math.log(tf(P1)) - math.log(tf(P2)))
F_ = mf(P1) / (N_ * tf(P1) ** N_)
R0 = A * F_ * tf(P0) ** N_


def inv(xy):
    x = xy[:, 0] - FE
    y = R0 - (xy[:, 1] - FN)
    rho = np.sqrt(x * x + y * y)
    th = np.arctan2(x, y)
    t = (rho / (A * F_)) ** (1 / N_)
    lam = th / N_ + L0
    phi = np.pi / 2 - 2 * np.arctan(t)
    for _ in range(6):
        es = E * np.sin(phi)
        phi = np.pi / 2 - 2 * np.arctan(t * ((1 - es) / (1 + es)) ** (E / 2))
    return np.column_stack([np.degrees(lam), np.degrees(phi)])


PROV = {'10': 'NL', '11': 'PE', '12': 'NS', '13': 'NB', '24': 'QC', '35': 'ON', '46': 'MB', '47': 'SK', '48': 'AB', '59': 'BC',
        '60': 'YT', '61': 'NT', '62': 'NU'}
CENSUS21 = {'ON': 14223942, 'QC': 8501833, 'NS': 969383, 'NB': 775610, 'MB': 1342153, 'BC': 5000879, 'PE': 154331,
            'SK': 1132505, 'AB': 4262635, 'NL': 510550, 'NT': 41070, 'YT': 40232, 'NU': 36858}
PROVNAME = {'NL': 'Newfoundland and Labrador', 'PE': 'Prince Edward Island', 'NS': 'Nova Scotia', 'NB': 'New Brunswick',
            'QC': 'Quebec', 'ON': 'Ontario', 'MB': 'Manitoba', 'SK': 'Saskatchewan', 'AB': 'Alberta', 'BC': 'British Columbia',
            'YT': 'Yukon', 'NT': 'Northwest Territories', 'NU': 'Nunavut'}

CACHE = os.path.join(RAW, 'statcan', 'cd_simplified.json')
if os.path.exists(CACHE):
    cds = json.load(open(CACHE, encoding='utf8'))
else:
    rd = shapefile.Reader(os.path.join(RAW, 'statcan', 'lcd', 'lcd_000b21a_e'), encoding='latin-1')
    cds = []
    for sr in rd.iterShapeRecords():
        rec = sr.record.as_dict()
        g = shape(sr.shape.__geo_interface__)
        g = g.simplify(2500, preserve_topology=True)
        polys = [g] if isinstance(g, Polygon) else list(g.geoms)
        big = max(p.area for p in polys)
        # small islands far from the main body only clutter the map
        polys = [p for p in polys if p.area > max(4e6, big * 0.002)]
        out = []
        for p in polys:
            rings = [inv(np.asarray(p.exterior.coords))] + [inv(np.asarray(r.coords)) for r in p.interiors if Polygon(r).area > 2e7]
            out.append([[[round(float(a), 3), round(float(b), 3)] for a, b in ring] for ring in rings])
        c = g.centroid
        lon, lat = inv(np.array([[c.x, c.y]]))[0]
        # place the division at its people where it can: the representative point of the polygon is good enough for most;
        # for huge northern divisions the centroid is far from where anyone lives, so use the part nearest the U.S. border
        cds.append(dict(id='C' + rec['CDUID'], name=rec['CDNAME'], pr=PROV[rec['PRUID']], lon=round(float(lon), 3), lat=round(float(lat), 3),
                        geo=out, area=rec['LANDAREA']))
    json.dump(cds, open(CACHE, 'w', encoding='utf8'), ensure_ascii=False)
print('census divisions', len(cds), 'points', sum(len(r) for c in cds for p in c['geo'] for r in p))

# populations: 2006, 2011, 2016 from Wikipedia's list (matched by name and province), 2021 by the province's growth,
# earlier censuses by the province's population that year
wp = json.load(open(os.path.join(RAW, 'statcan', 'wiki_cdpop.json'), encoding='utf8'))['pages']
lst = re.sub(r'<ref[^>]*/>', '', wp['List of census divisions of Canada by population']['text'])
lst = re.sub(r'<ref.*?</ref>', '', lst, flags=re.S)
abbr = {'ON': 'ON', 'QC': 'QC', 'BC': 'BC', 'AB': 'AB', 'MB': 'MB', 'SK': 'SK', 'NS': 'NS', 'NB': 'NB', 'NL': 'NL', 'PE': 'PE',
        'YT': 'YT', 'NT': 'NT', 'NU': 'NU', 'PEI': 'PE', 'NWT': 'NT', 'NFLD': 'NL', 'YK': 'YT'}


def norm(s):
    s = s.lower().replace('–', '-').replace('—', '-')
    s = re.sub(r'\b(regional municipality|regional district|county|district|united counties|census division|division|municipalité régionale de comté|mrc|region|territory|of|the|no\.?|des|de|du|la|le|les|d\')\b', ' ', s)
    s = re.sub(r'[^a-z0-9]+', '', s.replace('é', 'e').replace('è', 'e').replace('ô', 'o').replace('î', 'i').replace('â', 'a').replace('ç', 'c').replace('à', 'a'))
    return s


wl = {}
for row in lst.split('\n|-')[1:]:
    cells = [c.strip() for c in re.split(r'\|\||\n\|', '\n' + row) if c.strip()]
    if len(cells) < 9:
        continue
    nm = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', cells[3])
    pr = abbr.get(re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', cells[5]).strip())
    nums = [int(re.sub(r'[^\d]', '', c) or 0) for c in cells[6:9]]
    if pr:
        wl[(pr, norm(nm))] = dict(nm=nm, p16=nums[0], p11=nums[1], p06=nums[2])

pt = re.sub(r'<ref[^>]*/>', '', wp['Population of Canada by province and territory']['text'])
pt = re.sub(r'<ref.*?</ref>', '', pt, flags=re.S)
ev = sorted([(m.start(), 'H', m.group(1)) for m in re.finditer(r'\n!\s*\[\[([^\]|]+)', pt)] +
            [(m.start(), 'C', (m.group(1), m.group(2))) for m in re.finditer(r'\|\s*x\s*=\s*([\d,\s]+?)\n\s*\|\s*y\s*=\s*([\d,\s]+?)\n', pt)])
queue, provpop = [], {}
for _, k, v in ev:
    if k == 'H':
        queue.append(v)
    else:
        n = queue.pop(0) if queue else None
        xs = [int(a) for a in v[0].replace(' ', '').split(',') if a]
        ys = [int(a) for a in v[1].replace(' ', '').split(',') if a]
        d = dict(zip(xs[::-1], ys[::-1]))  # aligned from the end: some charts list one more year than values
        # identify each chart by its 2021 census count (the article's header order doesn't always line up)
        code = next((c for c, v in CENSUS21.items() if d.get(2021) == v), None)
        if code:
            provpop[code] = d
# Nunavut and the Northwest Territories were one territory before 1999
print('provinces with census history', sorted(provpop), {p: provpop[p].get(2021) for p in provpop})


def ppop(pr, year):
    d = provpop.get(pr) or {}
    if not d:
        return None
    ys = sorted(d)
    if year <= ys[0]:
        return d[ys[0]]
    for a, b in zip(ys, ys[1:]):
        if a <= year <= b:
            return d[a] + (d[b] - d[a]) * (year - a) / (b - a)
    return d[ys[-1]]


matched = 0
for c in cds:
    key = (c['pr'], norm(c['name']))
    w = wl.get(key)
    if not w:
        cand = [v for (p, n), v in wl.items() if p == c['pr'] and (n.startswith(key[1]) or key[1].startswith(n)) and min(len(n), len(key[1])) >= 4]
        w = cand[0] if len(cand) == 1 else None
    if w:
        matched += 1
        c['p16'] = w['p16']
        c['p06'] = w['p06'] or w['p11'] or w['p16']
print('divisions matched to Wikipedia populations', matched, 'of', len(cds))
# divisions without a match share what is left of their province's 2016 population by land area
for pr in PROV.values():
    tot16 = (ppop(pr, 2016) or 0)
    known = sum(c.get('p16', 0) for c in cds if c['pr'] == pr)
    rest = [c for c in cds if c['pr'] == pr and 'p16' not in c]
    area = sum(c['area'] for c in rest) or 1
    for c in rest:
        c['p16'] = round(max(0, tot16 - known) * c['area'] / area)
        c['p06'] = round(c['p16'] * (ppop(pr, 2006) or 1) / (ppop(pr, 2016) or 1))
        c['est'] = 1
for c in cds:
    pr = c['pr']
    row = []
    for y in cy:
        cyr = y + 1 if y < 2024 else 2021  # Canada's censuses fall a year after the U.S.'s
        if cyr >= 2016:
            v = c['p16'] * (ppop(pr, cyr) or 1) / (ppop(pr, 2016) or 1)
        elif cyr >= 2006:
            v = c['p06'] + (c['p16'] - c['p06']) * (cyr - 2006) / 10
        else:
            v = c['p06'] * (ppop(pr, cyr) or 0) / (ppop(pr, 2006) or 1)
        row.append(round(v))
    ph[c['id']] = row
    pop[c['id']] = row[cy.index(2020)]

canada = dict(type='FeatureCollection', features=[dict(type='Feature', id=c['id'], properties=dict(n=c['name'], pr=c['pr']),
                                                     geometry=dict(type='MultiPolygon', coordinates=c['geo'])) for c in cds])
json.dump(canada, open(os.path.join(OUT, 'canada.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))

# ---------------- team homes: each season's arena
arenas = json.load(open(os.path.join(OUT, 'arenas.json'), encoding='utf8'))
seasons = json.load(open(os.path.join(OUT, 'seasons.json'), encoding='utf8'))
apos = {a['id']: (a['lat'], a['lon']) for a in arenas['a']}
loc = {}
by_team = {}
for x in seasons:
    by_team.setdefault(x['id'], []).append(x)
for t, rows in by_team.items():
    rows.sort(key=lambda r: r['s'])
    runs, prev = [], None
    placed = {r['s']: apos[r['ar']] for r in rows if r.get('ar') in apos}
    for r in rows:
        c = placed.get(r['s']) or placed[min(placed, key=lambda k: abs(k - r['s']))]
        c = (round(c[0], 3), round(c[1], 3))
        if c != prev:
            runs.append([r['s'], c[0], c[1]])
            prev = c
    loc[t] = runs

pv = json.load(open(os.path.join(RAW, 'pageviews.json'), encoding='utf-8'))
teams = json.load(open(os.path.join(OUT, 'teams.json'), encoding='utf-8'))
pvt = {}
for t in teams:
    if t['cur']:
        n = t['names'][-1][2]
        if n in pv:
            pvt[t['id']] = pv[n]
cdmeta = {c['id']: [c['name'], c['pr'], c['lat'], c['lon']] + ([1] if c.get('est') else []) for c in cds}
json.dump({'pop': {k: v for k, v in pop.items() if k in ids or k.startswith('C')}, 'cy': cy, 'ph': ph, 'hy': dem['hy'], 'hs': hs,
           'by': by, 'bp': bp, 'hg': hg, 'loc': loc, 'pv': pvt, 'cd': cdmeta},
          open(os.path.join(OUT, 'fanbase.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('teams placed', len(loc), 'page views', len(pvt))
