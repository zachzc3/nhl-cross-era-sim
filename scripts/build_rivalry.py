"""rivalries.json: KnowRivalry fan-survey rivalry points (CC BY-SA, "Data are free for use by others with attribution"):
[[team, rival, team's fans' points for the rival, rival's fans' points for the team], ...], biggest first.

python -I scripts/build_rivalry.py raw .     (after fetch_knowrivalry.py)
"""
import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from franchises import F

RAW, OUT = sys.argv[1], sys.argv[2]
slug = {}
for fid, (_, _, rows) in F.items():
    if rows[-1][1] is None:
        slug[re.sub(r'[^a-z0-9]+', '-', rows[-1][2].lower()).strip('-')] = fid
pairs = {}
for f in glob.glob(os.path.join(RAW, 'knowrivalry', '*-*.html')):
    team = slug.get(re.sub(r'-\d+$', '', os.path.basename(f)[:-5]))
    if not team:
        print('unknown page', f)
        continue
    t = open(f, encoding='utf8').read()
    for rv, a, _, b in re.findall(r'href="/team/[a-z0-9-]+/rival/([a-z0-9-]+)-\d+/".*?team-a-pts">([\d.]+)<.*?'
                                  r'total-pts">([\d.]+)<.*?team-b-pts">([\d.]+)<', t, flags=re.S):
        r = slug.get(rv)
        if r:
            key = tuple(sorted((team, r)))
            pts = (float(a), float(b)) if key[0] == team else (float(b), float(a))
            pairs[key] = list(key) + list(pts)
out = sorted(pairs.values(), key=lambda x: -(x[2] + x[3]))
json.dump(out, open(os.path.join(OUT, 'rivalries.json'), 'w'), separators=(',', ':'))
print(len(out), 'pairs; top', out[:5])
