"""Read every NHL amateur (1963-78) and entry (1979 on) draft article (raw/wiki_draft.json) into raw/draft_rows.json,
and list the amateur clubs' article titles in raw/club_titles.txt (for their coordinates).

python -I scripts/parse_draft.py raw
Wikipedia text is CC BY-SA 4.0.
"""
import json
import os
import re
import sys
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from franchises import F

RAW = sys.argv[1]
pages = json.load(open(os.path.join(RAW, 'wiki_draft.json'), encoding='utf8'))['pages']
ROUNDS = {w: i + 1 for i, w in enumerate(['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
                                           'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen',
                                           'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three',
                                           'twenty-four', 'twenty-five'])}
FLAG = {'CAN': 'Canada', 'USA': 'United States', 'SWE': 'Sweden', 'FIN': 'Finland', 'RUS': 'Russia', 'CZE': 'Czech Republic',
        'SVK': 'Slovakia', 'TCH': 'Czechoslovakia', 'URS': 'Soviet Union', 'SUI': 'Switzerland', 'GER': 'Germany',
        'FRG': 'West Germany', 'GDR': 'East Germany', 'LAT': 'Latvia', 'BLR': 'Belarus', 'UKR': 'Ukraine', 'NOR': 'Norway',
        'DEN': 'Denmark', 'AUT': 'Austria', 'SLO': 'Slovenia', 'KAZ': 'Kazakhstan', 'FRA': 'France', 'GBR': 'United Kingdom',
        'POL': 'Poland', 'LTU': 'Lithuania', 'EST': 'Estonia', 'JPN': 'Japan', 'ITA': 'Italy', 'NED': 'Netherlands',
        'HUN': 'Hungary', 'CRO': 'Croatia', 'KOR': 'South Korea', 'AUS': 'Australia', 'SCO': 'United Kingdom', 'ENG': 'United Kingdom',
        'JAM': 'Jamaica', 'NGA': 'Nigeria', 'BRA': 'Brazil', 'CHN': 'China', 'YUG': 'Yugoslavia', 'ROU': 'Romania',
        'SRB': 'Serbia', 'BUL': 'Bulgaria', 'BEL': 'Belgium', 'TPE': 'Taiwan', 'ISR': 'Israel', 'RSA': 'South Africa',
        'KEN': 'Kenya', 'VEN': 'Venezuela', 'MEX': 'Mexico', 'CIS': 'Russia', 'BRN': 'Brunei', 'HKG': 'Hong Kong',
        'TAN': 'Tanzania', 'PAR': 'Paraguay', 'IRL': 'Ireland', 'SUN': 'Soviet Union'}
COUNTRY_FIX = {'Czechia': 'Czech Republic', 'Great Britain': 'United Kingdom', 'England': 'United Kingdom',
               'Scotland': 'United Kingdom', 'Wales': 'United Kingdom', 'Northern Ireland': 'United Kingdom'}


def team_id(name, year):
    name = re.sub(r'\s+', ' ', name).strip()
    name = re.sub(r'\s*via .*$|^\|\s*', '', name).strip()
    name = {'New Jersey': 'New Jersey Devils', 'California Seals': 'Oakland Seals', 'Chicago Blackhwaks': 'Chicago Blackhawks',
            'NY Rangers': 'New York Rangers'}.get(name, name)
    best = None
    for fid, (_, _, rows) in F.items():
        for a, b, n, c in rows:
            if n.lower() == name.lower() or (n == 'Chicago Blackhawks' and name == 'Chicago Black Hawks'):
                d = 0 if (year >= a - 1 and (b is None or year <= b)) else min(abs(year - a), abs(year - (b or 3000)))
                if best is None or d < best[0]:
                    best = (d, fid)
    return best[1] if best else None


def clean(s):
    s = re.sub(r'<!--.*?-->', '', s, flags=re.S)
    s = re.sub(r'<ref[^>]*/>', '', s)
    s = re.sub(r'<ref[^>]*>.*?</ref>|<sup>.*?</sup>', '', s, flags=re.S)
    return s


def link(s):
    m = re.search(r'\[\[([^|\]]+)(?:\|([^\]]+))?\]\]', s)
    if not m:
        return None, re.sub(r'\{\{[^}]*\}\}|<[^>]+>|\(.*?\)', '', s).strip()
    return m.group(1).strip(), (m.group(2) or m.group(1)).strip()


def nation(cell):
    m = re.search(r'\{\{\s*flag\w*\s*\|\s*([^|}]+)', cell, re.I)
    if m:
        c = m.group(1).strip()
        c = FLAG.get(c, c)
        return COUNTRY_FIX.get(c, c)
    m = re.search(r'\{\{\s*([A-Z]{3})\s*(?:\||\}\})', cell)
    if m:
        return FLAG.get(m.group(1), m.group(1))
    t = re.sub(r'\{\{[^}]*\}\}|\[\[|\]\]', '', cell).strip()
    return COUNTRY_FIX.get(t, t) or None


rows, clubs, bad = [], Counter(), Counter()
for title, p in sorted(pages.items()):
    year = int(title[:4])
    text = clean(p['text'])
    rnd = None
    lines = text.split('\n')
    cur = None
    pending = []

    def flush():
        global cur
        if not cur:
            return
        cells = cur['cells']
        if len(cells) >= 4 and rnd:
            pl, pos, nat, team, club = cells[0], '', cells[1], cells[2], cells[3]
            pm = re.search(r'\(\s*(?:\[\[[^\]|]*\|)?([CDGLRWF/]{1,4})\]?\]?\s*\)', pl)
            pos = pm.group(1) if pm else ''
            ptgt, pname = link(pl)
            tgt, tname = link(team)
            fid = team_id(tname, year)
            ctgt, cname = link(club)
            lg = re.findall(r'\(([^()]*)\)\s*$', re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', club).strip())
            if fid is None:
                bad[tname] += 1
            else:
                rows.append(dict(y=year, r=rnd, p=cur['n'], name=pname, pt=ptgt, pos=pos, nat=nation(nat), t=fid, club=cname,
                                 ct=ctgt, lg=(lg[0].strip() if lg else '')[:30]))
                if ctgt:
                    clubs[ctgt] += 1
        cur = None

    for ln in lines:
        s = ln.strip()
        m = re.match(r'=+\s*Round ([a-z\-]+)\s*=+', s, re.I)
        if m:
            flush()
            rnd = ROUNDS.get(m.group(1).lower())
            continue
        if s.startswith('=='):
            flush()
            if not re.match(r'=+\s*Round', s, re.I):
                rnd = rnd if s.startswith('===') and rnd else (None if 'round' not in s.lower() else rnd)
            continue
        if s.startswith('|}'):
            flush()
            continue
        m = re.match(r'[!|]\s*(\d+)\s*$', s)
        if m and (cur is None or not cur['cells']):
            flush()
            cur = dict(n=int(m.group(1)), cells=[])
            continue
        if cur is None:
            continue
        if s.startswith('|-'):
            flush()
            continue
        if s.startswith('|'):
            body = s[1:]
            # a cell may start with a style ("style=...| text")
            for c in body.split('||'):
                c = c.strip()
                mm = re.match(r'^(?:style|bgcolor|align)\s*=\s*"[^"]*"\s*\|(.*)$', c)
                if mm:
                    c = mm.group(1)
                cur['cells'].append(c.strip())
    flush()

json.dump(rows, open(os.path.join(RAW, 'draft_rows.json'), 'w', encoding='utf8'), ensure_ascii=False)
open(os.path.join(RAW, 'club_titles.txt'), 'w', encoding='utf8').write('\n'.join(sorted(clubs)))
print('picks', len(rows), 'clubs', len(clubs), 'unmatched teams', bad.most_common(10))
print(Counter(r['y'] for r in rows).most_common()[-8:])
print(Counter(r['nat'] for r in rows).most_common(15))
