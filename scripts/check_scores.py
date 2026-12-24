"""Compare every finished game of the current season in games.json with the NHL's own results.

python -I scripts/check_scores.py .        exit code 1 if any score, winner, OT/SO flag or game differs
                                           (games from the last two days that Wikipedia lacks so far are only listed)

One request per week of the season to the NHL's public schedule API. Wrong scores on Wikipedia go in
scripts/corrections.json, which build.py applies.
"""
import json
import os
import sys
import time
import urllib.request
from datetime import date, timedelta

SITE = sys.argv[1]
UA = 'sports-history-site-builder/1.0'
G = json.load(open(os.path.join(SITE, 'games.json'), encoding='utf-8'))
cur = max(G['s'])
d0 = date.fromisoformat(G['d0'])
OT = {0: 'REG', 1: 'OT', 2: 'SO'}
ours = {}
for i, s in enumerate(G['s']):
    if s == cur:
        o = G['x'][i] % 10
        ours[((d0 + timedelta(G['d'][i])).isoformat(), G['t'][G['a'][i]], G['t'][G['h'][i]])] = (G['as'][i], G['hs'][i], OT.get(o, 'OT'))
# start in mid-September whatever our first game is, so a missing opening week shows up
first, last = f'{cur - 1}-09-15', max(k[0] for k in ours)

theirs = {}
d = date.fromisoformat(first)
while d.isoformat() <= last:
    req = urllib.request.Request(f'https://api-web.nhle.com/v1/schedule/{d}', headers={'User-Agent': UA})
    week = json.load(urllib.request.urlopen(req, timeout=30))['gameWeek']
    for day in week:
        for g in day['games']:
            if g['gameType'] in (2, 3) and g['gameState'] in ('OFF', 'FINAL') and day['date'] <= last:
                theirs[(day['date'], g['awayTeam']['abbrev'], g['homeTeam']['abbrev'])] = (
                    g['awayTeam']['score'], g['homeTeam']['score'], g['gameOutcome']['lastPeriodType'])
    d += timedelta(7)
    time.sleep(0.3)

# the NHL's codes that differ from ours
CODE = {'VGK': 'VEG'}
theirs = {(k[0], CODE.get(k[1], k[1]), CODE.get(k[2], k[2])): v for k, v in theirs.items()}
bad = late = 0
recent = (date.fromisoformat(last) - timedelta(1)).isoformat()
for k in sorted(ours.keys() | theirs.keys()):
    if k not in ours and k[0] >= recent:
        late += 1
        print(k[0], k[1], '@', k[2], 'not on Wikipedia yet')
    elif ours.get(k) != theirs.get(k):
        bad += 1
        print(k[0], k[1], '@', k[2], 'site', ours.get(k), 'NHL', theirs.get(k))
print(len(ours), 'site games,', len(theirs), 'NHL games,', bad, 'differences,', late, 'not in yet')
sys.exit(1 if bad else 0)
