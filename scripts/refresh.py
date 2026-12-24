"""Weekly refresh of the current season: results, Elo, series, coaches and arena records. Works from a fresh clone.

python3 -I scripts/refresh.py                  # check, then update the site files
python3 -I scripts/refresh.py --dry-run        # check and report, change nothing
python3 -I scripts/refresh.py --since 2024     # also re-read earlier seasons (2023-24 on) from the NHL

Standard library only. Everything is built in raw/stage and checked there; the site files are only written if every
check passes.

- Results: the NHL's own schedule API, one request a week of the season, checked against its standings. Seasons before
  this one (or before --since) come from the games.json already in this repo and are never changed.
- Coaches, captain, general manager and points leader: the infoboxes of this season's 32 Wikipedia team articles. If they
  can't be read, the published ones are kept.
- Arenas, the draft, the fan map, rivalries and TV ratings are not re-read; arenas' home records are recounted.

Exit code 0: updated, or nothing new (the last line says which). Anything else: nothing was changed.
"""
import argparse
import concurrent.futures
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.request
from collections import defaultdict
from datetime import date, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
STAGE = os.path.join(ROOT, 'raw', 'stage')
RAW = os.path.join(STAGE, 'raw')
API = 'https://api-web.nhle.com/v1/'
DATA = ['games.json', 'seasons.json', 'series.json', 'champions.json', 'teams.json', 'meta.json', 'coaches.json', 'arenas.json']
SCHEDULE = 84                       # regular-season games a team, at most
LEAD = ('co', 'cap', 'gm', 'ptl', 'ar', 'arn')
CODE = {'VGK': 'VEG', 'ARI': 'UTA'}  # the NHL's codes that differ from the site's


def fail(msg):
    raise SystemExit(f'STOPPED, nothing changed: {msg}')


def load(folder, f):
    return json.load(open(os.path.join(folder, f), encoding='utf8'))


def save(f, o):
    json.dump(o, open(os.path.join(STAGE, f), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))


def nhl(path):
    for k in range(4):
        try:
            req = urllib.request.Request(API + path, headers={'User-Agent': 'sports-history-data-builder/1.0'})
            return json.loads(urllib.request.urlopen(req, timeout=60).read())
        except Exception as e:
            err = e
            time.sleep(3 * (k + 1))
    raise RuntimeError(f'could not read {API + path}: {err}')


def nhl_games(season):
    """Finished regular-season and playoff games, as build.load() gives them. Neutral means abroad: outdoor games in a
    team's own city stay home games, as in the rest of the data."""
    weeks, d = [], date(season - 1, 9, 15)
    while d <= min(date(season, 6, 30), date.today()):
        weeks.append(f'schedule/{d}')
        d += timedelta(7)
    with concurrent.futures.ThreadPoolExecutor(3) as x:
        got = list(x.map(nhl, weeks))
    out = {}
    for day in (day for w in got for day in w['gameWeek']):
        for g in day['games']:
            if g['gameType'] not in (2, 3) or g['gameState'] not in ('OFF', 'FINAL'):
                continue
            if g['season'] != (season - 1) * 10000 + season:
                fail(f"a game from another season: {g['id']}")
            h, a = (CODE.get(g[s]['abbrev'], g[s]['abbrev']) for s in ('homeTeam', 'awayTeam'))
            kind, period = g['gameOutcome']['lastPeriodType'], g['periodDescriptor']['number']
            ot = '' if kind == 'REG' else kind if kind == 'SO' or period <= 4 else f'{period - 3}OT'
            abroad = not re.match(r'(America|US|Canada)/', g['venueTimezone'])
            out[g['id']] = dict(s=season, d=day['date'], h=h, a=a, hs=g['homeTeam']['score'], as_=g['awayTeam']['score'], ot=ot,
                                n=int(g['neutralSite'] and abroad), po=int(g['gameType'] == 3))
    return list(out.values())


def published(G, before):
    """games.json rows before a season, back in build.load()'s form"""
    d0 = date.fromisoformat(G['d0'])
    out = []
    for i, s in enumerate(G['s']):
        if s < before:
            o = G['x'][i] % 10
            out.append(dict(s=s, d=(d0 + timedelta(G['d'][i])).isoformat(), h=G['t'][G['h'][i]], a=G['t'][G['a'][i]], hs=G['hs'][i],
                            as_=G['as'][i], ot={0: '', 1: 'OT', 2: 'SO'}.get(o, f'{o - 2}OT'), n=G['x'][i] // 10 % 10, po=int(G['x'][i] >= 100)))
    return out


def standings(cur, last, rows):
    """Compare this season's records with the NHL's standings on the last regular-season day played (they are empty on
    playoff dates); False if they can't be read. A team that pulls its goalie in overtime and loses forfeits the point, so
    the NHL counts a plain loss there: that is only reported."""
    try:
        got = nhl(f'standings/{last}')['standings']
    except RuntimeError as e:
        print(e)
        return False
    if not got:
        print(f'the NHL standings of {last} are empty')
        return False
    theirs = {CODE.get(t['teamAbbrev']['default'], t['teamAbbrev']['default']): (t['wins'], t['losses'], t['otLosses']) for t in got}
    ours = {r['id']: (r['w'], r['l'], r['otl']) for r in rows}
    bad = [(t, ours.get(t), theirs.get(t)) for t in ours.keys() | theirs.keys() if ours.get(t) != theirs.get(t)]
    for t, a, b in [x for x in bad if x[1] and x[2] and x[1][0] == x[2][0] and sum(x[1]) == sum(x[2])]:
        print(f'{t}: {a} here, {b} in the NHL standings (overtime losses counted differently)')
        bad.remove((t, a, b))
    if bad:
        fail(f'{len(bad)} records differ from the NHL standings of {last} (team, site, NHL): {bad[:3]}')
    return True


def leads(cur, mine):
    """This season's infoboxes, read by build_leads.py on these rows alone: ({team: fields}, coach rows) or None."""
    import franchises
    folder = os.path.join(RAW, 'leads')
    os.makedirs(folder)
    titles = os.path.join(folder, 'titles.txt')
    open(titles, 'w', encoding='utf8').write('\n'.join(f"{franchises.season_label(cur)} {r['nm']} season" for r in mine))
    json.dump(mine, open(os.path.join(folder, 'seasons.json'), 'w', encoding='utf8'))
    for args in (('fetch_wiki.py', 'titles', titles, os.path.join(folder, 'wiki_leads.json'), 'lead'), ('build_leads.py', folder, folder)):
        try:
            r = subprocess.run([sys.executable, '-I', os.path.join(HERE, args[0]), *args[1:]], capture_output=True, text=True,
                               encoding='utf8', timeout=400)
        except subprocess.TimeoutExpired:
            print(args[0], 'timed out')
            return None
        print((r.stdout + r.stderr).strip()[-600:])
        if r.returncode:
            return None
    got = {r['id']: {k: r[k] for k in LEAD[:4] if k in r} for r in load(folder, 'seasons.json')}
    return (got, load(folder, 'coaches.json')) if sum('co' in v for v in got.values()) >= 25 else None


def people(cur, since, seasons, oldS):
    """Put coaches and the other infobox fields back on the rebuilt rows; returns (coaches.json, changes, was Wikipedia read)."""
    pub = {(r['id'], r['s']): r for r in oldS}
    for r in seasons:
        r.update({k: pub[(r['id'], r['s'])][k] for k in LEAD if k in pub.get((r['id'], r['s']), {})})
    row = {(r['id'], r['s']): r for r in seasons}
    old = load(ROOT, 'coaches.json')
    fresh = leads(cur, [{k: v for k, v in r.items() if k not in LEAD} for r in seasons if r['s'] == cur])
    changes = []
    coaches = {c['id']: dict(c, seasons=[dict(x) for x in c['seasons']]) for c in old}
    if fresh:
        got, rows = fresh
        have = {t for t, v in got.items() if 'co' in v}
        for t, v in got.items():
            was = [c[0] for c in row[(t, cur)].get('co', [])]
            now = [c[0] for c in v['co']] if 'co' in v else was
            if was != now:
                changes.append(f"{row[(t, cur)]['nm']}: {', '.join(was) or 'none'} -> {', '.join(now)}")
            row[(t, cur)].update(v)
        for c in coaches.values():
            c['seasons'] = [x for x in c['seasons'] if x['s'] != cur or x['t'] not in have]
        for c in rows:
            e = coaches.setdefault(c['id'], dict(id=c['id'], name=c['name'], seasons=[]))
            e['seasons'] += [x for x in c['seasons'] if x['t'] in have]
    out = []
    for c in coaches.values():
        for x in c['seasons']:
            r = row[(x['t'], x['s'])]
            if x['s'] < since:
                continue
            if len(r.get('co', [])) == 1:
                x['rec'] = [r['w'], r['l'], r['t'] + r['otl']]
            x.update(po=[r.get('pw', 0), r.get('pl', 0)] if x['fin'] and 'po' in r else None, cup=int(bool(x['fin'] and r.get('cup'))), elo=r['e1'])
        if c['seasons']:
            c['seasons'].sort(key=lambda x: x['s'])
            out.append(c)
    out.sort(key=lambda c: -len(c['seasons']))
    return out, changes, bool(fresh)


def arenas(G, meta):
    """Home record and edge of each arena, counted as build_arenas.py does, for the published arenas and tenants."""
    A = load(ROOT, 'arenas.json')
    b = meta['gdPerElo']
    stat = defaultdict(lambda: [0, 0, 0, 0, 0.0, 0.0])
    for i, s in enumerate(G['s']):
        t = A['ts'].get(f"{G['t'][G['h'][i]]}|{s}")
        if G['x'][i] // 10 % 10 or not t:
            continue
        st, d = stat[t], G['hs'][i] - G['as'][i]
        st[0] += 1
        st[1 if d > 0 else 2 if d < 0 else 3] += 1
        st[4] += d
        st[5] += (G['eh'][i] - G['ea'][i]) * b
    for a in A['a']:
        g, w, l, t, gd, ex = stat[a['id']]
        a.update(g=g, w=w, l=l, t=t, edge=round((gd - ex) / g, 3) if g else None)
    return A


def sub_once(text, pattern, repl, what):
    text, n = re.subn(pattern, repl, text)
    if n != 1:
        fail(f'expected one {what}, found {n}')
    return text


def next_version(html):
    m = re.search(r"const DATA_V='(\d{8})([a-z])'", html)
    if not m:
        fail('DATA_V not found in index.html')
    today = date.today().strftime('%Y%m%d')
    return today + 'a' if m.group(1) < today else m.group(1) + chr(ord(m.group(2)) + 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--since', type=int, metavar='YEAR')
    opt = ap.parse_args()
    shutil.rmtree(STAGE, ignore_errors=True)
    os.makedirs(RAW)
    oldG, oldS, oldM = load(ROOT, 'games.json'), load(ROOT, 'seasons.json'), load(ROOT, 'meta.json')
    cur = oldM['lastSeason']
    since = min(opt.since or cur, cur)
    if since < 2024:
        fail('--since goes back to 2024 (2023-24); earlier seasons are from FiveThirtyEight')

    sys.argv = ['build.py', RAW, STAGE]
    sys.path.insert(0, HERE)
    import build
    try:
        new = [g for s in range(since, cur + 1) for g in nhl_games(s)]
    except RuntimeError as e:
        fail(e)
    unknown = {t for g in new for t in (g['h'], g['a'])} - set(build.F)
    if unknown:
        fail(f'unknown teams {sorted(unknown)}')
    was = published(oldG, cur + 1)
    games = sorted([g for g in was if g['s'] < since] + new, key=lambda g: (g['d'], g['h']))
    build.load = lambda: games
    build.main()
    G, S, meta = load(STAGE, 'games.json'), load(STAGE, 'seasons.json'), load(STAGE, 'meta.json')

    # earlier seasons are rebuilt the same, bar rounding on another computer
    n = sum(s < since for s in G['s'])
    if n != sum(s < since for s in oldG['s']) or any(G[k][:n] != oldG[k][:n] for k in ('s', 'd', 'h', 'a', 'hs', 'as', 'x')) \
            or any(abs(p - q) > 0.11 for k in ('eh', 'ea', 'dh') for p, q in zip(G[k][:n], oldG[k][:n])):
        fail(f'games before {since} would change')
    today = date.today().isoformat()
    if any(g['d'] > today or g['hs'] == g['as_'] or (g['ot'] and abs(g['hs'] - g['as_']) != 1) for g in new):
        fail('a game with an impossible date or score')
    for s in range(since, cur + 1):
        rows = [r for r in S if r['s'] == s]
        if len(rows) != 32 or max(r['gp'] for r in rows) > SCHEDULE or (s < cur and {r['gp'] for r in rows} != {82}):
            fail(f'{s}: {len(rows)} teams, {min(r["gp"] for r in rows)}-{max(r["gp"] for r in rows)} games each')
    last = meta['lastDate']
    checked = standings(cur, max(g['d'] for g in new if g['s'] == cur and not g['po']), [r for r in S if r['s'] == cur])

    key = lambda g: (g['d'], g['a'], g['h'])
    val = lambda g: (g['as_'], g['hs'], g['ot'], g['n'], g['po'])
    a, b = {key(g): g for g in was if g['s'] >= since}, {key(g): g for g in new}
    gone = [k for k in a if k not in b]
    if gone:
        fail(f'{len(gone)} published games are missing from the new data, e.g. {gone[0]}')
    added, fixed = [b[k] for k in sorted(b) if k not in a], [(a[k], b[k]) for k in sorted(a) if val(a[k]) != val(b[k])]

    coaches, changes, read = people(cur, since, S, oldS)
    oldRow = {(r['id'], r['s']): r for r in oldS}
    S = [oldRow[(r['id'], r['s'])] if r['s'] < since else r for r in S]
    save('seasons.json', S)
    save('coaches.json', coaches)
    save('arenas.json', arenas(G, meta))

    line = lambda g: f"{g['d']}  {g['a']} {g['as_']} at {g['h']} {g['hs']}{' ' + g['ot'] if g['ot'] else ''}{' (neutral)' if g['n'] else ''}{' (playoffs)' if g['po'] else ''}"
    print('\n=== Report ===')
    print(f'New games: {len(added)}')
    show = added[-12:] if since == cur else added
    print('\n'.join('  ' + line(g) for g in show) + ('\n  (the last 12)' if len(added) > len(show) else ''))
    for x, y in fixed:
        print(f'Corrected: {line(x)}  ->  {line(y)}')
    print('Records match the NHL standings' if checked else 'The NHL standings could not be read, so records were not checked')
    print(f'Coaches: {len(changes)} changes' if read else 'Wikipedia could not be read, so coaches were not updated')
    print('\n'.join('  ' + c for c in changes))
    if next(c for c in load(STAGE, 'champions.json') if c['s'] == cur)['cup']:
        print(f'SEASON OVER: the {cur} Stanley Cup is won, so the weekly schedule can stop.')
    if S == oldS and all(load(STAGE, f) == load(ROOT, f) for f in DATA):
        print(f'NOTHING NEW: data already runs through {last}')
        return
    pages = {}
    for f in ('index.html', os.path.join('src', '1_head.html')):
        pages[f] = open(os.path.join(ROOT, f), encoding='utf8', newline='').read()
    ver = next_version(pages['index.html'])
    pages = {f: sub_once(t, r"const DATA_V='[^']*'", f"const DATA_V='{ver}'", f'DATA_V in {f}') for f, t in pages.items()}
    readme = open(os.path.join(ROOT, 'README.md'), encoding='utf8', newline='').read()
    pages['README.md'] = sub_once(readme, r'\*\*Games\.\*\* [\d,]+ games', f"**Games.** {meta['games']:,} games", 'game count in the README')
    if opt.dry_run:
        print(f'DRY RUN: would update through {last}, DATA_V {ver}')
        return
    for f in DATA:
        shutil.copyfile(os.path.join(STAGE, f), os.path.join(ROOT, f))
    for f, t in pages.items():
        open(os.path.join(ROOT, f), 'w', encoding='utf8', newline='').write(t)
    print(f'UPDATED: games through {last}, DATA_V {ver}')


if __name__ == '__main__':
    main()
