"""NHL franchises: names by season (season = the year it ends, so 1917-18 is 1918), colours, and 538's codes.

Lineage follows the NHL's own franchise histories, with Utah kept on the Jets/Coyotes line (the NHL counts Utah as a new
club that took over the Coyotes' hockey operations; its players, staff and draft picks moved, so its record is joined here).
"""

# id: (colour 1, colour 2, [(first season, last season or None, name, city), ...])
F = {
    'MTL': ('#AF1E2D', '#192168', [(1918, None, 'Montreal Canadiens', 'Montreal')]),
    'TOR': ('#00205B', '#FFFFFF', [(1918, 1919, 'Toronto Arenas', 'Toronto'), (1920, 1927, 'Toronto St. Patricks', 'Toronto'),
                                   (1928, None, 'Toronto Maple Leafs', 'Toronto')]),
    'OTS': ('#C8102E', '#000000', [(1918, 1934, 'Ottawa Senators', 'Ottawa'), (1935, 1935, 'St. Louis Eagles', 'St. Louis')]),
    'MTW': ('#B22234', '#FFFFFF', [(1918, 1918, 'Montreal Wanderers', 'Montreal')]),
    'HAM': ('#F2A900', '#000000', [(1920, 1920, 'Quebec Bulldogs', 'Quebec City'), (1921, 1925, 'Hamilton Tigers', 'Hamilton')]),
    'BOS': ('#FFB81C', '#000000', [(1925, None, 'Boston Bruins', 'Boston')]),
    'MTM': ('#8B1A1A', '#FFFFFF', [(1925, 1938, 'Montreal Maroons', 'Montreal')]),
    'PTP': ('#000000', '#FFB81C', [(1926, 1930, 'Pittsburgh Pirates', 'Pittsburgh'), (1931, 1931, 'Philadelphia Quakers', 'Philadelphia')]),
    'NYA': ('#C8102E', '#0033A0', [(1926, 1941, 'New York Americans', 'New York'), (1942, 1942, 'Brooklyn Americans', 'New York')]),
    'NYR': ('#0038A8', '#CE1126', [(1927, None, 'New York Rangers', 'New York')]),
    'CHI': ('#CF0A2C', '#000000', [(1927, 1986, 'Chicago Black Hawks', 'Chicago'), (1987, None, 'Chicago Blackhawks', 'Chicago')]),
    'DET': ('#CE1126', '#FFFFFF', [(1927, 1930, 'Detroit Cougars', 'Detroit'), (1931, 1932, 'Detroit Falcons', 'Detroit'),
                                   (1933, None, 'Detroit Red Wings', 'Detroit')]),
    'PHI': ('#F74902', '#000000', [(1968, None, 'Philadelphia Flyers', 'Philadelphia')]),
    'PIT': ('#000000', '#FCB514', [(1968, None, 'Pittsburgh Penguins', 'Pittsburgh')]),
    'LAK': ('#111111', '#A2AAAD', [(1968, None, 'Los Angeles Kings', 'Los Angeles')]),
    'STL': ('#002F87', '#FCB514', [(1968, None, 'St. Louis Blues', 'St. Louis')]),
    'DAL': ('#006847', '#8F8F8C', [(1968, 1993, 'Minnesota North Stars', 'Minnesota'), (1994, None, 'Dallas Stars', 'Dallas')]),
    'CLE': ('#006A4E', '#F2C230', [(1968, 1970, 'Oakland Seals', 'Oakland'), (1971, 1976, 'California Golden Seals', 'Oakland'),
                                   (1977, 1978, 'Cleveland Barons', 'Cleveland')]),
    'BUF': ('#003087', '#FFB81C', [(1971, None, 'Buffalo Sabres', 'Buffalo')]),
    'VAN': ('#00205B', '#00843D', [(1971, None, 'Vancouver Canucks', 'Vancouver')]),
    'NYI': ('#00539B', '#F47D30', [(1973, None, 'New York Islanders', 'New York')]),
    'CGY': ('#C8102E', '#F1BE48', [(1973, 1980, 'Atlanta Flames', 'Atlanta'), (1981, None, 'Calgary Flames', 'Calgary')]),
    'WSH': ('#041E42', '#C8102E', [(1975, None, 'Washington Capitals', 'Washington')]),
    'NJD': ('#CE1126', '#000000', [(1975, 1976, 'Kansas City Scouts', 'Kansas City'), (1977, 1982, 'Colorado Rockies', 'Denver'),
                                   (1983, None, 'New Jersey Devils', 'New Jersey')]),
    'EDM': ('#041E42', '#FF4C00', [(1980, None, 'Edmonton Oilers', 'Edmonton')]),
    'UTA': ('#6CACE4', '#010101', [(1980, 1996, 'Winnipeg Jets', 'Winnipeg'), (1997, 2014, 'Phoenix Coyotes', 'Phoenix'),
                                   (2015, 2024, 'Arizona Coyotes', 'Arizona'), (2025, 2025, 'Utah Hockey Club', 'Utah'),
                                   (2026, None, 'Utah Mammoth', 'Utah')]),
    'CAR': ('#CE1126', '#000000', [(1980, 1997, 'Hartford Whalers', 'Hartford'), (1998, None, 'Carolina Hurricanes', 'Carolina')]),
    'COL': ('#6F263D', '#236192', [(1980, 1995, 'Quebec Nordiques', 'Quebec City'), (1996, None, 'Colorado Avalanche', 'Colorado')]),
    'SJS': ('#006D75', '#EA7200', [(1992, None, 'San Jose Sharks', 'San Jose')]),
    'OTT': ('#C52032', '#C2912C', [(1993, None, 'Ottawa Senators', 'Ottawa')]),
    'TBL': ('#002868', '#FFFFFF', [(1993, None, 'Tampa Bay Lightning', 'Tampa Bay')]),
    'FLA': ('#C8102E', '#041E42', [(1994, None, 'Florida Panthers', 'Florida')]),
    'ANA': ('#F47A38', '#B9975B', [(1994, 2006, 'Mighty Ducks of Anaheim', 'Anaheim'), (2007, None, 'Anaheim Ducks', 'Anaheim')]),
    'NSH': ('#FFB81C', '#041E42', [(1999, None, 'Nashville Predators', 'Nashville')]),
    'WPG': ('#041E42', '#AC162C', [(2000, 2011, 'Atlanta Thrashers', 'Atlanta'), (2012, None, 'Winnipeg Jets', 'Winnipeg')]),
    'CBJ': ('#002654', '#CE1126', [(2001, None, 'Columbus Blue Jackets', 'Columbus')]),
    'MIN': ('#154734', '#A6192E', [(2001, None, 'Minnesota Wild', 'Minnesota')]),
    'VEG': ('#B4975A', '#333F42', [(2018, None, 'Vegas Golden Knights', 'Vegas')]),
    'SEA': ('#001628', '#99D9D9', [(2022, None, 'Seattle Kraken', 'Seattle')]),
}

# 538's codes are by franchise; Utah continues ARI
CODE538 = {'ARI': 'UTA'}

# ESPN logo file names for today's franchises (shown small, for identification)
ESPN = {'TBL': 'tb', 'NJD': 'nj', 'SJS': 'sj', 'LAK': 'la', 'VEG': 'vgk', 'WSH': 'wsh', 'UTA': 'utah'}

# Canadian franchises (for the fan map and the "Canada" filter)
CANADA_CITIES = {'Montreal', 'Toronto', 'Ottawa', 'Quebec City', 'Hamilton', 'Vancouver', 'Calgary', 'Edmonton', 'Winnipeg'}


def name(fid, season):
    last = None
    for a, b, n, c in F[fid][2]:
        if season >= a and (b is None or season <= b):
            return n
        if season >= a:
            last = n
    return last or F[fid][2][0][2]


def city(fid, season):
    for a, b, n, c in F[fid][2]:
        if season >= a and (b is None or season <= b):
            return c
    return F[fid][2][-1][3]


def first(fid):
    return F[fid][2][0][0]


def last(fid, current):
    b = F[fid][2][-1][1]
    return current if b is None else b


def season_label(end):
    """1918 -> 1917–18, 2000 -> 1999–2000"""
    return f'{end - 1}–{end if end % 100 == 0 else str(end)[2:]}'
