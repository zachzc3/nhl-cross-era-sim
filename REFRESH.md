# Refreshing the NHL sim

`scripts/refresh.py` does the work for the current season: results, Elo, playoff series, coaches and arena records. It runs from a fresh clone, needs only Python 3, and takes one to three minutes (Wikipedia sometimes asks it to wait).

Only these files may change: `games.json`, `seasons.json`, `series.json`, `champions.json`, `teams.json`, `meta.json`, `coaches.json`, `arenas.json`, the `DATA_V` line in `index.html` and `src/1_head.html`, and the game count in `README.md`.

## 1. Start clean

`git status --short`, then `git pull --ff-only` on `main`. If tracked files have uncommitted changes, stop and report.

## 2. Run it

```
python3 -I scripts/refresh.py
```

Don't add `--since` on a scheduled run: it changes earlier seasons.

Read the last line:

- **`UPDATED`**: go on to step 3.
- **`NOTHING NEW`**: stop and report that. Make no commit.
- **`STOPPED, nothing changed`**: report the message exactly. Don't edit the data by hand or loosen a check to get past it.
- **`SEASON OVER`** (above the last line): publish any update, then report that the weekly schedule can stop until a new season is set up.

If the report says Wikipedia or the NHL standings could not be read, still publish, and say what was skipped.

## 3. Check before committing

- `git diff --stat` lists only the files named above.
- `python3 -I scripts/check_scores.py .` reports 0 differences.
- Every team-season still has its coach: `python3 -c "import json; print(sum('co' in r for r in json.load(open('seasons.json'))))"` prints 1790 or more.
- Any "Corrected" result or coaching change in the report is mentioned in yours.
- Serve the folder (`python3 -m http.server`) and open it in a real browser at 375 px and at desktop width: `#sim`, `#team/COL`, `#season`, `#coach`, `#playoffs`, `#arenas`. No console errors and no sideways scrolling. A missing `/projects.js` is expected locally; it belongs to the main site. If no browser is available, say the check was not done.

If a check fails, run `git checkout -- .` and report instead of publishing.

## 4. Publish

Stage the changed files by name, commit as "Weekly data refresh: games through <Month D, YYYY>", and push to `main`. If the push is refused, stop and report the exact error. Never force-push, and don't leave the update on another branch without saying so.

Then fetch https://zachzc3.github.io/nhl-cross-era-sim/meta.json every 15 seconds, for up to 5 minutes, until `lastDate` is the new date.

## 5. Report

A few plain lines: how many games were added, corrections and coaching changes, the date the data runs through, what was checked, whether anything was pushed, whether the live page was confirmed, and anything skipped.

## Not covered

Done by hand, as before: the draft, new arenas, the fan map, rivalries, TV ratings, and starting a new season (set `lastSeason` in `meta.json`; the script reads only that season).
