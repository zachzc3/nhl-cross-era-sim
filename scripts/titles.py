"""Write the lists of Wikipedia titles the build fetches (one title per line, into raw/).

python -I scripts/titles.py seasons     raw/season_titles.txt   every team-season article ("1983–84 Edmonton Oilers season"), from seasons.json
python -I scripts/titles.py gamelogs    raw/gamelog_titles.txt  today's teams' season articles from 2022–23 on (their game logs)
python -I scripts/titles.py drafts      raw/draft_titles.txt    "1963 NHL amateur draft" ... "1978 ...", "1979 NHL entry draft" ...
python -I scripts/titles.py teams       raw/team_titles.txt     today's 32 franchises (for page views)
python -I scripts/titles.py clubcities  raw/club_city.json and raw/city_titles.txt: each amateur club's city, from its infobox
                                        (raw/wiki_clubs.json), for clubs whose own article has no coordinates
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from franchises import F, name, season_label  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAST_DRAFT = 2026


def write(path, rows):
    open(os.path.join(ROOT, path), 'w', encoding='utf8').write('\n'.join(rows))
    print(path, len(rows))


mode = sys.argv[1]
if mode == 'seasons':
    s = json.load(open(os.path.join(ROOT, 'seasons.json'), encoding='utf8'))
    write('raw/season_titles.txt', [f"{season_label(r['s'])} {r['nm']} season" for r in s])
elif mode == 'gamelogs':
    write('raw/gamelog_titles.txt', [f'{season_label(y)} {name(f, y)} season' for y in range(2023, LAST_DRAFT + 2)
                                     for f, (c1, c2, rows) in F.items() if rows[-1][1] is None and rows[0][0] <= y])
elif mode == 'drafts':
    write('raw/draft_titles.txt', [f'{y} NHL amateur draft' for y in range(1963, 1979)] +
          [f'{y} NHL entry draft' for y in range(1979, LAST_DRAFT + 1)])
elif mode == 'teams':
    write('raw/team_titles.txt', [rows[-1][2] for f, (c1, c2, rows) in F.items() if rows[-1][1] is None])
elif mode == 'clubcities':
    p = json.load(open(os.path.join(ROOT, 'raw/wiki_clubs.json'), encoding='utf8'))['pages']
    city = {}
    for k, v in p.items():
        m = re.search(r'\n\s*\|\s*(?:city|location)\s*=(.*)', v['text'])
        if not m:
            continue
        s = re.sub(r'<ref.*', '', m.group(1))
        lk = re.search(r'\[\[([^|\]]+)', s)
        if lk:
            city[k] = lk.group(1).strip()
    json.dump(city, open(os.path.join(ROOT, 'raw/club_city.json'), 'w', encoding='utf8'), ensure_ascii=False)
    write('raw/city_titles.txt', sorted(set(city.values())))
