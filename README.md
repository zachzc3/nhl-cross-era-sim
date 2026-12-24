# Cross-Era NHL Simulator

Pick any two NHL team-seasons from 1917–18 to today (say, the 1976–77 Canadiens against the 1983–84 Oilers) and play the game 10,000 times. A companion to the [NFL](https://zachzc3.github.io/nfl-cross-era-sim/), [NBA](https://zachzc3.github.io/nba-cross-era-sim/) and [MLB](https://zachzc3.github.io/mlb-cross-era-sim/) simulators, with the same look. More at [zachzc3.github.io](https://zachzc3.github.io/).

Live: https://zachzc3.github.io/nhl-cross-era-sim/

## Tabs

- **Head to head** (`#sim/MTL-1977/EDM-1984/n`): a scoreboard of expected goals, win odds, the chance of overtime and of a shootout, a histogram of the 10,000 results (by goals, and overtime and shootout wins), a tale of the tape (record, goals, attack and defence, Elo, coach, captain, points leader, playoff finish) and the best team-seasons by Elo, by era. Rink (neutral or either team at home), model (Elo, goals or a blend) and scoring level (the two seasons' own, or today's) can be switched. Every matchup has its own link.
- **Elo by team** (`#elo/MTL,TOR,BOS/1918-2027`): up to three franchises game by game, with each one's best (★) and worst (▼) Elo and its Stanley Cups (◆); hover for each game.
- **Team history** (`#team/EDM`): every season a franchise has played under every name and in every city, with its record, points, goals, attack and defence, Elo, coach, arena and playoff finish; the all-time regular-season, playoff-game and playoff-series records and Cups. The four clubs that joined from the WHA in 1979 (Edmonton, the Winnipeg Jets now in Utah, Hartford now Carolina, Quebec now Colorado) carry a note on their WHA years, which are not counted.
- **Season** (`#season/EDM/1984`): every game with the pregame Elo win chance and the Elo change, the playoff round, the coach, captain and arena, and that season's whole league ranked by Elo.
- **Coaches** (`#coach/Scotty Bowman`): all 415 head coaches since 1917 with their records, playoff records, Cups and their teams' average Elo, and each one's seasons.
- **Draft** (`#draft/MTL`): all 13,138 picks of the amateur (1963–78) and entry (1979 on) drafts on a map of the clubs they came from (junior, college, high school and European clubs; sized by picks, gold rings for Hockey Hall of Famers), with filters for team, years, round, position, nationality and Hall of Famers only; tables by nationality and by league.
- **Arenas** (`#arenas/Bell Centre`, or `#arenas/TOR`): all 87 home arenas since 1917 on one map, coloured by the longest tenant and sized by home games; a sortable table with tenants, opening year, capacity, home record and home edge; and home ice season by season.
- **Rivalries** (`#rivalries/BOS-MTL`, or `#rivalries/BOS`): the 67 NHL rivalries in the KnowRivalry fan surveys, or every series ranked by games or by how even it is. Each one shows both fan bases' rivalry points, the record, goals, playoff series, longest streaks, the series lead game by game, records by decade and every meeting with its pregame odds.
- **Schedules** (`#schedules/2024/FLA`): strength of schedule for every team-season (the points share a league-average team would expect against the same opponents at the same rinks), a season's teams plotted against their points share, one team's schedule game by game, the hardest and easiest schedules since 1917 and the toughest roads to the Cup.
- **Where the fans are** (`#fanbase/1990/DAL`): a model of every team's fans in every U.S. county and Canadian census division, for any season since 1917–18 (see below).
- **TV ratings** (`#ratings`): the Stanley Cup Final's U.S. audience and household rating each year since 1995 and game by game since 2006, the most-watched Final games since 1966, every Winter Classic, what is reported of Canada's audiences, and which teams' Finals drew more than their neighbouring years.
- **Playoffs & Stanley Cup** (`#playoffs/1994`): every champion since 1917–18, every playoff series with each winner's pregame series chance, and each franchise's Cups, Finals and playoff record.
- **Upsets** (`#upsets`): the 100 biggest upsets by the winner's pregame Elo chance (all games, playoffs only, or playoff series) by team and span, and the share of games won by the Elo underdog each season.

## Data

| Source | Used for | License |
| --- | --- | --- |
| FiveThirtyEight, [`nhl_elo.csv`](https://github.com/fivethirtyeight/data/tree/master/nhl-forecasts) (the Internet Archive's copy of March 2025, since the original link now redirects) | Game dates, teams, scores, overtime and shootout, neutral-site and playoff flags, 1917–18 to the 2023 Final. 538's own ratings are not read | CC BY 4.0 |
| Wikipedia, team-season articles ("2024–25 Florida Panthers season") | Game logs from 2023–24 to 2025–26; each team-season's head coach, captain, general manager, points leader and arena (the infobox) | CC BY-SA 4.0 |
| The NHL's public schedule and standings ([api-web.nhle.com](https://api-web.nhle.com/v1/schedule/2026-10-01)) | Results of the current season, from 2026–27, read by `scripts/refresh.py` | Scores are facts; not openly licensed |
| Wikipedia | Each arena's location, opening and closing years and capacity; every draft pick ("1985 NHL entry draft"), each amateur club's location (or its city's); Hockey Hall of Fame members; Stanley Cup Final and Winter Classic audiences as those articles quote Nielsen and Numeris, with their sources there | CC BY-SA 4.0 |
| [KnowRivalry](https://knowrivalry.com/league/nhl/) (fan surveys) | Rivalry points each team's fans give their rivals | CC BY-SA |
| [us-atlas](https://github.com/topojson/us-atlas) `counties-10m` | U.S. county and state outlines (Census Bureau cartographic boundaries) | ISC (Census data: public domain) |
| U.S. Census Bureau county population estimates (vintage 2020), and county population at every census 1920–2020 plus 2024 and residents of each state by state of birth (`history.json`, `demog.json`, `births.json` from the site owner's [state-migration](https://github.com/zachzc3/state-migration) repo) | The fan model's U.S. population and transplants | Public domain; birthplace 1920–2000 from IPUMS USA census samples (Steven Ruggles et al., *IPUMS USA*, Minneapolis, MN: IPUMS, 2026), state-level counts only |
| Statistics Canada, [2021 Census Divisions cartographic boundary file](https://www12.statcan.gc.ca/census-recensement/2021/geo/sip-pis/boundary-limites/index2021-eng.cfm) (`lcd_000b21a_e`, the unchanged file from the [dataforcanada](https://source.coop/dataforcanada) archive) | Canada's 293 census divisions on the fan map | [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/reference/licence) |
| Wikipedia, "List of census divisions of Canada by population" and "Population of Canada by province and territory" (Statistics Canada census counts) | Each division's population 2006–2021 and each province's at every census | CC BY-SA 4.0 |
| [Wikimedia pageviews](https://wikitech.wikimedia.org/wiki/Analytics/AQS/Pageviews) | Monthly views of each team's article, 2023–25 | CC0 |
| ESPN's public logo CDN | Today's 32 team logos (`logos/`, 96px), shown small for identification | Trademarks of the teams |

Not affiliated with the NHL. Raw downloads live in `raw/` (git-ignored).

## Building

Python 3 with numpy, pyshp, shapely and topojson. Every script is run with `python -I` from the repository root.

```
mkdir -p raw/dl538 raw/statcan raw/census raw/demog raw/tv
curl -L -o raw/dl538/nhl_elo.csv "https://web.archive.org/web/20250306203344id_/https://projects.fivethirtyeight.com/nhl-api/nhl_elo.csv"
# game logs from 2023-24 on
python -I scripts/titles.py gamelogs
python -I scripts/fetch_wiki.py titles raw/gamelog_titles.txt raw/wiki_gamelogs.json
python -I scripts/build.py raw .                         # games, seasons, series, champions, teams, meta (add "tune" to search Elo settings)
python -I scripts/check_scores.py .                      # every game this season against the NHL's own results; must report 0 differences
python -I scripts/fetch_logos.py
# coaches, captains and arenas from every team-season infobox
python -I scripts/titles.py seasons
python -I scripts/fetch_wiki.py titles raw/season_titles.txt raw/wiki_leads.json lead
python -I scripts/build_leads.py raw .                   # coaches.json, and raw/arena_titles.txt
python -I scripts/fetch_wiki.py titles raw/arena_titles.txt raw/wiki_arenas.json
python -I scripts/fetch_wiki.py coords raw/arena_titles.txt raw/arena_coords.json
python -I scripts/build_arenas.py raw .
# draft
python -I scripts/titles.py drafts
python -I scripts/fetch_wiki.py titles raw/draft_titles.txt raw/wiki_draft.json
python -I scripts/fetch_wiki.py titles raw/hof_title.txt raw/wiki_hof.json      # "List of members of the Hockey Hall of Fame"
python -I scripts/parse_draft.py raw                     # raw/draft_rows.json, raw/club_titles.txt
python -I scripts/fetch_wiki.py coords raw/club_titles.txt raw/club_coords.json
python -I scripts/fetch_wiki.py titles raw/club_titles.txt raw/wiki_clubs.json
python -I scripts/titles.py clubcities                   # clubs without coordinates: their city
python -I scripts/fetch_wiki.py coords raw/city_titles.txt raw/city_coords.json
python -I scripts/build_draft.py raw .
# rivalries and TV
python -I scripts/fetch_knowrivalry.py raw
python -I scripts/build_rivalry.py raw .
python -I scripts/fetch_wiki.py titles raw/tv/titles.txt raw/tv/wiki_tv.json
python -I scripts/build_ratings.py raw .
# fan map: raw/census (us-atlas counties-10m.json, co-est2020.csv), raw/demog (state-migration repo),
# raw/statcan/lcd (the unzipped boundary file), raw/statcan/wiki_cdpop.json (the two Wikipedia articles above)
python -I scripts/titles.py teams
python -I scripts/fetch_wiki.py views raw/team_titles.txt raw/pageviews.json
python -I scripts/build_fanbase.py raw .                 # counties.json, canada.json, fanbase.json
# the page: src/ joined into index.html; bump DATA_V in src/1_head.html when data changes
python -I scripts/build_html.py
```

**Weekly refresh:** `python -I scripts/refresh.py` updates the current season from a fresh clone; the steps are in [REFRESH.md](REFRESH.md). `build.py` alone writes `seasons.json` without coaches, captains and arenas, so after a full rebuild run `build_leads.py` and `build_arenas.py` too, then the refresh (Wikipedia's game logs have wrong scores and lack some playoff games).

Wikipedia requests go 25 titles at a time (10 for full articles), one at a time, with a generic User-Agent; `fetch_wiki.py` resumes from its output.

## The model

**Games.** 70,879 games: every regular-season and playoff game since December 19, 1917. 538's file runs to the 2023 Final; from 2023–24 the Wikipedia game logs are paired by date and teams (preseason games dropped), every team has its 82 games, and the 2023 games in both agree on 1,399 of 1,400. Franchises follow their lineage: the Hamilton Tigers include the 1920 Quebec Bulldogs, the St. Louis Eagles the original Ottawa Senators, the California/Cleveland line the Seals and Barons, and Utah the Winnipeg Jets and Coyotes (538's and the NHL's own records do the same for the Coyotes). The 2004–05 season was not played.

**Corrections.** `scripts/corrections.json` lists results Wikipedia has wrong, replaced with the NHL's own ([api-web.nhle.com](https://api-web.nhle.com/v1/schedule/2026-10-01)); `build.py` applies them and says when one is no longer needed. September games are dropped as preseason unless the season is in `SEPT_OPENER` in `wikilogs.py` (2026–27 opened on September 29).

**Elo.** Wins count 1 whether in regulation, overtime or a shootout, ties ½. K = 2 is multiplied by (1 + goal margin)<sup>1.2</sup> with 538's autocorrelation term for regulation games (overtime and shootout results count as one-goal games), by 0.9 in the playoffs and by (82 / games per team)<sup>0.42</sup> (at most 3) for the short early seasons; a season under way counts as a full one. Home ice is worth 49 Elo; teams regress a third of the way to 1505 each summer; expansion teams start at 1390. All seven settings came from a random search minimizing log loss over every game since 1930 (0.6579).

**Goals.** Each season, each team's attack and defence are multiples of the league average, fitted to every game's goals (goals = league mean × attack × opponent's defence × home factor), pulled lightly toward average.

**The simulation.** Goals for each side are Poisson draws. The Elo model turns the Elo gap into a goal difference at 0.0095 goals per point (fitted on regulation results since 1950), around the two seasons' average scoring or today's 3.05 goals a team; the goals model uses each attack against the other's defence; the blend is their geometric mean. A tie after regulation goes to three-on-three overtime (60% end there, the stronger scorer likelier to win) and then a shootout, as the NHL has played since 2015.

**Series.** Playoff series are found from the games (a run of playoff games between the same two teams); the round is set by each team's place in its spring. Early two-game total-goals series are decided by goals, as they were. A series' pregame chance is computed from the Elo of both teams before its first game, best of 3, 5 or 7 with 2-2-1-1-1 home ice.

**Fan map.** The NFL simulator's county model (built for that site and tuned against the site owner's local knowledge), run on 3,142 U.S. counties and Canada's 293 census divisions. Canada: each division is a unit like a county and each province like a state, so a province gets the state-pride effect (Quebec holds to the Canadiens, Saskatchewan leans to the prairie clubs) and Canadian teams reach U.S. border counties by distance like anyone else (Detroit's suburbs against Windsor, Buffalo against Toronto). Changes from the NFL model, each a judgment about hockey rather than a fit:

- The distant following thins with distance (half as strong 400 miles away): hockey fans far from a team mostly follow a regional club, not the most decorated one.
- That following leans 4× to Canadian clubs among Canadians and 2× to American clubs among Americans.
- The home territory is the NHL's 50 miles (the NFL's is 75); playoff wins count a quarter as much (a Cup run is 16 wins, a Super Bowl run 3 or 4).
- A former home keeps a share fading by a fifth a year (a tenth in the NFL model): the Nordiques', North Stars' and Thrashers' fans mostly did not follow their teams. Arizona's Coyotes years still show as Utah's, the franchise line this site keeps.
- Fan counts weight each person by hockey interest: 1 in Canada; in the U.S. 0.15 far from any team up to 0.6 near one. That changes totals, not the map's shares.
- Canada has no transplant mix (no comparable open birthplace series by division here), and the NFL model's Latino and New York adjustments are left out.

Canadian division populations are census counts from 2006; earlier, each division keeps its 2006 share of its province, scaled by the province's census counts (Canada's census years are a year after the U.S.'s and are lined up that way). Five divisions with no match in the Wikipedia list split their province's remainder by land area. It is a model, not a survey.

**Coaches.** From each team-season infobox. Where a season had two or more coaches and the article gives no split, the season appears in each coach's list but its record is credited to none (524 coach-seasons).

**TV.** U.S. Final audiences from Nielsen as quoted by Wikipedia: Fox and ABC network games only for 1995–2004, every game from 2006. The 2018 and 2019 Stanley Cup Finals (NBC/NBCSN) and 2026 Winter Classic (TNT/truTV) are from [Sports Media Watch](https://www.sportsmediawatch.com/category/ratings/). No open game-by-game series exists for Canadian audiences; the tab quotes what the Wikipedia article reports.
