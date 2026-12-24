"""Build the core data: games.json, seasons.json, series.json, champions.json, teams.json, meta.json.

python -I scripts/build.py raw .          build
python -I scripts/build.py raw . tune     random search of the Elo settings by log loss (prints the best)

Games: FiveThirtyEight nhl_elo.csv (CC BY 4.0) for 1917-18 to the 2023 Final (dates, teams, scores, OT/SO,
neutral and playoff flags only; 538's ratings are not read), Wikipedia team-season game logs (CC BY-SA 4.0) from 2023-24 on.
"""
import csv
import json
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import math
import os
import random
import sys
from collections import Counter, defaultdict
from datetime import date

from franchises import CODE538, ESPN, F, city, first, last, name, season_label
from wikilogs import games as wiki_games

RAW, OUT = sys.argv[1], sys.argv[2]
WIKI_FROM = 2024
# Elo settings, tuned by log loss on every game from 1930 (python -I scripts/build.py raw . tune)
P = dict(K=2.0, HFA=49.0, REG=0.34, NEW=1390.0, MOV=1.2, OTW=1.0, KP=0.9, KS=0.42)

# Stanley Cup winners before the NHL's playoff champion always took the Cup (1918-26: the NHL champion met the
# PCHA/WCHL champion). None: no Cup (1919, Spanish flu) or a non-NHL winner (1925 Victoria Cougars).
CUP_EARLY = {1918: 'TOR', 1919: None, 1920: 'OTS', 1921: 'OTS', 1922: 'TOR', 1923: 'OTS', 1924: 'MTL', 1925: None, 1926: 'MTM'}
CUP_NOTE = {1919: 'Final vs Seattle Metropolitans abandoned (Spanish flu)', 1925: 'Victoria Cougars (WCHL) won the Cup',
            1918: 'beat Vancouver Millionaires (PCHA)', 1920: 'beat Seattle Metropolitans (PCHA)', 1921: 'beat Vancouver Millionaires (PCHA)',
            1922: 'beat Vancouver Millionaires (PCHA)', 1923: 'beat Vancouver Maroons (PCHA) and Edmonton Eskimos (WCHL)',
            1924: 'beat Vancouver Maroons (PCHA) and Calgary Tigers (WCHL)', 1926: 'beat Victoria Cougars (WHL)'}


def correct(w):
    """apply scripts/corrections.json: results Wikipedia has wrong, taken from the NHL's own results (check_scores.py)"""
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'corrections.json'), encoding='utf-8') as f:
        fixes = json.load(f)
    at = {(r['date'], r['away'], r['home']): r for r in w}
    for c in fixes:
        k = (c['d'], c['a'], c['h'])
        r = at.get(k)
        if r is None:
            print('correction: game not found', k)
        elif (r['vs'], r['hs'], r['ot']) == (c['as'], c['hs'], c['ot']):
            print('correction: Wikipedia is right now, can be removed', k)
        else:
            r.update(vs=c['as'], hs=c['hs'], ot=c['ot'])


def load():
    g = []
    with open(os.path.join(RAW, 'dl538', 'nhl_elo.csv'), encoding='utf-8') as f:
        for x in csv.DictReader(f):
            s = int(x['season'])
            if s >= WIKI_FROM:
                continue
            h = CODE538.get(x['home_team_abbr'], x['home_team_abbr'])
            a = CODE538.get(x['away_team_abbr'], x['away_team_abbr'])
            if h == 'STE':
                h = 'OTS'
            if a == 'STE':
                a = 'OTS'
            if h == 'PHQ':
                h = 'PTP'
            if a == 'PHQ':
                a = 'PTP'
            g.append(dict(s=s, d=x['date'], h=h, a=a, hs=int(x['home_team_score']), as_=int(x['away_team_score']),
                          ot=x['ot'] or '', n=int(x['neutral']), po=int(x['playoff'])))
    w, issues = wiki_games(os.path.join(RAW, 'wiki_gamelogs.json'), WIKI_FROM)
    print('wiki games', len(w), issues)
    correct(w)
    for r in w:
        g.append(dict(s=r['season'], d=r['date'], h=r['home'], a=r['away'], hs=r['hs'], as_=r['vs'], ot=r['ot'],
                      n=r['neutral'], po=int(r['kind'] == 'po')))
    g.sort(key=lambda r: (r['d'], r['h']))
    return g


def games_per_team(g):
    c = Counter()
    for r in g:
        if not r['po']:
            c[(r['s'], r['h'])] += 1
            c[(r['s'], r['a'])] += 1
    per = defaultdict(list)
    for (s, t), n in c.items():
        per[s].append(n)
    # a season under way is a full one, not a short one: its games so far must not raise K
    return {s: max(sorted(v)[len(v) // 2], 82 if s >= WIKI_FROM else 0) for s, v in per.items()}


def run_elo(g, p, gpt, keep=False):
    elo, seen, last_s = {}, set(), None
    ll, n = 0.0, 0
    for r in g:
        s = r['s']
        if s != last_s:
            # offseason: a share of the way back to the mean
            if last_s is not None:
                m = sum(elo.values()) / len(elo)
                for t in elo:
                    elo[t] = elo[t] + p['REG'] * (1505 - elo[t]) if t in active else elo[t]
            last_s = s
            active = {x for x in (r['h'], r['a'])}
        active.update((r['h'], r['a']))
        for t in (r['h'], r['a']):
            if t not in elo:
                elo[t] = 1500.0 if s == 1918 or (s <= 1927 and t in ('HAM', 'BOS', 'MTM', 'PTP', 'NYA', 'NYR', 'CHI', 'DET')) else p['NEW']
        eh, ea = elo[r['h']], elo[r['a']]
        dr = eh - ea + (0 if r['n'] else p['HFA'])
        ph = 1 / (1 + 10 ** (-dr / 400))
        m = r['hs'] - r['as_']
        if m == 0:
            res = 0.5
        elif r['ot']:
            res = p['OTW'] if m > 0 else 1 - p['OTW']
        else:
            res = 1.0 if m > 0 else 0.0
        if s >= 1930:
            y = 0.5 if m == 0 else float(m > 0)
            ll -= y * math.log(ph) + (1 - y) * math.log(1 - ph)
            n += 1
        margin = 0 if r['ot'] else abs(m)
        wd = dr if m > 0 else -dr
        mult = ((1 + margin) ** p['MOV']) * (2.2 / (max(-400, wd) * 0.001 + 2.2)) if margin else 1.0
        k = p['K'] * min(3.0, (82 / gpt[s]) ** p['KS']) * (p['KP'] if r['po'] else 1)
        dlt = k * mult * (res - ph)
        elo[r['h']] = eh + dlt
        elo[r['a']] = ea - dlt
        if keep:
            r.update(eh=eh, ea=ea, dh=dlt, ph=ph)
    return ll / n


def tune(g, gpt):
    best = (run_elo(g, P, gpt), dict(P))
    print('start', best[0])
    rnd = random.Random(1)
    for it in range(400):
        q = dict(best[1])
        for k, (lo, hi) in dict(K=(1, 20), HFA=(10, 70), REG=(0.1, 0.6), NEW=(1350, 1520), MOV=(0, 1.2), OTW=(0.5, 1),
                                KP=(0.6, 2), KS=(0, 1)).items():
            if rnd.random() < 0.4:
                q[k] = min(hi, max(lo, q[k] + rnd.gauss(0, (hi - lo) / 8)))
        v = run_elo(g, q, gpt)
        if v < best[0]:
            best = (v, q)
            print(it, round(v, 5), {k: round(x, 3) for k, x in q.items()})
    print('best', best)


def series_of(g):
    """playoff series per season: pairs of teams, ordered by date; round = later of the two teams' series counts"""
    out = []
    by = defaultdict(list)
    for i, r in enumerate(g):
        if r['po']:
            by[r['s']].append(i)
    for s, idx in sorted(by.items()):
        pairs = {}
        for i in idx:
            r = g[i]
            k = tuple(sorted((r['h'], r['a'])))
            # 2020: the seeding round robin (one game per pair) is its own round 0
            pairs.setdefault(k, []).append(i)
        ser = sorted(pairs.items(), key=lambda kv: g[kv[1][0]]['d'])
        cnt = Counter()
        rows = []
        for k, ii in ser:
            rr = 0 if (s == 2020 and len(ii) == 1) else None
            if rr is None:
                rr = max(cnt[k[0]], cnt[k[1]]) + 1
                cnt[k[0]] = cnt[k[1]] = rr
            w, gl = Counter(), Counter()
            for i in ii:
                r = g[i]
                gl[r['h']] += r['hs']
                gl[r['a']] += r['as_']
                if r['hs'] > r['as_']:
                    w[r['h']] += 1
                elif r['as_'] > r['hs']:
                    w[r['a']] += 1
            a, b = k
            win = a if (w[a], gl[a]) > (w[b], gl[b]) else b
            done = s < WIKI_FROM or max(w[a], w[b]) >= 4
            rows.append(dict(s=s, r=rr, done=done, a=a, b=b, wa=w[a], wb=w[b], ga=gl[a], gb=gl[b], t=len(ii) - w[a] - w[b], win=win,
                             g=ii, d0=g[ii[0]]['d'], d1=g[ii[-1]]['d']))
        nr = 4 if s >= WIKI_FROM else max(x['r'] for x in rows)
        for x in rows:
            x['nr'] = nr
        for i in idx:
            r = g[i]
            k = tuple(sorted((r['h'], r['a'])))
            r['pr'] = next(x['r'] for x in rows if (x['a'], x['b']) == k)
        out += rows
    return out


def round_name(s, r, nr):
    if r == 0:
        return 'Qualifying round robin'
    back = nr - r
    if back == 0:
        return 'Stanley Cup Final' if s >= 1927 else 'NHL Final'
    if s >= 1982 and s != 2021:
        return ['Final', 'Conference final', 'Second round', 'First round', 'Qualifying round'][back]
    if s == 2021:
        return ['Final', 'Semifinal', 'Second round', 'First round'][back]
    return ['Final', 'Semifinal', 'Quarterfinal', 'First round', 'Preliminary round'][min(back, 4)]


def main():
    g = load()
    gpt = games_per_team(g)
    if sys.argv[3:] == ['tune']:
        tune(g, gpt)
        return
    ll = run_elo(g, P, gpt, keep=True)
    print('log loss', round(ll, 5))
    ser = series_of(g)
    cur = max(r['s'] for r in g)
    last_date = max(r['d'] for r in g)

    # team-seasons
    ts = {}
    def T(t, s):
        if (t, s) not in ts:
            ts[(t, s)] = dict(id=t, s=s, nm=name(t, s), w=0, l=0, t=0, otl=0, gf=0, ga=0, pw=0, pl=0, pgf=0, pga=0,
                              e0=None, e1=None, emax=-1e9, opp=0.0, ng=0, sow=0, sol=0)
        return ts[(t, s)]
    for r in g:
        for side, t, o, gf, ga, e, eo in (('h', r['h'], r['a'], r['hs'], r['as_'], r['eh'], r['ea']),
                                          ('a', r['a'], r['h'], r['as_'], r['hs'], r['ea'], r['eh'])):
            x = T(t, r['s'])
            post = e + (r['dh'] if side == 'h' else -r['dh'])
            if x['e0'] is None:
                x['e0'] = round(e)
            x['e1'] = round(post)
            x['emax'] = max(x['emax'], post)
            if r['po']:
                x['pgf'] += gf
                x['pga'] += ga
                if gf > ga:
                    x['pw'] += 1
                elif gf < ga:
                    x['pl'] += 1
                continue
            x['gf'] += gf
            x['ga'] += ga
            x['opp'] += eo
            x['ng'] += 1
            s = r['s']
            if gf > ga:
                x['w'] += 1
                if r['ot'] == 'SO':
                    x['sow'] += 1
            elif gf == ga:
                x['t'] += 1
            elif r['ot'] and s >= 2000:
                x['otl'] += 1
                if r['ot'] == 'SO':
                    x['sol'] += 1
            else:
                x['l'] += 1

    # points rating: per season, goals for each game as mu * attack(team) * defence(opponent) * home edge,
    # fitted by alternating updates with a light pull to average (2 games' worth)
    for s in sorted({r['s'] for r in g}):
        rows = [r for r in g if r['s'] == s and not r['po']]
        teams = sorted({r['h'] for r in rows} | {r['a'] for r in rows})
        mu = sum(r['hs'] + r['as_'] for r in rows) / (2 * len(rows))
        att = {t: 1.0 for t in teams}
        dfn = {t: 1.0 for t in teams}
        hfa = 1.0
        for _ in range(60):
            na, da = defaultdict(float), defaultdict(float)
            nd, dd = defaultdict(float), defaultdict(float)
            hn = hd = 0.0
            for r in rows:
                hh = 1 if r['n'] else hfa
                # home goals: att[h]*dfn[a]*hh ; away goals: att[a]*dfn[h]/hh
                na[r['h']] += r['hs']; da[r['h']] += mu * dfn[r['a']] * hh
                na[r['a']] += r['as_']; da[r['a']] += mu * dfn[r['h']] / hh
                nd[r['a']] += r['hs']; dd[r['a']] += mu * att[r['h']] * hh
                nd[r['h']] += r['as_']; dd[r['h']] += mu * att[r['a']] / hh
                if not r['n']:
                    hn += r['hs'] - r['as_']
            for t in teams:
                att[t] = (na[t] + 2 * mu) / (da[t] + 2 * mu)
                dfn[t] = (nd[t] + 2 * mu) / (dd[t] + 2 * mu)
            ma = sum(att.values()) / len(teams)
            md = sum(dfn.values()) / len(teams)
            for t in teams:
                att[t] /= ma
                dfn[t] /= md
            hfa = 1 + 0.5 * hn / max(1, sum(r['hs'] + r['as_'] for r in rows if not r['n']))
        for t in teams:
            x = ts[(t, s)]
            x['att'] = round(att[t], 4)
            x['dfn'] = round(dfn[t], 4)
            x['mu'] = round(mu, 3)

    # playoff finish
    champs = []
    seasons = sorted({r['s'] for r in g})
    by_s = defaultdict(list)
    for x in ser:
        by_s[x['s']].append(x)
    for s in seasons:
        rows = by_s.get(s, [])
        for x in rows:
            for t in (x['a'], x['b']):
                y = ts[(t, s)]
                lost = x['win'] != t
                if 'po' not in y or x['r'] >= y['po']:
                    y['po'] = x['r']
                    y['pout'] = 1 if lost and x['done'] else 0
                    y['popp'] = x['b'] if t == x['a'] else x['a']
        fin = [x for x in rows if x['r'] == x['nr'] and x['done']]
        nhl = fin[0]['win'] if fin else None
        cup = CUP_EARLY.get(s, nhl) if s < 1927 else nhl
        if fin:
            ru = fin[0]['a'] if fin[0]['win'] == fin[0]['b'] else fin[0]['b']
        else:
            ru = None
        champs.append(dict(s=s, cup=cup, nhl=nhl, ru=ru if s >= 1927 else None,
                           fs=f"{max(fin[0]['wa'], fin[0]['wb'])}–{min(fin[0]['wa'], fin[0]['wb'])}" if fin else '',
                           note=CUP_NOTE.get(s, ''), elo=ts[(cup, s)]['e1'] if cup else None))
        if cup:
            ts[(cup, s)]['cup'] = 1
    for s in seasons:
        ranked = sorted([x for x in ts.values() if x['s'] == s], key=lambda x: -x['e1'])
        for i, x in enumerate(ranked):
            x['rk'] = i + 1
        pts = sorted([x for x in ts.values() if x['s'] == s], key=lambda x: -(2 * x['w'] + x['t'] + x['otl']) / max(1, x['ng']))
        for i, x in enumerate(pts):
            x['prk'] = i + 1

    # compact games: column arrays
    tid = sorted(F)
    ix = {t: i for i, t in enumerate(tid)}
    d0 = date(1917, 1, 1).toordinal()
    ot_code = {'': 0, 'OT': 1, 'SO': 2}
    cols = dict(s=[], d=[], h=[], a=[], hs=[], as_=[], x=[], eh=[], ea=[], dh=[])
    for r in g:
        o = ot_code.get(r['ot'], 1)
        if r['ot'] and r['ot'][0].isdigit():
            o = 2 + int(r['ot'][0])  # 2OT=4, 3OT=5 ...
        cols['s'].append(r['s'])
        cols['d'].append(date(*map(int, r['d'].split('-'))).toordinal() - d0)
        cols['h'].append(ix[r['h']])
        cols['a'].append(ix[r['a']])
        cols['hs'].append(r['hs'])
        cols['as_'].append(r['as_'])
        # x: overtime code (0 none, 1 OT, 2 SO, 4+ multiple OT) + 10*neutral + 100*playoff round (+1)
        cols['x'].append(o + 10 * r['n'] + (100 * (r.get('pr', 0) + 1) if r['po'] else 0))
        cols['eh'].append(round(r['eh'], 1))
        cols['ea'].append(round(r['ea'], 1))
        cols['dh'].append(round(r['dh'], 2))
    cols['as'] = cols.pop('as_')
    json.dump(dict(t=tid, d0='1917-01-01', **cols), open(os.path.join(OUT, 'games.json'), 'w'), separators=(',', ':'))

    out_ts = []
    for (t, s), x in sorted(ts.items(), key=lambda kv: (kv[0][1], kv[0][0])):
        row = dict(id=t, s=s, nm=x['nm'], w=x['w'], l=x['l'], t=x['t'], otl=x['otl'], gp=x['ng'], gf=x['gf'], ga=x['ga'],
                   pts=2 * x['w'] + x['t'] + x['otl'], e0=x['e0'], e1=x['e1'], emax=round(x['emax']), rk=x['rk'], prk=x['prk'],
                   sos=round(x['opp'] / max(1, x['ng'])), att=x.get('att'), dfn=x.get('dfn'), mu=x.get('mu'))
        if x['sow'] or x['sol']:
            row['so'] = [x['sow'], x['sol']]
        if 'po' in x:
            row.update(po=x['po'], pout=x['pout'], popp=x['popp'], pw=x['pw'], pl=x['pl'])
        if x.get('cup'):
            row['cup'] = 1
        out_ts.append(row)
    json.dump(out_ts, open(os.path.join(OUT, 'seasons.json'), 'w'), separators=(',', ':'))
    json.dump([dict(s=x['s'], r=x['r'], nr=x['nr'], rn=round_name(x['s'], x['r'], x['nr']), a=x['a'], b=x['b'], wa=x['wa'],
                    wb=x['wb'], t=x['t'], ga=x['ga'], gb=x['gb'], win=x['win'], d0=x['d0'], d1=x['d1']) for x in ser if x['done']],
              open(os.path.join(OUT, 'series.json'), 'w'), separators=(',', ':'))
    json.dump(champs, open(os.path.join(OUT, 'champions.json'), 'w'), separators=(',', ':'))
    teams = []
    for t in tid:
        c1, c2, rows = F[t]
        played = [s for (tt, s) in ts if tt == t]
        teams.append(dict(id=t, c1=c1, c2=c2, names=[[a, b, n, c] for a, b, n, c in rows], first=min(played), last=max(played),
                          cur=rows[-1][1] is None, logo=(ESPN.get(t, t.lower()) if rows[-1][1] is None else None)))
    json.dump(teams, open(os.path.join(OUT, 'teams.json'), 'w'), separators=(',', ':'))
    # residual spread for the simulator: goal difference against the Elo gap (games from 1950)
    xs = [(r['eh'] - r['ea'] + (0 if r['n'] else P['HFA']), r['hs'] - r['as_']) for r in g if r['s'] >= 1950 and not r['ot']]
    b = sum(a * y for a, y in xs) / sum(a * a for a, y in xs)
    meta = dict(firstSeason=min(seasons), lastSeason=cur, lastDate=last_date, elo=P, logloss=round(ll, 5), gdPerElo=round(b, 5),
                games=len(g), seasons=len(seasons), mean=1505)
    json.dump(meta, open(os.path.join(OUT, 'meta.json'), 'w'), indent=1)
    print('games', len(g), 'team-seasons', len(out_ts), 'series', len(ser), 'goal diff per Elo', round(b, 5))
    print('champions since 2015', [(c['s'], c['cup']) for c in champs if c['s'] >= 2015])


if __name__ == '__main__':
    main()
