"""ratings.json: U.S. audiences of the Stanley Cup Final (every game since 2006, network averages 1995-2004, the most
watched Final games back to 1966), the Winter Classic's U.S. audiences, and the Canadian Final audiences the article gives,
from Wikipedia's "Stanley Cup Final television ratings" and "NHL Winter Classic" (Nielsen figures as those articles quote them).

python -I scripts/build_ratings.py raw .    (raw/tv/wiki_tv.json from fetch_wiki.py titles raw/tv/titles.txt raw/tv/wiki_tv.json)
Wikipedia text is CC BY-SA 4.0.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from franchises import F

RAW, OUT = sys.argv[1], sys.argv[2]
pages = json.load(open(os.path.join(RAW, 'tv', 'wiki_tv.json'), encoding='utf8'))['pages']
LINK = re.compile(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]')


def fid(name, year):
    for k, (_, _, rows) in F.items():
        for a, b, n, c in rows:
            if n == name and year + 1 >= a and (b is None or year <= b + 1):
                return k
    for k, (_, _, rows) in F.items():
        for a, b, n, c in rows:
            if n == name:
                return k
    return None


def strip(s):
    s = re.sub(r'<ref[^>]*/>', '', s)
    return re.sub(r'<ref[^>]*>.*?</ref>', '', s, flags=re.S)


def num(s):
    m = re.search(r'(\d+(?:\.\d+)?)', s)
    return float(m.group(1)) if m else None


def cell(c):
    # a game cell: rating, then the viewers in brackets (M or K) -> [rating, viewers in millions]
    c = re.sub(r'^[^|]*style=[^|]*\|', '', c).strip()
    if re.search(r'no game|n/?a|^-?$', c, re.I):
        return None
    v = re.search(r'\(\s*(\d+(?:\.\d+)?)\s*([MK])', c)
    r = re.search(r'^\s*(\d+(?:\.\d+)?)', c.replace("''", ''))
    rating = float(r.group(1)) if r else None
    viewers = (float(v.group(1)) / (1000 if v.group(2) == 'K' else 1)) if v else None
    if rating is None and viewers is None:
        return None
    return [rating, viewers]


def disp_links(s):
    return [(m.group(2) or m.group(1)).strip() for m in re.finditer(r'\[\[([^|\]]+)(?:\|([^\]]+))?\]\]', s)]


t = strip(pages['Stanley Cup Final television ratings']['text'])
finals = []
body = t[: t.find('Most watched games')]
for chunk in re.split(r'\n\|-', body):
    lines = [l.strip() for l in chunk.strip().split('\n') if l.strip()[:1] in '|!']
    if not lines:
        continue
    m = re.match(r'\|\s*\[\[(\d{4}) Stanley Cup Finals?\|\d{4}\]\]', lines[0])
    if m:
        y = int(m.group(1))
        cells = [l[1:] for l in lines]
        if len(cells) < 4 or 'colspan="10"' in cells[1]:
            continue
        net = re.sub(r'<br\s*/?>', ' / ', LINK.sub(r'\1', cells[1])).strip()
        names = disp_links(cells[2])
        wins = re.findall(r'\]\]\s*(\d)', cells[2])
        avg = cell(cells[3])
        games = []
        for c in cells[4:]:
            if 'colspan' in c or re.match(r'\s*[\d.]+M\s*$', c):
                break
            games.append(cell(c))
            if len(games) == 7:
                break
        while games and games[-1] is None:
            games.pop()
        finals.append(dict(y=y, net=net, teams=[[fid(n, y), int(w)] for n, w in zip(names, wins)], avg=avg, g=games))
        continue
    m = re.match(r'\|\s*\{\{scfy\|(\d{4})\}\}', lines[0])
    if m and len(lines) >= 4:
        y = int(m.group(1))
        names = disp_links(lines[1])
        rating = re.search(r"(\d+(?:\.\d+)?)'*\s*$", lines[3])
        net = ('ABC' if y >= 2000 else 'Fox') + ' (games ' + re.sub(r'\s+', ' ', lines[2][1:]).strip() + ')'
        finals.append(dict(y=y, net=net, teams=[[fid(n, y), None] for n in names],
                           avg=[float(rating.group(1)) if rating else None, None], g=[]))
finals.sort(key=lambda r: r['y'])

# the most watched U.S. Final games (back to 1966)
top = []
seg = t[t.find('Most watched Stanley Cup Final games'): t.find('game seven viewership')]
for line in re.findall(r'\n#\s*(.*)', seg):
    line = LINK.sub(r'\1', line)
    m = re.match(r'([A-Z][a-z]+ \d{1,2}, (\d{4})),\s*(.*?)\s*[–\-—]\s*game (\w+),\s*([\d.]+) million,\s*([\d.]+) rating.*?\b(CBS|NBC|ABC|Fox|FOX|NBCSN|TNT)\b', line)
    if m:
        top.append(dict(d=m.group(1), y=int(m.group(2)), m=m.group(3), g=m.group(4), v=float(m.group(5)), r=float(m.group(6)),
                        net=m.group(7)))

w = strip(pages['NHL Winter Classic']['text'])
k = w.find('{|', w.find('Television ratings'))
wc = []
for y, r, v, net in re.findall(r'\|\[\[(\d{4}) NHL Winter Classic\|\d{4}\]\]\s*\|\|([^|]*)\|\|([^|]*)\|\|(.*?)(?:\|\||\n)', w[k:]):
    wc.append(dict(y=int(y), rating=num(r), viewers=num(v), net=LINK.sub(r'\1', net).strip()))

ca = []
j = t.find('Canadian television')
for y, body in re.findall(r'\*\s*\{\{scfy\|(\d{4})\}\}\s*[–\-—]\s*(.*)', t[j:]):
    body = LINK.sub(r'\1', body)
    body = re.sub(r'\{\{[Nn]owrap\|([^}]*)\}\}', r'\1', body)
    body = re.sub(r"\{\{[^}]*\}\}|'''?", '', body).strip()
    ca.append(dict(y=int(y), text=body[:400]))
ca.sort(key=lambda r: r['y'])

json.dump(dict(finals=finals, wc=wc, ca=ca, top=top), open(os.path.join(OUT, 'ratings.json'), 'w', encoding='utf8'),
          ensure_ascii=False, separators=(',', ':'))
print('finals', len(finals), 'with avg viewers', sum(1 for f in finals if f['avg'] and f['avg'][1]),
      'winter classics', len(wc), 'top games', len(top), 'canada notes', len(ca))
print([(f['y'], f['teams'], f['avg'], len(f['g'])) for f in finals[:12]])
