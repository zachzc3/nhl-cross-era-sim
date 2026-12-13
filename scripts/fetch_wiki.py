"""Download Wikipedia articles (wikitext) or their coordinates.

python -I scripts/fetch_wiki.py titles <titles.txt> <out.json> [lead]   wikitext of each title (one per line)
python -I scripts/fetch_wiki.py coords <titles.txt> <out.json>          each article's primary coordinates
python -I scripts/fetch_wiki.py views <titles.txt> <out.json>           monthly English Wikipedia views, 2023-01..2025-12

Wikipedia text is CC BY-SA 4.0; page views are CC0. Requests: at most 25 titles each, one at a time,
a generic User-Agent, a pause between requests. An existing <out.json> is reused: only titles not in it are fetched.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

API = 'https://en.wikipedia.org/w/api.php'
UA = 'sports-history-site-builder/1.0 (static site build script)'


def call(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    for wait in (10, 30, 60, 120, 240):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if e.code not in (429, 503, 502):
                raise
            delay = int(e.headers.get('Retry-After') or wait)
            print(f'  {e.code}, waiting {delay}s', flush=True)
            time.sleep(delay)
    raise RuntimeError('Wikipedia kept refusing; try again later')


def query(titles, **extra):
    q = dict(action='query', format='json', formatversion='2', redirects='1', titles='|'.join(titles), **extra)
    return call(API + '?' + urllib.parse.urlencode(q))


def run(mode, titles, path, lead=False):
    out = json.load(open(path, encoding='utf8')) if os.path.exists(path) else {}
    pages, missing = out.setdefault('pages', {}), set(out.get('missing', []))
    want = [t for t in dict.fromkeys(titles) if t and t not in pages and t not in missing]
    per = 25 if mode == 'coords' or lead else 10
    for i in range(0, len(want), per):
        pending = set(want[i:i + per])
        tries = 0
        while pending and tries < 4:
            if mode == 'coords':
                d = query(sorted(pending), prop='coordinates', coprimary='primary', colimit='max')
            else:
                extra = dict(prop='revisions', rvprop='content|timestamp', rvslots='main')
                if lead:
                    extra['rvsection'] = '0'
                d = query(sorted(pending), **extra)
            back = {}
            for n in d['query'].get('normalized', []) + d['query'].get('redirects', []):
                back[n['to']] = back.get(n['from'], n['from'])
            for p in d['query']['pages']:
                src = back.get(p['title'], p['title'])
                if 'missing' in p or 'invalid' in p:
                    missing.add(src)
                    pending.discard(src)
                elif mode == 'coords':
                    c = (p.get('coordinates') or [None])[0]
                    pages[src] = dict(title=p['title'], lat=c and c['lat'], lon=c and c['lon'])
                    pending.discard(src)
                elif 'revisions' in p:
                    rev = p['revisions'][0]
                    pages[src] = dict(title=p['title'], ts=rev['timestamp'], text=rev['slots']['main']['content'])
                    pending.discard(src)
            # titles that redirect to the same page come back once: copy them
            for t in list(pending):
                tgt = None
                for n in d['query'].get('normalized', []) + d['query'].get('redirects', []):
                    if n['from'] == t:
                        tgt = n['to']
                if tgt:
                    for k in list(pages):
                        if pages[k].get('title') == tgt or k == tgt:
                            pages[t] = pages[k]
                            pending.discard(t)
                            break
            tries += 1
            time.sleep(1.5)
        print(f'{min(i + per, len(want))}/{len(want)}, {len(missing)} missing', flush=True)
        if i % 200 == 0:
            out['missing'] = sorted(missing)
            json.dump(out, open(path, 'w', encoding='utf8'), ensure_ascii=False)
    out['missing'] = sorted(missing)
    json.dump(out, open(path, 'w', encoding='utf8'), ensure_ascii=False)


def views(titles, path):
    out = json.load(open(path, encoding='utf8')) if os.path.exists(path) else {}
    for t in titles:
        if t in out:
            continue
        a = urllib.parse.quote(t.replace(' ', '_'), safe='')
        d = call(f'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/{a}/monthly/2023010100/2025123100')
        out[t] = sum(x['views'] for x in (d or {}).get('items', []))
        print(t, out[t], flush=True)
        time.sleep(1)
    json.dump(out, open(path, 'w', encoding='utf8'), ensure_ascii=False, indent=0)


if __name__ == '__main__':
    mode, src, dst = sys.argv[1:4]
    titles = [l.strip() for l in open(src, encoding='utf8') if l.strip()]
    if mode == 'views':
        views(titles, dst)
    else:
        run(mode, titles, dst, lead=len(sys.argv) > 4)
