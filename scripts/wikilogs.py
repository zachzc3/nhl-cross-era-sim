"""Read the game logs of Wikipedia team-season articles (raw/wiki_gamelogs.json, from fetch_wiki.py).

Every game appears on both teams' pages. Rows carry NHL.com game ids (in the recap link), which say whether a game is
preseason (01), regular season (02) or playoffs (03, with round, series and game number) and pair the two pages' rows.
Only the date, the two teams, the score, overtime/shootout and the game id are read.
"""
import json
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import re
import sys
from collections import Counter, defaultdict

from franchises import F, name, season_label

MONTHS = {m: i + 1 for i, m in enumerate(['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
                                           'september', 'october', 'november', 'december'])}
NEUTRAL = ('stockholm', 'prague', 'tampere', 'avicii', 'nokia arena', 'o2 arena', 'helsinki', 'melbourne', 'berlin',
           'global series', 'mexico city')


def clean(s):
    s = re.sub(r'<ref[^>]*/>', '', s)
    s = re.sub(r'<ref.*?</ref>', '', s, flags=re.S)
    s = re.sub(r'<ref.*$', '', s)
    s = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', s)
    s = re.sub(r'\[https?://\S+\s+([^\]]*)\]', r'\1', s)
    s = re.sub(r'\{\{(?:nowrap|small|nobr)\|([^{}]*)\}\}', r'\1', s, flags=re.I)
    s = re.sub(r'\{\{[^{}]*\}\}', '', s)
    s = re.sub(r"'''?", '', s)
    s = re.sub(r'<[^>]+>', ' ', s)
    return s.replace('&nbsp;', ' ').strip()


def aliases(season):
    """short names used in the logs -> franchise id, for teams active that season"""
    al = {}
    for fid in F:
        n = name(fid, season)
        if not n or F[fid][2][0][0] > season:
            continue
        rows = F[fid][2]
        if rows[-1][1] is not None and rows[-1][1] < season:
            continue
        nick = n.split(' ')[-1]
        city = n[: -len(nick) - 1]
        for k in (n, city, nick, n.replace('é', 'e')):
            al[k.lower()] = fid
    extra = {'ny rangers': 'NYR', 'n.y. rangers': 'NYR', 'ny islanders': 'NYI', 'n.y. islanders': 'NYI', 'new york r': 'NYR',
             'new york i': 'NYI', 'la': 'LAK', 'l.a.': 'LAK', 'montréal': 'MTL', 'st louis': 'STL', 'tampa': 'TBL',
             'utah hc': 'UTA', 'utah': 'UTA', 'arizona': 'UTA', 'vegas': 'VEG', 'las vegas': 'VEG', 'columbus': 'CBJ',
             'ottawa': 'OTT', 'winnipeg': 'WPG', 'florida': 'FLA', 'carolina': 'CAR', 'colorado': 'COL', 'minnesota': 'MIN',
             'dallas': 'DAL', 'calgary': 'CGY', 'edmonton': 'EDM', 'seattle': 'SEA', 'anaheim': 'ANA', 'nashville': 'NSH',
             'new jersey': 'NJD', 'washington': 'WSH', 'pittsburgh': 'PIT', 'philadelphia': 'PHI', 'buffalo': 'BUF',
             'boston': 'BOS', 'toronto': 'TOR', 'montreal': 'MTL', 'detroit': 'DET', 'chicago': 'CHI', 'vancouver': 'VAN',
             'san jose': 'SJS', 'los angeles': 'LAK', 'st. louis': 'STL', 'tampa bay': 'TBL'}
    al.update(extra)
    al.pop('new york', None)
    return al


def team_of(cell_raw, season, al):
    m = re.search(r'\[\[\s*(\d{4})[–-]\d{2,4} ([^|\]]+?) season', cell_raw)
    if m:
        full = m.group(2).strip().lower()
        if full in al:
            return al[full]
    t = clean(cell_raw)
    t = re.sub(r'^(@|at|vs\.?|v\.)\s*', '', t, flags=re.I).strip().lower()
    t = re.sub(r'\s*\(.*\)$', '', t)
    return al.get(t)


def header_cols(line):
    if line.lower().startswith('{{game log section start'):
        parts = [p.strip() for p in line.strip('{}').split('|')[1:]]
        cols = [p for p in parts if '=' not in p and p]
        return [c.lower() for c in cols]
    cells = [c.strip().lower() for c in re.split(r'!!|\|\|', line.lstrip('!'))]
    return cells


# seasons whose regular schedule began in September; in every other season September games are preseason
SEPT_OPENER = {2027: '2026-09-29'}


def parse_page(title, text):
    m = re.match(r'(\d{4})[–-](\d{2,4}) (.+) season', title)
    start = int(m.group(1))
    season = start + 1
    me_name = m.group(3)
    al = aliases(season)
    me = al.get(me_name.lower())
    rows = []
    cols = None
    kind = 'reg'
    for line in text.split('\n'):
        s = line.strip()
        low = s.lower()
        if s.startswith('==') or ('colspan' in low and s.startswith('!')) or low.startswith('{{game log section start'):
            if 'pre-season' in low or 'preseason' in low or 'exhibition' in low:
                kind = 'pre'
            elif re.search(r'\b(playoffs?|round|finals?|stanley cup)\b', re.sub(r'style=[^|]*', '', low)):
                kind = 'po'
            elif 'game log' in low or 'regular season' in low or re.search(r'(october|november|december|january|february|march|april):', low):
                kind = 'reg'
        if low.startswith('{{game log section start') or (s.startswith('!') and 'date' in low and 'score' in low):
            cols = header_cols(s)
            continue
        if not cols or not s.startswith('|') or s.startswith('|-') or s.startswith('|}') or '||' not in s:
            continue
        cells = [c.strip() for c in s[1:].split('||')]
        if len(cells) < 4:
            continue
        gid = re.search(r'(?:gamecenter/[^\s|]*?/|NHL recap\|)(\d{4})(0[123])(\d{4})', s)
        if gid:
            gkind = {'01': 'pre', '02': 'reg', '03': 'po'}[gid.group(2)]
            gnum = gid.group(1) + gid.group(2) + gid.group(3)
        else:
            gkind, gnum = kind, None
        if gkind == 'pre':
            continue
        c = dict(zip(cols, cells))
        date = clean(c.get('date', ''))
        dm = re.match(r'([A-Za-z]+)\.?\s+(\d{1,2})', date)
        if not dm or dm.group(1).lower()[:3] not in [k[:3] for k in MONTHS]:
            continue
        mon = [v for k, v in MONTHS.items() if k[:3] == dm.group(1).lower()[:3]][0]
        yr = start if mon >= 8 else season
        iso = f'{yr}-{mon:02d}-{int(dm.group(2)):02d}'
        if mon == 9 and iso < SEPT_OPENER.get(season, '9999'):
            continue  # preseason
        sc = re.search(r'(\d+)\s*[–\-−—�]+\s*(\d+)', clean(c.get('score', '')))
        if not sc:
            continue  # not played yet
        g1, g2 = int(sc.group(1)), int(sc.group(2))
        ot = clean(c.get('ot', '')).upper().replace(' ', '')
        ot = ot if re.fullmatch(r'\d?OT|SO', ot) else ''
        if 'visitor' in c or 'away' in c:
            v = team_of(c.get('visitor', c.get('away', '')), season, al)
            h = team_of(c.get('home', ''), season, al)
            if v is None or h is None:
                continue
            vs, hs = g1, g2
        elif 'opponent' in c:
            raw = c['opponent']
            opp = team_of(raw, season, al)
            if opp is None:
                continue
            away = bool(re.match(r"\s*('')?\s*(@|at\b)", clean_keep(raw)))
            # opponent-style tables give the page's own team's score first
            if away:
                v, h, vs, hs = me, opp, g1, g2
            else:
                v, h, vs, hs = opp, me, g2, g1
        else:
            continue
        neutral = int(any(k in s.lower() for k in NEUTRAL))
        rows.append(dict(season=season, date=iso, home=h, away=v, hs=hs, vs=vs, ot=ot, kind=gkind, gid=gnum,
                         neutral=neutral, page=me))
    return rows


def clean_keep(s):
    return re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', s)


def games(path, first=2024):
    pages = json.load(open(path, encoding='utf8'))['pages']
    allrows = []
    for t, p in pages.items():
        allrows += parse_page(t, p['text'])
    # pair the two pages' rows by date and teams (the recap links are sometimes copied from the wrong game, so ids only
    # tell the kind of game); rows left alone are matched to a lone row with the same teams and score within two days
    by = defaultdict(list)
    for r in allrows:
        by[(r['date'], r['home'], r['away'])].append(r)
    out, issues, lone = [], Counter(), []
    for k, rs in by.items():
        seen = {}
        for r in rs:
            seen.setdefault(r['page'], r)
        rs = list(seen.values())
        if len(rs) >= 2:
            a, b = rs[:2]
            r = a if a['page'] == a['home'] else b
            if (a['hs'], a['vs']) != (b['hs'], b['vs']):
                issues['score differs'] += 1
            if a['kind'] != b['kind']:
                r['kind'] = 'po' if 'po' in (a['kind'], b['kind']) and r['date'][5:7] in ('04', '05', '06', '07', '08', '09') else 'reg'
            out.append(r)
        else:
            lone.append(rs[0])
    from datetime import date as D
    dd = lambda x: D(*map(int, x.split('-'))).toordinal()
    used = set()
    for i, a in enumerate(lone):
        if i in used:
            continue
        for j in range(i + 1, len(lone)):
            b = lone[j]
            if j in used or a['page'] == b['page'] or {a['home'], a['away']} != {b['home'], b['away']}:
                continue
            if abs(dd(a['date']) - dd(b['date'])) <= 2 and sorted((a['hs'], a['vs'])) == sorted((b['hs'], b['vs'])):
                used.update((i, j))
                r = a if a['page'] == a['home'] else b
                issues['date or site differs'] += 1
                out.append(r)
                break
        else:
            issues['one page only'] += 1
            out.append(a)
    out.sort(key=lambda r: (r['date'], r['home']))
    return [r for r in out if r['season'] >= first], dict(issues)


if __name__ == '__main__':
    g, iss = games(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 2023)
    print(len(g), iss)
    print(Counter((r['season'], r['kind']) for r in g))
