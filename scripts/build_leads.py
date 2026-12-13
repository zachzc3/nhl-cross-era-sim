"""Read every team-season article's infobox (raw/wiki_leads.json): head coach(es), captain, general manager,
points leader and home arena. Adds them to seasons.json, writes coaches.json and raw/arena_titles.txt.

python -I scripts/build_leads.py raw .
Wikipedia text is CC BY-SA 4.0.
"""
import json
import os
import re
import sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from franchises import season_label

RAW, OUT = sys.argv[1], sys.argv[2]
pages = json.load(open(os.path.join(RAW, 'wiki_leads.json'), encoding='utf8'))['pages']
seasons = json.load(open(os.path.join(OUT, 'seasons.json'), encoding='utf8'))


def field(text, key):
    m = re.search(r'\n\s*\|\s*' + key + r'\s*=(.*)', text, flags=re.I)
    return m.group(1).strip() if m else ''


def strip_notes(s):
    s = re.sub(r'<!--.*?-->', '', s)
    s = re.sub(r'<ref[^>]*/>', '', s)
    s = re.sub(r'<ref.*?(</ref>|$)', '', s)
    s = re.sub(r'\{\{efn.*?\}\}', '', s, flags=re.I)
    return s


def items(raw):
    """split a multi-person/arena field into [(link target or None, display, note)]"""
    raw = strip_notes(raw)
    parts = re.split(r'<br\s*/?>|,\s*(?=\[\[)|\s+and\s+(?=\[\[)|\s*/\s*(?=\[\[)', raw)
    out = []
    for p in parts:
        p = p.strip().strip(',').strip()
        if not p:
            continue
        note = ' '.join(re.findall(r'\(([^)]*)\)', re.sub(r'\[\[[^\]]*\]\]', '', p)))
        note += ' ' + ' '.join(re.findall(r'\{\{small\|([^}]*)\}\}', p))
        m = re.search(r'\[\[([^|\]]+)(?:\|([^\]]+))?\]\]', p)
        if m:
            tgt = m.group(1).strip()
            disp = (m.group(2) or m.group(1)).strip()
        else:
            disp = re.sub(r'\{\{[^}]*\}\}|<[^>]+>|\([^)]*\)', '', p).strip()
            tgt = None
        disp = re.sub(r'\s*\(.*$', '', disp).strip()
        if disp:
            out.append((tgt, disp, note.strip()))
    return out


def link_text(raw):
    raw = strip_notes(raw)
    raw = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', raw)
    raw = re.sub(r'\{\{[^}]*\}\}|<[^>]+>', ' ', raw)
    return re.sub(r'\s+', ' ', raw).strip()


REC = re.compile(r'(\d+)\s*[–\-−]\s*(\d+)(?:\s*[–\-−]\s*(\d+))?(?:\s*[–\-−]\s*(\d+))?')

# names linked anywhere -> article title, so an unlinked mention resolves to the same coach
person_title = {}
for t, p in pages.items():
    for key in ('Coach', 'Captain', 'GeneralManager'):
        for tgt, disp, _ in items(field(p['text'], key)):
            if tgt:
                person_title.setdefault(disp, tgt)
                person_title.setdefault(tgt, tgt)

arena_title = defaultdict(dict)   # team -> display -> title
arena_any = {}
for t, p in pages.items():
    for tgt, disp, _ in items(field(p['text'], 'Arena')):
        if tgt:
            arena_any.setdefault(disp, tgt)

coaches = defaultdict(lambda: dict(seasons=[]))
arenas_needed = set()
noarena = 0
for x in seasons:
    title = f"{season_label(x['s'])} {x['nm']} season"
    p = pages.get(title)
    if not p:
        continue
    text = p['text']
    co = []
    for tgt, disp, note in items(field(text, 'Coach')):
        cid = tgt or person_title.get(disp) or disp
        cid = re.sub(r'\s*\(.*$', '', cid) if cid == disp else cid
        rec = REC.search(note)
        gm = re.search(r'(\d+)\s*games?', note)
        r = [int(rec.group(i) or 0) for i in (1, 2, 3)] if rec else None
        co.append([cid, disp, r, int(gm.group(1)) if gm and not rec else None])
    if co:
        x['co'] = [[c[0], c[1]] for c in co]
        n = len(co)
        known = all(c[2] or c[3] for c in co) if n > 1 else True
        for i, (cid, disp, r, ng) in enumerate(co):
            c = coaches[cid]
            c['name'] = disp
            if n == 1:
                rec = [x['w'], x['l'], x['t'] + x['otl']]
                part = 0
            elif r:
                rec = r
                part = 0
            elif ng:
                f = ng / max(1, x['gp'])
                rec = [round(x['w'] * f), round(x['l'] * f), round((x['t'] + x['otl']) * f)]
                part = 2
            else:
                rec = None
                part = 1
            last = i == n - 1
            c['seasons'].append(dict(s=x['s'], t=x['id'], nm=x['nm'], rec=rec, part=part, fin=last,
                                     po=[x.get('pw', 0), x.get('pl', 0)] if last and 'po' in x else None,
                                     cup=1 if last and x.get('cup') else 0, elo=x['e1']))
    cap = items(field(text, 'Captain'))
    if cap:
        x['cap'] = ', '.join(d for _, d, _ in cap)
    gm = items(field(text, 'GeneralManager'))
    if gm:
        x['gm'] = ', '.join(d for _, d, _ in gm)
    pl = link_text(field(text, 'PointsLeader'))
    if pl:
        x['ptl'] = pl[:60]
    ar = [a for a in items(field(text, 'Arena')) if not re.search(r'\d+\s*games?\)|game\)', a[2] + a[1])]
    ar = [a for a in ar if 'Stadium' not in a[1] or len(ar) == 1] or ar
    if ar:
        tgt, disp, note = ar[-1] if re.search(r'(dec|jan|feb|mar)', note := ar[0][2], re.I) and len(ar) > 1 else ar[0]
        tgt = tgt or arena_any.get(disp) or disp
        x['ar'] = tgt
        x['arn'] = disp
        arenas_needed.add(tgt)
    else:
        noarena += 1

# infoboxes without an arena: the team's arena in the nearest season (the Blues' 2024-25 on), or a known one
MANUAL_ARENA = {('MTW', 1918): 'Montreal Arena'}
for x in seasons:
    if 'ar' in x:
        continue
    if (x['id'], x['s']) in MANUAL_ARENA:
        x['ar'] = x['arn'] = MANUAL_ARENA[(x['id'], x['s'])]
        arenas_needed.add(x['ar'])
        continue
    near = [y for y in seasons if y['id'] == x['id'] and 'ar' in y]
    if near:
        y = min(near, key=lambda y: abs(y['s'] - x['s']))
        x['ar'], x['arn'] = y['ar'], y['arn']

out = []
for cid, c in coaches.items():
    ss = sorted(c['seasons'], key=lambda r: r['s'])
    out.append(dict(id=cid, name=c['name'], seasons=ss))
out.sort(key=lambda c: -len(c['seasons']))
json.dump(out, open(os.path.join(OUT, 'coaches.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
json.dump(seasons, open(os.path.join(OUT, 'seasons.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
open(os.path.join(RAW, 'arena_titles.txt'), 'w', encoding='utf8').write('\n'.join(sorted(arenas_needed)))
print('coaches', len(out), 'arenas', len(arenas_needed), 'seasons without arena', noarena,
      'without coach', sum(1 for x in seasons if 'co' not in x))
print('split unknown', sum(1 for c in out for s in c['seasons'] if s['part'] == 1))
